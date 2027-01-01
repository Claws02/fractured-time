// Every number that changes how the game plays lives here. Positions are whole numbers: one tile is U units.
export const U = 960;
export const T = Object.freeze({
  STEPS_PER_SECOND: 60,
  LOOP: 600,            // 10 seconds
  HALF_WIDTH: 300,      // a body is 0.62 of a tile wide
  HEIGHT: 800,
  WALK: 80,             // 5 tiles a second
  START_UP: 20,         // speed gained per step
  SLOW_DOWN: 20,
  GRAVITY: 12,
  JUMP: 168,            // rises 1.2 tiles, so a hop clears one block
  MAX_FALL: 252,
  COYOTE: 4,            // steps you can still hop after walking off an edge
  JUMP_MEMORY: 6,       // steps a hop pressed just before landing is remembered
  FALL_DEPTH: 1100,     // how far below the map before you are out
  BACK_AFTER: 32,       // steps out of play after a fall, about a second with the drop itself
  SHARE_LATE: 15,       // 0.25 s: how long a piece stays real after the ghost leaves
  GHOSTS_EACH: 3,
  FAST: 4,              // speed when everybody holds Use
  FAST_AFTER: 18,       // steps everybody must hold Use first
  REDO_HOLD: 42,        // steps to hold Use in the freeze
  REWIND: 60,
  REWIND_SHORT: 30,
  REWIND_SHORT_FROM: 6, // the rewind after this loop and later is the short one
  WAVE: 40,             // how long a wave shows
});
