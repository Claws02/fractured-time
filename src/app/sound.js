// All sound is made here from simple tones. Nothing is loaded. Every one of them also has something to see.
export class Sound {
  constructor(settings) { this.s = settings; this.ctx = null; this.last = {}; this.beat = -1; }
  // Call from a tap, click or key press: browsers only allow sound after one.
  unlock() {
    try {
      if (!this.ctx) {
        const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
        this.ctx = new A(); const out = this.ctx.createDynamicsCompressor(); out.connect(this.ctx.destination);
        this.fx = this.ctx.createGain(); this.mu = this.ctx.createGain(); this.fx.connect(out); this.mu.connect(out); this.volume();
        const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); let q = 1; for (let i = 0; i < n; i++) { q = (q * 16807) % 2147483647; d[i] = q / 1073741823 - 1; } this.noise = b;
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  volume() { if (this.ctx) { this.fx.gain.value = (this.s.sfx / 10) ** 2 * 0.9; this.mu.gain.value = (this.s.music / 10) ** 2 * 0.7; } }
  quiet(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  tone(f, at, len, vol, type = 'sine', to = this.fx, slide = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  hiss(at, len, vol, from, to) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, 0, len + 0.02);
  }
  play(name, seat = 0, soft = false) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.s.sfx) return;
    if (c.currentTime - (this.last[name] ?? -1) < 0.07) return; this.last[name] = c.currentTime;
    const v = soft ? 0.35 : 1, p = seat ? 1.335 : 1;
    if (name === 'press') { this.tone(220, 0, 0.08, 0.16, 'triangle'); this.tone(440, 0.04, 0.12, 0.12, 'triangle'); }
    else if (name === 'motor') { this.tone(98, 0, 0.7, 0.1, 'triangle', this.fx, 147); this.hiss(0, 0.6, 0.06, 200, 500); }
    else if (name === 'chalk') this.tone(660 * p, 0, 0.12, 0.1, 'square', this.fx, 440 * p);
    else if (name === 'land') this.tone(120, 0, 0.09, 0.2 * v, 'sine', this.fx, 70);
    else if (name === 'fall') this.tone(420 * p, 0, 0.45, 0.14, 'sine', this.fx, 90);
    else if (name === 'back') this.tone(262 * p, 0, 0.16, 0.14, 'triangle', this.fx, 392 * p);
    else if (name === 'real') for (const [f, a, l] of [[1047, 0.2, 1.1], [1568, 0.12, 0.8], [2637, 0.06, 0.5], [4186, 0.025, 0.25]]) this.tone(f * p, 0, l, a);
    else if (name === 'unreal') this.tone(784 * p, 0, 0.25, 0.07, 'sine', this.fx, 523 * p);
    else if (name === 'break') { for (let i = 0; i < 5; i++) this.hiss(i * 0.035, 0.04, 0.5, 2400 - i * 300, 1800); this.tone(150, 0, 0.3, 0.16, 'sawtooth', this.fx, 60); }
    else if (name === 'open') { this.tone(392, 0, 0.18, 0.16, 'triangle'); this.tone(587, 0.12, 0.3, 0.16, 'triangle'); }
    else if (name === 'close') { this.tone(392, 0, 0.16, 0.13, 'triangle'); this.tone(262, 0.1, 0.25, 0.13, 'triangle'); }
    else if (name === 'rewind') { this.hiss(0, 0.85, 0.28, 300, 3200); this.tone(110, 0, 0.9, 0.12, 'triangle', this.fx, 440); }
    else if (name === 'short') { this.hiss(0, 0.42, 0.25, 400, 3200); this.tone(160, 0, 0.45, 0.1, 'triangle', this.fx, 440); }
    else if (name === 'drop') this.tone(523, 0, 0.3, 0.14, 'triangle', this.fx, 131);
    else if (name === 'won') [262, 330, 392, 523, 659, 784].forEach((f, i) => { this.tone(f, i * 0.09, 1.3 - i * 0.1, 0.15, 'triangle'); this.tone(f * 2, i * 0.09, 0.7, 0.04); });
  }
  // The soft tick under a loop. Each ghost adds its own quiet note, and the last three seconds tick twice as fast.
  rhythm(step, ghosts) {
    const every = step >= 420 ? 15 : 30, b = Math.floor(step / every);
    if (b === this.beat) return; this.beat = b;
    const c = this.ctx; if (!c || c.state !== 'running' || !this.s.music) return;
    const n = Math.floor(step / 30), chord = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]][Math.floor(n / 5) % 4];
    this.tone(step >= 420 ? 1100 : 900, 0, 0.03, 0.07, 'square', this.mu);
    if (n % 2 === 0) this.tone(chord[0] / 2, 0, 0.4, 0.16, 'triangle', this.mu);
    for (let i = 0; i < ghosts; i++) if ((n + i) % 3 === 0) this.tone(chord[i % 3] * (1 + (i >> 1) % 2), 0.02 * i, 0.3, 0.07, i % 2 ? 'sine' : 'triangle', this.mu);
    if (step === 420) this.tone(98, 0, 3, 0.07, 'sine', this.mu, 196);
  }
}
