# Fractured Time: design for review

Jan 1, 2027 · @Caleb

## The short version

**You and your friends each live in a different version of the same room. You can only touch your own version, but your ghost from ten seconds ago makes whatever it touches real for everyone.**

So nobody can help a friend directly. You help by having been there. You stand on a bridge that only exists for you, time rewinds, and your ghost stands there again while your friend walks across it.

*Image: The core rule: only Sun can stand on Sun's bridge now, but Sun's ghost makes it solid for everyone in the next loop*

The line to remember: *we each see a different now, but we share the same past.*

That one rule joins your two big ideas. Without the worlds there is nothing to share, and without the loops there is no way to share it. I checked twelve level designs with a small program. None can be finished in a single loop, and none can be finished at all if ghosts stop sharing.

## Decisions for you

1. **The core rule.** Worlds differ in what you can *touch*, and everyone can see the outlines. My pick: yes. Platforms that only one person can *see* come back later, as secrets on phones, once the basic game is fun.
2. **Time stops between loops.** The 10 seconds start at the first move. My pick: yes. It keeps your 10 seconds and removes the panic.
3. **Four players are two Suns and two Moons**, not four worlds. My pick: yes. Two outlines on screen can be read at a glance, and four can’t.
4. **Build it for the web**, with the game on the TV and phones joining by QR code. My pick: yes, in a repo of its own, reusing your room and controller code.
5. **The name.** At least three small games on itch.io are already called Fractured Time. My pick: keep it as the working title and choose a new one before anything is public. *Ten Seconds Ago* is one idea.

If you agree with all five, the next step is the two-player prototype in section 11.

## What I changed from your spec

| Your spec | My change | Why |
| --- | --- | --- |
| Some platforms are visible only to one player | Everyone sees outlines, and only the owner can touch them | One TV is one picture, so anything drawn on it is seen by the whole room |
| The world resets every 10 seconds without a break | 10 seconds of play, then a freeze with no limit | The clock should press your hands, not your thinking |
| One player acts per loop, the others wait | Everyone records in every loop | Nobody should watch for 30 seconds to do one thing |
| Ghosts press switches and hold plates | They also make their owner’s world real for everyone | Otherwise the worlds and the loops are two separate games |
| Player 4 has a fourth world | Two pairs share two worlds | Easier to read, and a pair can be in two places at once |
| Ghosts arrive as the fourth idea | Ghosts are in level 1 | Without them nobody can cooperate at all |
| A 3D platformer | 3D art, seen from the side, whole room on one screen | No camera to fight over, and nobody gets lost |

## 1. Game design document

**The goal:** get everyone home. Each player has a door with their own sign on it. When everybody stands in their own door at the same moment, the level is done.

**The ten seconds you’d show a friend:** you walk beside a ghost of your friend, and the floor appears under both of you as the ghost steps.

**What you do over and over:** go somewhere useful, and be there at the moment somebody will need it.

**Why it’s hard:** each ghost has only ten seconds. Every second it spends holding a bridge is a second it isn’t somewhere else. Staying helps your friend, and moving on does a second job.

**What players do to each other:** your past carries your friend, or drops them. If your ghost walks off early, they fall, and the answer is to move faster or ask you to redo it.

**What a good player does better:** gives one ghost two jobs, and leaves slack so a friend isn’t rushed.

### The pieces

A level uses at most three kinds of these at once.

- **Common ground:** grey stone, there for everyone.
- **Your world:** bridges, walls and lifts in your colour with your sign. Only you can touch them.
- **Plate:** works while somebody stands on it. It opens a gate or powers a lift.
- **Button:** press it once and it stays pressed until the rewind.
- **Gate:** never closes on anybody standing in it.
- **Gravity button:** sends every living player up to the ceiling. Ghosts keep walking where they walked.
- **Gem:** you carry it to the ring with the same sign. Only its owner can pick it up, or anyone can take it from its owner’s ghost.
- **Weather:** rain falls in one world only, and it sends that player back a step.

### Controls

- **Stick:** walk.
- **Jump:** hops one block. No level asks for a precise jump.
- **Use:** press, pick up, put down, hand over. With nothing in reach you wave and honk, and your ghost will do it again every loop.

That’s every control. There’s no inventory and there are no upgrades.

### The first minute

| Time | What happens | What they understand |
| --- | --- | --- |
| 0 s | Each player starts standing on their own bridge. Three words: *Get everyone home.* | The door with my sign is mine |
| 5 s | They walk to the door, step on the friend’s bridge and fall through | That bridge isn’t there for me |
| 15 s | Time rewinds. Two ghosts stand on the two bridges, which light up, until the ghosts walk off | That’s me, and my ghost makes it real |
| 60 s | Somebody says “stay there this time”, and both walk home | We did that together |

Starting on your own bridge matters. It means the very first rewind always shows the rule, whatever the players did.

### Scoring and coming back

**Score in one breath:** get home in as few loops as you can.

- **One star** for getting home and **two stars** for the fewest loops possible. The checker proves that number, so two stars is always fair.
- **Attempts are free.** Only the loops in your winning run count, so trying things costs nothing.
- **The encore:** after a win, the last ten seconds play once more with every ghost. It is also a ready-made ten-second clip to share.
- **Later:** a new room each day, made by a program and proven solvable by the checker. The checker exists today. The program that makes rooms doesn’t.

