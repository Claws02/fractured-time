// Joins the rules to the screen, the sound and the players' hands. Screens: home, rooms, settings, play, paused, end.
import { U, T } from '../rules/tuning.js';
import { LEVELS } from '../rules/levels.js';
import { Game } from '../rules/game.js';
import { follower } from '../rules/follower.js';
import { View } from './draw.js';
import { Sound } from './sound.js';
import { Hands } from './hands.js';
import { NAME, C } from './colors.js';
import { load, save } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const svg = (paths, size = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${size} ${size}`); s.setAttribute('aria-hidden', 'true'); for (const a of paths) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of Object.entries(a)) p.setAttribute(k, v); s.append(p); } return s; };
const sunPaths = [{ d: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z', fill: C.world[0] }, { d: 'M12 1v2.5M12 20.5V23M1 12h2.5M20.5 12H23M4.2 4.2 6 6M18 18l1.8 1.8M4.2 19.8 6 18M18 6l1.8-1.8', stroke: C.world[0], 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }];
const moonPaths = [{ d: 'M18.5 17.5A10 10 0 1 1 15 2.6a8 8 0 1 0 3.5 14.9Z', fill: C.world[1] }];
const signSvg = (w) => svg(w ? moonPaths : sunPaths);

const store = load(), view = new View($('view')), sound = new Sound(store), hands = new Hands();
const calmMedia = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => store.calm ?? calmMedia.matches;

let screen = 'home', from = 'home', game = null, index = 0, mode = 'two', demo = null, last = 0, owed = 0, wonFor = 0, idle = 0, alone = 0, newsLeft = 0, seats = [];

// ---------- screens
const SCREENS = ['home', 'rooms', 'settings', 'paused', 'end', 'oops'];
function show(name) {
  screen = name;
  for (const s of SCREENS) $(s).hidden = s !== name;
  $('play').hidden = !(name === 'play' || name === 'paused' || name === 'end' || (name === 'settings' && from === 'paused'));
  hands.release(); hands.rest();
  if (name === 'play') document.activeElement?.blur?.(); else if (hands.kind !== 'touch' && last) $(name).querySelector('button.main, button')?.focus({ preventScroll: true });
}
function start(i, m) {
  index = i; mode = m; game = new Game(LEVELS[i], m); hands.solo = m === 'solo'; view.reset(); owed = wonFor = idle = 0; sound.beat = -1;
  $('roomName').textContent = LEVELS[i].name; buildHands(); show('play'); freezeNews();
}
function goHome() { game = null; view.reset(); newDemo(); show('home'); }
function pause() { if (screen === 'play' && game.phase !== 'won') show('paused'); }
function openSettings(back) {
  from = back; $('music').value = store.music; $('sfx').value = store.sfx; $('calm').checked = calm();
  const k = $('keys'); k.replaceChildren();
  for (const [who, text] of [['Sun', 'A and D walk, W hops, S is fast forward'], ['Moon', 'Left and right arrows walk, up hops, down is fast forward'], ['Just me', 'either set, and Q changes who you are'], ['Controller', 'stick walks, A hops, X is fast forward, LB changes who you are. First one is Sun, second is Moon']]) { const p = el('p'); p.append(el('b', '', who), `: ${text}.`); k.append(p); }
  show('settings');
}
function openRooms() {
  const list = $('roomList'); list.replaceChildren();
  LEVELS.forEach((l, i) => [['two', 'Two players'], ['solo', 'Just me']].forEach(([m, label]) => {
    const b = el('button'), got = store.stars[`${l.id}-${m}`] || 0; b.type = 'button'; b.append(l.name, el('small', '', `${label}, ${got === 2 ? 'two stars' : got === 1 ? 'one star' : 'not finished yet'}`));
    b.onclick = () => start(i, m); list.append(b);
  }));
  show('rooms');
}
function back() {
  if (screen === 'rooms') show('home'); else if (screen === 'settings') show(from === 'paused' ? 'paused' : 'home');
  else if (screen === 'paused') show('play'); else if (screen === 'play') pause(); else if (screen === 'end') goHome();
}
const star = (on) => svg([{ d: 'M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.100 3.300 1.200-6.900-5-4.800 6.900-.9z', fill: on ? C.ink : 'none', stroke: on ? C.ink : C.stoneTop, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }]);
function showEnd() {
  const r = game.result, id = `${LEVELS[index].id}-${mode}`, lastRoom = index === LEVELS.length - 1;
  store.stars[id] = Math.max(store.stars[id] || 0, r.stars); save(store);
  $('stars').replaceChildren(star(true), star(r.stars > 1)); $('stars').setAttribute('aria-label', r.stars > 1 ? 'Two stars of two' : 'One star of two');
  $('score').textContent = r.stars > 1 ? `Home in ${r.used} loops, the fewest possible.${r.tries > r.used ? ` It took ${r.tries} tries, and tries are free.` : ''}` : `Home in ${r.used} loops. The fewest possible is ${r.par}.`;
  $('next').textContent = lastRoom ? 'Home' : 'Next room'; $('endHome').hidden = lastRoom;
  show('end');
}

// ---------- the strip under the field: one card, and on a touch screen one set of controls, for each pair of hands
function buildHands() {
  const box = $('hands'); box.replaceChildren(); seats = [];
  box.classList.toggle('touch', hands.kind === 'touch');
  for (const s of mode === 'solo' ? [0] : [0, 1]) {
    const h = el('div', `hand s${s}${mode === 'solo' ? ' only' : ''}`), card = el('div', 'card'), slots = [];
    for (const w of mode === 'solo' ? [0, 1] : [s]) {
      const who = el('span', 'who'); who.style.color = C.world[w]; who.append(signSvg(w), NAME[w]);
      const row = el('span', 'slots'); row.style.setProperty('--c', C.world[w]); const spots = Array.from({ length: T.GHOSTS_EACH }, () => { const q = el('span'); row.append(q); return q; });
      row.setAttribute('aria-label', `${NAME[w]}’s ghosts`); card.append(who, row); slots.push({ w, spots });
    }
    const redo = el('button', 'redo'); redo.type = 'button'; const fill = el('i'); redo.append(fill, el('b', '', mode === 'solo' ? 'Undo last' : 'Redo mine')); redo.onclick = () => { if (screen === 'play' && game.dropNewest(s)) after(); }; card.append(redo);
    let swap = null; if (mode === 'solo') { swap = el('button', 'swap'); swap.type = 'button'; swap.onclick = swapSeat; card.append(swap); }
    h.append(card);
    if (hands.kind !== 'touch') {
      const pad = hands.pads[s] || (mode === 'solo' && hands.pads[0]);
      h.append(el('div', 'keys', pad ? 'Stick walks, A hops, X is ▸▸ (hold it here to redo)' : mode === 'solo' ? 'Arrows or A D walk, W hops, S is ▸▸, Q changes who you are' : s ? '← → walk, ↑ hops, ↓ is ▸▸ (hold it here to redo)' : 'A D walk, W hops, S is ▸▸ (hold it here to redo)'));
    } else {
      const pad = el('div', 'pad'), stick = el('div', 'stick'), btns = el('div', 'btns'), fast = el('button', 'ff'), jump = el('button', 'jump', 'Jump');
      stick.append(el('i')); stick.setAttribute('aria-label', 'Walk'); fast.type = jump.type = 'button'; fast.setAttribute('aria-label', 'Fast forward'); fast.append(svg([{ d: 'M3 5l9 7-9 7zM12 5l9 7-9 7z', fill: 'currentColor' }])); btns.append(fast, jump);
      pad.append(...(s ? [btns, stick] : [stick, btns])); hands.stick(stick, s); hands.button(fast, s, 'fast'); hands.button(jump, s, 'jump'); h.append(pad);
    }
    box.append(h); seats.push({ s, h, slots, redo, fill, swap });
  }
  refreshHands();
}
function refreshHands() {
  $('loopNo').textContent = `Loop ${game.number}`;
  $('hands').classList.toggle('running', game.phase !== 'freeze');
  for (const q of seats) {
    for (const { w, spots } of q.slots) { const mine = game.ghostsOf(w); spots.forEach((e, i) => { e.textContent = mine[i] ? mine[i].loop : ''; e.className = mine[i] ? 'on' : ''; }); }
    q.redo.disabled = !(mode === 'solo' ? game.tapes.length : game.ghostsOf(q.s).length); q.redo.style.opacity = q.redo.disabled ? 0.4 : 1;
    if (q.swap) { q.h.style.setProperty('--c', C.world[game.seat]); q.swap.replaceChildren(signSvg(1 - game.seat), `Be ${NAME[1 - game.seat]}`); }
  }
}
function swapSeat() { if (screen === 'play' && game.chooseSeat(1 - game.seat)) after(); }
const after = () => { react(); refreshHands(); freezeNews(); };

// ---------- one line of news, always beside the field and never on it
function say(text, seconds = 0) { if ($('news').textContent !== text) $('news').textContent = text; newsLeft = seconds; }
function freezeNews() {
  const l = LEVELS[index], n = game.number, me = NAME[game.seat], full = game.seats.filter((s) => game.full(s));
  if (full.length) return say(full.length === 2 ? 'You both have 3 ghosts, the most. Redo one, or your next run won’t leave a ghost.' : `${NAME[full[0]]} has 3 ghosts, the most. Redo one, or the next run won’t leave a ghost.`);
  if (n === 1 && !game.tapes.length) return say(mode === 'solo' ? `${l.goal} You’re ${me} first. The clock starts when you move.` : `${l.goal} The clock starts when somebody moves.`);
  if (n >= 4) return say(mode === 'solo' ? l.soloHint : l.hint);
  if (!game.tapes.length) return say('Time is stopped. Take as long as you like.');
  if (mode === 'solo') return say(n === 2 ? `Now you’re ${me}. Your ghost will do exactly what you just did.` : `You’re ${me}. Time is stopped, so take as long as you like.`);
  return say(n === 2 ? 'Those are your ghosts. They’ll do exactly what you just did.' : 'Time is stopped. Plan the next ten seconds.');
}

// ---------- what just happened, as sound, picture and words
function react() {
  for (const e of game.takeEvents()) {
    const room = game.room;
    if (['jump', 'land', 'fall', 'back', 'break'].includes(e.type)) { sound.play(e.type, e.seat, e.ghost); view.puff(e.type, e.x, e.y, { seat: e.seat }); }
    if (e.type === 'real' || e.type === 'unreal') { const p = room.pieces[e.piece]; sound.play(e.type, p.owner); if (e.type === 'real') view.puff('real', p.x0 * U, p.y0 * U, { w: p.x1 - p.x0 + 1 }); }
    if (e.type === 'open' || e.type === 'close') sound.play(e.type);
    if (e.type === 'fall') { const p = room.pieces.find((q) => e.x >= (q.x0 - 0.5) * U && e.x <= (q.x1 + 1.5) * U); if (p && p.owner !== e.seat) say(`That bridge is real only for ${NAME[p.owner]}.`, 3.5); }
    if (e.type === 'break') say(`${NAME[e.seat]}’s ghost ${e.loop} broke: ${e.why === 'gate' ? 'the gate was shut' : 'its floor wasn’t there'}.`, 5);
    if (e.type === 'go') { say(''); idle = 0; sound.beat = -1; refreshHands(); }
    if (e.type === 'rewind') { sound.play(game.rewindLength < T.REWIND ? 'short' : 'rewind'); say(e.kept ? '' : 'That run wasn’t kept: three ghosts is the most.'); refreshHands(); }
    if (e.type === 'freeze') { view.reset(); hands.rest(); refreshHands(); freezeNews(); lit(); }
    if (e.type === 'drop') { sound.play('drop'); refreshHands(); freezeNews(); }
    if (e.type === 'won') { sound.play('won'); say(''); wonFor = 0; }
  }
}
// Ghosts that start the next loop on their own bridge light it at once, before anybody moves.
function lit() { game.loop.real.forEach((r, i) => { if (!r) return; const p = game.room.pieces[i]; sound.play('real', p.owner); view.puff('real', p.x0 * U, p.y0 * U, { w: p.x1 - p.x0 + 1, life: 0.9 }); }); }
function playStep() {
  const inputs = mode === 'solo' ? [hands.read(0)] : [hands.read(0), hands.read(1)];
  hands.stepped();
  for (let n = game.fast ? T.FAST : 1; n > 0; n--) game.tick(inputs);
  react();
  if (game.phase === 'run') {
    if (mode === 'two' && inputs[0].fast !== inputs[1].fast && !game.fast) { if (++alone === 20) say(`${NAME[inputs[0].fast ? 1 : 0]}, hold ▸▸ too to skip ahead.`, 2.5); } else alone = 0;
    sound.rhythm(game.loop.t, game.loop.ghosts.filter((g) => g.alive).length);
    idle = inputs.some((i) => i.dir || i.jump || i.fast) ? 0 : idle + 1;
    if (idle === 150 && game.loop.t < 480) say(mode === 'solo' ? 'Nothing left to do? Hold ▸▸ to skip ahead.' : 'Nothing left to do? Hold ▸▸ together to skip ahead.', 3);
  }
  if (newsLeft > 0 && (newsLeft -= 1 / 60) <= 0) say('');
  if (game.phase === 'won' && ++wonFor === 110) showEnd();
}

// ---------- the home screen plays Trade by itself, so the rule is there before anybody reads it
function newDemo() { demo = { game: new Game(LEVELS[0]), wait: 0, bots: null }; }
function demoStep() {
  const g = demo.game; demo.wait++;
  let inp = [{ dir: 0 }, { dir: 0 }];
  if (g.phase === 'freeze') { demo.bots = LEVELS[0].plan[g.number - 1]?.map((p) => follower(p.replace('w10', 'w1'))); if (demo.wait > 50) inp = [{ dir: 0, jump: true }, { dir: 0 }]; }
  if (g.phase === 'run') inp = g.loop.live.map((b, i) => demo.bots[i](b, g.loop.t));
  const was = g.phase; g.tick(inp); g.takeEvents(); if (g.phase !== was) demo.wait = 0;
  if (g.phase === 'run' && g.number === 1 && g.loop.t > 60) { g.tick(inp); g.tick(inp); g.takeEvents(); }
  if (g.phase === 'won' && demo.wait > 170) newDemo();
}

// ---------- the clock of the whole thing
function frame(now) {
  requestAnimationFrame(frame);
  try {
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    hands.poll(); view.calm = calm();
    const live = screen === 'play' || screen === 'end', run = live || screen === 'home' || screen === 'rooms' || (screen === 'settings' && from === 'home');
    if (run) { owed = Math.min(owed + dt * T.STEPS_PER_SECOND, 8); while (owed >= 1) { owed--; if (screen === 'play') playStep(); else if (!live && !view.calm) demoStep(); } }
    const g = game || demo.game;
    if (game) { view.draw(g, $('field').getBoundingClientRect(), owed, dt, { follow: mode === 'solo' }); hud(); }
    else { const b = $('home').lastElementChild.getBoundingClientRect(), top = screen === 'home' ? b.bottom + 4 : innerHeight * 0.45; view.draw(g, { left: 12, top, width: innerWidth - 24, height: Math.max(90, innerHeight - top - 8) }, owed, dt, { still: true }); }
  } catch (e) { broke(e); }
}
let secsShown = '';
function hud() {
  const t = game.phase === 'rewind' ? T.LOOP * game.rewindLeft / game.rewindLength : game.loop.t, left = (T.LOOP - t) / T.STEPS_PER_SECOND, text = game.phase === 'run' && left < 3 ? left.toFixed(1) : String(Math.ceil(left));
  const label = game.fast ? `${text} ▸▸` : text; if (label !== secsShown) $('secs').textContent = secsShown = label;
  $('bar').firstElementChild.style.transform = `scaleX(${left / 10})`;
  for (const q of seats) q.fill.style.transform = `scaleX(${game.phase === 'freeze' ? game.redo[mode === 'solo' ? game.seat : q.s] / T.REDO_HOLD : 0})`;
}
function broke(e) { if (screen === 'oops') return; console.error(e); $('oopsText').textContent = `Your stars are safe. What went wrong: ${e?.message || e}`; show('oops'); }

// ---------- wiring
$('play2').onclick = () => start(0, 'two'); $('play1').onclick = () => start(0, 'solo');
$('roomsBtn').onclick = openRooms; $('setBtn').onclick = () => openSettings('home');
for (const b of document.querySelectorAll('.back')) b.onclick = back;
$('pauseBtn').onclick = pause; $('resume').onclick = () => show('play'); $('restart').onclick = () => start(index, mode); $('pauseSet').onclick = () => openSettings('paused'); $('quit').onclick = goHome;
$('next').onclick = () => (index === LEVELS.length - 1 ? goHome() : start(index + 1, mode)); $('again').onclick = () => start(index, mode); $('endHome').onclick = goHome;
$('reload').onclick = () => { game = null; goHome(); };
for (const n of ['music', 'sfx']) $(n).oninput = () => { store[n] = +$(n).value; save(store); sound.volume(); if (n === 'sfx') sound.play('real'); };
$('calm').onchange = () => { store.calm = $('calm').checked; save(store); };
for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, () => sound.unlock(), { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') hands.setKind('touch'); }, true);
hands.onKind = () => { if (game) buildHands(); };
hands.onKey = (e) => {
  if (e.code === 'Escape' || (e.code === 'KeyP' && (screen === 'play' || screen === 'paused'))) { if (!e.repeat) back(); return true; }
  if (screen !== 'play') return false;
  hands.setKind('keys');
  if (e.code === 'KeyQ' && !e.repeat) { swapSeat(); return true; }
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  return false;
};
hands.onPad = (what) => {
  sound.unlock();
  if (screen === 'play') { if (hands.kind !== 'keys') hands.setKind('keys'); if (what === 'start') pause(); if (what === 'swap') swapSeat(); return; }
  if (what === 'start' && screen === 'paused') return back();
  const all = [...$(screen).querySelectorAll('button, input')].filter((b) => b.offsetParent !== null), i = all.indexOf(document.activeElement), a = all[i];
  if (what === 'fast') return back();
  if (what === 'jump') return (a || all[0])?.click();
  if (a?.type === 'range' && (what === 'left' || what === 'right')) { a.value = +a.value + (what === 'left' ? -1 : 1); a.dispatchEvent(new Event('input')); return; }
  all[(i + (what === 'up' || what === 'left' ? -1 : 1) + all.length) % all.length]?.focus();
};
for (const n of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(n, () => { hands.poll(); if (n === 'gamepaddisconnected') pause(); if (game) buildHands(); });
const hide = () => { pause(); hands.release(); sound.quiet(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else { last = performance.now(); sound.quiet(false); } });
addEventListener('pagehide', hide);
addEventListener('error', (e) => { if (e.error) console.error('caught', e.error); });
addEventListener('unhandledrejection', (e) => console.error('caught', e.reason));
for (const n of ['gesturestart', 'dblclick']) addEventListener(n, (e) => e.preventDefault(), { passive: false });

globalThis.fracturedTime = { get game() { return game; }, get screen() { return screen; }, view, hands, LEVELS }; // for the tests and bug reports
newDemo(); show('home'); requestAnimationFrame(frame);
