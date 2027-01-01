// A computer player that follows a written plan: "w2.5" wait until 2.5 s, "g3,4" walk to column 3, row 4, "g3,4,1" the same one floor up,
// "p0,-1,4" push that way (here: away from you) until 4 s, to lean on a wall.
// It finds its own way over anything that could ever be walked on, and waits where a lift or a bridge isn't ready.
import { U, T } from './tuning.js';
import { STONE, PIECE, LIFT, STAIR } from './room.js';

// Every place a body could ever stand, and the steps between them. Nodes are "column,row,floor".
export function ways(room, world) {
  const nodes = new Map(), add = (x, z, f, kind, id = 0, more = {}) => { const k = `${x},${z},${f}`; if (!nodes.has(k)) nodes.set(k, { k, x, z, f, next: [] }); Object.assign(nodes.get(k), { [kind]: id, ...more }); };
  const full = (x, z, f) => room.cells[z * room.W + x].some((c) => c.lo < f * U + T.TALL && c.hi > f * U + T.STEP_UP && (c.kind === STONE || (c.kind === PIECE && room.pieces[c.id].owner === world)));
  for (let z = 0; z < room.D; z++) for (let x = 0; x < room.W; x++) for (const c of room.cells[z * room.W + x]) {
    const f = Math.round(c.hi / U);
    if (c.kind === STAIR) add(x, z, f - 1, 'stair', c.dir);
    else if (c.kind === LIFT) { const l = room.lifts[c.id]; for (let q = Math.min(l.from, l.to); q <= Math.max(l.from, l.to); q++) if (q === l.from || q === l.to) add(x, z, q, 'lift', c.id); } else if ((c.kind === STONE || c.kind === PIECE) && !full(x, z, f) && !room.cells[z * room.W + x].some((q) => q.kind === STAIR && Math.round(q.lo / U) === f)) add(x, z, f, c.kind === STONE ? 'stone' : 'piece', c.id);
  }
  room.swings.forEach((s, i) => { const n = Math.floor(s.half / U); for (const turned of [0, 1]) for (let k = -n; k <= n; k++) { const along = (s.rest === 0) !== !!turned, x = Math.floor(s.x / U) + (along ? k : 0), z = Math.floor(s.z / U) + (along ? 0 : k); add(x, z, s.f, 'swing', i, { arm: { ...(nodes.get(`${x},${z},${s.f}`)?.arm || {}), [turned]: k } }); } });
  const link = (a, b, how = 'walk') => { if (a && b) a.next.push({ to: b, how }); };
  for (const n of nodes.values()) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const up = n.stair && n.stair[0] === dx && n.stair[1] === dz, down = n.stair && n.stair[0] === -dx && n.stair[1] === -dz;
      if (n.stair) { if (up) link(n, nodes.get(`${n.x + dx},${n.z + dz},${n.f + 1}`)); if (down) link(n, nodes.get(`${n.x + dx},${n.z + dz},${n.f}`)); continue; }
      const same = nodes.get(`${n.x + dx},${n.z + dz},${n.f}`), below = nodes.get(`${n.x + dx},${n.z + dz},${n.f - 1}`);
      if (same && (!same.stair || (same.stair[0] === dx && same.stair[1] === dz))) link(n, same);
      else if (below?.stair && below.stair[0] === -dx && below.stair[1] === -dz) link(n, below);
      else if (!same && n.stone !== undefined) for (let f = n.f - 1; f >= 0; f--) { const q = nodes.get(`${n.x + dx},${n.z + dz},${f}`); if (q && !q.stair) { link(n, q, 'drop'); break; } }
    }
    if (n.lift !== undefined) { const l = room.lifts[n.lift]; link(n, nodes.get(`${n.x},${n.z},${n.f === l.from ? l.to : l.from}`), 'ride'); }
    if (n.arm) for (const turned of [0, 1]) if (turned in n.arm) { const s = room.swings[n.swing], k = n.arm[turned], along = (s.rest === 0) !== !(turned), sign = s.rest === 0 ? (turned ? 1 : 1) : (turned ? -1 : -1), x = Math.floor(s.x / U) + (along ? k * sign : 0), z = Math.floor(s.z / U) + (along ? 0 : k * sign); const to = nodes.get(`${x},${z},${s.f}`); if (to !== n) link(n, to, 'ride'); }
  }
  return nodes;
}
export function route(nodes, from, to) {
  const seen = new Map([[from, null]]), todo = [from];
  while (todo.length) { const k = todo.shift(); if (k === to) break; for (const e of nodes.get(k)?.next || []) if (!seen.has(e.to.k)) { seen.set(e.to.k, [k, e.how]); todo.push(e.to.k); } }
  if (!seen.has(to)) return null;
  const path = []; for (let k = to; k !== from; k = seen.get(k)[0]) path.unshift({ ...nodes.get(k), how: seen.get(k)[1] });
  return path;
}
const still = { x: 0, z: 0, fast: false };
export function follower(room, world, text, late = 0) {
  const todo = text.split(/\s+/).filter(Boolean).map((w) => (w[0] === 'w' ? ['w', +w.slice(1)] : [w[0], w.slice(1).split(',').map(Number)])), nodes = ways(room, world); let path = null;
  return (b, t) => {
    while (todo.length) {
      const [k, v] = todo[0];
      if (k === 'w') { if (t >= Math.round(v * T.STEPS_PER_SECOND) + late) { todo.shift(); continue; } return still; }
      if (k === 'p') { if (t >= Math.round(v[2] * T.STEPS_PER_SECOND) + late) { todo.shift(); continue; } return { x: v[0] * 100, z: v[1] * 100, fast: false }; }
      if (b.out || !b.ground) { path = null; return still; }
      if (!path) { const from = `${Math.floor(b.x / U)},${Math.floor(b.z / U)},${Math.round(b.y / U)}`, to = `${v[0]},${v[1]},${v[2] || 0}`; path = nodes.has(from) ? route(nodes, from, to) : null; if (!path) return still; }
      if (!path.length) { path = null; todo.shift(); continue; }
      const n = path[0], dx = n.x * U + U / 2 - b.x, dz = n.z * U + U / 2 - b.z, dy = n.f * U - b.y, last = path.length === 1, near = last ? 110 : 300;
      if (Math.abs(dx) < near && Math.abs(dz) < near && (Math.abs(dy) < 60 || n.stair)) { path.shift(); continue; }
      if (n.how === 'ride' && n.lift === undefined) return still;
      const aim = (d, vel) => { const stop = (vel * vel) / (2 * T.EASE); return Math.abs(d) < 40 ? 0 : last && Math.abs(d) <= stop ? 0 : Math.sign(d) * Math.min(100, Math.max(30, Math.round(Math.abs(d) / 4))); };
      return { x: aim(dx, b.vx), z: aim(dz, b.vz), fast: false };
    }
    return still;
  };
}
