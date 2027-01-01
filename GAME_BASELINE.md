# GAME_BASELINE: Fractured Time (prototype)

Profile: minigame
Engine/kit: three.js 0.185.1 in `vendor/`
Audience: general, no data collected
Last audit: 2027-01-01, `game_audit.py --profile minigame`: see below

## Budgets
- Target: 60 fps on iPhone 15 with six ghosts
- Pixel ratio cap: 2
- Initial payload: 0.9 MB (about 0.25 MB compressed), nothing loaded after that
- Max live effects: 30. 75 draw calls, 7,000 triangles

## Theme
- Tokens: `src/app/colors.js`, repeated for the menus in `css/game.css`
- Contrast of words on the lightest part of the sky: white 9.3, grey 6.5, Sun 5.9, Moon 4.7 to 1. Sun and Moon stay apart in the three colour-blindness simulations

## Manual checks
| ID | Result | Evidence / notes |
|---|---|---|
| S4 safe areas | hook only | insets in the CSS, needs a real iPhone |
| S8 orientation | ok | both ways work, pictures from `qa/play.mjs touch` |
| S9 <= 2 taps to play | ok | one tap |
| C2 pause menu order | ok | Resume, Restart, Settings, Quit |
| C5 settings persist | ok | `store.js`, plays without storage too |
| C6 win/restart | ok | there is no losing, one tap to play again |
| C9 state x input | ok | `back()` and `onPad` in `main.js` cover every screen |
| I1 touch + keyboard | ok | all rooms finished with each |
| I2 target sizes | ok | menus 48 px, thumb buttons 76 px (60 for two on a narrow screen) |
| V3 flashing | ok | nothing full-screen flashes |
| V5 not color-only | ok | signs, rays and cap, dashes against solid |
| V6 text size | ok | 16 px and up |
| A1 audio on iPhone | not yet | needs a real iPhone |
| A3 visual cues | ok | every sound has a picture or a line of news |
| P5 60 fps on device | not yet | needs a real iPhone |
| P1 picture lost | hook only | the page pauses and builds the room again when the picture comes back |
| P7 memory flat | by design | tapes and effects are capped |
| L1 credits complete | ok | three.js, see CREDITS.md |

## Accepted exceptions
- accept: X6 - the only http address is the SVG namespace name, which is never loaded

## Accessibility features
- Reduce motion, separate rhythm and sound volume, signs as well as colours, no time limit for thinking, no jumps, every control on one hand in *Just me*
