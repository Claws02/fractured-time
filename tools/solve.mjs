// Writes plans. Finds a way through a room with the fewest loops, works out who has to wait for what, and tries it in the real game.
//   node tools/solve.mjs <room> [two|solo] [loops]
// It looks for a way in the checker's simple version of the room, then gives every step a time. What it prints goes in levels.js.
import { LEVELS } from '../src/rules/levels.js';
import { buildRoom } from '../src/rules/room.js';
import { Game } from '../src/rules/game.js';
import { everything, graph } from './check.mjs';
import { playPlan } from './plan.mjs';

const NEAR = -1; // only standing on a wall counts as holding it: leaning on one has to be written by hand ("p" in follower.js)
const PACE = 4.45; // tiles a second, with a little left over for turning corners
const shuffled = (seed) => { let a = seed * 7919 + 1; const r = () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; return (l) => { const q = l.slice(); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return q; }; };

export function witness(level, runs, solo, seed, cap) {
  for (const r of runs) { const trail = [], e = everything(level, r, solo, NEAR, cap, trail, true, seed ? shuffled(seed) : null); if (e.won) return { runs: r, trail }; if (e.won === null) return { gaveUp: true }; }
  return null;
}
// A trail of states becomes, for each body, a list of cells with the moment it may set off for each.
export function timed(level, { runs, trail }, margin) {
  const room = buildRoom(level), G = [0, 1].map((s) => graph(room, s, NEAR)), nL = room.lifts.length, nS = room.swings.length, per = nL + nS + room.plates.filter((p) => p.kind === 'button').length, K = runs.length;
  const states = trail.map((l) => { const [a, m] = l.split(' mech '); return { at: a.split(' ').map((w) => G[w[0] === 'S' ? 0 : 1].id.get(w.slice(w.indexOf('@') + 1))), mech: m.padStart(Math.max(1, per * K), '0') }; });
  const bodies = []; runs.forEach((seats, j) => seats.forEach((s) => bodies.push({ j, s, t: 0.3, stops: [], uses: [] })));
  const first = trail[0].split(' mech ')[0].split(' '); void first;
  for (const b of bodies) { const s = room.starts[b.s]; b.cell = G[b.s].cells.get(`${Math.floor(s.x / 960)},${Math.floor(s.z / 960)},${Math.round(s.y / 960)}`); }
  const bit = (st, j, q) => +st.mech[st.mech.length - 1 - (j * per + q)];
  const node = (b, g) => G[b.s].nodes[g];
  // what a place makes true, and what it needs to be true
  const gives = (n, j) => [...(n.press >= 0 ? [`p${n.press}`] : []), ...n.touch.map((p) => `r${p}`), ...(n.gate >= 0 ? [`h${n.gate}`] : [])].map((k) => ({ k, j }));
  const pressed = (st, j, p) => bodies.filter((b, q) => b.j <= j && node(b, st.at[q]).press === p).length >= (room.plates[p].two ? 2 : 1) || (room.plates[p].kind === 'button' && bit(st, j, nL + nS + room.plates.slice(0, p).filter((q) => q.kind === 'button').length) === 1);
  // a gate is open because of its plates, or because somebody is standing in it
  const byPlates = (st, j, g) => room.gates[g].needs.every((p) => pressed(st, j, p)) && !room.gates[g].shut.some((p) => pressed(st, j, p));
  const wants = (n, j, st) => { const q = []; if (n.foreign >= 0) q.push({ k: `r${n.foreign}`, j: j - 0.5 }); if (n.gate >= 0 && !byPlates(st, j, n.gate)) q.push({ k: `h${n.gate}`, j }); else if (n.gate >= 0) for (const p of [...room.gates[n.gate].needs, ...room.gates[n.gate].shut]) q.push({ k: `p${p}`, j }); if (n.lift >= 0) q.push({ k: `m${n.lift}`, j }); if (n.arm >= 0) q.push({ k: `m${nL + n.arm}`, j }); return q; };
  const inside = (G0, from, goal) => { // the cells from one place to the first cell of the next
    const g0 = G0.id.get(from.k), seen = new Map([[from, null]]), todo = [from];
    while (todo.length) { const q = todo.shift(); for (const e of q.next) { if (e.how === 'ride' || seen.has(e.to)) continue; const g = G0.id.get(e.to.k); if (g !== g0 && g !== goal) continue; seen.set(e.to, q); if (g === goal) { const path = []; for (let c = e.to; c !== from; c = seen.get(c)) path.unshift(c); return path; } todo.push(e.to); } }
    return null;
  };
  const steps = []; // { end, gives, wants }
  for (let i = 1; i < states.length; i++) {
    const A = states[i - 1], B = states[i];
    if (A.mech !== B.mech) {
      const was = steps[steps.length - 1] || { end: 0.1, gives: [], wants: [] }; if (!steps.length) steps.push(was);
      for (let j = 0; j < K; j++) for (let q = 0; q < per; q++) if (bit(A, j, q) !== bit(B, j, q)) {
        const how = q < nL ? 0.48 * 1.7 * Math.abs(room.lifts[q].to - room.lifts[q].from) + 0.1 : q < nL + nS ? 1.6 : 0; if (q < nL + nS) was.gives.push({ k: `m${q}`, j, late: how });
        bodies.forEach((b, n) => { if (A.at[n] !== B.at[n] && b.j === j) { const g = B.at[n]; b.cell = [...G[b.s].cells.values()].find((c) => G[b.s].id.get(c.k) === g); b.t = Math.max(b.t, was.end + how); b.stops.push(`w${b.t.toFixed(1)}`); } });
      }
      continue;
    }
    const n = A.at.findIndex((g, q) => g !== B.at[q]); if (n < 0) continue; const b = bodies[n], a = node(b, A.at[n]), to = node(b, B.at[n]), path = inside(G[b.s], b.cell, B.at[n]); if (!path) return null;
    const ga = gives(a, b.j), gb = gives(to, b.j), same = (x, l) => l.some((y) => y.k === x.k);
    const step = { gives: [...ga.filter((x) => !same(x, gb)), ...gb.filter((x) => !same(x, ga))], wants: [...wants(a, b.j, A), ...wants(to, b.j, A)] }, walk = path.length / PACE; let end = b.t + walk;
    for (const q of steps) {
      for (const g of q.gives) if (step.wants.some((w) => w.k === g.k && (g.k[0] === 'm' ? w.j === g.j : g.j <= w.j))) end = Math.max(end, q.end + margin + (g.late || 0));
      for (const w of q.wants) if (step.gives.some((g) => w.k === g.k && g.j <= w.j)) end = Math.max(end, q.end + margin);
      // what moves a machine waits for whoever is stepping on it
      if (q.wants.some((w) => w.k[0] === 'm') && step.gives.some((g) => g.k[0] === 'p') && moves(states, i, per)) end = Math.max(end, q.end + margin);
    }
    const go = end - walk; if (go > b.t + 0.05) b.stops.push(`w${go.toFixed(1)}`);
    path.forEach((c, q) => { const p = path[q - 1] || b.cell, nx = path[q + 1]; if (!nx || (nx.x - c.x !== c.x - p.x) || (nx.z - c.z !== c.z - p.z) || nx.f !== c.f || c.f !== p.f) b.stops.push(`g${c.x},${c.z}${c.f ? `,${c.f}` : ''}`); });
    b.cell = path[path.length - 1]; b.t = step.end = end; steps.push(step);
  }
  const last = Math.max(...steps.map((s) => s.end)), words = bodies.map((b) => tidy(b.stops).join(' ') || 'w9'), plan = []; let q = 0;
  for (const seats of runs) { plan.push(seats.length === 2 ? [words[q], words[q + 1]] : [seats[0], words[q]]); q += seats.length; }
  return { plan, last };
}
const moves = (states, i, per) => { for (let q = i + 1; q < states.length && states[q].mech !== states[q - 1].mech; q++) return per > 0; return false; };
// "g1,1 g1,2 g1,5" on one line is just "g1,5"
function tidy(stops) {
  const out = []; for (const w of stops) { const a = out[out.length - 2], b = out[out.length - 1]; if (a?.[0] === 'g' && b?.[0] === 'g' && w[0] === 'g') { const [p, q, r] = [a, b, w].map((v) => v.slice(1).split(',').map(Number)); if ((p[2] || 0) === (q[2] || 0) && (q[2] || 0) === (r[2] || 0) && ((p[0] === q[0] && q[0] === r[0] && (q[1] - p[1]) * (r[1] - q[1]) > 0) || (p[1] === q[1] && q[1] === r[1] && (q[0] - p[0]) * (r[0] - q[0]) > 0))) out.pop(); } out.push(w); } return out;
}
export function solve(level, mode, K, { tries = 12, cap = 4e7 } = {}) {
  const runs = mode === 'two' ? [Array.from({ length: K }, () => [0, 1])] : Array.from({ length: 2 ** K }, (_, m) => Array.from({ length: K }, (_, j) => [m >> j & 1])).filter((r) => new Set(r.flat()).size === 2); let best = null, any = false, why = '';
  for (let seed = 0; seed < tries; seed++) {
    const w = witness(level, runs, mode === 'solo', seed, cap); if (!w) return { none: true }; if (w.gaveUp) return { gaveUp: true }; any = true;
    for (const margin of [0.5, 0.4, 0.3, 0.2, 0.1]) {
      const t = timed(level, w, margin); if (!t) { why = 'no path'; continue; } if (t.last > 9.7) { why = `needs ${t.last.toFixed(1)} s`; continue; }
      const g = new Game(level, mode), log = playPlan(g, t.plan); if (g.phase !== 'won' || log.breaks.length) { why = `${g.phase} ${log.breaks} ${JSON.stringify(t.plan)}`; continue; }
      const slow = mode === 'solo' || [6, 12].every((l) => { const h = new Game(level, mode), q = playPlan(h, t.plan, l); return h.phase === 'won' && !q.breaks.length; }), score = g.result.seconds + (slow ? 0 : 5) - margin;
      if (!best || score < best.score) best = { ...t, margin, seconds: g.result.seconds, slow, score }; break;
    }
  }
  return best || { any, why };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [id, mode, loops] = process.argv.slice(2);
  for (const l of LEVELS.filter((q) => !id || q.id === id)) for (const m of mode ? [mode] : ['two', 'solo']) for (let K = loops ? +loops : m === 'solo' ? 2 : 1; K <= 6; K++) {
    const s = solve(l, m, K); if (s.none) continue;
    console.log(`${l.id} ${m} ${K} loops: ${s.plan ? `${s.seconds.toFixed(1)} s, spare ${s.margin}${s.slow ? '' : ', NOT when slow'}\n  ${JSON.stringify(s.plan).replace(/"/g, "'")}` : s.gaveUp ? 'too big' : `a way exists, but ${s.why}`}`); break;
  }
}
