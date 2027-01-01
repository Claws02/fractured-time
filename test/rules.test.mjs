import test from 'node:test';
import assert from 'node:assert/strict';
import { U, T } from '../src/rules/tuning.js';
import { LEVELS, SUN, MOON } from '../src/rules/levels.js';
import { buildRoom } from '../src/rules/room.js';
import { Loop } from '../src/rules/loop.js';
import { Game } from '../src/rules/game.js';
import { insideOf } from '../src/rules/body.js';
import { GROUND } from '../src/rules/tape.js';
import { Pair, LEAD, leadFor } from '../src/rules/pair.js';
import { follower } from '../src/rules/follower.js';
import { playPlan } from '../tools/plan.mjs';

const N = { x: 0, z: 0, fast: false }, R = { ...N, x: 100 }, L = { ...N, x: -100 }, UP = { ...N, z: -100 }, DOWN = { ...N, z: 100 }, TINY = { ...N, x: 12 }, FF = { ...N, fast: true };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Somebody mashing: keeps each choice for a random while.
function masher(r) { let left = 0, cur = N; return () => { if (left-- <= 0) { left = 2 + Math.floor(r() * 40); cur = { x: Math.round(r() * 200) - 100, z: Math.round(r() * 200) - 100, fast: r() < 0.1 }; if (r() < 0.4) { cur.x = Math.sign(cur.x) * 100; cur.z = 0; } else if (r() < 0.5) { cur.z = Math.sign(cur.z) * 100; cur.x = 0; }; } return cur; }; }
const room = (id) => LEVELS.find((l) => l.id === id), trade = room('trade'), hold = room('hold');
const bot = (g, s, text) => follower(g.room, s, text);
const broken = (ev) => ev.filter((e) => e.type === 'break').map((e) => [e.t, e.seat, e.loop, e.why].join());
const ticks = (g, n, a = N, b = N) => { for (let i = 0; i < n; i++) g.tick([a, b]); };
const begin = (g) => { ticks(g, 1); g.tick([TINY, N]); };
const finishLoop = (g, a = N, b = N) => { let k = 0; while (g.phase === 'run' && k++ < 700) g.tick([a, b]); while (g.phase === 'rewind' && k++ < 900) g.tick([N, N]); };
// small rooms for one rule at a time
const wallRoom = { id: 'wall', name: 'wall', par: 9, soloPar: 9, floors: [['#########', 'S##s##m#T', '#########'], ['....w....', '....w....', '....w....']], things: { w: { kind: 'block', owner: SUN } } };
const dropRoom = { id: 'drop', name: 'drop', par: 9, soloPar: 9, floors: [['########', 'S##<###T', '########'], ['###.....', '###.....', '###.....']], starts: [[1, 1, 1], [6, 2, 0]], things: {} };

test('the same buttons give the same path, 300 runs in a row', () => {
  const r = rng(7), log = Array.from({ length: T.LOOP }, ((a, b) => () => [a(), b()])(masher(r), masher(r)));
  const play = () => { const lp = new Loop(buildRoom(hold), [0, 1], [], 1); for (const i of log) lp.step(i); return lp.mine; };
  const text = (t) => [t.x, t.y, t.z, t.f].map((q) => q.join()).join(), first = play().map(text);
  for (let k = 0; k < 300; k++) assert.deepEqual(play().map(text), first);
});

test('the buttons that were kept replay to the same tape', () => {
  const r = rng(99), g = new Game(trade), a = masher(r), b = masher(r);
  ticks(g, 1); while (g.phase !== 'rewind') g.tick([a(), b()]);
  const lp = new Loop(g.room, [0, 1], [], 1), kept = g.loop.buttons;
  for (let t = 0; t < T.LOOP; t++) lp.step([0, 1].map((s) => ({ x: Math.floor((kept[s][t] + 20200) / 201) - 100, z: (kept[s][t] + 20200) % 201 - 100 })));
  for (const s of [0, 1]) { assert.equal(lp.mine[s].x.join(), g.tapes[s].x.join()); assert.equal(lp.mine[s].y.join(), g.tapes[s].y.join()); assert.equal(lp.mine[s].z.join(), g.tapes[s].z.join()); }
});

