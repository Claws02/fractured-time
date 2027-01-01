// Walking, riding and falling in three dimensions, in whole numbers, so the same buttons always give the same path.
// There is no jump: you walk, and lifts, stairs and bridges do the rest. Edges hold you, unless there is a floor below to drop to,
// or a friend's bridge that isn't there for you.
import { U, T, ONE, SIN, COS } from './tuning.js';
import { STONE, PIECE, GATE, LIFT, STAIR } from './room.js';

export const newBody = (seat, start) => ({ seat, x: start.x, y: start.y, z: start.z, vx: 0, vz: 0, vy: 0, fx: 0, fz: 1, ground: true, firm: true, hang: 0, out: 0, sx: start.x, sy: start.y, sz: start.z });
const tile = (v) => Math.floor(v / U);

// st = { real, open, lift (height of each lift), angle (degrees of each swing) }: what the loop knows at this moment.
const there = (room, c, world, st) => (c.kind === PIECE ? room.pieces[c.id].owner === world || st.real[c.id] : c.kind === GATE ? !st.open[c.id] : true);
const topOf = (c, x, z, st) => {
  if (c.kind === LIFT) return st.lift[c.id];
  if (c.kind !== STAIR) return c.hi;
  const fx = x - tile(x) * U, fz = z - tile(z) * U, [dx, dz] = c.dir;
  return c.lo + (dx > 0 ? fx : dx < 0 ? U - fx : dz > 0 ? fz : U - fz);
};
// Is this point on a swing bridge? Works it out in the bridge's own frame.
export function onSwing(s, angle, x, z) {
  const a = s.rest + angle, dx = x - s.x, dz = z - s.z, u = dx * COS2(a) + dz * SIN2(a), v = -dx * SIN2(a) + dz * COS2(a);
  return Math.abs(u) <= s.half * ONE && Math.abs(v) <= (U / 2) * ONE;
}
// angles from 0 to 180
export const SIN2 = (a) => (a <= 90 ? SIN(a) : SIN(180 - a));
export const COS2 = (a) => (a <= 90 ? COS(a) : -COS(180 - a));

// The floor under a point: the one within a step of y, or the highest one below. Returns { y, kind, id } or null.
export function floorAt(room, world, st, x, y, z, reach = T.STEP_UP) {
  let best = null;
  const cx = tile(x), cz = tile(z);
  const take = (top, kind, id) => { if (top <= y + reach && (!best || top > best.y)) best = { y: top, kind, id }; };
  if (cx >= 0 && cz >= 0 && cx < room.W && cz < room.D) for (const c of room.cells[cz * room.W + cx]) if (c.kind !== GATE && there(room, c, world, st)) take(topOf(c, x, z, st), c.kind, c.id);
  for (let i = 0; i < room.swings.length; i++) if (onSwing(room.swings[i], st.angle[i], x, z)) take(room.swings[i].f * U, 5, i);
  return best;
}
// A friend's bridge at this height that is not there for you: you can step onto it, and through it.
function chalkAt(room, world, st, x, y, z) {
  const cx = tile(x), cz = tile(z);
  if (cx < 0 || cz < 0 || cx >= room.W || cz >= room.D) return -1;
  for (const c of room.cells[cz * room.W + cx]) if (c.kind === PIECE && !there(room, c, world, st) && Math.abs(c.hi - y) <= T.STEP_UP) return c.id;
  return -1;
}
// Everything solid that a body at this spot would be inside of, as a list of names.
const SPOTS = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
export function insideOf(room, world, st, x, y, z, step = T.STEP_UP) {
  const got = [];
  for (const [i, k] of SPOTS) {
    const px = x + i * T.RADIUS - (i > 0 ? 1 : 0), pz = z + k * T.RADIUS - (k > 0 ? 1 : 0), cx = tile(px), cz = tile(pz);
    if (cx < 0 || cz < 0 || cx >= room.W || cz >= room.D) continue;
    for (const c of room.cells[cz * room.W + cx]) {
      if (!there(room, c, world, st)) continue;
      const hi = topOf(c, px, pz, st); if (hi > y + step && c.lo < y + T.TALL) got.push(c.kind === STONE || c.kind === STAIR ? `${c.kind}:${cx},${cz}` : `${c.kind}:${c.id}`);
    }
  }
  return got;
}
// May the middle of a body stand here? Edges hold you: only a floor, a friend's chalk bridge, or a floor further down will do.
function mayStand(room, world, st, x, y, z) { return !!floorAt(room, world, st, x, y, z) || chalkAt(room, world, st, x, y, z) >= 0; }
function mayGo(room, world, st, b, x, z) {
  if (b.ground && !mayStand(room, world, st, x, b.y, z)) return false;
  const step = b.ground ? T.STEP_UP : 0, now = insideOf(room, world, st, x, b.y, z, step); if (!now.length) return true;
  const before = insideOf(room, world, st, b.x, b.y, b.z, step); // what you are already inside of never traps you
  return now.every((n) => before.includes(n) && (n[0] !== '0' || away(n, b, x, z)));
}
// Dropped in at the foot of a ledge: you can walk out of the stone, never further into it.
function away(name, b, x, z) { const [cx, cz] = name.slice(2).split(',').map((v) => v * U + U / 2), far = (px, pz) => Math.max(Math.abs(px - cx), Math.abs(pz - cz)); return far(x, z) >= far(b.x, b.z); }
function slide(room, world, st, b, dx, dz) {
  if (mayGo(room, world, st, b, b.x + dx, b.z + dz)) { b.x += dx; b.z += dz; return true; }
  // as far as it goes
  let lo = 0; const d = dx || dz, s = Math.sign(d); for (let n = Math.abs(d) >> 1; n > 0; n >>= 1) if (mayGo(room, world, st, b, b.x + (dx ? s * (lo + n) : 0), b.z + (dz ? s * (lo + n) : 0))) lo += n;
  if (lo) { if (dx) b.x += s * lo; else b.z += s * lo; return true; }
  return false;
}

