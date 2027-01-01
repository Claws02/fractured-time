// The level checker, on the game's own rules and maps.
//   1. plays every written plan in the real game, for two people and alone, also with slow reactions
//   2. proves no room can be done in fewer loops, by trying everything in a version that is easier than the real game:
//      no ten-second limit, nobody has to keep time with anybody, ghosts never break, and a bridge also counts as held
//      while its ghost is within `NEAR` tiles of it (the real game allows a quarter of a second). If it's impossible there, it's impossible.
//   node tools/check.mjs [room] [prove|plans] [two|solo]
import { U } from '../src/rules/tuning.js';
import { LEVELS } from '../src/rules/levels.js';
import { buildRoom } from '../src/rules/room.js';
import { Game } from '../src/rules/game.js';
import { ways } from '../src/rules/follower.js';
import { playPlan } from './plan.mjs';

// The room as a small graph for one seat: places that are the same for every rule are one node.
function graph(room, seat, near) {
  const cells = ways(room, seat), sig = new Map();
  for (const n of cells.values()) {
    const col = room.cells[n.z * room.W + n.x], here = (kind) => col.find((c) => c.kind === kind && Math.round(c.hi / U) === n.f);
    const piece = col.find((c) => c.kind === 1 && Math.round(c.hi / U) === n.f), gate = col.find((c) => c.kind === 2 && Math.round(c.lo / U) === n.f); void here;
    const touch = []; room.pieces.forEach((p, i) => { if (p.owner !== seat) return; const reach = near < 0 ? 0 : p.kind === 'block' ? Math.max(1, near) : near; if (p.cells.some(([x, z]) => Math.max(Math.abs(x - n.x), Math.abs(z - n.z)) <= reach && Math.abs((p.kind === 'block' ? p.f - 1 : p.f) - n.f) <= (p.kind === 'block' ? 1 : 0))) touch.push(i); });
    const press = room.plates.findIndex((p) => p.x === n.x && p.z === n.z && p.f === n.f && (p.owner === undefined || p.owner === seat)), d = room.doors[seat];
    // a friend's block standing here only matters when it is real: then you can't come in
    const wall = col.find((c) => c.kind === 1 && room.pieces[c.id].kind === 'block' && room.pieces[c.id].owner !== seat && Math.round(c.hi / U) === n.f + 1);
    n.s = { k: n.k, touch, press, door: d.x === n.x && d.z === n.z && d.f === n.f, foreign: n.stone === undefined && piece && room.pieces[piece.id].owner !== seat ? piece.id : -1, gate: gate ? gate.id : -1, lift: n.lift ?? -1, f: n.f, arm: n.arm ? n.swing : -1, turns: n.arm && n.stone === undefined ? Object.keys(n.arm).map(Number) : null, wall: wall ? wall.id : -1 };
    sig.set(n.k, JSON.stringify([touch, press, n.s.door, n.s.foreign, n.s.gate, n.s.lift, n.s.lift >= 0 ? n.f : 0, n.s.arm >= 0 ? n.k : 0, n.s.wall]));
  }
  const id = new Map(), groups = [];
  for (const n of cells.values()) { if (id.has(n.k)) continue; const g = groups.length, todo = [n]; groups.push(n.s); id.set(n.k, g); while (todo.length) { const q = todo.pop(); for (const e of q.next) if (e.how === 'walk' && !id.has(e.to.k) && sig.get(e.to.k) === sig.get(n.k) && e.to.next.some((r) => r.to === q && r.how === 'walk')) { id.set(e.to.k, g); todo.push(e.to); } } }
  const next = groups.map(() => new Map()), ride = groups.map(() => new Map());
  for (const n of cells.values()) for (const e of n.next) { const a = id.get(n.k), b = id.get(e.to.k); if (e.how === 'ride') ride[a].set(b, 1); else if (a !== b) next[a].set(b, 1); }
  // falling through a friend's bridge upstairs can land you anywhere close by
  for (const n of cells.values()) if (n.s.foreign >= 0 && n.f > 0) for (const m of cells.values()) if (m.f < n.f && Math.abs(m.x - n.x) <= 2 && Math.abs(m.z - n.z) <= 2) next[id.get(n.k)].set(id.get(m.k), 1);
  const s = room.starts[seat];
  return { cells, id, nodes: groups, next: next.map((m) => [...m.keys()]), ride: ride.map((m) => [...m.keys()]), start: id.get(`${Math.floor(s.x / U)},${Math.floor(s.z / U)},${Math.round(s.y / U)}`) };
}