### Screens

- **Home:** one main button, *Play*. Two small ones, *Levels* and *Settings*.
- **Who is who:** colour, sign, and a name above each living player. Ghosts carry the number of the loop they came from.
- **End of a level:** loops used, the fewest possible, and one big button, *Next room*. *Again* and *Home* sit beside it.
- **Odd moments:** if the big screen’s tab is hidden or a phone drops, time freezes. If two things happen in the same instant, the order in section 5 decides.
- **Three big moments:** the rewind, a ghost lighting up a bridge somebody needs, and everybody home.

## 2. The gameplay loop

Look, play ten seconds, rewind, and now there is one more of each of you.

*Image: One loop: frozen, first move, ten seconds, home or not, rewind, new ghosts, and back to frozen*

A level takes two to four good loops. People will use more while they work it out, and that is the fun part: each loop answers one question, like *what if I stand there instead?*

Players never wait for a turn. In every loop each person records something, so a level with two players gains two ghosts a loop.

## 3. Rules for time resets

1. **Frozen start.** Everyone stands at their starting spot and nothing moves. There is no time limit.
2. **The clock starts at the first move** by anybody. A stick still held from the last loop doesn’t count until it is let go.
3. **Ten seconds.** Living players play and all ghosts replay from the same starting moment.
4. **Winning stops the clock.** If everyone is home at once, the level ends there.
5. **Ending early:** if every player holds Use, the rest of the loop runs at four times the speed.
6. **The rewind** takes one second. After the fifth loop in a room it takes half a second.
7. **Every run becomes a ghost, without asking.** Standing still counts, because standing still is often the job.
8. **Redo mine:** during the freeze, hold Use (or tap *Redo mine* on a phone) to drop your newest ghost. Hold again for the one before it. Nobody can drop yours but you.
9. **Limits:** three ghosts each with two players, two each with three or four. At the limit your next run is played but not kept, until you drop one.

### What goes back and what stays

| Goes back every loop | Stays until you leave the room |
| --- | --- |
| Players, gems, lifts | Ghosts you kept |
| Plates, buttons, gates | The loop count |
| Gravity | Secrets somebody has revealed |

### If a loop is interrupted

- **Paused or a phone drops:** the clock stops and carries on from the same instant when the player is back.
- **Lost for good:** that loop is thrown away whole. Half a loop never becomes a ghost.

## 4. Rules for the different worlds

1. **Common ground is real for everyone.**
2. **A piece of your world is real only for you.** Others fall through your bridge and walk through your wall.
3. **Your ghost shares what it touches.** While your ghost stands on your bridge, or right beside your wall, that piece is real for everyone.
4. **You, living, share nothing.** Standing on your bridge next to a friend doesn’t help them.
5. **Sharing ends a blink late.** A piece stays real for 0.25 seconds after the ghost leaves, so walking in step with a ghost is forgiving.
6. **Nothing turns solid around you.** If you’re inside a wall when it becomes real, it waits until you step out.
7. **Shared means shared, good or bad.** A wall your ghost leans on blocks your friends too.
8. **Hazards belong to worlds as well.** Rain in Sun’s world never touches Moon.
9. **Falling costs about a second.** You pop back to the last solid ground you stood on.

### How you can tell, without learning anything

| You see | It means |
| --- | --- |
| Grey stone | Everyone can use it |
| Filled in your colour, with a light on it | Real for everyone right now |
| Dashed outline with your sign | Real for you only |
| Dashed outline with another sign | Your friend can use it, and you can’t |
| A faint *?* with a friend’s sign (secrets only) | Your friend’s phone shows what is there |

### Can a world be hidden?

**Not on one TV.** Every dot on the TV is seen by everyone in the room, so no layout can show something to one player only. A controller has no screen, so a controller player has no private view at all.

Three other ways do reach the same feeling:

1. **Secrets on phones, my pick for later.** During the freeze, your phone shows a still picture of your own version, hidden pieces included. The TV shows a *?*. Once your ghost touches the piece, the TV shows it to everybody.
2. **A phone beside the controller.** A controller player can also join with a phone and use it only to look.
3. **Everyone on their own screen.** Each device draws that player’s world as the solid one, which is exactly your original idea. It fits online play later.

The looking happens only while time is frozen. Nobody has to watch a phone and a TV during the ten seconds.

*Image: What the TV and the phone show while the clock runs, and what the phone shows between loops*

## 5. How ghosts work

A ghost repeats where you went and what you did, never what you pressed. It doesn’t think, steer or react.

- **It can** walk, hop, stand on plates, press buttons, carry and hand over gems, ride lifts, and share its world.
- **It can’t** be pushed, blocked by a player, or hurt by one.
- **Players and ghosts pass through each other**, so a crowd never jams a doorway.
- **It ignores gravity.** A ghost recorded on the floor stays on the floor when you flip, and one recorded on the ceiling stays there.

### When the world has changed under a ghost

| The ghost meets | What happens |
| --- | --- |
| Ground that isn’t there this time | It **breaks**: a crackle, a small mark with its sign, and it is gone until the next loop |
| A closed gate or a wall that is now real | It breaks at that spot |
| A gem that somebody already took | It **fizzles**: it mimes the grab with empty hands and carries on |
| A button already pressed | Nothing. Pressing twice does no harm |
| A player taking the gem from its hands | It carries on empty-handed |

