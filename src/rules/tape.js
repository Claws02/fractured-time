// What a ghost remembers: where somebody was at each step. Never which buttons they pressed.
import { T } from './tuning.js';
export const GROUND = 1, OUT = 2, INSIDE = 4;
export class Tape {
  constructor(seat, world, loop) {
    this.seat = seat; this.world = world; this.loop = loop; this.length = 0;
    this.x = new Int32Array(T.LOOP + 1); this.y = new Int32Array(T.LOOP + 1); this.z = new Int32Array(T.LOOP + 1); this.f = new Uint8Array(T.LOOP + 1);
  }
  write(t, b, inside) { this.x[t] = b.x; this.y[t] = b.y; this.z[t] = b.z; this.f[t] = (b.firm && !b.out ? GROUND : 0) | (b.out ? OUT : 0) | (inside ? INSIDE : 0); this.length = t; }
}
