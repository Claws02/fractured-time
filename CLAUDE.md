# Fractured Time: notes for whoever works on it next

Plain JavaScript modules and three.js (in `vendor/`, never fetched), no build step to play. `dist/index.html` is the same code in one readable file, for hosts that want one file.

## Map
- `src/rules/` the game itself. No screen, no sound, no clock. Whole numbers, 60 steps a second.
  - `tuning.js` every number that changes how it plays
  - `levels.js` the 24 rooms in three parts as text maps, one per floor, with written plans. `room.js` reads them
  - `body.js` one player's movement in 3D. `loop.js` one ten-second loop: ghosts, sharing, breaking, plates, gates, lifts, swing bridges. `game.js` freeze, run, rewind, redo, winning
  - `tape.js` what a ghost remembers. `follower.js` a player who follows a written plan
  - `pair.js` two devices, one game: both run the rules and swap only pushes
- `src/app/` `link.js` messages between devices, `net.js` who is who (TV and remotes, or two online), `pad.js` the phone as the remote. `main.js` screens and wiring, `view.js` the 3D picture, `hands.js` keys, controllers and thumbs, `sound.js`, `store.js`, `colors.js`
- `tools/` `check.mjs` level checker (`node tools/check.mjs <room>` for one), `solve.mjs` finds a way through a room and writes its plan (leaning on a wall has to be written by hand), `bots.mjs` players without a clue, `page.mjs` writes `dist/`, `serve.mjs`
- `test/` rules tests. `qa/` browser play-through with pictures

## Before you say it's done
1. `npm test && npm run check && npm run bots`
2. `node tools/page.mjs` (always commit `dist/` with the change)
3. `node qa/play.mjs keys|solo|sideways|upright [room ids]`, `pads`, `frame`, `screens`, and look at `qa/shots/`. Needs `playwright-core` and a Chromium outside this repo: `TOOLS=/folder/with/node_modules`. One or two rooms to a run, four or five runs side by side (bots and check take room ids too): a room takes as long as playing it. The room is only drawn for screenshots, since there is no graphics chip.
4. Update `docs/STATUS.md` and `docs/LOG.md`

`node qa/link.mjs tv|alone|online|lost` tries several screens at once (`REAL=1`: a real connection).

The repo and its web page (GitHub Pages, main branch) are public: a push to main is live. The private page Caleb also plays on is this `dist/index.html`; it can't reach other screens. Update that same page after a change, never make a second one.

## Rules that must not bend
- `src/rules/` never touches the page, the time of day or random numbers. The checker and the tests run the very same files as the game.
- Ghosts replay places and events, never buttons. The buttons are kept only for tests.
- The order inside a step is fixed (top of `loop.js` `settle` and `step`). Living players share nothing.
- No ghost may break unless somebody did something new (a lift called away) or took something back. A friend's wall never breaks a ghost. The random test checks it.
- No jump. Stick up is always away from you. The whole room fits an upright phone: 13 wide and 11 deep at the most.
- Plans are the slackest way, not the cleverest: if a plan only works with split-second hand-overs, write a calmer one.
- One new idea per room. See `docs/RESEARCH.md`.
- Nothing is drawn over the field while the clock runs. News goes in the one line under it.
- Every new room needs a written plan for two and for one, and must pass `npm run check`.
- `page.mjs` only understands `import { a } from './x.js'`, `import * as a`, and `export const|function|class`. Files in `vendor/` go through their own rule.

## Don't
Add bought art before Caleb asks. The name is only a working title.