A broken ghost lets go of everything. A gem it carried stays where it broke. Next loop it tries again from the start.

The mark tells players exactly where a plan went wrong, which is the most useful thing the game can say.

### The order inside each step

The game always works things out in the same order, so the same loop always ends the same way.

1. See what is pressed, shared and open.
2. Ghosts act, oldest loop first, then living players by seat.
3. Lifts move and carry whoever is on them.
4. Everybody moves.
5. Check every ghost’s ground. If one breaks, check again until nothing changes.

### Why it can’t get stuck

- **Every room is rebuilt from two things only:** the map and the ghosts you kept. Drop the ghosts and you have the first loop again, so no room can ever be ruined.
- **No switch flips back and forth.** Pressing only ever does one thing, so ten ghosts pressing it are as good as one.
- **In the early rooms an extra ghost can only help.** It adds ground and holds plates. Only later rooms have shared walls, or bridges over a path somebody wanted to drop through.

## 6. Multiplayer architecture

One computer, the one drawing the big screen, runs the whole game. Phones and controllers only send it thumbs and buttons.

That avoids the hardest problem in multiplayer, keeping several copies of the game in agreement, because there is only ever one copy.

*Image: Phones and controllers become one kind of input, and the big screen's computer runs the rules, the ghost tapes and the picture*

### Phones and controllers, one game

Both are feasible without two versions. Each becomes the same three values for its seat: direction, jump, use. The rules never know which it was.

- **Phones** open a web page from a QR code on the TV. No app and no account.
- **Controllers** are read by the browser on the big screen’s computer. Xbox, PlayStation and ordinary Bluetooth gamepads use the browser’s standard layout where it recognises them.
- **Vibration:** controllers can have it in some browsers, and so can Android phones in Chrome. iPhones can’t, because Safari doesn’t offer it to web pages, so every buzz also needs a sound and a light.

### Lag

- A phone on the same Wi-Fi should feel quick, because its touches go straight to the computer.
- Mirroring to a TV is the slower part. Your CLAWGames notes estimate 100 to 300 ms, not measured. A laptop on an HDMI cable avoids it.
- Nothing in this game needs fast reactions, so it can take more lag than your fighting games.

### What can be reused

| From | Piece | State |
| --- | --- | --- |
| CLAWGames | Rooms, QR joining, a TV screen plus phone screens, a private view for each phone, a 30-second wait for a dropped phone | Tested in browsers only, by its own notes |
| ELEMENTAL | Xbox controllers and phone controllers feeding one kind of input | Live Dec 31, not tried on real ones |
| Both | Nothing for recording ghosts: the ghosts in CLAWGames races are only see-through pictures of other racers | New work |

### How many people

| Players | How it works | Evidence |
| --- | --- | --- |
| 1 | You switch worlds between loops. A ghost at its door counts as home. | Levels 1, 2, 3 and 6 take three loops alone instead of two. The rest aren’t checked alone yet |
| 2 | The main game: Sun and Moon | Levels 1 to 10 |
| 3 | Adds Star, a third world. Favours go round in a circle instead of back and forth | Level 11 |
| 4 | Two Suns and two Moons. One of a pair holds while the other goes | Level 12 takes four people two loops, and two people need three |

More people make a level *wider*, with more jobs at once, rather than longer. Each player count gets its own rooms.

### Somebody joins or leaves

- **A phone drops:** the clock freezes and the seat is kept.
- **Somebody goes home:** their ghosts stay, and their world becomes a spare seat. Anyone still playing can switch into it between loops, exactly as in solo play. No room becomes unfinishable because a friend left.
- **Somebody arrives:** they take a spare seat now, or join at the next room.

### Platform

**My pick is the web with three.js.**

| Option | For it | Against it |
| --- | --- | --- |
| Web | Phones join with no install, your room and controller code carries over, a link is enough to play | Controllers vary a little by browser. A store version needs wrapping |
| Unity | Strong tools and console builds | Phones still need a separate web page, and none of your room code carries over |
| Roblox | Players are already there | No couch play with phones as controllers |

A paid desktop version can wrap the same code later, so this doesn’t close that door.

## 7. Replay approaches compared

**Use a path tape with events.** Record where each player was at every step and what they did, then check at every step that it still makes sense.

|  | A. Record buttons, run them again | B. Record the path and the events |
| --- | --- | --- |
| If the world is the same | Perfect, if every step is exactly repeatable | Perfect |
| If a friend changed something | The ghost drifts: it walks into walls and presses the wrong things | It follows its path until it can’t, then breaks where you can see it |
| Can you plan around it | No, one small change can alter everything after it | Yes |
| Physics engine | Risky, see below | Not needed for ghosts |
| Size of one ghost | Under 1 KB | About 4 KB for 600 steps |
| Main weakness | Hard to trust | Needs the rules in section 5 for when the path no longer fits |

You warned that recorded buttons may not replay the same, and that is right. One well-known write-up found two replays of a physics engine drifting apart because the engine shuffled its own calculations, and exact decimals differ between machines too. ([Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/))

