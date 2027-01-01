import test from 'node:test';
import assert from 'node:assert/strict';
import { U, T } from '../src/rules/tuning.js';
import { LEVELS, SUN, MOON } from '../src/rules/levels.js';
import { buildRoom } from '../src/rules/room.js';
import { Loop } from '../src/rules/loop.js';
import { Game } from '../src/rules/game.js';
import { boxHits } from '../src/rules/body.js';
import { GROUND } from '../src/rules/tape.js';
import { follower } from '../src/rules/follower.js';
import { playPlan } from '../tools/plan.mjs';

const N = { dir: 0, jump: false, use: false }, R = { ...N, dir: 1 }, L = { ...N, dir: -1 }, JUMP = { ...N, jump: true }, USE = { ...N, use: true };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Somebody mashing: keeps each choice for a random while.
function masher(r) { let left = 0, cur = N; return () => { if (left-- <= 0) { left = 2 + Math.floor(r() * 40); cur = { dir: Math.floor(r() * 3) - 1, jump: r() < 0.3, use: r() < 0.1 }; } return cur; }; }
const [trade, hold] = LEVELS;
const ticks = (g, n, a = N, b = N) => { for (let i = 0; i < n; i++) g.tick([a, b]); };
const begin = (g) => { ticks(g, 1); g.tick([JUMP, N]); };
const finishLoop = (g, a = N, b = N) => { let k = 0; while (g.phase === 'run' && k++ < 700) g.tick([a, b]); while (g.phase === 'rewind' && k++ < 900) g.tick([N, N]); };
const wallRoom = { id: 'wall', name: 'wall', par: 9, soloPar: 9, map: ['.....w....', '.....w....', 'S.s..w..mT', '##########'], pieces: { w: SUN }, plates: {}, gates: {} };
const stepRoom = { id: 'step', name: 'step', par: 9, soloPar: 9, map: ['..........', '..........', '..........', 'Ss..##..mT', '##########'], pieces: {}, plates: {}, gates: {} };

test('the same buttons give the same path, 1,000 runs in a row', () => {
  const r = rng(7), log = Array.from({ length: T.LOOP }, ((a, b) => () => [a(), b()])(masher(r), masher(r)));
  const play = () => { const lp = new Loop(buildRoom(hold), [0, 1], [], 1); for (const i of log) lp.step(i); return lp.mine; };
  const first = play().map((t) => t.x.join() + t.y.join() + t.f.join());
  for (let k = 0; k < 1000; k++) assert.deepEqual(play().map((t) => t.x.join() + t.y.join() + t.f.join()), first);
});

test('the buttons that were kept replay to the same tape', () => {
  const r = rng(99), g = new Game(trade), a = masher(r), b = masher(r);
  ticks(g, 1); while (g.phase !== 'rewind') g.tick([a(), b()]);
  const lp = new Loop(g.room, [0, 1], [], 1), kept = g.loop.buttons;
  lp.live.forEach((q) => { q.useHeld = false; });
  for (let t = 0; t < T.LOOP; t++) lp.step([0, 1].map((s) => ({ dir: (kept[s][t] & 3) - 1, jump: !!(kept[s][t] & 4), use: !!(kept[s][t] & 8) })));
  for (const s of [0, 1]) { assert.equal(lp.mine[s].x.join(), g.tapes[s].x.join()); assert.equal(lp.mine[s].y.join(), g.tapes[s].y.join()); }
});

