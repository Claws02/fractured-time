// Turns a level's text maps into what the rules need. Never changes while playing.
// One map per floor, floor 0 first. x goes right, z comes towards you, and one floor up is one tile high.
//   . nothing      # stone block, its top is this floor        = thin stone, you can walk under it
//   > < ^ v stairs from this floor to the next, climbing right, left, away from you, towards you
//   other letters: see the level's `things`. A plate can have an owner (only they can press it) or need `two` at once.
//   A gate opens while every plate in `needs` is held, and is shut while any plate in `shut` is held. They stand on stone unless they are a floor themselves.
import { U } from './tuning.js';

// kind: what a solid is. Every solid in a tile is { lo, hi, kind, id, dir }.
export const STONE = 0, PIECE = 1, GATE = 2, LIFT = 3, STAIR = 4;
const STAIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };

export function buildRoom(level) {
  const maps = level.floors, D = maps[0].length, W = maps[0][0].length, F = maps.length;
  const room = { id: level.id, level, W, D, F, cells: Array.from({ length: W * D }, () => []), pieces: [], gates: [], plates: [], lifts: [], swings: [], starts: [], doors: [], letters: {} };
  const at = (x, z) => room.cells[z * W + x];
  const names = Object.entries(level.things || {});
  const list = { bridge: room.pieces, block: room.pieces, plate: room.plates, button: room.plates, gate: room.gates, lift: room.lifts };
  for (const [key, t] of names) if (t.kind !== 'swing') { const l = list[t.kind]; room.letters[key] = l.length; l.push({ key, kind: t.kind, owner: t.owner, two: !!t.two, needs: [], shut: [], cells: [], f: 0 }); }
  for (const [key, t] of names) {
    if (t.kind === 'swing') { room.letters[key] = room.swings.length; room.swings.push({ key, x: t.at[0] * U + U / 2, z: t.at[1] * U + U / 2, f: t.floor || 0, half: t.half * U, rest: t.rest || 0, needs: t.needs.map((p) => room.letters[p]) }); } else for (const w of ['needs', 'shut']) if (t[w]) list[t.kind][room.letters[key]][w] = t[w].map((p) => room.letters[p]);
    if (t.kind === 'lift') Object.assign(room.lifts[room.letters[key]], { from: t.from ?? 0, to: t.to });
  }
  maps.forEach((map, f) => map.forEach((row, z) => {
    if (row.length !== W) throw new Error(`${level.id}: floor ${f} row ${z} is ${row.length} wide, not ${W}`);
    [...row].forEach((c, x) => {
      const top = f * U, stone = () => at(x, z).push({ lo: top - U, hi: top, kind: STONE, id: 0 });
      if (c === '.') return;
      if (c === '#') return stone();
      if (c === '=') return at(x, z).push({ lo: top - 180, hi: top, kind: STONE, id: 1 });
      if (STAIRS[c]) { stone(); return at(x, z).push({ lo: top, hi: top + U, kind: STAIR, id: 0, dir: STAIRS[c] }); }
      if (c === 'S' || c === 'T') { stone(); room.doors[c === 'S' ? 0 : 1] = { x, z, f }; return; }
      if (c === 's' || c === 'm') { stone(); room.starts[c === 's' ? 0 : 1] = { x: x * U + U / 2, y: top, z: z * U + U / 2 }; return; }
      const t = level.things?.[c]; if (!t) throw new Error(`${level.id}: unknown letter ${c}`);
      const id = room.letters[c], it = list[t.kind][id]; it.cells.push([x, z]); it.f = f;
      if (t.kind === 'bridge') at(x, z).push({ lo: top - 180, hi: top, kind: PIECE, id });
      else if (t.kind === 'block') at(x, z).push({ lo: top - U, hi: top, kind: PIECE, id });
      else if (t.kind === 'gate') { stone(); at(x, z).push({ lo: top, hi: top + U, kind: GATE, id }); }
      else if (t.kind === 'lift') at(x, z).push({ lo: top - U * 4, hi: top, kind: LIFT, id });
      else { stone(); it.x = x; it.z = z; }
    });
  }));
  (level.starts || []).forEach((p, s) => { if (p) room.starts[s] = { x: p[0] * U + U / 2, y: (p[2] || 0) * U, z: p[1] * U + U / 2 }; });
  return room;
}
