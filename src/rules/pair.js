// Two devices, one game. Both run the same rules, and each tells the other only which way it is pushing its stick.
// A step is played when both pushes for it are known, so the two games can never differ. Everybody's own push is sent a few steps early (the lead).
const code = (i) => (i.x + 100) * 201 + (i.z + 100) + (i.fast ? 40401 : 0) + (i.redo ? 80802 : 0), MOST = 161603;
const plain = (c) => { const redo = c >= 80802, a = c - (redo ? 80802 : 0), fast = a >= 40401, b = a - (fast ? 40401 : 0); return { x: Math.floor(b / 201) - 100, z: (b % 201) - 100, fast, redo }; };
export const LEAD = Object.freeze({ least: 2, most: 18, buffer: 240 });
export const leadFor = (msThereAndBack) => Math.max(LEAD.least, Math.min(LEAD.most, Math.ceil((msThereAndBack / 2 + 18) / (1000 / 60)) + 1));

export class Pair {
  constructor(me, lead) { this.me = me; this.lead = lead; this.at = 0; this.mine = []; this.theirs = []; this.firstMine = 0; this.firstTheirs = 0; this.late = 0; this.steps = 0; }
  // Reads my own stick until I am the lead ahead. Returns what to send: [number of the first step, pushes], or null.
  make(read) {
    const from = this.firstMine + this.mine.length, out = [];
    while (this.firstMine + this.mine.length < this.at + this.lead) { const c = code(read()); this.mine.push(c); out.push(c); }
    return out.length ? [from, out] : null;
  }
  // What the other device sent. Anything odd is refused, because anybody can send anything.
  hear(from, list) {
    if (!Number.isInteger(from) || !Array.isArray(list) || list.length > 60 || from !== this.firstTheirs + this.theirs.length || this.theirs.length + list.length > LEAD.buffer) return false;
    if (!list.every((c) => Number.isInteger(c) && c >= 0 && c <= MOST)) return false;
    this.theirs.push(...list); return true;
  }
  // The pushes of both for the next step, as [Sun, Moon], or null while we wait for the other one.
  take() {
    if (!this.mine.length || !this.theirs.length) { this.late++; return null; }
    const a = plain(this.mine.shift()), b = plain(this.theirs.shift()); this.firstMine++; this.firstTheirs++; this.at++; this.steps++;
    return this.me ? [b, a] : [a, b];
  }
  // More waiting here than the other side means to be ahead: we fell behind, and may play a step extra.
  get behind() { return this.theirs.length > LEAD.most + 4; }
  ahead() { return this.mine.map(plain); } // my own pushes that aren't played yet, for drawing me without a delay
}