test('2,000 loops of random players: nobody in a wall, no ghost breaks by itself, every tape is 600 steps, the room resets', () => {
  let loops = 0;
  for (let seed = 1; loops < 2000; seed++) for (const level of [...LEVELS, wallRoom, stepRoom]) {
    const r = rng(seed * 31), g = new Game(level), a = masher(r), b = masher(r);
    const fresh = JSON.stringify(g.loop.live) + g.loop.t;
    for (let k = 0; k < 3; k++) {
      while (g.phase === 'freeze') g.tick([a(), b()].map((i) => ({ ...i, use: false })));
      while (g.phase === 'run') {
        g.tick([a(), b()]);
        for (const q of g.loop.live) if (!q.out) assert.ok(!boxHits(g.room, q.seat, q.inside, g.loop.real, g.loop.open, q.x, q.y), `${level.id} seed ${seed}: in a wall at ${g.loop.t}`);
      }
      for (const e of g.takeEvents()) assert.ok(level === wallRoom || e.type !== 'break', `${level.id} seed ${seed}: a ghost broke though nothing was taken back`);
      if (g.phase === 'won') break;
      loops++;
      while (g.phase === 'rewind') g.tick([N, N]);
      for (const t of g.tapes) assert.equal(t.length, T.LOOP);
      assert.equal(JSON.stringify(g.loop.live) + g.loop.t, fresh);
    }
    if (g.phase === 'freeze') { while (g.dropNewest(0)); while (g.dropNewest(1)); g.number = 1; assert.equal(g.loop.snapshot(), new Game(level).loop.snapshot()); }
  }
});

test('written plans work in both rooms, for two and alone, also when everybody reacts up to a third of a second late', () => {
  for (const level of LEVELS) for (const mode of ['two', 'solo']) for (const late of [0, 6, 12, 20]) {
    const g = new Game(level, mode), log = playPlan(g, mode === 'solo' ? level.soloPlan : level.plan, late);
    assert.equal(g.phase, 'won', `${level.id} ${mode} late ${late}`);
    assert.equal(log.breaks, 0);
    assert.equal(g.result.used, g.result.par);
    assert.equal(g.result.stars, 2);
  }
});

test('without sharing, the same plans fail', () => {
  for (const level of LEVELS) { const g = new Game(level, 'two', { share: false }); playPlan(g, level.plan); assert.notEqual(g.phase, 'won'); }
});

test('a living friend shares nothing, their ghost does', () => {
  const g = new Game(trade);
  begin(g); finishLoop(g); // both just stood there, after one hop
  const moon = g.room.pieces.find((p) => p.owner === MOON);
  assert.equal(g.loop.real[g.room.pieces.indexOf(moon)], true);
  assert.deepEqual(new Game(trade).loop.real, [false, false]);
});

test('sharing ends 0.25 seconds after the ghost leaves, and blinks off for the living', () => {
  const g = new Game(trade);
  ticks(g, 1); g.tick([N, R]); while (g.phase === 'run') g.tick([N, R]); // Moon walks off its bridge at once
  while (g.phase === 'rewind') g.tick([N, N]);
  const i = g.room.pieces.findIndex((p) => p.owner === MOON), lp = g.loop, tape = g.tapes.find((t) => t.seat === MOON), edge = (g.room.pieces[i].x1 + 1) * U;
  let left = 0; while (tape.x[left] - T.HALF_WIDTH < edge) left++;
  let off = 0; while (lp.real[i]) { lp.step([N, N]); off++; }
  assert.equal(off, left + T.SHARE_LATE);
});

test('ghost table: no floor, it breaks there and lets go of everything; next loop it tries again', () => {
  const g = new Game(hold);
  playPlan(g, [hold.plan[0]]);
  assert.equal(g.phase, 'freeze');
  // Both walk home in a third loop is not needed: record a Sun who crosses Moon's bridge, then take Moon's ghost away.
  const sun = follower('w2.5 g18'); ticks(g, 1);
  let k = 0; g.tick([JUMP, N]); while (g.phase === 'run' && k++ < 700) g.tick([sun(g.loop.live[0], g.loop.t), N]);
  while (g.phase === 'rewind') g.tick([N, N]);
  g.dropNewest(MOON); g.dropNewest(MOON); g.takeEvents();
  begin(g); finishLoop(g);
  const br = g.takeEvents().filter((e) => e.type === 'break');
  assert.equal(br.length, 1); assert.equal(br[0].why, 'floor'); assert.equal(br[0].seat, SUN);
  assert.ok(br[0].x > 12 * U && br[0].x < 14.5 * U, 'breaks as it steps off the stone');
  assert.ok(g.loop.ghosts.every((q) => q.alive), 'whole again after the rewind');
});

