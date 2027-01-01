// Draws a room in 3D from the state of the rules. It never changes the game.
import * as THREE from '../../vendor/three.module.min.js';
import { U, T } from '../rules/tuning.js';
import { GROUND, OUT } from '../rules/tape.js';
import { C } from './colors.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const OPEN = new THREE.Color('#9ff0c6'), FONT = '"Avenir Next",Avenir,"Segoe UI",system-ui,sans-serif';
const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...more });
const flat = (color, more = {}) => new THREE.MeshBasicMaterial({ color, ...more });

// ---------- small pictures on things: signs, symbols, names
function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function signPicture(world, color) {
  return paint(128, 128, (g) => {
    g.translate(64, 64); g.fillStyle = g.strokeStyle = color; g.lineWidth = 11; g.lineCap = 'round';
    if (world === 0) { g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.fill(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.moveTo(Math.cos(a) * 39, Math.sin(a) * 39); g.lineTo(Math.cos(a) * 53, Math.sin(a) * 53); } g.stroke(); } else { g.beginPath(); g.arc(-4, 0, 48, 0.9, TAU - 0.9); g.arc(22, 0, 38, TAU - 1.45, 1.45, true); g.closePath(); g.fill(); }
  });
}
// A plate and whatever it moves carry the same symbol.
const SYMBOLS = [(g) => { g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill(); }, (g) => { g.beginPath(); g.moveTo(0, -36); g.lineTo(36, 28); g.lineTo(-36, 28); g.closePath(); g.fill(); }, (g) => { g.fillRect(-28, -28, 56, 56); }, (g) => { g.beginPath(); g.moveTo(0, -38); g.lineTo(38, 0); g.lineTo(0, 38); g.lineTo(-38, 0); g.closePath(); g.fill(); }];
const symbolPicture = (list, color) => paint(128 * list.length, 128, (g) => { g.fillStyle = color; list.forEach((n, i) => { g.save(); g.translate(64 + i * 128, 64); SYMBOLS[n % 4](g); g.restore(); }); });
// On a gate: filled symbols open it, crossed-out ones shut it.
const gatePicture = (needs, shut) => paint(128 * (needs.length + shut.length), 128, (g) => { [...needs, ...shut].forEach((n, i) => { g.save(); g.translate(64 + i * 128, 64); const no = i >= needs.length; g.fillStyle = no ? '#8c3b4a' : C.greenDeep; SYMBOLS[n % 4](g); if (no) { for (const [w, c] of [[30, C.trim], [14, '#8c3b4a']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-44, 44); g.lineTo(44, -44); g.stroke(); } } g.restore(); }); });
// On a plate: its symbol, and below it two dots if it needs two, or the sign of the only one it listens to.
const platePicture = (n, two, sign) => paint(128, 128, (g) => { g.fillStyle = '#12352a'; const more = two || sign; g.save(); g.translate(64, more ? 42 : 64); g.scale(more ? 0.8 : 1, more ? 0.8 : 1); SYMBOLS[n % 4](g); g.restore(); if (two) for (const x of [44, 84]) { g.beginPath(); g.arc(x, 100, 13, 0, TAU); g.fill(); } if (sign) g.drawImage(sign, 38, 74, 52, 52); });
function tag(text, color, size = 1) {
  const t = paint(40 + text.length * 34, 64, (g, w, h) => { g.fillStyle = 'rgba(13,17,32,.84)'; g.beginPath(); g.roundRect(0, 0, w, h, 20); g.fill(); g.fillStyle = color; g.font = `700 42px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.userData.w = t.image.width / 64; s.userData.size = size; s.renderOrder = 20; return s;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const mesh = (geo, m, x = 0, y = 0, z = 0, cast = true) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = cast; q.receiveShadow = true; return q; };
const decal = (map, size, x, y, z, w = 1) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(size * w, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); return q; };

// Chalk: a dashed line made of little sticks, because real lines are one pixel thin on a phone.
function dashes(lines, color, thick = 0.07) {
  const spots = []; for (const [a, b] of lines) { const v = new THREE.Vector3().subVectors(b, a), len = v.length(), n = Math.max(1, Math.round(len / 0.36)), d = v.clone().normalize(); for (let i = 0; i < n; i++) spots.push([a.clone().addScaledVector(d, (i + 0.5) * len / n), d, len / n * 0.62]); }
  const m = new THREE.InstancedMesh(box(1, 1, 1), flat(color, { transparent: true }), spots.length), o = new THREE.Object3D();
  spots.forEach(([p, d, l], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d); o.scale.set(l, thick, thick); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ring = (x0, z0, x1, z1, y) => [[V(x0, y, z0), V(x1, y, z0)], [V(x1, y, z0), V(x1, y, z1)], [V(x1, y, z1), V(x0, y, z1)], [V(x0, y, z1), V(x0, y, z0)]];

// ---------- one figure. Sun has a crown of rays, Moon a night cap, so they differ without colour.
function figure(world, ghost) {
  const g = new THREE.Group(), body = new THREE.Group(), see = ghost ? { transparent: true, opacity: 0.42, depthWrite: false } : {}, main = mat(C.world[world], { roughness: 0.55, emissive: C.world[world], emissiveIntensity: ghost ? 0.5 : 0.18, ...see }), deep = mat(C.deep[world], see), dark = flat('#141a2b', see);
  const trunk = mesh(new THREE.CapsuleGeometry(0.25, 0.2, 6, 20), main, 0, 0.45, 0, !ghost); body.add(trunk);
  const edge = new THREE.Mesh(new THREE.CapsuleGeometry(0.285, 0.2, 6, 20), flat(ghost ? C.pale[world] : '#ffffff', { side: THREE.BackSide, ...(ghost ? { transparent: true, opacity: 0.6 } : {}) })); edge.position.y = 0.45; body.add(edge);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), dark); e.scale.set(1, 1.5, 0.6); e.position.set(s * 0.09, 0.55, 0.235); body.add(e); }
  if (world === 0) for (let i = 0; i < 9; i++) { const a = i * TAU / 9, c = mesh(new THREE.ConeGeometry(0.055, 0.2, 6), main, Math.sin(a) * 0.3, 0.72 + 0.02, Math.cos(a) * 0.3, !ghost); c.rotation.set(Math.cos(a) * 1.05, 0, -Math.sin(a) * 1.05); body.add(c); }
  else { const cap = mesh(new THREE.ConeGeometry(0.25, 0.42, 16), deep, 0, 0.88, -0.05, !ghost); cap.rotation.x = -0.35; body.add(cap); body.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(C.pale[1], see), 0, 1.06, -0.15, !ghost)); body.add(mesh(new THREE.TorusGeometry(0.235, 0.05, 8, 20).rotateX(Math.PI / 2), mat(C.pale[1], see), 0, 0.7, 0, !ghost)); }
  const legs = [-1, 1].map((s) => { const l = mesh(new THREE.CapsuleGeometry(0.06, 0.08, 4, 8), deep, s * 0.11, 0.1, 0, !ghost); body.add(l); return l; });
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), flat(ghost ? C.world[world] : '#0b0e1c', { transparent: true, opacity: ghost ? 0.3 : 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); blob.rotation.x = -Math.PI / 2;
  g.add(body, blob); g.userData = { body, legs, blob, turn: 0, walk: 0 }; return g;
}

export class View {
  constructor(canvas) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 1, 200); this.now = 0; this.calm = false; this.yaw = 0; this.table = ''; this.pull = 0; this.key = ''; this.fx = []; this.every = 1; this.frames = 0;
    this.scene.background = paint(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); C.sky.forEach((c, i) => q.addColorStop(i / (C.sky.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); }); this.sky = new THREE.HemisphereLight('#cfd8ff', '#4a4f80', 1.5); this.sun = new THREE.DirectionalLight('#fff1d8', 2.1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.scene.add(this.sky, this.sun, this.sun.target);
    const pos = []; for (let i = 0; i < 220; i++) pos.push((noise(i) - 0.5) * 120, -14 - noise(i + 300) * 26, (noise(i + 600) - 0.5) * 110); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: C.ink, size: 2.2, sizeAttenuation: false, transparent: true })); this.scene.add(this.stars);
    this.signs = [0, 1].map((w) => signPicture(w, C.world[w])); this.darkSigns = [0, 1].map((w) => signPicture(w, '#141a2b'));
    this.names = [tag('Sun', C.world[0], 1), tag('Moon', C.world[1], 1)]; this.numbers = {};
    this.lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.key = ''; });
  }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(globalThis.devicePixelRatio || 1, 2);
    if (this.w !== w || this.h !== h || this.d !== d) { this.w = w; this.h = h; this.d = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  }
  reset() { for (const f of this.fx) this.world?.remove(f.m); this.fx.length = 0; this.pop = null; }

  // ---------- the room itself, built once
  build(room) {
    if (this.world) { this.scene.remove(this.world); this.world.traverse((o) => { o.geometry?.dispose?.(); }); }
    const w = this.world = new THREE.Group(); this.scene.add(w); this.fx.length = 0;
    const mx = room.W / 2, mz = room.D / 2; this.mid = V(mx, 0, mz);
    const tops = [], sides = [], unders = [], at = (x, z) => room.cells[z * room.W + x] || [];
    for (let z = 0; z < room.D; z++) for (let x = 0; x < room.W; x++) for (const c of at(x, z)) if (c.kind === 0) {
      const top = c.hi / U, thin = c.id === 1, f = Math.round(top), h = thin ? 0.19 : f > 0 ? 1 : 0.42;
      const covered = at(x, z).some((q) => q.kind === 0 && q.lo === c.hi && q.id !== 1);
      if (!covered) tops.push([x + 0.5, top - 0.05, z + 0.5, 1.002, 0.1, 1.002, (x + z) % 2 + Math.min(f, 2) * 2]);
      sides.push([x + 0.5, top - 0.1 - (h - 0.1) / 2, z + 0.5, 1, h - 0.1, 1]);
      if (f === 0) { const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < room.W && z + b >= 0 && z + b < room.D && at(x + a, z + b).some((q) => q.kind === 0 && q.hi === 0)).length, d = 0.25 + near * 0.16 + noise(x * 7 + z * 13) * 0.3; unders.push([x + 0.5, -0.42 - d / 2, z + 0.5, 0.86 - (4 - near) * 0.05, d, 0.86 - (4 - near) * 0.05]); }
    }
    const many = (list, m, colors) => { const q = new THREE.InstancedMesh(box(1, 1, 1), m, list.length), o = new THREE.Object3D(), col = new THREE.Color(); list.forEach(([x, y, z, a, b, c, k], i) => { o.position.set(x, y, z); o.scale.set(a, b, c); o.updateMatrix(); q.setMatrixAt(i, o.matrix); if (colors) q.setColorAt(i, col.set(colors[k])); }); q.castShadow = q.receiveShadow = true; w.add(q); };
    many(tops, mat('#ffffff'), C.stone); many(sides, mat(C.side)); many(unders, mat(C.under));
    // stairs
    for (let z = 0; z < room.D; z++) for (let x = 0; x < room.W; x++) for (const c of at(x, z)) if (c.kind === 4) for (let i = 0; i < 4; i++) { const k = (i + 0.5) / 4, [dx, dz] = c.dir, along = k - 0.5, h = (i + 1) / 4; w.add(mesh(box(dx ? 0.25 : 1, h, dz ? 0.25 : 1), mat(C.stone[i % 2]), x + 0.5 + dx * along, c.lo / U + h / 2, z + 0.5 + dz * along)); }

    // pieces that belong to a world
    this.pieces = room.pieces.map((p) => {
      const xs = p.cells.map((c) => c[0]), zs = p.cells.map((c) => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...zs), z1 = Math.max(...zs) + 1, whole = (x1 - x0) * (z1 - z0) === p.cells.length, parts = whole ? [[x0, z0, x1, z1]] : p.cells.map(([x, z]) => [x, z, x + 1, z + 1]);
      const g = new THREE.Group(), lines = [], top = p.f, block = p.kind === 'block', h = block ? 1 : 0.2, glass = new THREE.Group(), gm = mat(C.world[p.owner], { emissive: C.world[p.owner], emissiveIntensity: 0.55, roughness: 0.25, transparent: true, opacity: block ? 0.75 : 0.96 }), faint = flat(C.world[p.owner], { transparent: true, opacity: 0.13, depthWrite: false });
      for (const [a, b, c, d] of parts) {
        const i = 0.07; lines.push(...ring(a + i, b + i, c - i, d - i, top - 0.03)); if (block) { lines.push(...ring(a + i, b + i, c - i, d - i, top - 0.95)); for (const [x, z] of [[a + i, b + i], [c - i, b + i], [c - i, d - i], [a + i, d - i]]) lines.push([V(x, top - 0.95, z), V(x, top - 0.03, z)]); }
        const geo = box(c - a - 0.06, h - 0.02, d - b - 0.06), m = mesh(geo, gm, (a + c) / 2, top - h / 2, (b + d) / 2, false); glass.add(m); const q = new THREE.Mesh(geo, faint); q.position.copy(m.position); g.add(q);
      }
      if (!whole) lines.length = 0, lines.push(...outline(p.cells, top, block));
      const chalk = dashes(lines, C.world[p.owner]); g.add(chalk);
      const big = parts.reduce((m, q) => ((q[2] - q[0]) * (q[3] - q[1]) > (m[2] - m[0]) * (m[3] - m[1]) ? q : m), parts[0]), sx = (big[0] + big[2]) / 2, sz = (big[1] + big[3]) / 2, sign = decal(this.signs[p.owner], 0.62, sx, top + 0.015, sz), dark = decal(this.darkSigns[p.owner], 0.62, sx, top + 0.02, sz);
      let front = null; if (block) { front = decal(this.signs[p.owner], 0.6, sx, top - 0.5, big[3] + 0.02); front.rotation.x = 0; g.add(front); }
      glass.add(dark); glass.visible = false; g.add(glass, sign); w.add(g); return { p, glass, gm, chalk, sign, dark, faint, v: 0, box: [x0, z0, x1, z1] };
    });

    // plates, and the things they move
    const symbol = (list, color, size, x, y, z) => decal(symbolPicture(list, color), size, x, y, z, list.length);
    this.plates = room.plates.map((p, i) => {
      const g = new THREE.Group(), round = p.kind === 'button', mine = p.owner !== undefined, tint = mine ? C.world[p.owner] : C.green, m = mat(tint, { emissive: tint, emissiveIntensity: 0.1 }), pad = mesh(round ? new THREE.CylinderGeometry(0.34, 0.38, 0.2, 28) : box(0.74, 0.16, 0.74), m, 0, 0.08, 0), rim = mesh(round ? new THREE.CylinderGeometry(0.46, 0.46, 0.05, 28) : box(0.94, 0.05, 0.94), mat(mine ? C.deep[p.owner] : C.greenDeep), 0, 0.02, 0), s = decal(platePicture(i, p.two, mine && this.darkSigns[p.owner].image), p.two || mine ? 0.68 : 0.46, 0, round ? 0.19 : 0.17, 0); pad.add(s); s.position.y = round ? 0.105 : 0.085;
      g.add(pad, rim); g.position.set(p.x + 0.5, p.f, p.z + 0.5); w.add(g); return { pad, m, v: 0, round };
    });
    this.gates = room.gates.map((q) => q.cells.map(([x, z]) => {
      const g = new THREE.Group(), side = at(x - 1, z).some((c) => c.hi === (q.f + 1) * U) || at(x + 1, z).some((c) => c.hi === (q.f + 1) * U) || !at(x - 1, z).length, bars = new THREE.Group(), m = mat(C.green, { emissive: C.green, emissiveIntensity: 0.25 });
      for (let i = 0; i < 4; i++) bars.add(mesh(box(0.1, 0.98, 0.1), m, -0.33 + i * 0.22, 0.49, 0)); bars.add(mesh(box(0.86, 0.09, 0.12), m, 0, 0.3, 0), mesh(box(0.86, 0.09, 0.12), m, 0, 0.75, 0));
      const post = mat(C.trim), beam = mat(C.trim); g.add(mesh(box(0.12, 1.16, 0.3), post, -0.46, 0.58, 0), mesh(box(0.12, 1.16, 0.3), post, 0.46, 0.58, 0), mesh(box(1.06, 0.14, 0.5), beam, 0, 1.2, 0)); const s = decal(gatePicture(q.needs, q.shut), 0.46, 0, 1.28, 0, q.needs.length + q.shut.length); if (!side) { const two = q.needs.length + q.shut.length > 1; s.rotation.z = -Math.PI / 2; if (two) s.scale.setScalar(0.55); } g.add(s, bars);
      g.position.set(x + 0.5, q.f, z + 0.5); if (!side) g.rotation.y = Math.PI / 2; w.add(g); return { bars, m, beam, v: 0 };
    }));
    this.lifts = room.lifts.map((l) => {
      const g = new THREE.Group(), [[x, z]] = l.cells, m = mat(C.green, { emissive: C.green, emissiveIntensity: 0.1 }); g.add(mesh(box(0.94, 0.14, 0.94), mat(C.trim), 0, -0.07, 0), mesh(box(0.98, 0.07, 0.98), m, 0, -0.16, 0), mesh(box(0.5, 3, 0.5), mat(C.side), 0, -1.68, 0)); g.add(symbol(l.needs, C.greenDeep, 0.5, 0, 0.012, 0)); g.position.set(x + 0.5, l.from, z + 0.5); w.add(g);
      // a chalk line shows where it goes
      const way = dashes([[-0.47, -0.47], [0.47, -0.47], [0.47, 0.47], [-0.47, 0.47]].map(([a, b]) => [V(x + 0.5 + a, l.from, z + 0.5 + b), V(x + 0.5 + a, l.to, z + 0.5 + b)]).concat(ring(x + 0.03, z + 0.03, x + 0.97, z + 0.97, l.to)), C.green, 0.04); way.material.opacity = 0.55; w.add(way); return { g, m };
    });
    this.swings = room.swings.map((s) => {
      const g = new THREE.Group(), len = s.half / U * 2, m = mat(C.green, { emissive: C.green, emissiveIntensity: 0.1 }), x = s.x / U, z = s.z / U; g.add(mesh(box(len, 0.16, 0.98), mat(C.trim), 0, -0.08, 0), mesh(box(len + 0.02, 0.07, 1), m, 0, -0.19, 0)); for (let i = -2; i <= 2; i++) if (i) g.add(mesh(box(0.05, 0.012, 0.8), mat(C.stone[1]), i * len / 5, 0.003, 0, false)); g.add(symbol(s.needs, C.greenDeep, 0.56, 0, 0.014, 0)); g.position.set(x, s.f, z); w.add(g); w.add(mesh(new THREE.CylinderGeometry(0.34, 0.5, 2.4, 20), mat(C.side), x, s.f - 1.42, z));
      const a = s.rest === 0, l = len / 2 - 0.05, way = dashes(ring(x - (a ? 0.45 : l), z - (a ? l : 0.45), x + (a ? 0.45 : l), z + (a ? l : 0.45), s.f - 0.05), C.green, 0.045); way.material.opacity = 0.6; w.add(way); return { g, m, way, rest: s.rest };
    });
    this.doors = room.doors.map((d, s) => {
      const g = new THREE.Group(), m = mat(C.world[s], { emissive: C.world[s], emissiveIntensity: 0.3, roughness: 0.5 }), arch = new THREE.TorusGeometry(0.4, 0.07, 10, 24, Math.PI), glow = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.05), flat(C.world[s], { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
      g.add(mesh(box(0.13, 0.72, 0.13), m, -0.4, 0.36, 0), mesh(box(0.13, 0.72, 0.13), m, 0.4, 0.36, 0), mesh(arch, m, 0, 0.72, 0)); glow.position.set(0, 0.55, 0); g.add(glow); const mat0 = new THREE.Mesh(box(0.9, 0.03, 0.9), flat(C.deep[s])); mat0.position.y = 0.012; g.add(mat0);
      const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.signs[s], transparent: true })); sg.scale.setScalar(0.62); sg.position.y = 1.5; g.add(sg); g.position.set(d.x + 0.5, d.f, d.z + 0.5); g.children.slice(0, 3).forEach((q) => { q.position.z = -0.42; }); glow.position.z = -0.43; sg.position.z = -0.42; w.add(g); return { m, glow, sg, v: 0 };
    });
    // pieces of the same house, far below: never in a player's colour
    const fm = mat(C.far); for (let i = 0; i < 9; i++) { const g = new THREE.Group(), a = i * TAU / 9 + 0.4, r = 11 + noise(i) * 8, q = i % 3; if (q === 0) for (let j = 0; j < 4; j++) g.add(mesh(box(2, 0.5 + j * 0.5, 0.7), fm, 0, j * 0.25, -j * 0.7, false)); else if (q === 1) g.add(mesh(box(0.4, 3, 0.4), fm, -1, 0, 0, false), mesh(box(0.4, 3, 0.4), fm, 1, 0, 0, false), mesh(box(2.8, 0.4, 0.6), fm, 0, 1.6, 0, false), mesh(box(3, 0.4, 2), fm, 0, -1.6, 0, false)); else g.add(mesh(box(3, 0.5, 3), fm, 0, 0, 0, false), mesh(new THREE.ConeGeometry(1.9, 1.5, 4).rotateY(Math.PI / 4), fm, 0, 1.2, 0, false)); g.position.set(mx + Math.cos(a) * r, -7 - noise(i + 20) * 7, mz + Math.sin(a) * r); g.rotation.y = noise(i + 40) * 3; g.userData.y = g.position.y; g.userData.i = i; w.add(g); (this.far ||= []).push(g); }
    this.far = this.far.filter((g) => g.parent === w);

    this.men = [0, 1].map((s) => { const f = figure(s, false); f.visible = false; w.add(f); return f; }); this.spirits = []; this.marks = []; this.paths = null; w.add(...this.names);
    const sh = this.sun.shadow.camera, r = Math.max(room.W, room.D) / 2 + 2.5; Object.assign(sh, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 50 }); sh.updateProjectionMatrix(); this.sun.position.set(mx - 7, 17, mz + 5); this.sun.target.position.copy(this.mid); this.room = room; this.fitKey = '';
  }

  // Puts the whole room inside rect (page pixels), from as good an angle as the shape of the screen allows.
  fit(rect) {
    const room = this.room, target = this.mid, pts = []; for (const x of [0, room.W]) for (const z of [0, room.D]) pts.push(V(x, z ? -0.95 : -0.1, z)); const high = room.F > 2 ? 3.3 : room.F > 1 ? 2.6 : 1.5; for (const x of [0.5, room.W - 0.5]) pts.push(V(x, high, 0.5));
    const yaw = this.yaw, flat2 = this.table, key = `${[!!flat2, rect.left, rect.top, rect.width, rect.height, this.w, this.h].map(Number).map(Math.round)}`;
    const place = (pitch, dist, turn = 0) => { const cam = this.cam; cam.position.set(target.x + Math.sin(turn) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(turn) * Math.cos(pitch) * dist); cam.up.set(0, 1, 0); cam.lookAt(target); cam.updateMatrixWorld(); };
    const extent = () => { let a = 9, b = -9, c = 9, d = -9; for (const p of pts) { const q = p.clone().project(this.cam); a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); } return [a, b, c, d]; };
    if (key !== this.fitKey) {
      this.fitKey = key; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); let best = null;
      for (let deg = flat2 ? 76 : 40; deg <= (flat2 ? 76 : 62); deg += 2) { let lo = 6, hi = 120; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; place(deg * Math.PI / 180, mid); const [a, b, c, d] = extent(); if ((b - a) / 2 * this.w > rect.width || (d - c) / 2 * this.h > rect.height) lo = mid; else hi = mid; } const score = hi * (1 - (deg - 40) * 0.006); if (!best || score < best.score) best = { score, pitch: deg * Math.PI / 180, dist: hi }; }
      place(best.pitch, best.dist); const [a, b, c, d] = extent(); this.pose = { ...best, dx: ((a + b) / 2 + 1) / 2 * this.w - (rect.left + rect.width / 2), dy: (1 - (c + d) / 2) / 2 * this.h - (rect.top + rect.height / 2) };
    }
    const p = this.pose; place(p.pitch, p.dist, yaw); this.cam.setViewOffset(this.w, this.h, p.dx, p.dy, this.w, this.h);
    this.px = this.h / (2 * Math.tan(this.cam.fov * Math.PI / 360) * p.dist); // pixels for one tile
  }

  draw(game, rect, k, dt, opt = {}) {
    if (this.lost) return; this.resize(); this.now += dt;
    if (this.key !== game.room) { this.key = game.room; this.build(game.room); }
    const loop = game.loop, room = game.room; let t = loop.t + (game.phase === 'run' ? k - 1 : 0), back = false;
    if (game.phase === 'rewind') { const f = clamp((game.rewindLeft - k) / game.rewindLength); t = this.calm ? (f > 0.5 ? T.LOOP : 0) : T.LOOP * f * f * (3 - 2 * f); back = true; } t = clamp(t, 0, T.LOOP);
    if (game.phase !== 'freeze' && game.phase !== 'won') this.yaw = lerp(this.yaw, 0, clamp(dt * 9));
    this.fit(rect);
    // the sky is the clock
    const night = opt.still ? 0.2 : t / T.LOOP; this.scene.backgroundIntensity = 1 - night * 0.72; this.sky.intensity = lerp(1.65, 1.05, night); this.sun.intensity = lerp(2.2, 1.15, night); this.stars.material.opacity = clamp(night * 1.3, 0.12, 0.95); this.stars.position.set(this.mid.x, 0, this.mid.z); if (!this.calm) for (const g of this.far) g.position.y = g.userData.y + Math.sin(this.now * 0.4 + g.userData.i) * 0.3;
    this.things(game, t, back, dt);
    // figures
    const freeze = game.phase === 'freeze', aside = freeze ? 0.34 : back ? 0 : Math.max(0, 0.34 - loop.t * 0.02);
    while (this.spirits.length < loop.ghosts.length + 2) { const pair = [0, 1].map((w) => { const f = figure(w, true); this.world.add(f); return f; }); this.spirits.push(pair); }
    this.spirits.forEach((p) => p.forEach((f) => { f.visible = false; })); for (const n of Object.values(this.numbers)) n.visible = false; for (const m of this.marks) m.visible = false;
    const tags = [], lift = Math.max(0.36, 17 / this.px) * 1.08 / Math.cos(this.pose.pitch);
    loop.ghosts.forEach((q, i) => { const w = q.tape.world; if (!q.alive && !(back && t <= q.brokeAt)) { this.mark(i, q); return; } const p = this.onTape(q.tape, t, this.spirits[i][w], dt, -aside); if (p && !back) { const same = tags.find((o) => o.w === w && Math.hypot(o.x - p.x, o.z - p.z) < 0.4 && Math.abs(o.y - p.y) < 0.4); if (same) same.n += ` ${q.tape.loop}`; else tags.push({ ...p, w, n: String(q.tape.loop) }); } });
    for (const o of tags) { const key = `${o.w}:${o.n}`, s = this.numbers[key] ||= tag(o.n, C.pale[o.w], 0.82); if (s.parent !== this.world) this.world.add(s); this.label(s, ...this.above(o, o.w)); }
    this.men.forEach((m) => { m.visible = false; }); this.names.forEach((n) => { n.visible = false; }); let last = null;
    (back ? loop.mine : loop.live).forEach((b, i) => {
      const s = b.seat, man = this.men[s]; let p;
      if (back) p = this.onTape(b, t, man, dt, 0); else { if (b.out) return; const tape = loop.mine[i], q = Math.max(0, loop.t - 1), run = game.phase === 'run' && loop.t > 0 && !(tape.f[q] & OUT); p = { x: (run ? lerp(tape.x[q], b.x, k) : b.x) / U, y: (run ? lerp(tape.y[q], b.y, k) : b.y) / U, z: (run ? lerp(tape.z[q], b.z, k) : b.z) / U }; 
        const a = opt.ahead?.seat === s ? opt.ahead : null; if (a) p = { x: lerp(a.was.x, a.now.x, k) / U, y: lerp(a.was.y, a.now.y, k) / U, z: lerp(a.was.z, a.now.z, k) / U }; // online, my own figure is drawn where my thumb already is
        this.stand(man, p, a ? (a.now.x - a.was.x) / U : run ? (b.x - tape.x[q]) / U : 0, a ? (a.now.z - a.was.z) / U : run ? (b.z - tape.z[q]) / U : 0, b.firm || freeze, dt, game.phase === 'won'); }
      if (!p || back || opt.names === false || this.table) return; let up = tags.some((o) => Math.hypot(o.x - p.x, (o.z - p.z)) < 0.75) ? lift : 0; if (last && Math.hypot(last.x - p.x, last.z - p.z) < 1) up = Math.max(up, last.up + lift); last = { ...p, up }; this.label(this.names[s], p.x, p.y + 1.45 + up, p.z);
    });
    this.routes(game, freeze && !opt.still);
    this.effects();
    if (this.frames++ % this.every === 0) this.r.render(this.scene, this.cam); // the browser tests draw fewer pictures, their computer has no graphics chip
  }
  // Where a ghost's number goes. On a table it lies on its player's side of the ghost and is turned towards them.
  above(o, w) { const t = this.table, s = w ? -1 : 1; return t === 'tall' ? [o.x, o.y + 0.7, o.z + s * 0.72, w ? Math.PI : 0] : t === 'wide' ? [o.x - s * 0.72, o.y + 0.7, o.z, -s * Math.PI / 2] : [o.x, o.y + 1.42, o.z, 0]; }
  label(s, x, y, z, turn = 0) { s.material.rotation = turn; const h = Math.max(0.36, 17 / this.px) * s.userData.size; s.scale.set(h * s.userData.w, h, 1); s.position.set(x, y, z); s.visible = true; }
  stand(f, p, vx, vz, ground, dt, happy) {
    const u = f.userData, fast = Math.hypot(vx, vz); f.visible = true; f.position.set(p.x, p.y, p.z);
    if (fast > 0.004) { const want = Math.atan2(vx, vz); let d = want - u.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); u.turn += d * clamp(dt * 14); u.walk += fast * 7.5; } else if (happy) { let d = -u.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); u.turn += d * clamp(dt * 8); }
    u.body.rotation.y = u.turn; const s = fast > 0.004 && ground ? Math.sin(u.walk * 2) : 0; u.legs[0].position.z = s * 0.13; u.legs[1].position.z = -s * 0.13; u.body.position.y = happy && !this.calm ? Math.abs(Math.sin(this.now * 7 + p.x)) * 0.28 : Math.abs(s) * 0.03; u.blob.position.y = 0.02; u.blob.visible = ground;
  }
  onTape(tape, t, f, dt, aside) {
    const i = Math.floor(t), j = Math.min(i + 1, T.LOOP); if (tape.f[i] & OUT) return null; const far = Math.abs(tape.x[j] - tape.x[i]) + Math.abs(tape.z[j] - tape.z[i]) > U, q = far ? 0 : t - i;
    const p = { x: lerp(tape.x[i], tape.x[j], q) / U + aside, y: lerp(tape.y[i], tape.y[j], q) / U, z: lerp(tape.z[i], tape.z[j], q) / U + aside * 0.5 }; this.stand(f, p, far ? 0 : (tape.x[j] - tape.x[i]) / U, far ? 0 : (tape.z[j] - tape.z[i]) / U, tape.f[i] & GROUND, dt); return p;
  }
  things(game, t, back, dt) {
    const { loop, room } = game, quick = (v, to, s) => (this.calm ? to : lerp(v, to, clamp(dt * s)));
    this.pieces.forEach((q, i) => {
      const since = loop.t - loop.touched[i], real = loop.real[i] && !back; q.v = quick(q.v, real ? (since > 0 ? 0.4 : 1) : 0, real ? 18 : 11); const v = q.v, on = v > 0.03;
      q.glass.visible = on; q.gm.opacity = v * (q.p.kind === 'block' ? 0.75 : 0.97); q.gm.emissiveIntensity = 0.3 + v * 0.3; q.dark.material.opacity = v; q.sign.material.opacity = 1 - v; q.chalk.material.opacity = 1 - v * 0.85;
      const mine = game.mode === 'solo' && q.p.owner === game.seat; q.faint.opacity = mine ? 0.34 : 0.12;
    });
    this.plates.forEach((q, i) => { q.v = quick(q.v, back ? 0 : loop.pressed[i] ? 1 : loop.weight[i] ? 0.4 : 0, 18); q.pad.position.y = lerp(0.08, -0.02, q.v); q.m.emissiveIntensity = 0.1 + q.v * 0.75; });
    this.gates.forEach((l, i) => l.forEach((q) => { q.v = quick(q.v, loop.open[i] && !back ? 1 : 0, 12); q.bars.position.y = -q.v * 0.94; q.bars.visible = q.v < 0.97; q.beam.color.set(C.trim).lerp(OPEN, q.v); q.m.emissiveIntensity = 0.25; }));
    const on = (needs) => loop.on(needs) && !back;
    this.lifts.forEach((q, i) => { const l = room.lifts[i]; q.y = back ? quick(q.y ?? l.from, l.from, 6) : loop.lift[i] / U; q.g.position.y = q.y; q.m.emissiveIntensity = on(l.needs) ? 0.8 : 0.1; });
    this.swings.forEach((q, i) => { const s = room.swings[i]; q.a = back ? quick(q.a ?? 0, 0, 6) : loop.angle[i]; q.g.rotation.y = -(s.rest + q.a) * Math.PI / 180; q.m.emissiveIntensity = on(s.needs) ? 0.8 : 0.1; q.way.visible = q.a < 80; });
    this.doors.forEach((q, s) => { q.v = quick(q.v, loop.seatHome(s, game.mode === 'solo') && !back ? 1 : 0, 12); q.glow.material.opacity = 0.2 + q.v * 0.7; q.m.emissiveIntensity = 0.25 + q.v * 0.8; q.sg.scale.setScalar(0.62 + q.v * 0.2); });
  }
  mark(i, q) {
    let m = this.marks[i]; if (!m) { m = this.marks[i] = new THREE.Group(); const r = flat(C.bad, { depthTest: false }); for (const a of [-1, 1]) { const b = new THREE.Mesh(box(0.72, 0.12, 0.12), r); b.rotation.z = a * Math.PI / 4; b.renderOrder = 15; m.add(b); } m.userData.s = [0, 1].map((w) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.signs[w], depthTest: false, transparent: true })); s.scale.setScalar(0.5); s.position.y = 0.72; s.renderOrder = 15; m.add(s); return s; }); this.world.add(m); }
    m.visible = true; m.position.set(q.x / U, q.y / U + 0.5, q.z / U); m.userData.s.forEach((s, w) => { s.visible = w === q.tape.world; });
  }
  // While time is stopped, dots show where each ghost will go, so nobody has to remember.
  routes(game, show) {
    const key = show ? game.tapes.map((q) => `${q.seat}${q.loop}`).join() : ''; if (key === this.pathKey && this.paths?.parent === this.world) { if (this.paths) this.paths.visible = show; return; }
    this.pathKey = key; if (this.paths) { this.paths.parent?.remove(this.paths); this.paths = null; } if (!key) return;
    const g = this.paths = new THREE.Group(); for (const q of game.tapes) { const spots = []; let lx = -9e9, lz = 0, ly = 0; for (let i = 0; i <= T.LOOP; i += 3) { if (q.f[i] & OUT || !(q.f[i] & GROUND)) continue; if (Math.hypot(q.x[i] - lx, q.z[i] - lz, q.y[i] - ly) < 300) continue; lx = q.x[i]; lz = q.z[i]; ly = q.y[i]; spots.push([lx / U, ly / U, lz / U]); } const side = (q.world ? 0.1 : -0.1) + (q.loop % 3 - 1) * 0.06, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), flat(C.pale[q.world], { transparent: true, opacity: 0.85 }), Math.max(1, spots.length)), o = new THREE.Object3D(); spots.forEach(([x, y, z], i) => { o.position.set(x + side, y + 0.07, z + side); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = spots.length; g.add(m); } this.world.add(g);
  }
  puff(type, x, y, z, seat) { if (this.fx.length > 30 || !this.world) return; const n = type === 'break' ? 14 : 8, g = new THREE.Group(), m = flat(type === 'chalk' ? C.pale[1 - seat] : type === 'break' ? C.world[seat] : C.trim, { transparent: true }); for (let i = 0; i < n; i++) { const a = i * TAU / n + noise(i) * 0.6, q = new THREE.Mesh(box(0.1, 0.1, 0.1), m); q.userData.v = [Math.cos(a) * (0.5 + noise(i + 9)), type === 'break' ? 1 + noise(i + 5) : 0.4, Math.sin(a) * (0.5 + noise(i + 3))]; g.add(q); } g.position.set(x / U, y / U + (type === 'break' ? 0.45 : 0.08), z / U); this.world.add(g); this.fx.push({ m: g, at: this.now, life: 0.6, k: m }); }
  shine(i) { const q = this.pieces?.[i]; if (!q || this.fx.length > 30) return; const [a, b, c, d] = q.box, m = flat('#ffffff', { transparent: true, side: THREE.DoubleSide, depthWrite: false }), g = new THREE.Mesh(new THREE.PlaneGeometry(c - a, d - b), m); g.rotation.x = -Math.PI / 2; g.position.set((a + c) / 2, q.p.f + 0.04, (b + d) / 2); this.world.add(g); this.fx.push({ m: g, at: this.now, life: 0.5, k: m, shine: true }); }
  effects() { this.fx = this.fx.filter((f) => { const p = (this.now - f.at) / f.life; if (p >= 1) { f.m.parent?.remove(f.m); return false; } if (f.shine) { f.k.opacity = (1 - p) * 0.5; f.m.position.y += 0.01; } else { f.k.opacity = 1 - p; for (const q of f.m.children) q.position.set(q.userData.v[0] * p * 0.7, q.userData.v[1] * p - p * p * 1.2, q.userData.v[2] * p * 0.7); } return true; }); }
}
// The outer edge of a group of tiles that isn't a rectangle.
function outline(cells, top, block) {
  const has = (x, z) => cells.some(([a, b]) => a === x && b === z), out = [], i = 0.07;
  for (const [x, z] of cells) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(x + dx, z + dz)) { const a = dx ? [x + 0.5 + dx * (0.5 - i), z + i] : [x + i, z + 0.5 + dz * (0.5 - i)], b = dx ? [a[0], z + 1 - i] : [x + 1 - i, a[1]]; for (const y of block ? [top - 0.03, top - 0.95] : [top - 0.03]) out.push([V(a[0], y, a[1]), V(b[0], y, b[1])]); }
  return out;
}
