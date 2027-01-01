# Fractured Time (working title)

A co-op puzzle game. Each player lives in a different version of the same floating house and can only touch their own pieces. Every ten seconds time rewinds, and the ghost of what you just did makes whatever it touches real for everyone.

This is the two-player prototype: two short rooms in plain shapes, to find out whether the idea is fun.

## Play

Open `dist/index.html` in a browser, or run `npm start` and open http://localhost:8123/. Nothing to install.

| | Walk | Hop | Fast forward |
| --- | --- | --- | --- |
| Sun | A, D | W | S |
| Moon | ←, → | ↑ | ↓ |
| Just me | either set | W, ↑ or Space | S or ↓ (Q changes who you are) |
| Controller | stick | A | X (LB changes who you are) |
| Touch | thumb pad | Jump | ▸▸ |

The first controller is Sun and the second is Moon. Hold fast forward together during a loop to skip ahead. Hold it while time is stopped to redo your last ghost.

## Check it

```
npm test          # the rules, 25 tests, a few seconds
npm run check     # plays the written plans and proves the fewest loops
npm run bots      # players who don't know the trick
node tools/page.mjs   # rebuilds dist/index.html after any change
```

`qa/play.mjs` plays the built page in a real browser with real key presses and touches. See `CLAUDE.md`.

## Read next

- `docs/SPEC.md`: what this prototype is, on one page
- `docs/DESIGN.md`: the full design, all twelve levels
- `docs/STATUS.md`: what's done, what's proven, what's next