test('2,000 loops of random players: nobody in a wall, no ghost breaks by itself, every tape is 600 steps, the room resets', () => {
  let loops = 0, stuck = 0;
  for (let seed = 1; loops < 2000; seed++) for (const level of [...LEVELS, wallRoom, dropRoom]) {
    const r = rng(seed * 31), g = new Game(level), a = masher(r), b = masher(r);
    const fresh = JSON.stringify(g.loop.live) + g.loop.t;
    for (let k = 0; k < 3; k++) {
      while (g.phase === 'freeze') g.tick([a(), b()].map((i) => ({ ...i, fast: false })));
      while (g.phase === 'run') {
        g.tick([a(), b()]);
        for (const q of g.loop.live) if (!q.out) { const own = insideOf(g.room, q.seat, { ...g.loop, real: g.loop.real.map(() => false), open: g.loop.open.map(() => true) }, q.x, q.y, q.z).filter((n) => n[0] === '0' || n[0] === '1'); stuck = own.length && q.ground ? stuck + 1 : 0; assert.ok(stuck < 20, `${level.id} seed ${seed}: in a wall at ${g.loop.t}: ${own}`); }
      }
      const seen = broken(g.takeEvents());
      if (g.phase === 'won') break;
      loops++;
      while (g.phase === 'rewind') g.tick([N, N]);
      for (const t of g.tapes) assert.equal(t.length, T.LOOP);
      // the whole loop again with nobody doing anything new: no ghost may break that didn't already break while it was played (a lift moved away)
      const again = new Loop(g.room, [0, 1], g.tapes, 9); for (let t = 0; t < T.LOOP; t++) again.step([N, N]);
      assert.deepEqual(broken(again.events), seen, `${level.id} seed ${seed}: a ghost broke though nobody did anything new`);
      assert.equal(JSON.stringify(g.loop.live) + g.loop.t, fresh);
    }
    if (g.phase === 'freeze') { while (g.dropNewest(0)); while (g.dropNewest(1)); g.number = 1; assert.equal(g.loop.snapshot(), new Game(level).loop.snapshot()); }
  }
});

test('written plans work in every room, for two and alone, also when two people react up to a fifth of a second late', () => {
  for (const level of LEVELS) for (const mode of ['two', 'solo']) for (const late of mode === 'solo' ? [0] : [0, 6, 12]) {
    const g = new Game(level, mode), log = playPlan(g, mode === 'solo' ? level.soloPlan : level.plan, late);
    assert.equal(g.phase, 'won', `${level.id} ${mode} late ${late}`);
    assert.deepEqual(log.breaks, []);
    assert.equal(g.result.used, g.result.par);
    assert.equal(g.result.stars, 2);
  }
});

test('without sharing, the same plans fail', () => {
  for (const level of LEVELS.filter((l) => l.id !== 'me' && Object.values(l.things).some((t) => t.kind === 'bridge' || l.id === 'shelf' || l.id === 'lean'))) { const g = new Game(level, 'two', { share: false }); playPlan(g, level.plan); assert.notEqual(g.phase, 'won'); }
});

test('a living friend shares nothing, their ghost does', () => {
  const g = new Game(trade);
  begin(g); finishLoop(g); // both just stood there
  const moon = g.room.pieces.find((p) => p.owner === MOON);
  assert.equal(g.loop.real[g.room.pieces.indexOf(moon)], true);
  assert.deepEqual(new Game(trade).loop.real, [false, false]);
});

test('sharing ends 0.25 seconds after the ghost leaves, and blinks off for the living', () => {
  const g = new Game(trade);
  ticks(g, 1); g.tick([N, R]); while (g.phase === 'run') g.tick([N, R]); // Moon walks off its bridge at once
  while (g.phase === 'rewind') g.tick([N, N]);
  const i = g.room.pieces.findIndex((p) => p.owner === MOON), lp = g.loop, tape = g.tapes.find((t) => t.seat === MOON);
  let left = 0; while (Math.floor(tape.x[left] / U) < 7) left++;
  let off = 0; while (lp.real[i]) { lp.step([N, N]); off++; }
  assert.equal(off, left + T.SHARE_LATE);
});

