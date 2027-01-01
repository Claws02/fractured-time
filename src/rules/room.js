// Turns a level's text map into what the rules need. Never changes while playing.
import { U } from './tuning.js';
export const AIR = 0, STONE = 1, PIECE = 2, GATE = 50;

export function buildRoom(level) {
  const H = level.map.length, W = level.map[0].length;
  const cells = new Uint8Array(W * H);
  const room = { id: level.id, level, W, H, cells, pieces: [], gates: [], plates: [], starts: [], doors: [] };
  const pieceAt = {}, gateAt = {}, plateAt = {};
  for (const k of Object.keys(level.pieces)) { pieceAt[k] = room.pieces.length; room.pieces.push({ key: k, owner: level.pieces[k], x0: 99, x1: -1, y0: 99, y1: -1 }); }
  for (const k of Object.keys(level.plates)) { plateAt[k] = room.plates.length; room.plates.push({ key: k, x: 0, y: 0 }); }
  for (const k of Object.keys(level.gates)) { gateAt[k] = room.gates.length; room.gates.push({ key: k, needs: level.gates[k].map((p) => plateAt[p]), x0: 99, x1: -1, y0: 99, y1: -1 }); }
  const grow = (r, x, y) => { r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = level.map[y][x], i = y * W + x;
    if (c === '#') cells[i] = STONE;
    else if (c in pieceAt) { cells[i] = PIECE + pieceAt[c]; grow(room.pieces[pieceAt[c]], x, y); }
    else if (c in gateAt) { cells[i] = GATE + gateAt[c]; grow(room.gates[gateAt[c]], x, y); }
    else if (c in plateAt) { room.plates[plateAt[c]].x = x; room.plates[plateAt[c]].y = y; }
    else if (c === 's' || c === 'm') room.starts[c === 's' ? 0 : 1] = { x: x * U + U / 2, y: (y + 1) * U };
    else if (c === 'S' || c === 'T') room.doors[c === 'S' ? 0 : 1] = { x, y };
    else if (c !== '.') throw new Error(`${level.id}: unknown letter ${c}`);
  }
  return room;
}
