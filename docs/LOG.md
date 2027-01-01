# Log

## Jan 1, 2027: first playable
- Rules, two rooms, tests, level checker on the real rules, browser play-through.
- Found by the random players: a player who fell after standing in the gate's gap came back inside the closed gate. Fixed: a gate's gap is never a place you come back to.
- Found by looking: two names covered each other, ghosts hid behind their own player while time is stopped, a sideways phone wasted half its height. All fixed.
- Chosen along the way: *Just me* came forward from stage 6, so one person with a phone can try it. An upright phone shows the room twice, small and close up.

## Jan 1, 2027: Caleb's first try
- He wanted another round. The ghost rule clicked after his first finished room. Ghosts felt right.
- He wants more from the game, in real 3D, with rules brought in gradually.
- *Use* made no sense to him. It's now a fast-forward button (▸▸), and the wave is gone.

## Jan 1, 2027: the 3D version
- New rules for real 3D in the same whole-number style, eight rooms, the checker and random players on the same files the game runs.
- No jump. Reasons and sources in `RESEARCH.md`.
- Found by the random players: a ghost that had walked through a friend's wall broke when that wall later became real, though nobody had done anything new. Now a friend's wall never breaks a ghost. Stepping off stairs sideways could drop you into stone. Fixed.
- Found by the checker: a shorter way through Quarter Turn and through Night Shift alone. One room was widened, the other got a smaller target.
- Found by looking: the floor above looked like the floor below (now lighter), blue words on the dusk sky were hard to read (both changed), the tip about skipping ahead covered the reason a ghost broke.
- three.js 0.185.1 is the first thing in here from somebody else. It sits in `vendor/`, nothing is fetched while playing.

## Jan 1, 2027: 16 more rooms
- Caleb: "I liked that a lot. Let's make a lot more rooms."
- New pieces: plates that need two, plates with an owner, plates that shut a gate, lifts that wait upstairs, a third floor, leaning on your own wall.
- `tools/solve.mjs`: looks for the fewest loops, then works out who waits for what and tries it in the real game. It found ways nobody had planned: one person standing in a gate holds it for the other, which became its own room, Foot in the Door.
- Found by the solver: a first draft of Shut the Door could be done in one loop, and one of The Big Turn came down to a split second. Both got a second gate.
- Found by looking: stepping off a ledge said "That's only there for Sun" (now only on a friend's piece), signs on sideways gates lay on their side, and an open gate looked like a shut one from the side (its beam now turns green).
- Caleb asked for the four home buttons stacked at the bottom: Just me, Two players, Rooms, Settings. The room now plays between the words and the buttons, or beside them on a wide screen.

## Jan 1, 2027: a table, a TV and online
- Caleb asked to play online, with joysticks on either side of the screen for tabletop, and on a TV or a phone with the phone as the remote. Then: ship tabletop as soon as possible.
- Two players on a touch screen now picks *Flat on the table* (a strip at each end, turned to its player, the room from nearly above) or *Side by side*. Pause can switch.
- *TV and online*: a big screen with one or two phones as remotes, or two people each on their own screen. Online both devices run the same rules and swap only pushes (`rules/pair.js`). The finding of each other is Trystero, as in CLAWGames.
- The repo and its web page have been public since about 3:05 PM that day.
