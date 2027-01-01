// Every number that changes how the game plays lives here. Positions are whole numbers: one tile is U units, and so is one floor up.
export const U = 960;
export const T = Object.freeze({
  STEPS_PER_SECOND: 60,
  LOOP: 600,            // 10 seconds
  RADIUS: 270,          // a body is a little over half a tile wide
  TALL: 700,            // low enough to walk under a bridge one floor up
  STEP_UP: 340,         // the biggest step a foot takes without a lift: enough for stairs, never for a block
  WALK: 76,             // 4.75 tiles a second
  EASE: 14,             // speed gained or lost per step
  HANG: 9,              // steps you hang in the air before you drop
  GRAVITY: 11,
  MAX_FALL: 220,
  FALL_DEPTH: 2600,     // how far below the floor before you are out
  BACK_AFTER: 24,       // steps out of play after a fall, about a second with the drop itself
  LIFT: 20,             // a lift climbs one floor in 48 steps, 0.8 s
  TURN: 1,              // degrees a swing bridge turns each step: a quarter turn in 1.5 s
  SHARE_LATE: 15,       // 0.25 s: how long a piece stays real after the ghost leaves
  GHOSTS_EACH: 3,
  FAST: 5,              // speed when everybody holds fast forward
  FAST_AFTER: 12,       // steps everybody must hold it first
  REDO_HOLD: 42,        // steps to hold it in the freeze, to take back a ghost
  REWIND: 60,
  REWIND_SHORT: 30,
  REWIND_SHORT_FROM: 6, // the rewind after this loop and later is the short one
});
// Sine and cosine for whole degrees, as whole numbers out of 65536, so turning is the same on every machine.
export const ONE = 65536;
const sin = [0, 1144, 2287, 3430, 4572, 5712, 6850, 7987, 9121, 10252, 11380, 12505, 13626, 14742, 15855, 16962, 18064, 19161, 20252, 21336, 22415, 23486, 24550, 25607, 26656, 27697, 28729, 29753, 30767, 31772, 32768, 33754, 34729, 35693, 36647, 37590, 38521, 39441, 40348, 41243, 42126, 42995, 43852, 44695, 45525, 46341, 47143, 47930, 48703, 49461, 50203, 50931, 51643, 52339, 53020, 53684, 54332, 54963, 55578, 56175, 56756, 57319, 57865, 58393, 58903, 59396, 59870, 60326, 60764, 61183, 61584, 61966, 62328, 62672, 62997, 63303, 63589, 63856, 64104, 64332, 64540, 64729, 64898, 65048, 65177, 65287, 65376, 65446, 65496, 65526, 65536];
export const SIN = (d) => (d < 0 ? -sin[-d] : sin[d]);
export const COS = (d) => sin[90 - Math.abs(d)];