// One step of one living player. Returns 'fall' | 'back' | 'land' | 'chalk' | ''.
export function moveBody(room, b, world, input, st) {
  if (b.out > 0) {
    if (--b.out > 0) return '';
    b.x = b.sx; b.y = b.sy; b.z = b.sz; b.vx = b.vy = b.vz = 0; b.ground = true; b.hang = 0; return 'back';
  }
  // input.x and input.z are whole numbers from -100 to 100
  let ix = Math.max(-100, Math.min(100, input.x | 0)), iz = Math.max(-100, Math.min(100, input.z | 0));
  const size = ix * ix + iz * iz; if (size > 10000) { let r = 100; while (r * r < size) r++; ix = Math.trunc(ix * 100 / r); iz = Math.trunc(iz * 100 / r); }
  const ease = (v, want) => (v < want ? Math.min(want, v + T.EASE) : Math.max(want, v - T.EASE));
  b.vx = ease(b.vx, Math.trunc(T.WALK * ix / 100)); b.vz = ease(b.vz, Math.trunc(T.WALK * iz / 100));
  if (ix || iz) { b.fx = Math.sign(ix); b.fz = Math.sign(iz); }
  let did = '';
  if (b.vx && !slide(room, world, st, b, b.vx, 0)) { nudge(room, world, st, b, Math.sign(b.vx), 0, iz); b.vx = 0; }
  if (b.vz && !slide(room, world, st, b, 0, b.vz)) { nudge(room, world, st, b, 0, Math.sign(b.vz), ix); b.vz = 0; }
  const f = floorAt(room, world, st, b.x, b.y, b.z, b.ground ? T.STEP_UP : 0);
  if (b.ground && f && b.y - f.y <= T.STEP_UP) { b.y = f.y; b.vy = 0; b.hang = 0; clear(room, world, st, b); }
  else if (b.ground && ++b.hang <= T.HANG) did = b.hang === 1 && chalkAt(room, world, st, b.x, b.y, b.z) >= 0 ? 'chalk' : ''; // a blink in mid-air, so walking in step with a ghost is forgiving
  else {
    b.ground = false; b.hang = 0;
    b.vy = Math.min(T.MAX_FALL, b.vy + T.GRAVITY);
    clear(room, world, st, b);
    const under = floorAt(room, world, st, b.x, b.y, b.z, 0);
    if (under && b.y - b.vy <= under.y) { b.y = under.y; b.vy = 0; b.ground = true; did = 'land'; } else b.y -= b.vy;
  }
  if (b.ground && f && f.kind === STONE && safe(room, b)) { b.sx = b.x; b.sy = b.y; b.sz = b.z; }
  if (b.y < -T.FALL_DEPTH) { b.out = T.BACK_AFTER; b.ground = false; did = 'fall'; }
  return did;
}
// Dropping off a ledge: drift out from it, so nobody hangs in a wall or stands in its foot.
const AROUND = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
function clear(room, world, st, b) {
  for (const [dx, dz] of AROUND) {
    const cx = tile(b.x + dx * T.RADIUS - (dx > 0 ? 1 : 0)), cz = tile(b.z + dz * T.RADIUS - (dz > 0 ? 1 : 0)); if (cx < 0 || cz < 0 || cx >= room.W || cz >= room.D || (cx === tile(b.x) && cz === tile(b.z))) continue;
    if (!room.cells[cz * room.W + cx].some((c) => c.kind === STONE && c.hi > b.y + T.STEP_UP && c.lo < b.y + T.TALL)) continue;
    const x = b.x - dx * 24, z = b.z - dz * 24; if (!b.ground || floorAt(room, world, st, x, b.y, z)) { b.x = x; b.z = z; }
  }
}
// Walking at a narrow bridge a little off line: help them onto it.
function nudge(room, world, st, b, dx, dz, other) {
  if (Math.abs(other) > 45) return;
  for (const s of [-1, 1]) for (const far of [140, 280, 420]) {
    const x = b.x + dx * 110 + (dz ? s * far : 0), z = b.z + dz * 110 + (dx ? s * far : 0);
    if (mayGo(room, world, st, b, x, z)) { slide(room, world, st, b, dz ? s * 36 : 0, dx ? s * 36 : 0); return; }
  }
}
// A place you can always come back to: stone, well inside it, and not in a gate that may have shut by then.
function safe(room, b) {
  const cx = tile(b.x), cz = tile(b.z), cell = room.cells[cz * room.W + cx]; if (cell.some((c) => c.kind === GATE || c.kind === LIFT)) return false;
  return true;
}
export const touchesBlock = (room, p, x, y, z) => p.kind === 'block' && p.cells.some(([cx, cz]) => {
  const l = x - T.RADIUS, r = x + T.RADIUS, n = z - T.RADIUS, s = z + T.RADIUS, top = p.f * U;
  return y < top - T.STEP_UP && y + T.TALL > top - U && r >= cx * U - 2 && l <= (cx + 1) * U + 2 && s >= cz * U - 2 && n <= (cz + 1) * U + 2;
});
