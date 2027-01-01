// Keys, controllers and thumbs all become the same things for a seat: which way to walk (x and z, -100 to 100) and fast forward.
const KEYS = [
  { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], fast: ['KeyE', 'KeyQ'] },
  { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], fast: ['Enter', 'ShiftRight'] },
];
const ALONE = { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], fast: ['Space', 'KeyE', 'Enter'] };

export class Hands {
  constructor() {
    this.down = new Set(); this.tapped = new Set(); this.solo = false; this.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.touch = [0, 1].map(() => ({ x: 0, z: 0, fast: false }));
    this.onKey = null; this.onPad = null; this.onKind = null; this.padWas = []; this.pads = []; this.wait = [false, false]; this.remote = [null, null]; // remote: phones that are the controllers of this screen
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (this.onKey?.(e)) { e.preventDefault(); return; } if (!e.repeat) { this.down.add(e.code); this.tapped.add(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.release());
  }
  // After a menu or a rewind: ignore a fast forward that is still held from before, until it is let go.
  rest() { this.wait = [true, true]; }
  setKind(k) { if (k !== this.kind) { this.kind = k; this.onKind?.(k); } }
  release() { this.down.clear(); this.tapped.clear(); for (const t of this.touch) Object.assign(t, { x: 0, z: 0, fast: false }); }
  // Once a frame: controllers. The first one is Sun, the second is Moon. Button presses also work the menus.
  poll() {
    let list = []; try { list = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected); } catch { list = []; }
    this.pads = list.slice(0, 2).map((p, i) => {
      const b = (n) => !!p.buttons[n]?.pressed, ax = p.axes[0] || 0, az = p.axes[1] || 0, size = Math.hypot(ax, az), k = size < 0.22 ? 0 : Math.min(1, (size - 0.22) / 0.63) / size * 100;
      const x = b(14) ? -100 : b(15) ? 100 : Math.round(ax * k), z = b(12) ? -100 : b(13) ? 100 : Math.round(az * k);
      const now = { x, z, dx: Math.abs(x) > 60 ? Math.sign(x) : 0, dy: Math.abs(z) > 60 ? Math.sign(z) : 0, ok: b(0), back: b(1), fast: b(0) || b(2) || b(7), start: b(9), swap: b(3) || b(4) || b(5) };
      const was = this.padWas[i] || {}; this.padWas[i] = now;
      for (const k2 of ['ok', 'back', 'start', 'swap']) if (now[k2] && !was[k2]) this.onPad?.(k2, i);
      if (now.dy && now.dy !== was.dy) this.onPad?.(now.dy < 0 ? 'up' : 'down', i);
      if (now.dx && now.dx !== was.dx) this.onPad?.(now.dx < 0 ? 'left' : 'right', i);
      return now;
    });
    this.padWas.length = this.pads.length;
  }
  // Once a step. A key tapped and let go between two steps still counts.
  read(seat) {
    const k = this.solo ? ALONE : KEYS[seat], on = (names) => names.some((n) => this.down.has(n) || this.tapped.has(n));
    const t = this.touch[this.solo ? 0 : seat], pads = this.solo ? this.pads : [this.pads[seat]].filter(Boolean);
    let x = ((on(k.r) ? 1 : 0) - (on(k.l) ? 1 : 0)) * 100, z = ((on(k.d) ? 1 : 0) - (on(k.u) ? 1 : 0)) * 100;
    if (!x && !z) { x = t.x; z = t.z; } for (const p of pads) if (!x && !z) { x = p.x; z = p.z; }
    const far = this.remote[seat]; if (far && !x && !z) { x = far.x; z = far.z; }
    let fast = !!far?.fast || on(k.fast) || t.fast || pads.some((p) => p.fast);
    if (this.wait[seat]) { if (fast) fast = false; else this.wait[seat] = false; }
    return { x, z, fast };
  }
  stepped() { this.tapped.clear(); }

  // A thumb stick that starts wherever the thumb lands, and stays there. The push is the way the thumb goes on the glass, also when
  // the stick is drawn turned (degrees, for somebody at the other end of the table).
  stick(el, seat, turned = () => 0) {
    const knob = el.querySelector('i'), ring = el.querySelector('b'), t = this.touch[seat]; let id = null, x0 = 0, y0 = 0;
    const put = (e, x, y) => { const r = el.getBoundingClientRect(), a = turned() * Math.PI / 180, dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2; e.style.left = `${el.offsetWidth / 2 + dx * Math.cos(a) + dy * Math.sin(a)}px`; e.style.top = `${el.offsetHeight / 2 - dx * Math.sin(a) + dy * Math.cos(a)}px`; };
    el.addEventListener('pointerdown', (e) => {
      if (id !== null) return; e.preventDefault(); this.setKind('touch'); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* the finger is already gone */ }
      x0 = e.clientX; y0 = e.clientY; put(ring, x0, y0); put(knob, x0, y0); el.classList.add('held');
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0, far = Math.hypot(dx, dy), k = far > 46 ? 46 / far : 1;
      put(knob, x0 + dx * k, y0 + dy * k); const s = far < 9 ? 0 : Math.min(1, (far - 4) / 34) / far * 100; t.x = Math.round(dx * s); t.z = Math.round(dy * s);
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; t.x = t.z = 0; el.classList.remove('held'); for (const q of [ring, knob]) q.style.left = q.style.top = ''; };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  button(el, seat) {
    const t = this.touch[seat];
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.setKind('touch'); try { el.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } t.fast = true; el.classList.add('down'); });
    const up = () => { t.fast = false; el.classList.remove('down'); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