Even a perfect version of A is the wrong choice here. It answers *what would this person’s thumbs do now?* Players need *what did they do?*

### How it is built

- **Our own simple movement**, 60 fixed steps a second, positions as whole numbers, no physics engine. Nothing in the design needs things to tumble or bounce.
- **Each step of a tape holds** the position, whether the player was on ground, which way was down, and any event such as *took the Moon gem*.
- **Events are words, not buttons.** A ghost that put a gem down will never pick one up by mistake because the button is the same.
- **Lifts** are part of the rules, so they move the same way when the same plates are held.
- **The buttons are kept too**, only for testing and bug reports. Running them again must give the same path, and if it doesn’t, something is broken.
- **Speed:** eight ghosts are about 30 KB and a few hundred simple checks a step, which I’d expect any phone to manage. It hasn’t been measured.

## 8. Ten levels, plus one each for three and four players

Every level was played through by the checker, step by step, using the plan written here. The pictures are drawn from those same runs.

**What was proven for all twelve:**

- The written plan gets everyone home, in 3.25 to 8 seconds of the ten.
- It can’t be done in fewer loops.
- It can’t be done in a single loop, so the time loop is needed.
- It can’t be done in any number of loops if ghosts don’t share their world, so the worlds are needed.

**How to read the pictures:** solid figures are living players. Dashed figures are ghosts, numbered by the loop they came from. Dashed outlines are real for their owner only, and filled bridges are real for everyone. Green things are switches, and dotted lines show where the living players walked.

### 1. Trade

You each hold the bridge your friend needs.

*Image: Level 1, Trade, loop by loop*

- **Room:** a middle island, a gap on each side, and a door beyond each gap. Each player starts on their own bridge.
- **Worlds:** the left bridge is Moon’s and the right one is Sun’s. Each door is behind the *other* player’s bridge.
- **Objects:** two bridges, nothing else.
- **Goal:** Sun to the left door, Moon to the right one.
- **Loops:** 2.
- **Loop 1:** both stay on their own bridge.
- **Loop 2:** both ghosts hold the bridges, and both players cross at the same time.
- **Teaches:** the whole core rule, with no words.
- **Why it’s fun:** the first try fails in a funny way, and the fix is to do nothing, on purpose, for your friend.

### 2. Hold the Door

Your ghost holds the door, and your friend’s ghost is already waiting on the other side.

*Image: Level 2, Hold the Door, loop by loop*

- **Room:** a plate far on the left, a gate in the middle, a gap, and both doors on the right.
- **Worlds:** the bridge over the gap is Moon’s.
- **Objects:** one plate, one gate, one bridge.
- **Goal:** both to the right.
- **Loops:** 2.
- **Loop 1:** Sun stands on the plate. Moon walks through the open gate and waits on the bridge.
- **Loop 2:** Sun’s ghost opens the gate, Moon’s ghost goes through it and holds the bridge, and both players follow.
- **Teaches:** switches, and that one ghost can depend on another.
- **Why it’s fun:** you walk in behind your own past. If Sun drops that ghost, Moon’s ghost breaks against the closed gate, which shows how the chain works.

### 3. Escort

A ghost can help while it is moving, if you keep up.

*Image: Level 3, Escort, loop by loop*

- **Room:** like Trade, but each bridge is three separate stones.
- **Worlds:** the left stones are Moon’s and the right ones are Sun’s.
- **Objects:** six stones.
- **Goal:** Sun left, Moon right.
- **Loops:** 2.
- **Loop 1:** each walks over their own stones, pausing on each.
- **Loop 2:** each walks beside the other’s ghost. A stone is only there while the ghost is on it.
- **Teaches:** where your ghost is *and when* both matter.
- **Why it’s fun:** it looks like walking hand in hand with somebody who isn’t there. Rush in loop 1 and your friend pays for it in loop 2.

### 4. Night Shift

One ghost, two jobs.

*Image: Level 4, Night Shift, loop by loop*

- **Room:** a button behind a gap on the left. On the right a gap, a gate, another gap and a second gate before the doors.
- **Worlds:** the left bridge and the first right bridge are Sun’s. The last bridge is Moon’s.
- **Objects:** three bridges, one button, two plates, two gates.
- **Goal:** both to the far right.
- **Loops:** 3.
- **Loop 1:** Sun holds the left bridge for about three seconds, then runs to hold the right one. Moon holds the middle plate.
- **Loop 2:** Moon crosses left with Sun’s ghost, presses the button, hurries back, crosses right with the *same* ghost and waits on the last bridge. Sun goes through the gate and holds the second plate.
- **Loop 3:** four ghosts have everything open. Both walk home.
- **Teaches:** a ghost’s ten seconds are a budget.
- **Why it’s fun:** the plain way takes four loops. Finding that one ghost can work two shifts is the first moment players feel clever.

### 5. Ferry

Rides that somebody has to power.

*Image: Level 5, Ferry, loop by loop*