test('ghost table: no floor, it breaks there and lets go of everything; next loop it tries again', () => {
  const g = new Game(hold); playPlan(g, [hold.plan[0]]);
  // A Sun who crosses Moon's bridge in loop 2; then Moon's ghosts are taken away.
  const sun = bot(g, SUN, 'w2.5 g4,1'); ticks(g, 1); g.tick([TINY, N]);
  while (g.phase === 'run') g.tick([sun(g.loop.live[0], g.loop.t), N]);
  while (g.phase === 'rewind') g.tick([N, N]);
  g.dropNewest(MOON); g.dropNewest(MOON); g.takeEvents();
  begin(g); finishLoop(g);
  const br = g.takeEvents().filter((e) => e.type === 'break');
  assert.equal(br.length, 1); assert.equal(br[0].why, 'floor'); assert.equal(br[0].seat, SUN); assert.equal(Math.floor(br[0].z / U), 4);
  assert.ok(g.loop.ghosts.every((q) => q.alive), 'whole again after the rewind');
});

test('ghost table: a closed gate breaks it, and the bridge it held goes too', () => {
  const g = new Game(hold); playPlan(g, [hold.plan[0]]); g.dropNewest(SUN); g.takeEvents();
  begin(g); finishLoop(g);
  const ev = g.takeEvents(), br = ev.filter((e) => e.type === 'break');
  assert.equal(br.length, 1); assert.equal(br[0].why, 'gate'); assert.equal(br[0].seat, MOON);
  assert.ok(!ev.some((e) => e.type === 'real'), 'its bridge never becomes real');
});

test('your own wall stops you; your friend walks through it, until your ghost leans on it', () => {
  const g = new Game(wallRoom); ticks(g, 1); g.tick([R, L]); while (g.phase === 'run') g.tick([R, L]);
  assert.ok(g.tapes[0].x[600] <= 4 * U - T.RADIUS + 1, 'Sun is stopped'); assert.ok(g.tapes[1].x[600] < 2 * U, 'Moon is not');
  while (g.phase === 'rewind') g.tick([N, N]); g.takeEvents(); ticks(g, 1);
  for (let i = 0; i < 300; i++) g.tick([N, i > 60 ? L : N]);
  assert.ok(g.loop.real[0]); assert.ok(g.loop.live[1].x >= 5 * U, 'now it stops Moon too');
});

test('a lift carries you up and down, and a swing bridge takes you round', () => {
  const up = room('up'), g = new Game(up), a = bot(g, SUN, 'g8,4 w3 g9,4 w6 g8,4'), b = bot(g, MOON, 'g1,3'); ticks(g, 1); g.tick([TINY, N]); let high = 0;
  while (g.phase === 'run') { g.tick([a(g.loop.live[0], g.loop.t), b(g.loop.live[1], g.loop.t)]); high = Math.max(high, g.loop.live[1].y); }
  assert.equal(high, U); assert.equal(g.tapes[1].y[600], 0);
  const turn = room('turn'), h = new Game(turn), c = bot(h, SUN, 'g11,5 w3 g12,5'), d = bot(h, MOON, 'g5,5'); ticks(h, 1); h.tick([TINY, N]);
  while (h.phase === 'run') h.tick([c(h.loop.live[0], h.loop.t), d(h.loop.live[1], h.loop.t)]);
  assert.equal(Math.floor(h.tapes[1].x[600] / U), 6); assert.equal(Math.floor(h.tapes[1].z[600] / U), 4);
});

