import { follower } from '../src/rules/follower.js';
// Plays a whole written plan in the real game, freeze and rewind included. Returns the game.
export function playPlan(game, plan, late = 0) {
  const solo = game.mode === 'solo';
  const log = { breaks: 0, falls: 0, lengths: [] };
  for (let k = 0; k < plan.length && game.phase !== 'won'; k++) {
    if (solo) game.chooseSeat(plan[k][0]);
    const bots = solo ? [follower(plan[k][1], late)] : plan[k].map((p) => follower(p, late));
    let started = false;
    for (let guard = 0; guard < 5000; guard++) {
      if (game.phase === 'freeze' && started) break;
      if (game.phase === 'won') break;
      let inp = game.loop.live.map((b, i) => bots[i](b, game.loop.t));
      // Nobody moves at first in some plans, so somebody gives a tiny nudge to start the clock, once the sticks were seen at rest.
      if (game.phase === 'freeze') { if (!game.armed[game.seats[0]]) inp = inp.map(() => ({ dir: 0 })); else inp[0] = { ...inp[0], jump: true }; }
      if (game.phase === 'run') started = true;
      game.tick(inp);
      for (const e of game.takeEvents()) { if (e.type === 'break') log.breaks++; if (e.type === 'fall') log.falls++; }
    }
  }
  return log;
}
