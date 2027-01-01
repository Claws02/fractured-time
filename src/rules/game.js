// A room from the first freeze to everybody home: freeze, ten seconds, rewind, and the ghosts that are kept.
// No screen, no sound, no clock of its own. Somebody calls tick() sixty times a second.
import { T } from './tuning.js';
import { buildRoom } from './room.js';
import { Loop } from './loop.js';

const still = Object.freeze({ dir: 0, jump: false, use: false });

export class Game {
  // mode: 'two' (both seats alive in every loop) or 'solo' (one person, one seat a loop)
  constructor(level, mode = 'two', opt = {}) {
    this.level = level; this.room = buildRoom(level); this.mode = mode; this.opt = opt;
    this.restart();
  }
  restart() {
    this.tapes = []; this.number = 1; this.events = []; this.seat = 0; this.result = null; this.lastKept = true;
    this.armed = [false, false]; this.redo = [0, 0]; this.redoReady = [false, false]; this.fastFor = 0;
    this.toFreeze();
  }
  get seats() { return this.mode === 'solo' ? [this.seat] : [0, 1]; }
  get fast() { return this.phase === 'run' && this.fastFor >= T.FAST_AFTER; }
  get rewindLength() { return this.number - 1 >= T.REWIND_SHORT_FROM ? T.REWIND_SHORT : T.REWIND; }
  ghostsOf(seat) { return this.tapes.filter((t) => t.seat === seat); }
  full(seat) { return this.ghostsOf(seat).length >= T.GHOSTS_EACH; }
  say(type, data) { this.events.push({ type, ...data }); }
  takeEvents() { const e = this.events; this.events = []; return e; }

  toFreeze() {
    this.phase = 'freeze'; this.fastFor = 0;
    this.armed = [false, false]; this.redo = [0, 0]; this.redoReady = [false, false];
    this.newLoop();
  }
  newLoop() { this.loop = new Loop(this.room, this.seats, this.tapes, this.number, this.opt); }

  // Alone: choose who you are in the next loop.
  chooseSeat(seat) {
    if (this.mode !== 'solo' || this.phase !== 'freeze' || seat === this.seat) return false;
    this.seat = seat; this.toFreeze(); this.say('seat', { seat }); return true;
  }
  // Take back a player's newest ghost. Alone, it's simply the newest one, and you become that player again.
  dropNewest(seat) {
    if (this.phase !== 'freeze') return false;
    let i = this.tapes.length - 1;
    if (this.mode !== 'solo') while (i >= 0 && this.tapes[i].seat !== seat) i--;
    if (i < 0) return false;
    const [tape] = this.tapes.splice(i, 1);
    if (this.mode === 'solo') this.seat = tape.seat;
    const ready = this.redoReady, armed = this.armed;
    this.toFreeze(); this.redoReady = ready.map((r, s) => (s === seat ? false : r)); this.armed = armed;
    this.say('drop', { seat: tape.seat, loop: tape.loop });
    return true;
  }

  // inputs[seat] = { dir, jump, use }. Alone, the one person's input is used for whoever they are.
  tick(inputs) {
    const at = (s) => (this.mode === 'solo' ? inputs[0] : inputs[s]) || still;
    if (this.phase === 'freeze') {
      let go = false;
      for (const s of this.seats) {
        const i = at(s), moving = !!(i.dir || i.jump);
        if (!moving) this.armed[s] = true; else if (this.armed[s]) go = true;
        if (!i.use) { this.redoReady[s] = true; this.redo[s] = 0; }
        else if (this.redoReady[s] && (this.mode === 'solo' ? this.tapes.length : this.ghostsOf(s).length)) {
          if (++this.redo[s] >= T.REDO_HOLD) { this.dropNewest(s); return; }
        }
      }
      if (!go) return;
      this.phase = 'run'; this.say('go');
      for (const b of this.loop.live) b.useHeld = !!at(b.seat).use;
    }
    if (this.phase === 'run') {
      const held = this.seats.every((s) => at(s).use);
      this.fastFor = held ? this.fastFor + 1 : 0;
      this.loop.step(this.seats.map(at));
      this.events.push(...this.loop.events.splice(0));
      if ([0, 1].every((s) => this.loop.seatHome(s, this.mode === 'solo'))) return this.win();
      if (this.loop.t >= T.LOOP) {
        this.lastKept = true;
        this.lost = [];
        for (const tape of this.loop.mine) { if (this.full(tape.seat)) { this.lastKept = false; this.lost.push(tape.seat); } else this.tapes.push(tape); }
        this.number++; this.phase = 'rewind'; this.rewindLeft = this.rewindLength; this.say('rewind', { kept: this.lastKept });
      }
      return;
    }
    if (this.phase === 'rewind' && --this.rewindLeft <= 0) {
      if (this.mode === 'solo') this.seat = 1 - this.seat;
      this.toFreeze(); this.say('freeze');
    }
  }
  // Attempts are free: only the loops whose ghosts are still here count, plus this one.
  loopsUsed() { return new Set(this.tapes.map((t) => t.loop)).size + 1; }
  win() {
    const par = this.mode === 'solo' ? this.level.soloPar : this.level.par, used = this.loopsUsed();
    this.result = { used, par, tries: this.number, stars: used <= par ? 2 : 1, seconds: this.loop.t / T.STEPS_PER_SECOND };
    this.phase = 'won'; this.say('won', this.result);
  }
}