test('edges hold you, a ledge with a floor below lets you drop, stairs take you back up', () => {
  const lp = new Loop(buildRoom(trade), [0, 1], [], 1); for (let i = 0; i < 200; i++) lp.step([R, UP]);
  assert.ok(!lp.events.some((e) => e.type === 'fall')); assert.ok(lp.live[1].x >= 4 * U && lp.live[1].ground);
  const d = new Loop(buildRoom(dropRoom), [0, 1], [], 1); for (let i = 0; i < 120; i++) d.step([DOWN, N]); assert.equal(d.live[0].y, U, 'nothing below: held');
  for (let i = 0; i < 60; i++) d.step([UP, N]); for (let i = 0; i < 20; i++) d.step([DOWN, N]); for (let i = 0; i < 200; i++) d.step([R, N]);
  assert.equal(d.live[0].y, 0); assert.ok(d.live[0].x > 4 * U);
});

test('a gate never closes on anybody in it', () => {
  const g = new Game(hold);
  const sun = bot(g, SUN, 'g1,8 w3.2 g3,8'), moon = bot(g, MOON, 'w1.6 g5,6'); ticks(g, 1); g.tick([L, N]);
  while (g.phase === 'run') g.tick([sun(g.loop.live[0], g.loop.t), moon(g.loop.live[1], g.loop.t)]);
  assert.equal(Math.floor(g.tapes[1].z[600] / U), 6);
  assert.ok(!g.takeEvents().some((e) => e.type === 'close'));
});

test('nothing turns solid around you', () => {
  const made = buildRoom(wallRoom), first = new Loop(made, [0, 1], [], 1);
  for (let i = 0; i < 600; i++) first.step([i > 60 ? R : N, N]);
  const lp = new Loop(made, [0, 1], [first.mine[0]], 2), moon = follower(made, MOON, 'g4,1');
  for (let i = 0; i < 300; i++) lp.step([N, moon(lp.live[1], i)]);
  assert.ok(lp.real[0]); assert.equal(Math.floor(lp.live[1].x / U), 4, 'standing in a wall that is now real');
  for (let i = 0; i < 60; i++) lp.step([N, R]); const out = lp.live[1].x; assert.ok(out > 5.3 * U, 'it lets you out');
  for (let i = 0; i < 100; i++) lp.step([N, L]); assert.ok(lp.live[1].x >= 5 * U, 'and then it stops you');
});

test('walking in step with a ghost is forgiving: a blink without floor does not drop you', () => {
  const w = room('walk'), g = new Game(w), log = playPlan(g, w.plan); assert.equal(log.falls, 0);
});

test('stepping onto a chalk bridge drops you, costs about a second, and puts you back on stone', () => {
  const lp = new Loop(buildRoom(hold), [0, 1], [], 1); lp.live[0].x = 5 * U + U / 2; lp.live[0].z = 5 * U + U / 2; lp.live[0].sx = lp.live[0].x; lp.live[0].sz = lp.live[0].z; let off = -1, fell = -1, back = -1;
  for (let i = 0; i < 600 && back < 0; i++) { lp.step([fell < 0 ? UP : N, N]); if (off < 0 && !lp.live[0].ground) off = i; for (const e of lp.events.splice(0)) { if (e.type === 'fall') fell = i; if (e.type === 'back') back = i; } }
  assert.ok(off > 0 && fell > off && back > fell); assert.ok(back - off >= 30 && back - off <= 80, `${back - off} steps`);
  assert.ok(lp.live[0].ground && Math.floor(lp.live[0].z / U) === 5);
});

test('the freeze has no limit, and a stick still held does not start the clock', () => {
  const g = new Game(trade);
  ticks(g, 5000); assert.equal(g.phase, 'freeze');
  ticks(g, 50, FF, N); assert.equal(g.phase, 'freeze');
  g.tick([R, N]); assert.equal(g.phase, 'run');
  while (g.phase !== 'freeze') g.tick([R, N]);
  ticks(g, 300, R, N); assert.equal(g.phase, 'freeze', 'still holding right');
  ticks(g, 1); g.tick([R, N]); assert.equal(g.phase, 'run');
});

test('everybody holding fast forward runs at five times the speed; one alone does not', () => {
  const g = new Game(trade); begin(g);
  ticks(g, 60, FF, N); assert.equal(g.fast, false);
  ticks(g, 1); ticks(g, T.FAST_AFTER, FF, FF); assert.equal(g.fast, true);
  g.tick([FF, N]); assert.equal(g.fast, false);
});

