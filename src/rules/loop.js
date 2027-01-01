// One ten-second loop: the living, the ghosts, and what is real at this moment.
import { U, T } from './tuning.js';
import { newBody, moveBody, supported, piecesInside } from './body.js';
import { Tape, GROUND, OUT, WAVE, JUMPED, LANDED, FELL } from './tape.js';

export const WORLD_OF_SEAT = [0, 1];

export class Loop {
  // seats: who is alive in this loop. tapes: every ghost that was kept, oldest first.
  constructor(room, seats, tapes, number, opt = {}) {
    this.room = room; this.number = number; this.t = 0; this.events = []; this.share = opt.share !== false;
    this.live = seats.map((s) => newBody(s, room.starts[s]));
    this.mine = seats.map((s) => new Tape(s, WORLD_OF_SEAT[s], number));
    this.buttons = seats.map(() => new Uint8Array(T.LOOP)); // kept for tests and bug reports only, never used by ghosts
    this.ghosts = tapes.map((tape) => ({ tape, alive: true, brokeAt: -1, bx: 0, by: 0 }));
    this.pressed = room.plates.map(() => false);
    this.open = room.gates.map(() => false);
    this.real = room.pieces.map(() => false);
    this.touched = room.pieces.map(() => -999);
    this.settle();
    this.live.forEach((b, i) => this.mine[i].write(0, b, 0));
    this.events.length = 0;
  }
  say(type, data) { this.events.push({ type, t: this.t, ...data }); }

  // Works out what is pressed, shared and open, and which ghosts break. Repeats until nothing changes.
  settle() {
    const { room, t } = this, wasReal = this.real.slice(), wasOpen = this.open.slice(), wasPressed = this.pressed.slice(), touchedBefore = this.touched.slice();
    const there = (g) => g.alive && !(g.tape.f[t] & OUT);
    for (;;) {
      const bodies = [];
      for (const g of this.ghosts) if (there(g)) bodies.push([g.tape.x[t], g.tape.y[t]]);
      for (const b of this.live) if (!b.out) bodies.push([b.x, b.y]);
      room.plates.forEach((p, i) => { this.pressed[i] = bodies.some(([x, y]) => Math.floor(x / U) === p.x && y === (p.y + 1) * U); });
      room.gates.forEach((g, i) => {
        this.open[i] = g.needs.every((p) => this.pressed[p]) || (wasOpen[i] && bodies.some(([x, y]) => inGap(g, x, y)));
      });
      room.pieces.forEach((p, i) => {
        const now = this.share && this.ghosts.some((g) => there(g) && g.tape.world === p.owner && touches(p, g.tape.x[t], g.tape.y[t], g.tape.f[t]));
        this.touched[i] = now ? t : touchedBefore[i];
        this.real[i] = t - this.touched[i] <= T.SHARE_LATE;
      });
      let broke = false;
      for (const g of this.ghosts) {
        if (!there(g)) continue;
        const x = g.tape.x[t], y = g.tape.y[t], w = g.tape.world;
        const noFloor = (g.tape.f[t] & GROUND) && !supported(room, w, 0, this.real, this.open, x, y);
        const inGate = room.gates.some((gate, i) => !this.open[i] && inGap(gate, x, y));
        if (noFloor || inGate) { g.alive = false; g.brokeAt = t; g.bx = x; g.by = y; broke = true; this.say('break', { seat: g.tape.seat, loop: g.tape.loop, x, y, why: noFloor ? 'floor' : 'gate' }); }
      }
      if (!broke) break;
    }
    for (const b of this.live) {
      if (b.out) continue;
      b.inside = (b.inside & piecesInside(room, WORLD_OF_SEAT[b.seat], b.x, b.y)) | insideNotReal(room, b, wasReal);
      if (b.ground && !supported(room, WORLD_OF_SEAT[b.seat], b.inside, this.real, this.open, b.x, b.y)) { b.ground = false; b.coyote = T.COYOTE; }
    }
    this.real.forEach((r, i) => { if (r !== wasReal[i]) this.say(r ? 'real' : 'unreal', { piece: i }); });
    this.open.forEach((o, i) => { if (o !== wasOpen[i]) this.say(o ? 'open' : 'close', { gate: i }); });
    this.pressed.forEach((o, i) => { if (o !== wasPressed[i]) this.say(o ? 'press' : 'release', { plate: i }); });
  }

  // inputs[i] belongs to this.live[i].
  step(inputs) {
    if (this.t >= T.LOOP) return;
    const did = this.live.map((b, i) => {
      const inp = inputs[i], use = !!inp.use && !b.useHeld;
      b.useHeld = !!inp.use;
      this.buttons[i][this.t] = (Math.sign(inp.dir | 0) + 1) | (inp.jump ? 4 : 0) | (inp.use ? 8 : 0);
      let f = 0;
      if (b.wave > 0) b.wave--;
      if (use && !b.out) { b.wave = T.WAVE; f |= WAVE; this.say('wave', { seat: b.seat, x: b.x, y: b.y }); }
      const m = moveBody(this.room, b, WORLD_OF_SEAT[b.seat], inp, this.real, this.open);
      if (m) this.say(m, { seat: b.seat, x: b.x, y: b.y });
      return f | (m === 'jump' ? JUMPED : m === 'land' ? LANDED : m === 'fall' ? FELL : 0);
    });
    this.t++;
    for (const g of this.ghosts) if (g.alive && g.tape.f[this.t] & WAVE) this.say('wave', { seat: g.tape.seat, ghost: true, x: g.tape.x[this.t], y: g.tape.y[this.t] });
    this.settle();
    this.live.forEach((b, i) => this.mine[i].write(this.t, b, did[i]));
  }

  seatHome(seat, withGhosts) {
    const d = this.room.doors[seat], at = (x, y) => Math.floor(x / U) === d.x && y === (d.y + 1) * U;
    for (const b of this.live) if (b.seat === seat && !b.out && b.ground && at(b.x, b.y)) return true;
    return withGhosts && this.ghosts.some((g) => g.alive && g.tape.seat === seat && !(g.tape.f[this.t] & OUT) && at(g.tape.x[this.t], g.tape.y[this.t]));
  }
  // Everything that must be the same after a rewind, as text.
  snapshot() { return JSON.stringify([this.t, this.live, this.pressed, this.open, this.real]); }
}
// Is a body in a gate's gap? Gates reach up past the top of the room.
const inGap = (g, x, y) => x + T.HALF_WIDTH > g.x0 * U && x - T.HALF_WIDTH < (g.x1 + 1) * U && y - T.HEIGHT < (g.y1 + 1) * U;
function touches(p, x, y, f) {
  const l = x - T.HALF_WIDTH, r = x + T.HALF_WIDTH, top = y - T.HEIGHT;
  if ((f & GROUND) && y === p.y0 * U && r > p.x0 * U && l < (p.x1 + 1) * U) return true;
  return y > p.y0 * U && top < (p.y1 + 1) * U && (r === p.x0 * U || l === (p.x1 + 1) * U);
}
// A piece that turns solid around you waits until you have stepped out.
function insideNotReal(room, b, wasReal) {
  const now = piecesInside(room, WORLD_OF_SEAT[b.seat], b.x, b.y);
  let m = 0;
  for (let i = 0; i < room.pieces.length; i++) if ((now >> i & 1) && !wasReal[i]) m |= 1 << i;
  return m;
}
