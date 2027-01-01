// Draws a room on a canvas from the state of the rules. It never changes the game.
import { U, T } from '../rules/tuning.js';
import { STONE } from '../rules/room.js';
import { GROUND, OUT, LEFT, WAVE } from '../rules/tape.js';
import { C } from './colors.js';

const TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => { const p = (h, i) => parseInt(h.slice(i, i + 2), 16); return `rgb(${[1, 3, 5].map((i) => Math.round(lerp(p(a, i), p(b, i), k))).join()})`; };
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export function sign(g, world, x, y, r, color, line = 0) {
  g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = color; g.lineWidth = line || r * 0.2; g.lineCap = 'round';
  if (world === 0) {
    g.beginPath(); g.arc(0, 0, r * 0.48, 0, TAU); g.fill();
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
  } else {
    g.beginPath(); g.arc(0, 0, r * 0.92, 0.9, TAU - 0.9); g.arc(r * 0.5, 0, r * 0.74, TAU - 1.45, 1.45, true); g.closePath(); g.fill();
  }
  g.restore();
}

export class View {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.fx = []; this.gateUp = []; this.glow = []; this.press = []; this.home = [0, 0]; this.now = 0; this.calm = false; }
  resize() {
    const d = Math.min(globalThis.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    if (this.w !== w || this.h !== h || this.d !== d) { this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); this.w = w; this.h = h; this.d = d; }
  }
  reset() { this.fx.length = 0; this.gateUp = []; this.glow = []; this.press = []; this.home = [0, 0]; this.cam = undefined; }
  puff(type, x, y, data) { if (this.fx.length > 60) this.fx.shift(); this.fx.push({ type, x: x / U, y: y / U, at: this.now, ...data }); }

  // rect: where the room must fit, in page pixels. k: how far between the last step and the next one.
  draw(game, rect, k, dt, opt = {}) {
    this.resize(); this.now += dt;
    const g = this.g, loop = game.loop;
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    let t = loop.t + (game.phase === 'run' ? k - 1 : 0), back = false;
    if (game.phase === 'rewind') { const f = clamp((game.rewindLeft - k) / game.rewindLength); t = this.calm ? T.LOOP : T.LOOP * f * f * (3 - 2 * f); back = true; }
    t = clamp(t, 0, T.LOOP);
    this.sky(t / T.LOOP, back, opt);
    // On an upright phone with one player, the whole room would be tiny: show it small on top, and closer up below.
    if (opt.follow && rect.height > rect.width * 0.75) {
      const small = { left: rect.left, top: rect.top, width: rect.width, height: Math.min(rect.height * 0.3, rect.width * 0.27) };
      this.room(game, small, k, t, back, dt, { ...opt, names: false, map: true });
      const top = small.top + small.height + 10, big = { left: 0, top, width: this.w, height: rect.top + rect.height - top };
      this.room(game, big, k, t, back, 0, { ...opt, wide: 9.5 });
    } else this.room(game, rect, k, t, back, dt, opt);
  }
  room(game, rect, k, t, back, dt, opt) {
    const g = this.g, room = game.room, loop = game.loop;
    // rows shown: room for a hop or a gate above, and a little under the floor
    const over = room.gates.length ? 0.7 : 0, rows = room.H + over + 0.4, s = Math.min(rect.width / (opt.wide || room.W + 0.6), rect.height / rows, 92);
    let ox = rect.left + (rect.width - room.W * s) / 2; const oy = rect.top + (rect.height - rows * s) * 0.5 + over * s;
    if (opt.wide) {
      const tape = loop.mine[0], i = Math.round(t), at = back ? tape.x[i] / U : loop.live[0].x / U, half = rect.width / s / 2, want = clamp(at, half - 0.5, room.W - half + 0.5);
      this.cam = this.cam === undefined || this.calm || Math.abs(this.cam - want) > 12 ? want : lerp(this.cam, want, 0.14); ox = rect.left + rect.width / 2 - this.cam * s;
    }
    this.s = s; g.save();
    if (opt.wide) { g.beginPath(); g.rect(rect.left, rect.top, rect.width, rect.height); g.clip(); }
    g.translate(ox, oy); g.scale(s, s);
    const floor = room.H - 1;
    this.islands(room, floor);
    this.wires(room, loop, floor);
    this.doors(game, floor, dt);
    this.plates(room, loop, floor, dt);
    this.pieces(room, loop, t, floor, dt, back);
    this.gates(room, loop, floor, dt);
    // figures: ghosts under the living
    const fade = game.phase === 'rewind' && this.calm ? Math.abs(game.rewindLeft / game.rewindLength - 0.5) * 2 : 1;
    g.globalAlpha = fade;
    for (const q of loop.ghosts) {
      if (!q.alive && !(back && t <= q.brokeAt)) { this.broken(q); continue; }
      this.tapeFigure(q.tape, t, true, game, back ? 0 : this.aside(game));
    }
    if (back) for (const m of loop.mine) this.tapeFigure(m, t, false, game);
    else loop.live.forEach((b, i) => this.living(b, loop.mine[i], game, k));
    g.globalAlpha = 1;
    if (opt.names !== false) this.names(game, loop, t, back, k);
    if (!opt.map) this.effects();
    g.restore();
    if (opt.map) { g.strokeStyle = C.stoneDark; g.lineWidth = 1; g.beginPath(); g.moveTo(rect.left, rect.top + rect.height + 4.5); g.lineTo(rect.left + rect.width, rect.top + rect.height + 4.5); g.stroke(); }
  }

  sky(p, back, opt) {
    const g = this.g, w = this.w, h = this.h, dark = opt.still ? 0.25 : p;
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, mix(C.dusk[1], C.night[1], dark)); gr.addColorStop(1, mix(C.dusk[0], C.night[0], dark));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = C.ink;
    for (let i = 0; i < 70; i++) { const a = clamp(dark * 1.6 - noise(i + 9) * 0.9, 0.06, 0.75); g.globalAlpha = a; const r = 0.6 + noise(i + 50) * 1.1; g.fillRect(noise(i) * w, noise(i + 200) * h * 0.72, r, r); }
    g.globalAlpha = 1;
    // pieces of the same house, far away: never in a player's colour
    for (let i = 0; i < 9; i++) {
      const near = i % 3 === 0, z = (near ? 1.25 : 0.7) * Math.min(w, h * 1.8) / 900, x = ((noise(i * 3.3) * 1.2 - 0.1) * w), y = h * (0.1 + noise(i * 7.7) * 0.8) + (this.calm ? 0 : Math.sin(this.now * 0.35 + i) * 4);
      g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = near ? C.far2 : C.far; g.globalAlpha = 0.75;
      const q = i % 4;
      if (q === 0) { for (let j = 0; j < 5; j++) g.fillRect(-60 + j * 24, 30 - j * 15, 26, 15 + j * 15); } // stairs
      else if (q === 1) { g.fillRect(-36, -60, 10, 120); g.fillRect(26, -60, 10, 120); g.fillRect(-46, -70, 92, 12); g.fillRect(-50, 56, 100, 14); } // doorway
      else if (q === 2) { g.fillRect(-45, -45, 90, 90); g.globalAlpha = 1; g.fillStyle = mix(C.dusk[0], C.night[0], dark); for (const [a, b] of [[-37, -37], [4, -37], [-37, 4], [4, 4]]) g.fillRect(a, b, 33, 33); } // window
      else { g.beginPath(); g.moveTo(-70, 20); g.lineTo(0, -34); g.lineTo(70, 20); g.lineTo(54, 20); g.lineTo(0, -18); g.lineTo(-54, 20); g.fill(); g.fillRect(26, -40, 14, 30); } // roof
      g.restore();
    }
  }

  islands(room, floor) {
    const g = this.g;
    for (let x = 0; x < room.W;) {
      if (room.cells[floor * room.W + x] !== STONE) { x++; continue; }
      let e = x; while (e < room.W && room.cells[floor * room.W + e] === STONE) e++;
      const w = e - x;
      // rough underside
      g.beginPath(); g.moveTo(x, floor + 0.55); const n = Math.max(3, Math.round(w * 1.2));
      for (let i = 0; i <= n; i++) { const f = i / n, d = Math.sin(f * Math.PI) * Math.min(0.55, w * 0.16) + noise(x * 9 + i) * 0.16; g.lineTo(x + f * w, floor + 0.62 + d); }
      g.lineTo(e, floor + 0.55); g.closePath(); g.fillStyle = C.stoneDark; g.fill();
      g.fillStyle = C.stone; this.round(x, floor, w, 0.66, 0.09); g.fill();
      g.strokeStyle = C.stoneLine; g.lineWidth = 0.025; g.beginPath();
      for (let i = 1; i < w * 1; i++) { const q = x + i; g.moveTo(q, floor + 0.17); g.lineTo(q, floor + 0.4); g.moveTo(q - 0.5, floor + 0.4); g.lineTo(q - 0.5, floor + 0.62); }
      g.moveTo(x + 0.05, floor + 0.4); g.lineTo(e - 0.05, floor + 0.4); g.stroke();
      g.fillStyle = C.stoneTop; this.round(x, floor, w, 0.14, 0.06); g.fill();
      x = e;
    }
  }
  round(x, y, w, h, r) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); }

  wires(room, loop, floor) {
    const g = this.g;
    room.gates.forEach((gt, i) => gt.needs.forEach((p) => {
      const on = loop.pressed[p], a = room.plates[p].x + 0.5, b = gt.x0 + 0.5;
      g.strokeStyle = on ? C.green : C.greenDeep; g.lineWidth = on ? 0.09 : 0.06; g.lineCap = 'round'; g.setLineDash([0.01, 0.24]); g.lineDashOffset = on && !this.calm ? -this.now * 1.2 * Math.sign(b - a) : 0;
      g.beginPath(); g.moveTo(a, floor + 0.28); g.lineTo(b, floor + 0.28); g.stroke(); g.setLineDash([]); void i;
    }));
  }
  plates(room, loop, floor, dt) {
    const g = this.g;
    room.plates.forEach((p, i) => {
      const v = this.press[i] = lerp(this.press[i] ?? 0, loop.pressed[i] ? 1 : 0, clamp(dt * 18)), h = lerp(0.2, 0.06, v);
      g.fillStyle = C.greenDeep; this.round(p.x + 0.02, floor - 0.05, 0.96, 0.1, 0.05); g.fill();
      g.fillStyle = C.green; this.round(p.x + 0.1, floor - h, 0.8, h, 0.05); g.fill();
      if (v > 0.5) { g.globalAlpha = 0.25; g.fillStyle = C.green; this.round(p.x, floor - 0.9, 1, 0.9, 0.1); g.fill(); g.globalAlpha = 1; }
    });
  }
  gates(room, loop, floor, dt) {
    const g = this.g;
    room.gates.forEach((q, i) => {
      const v = this.gateUp[i] = this.calm ? +loop.open[i] : lerp(this.gateUp[i] ?? 0, loop.open[i] ? 1 : 0, clamp(dt * 14));
      const top = -0.35, h = floor - top;
      g.fillStyle = C.stone; this.round(q.x0 - 0.16, top - 0.2, 1.32, 0.3, 0.08); g.fill();
      g.strokeStyle = C.greenDeep; g.lineWidth = 0.05; g.setLineDash([0.12, 0.14]); g.strokeRect(q.x0 + 0.12, top + 0.1, 0.76, h - 0.12); g.setLineDash([]);
      const len = (h - 0.1) * (1 - v * 0.9);
      g.save(); g.beginPath(); g.rect(q.x0, top + 0.1, 1, h); g.clip();
      g.fillStyle = C.green; for (let j = 0; j < 3; j++) { this.round(q.x0 + 0.14 + j * 0.29, top + 0.05, 0.15, len, 0.05); g.fill(); }
      g.fillRect(q.x0 + 0.1, top + len * 0.5, 0.8, 0.11); g.fillRect(q.x0 + 0.1, top + len - 0.12, 0.8, 0.13);
      g.restore();
    });
  }
  doors(game, floor, dt) {
    const g = this.g, { room, loop } = game;
    room.doors.forEach((d, s) => {
      const on = loop.seatHome(s, game.mode === 'solo') && game.phase !== 'rewind', v = this.home[s] = lerp(this.home[s], on ? 1 : 0, clamp(dt * 12)), x = d.x, y = floor - 1.5;
      if (v > 0.02) { const gr = g.createRadialGradient(x + 0.5, floor - 0.7, 0.1, x + 0.5, floor - 0.7, 1.7); gr.addColorStop(0, C.world[s]); gr.addColorStop(1, 'transparent'); g.globalAlpha = 0.5 * v; g.fillStyle = gr; g.fillRect(x - 1.2, floor - 2.4, 3.4, 2.4); g.globalAlpha = 1; }
      g.beginPath(); g.moveTo(x + 0.04, floor); g.lineTo(x + 0.04, y + 0.42); g.arc(x + 0.5, y + 0.46, 0.46, Math.PI, 0); g.lineTo(x + 0.96, floor); g.closePath();
      g.fillStyle = mix('#141a2b', C.worldDeep[s], 0.35 + v * 0.5); g.fill(); g.strokeStyle = C.world[s]; g.lineWidth = 0.1; g.stroke();
      sign(g, s, x + 0.5, y - 0.42, 0.3, C.world[s]);
    });
  }
  pieces(room, loop, t, floor, dt, back) {
    const g = this.g;
    room.pieces.forEach((p, i) => {
      const since = loop.t - loop.touched[i], real = loop.real[i] && !back, blink = real && since > 0 ? 0.35 : 1;
      const v = this.glow[i] = lerp(this.glow[i] ?? 0, real ? blink : 0, clamp(dt * (real ? 20 : 12)));
      const x = p.x0, w = p.x1 - p.x0 + 1, y = p.y0, h = 0.5, c = C.world[p.owner];
      if (v > 0.02) {
        g.globalAlpha = v * 0.45; const gl = g.createLinearGradient(0, y - 1.1, 0, y + 0.1); gl.addColorStop(0, 'transparent'); gl.addColorStop(1, c); g.fillStyle = gl; g.fillRect(x, y - 1.1, w, 1.1);
        g.globalAlpha = v; const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, C.worldPale[p.owner]); gr.addColorStop(0.3, c); gr.addColorStop(1, C.worldDeep[p.owner]); g.fillStyle = gr; this.round(x + 0.03, y, w - 0.06, h, 0.08); g.fill();
        g.fillStyle = '#fff'; g.globalAlpha = v * 0.9; this.round(x + 0.06, y + 0.02, w - 0.12, 0.07, 0.03); g.fill(); g.globalAlpha = 1;
      }
      g.globalAlpha = 1 - v * 0.75; g.strokeStyle = c; g.lineWidth = 0.07; g.setLineDash([0.22, 0.16]); g.lineCap = 'round'; this.round(x + 0.07, y + 0.05, w - 0.14, h - 0.06, 0.08); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      sign(g, p.owner, x + w / 2, y + h / 2 + 0.01, 0.2, v > 0.5 ? '#141a2b' : c);
      void t; void floor;
    });
  }

  // One figure, feet at x,y. Sun has rays, Moon has a crescent cap, so they differ without colour.
  figure(world, x, y, o) {
    const g = this.g, c = C.world[world], air = !o.ground, walk = o.ground && o.moving, swing = walk ? Math.sin(x * 7.2) : 0, sq = o.land || 0;
    g.save(); g.translate(x, y); g.scale((o.left ? -1 : 1) * (1 + sq * 0.14), 1 - sq * 0.16);
    const a = o.ghost ? 0.5 : 1, edge = o.ghost ? c : '#fff';
    g.globalAlpha *= a;
    g.strokeStyle = o.ghost ? c : C.worldPale[world]; g.lineWidth = 0.13; g.lineCap = 'round';
    g.beginPath();
    for (const q of [-1, 1]) { const f = air ? q * 0.1 : q * 0.11 + swing * q * 0.13; g.moveTo(q * 0.1, -0.24); g.lineTo(f, air ? -0.1 - (q > 0 ? 0.06 : 0) : -0.06 - Math.max(0, swing * q) * 0.05); }
    if (o.wave) { const w = Math.sin(this.now * 16) * 0.09; g.moveTo(0.22, -0.42); g.lineTo(0.38 + w, -0.78); }
    g.stroke();
    if (world === 0) { // rays
      g.strokeStyle = c; g.lineWidth = 0.075; g.beginPath(); for (let i = 0; i < 7; i++) { const r = Math.PI + (i + 0.5) * Math.PI / 7; g.moveTo(Math.cos(r) * 0.34, -0.52 + Math.sin(r) * 0.34); g.lineTo(Math.cos(r) * 0.47, -0.52 + Math.sin(r) * 0.47); } g.stroke();
    } else { // crescent cap, drooping behind
      g.fillStyle = C.worldDeep[1]; g.strokeStyle = c; g.lineWidth = 0.04; g.beginPath(); g.moveTo(0.27, -0.7); g.quadraticCurveTo(0.08, -1.14, -0.42, -0.86); g.quadraticCurveTo(-0.16, -0.86, -0.27, -0.66); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.worldPale[1]; g.beginPath(); g.arc(-0.44, -0.84, 0.075, 0, TAU); g.fill();
    }
    g.beginPath(); g.roundRect(-0.28, -0.8, 0.56, 0.62, 0.25);
    g.fillStyle = c; g.fill(); g.strokeStyle = edge; g.lineWidth = o.ghost ? 0.05 : 0.065; if (o.ghost) g.setLineDash([0.11, 0.09]); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#141a2b'; for (const q of [0, 1]) { g.beginPath(); g.ellipse(0.02 + q * 0.16, -0.56, 0.042, o.happy ? 0.025 : 0.065, 0, 0, TAU); g.fill(); }
    g.restore();
  }
  // While time is stopped every ghost stands exactly where its player stands. Draw it half a step aside, so it can be seen.
  aside(game) { return game.phase === 'freeze' ? -0.58 : Math.max(0, 0.58 - game.loop.t * 0.03) * -1; }
  tapeFigure(tape, t, ghost, game, aside = 0) {
    const i = Math.floor(t), j = Math.min(i + 1, T.LOOP), f = tape.f[i];
    if (f & OUT) return;
    const far = Math.abs(tape.x[j] - tape.x[i]) > U, q = far ? 0 : t - i, x = lerp(tape.x[i], tape.x[j], q) / U + aside, y = lerp(tape.y[i], tape.y[j], q) / U;
    if (ghost) { // trail
      const g = this.g; g.fillStyle = C.world[tape.world];
      for (let n = 1; n <= 5; n++) { const p = i - n * 6; if (p < 0 || tape.f[p] & OUT || Math.abs(tape.x[p] - tape.x[i]) < 120) continue; g.globalAlpha = 0.22 * (1 - n / 6); g.beginPath(); g.arc(tape.x[p] / U, tape.y[p] / U - 0.45, 0.16 - n * 0.015, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    let wave = false; for (let n = Math.max(0, i - T.WAVE); n <= i; n++) if (tape.f[n] & WAVE) wave = true;
    this.figure(tape.world, x, y, { ghost, ground: f & GROUND, left: f & LEFT, moving: tape.x[i] !== tape.x[j], wave });
  }
  living(b, tape, game, k) {
    if (b.out) return;
    const t = game.loop.t, p = Math.max(0, t - 1), run = game.phase === 'run' && t > 0 && !(tape.f[p] & OUT);
    const x = (run ? lerp(tape.x[p], b.x, k) : b.x) / U, y = (run ? lerp(tape.y[p], b.y, k) : b.y) / U;
    const won = game.phase === 'won';
    this.figure(b.seat, x, won && !this.calm ? y - Math.abs(Math.sin(this.now * 7 + b.seat)) * 0.22 : y, { ground: b.ground, left: b.face < 0, moving: b.vx !== 0, wave: b.wave > 0 || won, happy: won });
  }
  names(game, loop, t, back, k) {
    const g = this.g, px = 1 / this.s, size = clamp(0.34, 15 * px, 0.62);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const tag = (txt, x, y, c, bold) => {
      g.font = `${bold ? 700 : 600} ${size}px "Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif`;
      const w = g.measureText(txt).width + size * 0.55; g.globalAlpha = bold ? 0.86 : 0.7; g.fillStyle = C.shade; this.round(x - w / 2, y - size * 0.62, w, size * 1.22, size * 0.4); g.fill(); g.globalAlpha = 1; g.fillStyle = c; g.fillText(txt, x, y + size * 0.05);
    };
    const i = Math.round(t), groups = [];
    for (const q of loop.ghosts) { if (!q.alive || q.tape.f[i] & OUT) continue; groups.push([q.tape.x[i] / U + (back ? 0 : this.aside(game)), q.tape.y[i] / U, String(q.tape.loop), q.tape.world]); }
    // ghosts standing in the same spot share one tag
    const done = []; for (const [x, y, n, w] of groups) { const o = done.find((d) => d.w === w && Math.abs(d.x - x) < 0.5 && Math.abs(d.y - y) < 0.4); if (o) o.n += ' ' + n; else done.push({ x, y, n, w }); }
    if (!back) for (const d of done) tag(d.n, d.x, d.y - 1.06 - size * 0.5, C.worldPale[d.w], false);
    let last = null;
    if (!back) loop.live.forEach((b, s) => { if (b.out) return; const p = loop.mine[s], q = Math.max(0, loop.t - 1), run = game.phase === 'run' && loop.t > 0 && !(p.f[q] & OUT); const x = (run ? lerp(p.x[q], b.x, k) : b.x) / U, y = (run ? lerp(p.y[q], b.y, k) : b.y) / U;
      let up = done.some((d) => Math.abs(d.x - x) < size * 2.2 && Math.abs(d.y - y) < 0.5) ? 1.3 : 0;
      if (last && Math.abs(last.x - x) < size * 3.4 && Math.abs(last.y - y) < 0.6) up = last.up + 1.3; // two names never cover each other
      last = { x, y, up }; tag(b.seat ? 'Moon' : 'Sun', x, y - 1.1 - size * (0.5 + up), C.world[b.seat], true); });
  }
  broken(q) {
    const g = this.g, x = q.bx / U, y = q.by / U - 0.45;
    g.strokeStyle = C.bad; g.lineWidth = 0.08; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1]]) { g.moveTo(x + a * 0.3, y + b * 0.3); g.lineTo(x - a * 0.3, y - b * 0.3); } g.stroke();
    sign(g, q.tape.world, x, y - 0.62, 0.2, C.world[q.tape.world]);
  }
  effects() {
    const g = this.g;
    this.fx = this.fx.filter((f) => this.now - f.at < (f.life || 0.6));
    for (const f of this.fx) {
      const p = (this.now - f.at) / (f.life || 0.6);
      g.globalAlpha = 1 - p;
      if (f.type === 'break') { g.strokeStyle = C.world[f.seat]; g.lineWidth = 0.06; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + noise(i) * 0.5, r = 0.25 + p * 0.9; g.moveTo(f.x + Math.cos(a) * r, f.y - 0.45 + Math.sin(a) * r); g.lineTo(f.x + Math.cos(a) * (r + 0.2), f.y - 0.45 + Math.sin(a) * (r + 0.2)); } g.stroke(); }
      if (f.type === 'wave') { g.strokeStyle = C.world[f.seat]; g.lineWidth = 0.05; for (let i = 1; i <= 2; i++) { g.beginPath(); g.arc(f.x, f.y - 0.6, 0.35 + p * 0.5 * i, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(f.x, f.y - 0.6, 0.35 + p * 0.5 * i, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); } }
      if (f.type === 'land' || f.type === 'back') { g.fillStyle = C.stoneTop; for (const q of [-1, 1]) { g.beginPath(); g.arc(f.x + q * (0.2 + p * 0.4), f.y - 0.05, 0.07 * (1 - p), 0, TAU); g.fill(); } }
      if (f.type === 'real') { g.strokeStyle = '#fff'; g.lineWidth = 0.05; this.round(f.x - p * 0.25, f.y - p * 0.25, f.w + p * 0.5, 0.5 + p * 0.5, 0.15); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
}