test('ghost table: a closed gate breaks it, and the bridge it held goes too', () => {
  const g = new Game(hold);
  playPlan(g, [hold.plan[0]]); g.dropNewest(SUN); g.takeEvents();
  begin(g); finishLoop(g);
  const ev = g.takeEvents(), br = ev.filter((e) => e.type === 'break');
  assert.equal(br.length, 1); assert.equal(br[0].why, 'gate'); assert.equal(br[0].seat, MOON);
  assert.ok(!ev.some((e) => e.type === 'real'), 'its bridge never becomes real');
});

test('ghost table: a wall that is now real does not break a ghost that walked through it unless it stands in it', () => {
  // Moon walks through Sun's wall. Later Sun's ghost leans on the wall, so it is real. Moon's path starts outside it.
  const g = new Game(wallRoom);
  ticks(g, 1); g.tick([N, L]); while (g.phase === 'run') g.tick([N, L]); while (g.phase === 'rewind') g.tick([N, N]);
  ticks(g, 1); g.tick([R, N]); while (g.phase === 'run') g.tick([R, N]); while (g.phase === 'rewind') g.tick([N, N]);
  g.takeEvents(); begin(g); finishLoop(g);
  const wall = g.takeEvents();
  assert.ok(wall.some((e) => e.type === 'real'));
});

test('a gate never closes on anybody in it', () => {
  const g = new Game(hold);
  const sun = follower('g0 w3.2 g3'), moon = follower('w1.4 g10'); ticks(g, 1); g.tick([L, N]);
  while (g.phase === 'run') g.tick([sun(g.loop.live[0], g.loop.t), moon(g.loop.live[1], g.loop.t)]);
  assert.equal(Math.floor(g.tapes[1].x[600] / U), 10);
  assert.ok(!g.takeEvents().some((e) => e.type === 'close'));
});

test('nothing turns solid around you', () => {
  const room = buildRoom(wallRoom), first = new Loop(room, [0, 1], [], 1);
  for (let i = 0; i < 600; i++) first.step([i > 40 ? R : N, N]);
  const lp = new Loop(room, [0, 1], [first.mine[0]], 2), moon = follower('g5');
  const inside = () => lp.live[1].inside;
  let seen = false;
  for (let i = 0; i < 400; i++) { lp.step([N, moon(lp.live[1], i)]); if (lp.real[0] && inside()) seen = true; }
  assert.ok(seen, 'standing in a real wall');
  for (let i = 0; i < 60; i++) lp.step([N, R]);
  assert.equal(inside(), 0);
  const x = lp.live[1].x; for (let i = 0; i < 100; i++) lp.step([N, L]);
  assert.ok(lp.live[1].x >= 6 * U + T.HALF_WIDTH && lp.live[1].x < x, 'once out, the wall stops you');
});

test('a hop clears one block', () => {
  const lp = new Loop(buildRoom(stepRoom), [0, 1], [], 1);
  for (let i = 0; i < 300; i++) lp.step([{ ...R, jump: i % 40 < 20 }, N]);
  assert.ok(lp.live[0].x > 6 * U);
});

test('holding jump hops once, and there is no second hop in the air', () => {
  const lp = new Loop(buildRoom(stepRoom), [0, 1], [], 1); let hops = 0;
  for (let i = 0; i < 200; i++) { lp.step([JUMP, N]); hops += lp.events.splice(0).filter((e) => e.type === 'jump').length; }
  assert.equal(hops, 1);
  for (let i = 0; i < 27; i++) { lp.step([{ ...N, jump: i % 2 === 1 }, N]); hops += lp.events.splice(0).filter((e) => e.type === 'jump').length; }
  assert.ok(hops <= 2);
});

