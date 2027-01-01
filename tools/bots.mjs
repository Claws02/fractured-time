// Computer players who don't know the trick. A room is only a puzzle if none of these simple ways wins.
import { LEVELS } from '../src/rules/levels.js';
import { Game } from '../src/rules/game.js';
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
import { follower } from '../src/rules/follower.js';
const N = { x: 0, z: 0, fast: false };
const door = (g, s) => { const d = g.room.doors[s]; return `g${d.x},${d.z},${d.f}`; };
// Each way gets a fresh start every loop: make(random) -> (game, seat, body) -> input
const ways = {
  'does nothing': () => () => N,
  'walks straight home': (r, g, s) => { const f = follower(g.room, s, door(g, s)); return (q, _, b) => f(b, q.loop.t); },
  'wanders about': (r) => { let left = 0, cur = N; return () => { if (left-- <= 0) { left = 5 + r() * 50; cur = { ...N, x: [0, 100, -100][Math.floor(r() * 3)], z: [0, 100, -100][Math.floor(r() * 3)] }; } return cur; }; },
  'waits a random while, then walks home': (r, g, s) => { const w = (r() * 8).toFixed(1), f = follower(g.room, s, `w${w} ${door(g, s)}`); return (q, _, b) => f(b, q.loop.t); },
  'stands on a random spot, then walks home': (r, g, s) => { const all = []; g.room.cells.forEach((c, i) => { if (c.length) all.push([i % g.room.W, Math.floor(i / g.room.W)]); }); const [x, z] = all[Math.floor(r() * all.length)], f = follower(g.room, s, `g${x},${z} w${(r() * 9).toFixed(1)} ${door(g, s)}`); return (q, _, b) => f(b, q.loop.t); },
};
let bad = 0;
for (const level of LEVELS.filter((l) => process.argv.length < 3 || process.argv.includes(l.id))) {
  console.log(`\n${level.name}, 100 rounds of up to 8 loops each`);
  for (const [name, make] of Object.entries(ways)) {
    let wins = 0, first = 0; const loops = [];
    for (let k = 0; k < 100; k++) {
      const r = rng(k * 97 + 5), g = new Game(level);
      for (let n = 0; n < 8 && g.phase !== 'won'; n++) {
        const bots = [make(r, g, 0), make(r, g, 1)]; g.tick([N, N]);
        g.tick([{ ...N, x: 12 }, N]);
        while (g.phase === 'run') g.tick(g.loop.live.map((b, s) => bots[s](g, s, b)));
        while (g.phase === 'rewind') g.tick([N, N]);
        if (n === 0 && g.phase === 'won') first++;
        for (const s of [0, 1]) if (g.full(s) && g.phase === 'freeze') g.dropNewest(s);
      }
      if (g.phase === 'won') { wins++; loops.push(g.result.tries); }
    }
    loops.sort((a, b) => a - b); if (first && level.par > 1) bad++;
    console.log(`  ${name.padEnd(38)} ${String(wins).padStart(5)}% get home${loops.length ? `, usually on try ${loops[loops.length >> 1]}` : ''}`);
  }
}
console.log(bad ? '\nSomebody won in a single loop!' : '\nNobody ever won in a single loop.'); process.exit(bad ? 1 : 0);