test('redo mine: holding fast forward in the freeze drops only your newest ghost, one per hold', () => {
  const g = new Game(trade);
  for (let k = 0; k < 2; k++) { begin(g); finishLoop(g); }
  assert.equal(g.tapes.length, 4);
  ticks(g, 1); ticks(g, 400, FF, N);
  assert.deepEqual(g.tapes.map((t) => [t.seat, t.loop]), [[0, 1], [1, 1], [1, 2]]);
  ticks(g, 1); ticks(g, T.REDO_HOLD, FF, N);
  assert.equal(g.ghostsOf(SUN).length, 0); assert.equal(g.ghostsOf(MOON).length, 2);
  ticks(g, 1); ticks(g, 100, FF, N); assert.equal(g.tapes.length, 2);
});

test('Fast forward held from the end of a loop does not drop the ghost that was just made', () => {
  const g = new Game(trade); begin(g);
  while (g.phase !== 'freeze') g.tick([FF, FF]);
  ticks(g, 300, FF, FF); assert.equal(g.tapes.length, 2);
});

test('three ghosts each is the most; the next run is played but not kept', () => {
  const g = new Game(trade);
  for (let k = 0; k < 4; k++) { begin(g); finishLoop(g); }
  assert.equal(g.tapes.length, 6); assert.equal(g.lastKept, false); assert.equal(g.number, 5);
  g.dropNewest(SUN); begin(g); finishLoop(g);
  assert.equal(g.ghostsOf(SUN).length, 3); assert.equal(g.ghostsOf(SUN)[2].loop, 5);
});

test('the rewind is one second, and half after the fifth loop', () => {
  const g = new Game(trade), seen = [];
  for (let k = 0; k < 7; k++) { begin(g); while (g.phase === 'run') g.tick([N, N]); let n = 0; while (g.phase === 'rewind') { g.tick([N, N]); n++; } seen.push(n); }
  assert.deepEqual(seen, [60, 60, 60, 60, 60, 30, 30]);
});

test('attempts are free: only loops whose ghosts are still here count', () => {
  const g = new Game(trade);
  begin(g); finishLoop(g, DOWN, L); g.dropNewest(0); g.dropNewest(1);
  playPlan(g, trade.plan);
  assert.equal(g.phase, 'won'); assert.equal(g.result.tries, 3); assert.equal(g.result.used, 2); assert.equal(g.result.stars, 2);
});

test('winning needs everybody home at the same moment, and stops the clock', () => {
  const g = new Game(trade); playPlan(g, trade.plan);
  const t = g.loop.t; ticks(g, 100, R, R); assert.equal(g.loop.t, t); assert.ok(t < 420);
});

test('alone: you change who you are in the freeze, and a ghost at its door counts as home', () => {
  const g = new Game(trade, 'solo');
  assert.equal(g.loop.live.length, 1); assert.equal(g.chooseSeat(1), true); assert.equal(g.loop.live[0].seat, 1);
  g.tick([N]); g.tick([R]); assert.equal(g.chooseSeat(0), false);
  const h = new Game(trade, 'solo'); playPlan(h, trade.soloPlan); assert.equal(h.phase, 'won');
});

test('a ghost is on the ground exactly when its tape says so', () => {
  const g = new Game(hold); playPlan(g, [hold.plan[0]]);
  const moon = g.tapes.find((t) => t.seat === MOON); assert.ok(moon.f[600] & GROUND); assert.equal(moon.y[600], 0);
});

