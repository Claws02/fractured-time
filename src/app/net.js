// Who is connected, and what they are to each other. Two ways:
//   tv:   this screen runs and shows the game, and up to two phones are the remotes ('pad').
//   host: two people far apart, each with the whole game on their own screen ('guest' is the other one). Both run the same rules, see rules/pair.js.
// Everything that comes in is checked, because anybody with the code can send anything. Nobody's name or address is ever sent.
import { Link, makeCode } from './link.js';
import { Pair, leadFor } from '../rules/pair.js';

const VERSION = 1, clampStick = (v) => (Number.isFinite(v) ? Math.max(-100, Math.min(100, Math.round(v))) : 0);
const session = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* fine without */ } } };
const myId = session.get('ft-id') || `${makeCode()}${makeCode()}${makeCode()}`; session.set('ft-id', myId);

export class Net {
  constructor(app) {
    this.app = app; this.link = new Link(); this.role = ''; this.code = ''; this.people = []; this.me = 0; this.pair = null; this.round = 0; this.host = null; this.heard = 0; this.fixedAt = 0; this.opened = false; this.since = 0; this.tickAt = 0; this.sums = new Map(); this.differ = 0; this.lastLate = 0; this.calmFor = 0; this.sent = '';
    this.link.onJoin = (id) => { if (this.isGuest) this.hello(id); };
    this.link.onLeave = (id) => { if (this.isGuest) { if (id === this.host) this.heard = Math.min(this.heard, Date.now() - 5000); } else { const p = this.people.find((q) => q.peer === id); if (p) this.gone(p); } };
    this.link.onMessage = (d, id) => { if (d && typeof d === 'object') this.got(d, id); };
    setInterval(() => this.everySecond(), 1000);
  }
  get online() { return this.role === 'host' || this.role === 'guest'; }
  get isGuest() { return this.role === 'knock' || this.role === 'guest' || this.role === 'pad'; }
  get here() { return this.people.filter((p) => p.here); }
  get friendHere() { return this.role === 'guest' ? this.opened : this.here.length > 0; }

  // ---------- opening and closing
  open(role) { // role: 'tv' or 'host'
    this.close(); this.role = role; this.me = 0; this.code = session.get('ft-code') || makeCode(); session.set('ft-code', this.code); this.since = Date.now();
    this.link.join(this.code).then(() => { this.opened = this.link.open; this.app.lobby(); }).catch((e) => { console.error(e); this.app.lobby('Couldn’t open a room. Check this device’s internet, then go back and try again.'); });
  }
  knock(code) { this.close(); this.role = 'knock'; this.code = code; this.since = Date.now(); this.reach(); }
  reach() { this.heard = Date.now(); this.link.join(this.code).catch((e) => console.error(e)); }
  close() { if (this.role) this.say({ t: 'bye' }); this.link.close(); this.role = ''; this.people = []; this.pair = null; this.host = null; this.opened = false; this.sent = ''; }
  say(d) { if (this.isGuest) { if (this.host) this.link.send(d, this.host); } else for (const p of this.people) if (p.here) this.link.send(d, p.peer); }
  hello(id) { this.link.send({ t: 'hi', id: myId, v: VERSION, lost: !this.opened }, id); }