- **Room:** a start island with two plates, a wide gap, a small island, and the doors high up on the right.
- **Worlds:** the ferry is Sun’s and the lift is Moon’s.
- **Objects:** ferry, lift, two plates.
- **Goal:** both up to the doors.
- **Loops:** 3.
- **Loop 1:** Sun boards. Moon waits for that, then stands on the ferry’s plate.
- **Loop 2:** Moon rides beside Sun’s ghost, then boards the lift. Sun steps on the lift’s plate to send Moon up.
- **Loop 3:** two ghosts power the rides and two share them. Both players ride.
- **Teaches:** moving platforms, and leaving a pause in your run for somebody who doesn’t exist yet.
- **Why it’s fun:** the first time, somebody steps on the plate too early and the ferry leaves empty.

### 6. Umbrella

Your friend’s ghost keeps the rain off you.

*Image: Level 6, Umbrella, loop by loop*

- **Room:** two floors. Moon starts on the upper one, Sun on the lower one.
- **Worlds:** rain falls only in Sun’s world. The upper bridge, in three parts, is Moon’s.
- **Objects:** rain, one plate, one gate, a bridge in three parts.
- **Goal:** each to the right end of their own floor.
- **Loops:** 2.
- **Loop 1:** Sun holds the plate that opens Moon’s gate. Moon walks the bridge with a pause on each part.
- **Loop 2:** the part under Moon’s ghost is real, so it stops the rain. Sun walks below, in step with the ghost above.
- **Teaches:** something you share can be a roof as well as a floor, and dangers belong to worlds too.
- **Why it’s fun:** Moon never knew they were carrying an umbrella.

### 7. Upside Down

You fall up. Your ghosts don’t.

*Image: Level 7, Upside Down, loop by loop*

- **Room:** a long floor, with two tunnels along the ceiling. The tunnel ceilings have holes open to the sky.
- **Worlds:** the bridge over the left hole is Moon’s and the right one is Sun’s.
- **Objects:** a gravity button, two floor plates, two gates, two ceiling bridges.
- **Goal:** the doors at the far ends of the tunnels, standing on the ceiling.
- **Loops:** 3.
- **Loop 1:** each holds a plate at one end of the floor.
- **Loop 2:** Moon flips gravity. Both living players fall up, the two floor ghosts stay, and the gates are open. Each waits on their own ceiling bridge.
- **Loop 3:** ghosts hold the floor *and* the ceiling. Both players flip, swap bridges and get home.
- **Teaches:** gravity moves only the living, so a team can be on the floor and the ceiling at once.
- **Why it’s fun:** the plates can’t be held by anybody living once you flip. The level looks impossible until that clicks.

### 8. Gifts

You can take something from a ghost’s hands.

*Image: Level 8, Gifts, loop by loop*

- **Room:** one floor with a wall on each side. Beyond each wall are a ring for a gem and a door.
- **Worlds:** each gem belongs to one player, and so does each wall. Sun can’t pass Sun’s wall, and that is where Sun’s gem has to go. Moon has the same problem on the other side.
- **Objects:** two gems, two walls, two rings.
- **Goal:** both gems in their rings and both players in their doors.
- **Loops:** 2.
- **Loop 1:** each picks up their own gem and holds it out.
- **Loop 2:** each takes the gem from the *other’s* ghost, walks through the wall that isn’t there for them, and places it.
- **Teaches:** objects can cross between worlds, but only through the past.
- **Why it’s fun:** it is a gift exchange with ghosts, and your friend walks straight through the wall that stopped you.

### 9. Leapfrog

Build a road out of everybody you were.

*Image: Level 9, Leapfrog, loop by loop*

- **Room:** a long row of islands with three gaps, and a gate before the doors.
- **Worlds:** the bridges go Sun, Moon, Sun.
- **Objects:** three bridges, three plates, one gate that needs all three plates at once.
- **Goal:** both to the far right.
- **Loops:** 4.
- **Loop 1:** Sun holds the first bridge. Moon holds the first plate.
- **Loop 2:** Moon gets one bridge further. Sun holds the second plate.
- **Loop 3:** Sun gets one further. Moon holds the last plate.
- **Loop 4:** six ghosts hold everything, and two players run the whole road.
- **Teaches:** planning several loops ahead.
- **Why it’s fun:** the last run passes every version of yourselves, in order.

### 10. Everybody Under

The finale uses everything: bridges, gifts, gravity and trust.

*Image: Level 10, Everybody Under, loop by loop*

- **Room:** a middle island open to the sky, and an island with a roof on each side. The doors and the gem rings hang from the ceiling, behind walls.
- **Worlds:** the left bridge is Sun’s and the right one is Moon’s. Moon’s gem lies on the left island and Sun’s on the right. Each ring is behind its owner’s own wall.
- **Objects:** two bridges, two gems, two walls, two rings, and a gravity button on each side.
- **Goal:** both gems in and both home, upside down.
- **Loops:** 3.
- **Loop 1:** each holds their own bridge.
- **Loop 2:** each crosses the other’s bridge to their own gem, picks it up and holds it out.
- **Loop 3:** each goes over their own bridge and takes the gem from the ghost. They check that both are under a roof, flip, and carry it through the wall.
- **Teaches:** nothing new. It asks for everything together.
- **Why it’s fun:** flip too early and your friend, still on the middle island, falls into the sky. Everybody will do it once.

### 11. Full Circle, for three

Nobody can pay a favour back, only forward.

*Image: Level 11, Full Circle, for three players*

