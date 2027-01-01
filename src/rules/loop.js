// One ten-second loop: the living, the ghosts, and what is real at this moment.
import { U, T, ONE } from './tuning.js';
import { LIFT } from './room.js';
import { newBody, moveBody, floorAt, insideOf, touchesBlock, SIN2, COS2 } from './body.js';
import { Tape, GROUND, OUT, INSIDE } from './tape.js';

export const WORLD_OF_SEAT = [0, 1];

export class Loop {
  // seats: who is alive in this loop. tapes: every ghost that was kept, oldest first.
  constructor(room, seats, tapes, number, opt = {}) {
    this.room = room; this.number = number; this.t = 0; this.events = []; this.share = opt.share !== false;
    this.live = seats.map((s) => newBody(s, room.starts[s]));
    this.mine = seats.map((s) => new Tape(s, WORLD_OF_SEAT[s], number));
    this.buttons = seats.map(() => new Int16Array(T.LOOP)); // kept for tests and bug reports only, never used by ghosts
    this.ghosts = tapes.map((tape) => ({ tape, alive: true, brokeAt: -1, x: 0, y: 0, z: 0 }));
    this.pressed = room.plates.map(() => false); this.weight = room.plates.map(() => 0); // weight: how many stand on it
    this.open = room.gates.map(() => false);
    this.real = room.pieces.map(() => false);
    this.touched = room.pieces.map(() => -999);
    this.lift = room.lifts.map((l) => l.from * U);
    this.angle = room.swings.map(() => 0);
    this.settle();
    this.live.forEach((b, i) => this.mine[i].write(0, b, false));
    this.events.length = 0;
  }
  say(type, data) { this.events.push({ type, t: this.t, ...data }); }
  on(needs) { return needs.every((p) => this.pressed[p]); }

  // Lifts climb and swing bridges turn while their plates are held, and go back when they aren't. Whoever stands on them goes along.
  machines() {
    const { room } = this;
    room.lifts.forEach((l, i) => {
      const want = (this.on(l.needs) ? l.to : l.from) * U, was = this.lift[i], h = was < want ? Math.min(want, was + T.LIFT) : Math.max(want, was - T.LIFT);
      if (h === was) return;
      const riders = this.live.filter((b) => b.ground && !b.out && this.under(b)?.kind === LIFT && this.under(b).id === i);
      this.lift[i] = h; for (const b of riders) b.y = h;
      if (was === l.from * U || was === l.to * U) this.say('lift', { lift: i, up: h > was });
    });
    room.swings.forEach((s, i) => {
      const want = this.on(s.needs) ? 90 : 0, was = this.angle[i], a = was < want ? Math.min(want, was + T.TURN) : Math.max(want, was - T.TURN);
      if (a === was) return;
      const d = a - was, c = COS2(Math.abs(d)), n = d < 0 ? -SIN2(-d) : SIN2(d);
      for (const b of this.live) if (b.ground && !b.out && this.under(b)?.kind === 5 && this.under(b).id === i) {
        const dx = b.x - s.x, dz = b.z - s.z; b.x = s.x + Math.round((dx * c - dz * n) / ONE); b.z = s.z + Math.round((dx * n + dz * c) / ONE);
      }
      this.angle[i] = a; if (was === 0 || was === 90) this.say('swing', { swing: i });
    });
  }
  under(b) { return floorAt(this.room, WORLD_OF_SEAT[b.seat], this, b.x, b.y, b.z, 60); }

