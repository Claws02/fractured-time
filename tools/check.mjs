// The level checker, on the game's own rules.
//   1. plays every written plan, for two people and alone
//   2. proves the fewest loops: tries every button at every one of the 60 steps a second, from every place a body can get to
import { U, T } from '../src/rules/tuning.js';
import { LEVELS } from '../src/rules/levels.js';
import { buildRoom } from '../src/rules/room.js';
import { newBody, moveBody } from '../src/rules/body.js';
import { Game } from '../src/rules/game.js';
import { playPlan } from './plan.mjs';

// Every place this seat could get to in loop one, trying all six button choices at every step, for as long as it likes.
// In loop one there are no ghosts, so no friend's piece is ever real.
//   gates 'given': every gate stands open, whoever holds the plate. The truth can only be less than this.
//   gates 'alone': nobody else is there, so a gate is open only while this one body holds the plate or stands in the gap.
// A hop may be pressed at any step, which covers every way of holding the button or pressing it early.
export function firstLoopReach(level, seat, gates = 'given') {
  const room = buildRoom(level), real = room.pieces.map(() => false), door = room.doors[seat];
  const allOpen = room.gates.map(() => true);
  const gatesFor = (b, was) => (gates === 'given' ? allOpen : room.gates.map((g, i) => {
    const inGap = b.x + T.HALF_WIDTH > g.x0 * U && b.x - T.HALF_WIDTH < (g.x1 + 1) * U;
    return g.needs.every((p) => Math.floor(b.x / U) === room.plates[p].x && b.y === (room.plates[p].y + 1) * U) || (was[i] && inGap);
  }));
  const key = (b, o) => (((((b.x * 8192 + b.y + 2000) * 64 + (b.vx / T.START_UP + 8)) * 64 + (b.vy + T.JUMP) / T.GRAVITY) * 2 + +b.ground) * 8 + b.coyote) * 2 + +!!o[0];
  const first = newBody(seat, room.starts[seat]), o0 = gatesFor(first, room.gates.map(() => false));
  const seen = new Set([key(first, o0)]), todo = [[first, o0]], columns = new Set(); let home = false;
  while (todo.length) {
    const [b, o] = todo.pop();
    if (b.ground) { const c = Math.floor(b.x / U); columns.add(c); if (c === door.x && b.y === (door.y + 1) * U) home = true; }
    for (let dir = -1; dir <= 1; dir++) for (let j = 0; j < 2; j++) {
      const n = { ...b }; moveBody(room, n, seat, { dir, jump: !!j }, real, o);
      if (n.out) continue; // you come back to ground you already stood on
      n.jumpHeld = false; n.memory = 0;
      const on = gatesFor(n, o), k = key(n, on);
      if (!Number.isSafeInteger(k)) throw new Error('key too big');
      if (!seen.has(k)) { seen.add(k); todo.push([n, on]); }
    }
  }
  return { home, states: seen.size, from: Math.min(...columns), to: Math.max(...columns) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let bad = 0;
  for (const level of LEVELS) {
    console.log(`\n${level.name}`);
    for (const mode of ['two', 'solo']) {
      const g = new Game(level, mode), log = playPlan(g, mode === 'solo' ? level.soloPlan : level.plan);
      const ok = g.phase === 'won' && log.breaks === 0 && g.result.used === g.result.par;
      if (!ok) bad++;
      console.log(`  ${ok ? 'ok ' : 'BAD'} written plan, ${mode === 'two' ? 'two people' : 'alone'}: home in ${g.result?.used} loops, ${g.result?.seconds.toFixed(2)} s into the last one, ${log.breaks} ghosts broken`);
    }
    const tell = (q, s, how) => console.log(`  ${s ? 'Moon' : 'Sun '} in loop one, ${how}: columns ${q.from} to ${q.to}, ${q.home ? 'could' : 'can never'} get home (${q.states.toLocaleString('en')} states)`);
    const given = [0, 1].map((s) => firstLoopReach(level, s)), alone = [0, 1].map((s) => firstLoopReach(level, s, 'alone'));
    given.forEach((q, s) => tell(q, s, 'gates given away'));
    alone.forEach((q, s) => tell(q, s, 'nobody else there'));
    // Two people: if either of them can never get home in loop one, one loop is impossible.
    const two = given.some((q) => !q.home) ? 2 : 1;
    // Alone: in the last loop only one body is alive, so the other one has to be a ghost standing at its door.
    // With two loops that ghost was made in loop one, by somebody on their own. If neither can do that, two loops are impossible.
    const solo = alone.every((q) => !q.home) ? 3 : 2;
    console.log(`  fewest loops: ${two} for two people (par ${level.par}), ${solo} alone (par ${level.soloPar}): ${two === level.par && solo === level.soloPar ? 'the written plans are the best possible' : 'DOES NOT MATCH'}`);
    if (two !== level.par || solo !== level.soloPar) bad++;
  }
  console.log(bad ? `\n${bad} problem(s)` : '\nAll good.');
  process.exit(bad ? 1 : 0);
}
