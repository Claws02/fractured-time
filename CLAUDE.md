# Fractured Time: notes for whoever works on it next

Plain JavaScript modules, no dependencies, no build step to play. `dist/index.html` is the same code in one readable file, for hosts that want one file.

## Map
- `src/rules/` the game itself. No screen, no sound, no clock. Whole numbers, 60 steps a second.
  - `tuning.js` every number that changes how it plays
  - `levels.js` the rooms as text maps, with written plans
  - `body.js` one player's movement. `loop.js` one ten-second loop: ghosts, sharing, breaking, plates, gates. `game.js` freeze, run, rewind, redo, winning
  - `tape.js` what a ghost remembers. `follower.js` a player who follows a written plan
- `src/app/` `main.js` screens and wiring, `draw.js` the picture, `hands.js` keys, controllers and thumbs, `sound.js`, `store.js`, `colors.js`
- `tools/` `check.mjs` level checker, `bots.mjs` players without a clue, `page.mjs` writes `dist/`, `serve.mjs`
- `test/` rules tests. `qa/` browser play-through with pictures

## Before you say it's done
1. `npm test && npm run check && npm run bots`
2. `node tools/page.mjs` (always commit `dist/` with the change)
3. `node qa/play.mjs keys`, `solo`, `touch side`, `touch up`, `pads`, `frame`, `screens`, and look at `qa/shots/`. Needs `playwright-core` and a Chromium outside this repo: `TOOLS=/folder/with/node_modules`. Run the parts side by side, each takes 20 to 60 seconds.
4. Update `docs/STATUS.md` and `docs/LOG.md`

The private page Caleb plays on is this `dist/index.html`. Update that same page after a change, never make a second one.

## Rules that must not bend
- `src/rules/` never touches the page, the time of day or random numbers. The checker and the tests run the very same files as the game.
- Ghosts replay places and events, never buttons. The buttons are kept only for tests.
- The order inside a step is fixed (top of `loop.js` `settle` and `step`). Living players share nothing.
- With nothing taken back, no ghost may ever break by itself. The random test checks it.
- Positions stay multiples of 20 sideways and 12 in the air (see `tuning.js`), or the checker's full search grows too big.
- Nothing is drawn over the field while the clock runs. News goes in the one line under it.
- Every new room needs a written plan for two and for one, and must pass `npm run check`.
- `page.mjs` only understands `import { a } from './x.js'` and `export const|function|class`.

## Don't
Add levels, phones as controllers, or art before the five-pairs test in `docs/DESIGN.md` section 11 says go on. Make the repo public or publish the name: it's only a working title.