// loops: for each loop, which seats are alive. Returns { won, states }.
// eager: machines move at once, which is how the real ones start. Used to look for a way, never to prove there is none.
function everything(level, loops, solo, near, cap = 6e8, trail = null, eager = false, mix = null) {
  const room = buildRoom(level), K = loops.length, G = [0, 1].map((s) => graph(room, s, near)), bodies = []; loops.forEach((seats, j) => seats.forEach((s) => bodies.push({ j, s })));
  const nL = room.lifts.length, nS = room.swings.length, btn = room.plates.map((p, i) => (p.kind === 'button' ? i : -1)).filter((i) => i >= 0), nB = btn.length, per = nL + nS + nB, bits = per * K;
  let total = 2 ** bits; const mul = bodies.map((b) => { const m = total; total *= G[b.s].nodes.length; return m; });
  if (total > 32 * 2 ** 28 || total > cap * 40) return { won: null, states: total };
  const seen = new Uint32Array(Math.ceil(total / 32)); let queue = new Float64Array(1 << 20), head = 0, tail = 0;
  const from = trail ? new Map() : null; let now; const push = (k) => { const w = Math.floor(k / 32), b = 1 << (k % 32); if (seen[w] & b) return; seen[w] |= b; if (tail === queue.length) { const q = new Float64Array(queue.length * 2); q.set(queue); queue = q; } queue[tail++] = k; if (from && now !== undefined) from.set(k, now); };
  const pos = bodies.map((b) => G[b.s].start); push(pos.reduce((k, p, i) => k + p * mul[i], 0));
  const at = new Int32Array(bodies.length);
  while (head < tail) {
    const k = queue[head++]; now = k; let rest = k; for (let i = bodies.length - 1; i >= 0; i--) { at[i] = Math.floor(rest / mul[i]); rest -= at[i] * mul[i]; } const mech = rest;
    if (tail > cap) return { won: null, states: tail };
    let anyMoved = false; const later = [];
    if (eager && bodies.some((b, i) => { const p = G[b.s].nodes[at[i]].foreign; return p >= 0 && !bodies.some((c, q) => c.j < b.j && G[c.s].nodes[at[q]].touch.includes(p)); })) continue; // it fell
    for (let j = 0; j < K; j++) {
      const m = (mech >> (j * per)) & ((1 << per) - 1), on = new Map(), down = new Set(), real = new Set(), held = new Set();
      for (let i = 0; i < bodies.length; i++) if (bodies[i].j <= j) { const n = G[bodies[i].s].nodes[at[i]]; if (n.press >= 0) { const c = (on.get(n.press) || 0) + 1; on.set(n.press, c); if (c >= (room.plates[n.press].two ? 2 : 1)) down.add(n.press); } if (n.gate >= 0) held.add(n.gate); if (bodies[i].j < j) for (const p of n.touch) real.add(p); }
      btn.forEach((p, q) => { if (m >> (nL + nS + q) & 1) down.add(p); });
      if (j === K - 1) { const home = [0, 1].every((s) => bodies.some((b, i) => b.s === s && (solo || b.j === j) && G[s].nodes[at[i]].door)); if (home) { if (trail) for (let q = k; q !== undefined; q = from.get(q)) { let r = q; const p = []; for (let i = bodies.length - 1; i >= 0; i--) { const v = Math.floor(r / mul[i]); r -= v * mul[i]; const n = G[bodies[i].s].nodes[v]; p.unshift(`${'SM'[bodies[i].s]}${bodies[i].j + 1}@${n.k}`); } trail.unshift(`${p.join(' ')} mech ${r.toString(2)}`); } return { won: true, states: tail }; } }
      // machines
      let moved = false;
      const flip = (bit, kind, id, on) => {
        const was = m >> bit & 1; if (was === (on ? 1 : 0)) return; let q = k + (was ? -1 : 1) * 2 ** (j * per + bit);
        bodies.forEach((b, i) => { if (b.j !== j) return; const g = G[b.s], n = g.nodes[at[i]], rides = kind === 'lift' ? n.lift === id && n.f === (was ? room.lifts[id].to : room.lifts[id].from) : n.arm === id && (!n.turns || n.turns.includes(was)); if (rides && g.ride[at[i]].length) q += (g.ride[at[i]][0] - at[i]) * mul[i]; });
        push(q); moved = true;
      };
      room.lifts.forEach((l, i) => flip(i, 'lift', i, l.needs.every((p) => down.has(p)))); room.swings.forEach((s, i) => flip(nL + i, 'swing', i, s.needs.every((p) => down.has(p))));
      btn.forEach((p, q) => { if (down.has(p) && !(m >> (nL + nS + q) & 1)) { push(k + 2 ** (j * per + nL + nS + q)); moved = true; } });
      if (moved) anyMoved = true; if (eager && anyMoved) continue;
      for (let i = 0; i < bodies.length; i++) if (bodies[i].j === j) {
        const g = G[bodies[i].s], a = g.nodes[at[i]];
        for (const to of mix ? mix(g.next[at[i]]) : g.next[at[i]]) {
          const n = g.nodes[to];
          if (n.foreign >= 0 && n.foreign !== a.foreign && !real.has(n.foreign)) continue;
          if (n.wall >= 0 && n.wall !== a.wall && real.has(n.wall) && near === 0) continue;
          if (n.gate >= 0 && n.gate !== a.gate && !held.has(n.gate) && (!room.gates[n.gate].needs.every((p) => down.has(p)) || room.gates[n.gate].shut.some((p) => down.has(p)))) continue;
          if (n.lift >= 0) { const up = m >> n.lift & 1, l = room.lifts[n.lift]; if (n.f !== (up ? l.to : l.from) && !(n.f < a.f)) continue; }
          if (n.turns && !n.turns.includes(m >> (nL + n.arm) & 1)) continue;
          if (eager) later.push(k + (to - at[i]) * mul[i]); else push(k + (to - at[i]) * mul[i]);
        }
      }
    }
    if (!anyMoved) for (const q of later) push(q);
  }
  return { won: false, states: tail };
}
export { everything, graph };
export function prove(level, mode, K, eager = false) {
  for (const near of [2, 1, 0]) {
    let states = 0, won = false, gaveUp = false;
    const runs = mode === 'two' ? [Array.from({ length: K }, () => [0, 1])] : Array.from({ length: 2 ** K }, (_, m) => Array.from({ length: K }, (_, j) => [m >> j & 1]));
    for (const r of runs) { const e = everything(level, r, mode === 'solo', near, 6e8, null, eager); states += e.states; if (e.won === null) gaveUp = true; if (e.won) { won = true; break; } }
    if (!won) return { ok: !gaveUp, gaveUp, near, states };
  }
  return { ok: false, near: -1, states: 0 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), only = args.find((a) => LEVELS.some((l) => l.id === a)), who1 = args.find((a) => ['two', 'solo'].includes(a)), part = args.find((a) => ['prove', 'plans'].includes(a)); let bad = 0;
  for (const level of LEVELS) {
    if (only && level.id !== only) continue;
    console.log(`\n${level.name}`);
    for (const mode of who1 ? [who1] : ['two', 'solo']) {
      const par = mode === 'two' ? level.par : level.soloPar, who = mode === 'two' ? 'two people' : 'alone';
      if (part !== 'prove') for (const late of [0, 6, 12]) {
        const g = new Game(level, mode), log = playPlan(g, mode === 'solo' ? level.soloPlan : level.plan, late), ok = g.phase === 'won' && g.result.used === par && !log.breaks.length;
        if (!ok && !(late && mode === 'solo')) bad++;
        if (!late || !ok) console.log(`  ${ok ? 'ok ' : late && mode === 'solo' ? 'tight' : 'BAD'} plan, ${who}${late ? `, ${late / 60} s late` : ''}: ${g.phase === 'won' ? `home in ${g.result.used} loops, ${g.result.seconds.toFixed(1)} s into the last` : `not home ${log.breaks}`}`);
      }
      if (part !== 'plans' && par === 1) { console.log(`  ok  ${who}: one loop is the fewest there can be`); continue; }
      if (part !== 'plans' && level.tooSlow?.[mode] === par - 1) console.log(`  ok  ${who}: ${par - 1} loops would take longer than ten seconds, see levels.js`);
      else if (part !== 'plans' && level.tooFar) { const e = prove(level, mode, par - 1, true); if (!e.ok) bad++; console.log(`  ${e.ok ? 'ok ' : 'BAD'} ${who}: ${par - 1} loop${par > 2 ? 's' : ''} can't do it if machines start at once, and nobody is near enough to slip past one, see levels.js. ${e.states.toLocaleString('en')} states, slack ${e.near}`); }
      else if (part !== 'plans') { const e = prove(level, mode, par - 1); if (!e.ok) { if (!e.gaveUp) bad++; console.log(`  ${e.gaveUp ? 'not proven, too big' : 'BAD'}: ${who} in ${par - 1}`); } else console.log(`  ok  ${who}: ${par - 1} loop${par > 2 ? 's' : ''} can't do it, ${e.states.toLocaleString('en')} states, slack ${e.near}`); }
    }
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nAll good.'); process.exit(bad ? 1 : 0);
}