  // ---------- messages
  got(d, id) {
    if (this.isGuest) {
      if (d.t === 'ok' && (!this.host || id === this.host)) { const lost = !this.opened, was = this.role; this.host = id; this.heard = Date.now(); this.role = d.role === 'tv' ? 'pad' : 'guest'; this.me = d.seat === 1 ? 1 : 0; this.opened = true; if (was !== this.role || lost) this.app.joined(); return; }
      if (d.t === 'no' && this.role === 'knock') { const why = d.why === 'full' ? 'That room already has everybody it can take.' : 'That screen runs a different version of the game. Reload the page on both.'; this.close(); this.app.lost(why); return; }
      if (id !== this.host) return; this.heard = Date.now();
      if (d.t === 'beat') this.link.send({ t: 'echo', at: d.at }, id);
      else if (d.t === 'bye') { this.close(); this.app.lost(null); }
      else if (this.role === 'pad') { if (d.t === 'tv') this.app.padShows(d); }
      else this.both(d);
      return;
    }
    if (!this.role) return;
    if (d.t === 'hi') return this.arrives(d, id);
    const p = this.people.find((q) => q.peer === id); if (!p) return; p.heard = Date.now();
    if (d.t === 'echo') { const ms = performance.now() - d.at; if (ms >= 0 && ms < 5000) { p.times.push(ms); if (p.times.length > 7) p.times.shift(); } }
    else if (d.t === 'bye') { this.people = this.people.filter((q) => q !== p); this.app.left(p, true); }
    else if (d.t === 'away') this.gone(p);
    else if (this.role === 'tv') { if (!p.here) return; if (d.t === 's') p.stick = { x: clampStick(d.x), z: clampStick(d.z), fast: d.f === 1 }; else if (d.t === 'tap') this.app.tap(d.n, String(d.label)); else if (d.t === 'do') this.app.padDoes(String(d.what), p.seat); }
    else this.both(d);
  }
  arrives(d, id) {
    if (d.v !== VERSION || typeof d.id !== 'string' || d.id.length > 40) return this.link.send({ t: 'no', why: 'old' }, id);
    const most = this.role === 'tv' ? 2 : 1; let p = this.people.find((q) => q.id === d.id); const back = !!p;
    if (!p) {
      const empty = this.people.length >= most && this.people.find((q) => !q.here); if (this.people.length >= most && !empty) return this.link.send({ t: 'no', why: 'full' }, id);
      if (empty) { p = empty; p.id = d.id; } else { p = { id: d.id, seat: this.role === 'tv' ? [0, 1].find((s) => !this.people.some((q) => q.seat === s)) : 1 }; this.people.push(p); this.people.sort((a, b) => a.seat - b.seat); }
    }
    const again = p.here && p.peer === id && !d.lost; Object.assign(p, { peer: id, here: true, heard: Date.now(), stick: { x: 0, z: 0, fast: false }, times: p.times || [], sent: '' });
    this.link.send({ t: 'ok', role: this.role, seat: p.seat }, id); for (let i = 0; i < 3; i++) setTimeout(() => this.link.send({ t: 'beat', at: performance.now() }, id), i * 120);
    if (!again) this.app.arrived(p, back);
  }
  gone(p) { if (!p.here) return; p.here = false; p.stick = { x: 0, z: 0, fast: false }; this.app.left(p, false); }