- **Room:** a start island with steps in the middle and three ways out.
- **Worlds:** three bridges, one each for Sun, Moon and Star.
- **Goal:** Sun’s door is past Moon’s bridge, Moon’s is past Star’s, and Star’s is past Sun’s.
- **Loops:** 2.
- **Loop 1:** each holds their own bridge. Sun waits a moment first, because the upper bridge covers the way down.
- **Loop 2:** everyone crosses somebody else’s.
- **Teaches:** the person you help is not the person who helps you.
- **Why it’s fun:** no two players can settle it between themselves, so all three have to talk.

### 12. Full House, for four

Four people do in two loops what two people need three for.

*Image: Level 12, Full House, for four players*

- **Room:** a middle island, a gap and a gate on each side, and two doors beyond each.
- **Worlds:** two Suns and two Moons. The left bridge is Moon’s, and both Suns live there.
- **Objects:** two bridges, two plates, and two gates that both need both plates.
- **Goal:** Suns left, Moons right.
- **Loops:** 2.
- **Loop 1:** one Sun and one Moon hold the bridges. The others hold the plates.
- **Loop 2:** four ghosts hold everything, and four people walk home.
- **Teaches:** splitting up the jobs.
- **Why it’s fun:** eight figures on screen, all doing something at once.

### What the checker changed

It earned its place while I was designing:

- **Everybody Under** could first be done in two loops by skipping the bridges. Moving each gem across a bridge closed that.
- **Full House** could be done by two people in two loops, by stepping off a bridge straight onto a plate. Moving the plates two steps away closed that.

## 9. Look and sound

**One sentence:** pieces of a house floating at dusk, where your friends’ rooms are chalk drawings and the past fills them in with coloured glass.

### Look

- **The place:** one house broken into floating islands. Clean geometric stairs, doorways and window frames, and every level ends at front doors. Everyone is trying to get home.
- **Yours to touch only:** a dashed chalk outline in the owner’s colour, with their sign on it.
- **Real for everyone:** the outline fills with solid, glowing glass. This is the brightest thing on screen, because it is the thing that matters.
- **Common ground:** plain pale stone. Background islands are darker and blurred, and never use a player’s colour.
- **Living players:** solid, with a white edge. **Ghosts:** see-through, dashed edge, a loop number, and a faint trail.
- **Light:** the sky is the clock. It starts at dusk and darkens over ten seconds, then sweeps back in the rewind.

### Colours

|  | Colour | Sign |
| --- | --- | --- |
| Sun | Amber `#ffb52e` | Sun with rays |
| Moon | Blue `#6f9bff` | Crescent |
| Star | Pink `#ff6fa8` | Five-point star |
| Switches and gates | Green `#57e39a` | Their own shapes |
| Background | Night blue `#141a2b` |  |

The three world colours stay apart in simulations of the three main kinds of colour blindness, and all are easy to see on the background. Colour is never the only clue, because every piece also carries its sign.

### Sound

| Moment | Sound |
| --- | --- |
| The loop running | A soft ticking rhythm. Each ghost adds its own quiet instrument, so the music grows with your plan |
| Three seconds left | The rhythm tightens and one low note rises. No alarm |
| The rewind | The last second of music played backwards, landing on the first beat |
| Use worked | A short bright note in your own pitch |
| Use did nothing | A soft honk |
| A world becomes real | Glass being struck gently, the most satisfying sound in the game |
| A ghost breaks | A dry crackle from that spot |
| A way opens | Two notes going up |
| Everybody home | All the instruments finish the tune together |

**Keeping the rewind from getting old:** it gets shorter after the fifth loop, it lands on the beat, and the music is a little fuller each time. There is no white flash, and a reduced-motion setting turns the sweep into a fade.

Music and sound effects have separate volume settings, and every important sound has something to see as well.

## 10. Critical review

**The biggest risk is not technical. It is whether watching your plan come together feels good enough to want another room.** No checker can answer that, so the prototype exists to answer it cheaply.

### Your ten questions

1. **Is 10 seconds too short?** For playing, no: every written plan ends within 8 seconds at an easy walking pace. For thinking, yes, so time now stops between loops.
2. **Do players have time to understand?** They do with the freeze. Without it, no.
3. **Does replaying get repetitive?** It can. Levels need two to four loops, waiting can be sped up, and attempts that fail can be dropped.
4. **Can players make a situation impossible?** For one loop, yes. Never for longer, because dropping ghosts always leads back to the start.
5. **Is uneven sight fun or frustrating?** On one TV it can’t be kept secret at all. Uneven *touch* gives the same need for each other and can be read at a glance.
6. **Is it too much with four?** With four worlds, I think so. With two worlds shared by two pairs, it is eight figures in two colours.
7. **Is there freedom to experiment?** Yes. Attempts cost nothing, and several levels have a plain way and a clever way.
8. **Is it worth playing again?** Partly. Once you know a puzzle, you know it. Fewest loops, other player counts and a daily room help, and this is the weakest of the ten answers.
9. **Can people understand it without instructions?** I designed level 1 so the first rewind shows the rule. Only real players can confirm it.
10. **Is it original enough?** The parts aren’t. The rule that joins them is, as far as I could find. See below.

### How it compares with games that exist

