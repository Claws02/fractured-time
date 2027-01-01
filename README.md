# Fractured Time (working title)

A co-op puzzle game. Each player lives in a different version of the same floating house and can only touch their own pieces. Every ten seconds time rewinds, and the ghost of what you just did makes whatever it touches real for everyone.

24 small 3D rooms, each with one new idea, for two people on one screen or one person alone.

## Play

Open `dist/index.html` in a browser, or run `npm start` and open http://localhost:8123/. Nothing to install.

| | Walk | Fast forward ▸▸ |
| --- | --- | --- |
| Sun | W A S D | E |
| Moon | arrow keys | Enter |
| Just me | either set | Space (Q changes who you are) |
| Controller | stick | A (Y changes who you are) |
| Touch | thumb pad | ▸▸ |

There is no jump. While time is stopped, drag the room to look around.

The first controller is Sun and the second is Moon. Hold fast forward together during a loop to skip ahead. Hold it while time is stopped to redo your last ghost.

## Check it

```
npm test          # the rules, 27 tests, a few seconds
npm run check     # plays the written plans and proves the fewest loops
npm run solve     # finds a plan for a room: npm run solve -- trade
npm run bots      # players who don't know the trick
node tools/page.mjs   # rebuilds dist/index.html after any change
```

`qa/play.mjs` plays the built page in a real browser with real key presses and touches. See `CLAUDE.md`.

## Read next

- `docs/SPEC.md`: what the game is, on one page
- `docs/RESEARCH.md`: how the best 3D puzzle games teach, and what we took
- `docs/DESIGN.md`: the first full design, with the flat levels
- `docs/STATUS.md`: what's done, what's proven, what's next