test('a plate for two needs two, a plate with a sign only its owner, a crossed-out plate shuts its gate', () => {
  const two = new Loop(buildRoom(room('both')), [0, 1], [], 1); const on = (b, x, z) => Object.assign(b, { x: x * U + U / 2, z: z * U + U / 2 });
  on(two.live[0], 1, 5); two.step([N, N]); assert.equal(two.pressed[0], false); assert.equal(two.weight[0], 1); on(two.live[1], 1, 5); two.step([N, N]); assert.equal(two.pressed[0], true); assert.equal(two.open[0], true);
  const own = new Loop(buildRoom(room('name')), [0, 1], [], 1); on(own.live[1], 1, 5); own.step([N, N]); assert.equal(own.pressed[0], false); on(own.live[0], 1, 5); own.step([N, N]); assert.equal(own.pressed[0], true);
  const shut = new Loop(buildRoom(room('shut')), [0, 1], [], 1); shut.step([N, N]); assert.deepEqual(shut.open, [false, false, true]); on(shut.live[0], 1, 7); shut.step([N, N]); assert.deepEqual(shut.open, [true, true, false]);
});

// Two devices far apart: messages arrive in order but late, and each device's clock runs at its own pace.
function apart(level, seed, { most = 12, steps = 15000, slow = 0.97 } = {}) {
  const r = rng(seed), sides = [0, 1].map((me) => ({ me, g: new Game(level), pair: new Pair(me, 4 + Math.floor(r() * 10)), read: masher(r), post: [], log: [] }));
  let now = 0; const turn = (s) => {
    const other = sides[1 - s.me]; while (s.post.length && s.post[0].at <= now) { const m = s.post.shift(); assert.ok(s.pair.hear(...m.what)); }
    const out = s.pair.make(() => ({ ...(r() < 0.03 ? N : s.read()), redo: r() < 0.002 })); if (out) other.post.push({ at: Math.max(now + 1 + Math.floor(r() * most), other.post.at(-1)?.at || 0), what: JSON.parse(JSON.stringify(out)) });
    const both = s.pair.take(); if (!both) return; s.g.play(both); for (const e of s.g.takeEvents()) if (e.type === 'freeze') s.log.push(s.g.sum()); if (s.g.phase === 'won') s.g.restart();
  };
  for (; now < steps; now++) { turn(sides[0]); if (r() < slow) turn(sides[1]); }
  return sides;
}
test('two devices far apart always have the same ghosts', () => {
  for (let k = 0; k < 24; k++) { const [a, b] = apart(LEVELS[k], 500 + k), n = Math.min(a.log.length, b.log.length); assert.ok(n >= 3, `${LEVELS[k].id}: ${n}`); assert.deepEqual(a.log.slice(0, n), b.log.slice(0, n), LEVELS[k].id); assert.ok(Math.abs(a.pair.at - b.pair.at) < 40); }
});
test('odd messages from the other device are refused', () => {
  const p = new Pair(0, 4); for (const bad of [[0, 'x'], [1, [5]], [0, [1.5]], [0, [-1]], [0, [161604]], [0, Array(61).fill(0)], ['0', [0]], [0, null]]) assert.equal(p.hear(...bad), false);
  assert.equal(p.hear(0, [161603]), true); p.make(() => ({ x: -100, z: 100, fast: false })); assert.deepEqual(p.take(), [{ x: -100, z: 100, fast: false, redo: false }, { x: 100, z: 100, fast: true, redo: true }]);
  assert.equal(leadFor(0), 3); assert.equal(leadFor(5000), LEAD.most);
});
test('a room can move to another device at a freeze, ghosts and all', () => {
  const g = new Game(room('both')), r = rng(5), a = masher(r), b = masher(r); while (g.number < 4) g.tick([a(), b()]); while (g.phase !== 'freeze') g.tick([N, N]);
  const text = JSON.stringify(g.pack()), h = new Game(room('both')); assert.ok(text.length < 60000, `${text.length}`); assert.equal(h.unpack(JSON.parse(text)), true); assert.equal(h.sum(), g.sum()); assert.equal(h.number, 4);
  for (const bad of [null, {}, { number: 2, seat: 0, tapes: [{}] }, { number: 2, tapes: [{ s: 0, l: 1, d: [[1], [], [], []] }] }, { number: 0, tapes: [] }, { number: 1, tapes: Array(7).fill(g.pack().tapes[0]) }]) assert.equal(new Game(room('both')).unpack(bad), false);
});