| Game | What it has | What it doesn’t |
| --- | --- | --- |
| [We Were Here Tomorrow](https://wewereheretomorrow.weki.gg/puzzles/ghosts-of-our-past) (Oct 2026) | The closest. Two players with different tools, and one chapter with a 60-second loop where each player’s last two runs replay as phantoms | One chapter of a talking game, online only, and phantoms only press and hold things |
| [BOKURA](https://store.steampowered.com/app/1801110/BOKURA) (2023) | Two players see two different worlds. 94% of 4,887 English reviews are positive | Its page mentions no loops or ghosts, and it needs two computers |
| [Degrees of Separation](<https://www.wikiwand.com/en/articles/Degrees_of_Separation_(Video_Game)>) (2019) | Two characters, one of heat and one of cold, in a co-op platformer | No recordings |
| [10-Second Ghost](https://www.gematsu.com/games/10-second-ghost) (2024) | Ten-second rounds, and each past run helps as a ghost | One player |
| [UnLoop](https://store.steampowered.com/app/2672470/UnLoop/) (2025) and [Playback Loop](https://store.steampowered.com/app/2862670/Playback_Loop/) (2024) | Working with your own recordings, well reviewed | One player |
| [Lemnis Gate](https://en.wikipedia.org/wiki/Lemnis_Gate) (2021) | 25-second loops with several players, as a shooter | Players fight each other. Its servers closed in 2023 |

**My honest answer:** “each player sees a different world, and your past selves help” is not different enough on its own. We Were Here Tomorrow already joins uneven roles with recorded selves.

What I didn’t find anywhere is *your ghost makes your world real for your friend*. That should be the headline, the first level and every trailer. I searched and read store pages and wikis, and didn’t play these games.

### Twelve ways it could fail

1. **One person solves everything and gives orders.** Every loop needs all hands at once, and phone secrets later give each player something only they know.
2. **The screen fills with ghosts.** A cap of six to eight, older ghosts fade to outlines, and only shared pieces glow.
3. **A sloppy run spoils the plan.** Redo mine drops only your own, in one press.
4. **Somebody always starts the clock too early.** It costs ten seconds at most, and a team can end a loop early. If testing shows it annoys people, the clock waits until everyone has moved.
5. **Long waits while holding a bridge.** Every loop can run fast when all agree, and levels should never ask the same person to just stand still twice in a row.
6. **“Why did I fall?”** The ghost’s mark and a crackle show where it broke, and the bridge blinks before it stops being shared.
7. **The rule is clever but not obvious.** Players start on their own bridge, so the first rewind shows it. If testers still miss it, this is the first thing to fix.
8. **Later levels feel like homework.** At most three kinds of pieces in a room, and a hint shows one ghost’s path after several failed tries.
9. **Running out of levels.** The checker makes new ones cheap to prove. Making them *good* is still hand work.
10. **Lag makes it feel loose.** Nothing needs fast reactions, sharing ends late, and a cable is recommended over mirroring.
11. **A friend leaves and the room can’t be finished.** Their world becomes a spare seat.
12. **Players find a shortcut.** The checker already caught two. It runs on every level before it ships, and a clever shortcut that is fun can stay.

## 11. Prototype roadmap

**The prototype is one place with two short rooms, Trade and Hold the Door, for two players.** It is done when two people who have never seen it finish both without being told how.

It covers your whole list: one environment, two players, two worlds, a 10-second loop, recorded movement, automatic ghosts, a switch, a gate that needs actions from more than one loop, and a clear ending.

### The test that decides

Five pairs of people who don’t know the game, nobody helping them. These limits are my starting point:

- **Go on** if four of five pairs explain the ghost rule in their own words after Trade, and four of five ask for another room.
- **Change the rule or how it is shown** if three pairs or fewer understand it.
- **Stop** if they understand it and still don’t want another room. Then it is clear but not fun, and more levels won’t fix that.

The test comes after stage 5, with plain shapes and no polish.

### Your ten stages

**Stage 1: movement**

- **Build:** the rules with fixed steps, walk, hop, fall and come back, and two players on a keyboard or controllers.
- **Needs:** nothing.
- **Done when:** the same buttons give the same path every time, 1,000 runs in a row.
- **Test:** random players for thousands of loops, watching for anyone stuck in a wall.
- **Risk:** movement that is correct but feels stiff. Tune it by hand before going on.

**Stage 2: different worlds**

- **Build:** pieces with an owner, outlines, and falling through.
- **Needs:** stage 1.
- **Done when:** a stranger can point at the screen and say which bridge is theirs.
- **Test:** still pictures shown to people, in colour and in grey.
- **Risk:** outlines read as decoration.

**Stage 3: recording the loop**

- **Build:** the freeze, the clock, the tape and the rewind.
- **Needs:** stage 1.
- **Done when:** every tape has exactly 600 steps and everything else goes back to its start.
- **Test:** compare the room before loop 1 and after every rewind. They must match exactly.
- **Risk:** something small is forgotten in the reset.

**Stage 4: ghosts**

- **Build:** playback, sharing, breaking, fizzling and Redo mine.
- **Needs:** stages 2 and 3.
- **Done when:** both levels’ written plans work in the game exactly as they do in the checker.
- **Test:** every row of the table in section 5, one by one.
- **Risk:** the order of things inside a step. That is why it is fixed on paper first.

**Stage 5: things to use**

- **Build:** plate, gate, doors, winning, and the checker running on the real rules.
- **Needs:** stage 4.
- **Done when:** both rooms can be finished and the checker agrees on the fewest loops.
- **Test:** the five pairs above. **This is the decision point.**
- **Risk:** it isn’t fun. Better to know here.

**Stage 6: playing together**

- **Build:** seats, joining, leaving, the spare seat and solo play.
- **Needs:** stage 5.
- **Done when:** any player can drop out and return in any state without breaking the room.
- **Test:** every state against every way of leaving, by script.
- **Risk:** the freeze and the clock disagreeing after a pause.

**Stage 7: levels**

- **Build:** levels 3 to 10, stars, the encore and the level screen.
- **Needs:** stages 5 and 6.
- **Done when:** the checker passes every level and testers finish the first five without a hint.
- **Test:** a clumsy computer player follows each plan up to half a second late. Any level that fails gets more slack.
- **Risk:** levels that are provable but dull. Cut them.

**Stage 8: phones**

- **Build:** the QR code, the controller page and the picture of your own world.
- **Needs:** stage 6, and your existing room code.
- **Done when:** two real phones join in under 15 seconds and play both rooms on a real TV.
- **Test:** iPhone and Android, same Wi-Fi and mobile data, one phone locked and reopened mid-loop.
- **Risk:** the biggest technical unknown, since that code hasn’t been proven on real phones yet.

**Stage 9: look and sound**

- **Build:** the house, glass and chalk, the sky clock, and music that grows.
- **Needs:** stage 7.
- **Done when:** nothing in section 4’s table got harder to read.
- **Test:** the same still-picture test as stage 2, and the rewind heard 50 times.
- **Risk:** beauty hiding the rules.

**Stage 10: testing and speed**

- **Build:** fixes, settings, accessibility and your usual game checklist.
- **Needs:** everything above.
- **Done when:** 60 frames a second on an ordinary laptop with eight ghosts, and your checklist has no failures.
- **Test:** full sessions with real groups of two, three and four.
- **Risk:** older laptops and TV browsers.

I kept your order. One suggestion: try a phone for an hour right after stage 5, because it is the riskiest piece of technology.

## 12. Open decisions

**Yours**, each with my pick: the five at the top of this page.

**Settled by testing, not by talking:**

| Question | Starting point | What would change it |
| --- | --- | --- |
| Is 10 seconds right? | 10 | Testers often run out with the plan clear in their heads, then 12 |
| Who starts the clock? | The first move | False starts annoy people |
| Is Jump needed? | Yes, one block | Nobody misses it in stage 1, then it goes |
| How many ghosts? | Three each with two players, two each with three or four | The screen gets hard to read |
| Do phone secrets add fun? | Off at first | One player keeps giving all the orders |
| How late may sharing end? | 0.25 seconds | Falls that feel unfair |

**For later, not needed now:** where it is sold and for how much, online play on separate screens, and the program that makes daily rooms.

## How this was checked

**Proven, inside a simplified model of the rules:**

- All twelve written plans work, and no ghost breaks in any of them.
- The fewest loops for each level. Where trying every possible play was quick enough, the checker did that. For the others it worked out the earliest loop in which each player could possibly touch each piece.
- No level can be finished without sharing, however many loops are used.

**The model is simpler than the game will be.** It moves in quarter-second steps on a grid of blocks, and it leaves out falling, because falling never gets you further than waiting. The checker has to run again on the real rules in stage 5.

**Not checked by anyone yet:**

- Whether it is fun, or understood in 30 seconds. Nobody has played it.
- Phones, controllers and a TV together, in real life.
- The name, beyond a web search. That isn’t a trademark check.

**Where your spec and your game skills differ**, your spec won. Your skill asks for the whole game thin and then deep, and your spec asks for ten stages. Your skill tests games against computer opponents, and this game has none, so the checker and the five pairs stand in. Your house colour for things you can use is cyan, and that sat too close to Moon’s blue, so switches are green here.

## Sources

All opened Jan 1, 2027. Several came as saved copies from late 2026.

- [We Were Here Tomorrow, store page](https://store.steampowered.com/app/2315050/We_Were_Here_Tomorrow/), and two fan guides to its loop chapter: [one](https://wewereheretomorrow.weki.gg/puzzles/ghosts-of-our-past), [two](https://wewereheretomorrow.org/walkthrough/time-loop-puzzle/)
- [BOKURA](https://store.steampowered.com/app/1801110/BOKURA), [UnLoop](https://store.steampowered.com/app/2672470/UnLoop/), [Playback Loop](https://store.steampowered.com/app/2862670/Playback_Loop/), [Timemelters](https://store.steampowered.com/app/1096140/Timemelters/)
- [10-Second Ghost](https://www.gematsu.com/games/10-second-ghost), [Lemnis Gate](https://en.wikipedia.org/wiki/Lemnis_Gate), [Echoshift](https://en.wikipedia.org/wiki/Echoshift), [other games with recorded selves](https://knexator.github.io/time-genres/record-clones)
- [Vibration support in browsers](https://caniuse.com/mdn-api_navigator_vibrate) and [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/)
- Your own notes: the TV games and live rooms pages in CLAWGames, and the design decisions in ELEMENTAL
- Seen in search results only: three games called Fractured Time on itch.io
