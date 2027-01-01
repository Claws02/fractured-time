import { follower } from '../src/rules/follower.js';
// Plays a whole written plan in the real game, freeze and rewind included. Returns what went wrong, if anything.
export function playPlan(game, plan, late = 0, trace = null) {
  const solo = game.mode === 'solo', log = { breaks: [], falls: 0, ends: [] };
  for (let k = 0; k < plan.length && game.phase !== 'won'; k++) {
    if (solo) game.chooseSeat(plan[k][0]);
    const words = solo ? [plan[k][1]] : plan[k], bots = game.seats.map((s, i) => follower(game.room, s, words[i], late));
    let started = false;
    for (let guard = 0; guard < 5000 && game.phase !== 'won'; guard++) {
      if (game.phase === 'freeze' && started) break;
      let inp = game.loop.live.map((b, i) => bots[i](b, game.loop.t));
      // In some plans nobody moves at first, so somebody gives a tiny nudge to start the clock, once the sticks were seen at rest.
      if (game.phase === 'freeze') { if (!game.armed[game.seats[0]]) inp = inp.map(() => ({ x: 0, z: 0 })); else if (inp.every((i) => !i.x && !i.z)) inp[0] = { x: 12, z: 0 }; }
      if (game.phase === 'run') started = true;
      game.tick(inp);
      if (trace && game.phase === 'run' && game.loop.t % 30 === 0) trace(k + 1, game);
      if (game.phase === 'run' && game.loop.t === 599) log.ends.push(game.loop.live.map((b) => [b.x, b.y, b.z].map((v) => +(v / 960 - 0).toFixed(1)).join()));
      for (const e of game.takeEvents()) { if (e.type === 'break') log.breaks.push(`loop ${k + 1} at ${(e.t / 60).toFixed(1)}: ${e.seat ? 'Moon' : 'Sun'} ${e.loop} ${e.why}`); if (e.type === 'fall') log.falls++; }
    }
  }
  return log;
}
