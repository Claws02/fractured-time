// Computer players who don't know the trick. A room is only a puzzle if none of these simple ways wins.
import { U } from '../src/rules/tuning.js';
import { LEVELS } from '../src/rules/levels.js';
import { Game } from '../src/rules/game.js';
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const N = { dir: 0, jump: false, fast: false };
const home = (g, s, b) => { const d = g.room.doors[s].x + 0.5 - b.x / U; return Math.abs(d) < 0.3 ? 0 : Math.sign(d); };
// Each way gets a fresh start every loop: make(random) -> (game, seat, body) -> input
const ways = {
  'does nothing': () => () => N,
  'runs straight home': () => (g, s, b) => ({ ...N, dir: home(g, s, b) }),
  'runs home, hopping': () => (g, s, b) => ({ ...N, dir: home(g, s, b), jump: g.loop.t % 30 < 10 }),
  'mashes buttons': (r) => { let left = 0, cur = N; return () => { if (left-- <= 0) { left = 2 + r() * 40; cur = { ...N, dir: Math.floor(r() * 3) - 1, jump: r() < 0.3 }; } return cur; }; },
  'waits a random while, then runs home': (r) => { const w = r() * 500; return (g, s, b) => (g.loop.t < w ? N : { ...N, dir: home(g, s, b) }); },
};
let bad = 0;
for (const level of LEVELS) {
  console.log(`\n${level.name}, 200 rounds of up to 8 loops each`);
  for (const [name, make] of Object.entries(ways)) {
    let wins = 0, first = 0; const loops = [];
    for (let k = 0; k < 200; k++) {
      const r = rng(k * 97 + 5), g = new Game(level);
      for (let n = 0; n < 8 && g.phase !== 'won'; n++) {
        const bots = [make(r), make(r)]; g.tick([N, N]);
        g.tick([{ ...N, jump: true }, N]);
        while (g.phase === 'run') g.tick(g.loop.live.map((b, s) => bots[s](g, s, b)));
        while (g.phase === 'rewind') g.tick([N, N]);
        if (n === 0 && g.phase === 'won') first++;
        for (const s of [0, 1]) if (g.full(s) && g.phase === 'freeze') g.dropNewest(s);
      }
      if (g.phase === 'won') { wins++; loops.push(g.result.tries); }
    }
    loops.sort((a, b) => a - b); if (first) bad++;
    console.log(`  ${name.padEnd(38)} ${String(wins / 2).padStart(5)}% get home${loops.length ? `, usually on try ${loops[loops.length >> 1]}` : ''}`);
  }
}
console.log(bad ? '\nSomebody won in a single loop!' : '\nNobody ever won in a single loop.'); process.exit(bad ? 1 : 0);
