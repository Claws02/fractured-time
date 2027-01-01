// One living player. Walking, hopping and falling, in whole numbers, so the same buttons always give the same path.
import { U, T } from './tuning.js';
import { STONE, PIECE, GATE } from './room.js';

export const newBody = (seat, start) => ({
  seat, x: start.x, y: start.y, vx: 0, vy: 0, ground: true, face: 1, coyote: 0, memory: 0, jumpHeld: false, useHeld: false,
  out: 0, safeX: start.x, safeY: start.y, inside: 0, wave: 0,
});

// Is this tile solid for somebody of this world? `inside` holds pieces they were already standing in when those became real.
export function solidTile(room, world, inside, real, open, cx, cy) {
  if (cx < 0 || cx >= room.W) return true;
  if (cy >= room.H) return false;
  const c = room.cells[(cy < 0 ? 0 : cy) * room.W + cx];
  if (c === STONE) return true;
  if (c >= GATE) return !open[c - GATE];
  if (c >= PIECE) { const p = c - PIECE; return room.pieces[p].owner === world || (real[p] && !(inside >> p & 1)); }
  return false;
}
const tile = (v) => Math.floor(v / U);

export function boxHits(room, world, inside, real, open, x, y) {
  const x0 = tile(x - T.HALF_WIDTH), x1 = tile(x + T.HALF_WIDTH - 1), y0 = tile(y - T.HEIGHT), y1 = tile(y - 1);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (solidTile(room, world, inside, real, open, cx, cy)) return true;
  return false;
}
export function supported(room, world, inside, real, open, x, y) {
  if (((y % U) + U) % U !== 0) return false;
  const cy = y / U, x0 = tile(x - T.HALF_WIDTH), x1 = tile(x + T.HALF_WIDTH - 1);
  for (let cx = x0; cx <= x1; cx++) if (solidTile(room, world, inside, real, open, cx, cy)) return true;
  return false;
}
const none = [];
// Ground you can always come back to: stone, or your own world, under both feet, and not in a gate that may have shut by then.
function safeHere(room, world, x, y) {
  const cy = y / U;
  if (room.gates.some((g) => x + T.HALF_WIDTH > g.x0 * U && x - T.HALF_WIDTH < (g.x1 + 1) * U)) return false;
  for (const cx of [tile(x - T.HALF_WIDTH), tile(x + T.HALF_WIDTH - 1)]) {
    if (cx < 0 || cx >= room.W || cy >= room.H) return false;
    const c = room.cells[cy * room.W + cx];
    if (!(c === STONE || (c >= PIECE && c < GATE && room.pieces[c - PIECE].owner === world))) return false;
  }
  return true;
}

// One step of one body. Returns what happened, for sounds and pictures: 'jump' | 'land' | 'fall' | 'back' | ''.
export function moveBody(room, b, world, input, real = none, open = none) {
  const jumpNow = !!input.jump && !b.jumpHeld;
  b.jumpHeld = !!input.jump;
  if (b.out > 0) {
    if (--b.out > 0) return '';
    b.x = b.safeX; b.y = b.safeY; b.vx = b.vy = 0; b.ground = true; b.coyote = b.memory = 0;
    b.inside = piecesInside(room, world, b.x, b.y);
    return 'back';
  }
  const dir = Math.sign(input.dir | 0), want = dir * T.WALK;
  if (dir) b.face = dir;
  const rate = dir && Math.sign(b.vx) !== -dir ? T.START_UP : T.SLOW_DOWN;
  b.vx = b.vx < want ? Math.min(want, b.vx + rate) : Math.max(want, b.vx - rate);
  if (jumpNow) b.memory = T.JUMP_MEMORY;
  let did = '';
  const wasGround = b.ground;
  if (b.memory > 0 && (b.ground || b.coyote > 0)) { b.vy = -T.JUMP; b.ground = false; b.memory = b.coyote = 0; did = 'jump'; }
  else { if (b.memory > 0) b.memory--; if (b.coyote > 0 && !b.ground) b.coyote--; }
  // sideways
  let nx = b.x + b.vx;
  if (b.vx && boxHits(room, world, b.inside, real, open, nx, b.y)) {
    nx = b.vx > 0 ? tile(nx + T.HALF_WIDTH - 1) * U - T.HALF_WIDTH : (tile(nx - T.HALF_WIDTH) + 1) * U + T.HALF_WIDTH;
    if (boxHits(room, world, b.inside, real, open, nx, b.y)) nx = b.x;
    b.vx = 0;
  }
  b.x = nx;
  // up and down
  if (b.ground && supported(room, world, b.inside, real, open, b.x, b.y)) b.vy = 0;
  else {
    if (b.ground) { b.ground = false; b.coyote = T.COYOTE; }
    b.vy = Math.min(T.MAX_FALL, b.vy + T.GRAVITY);
    let ny = b.y + b.vy;
    if (boxHits(room, world, b.inside, real, open, b.x, ny)) {
      if (b.vy > 0) { ny = tile(ny - 1) * U; b.ground = true; if (!wasGround && !did) did = 'land'; }
      else ny = (tile(ny - T.HEIGHT) + 1) * U + T.HEIGHT;
      if (boxHits(room, world, b.inside, real, open, b.x, ny)) { ny = b.y; b.ground = false; }
      b.vy = 0;
    }
    b.y = ny;
  }
  if (b.ground && safeHere(room, world, b.x, b.y)) { b.safeX = b.x; b.safeY = b.y; }
  if (b.y > room.H * U + T.FALL_DEPTH) { b.out = T.BACK_AFTER; b.ground = false; did = 'fall'; }
  return did;
}
export function piecesInside(room, world, x, y) {
  let m = 0;
  const x0 = tile(x - T.HALF_WIDTH), x1 = tile(x + T.HALF_WIDTH - 1), y0 = tile(y - T.HEIGHT), y1 = tile(y - 1);
  for (let i = 0; i < room.pieces.length; i++) { const p = room.pieces[i]; if (p.owner !== world && x1 >= p.x0 && x0 <= p.x1 && y1 >= p.y0 && y0 <= p.y1) m |= 1 << i; }
  return m;
}
