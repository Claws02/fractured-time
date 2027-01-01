# Status

**Jan 1, 2027. The 3D version is built: eight rooms, two people or one, on the same private page.** The flat version is commit `69ff960`.

## Proven here, by running it
- Every room can be finished: 16 written plans (two people, and alone) get everybody home with no ghost broken. For two people also with everybody a fifth of a second late.
- Nobody can do it in fewer loops than the game says, by trying everything in a version that is easier than the real game (no ten-second limit, ghosts never break). Impossible there means impossible here. One exception, Quarter Turn for two: the search is replaced by a sum, see `levels.js`.
- The same buttons give the same path, 300 runs in a row. 2,000 loops of random players: nobody stuck in a wall, and no ghost ever breaks unless somebody did something new.
- Simple players who don't know the trick: nobody wins in one loop. Trade falls to somebody who waits a while and goes home (74 of 100 within eight loops), the later rooms almost never.
- In a real Chromium: all eight rooms finished with key presses by two and by one, and with touches on a phone, upright and sideways. Also pause, redo, a breaking ghost, two thumbs at once, pretend controllers, a locked-down frame.

## Not proven
- Whether it's fun, and whether each room teaches its idea without words. That needs people.
- Real phones (Safari most of all), speed on a real phone (75 draw calls and 7,000 triangles here, which is little), real controllers, a TV, how it sounds.

## Next
1. Caleb plays all eight and says which room confused him and which was too easy.
2. Somebody who doesn't know it plays the first three while he watches.
3. Then more rooms with the same pieces, stairs and dropping to a lower floor (both work, no room uses them as its idea yet), then phones as controllers.

## Worth watching
- Does anybody look for a jump?
- Does the lift in *Going Up* leave without people?
- Is *Night Shift* the jump in difficulty it looks like?
