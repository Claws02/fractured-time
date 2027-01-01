// What a ghost remembers: where somebody was at each step and what they did. Never which buttons they pressed.
import { T } from './tuning.js';
export const GROUND = 1, OUT = 2, LEFT = 4, WAVE = 8, JUMPED = 16, LANDED = 32, FELL = 64;
export class Tape {
  constructor(seat, world, loop) {
    this.seat = seat; this.world = world; this.loop = loop; this.length = 0;
    this.x = new Int32Array(T.LOOP + 1); this.y = new Int32Array(T.LOOP + 1); this.f = new Uint8Array(T.LOOP + 1);
  }
  write(t, b, did) {
    this.x[t] = b.x; this.y[t] = b.y;
    this.f[t] = (b.ground ? GROUND : 0) | (b.out ? OUT : 0) | (b.face < 0 ? LEFT : 0) | did;
    this.length = t;
  }
}
