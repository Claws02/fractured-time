// Keys, controllers and thumbs all become the same three things for a seat: direction, hop, fast forward.
const KEYS = [
  { left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], fast: ['KeyS'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], fast: ['ArrowDown'] },
];
const ALONE = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['KeyW', 'ArrowUp', 'Space'], fast: ['KeyS', 'ArrowDown'] };

export class Hands {
  constructor() {
    this.down = new Set(); this.tapped = new Set(); this.solo = false; this.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
    this.touch = [0, 1].map(() => ({ dir: 0, jump: false, fast: false, jumpTap: false, fastTap: false }));
    this.onKey = null; this.onPad = null; this.onKind = null; this.padWas = []; this.pads = [];
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (this.onKey?.(e)) { e.preventDefault(); return; } if (!e.repeat) { this.down.add(e.code); this.tapped.add(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.release());
  }
  // After a menu or a rewind: ignore buttons that are still held from before, until they are let go.
  rest() { this.resting = true; }
  setKind(k) { if (k !== this.kind) { this.kind = k; this.onKind?.(k); } }
  release() { this.down.clear(); this.tapped.clear(); for (const t of this.touch) Object.assign(t, { dir: 0, jump: false, fast: false, jumpTap: false, fastTap: false }); }
  // Once a frame: controllers. The first one is Sun, the second is Moon. Button presses also work the menus.
  poll() {
    let list = []; try { list = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected); } catch { list = []; }
    this.pads = list.slice(0, 2).map((p, i) => {
      const b = (n) => !!p.buttons[n]?.pressed, x = Math.abs(p.axes[0] || 0) > 0.35 ? Math.sign(p.axes[0]) : 0, y = Math.abs(p.axes[1] || 0) > 0.6 ? Math.sign(p.axes[1]) : 0;
      const now = { dir: b(14) ? -1 : b(15) ? 1 : x, y: b(12) ? -1 : b(13) ? 1 : y, jump: b(0), fast: b(2) || b(1) || b(3), start: b(9), swap: b(4) || b(5), any: p.buttons.some((q) => q.pressed) };
      const was = this.padWas[i] || {}; this.padWas[i] = now;
      for (const k of ['jump', 'fast', 'start', 'swap']) if (now[k] && !was[k]) this.onPad?.(k, i);
      if (now.y && now.y !== was.y) this.onPad?.(now.y < 0 ? 'up' : 'down', i);
      if (now.dir && now.dir !== was.dir) this.onPad?.(now.dir < 0 ? 'left' : 'right', i);
      return now;
    });
    this.padWas.length = this.pads.length;
  }
  // Once a step. A key tapped and let go between two steps still counts.
  read(seat) {
    const k = this.solo ? ALONE : KEYS[seat], on = (names) => names.some((n) => this.down.has(n) || this.tapped.has(n));
    const t = this.touch[this.solo ? 0 : seat], pads = this.solo ? this.pads : [this.pads[seat]].filter(Boolean);
    let dir = (on(k.right) ? 1 : 0) - (on(k.left) ? 1 : 0) || t.dir; for (const p of pads) dir = dir || p.dir;
    const all = { dir, jump: on(k.jump) || t.jump || t.jumpTap || pads.some((p) => p.jump), fast: on(k.fast) || t.fast || t.fastTap || pads.some((p) => p.fast) };
    if (this.resting && seat === 0) this.restBtn = [true, true];
    if (seat === 0) this.resting = false;
    if (this.restBtn?.[seat]) { if (all.jump || all.fast) return { ...all, jump: false, fast: false }; this.restBtn[seat] = false; }
    return all;
  }
  stepped() { this.tapped.clear(); for (const t of this.touch) t.jumpTap = t.fastTap = false; }

  // A thumb stick that starts wherever the thumb lands, and stays there.
  stick(el, seat) {
    const knob = el.querySelector('i'), t = this.touch[seat]; let id = null, x0 = 0;
    const show = (x, dx) => { const r = el.getBoundingClientRect(); knob.style.left = `${Math.max(28, Math.min(r.width - 28, x + dx))}px`; };
    el.addEventListener('pointerdown', (e) => {
      if (id !== null) return; e.preventDefault(); this.setKind('touch'); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* the finger is already gone */ }
      const r = el.getBoundingClientRect(); x0 = e.clientX; show(e.clientX - r.left, 0);
      // landing well to one side already means that way, so a tap on an arrow works too
      const side = (e.clientX - r.left) / r.width; t.dir = side < 0.3 ? -1 : side > 0.7 ? 1 : 0; if (t.dir) x0 = e.clientX - t.dir * 20;
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const r = el.getBoundingClientRect(), dx = e.clientX - x0; t.dir = dx > 9 ? 1 : dx < -9 ? -1 : 0; show(e.clientX - r.left, 0); if (Math.abs(dx) > 44) x0 = e.clientX - Math.sign(dx) * 44; });
    const up = (e) => { if (e.pointerId !== id) return; id = null; t.dir = 0; knob.style.left = '50%'; };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  button(el, seat, name) {
    const t = this.touch[seat], ids = new Set();
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.setKind('touch'); ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } t[name] = t[`${name}Tap`] = true; el.classList.add('down'); });
    const up = (e) => { ids.delete(e.pointerId); if (!ids.size) { t[name] = false; el.classList.remove('down'); } };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