  // Works out what is pressed, shared and open, and which ghosts break. Repeats until nothing changes.
  settle() {
    const { room, t } = this, wasReal = this.real.slice(), wasOpen = this.open.slice(), wasPressed = this.pressed.slice(), before = this.touched.slice();
    const here = (g) => g.alive && !(g.tape.f[t] & OUT);
    for (;;) {
      const bodies = [];
      for (const g of this.ghosts) if (here(g)) bodies.push([g.tape.x[t], g.tape.y[t], g.tape.z[t], g.tape.world]);
      for (const b of this.live) if (!b.out) bodies.push([b.x, b.y, b.z, WORLD_OF_SEAT[b.seat]]);
      const inTile = (x, z, cx, cz) => Math.floor(x / U) === cx && Math.floor(z / U) === cz;
      room.plates.forEach((p, i) => { this.weight[i] = bodies.filter(([x, y, z, w]) => (p.owner === undefined || p.owner === w) && inTile(x, z, p.x, p.z) && y === p.f * U).length; this.pressed[i] = (p.kind === 'button' && wasPressed[i]) || this.weight[i] >= (p.two ? 2 : 1); });
      room.gates.forEach((g, i) => {
        this.open[i] = (this.on(g.needs) && !g.shut.some((p) => this.pressed[p])) || (wasOpen[i] && bodies.some(([x, y, z]) => inGate(g, x, y, z)));
      });
      room.pieces.forEach((p, i) => {
        const now = this.share && this.ghosts.some((g) => here(g) && g.tape.world === p.owner && this.touches(p, i, g.tape, t));
        this.touched[i] = now ? t : before[i]; this.real[i] = t - this.touched[i] <= T.SHARE_LATE;
      });
      let broke = false;
      for (const g of this.ghosts) {
        if (!here(g)) continue;
        const x = g.tape.x[t], y = g.tape.y[t], z = g.tape.z[t], w = g.tape.world; let why = '';
        if (g.tape.f[t] & GROUND) { const f = floorAt(room, w, this, x, y, z, 80); if (!f || y - f.y > 80) why = 'floor'; }
        if (!why && room.gates.some((q, i) => !this.open[i] && q.cells.some(([cx, cz]) => inTile(x, z, cx, cz)) && y < (q.f + 1) * U && y + T.TALL > q.f * U)) why = 'gate';
        if (!why && !(g.tape.f[t] & INSIDE) && inWall(room, this, x, y, z)) why = 'wall';
        if (why) { g.alive = false; g.brokeAt = t; g.x = x; g.y = y; g.z = z; broke = true; this.say('break', { seat: g.tape.seat, loop: g.tape.loop, x, y, z, why }); }
      }
      if (!broke) break;
    }
    for (const b of this.live) { const f = b.ground && !b.out && this.under(b); b.firm = !!f && b.y - f.y <= T.STEP_UP; }
    this.real.forEach((r, i) => { if (r !== wasReal[i]) this.say(r ? 'real' : 'unreal', { piece: i }); });
    this.open.forEach((o, i) => { if (o !== wasOpen[i]) this.say(o ? 'open' : 'close', { gate: i }); });
    this.pressed.forEach((o, i) => { if (o !== wasPressed[i]) this.say(o ? 'press' : 'release', { plate: i }); });
  }
  // Standing on it, or right up against it.
  touches(p, i, tape, t) {
    const x = tape.x[t], y = tape.y[t], z = tape.z[t];
    if ((tape.f[t] & GROUND) && y === p.f * U) { const cx = Math.floor(x / U), cz = Math.floor(z / U); if (p.cells.some(([a, b]) => a === cx && b === cz)) return true; }
    return touchesBlock(this.room, p, x, y, z);
  }

  // inputs[i] = { x, z } from -100 to 100, for this.live[i].
  step(inputs) {
    if (this.t >= T.LOOP) return;
    this.machines();
    this.live.forEach((b, i) => {
      const inp = inputs[i]; this.buttons[i][this.t] = (inp.x + 100) * 201 + (inp.z + 100) - 20200;
      const w = WORLD_OF_SEAT[b.seat], m = moveBody(this.room, b, w, inp, this);
      if (m) this.say(m, { seat: b.seat, x: b.x, y: b.y, z: b.z });
    });
    this.t++;
    this.settle();
    this.live.forEach((b, i) => this.mine[i].write(this.t, b, (!b.out && insideOf(this.room, WORLD_OF_SEAT[b.seat], this, b.x, b.y, b.z).length > 0)));
  }

  seatHome(seat, withGhosts) {
    const d = this.room.doors[seat], at = (x, y, z) => Math.floor(x / U) === d.x && Math.floor(z / U) === d.z && y === d.f * U;
    for (const b of this.live) if (b.seat === seat && !b.out && b.firm && at(b.x, b.y, b.z)) return true;
    return withGhosts && this.ghosts.some((g) => g.alive && g.tape.seat === seat && !(g.tape.f[this.t] & OUT) && at(g.tape.x[this.t], g.tape.y[this.t], g.tape.z[this.t]));
  }
  // Everything that must be the same after a rewind, as text.
  snapshot() { return JSON.stringify([this.t, this.live, this.pressed, this.open, this.real, this.lift, this.angle]); }
}
const inGate = (g, x, y, z) => y < (g.f + 1) * U && y + T.TALL > g.f * U && g.cells.some(([cx, cz]) => x + T.RADIUS > cx * U && x - T.RADIUS < (cx + 1) * U && z + T.RADIUS > cz * U && z - T.RADIUS < (cz + 1) * U);
// The middle of a ghost in a lift that has come up where there was none. A friend's wall never breaks a ghost:
// in the ghost's own world that wall isn't there, and it only ever walked where its own world let it.
function inWall(room, st, x, y, z) {
  return room.cells[Math.floor(z / U) * room.W + Math.floor(x / U)]?.some((c) => c.kind === LIFT && st.lift[c.id] > y + T.STEP_UP);
}