  // ---------- two people, each on their own screen
  // Only the host starts a room, so both always start the same one. The guest asks.
  choose(room) { if (this.role === 'guest') this.say({ t: 'want', room }); else if (this.here.length) this.go(room, null); }
  go(room, save) {
    const t = [...this.here[0].times].sort((a, b) => a - b), lead = leadFor(t.length ? t[t.length >> 1] : 120); this.round++;
    this.say({ t: 'go', round: this.round, room, lead, save }); this.begin(room, save, lead);
  }
  begin(room, save, lead) { this.pair = new Pair(this.me, lead); this.least = lead; this.sums.clear(); this.lastLate = this.calmFor = 0; this.app.go(room, save); }
  both(d) {
    if (d.t === 'i') { if (this.pair && d.round === this.round && !this.pair.hear(d.from, d.list)) this.repair('odd pushes'); }
    else if (d.t === 'go' && this.role === 'guest') { if (Number.isInteger(d.round) && Number.isInteger(d.lead) && d.lead > 0 && d.lead <= 18 && this.app.roomExists(d.room)) { this.round = d.round; this.begin(d.room, d.save, d.lead); } }
    else if (d.t === 'want' && this.role === 'host') { if (this.app.roomExists(d.room)) this.go(d.room, null); }
    else if (d.t === 'pause') this.app.friendPaused(); else if (d.t === 'resume') this.app.friendResumed(); else if (d.t === 'lobby') this.app.friendLobby();
    else if (d.t === 'late' && this.pair) { this.pair.lead = Math.min(18, this.pair.lead + 1); this.calmFor = 0; }
    else if (d.t === 'sum' && d.round === this.round) this.same(d.n, d.sum, 'theirs');
    else if (d.t === 'help' && this.role === 'host') this.repair('asked');
  }
  // One step: send my push, and give back both pushes if the other one is here.
  step(read) { const out = this.pair.make(read); if (out) this.say({ t: 'i', round: this.round, from: out[0], list: out[1] }); return this.pair.take(); }
  // At every freeze both say what their ghosts add up to. If it ever differs, the host's game is sent over and both go on from there.
  froze(n, sum) { if (!this.pair) return; this.say({ t: 'sum', round: this.round, n, sum }); this.same(n, sum, 'mine'); }
  same(n, sum, who) { if (!Number.isInteger(n)) return; const s = this.sums.get(n) || {}; s[who] = sum; this.sums.set(n, s); if (this.sums.size > 50) this.sums.delete(this.sums.keys().next().value); if ('mine' in s && 'theirs' in s) { this.sums.delete(n); if (s.mine !== s.theirs) this.repair('different ghosts'); } }
  repair(why) { if (Date.now() - this.fixedAt < 2000) return; this.fixedAt = Date.now(); this.differ++; console.warn('out of step:', why); if (this.role === 'guest') this.say({ t: 'help' }); else this.app.sendRoom(); }

  // ---------- a screen with phones as remotes
  sticks(alone) { const on = alone ? this.here.slice(0, 1) : [0, 1].map((s) => this.people.find((p) => p.seat === s && p.here)); return [0, 1].map((i) => on[i]?.stick || null); }
  show(what) { if (this.role !== 'tv') return; for (const p of this.people) if (p.here) { const m = { t: 'tv', ...what, you: p.seat, first: p === this.here[0] }, text = JSON.stringify(m); if (text !== p.sent) { p.sent = text; this.link.send(m, p.peer); } } }
  stick(i) { const text = `${i.x},${i.z},${i.fast}`; if (text !== this.sent) { this.sent = text; this.say({ t: 's', x: i.x, z: i.z, f: i.fast ? 1 : 0 }); } }

  // ---------- once a second: still there?
  everySecond() {
    const now = Date.now(), slept = now - this.tickAt > 3000; this.tickAt = now; if (!this.role) return;
    if (this.isGuest) {
      if (this.host) this.say({ t: 'beat' }); if (document.hidden || slept) { this.heard = Math.max(this.heard, now - 4000); return; }
      if (now - this.heard > 7000 && this.opened) { this.opened = false; this.pair = null; this.since = now; this.app.friendLost(); }
      if (!this.opened) this.app.stillTrying(now - this.since);
      if (now - this.heard > (this.role === 'knock' ? 30000 : 12000)) { this.host = null; this.reach(); }
      if (!this.host) for (const id of this.link.peers()) this.hello(id);
    } else {
      this.say({ t: 'beat', at: performance.now() }); if (!slept && !document.hidden) for (const p of this.people) if (p.here && now - p.heard > 7000) this.gone(p);
    }
    if (this.pair) { // the other's pushes come too late: ask for a longer lead. Quiet for a while: a shorter one again
      const late = this.pair.late - this.lastLate; this.lastLate = this.pair.late; if (this.app.playing() && late > 2 && late < 40) this.say({ t: 'late' });
      if (++this.calmFor >= 15 && this.pair.lead > this.least) { this.pair.lead--; this.calmFor = 8; }
    }
  }
  back() { if (this.isGuest && this.host) this.hello(this.host); } // this tab was hidden and is back
}
