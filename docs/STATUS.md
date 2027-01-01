# Status

**Jan 1, 2027, evening. New: flat on the table, a TV with phones as remotes, and online play.**
- Proven here: two devices always have the same ghosts in all 24 rooms, with slow messages too (tests). In a real browser: a room finished with one and with two phones as remotes, several finished online over a real connection between two pages, a friend who drops out and comes back to the same ghosts. Table: finished by a two-thumb robot in 10 of the 13 rooms tried.
- Not proven: real phones, a real TV, two different home networks. The robot did not finish Walk With Me, Double Shift and Full House on a standing phone, cause not found yet.
- Some networks keep two devices from talking straight to each other (mobile data most of all). CLAW's relay would carry those, but it does not know this game yet.

**Jan 1, 2027. 24 rooms in 3D, two people or one, on the same private page.** Caleb liked the first eight a lot and asked for many more. The flat version is commit `69ff960`, the eight-room version `f4a83eb`.

## Proven here, by running it
- Every room can be finished: 48 written plans (two people, and alone) get everybody home with no ghost broken. For two people also with everybody a fifth of a second late.
- Nobody can do it in fewer loops than the game says, by trying everything in a version that is easier than the real game (no ten-second limit, ghosts never break). Impossible there means impossible here. Three rooms lean on a sum as well as the search (Quarter Turn for two, Call the Lift, One Plate Two Bridges), see `levels.js`.
- The same buttons give the same path, 300 runs in a row. 2,000 loops of random players: nobody stuck in a wall, and no ghost ever breaks unless somebody did something new.
- Simple players who don't know the trick: nobody wins in one loop. Trade falls to somebody who waits a while and goes home (74 of 100 within eight loops), Foot in the Door to 13 of 100, every other room to 6 or fewer.
- In a real Chromium: all 24 rooms finished with key presses by two people and with touches by one on an upright phone. The first eight also with keys alone and on a sideways phone, and three of the new ones sideways. Also pause, redo, a breaking ghost, two thumbs at once, pretend controllers, a locked-down frame.

## Not proven
- Whether it's fun, and whether each room teaches its idea without words. That needs people.
- Real phones (Safari most of all), speed on a real phone (75 draw calls and 7,000 triangles here, which is little), real controllers, a TV, how it sounds.

## Next
1. Caleb plays the new ones and says which confused him, which were too easy, and whether the order is right.
2. Somebody who doesn't know it plays the first three while he watches.
3. Then phones as controllers, or harder rooms that take three and four loops (only five of 24 do for two people).

## Worth watching
- Does anybody look for a jump?
- Do people see that a crossed-out shape shuts a gate?
- Does the lift in *Going Up* leave without people?
- Is *Night Shift* the jump in difficulty it looks like?
