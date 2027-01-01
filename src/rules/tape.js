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
// A tape as plain numbers, to send to another device: where it starts, then each step's change. openTape refuses anything that isn't one.
const LANES = ['x', 'y', 'z', 'f'];
export const packTape = (t) => ({ s: t.seat, l: t.loop, d: LANES.map((k) => Array.from(t[k], (v, i) => (i ? v - t[k][i - 1] : v))) });
export function openTape(p) {
  if (!p || (p.s !== 0 && p.s !== 1) || !Number.isInteger(p.l) || p.l < 1 || p.l > 1e6 || !Array.isArray(p.d) || p.d.length !== 4) return null;
  const t = new Tape(p.s, p.s, p.l);
  for (let k = 0; k < 4; k++) { const d = p.d[k], to = t[LANES[k]]; if (!Array.isArray(d) || d.length !== T.LOOP + 1) return null; for (let i = 0, v = 0; i < d.length; i++) { if (!Number.isInteger(d[i]) || Math.abs(v += d[i]) > 1e6) return null; to[i] = v; } }
  t.length = T.LOOP; return t;
}