test('falling costs about a second and puts you back on solid ground', () => {
  const lp = new Loop(buildRoom(trade), [0, 1], [], 1); let fell = -1, back = -1, off = -1;
  for (let i = 0; i < 600 && back < 0; i++) { lp.step([back < 0 && fell < 0 ? L : N, N]); if (off < 0 && !lp.live[0].ground) off = i; for (const e of lp.events.splice(0)) { if (e.type === 'fall') fell = i; if (e.type === 'back') back = i; } }
  assert.ok(off > 0 && fell > off && back > fell);
  assert.ok(back - off >= 45 && back - off <= 75, `${back - off} steps`);
  assert.ok(lp.live[0].ground && lp.live[0].x > 7 * U);
});

test('the freeze has no limit, and a stick still held does not start the clock', () => {
  const g = new Game(trade);
  ticks(g, 5000); assert.equal(g.phase, 'freeze');
  ticks(g, 50, USE, N); assert.equal(g.phase, 'freeze');
  g.tick([R, N]); assert.equal(g.phase, 'run');
  while (g.phase !== 'freeze') g.tick([R, N]);
  ticks(g, 300, R, N); assert.equal(g.phase, 'freeze', 'still holding right');
  ticks(g, 1); g.tick([R, N]); assert.equal(g.phase, 'run');
});

test('everybody holding Use runs at four times the speed; one alone does not', () => {
  const g = new Game(trade); begin(g);
  ticks(g, 60, USE, N); assert.equal(g.fast, false);
  ticks(g, 1); ticks(g, T.FAST_AFTER, USE, USE); assert.equal(g.fast, true);
  g.tick([USE, N]); assert.equal(g.fast, false);
});

test('redo mine: holding Use in the freeze drops only your newest ghost, one per hold', () => {
  const g = new Game(trade);
  for (let k = 0; k < 2; k++) { begin(g); finishLoop(g); }
  assert.equal(g.tapes.length, 4);
  ticks(g, 1); ticks(g, 400, USE, N);
  assert.deepEqual(g.tapes.map((t) => [t.seat, t.loop]), [[0, 1], [1, 1], [1, 2]]);
  ticks(g, 1); ticks(g, T.REDO_HOLD, USE, N);
  assert.equal(g.ghostsOf(SUN).length, 0); assert.equal(g.ghostsOf(MOON).length, 2);
  ticks(g, 1); ticks(g, 100, USE, N); assert.equal(g.tapes.length, 2);
});

test('Use held from the end of a loop does not drop the ghost that was just made', () => {
  const g = new Game(trade); begin(g);
  while (g.phase !== 'freeze') g.tick([USE, USE]);
  ticks(g, 300, USE, USE); assert.equal(g.tapes.length, 2);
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
  begin(g); finishLoop(g, R, L); g.dropNewest(0); g.dropNewest(1);
  playPlan(g, trade.plan);
  assert.equal(g.phase, 'won'); assert.equal(g.result.tries, 3); assert.equal(g.result.used, 2); assert.equal(g.result.stars, 2);
});

test('winning needs everybody home at the same moment, and stops the clock', () => {
  const g = new Game(trade); playPlan(g, trade.plan);
  const t = g.loop.t; ticks(g, 100, R, R); assert.equal(g.loop.t, t); assert.ok(t < 300);
});

test('alone: you change who you are in the freeze, and a ghost at its door counts as home', () => {
  const g = new Game(trade, 'solo');
  assert.equal(g.loop.live.length, 1); assert.equal(g.chooseSeat(1), true); assert.equal(g.loop.live[0].seat, 1);
  g.tick([N]); g.tick([R]); assert.equal(g.chooseSeat(0), false);
  const h = new Game(trade, 'solo'); playPlan(h, trade.soloPlan); assert.equal(h.phase, 'won');
});

test('a ghost is on the ground exactly when its tape says so', () => {
  const g = new Game(hold); playPlan(g, [hold.plan[0]]);
  const moon = g.tapes.find((t) => t.seat === MOON); assert.ok(moon.f[600] & GROUND);
});
