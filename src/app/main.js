// Joins the rules to the screen, the sound and the players' hands. Screens: home, how, link, lobby, pad, rooms, settings, play, paused, end.
import { T } from '../rules/tuning.js';
import { LEVELS, PARTS } from '../rules/levels.js';
import { Game } from '../rules/game.js';
import { follower } from '../rules/follower.js';
import { View } from './view.js';
import { Sound } from './sound.js';
import { Hands } from './hands.js';
import { NAME, C } from './colors.js';
import { load, save } from './store.js';
import { moveBody } from '../rules/body.js';
import { Net } from './net.js';
import { RemotePad } from './pad.js';
import { canLink, cleanCode, goodCode, joinAddress, WEB } from './link.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const svg = (paths, size = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${size} ${size}`); s.setAttribute('aria-hidden', 'true'); for (const a of paths) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of Object.entries(a)) p.setAttribute(k, v); s.append(p); } return s; };
const sunPaths = [{ d: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z', fill: C.world[0] }, { d: 'M12 1v2.5M12 20.5V23M1 12h2.5M20.5 12H23M4.2 4.2 6 6M18 18l1.8 1.8M4.2 19.8 6 18M18 6l1.8-1.8', stroke: C.world[0], 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }];
const moonPaths = [{ d: 'M18.5 17.5A10 10 0 1 1 15 2.6a8 8 0 1 0 3.5 14.9Z', fill: C.world[1] }];
const signSvg = (w) => svg(w ? moonPaths : sunPaths);

const store = load(), view = new View($('view')), sound = new Sound(store), hands = new Hands();
const calmMedia = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => store.calm ?? calmMedia.matches;

let screen = 'home', from = 'home', game = null, index = 0, mode = 'two', demo = null, last = 0, owed = 0, wonFor = 0, idle = 0, alone = 0, newsLeft = 0, skipSaid = false, skipTold = 0, seats = [], ahead = null, redoAsked = false, apart = 0;

// ---------- other screens: a friend far away, or a TV with phones as remotes
const thumbs = (h, seat, turned) => {
  const stick = el('div', 'stick'), fast = el('button', 'ff'); stick.append(el('b'), el('i')); stick.setAttribute('aria-label', 'Walk'); fast.type = 'button'; fast.setAttribute('aria-label', 'Fast forward'); fast.append(svg([{ d: 'M3 5l9 7-9 7zM12 5l9 7-9 7z', fill: 'currentColor' }]));
  h.stick(stick, seat, turned); h.button(fast, seat); return { stick, fast };
};
const net = new Net({
  lobby: (text) => lobby(text), playing: () => screen === 'play', roomExists: (i) => Number.isInteger(i) && i >= 0 && i < LEVELS.length,
  joined() { if (net.role === 'pad') { hands.solo = true; remote.open(); show('pad'); } else { leaveRoom(); show('lobby'); lobby(); } awake(); },
  lost(why) { leaveRoom(); $('joinNote').textContent = why || 'The other screen closed the game.'; openLink(); },
  left(p, bye) { // a phone or the friend is gone, maybe only for a moment
    const who = NAME[p.seat]; if (net.role === 'host' && bye) { leaveRoom(); show('lobby'); return lobby('Your friend left. They can come back with the same link.'); }
    if (screen === 'play') pause(net.role === 'tv' ? `${who}’s phone went away. It can come back with the same code.` : `${who} dropped out. Waiting for them to come back…`); else if (screen === 'paused') show('paused'); else if (screen === 'rooms') openRooms(); lobby();
  },
  arrived(p, back) {
    if (net.role === 'host') { if (game && game.phase !== 'won') return sendRoom(); if (game) return show('end'); return lobby(); }
    lobby(); if (screen === 'paused') { show('paused'); if (back) $('pausedText').textContent = `${NAME[p.seat]} is back.`; } else if (screen === 'rooms') openRooms();
  },
  go: (i, saved) => begin(i, 'two', saved), sendRoom: () => sendRoom(),
  friendPaused() { if (screen === 'play') { $('pausedText').textContent = `${NAME[1 - net.me]} paused.`; show('paused'); } }, friendResumed() { if (screen === 'paused' || (screen === 'settings' && from === 'paused')) show('play'); }, friendLobby() { if (game || screen === 'rooms') { leaveRoom(); show('lobby'); lobby(); } },
  friendLost() { if (net.role === 'pad') remote.lost(); else { if (screen === 'play') { $('pausedText').textContent = 'The connection dropped. Trying to get it back…'; show('paused'); } else if (!game) lobby('The connection dropped. Trying to get it back…'); } },
  stillTrying(ms) { if (net.role === 'knock' && ms > 15000) lobby('No answer yet. Check the code. If it’s right, put both devices on the same Wi-Fi.'); },
  padShows: (d) => remote.shows(d), tap(n, label) { const b = padButtons()[n]; if (b && b.label === label) b.press(); },
  padDoes(what, seat) { if (what === 'together') { if (mode === 'solo' && net.here.length > 1) begin(index, 'two'); } else if (screen !== 'play') return; else if (what === 'pause') pause(`${NAME[seat]} paused.`); else if (what === 'redo') takeBack(mode === 'solo' ? 0 : seat); else if (what === 'swap') swapSeat(); },
});
const remote = new RemotePad({ $, el, signSvg, NAME, thumbs: () => thumbs(hands, 0), net, leave: () => leaveNet() });
const sendRoom = () => { if (game && net.here.length) net.go(index, game.phase === 'won' ? null : game.pack()); };
function leaveNet() { net.close(); hands.remote = [null, null]; leaveRoom(); if (/[?&](join|tv)\b/.test(location.search)) try { history.replaceState(null, '', location.pathname + (/net=local/.test(location.search) ? '?net=local' : '')); } catch { /* stays as it is */ } show('home'); }
function openLink() { $('canLink').hidden = !canLink; $('cantLink').hidden = canLink; $('webLink').href = WEB; show('link'); }
function openRoomFor(role) { sound.unlock(); net.open(role); if (role === 'tv') try { document.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* fine in a window too */ } show('lobby'); lobby(); }
function arriveByLink() { const q = new URLSearchParams(location.search), code = cleanCode(q.get('join')); if (!canLink) return; if (goodCode(code)) { net.knock(code); show('lobby'); lobby(); } else if (q.has('tv')) openRoomFor('tv'); }
// Keeps the screen on while several devices play: a TV nobody touches would go dark.
let lock = null; async function awake() { if (net.role && !document.hidden && (!lock || lock.released)) try { lock = await navigator.wakeLock?.request('screen'); } catch { /* it may still go dark */ } }
function lobby(text = '') {
  if (!net.role) return; const tv = net.role === 'tv', n = net.here.length, host = tv || net.role === 'host', ready = tv ? n > 0 : net.friendHere, people = $('lobbyPeople');
  $('lobbyTitle').textContent = tv ? (n > 1 ? 'Both phones are in' : 'Scan this with your phone. It becomes the remote.') : net.role === 'host' ? (ready ? 'Your friend is here' : 'Invite your friend') : net.role === 'guest' ? 'You’re in' : 'Joining…';
  $('lobbyCode').lastElementChild.textContent = net.code; $('lobbyCode').hidden = net.role === 'guest'; $('qr').hidden = !host || (tv ? n > 1 : ready); if (host) drawQr(joinAddress(net.code));
  $('lobbyText').textContent = text || (!net.opened ? 'Opening the room…' : tv ? (n ? (n === 1 ? 'One more phone can join. Or play alone.' : 'Look up here. Your phones are only the remotes.') : 'Point the phone’s camera at the square. One phone plays alone, two play together.') : ready ? `You’re ${NAME[net.me]}. Either of you can start.` : 'Send the link, or let them scan the square. This page has to stay open.');
  people.replaceChildren(...(host && !tv ? [] : tv ? net.people : []).map((p) => { const li = el('li', p.here ? '' : 'out'); li.style.color = C.world[p.seat]; li.append(signSvg(p.seat), p.here ? NAME[p.seat] : `${NAME[p.seat]} (gone)`); return li; }));
  $('lobbyGo').hidden = $('lobbyRooms').hidden = !ready; $('lobbyGo').textContent = !tv ? 'Play' : n > 1 ? 'Play together' : 'Play alone'; $('share').hidden = net.role !== 'host' || ready; $('share').classList.toggle('main', !ready);
}
let qrFor = ''; function drawQr(text) {
  if (qrFor === text) return; const make = globalThis.qrcode; if (!make) { if (!document.getElementById('qrjs')) { const t = el('script'); t.id = 'qrjs'; t.src = 'vendor/qrcode.js'; t.onload = () => drawQr(text); document.head.append(t); } return; }
  qrFor = text; const q = make(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), c = $('qr'), g = c.getContext('2d'); c.width = c.height = (n + 8) * 8; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.width); g.fillStyle = '#14122b'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
}
// What the phones show: the same buttons as the menu on the big screen, or, while playing, the stick.
function padButtons() {
  if (screen === 'play' || screen === 'home' || screen === 'oops') return [];
  return [...$(screen).querySelectorAll('button, h3')].filter((b) => b.offsetParent !== null && !b.disabled && !['lobbyLeave', 'pauseSet'].includes(b.id)).map((b) => (b.tagName === 'H3' ? { head: b.textContent } : { label: b.getAttribute('aria-label') || b.textContent, main: b.classList.contains('main'), press: () => b.click() }));
}
let toldAt = 0; function tellPads(now) {
  if (now - toldAt < 90) return; toldAt = now; const menu = padButtons().map((b) => (b.head ? { head: b.head } : { label: b.label, main: b.main }));
  net.show({ playing: screen === 'play', mode, seat: game ? game.seat : 0, room: game ? LEVELS[index].name : '', loop: game ? game.number : 0, freeze: !!game && game.phase === 'freeze', ghosts: game ? [0, 1].map((s) => game.ghostsOf(s).length) : [0, 0], menu,
    text: screen === 'play' ? $('news').textContent : screen === 'end' ? `Everyone’s home. ${$('score').textContent}` : screen === 'paused' ? $('pausedText').textContent || 'Paused' : screen === 'lobby' ? $('lobbyText').textContent : screen === 'rooms' ? 'Pick a room' : '' });
}

// ---------- screens
const SCREENS = ['home', 'how', 'link', 'lobby', 'pad', 'rooms', 'settings', 'paused', 'end', 'oops'];
const wide = matchMedia('(orientation: landscape)'), everywhere = (cls) => document.querySelectorAll(`#play .${cls}`);
// Flat on the table: two people at one touch screen, one at each end.
const onTable = () => !!game && mode === 'two' && !net.role && hands.kind === 'touch' && store.table;
function show(name) {
  screen = name;
  for (const s of SCREENS) $(s).hidden = s !== name;
  $('play').hidden = !(name === 'play' || name === 'paused' || name === 'end' || (name === 'settings' && from === 'paused'));
  hands.release(); hands.rest(); document.querySelector('.flipped')?.remove();
  if (name === 'paused') {
    const all = net.role !== 'tv' || mode === 'solo' ? net.role !== 'tv' || net.here.length > 0 : net.here.length > 1; $('resume').disabled = !(all && (!net.online || net.friendHere)); $('restart').disabled = $('resume').disabled;
    $('flip').hidden = !(mode === 'two' && !net.role && hands.kind === 'touch'); $('flip').textContent = store.table ? 'Play side by side' : 'Play flat on the table'; $('quit').textContent = net.role ? 'Leave this room' : 'Quit to home';
  }
  if (name === 'play') document.activeElement?.blur?.(); else if (hands.kind !== 'touch' && last) $(name).querySelector('button.main, button')?.focus({ preventScroll: true });
}
function start(i, m) {
  if (net.online) return net.choose(i);
  begin(i, net.role === 'tv' && net.here.length < 2 ? 'solo' : m);
}
function begin(i, m, saved = null) {
  index = i; mode = m; game = new Game(LEVELS[i], m); if (saved) game.unpack(saved); ahead = null; redoAsked = false; awake(); hands.solo = m === 'solo' || net.online; $('pausedText').textContent = ''; view.reset(); owed = wonFor = idle = 0; sound.beat = -1;
  $('roomName').textContent = LEVELS[i].name; buildHands(); show('play'); freezeNews();
}
function goHome() { if (net.online) net.say({ t: 'lobby' }); leaveRoom(); show(net.role ? 'lobby' : 'home'); if (net.role) lobby(); }
function leaveRoom() { game = null; net.pair = null; view.reset(); newDemo(); }
function pause(why = '') { if (screen === 'play' && game.phase !== 'won') { if (net.online) net.say({ t: 'pause' }); $('pausedText').textContent = why; show('paused'); flipped(why || 'Paused'); } }
function resume() { if (net.online) net.say({ t: 'resume' }); show('play'); }
// On a table, the line that matters is there a second time, turned to Moon.
function flipped(text) { if (onTable()) $(screen).append(el('p', 'flipped', text)); }
function openSettings(back) {
  from = back; $('music').value = store.music; $('sfx').value = store.sfx; $('calm').checked = calm();
  const k = $('keys'); k.replaceChildren();
  for (const [who, text] of [['Sun', 'W A S D to walk, E is fast forward'], ['Moon', 'arrow keys to walk, Enter is fast forward'], ['Just me', 'either set, Space is fast forward, Q changes who you are'], ['Controller', 'stick to walk, A is fast forward, Y changes who you are. First one is Sun, second is Moon']]) { const p = el('p'); p.append(el('b', '', who), `: ${text}.`); k.append(p); }
  show('settings');
}
function openRooms() {
  if (net.online) mode = 'two'; else if (net.role === 'tv' && net.here.length < 2) mode = 'solo';
  const list = $('roomList'); list.replaceChildren();
  LEVELS.forEach((l, i) => {
    if (i % 8 === 0) list.append(el('h3', '', PARTS[i / 8]));
    const b = el('button'), n = store.stars[`${l.id}-${mode}`] || 0, marks = el('span', 'marks'); b.type = 'button'; marks.append(star(n > 0), star(n > 1)); b.setAttribute('aria-label', `${i + 1}. ${l.name}, ${n} of 2 stars`);
    b.append(el('b', '', `${i + 1}. ${l.name}`), marks); b.onclick = () => start(i, mode); list.append(b);
  });
  $('roomsFor').hidden = net.online; $('asTwo').disabled = net.role === 'tv' && net.here.length < 2;
  for (const [id, m] of [['asTwo', 'two'], ['asOne', 'solo']]) { $(id).classList.toggle('main', mode === m); $(id).setAttribute('aria-pressed', String(mode === m)); }
  show('rooms');
}
function back() {
  if (screen === 'rooms') show(net.role ? 'lobby' : 'home'); else if (screen === 'how' || screen === 'link') show('home'); else if (screen === 'lobby') leaveNet(); else if (screen === 'settings') show(from === 'paused' ? 'paused' : 'home');
  else if (screen === 'paused') { if (!$('resume').disabled) resume(); } else if (screen === 'play') pause(); else if (screen === 'end') goHome();
}
const star = (on) => svg([{ d: 'M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.100 3.300 1.200-6.900-5-4.800 6.900-.9z', fill: on ? C.ink : 'none', stroke: on ? C.ink : C.quiet, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }]);
const loops = (n) => (n === 1 ? 'one loop' : `${n} loops`);
function showEnd() {
  const r = game.result, id = `${LEVELS[index].id}-${mode}`, lastRoom = index === LEVELS.length - 1;
  store.stars[id] = Math.max(store.stars[id] || 0, r.stars); save(store);
  $('stars').replaceChildren(star(true), star(r.stars > 1)); $('stars').setAttribute('aria-label', r.stars > 1 ? 'Two stars of two' : 'One star of two');
  $('score').textContent = r.stars > 1 ? `Home in ${loops(r.used)}, the fewest possible.${r.tries > r.used ? ` It took ${r.tries} tries, and tries are free.` : ''}` : `Home in ${loops(r.used)}. The fewest possible is ${r.par}.`;
  $('next').textContent = lastRoom ? 'Home' : 'Next room'; $('endHome').hidden = lastRoom;
  show('end'); flipped($('score').textContent);
}

// ---------- the strip under the field: one card, and on a touch screen one set of controls, for each pair of hands
function buildHands() {
  const box = $('hands'), tv = net.role === 'tv', touch = hands.kind === 'touch' && !tv, table = onTable(), one = mode === 'solo' || net.online; box.replaceChildren(); seats = [];
  $('play').className = `${table ? 'table' : touch ? 'thumbs' : ''}${one ? ' alone' : ''}${tv ? ' big' : ''}`; document.body.classList.toggle('table', table); view.table = table ? (wide.matches ? 'wide' : 'tall') : '';
  box.className = touch && !table ? 'touch pads' : '';
  for (const s of net.online ? [net.me] : mode === 'solo' ? [0] : [0, 1]) {
    const h = el('div', `hand s${s}${one ? ' only' : ''}`), card = el('div', 'card'), slots = [];
    if (table) { const c = el('div', 'clock'), line = el('div', 'bar'); line.append(el('i')); line.style.flex = '1'; c.append(el('span', 'secs', '10'), line); card.append(c); }
    for (const w of one ? (s ? [1, 0] : [0, 1]) : [s]) {
      const who = el('span', 'who'); who.style.color = C.world[w]; who.append(signSvg(w), NAME[w]);
      const row = el('span', 'slots'); row.style.setProperty('--c', C.world[w]); const spots = Array.from({ length: T.GHOSTS_EACH }, () => { const q = el('span'); row.append(q); return q; });
      row.setAttribute('aria-label', `${NAME[w]}’s ghosts`); card.append(who, row); slots.push({ w, spots });
    }
    const redo = el('button', 'redo'); redo.type = 'button'; const fill = el('i'); redo.append(fill, el('b', '', mode === 'solo' ? 'Undo last' : 'Redo mine')); redo.onclick = () => takeBack(s); card.append(redo);
    let swap = null; if (mode === 'solo') { swap = el('button', 'swap'); swap.type = 'button'; swap.onclick = swapSeat; card.append(swap); }
    if (!touch) {
      const pad = hands.pads[s] || (one && hands.pads[0]);
      h.append(card, el('div', 'keys', tv ? (mode === 'solo' ? 'The phone is the remote' : `${NAME[s]}’s phone is the remote`) : pad ? 'Stick to walk, A is ▸▸ (hold it here to redo)' : one ? `Arrows or W A S D to walk, Space is ▸▸${net.online ? ' (hold it here to redo)' : ', Q changes who you are'}` : s ? 'Arrow keys to walk, Enter is ▸▸ (hold it here to redo)' : 'W A S D to walk, E is ▸▸ (hold it here to redo)'));
    } else {
      const pad = el('div', 'pad'), { stick, fast } = thumbs(hands, one ? 0 : s, () => (!table ? 0 : wide.matches ? (s ? -90 : 90) : s ? 180 : 0));
      if (table) { const news = el('p', 'news'); pad.append(stick, card, fast); h.append(news, pad); } else { pad.append(...(s && !one ? [fast, stick] : [stick, fast])); h.append(card, pad); }
    }
    box.append(h); seats.push({ s, h, slots, redo, fill, swap });
  }
  secsShown = ''; refreshHands();
}
// Takes back somebody's newest ghost. Online it travels with the next push, so both devices do it at the same step.
function takeBack(s) { if (screen !== 'play' || game.phase !== 'freeze') return; if (net.online) redoAsked = true; else if (game.dropNewest(s)) after(); }
function refreshHands() {
  $('loopNo').textContent = `Loop ${game.number}`;
  $('hands').classList.toggle('running', game.phase !== 'freeze');
  for (const q of seats) {
    for (const { w, spots } of q.slots) { const mine = game.ghostsOf(w); spots.forEach((e, i) => { e.textContent = mine[i] ? mine[i].loop : ''; e.className = mine[i] ? 'on' : ''; }); }
    q.redo.disabled = !(mode === 'solo' ? game.tapes.length : game.ghostsOf(q.s).length); q.redo.style.opacity = q.redo.disabled ? 0.4 : 1;
    if (q.swap) { q.h.style.setProperty('--c', C.world[game.seat]); q.swap.replaceChildren(signSvg(1 - game.seat), `Be ${NAME[1 - game.seat]}`); }
  }
}
function swapSeat() { if (screen === 'play' && !net.online && game.chooseSeat(1 - game.seat)) after(); }
const after = () => { react(); refreshHands(); freezeNews(); };

// ---------- one line of news, always beside the field and never on it
function say(text, seconds = 0) { for (const n of everywhere('news')) if (n.textContent !== text) n.textContent = text; newsLeft = seconds; }
function freezeNews() {
  const l = LEVELS[index], n = game.number, me = NAME[net.online ? net.me : game.seat], full = game.seats.filter((s) => game.full(s));
  if (full.length) return say(full.length === 2 ? 'You both have 3 ghosts, the most. Redo one, or your next run won’t leave a ghost.' : `${NAME[full[0]]} has 3 ghosts, the most. Redo one, or the next run won’t leave a ghost.`);
  if (n === 1 && !game.tapes.length && net.online) return say(`You’re ${me}. ${index === 0 ? 'Get everyone home. The clock starts when somebody moves.' : `New: ${l.idea}`}`);
  if (n === 1 && !game.tapes.length) return say(index === 0 ? (mode === 'solo' ? `Get everyone home. You’re ${me} first. The clock starts when you move.` : 'Get everyone home. The clock starts when somebody moves.') : `New: ${l.idea}`);
  if (n >= (mode === 'solo' ? l.soloPar : l.par) + 2) return say(mode === 'solo' ? l.soloHint : l.hint);
  if (!game.tapes.length) return say('Time is stopped. Take as long as you like. Drag the room to look around.');
  if (mode === 'solo') return say(n === 2 ? `Now you’re ${me}. The dots show where your ghost will go.` : `You’re ${me}. Time is stopped, so take as long as you like.`);
  return say(n === 2 ? 'Those are your ghosts. The dots show where they’ll go.' : 'Time is stopped. Plan the next ten seconds.');
}

// ---------- what just happened, as sound, picture and words
function react() {
  for (const e of game.takeEvents()) {
    const room = game.room;
    if (['land', 'fall', 'back', 'break', 'chalk'].includes(e.type)) { sound.play(e.type, e.seat); if (e.type !== 'fall') view.puff(e.type, e.x, e.y, e.z, e.seat); }
    if (e.type === 'real' || e.type === 'unreal') { sound.play(e.type, room.pieces[e.piece].owner); if (e.type === 'real') view.shine(e.piece); }
    if (e.type === 'lift' || e.type === 'swing') sound.play('motor');
    if (e.type === 'press') sound.play('press');
    if (e.type === 'open' || e.type === 'close') sound.play(e.type);
    if (e.type === 'chalk') say(`That’s only there for ${NAME[1 - e.seat]}.`, 3.5);
    if (e.type === 'break') say(`${NAME[e.seat]}’s ghost ${e.loop} broke: ${{ gate: 'the gate was shut', wall: 'the lift was in its way', floor: 'its floor wasn’t there' }[e.why]}.`, 5);
    if (e.type === 'go') { say(''); skipSaid = skipTold >= 4; idle = 0; sound.beat = -1; refreshHands(); }
    if (e.type === 'rewind') { sound.play(game.rewindLength < T.REWIND ? 'short' : 'rewind'); say(e.kept ? '' : 'That run wasn’t kept: three ghosts is the most.'); refreshHands(); }
    if (e.type === 'freeze') { if (net.online) net.froze(game.number, game.sum()); view.reset(); hands.rest(); refreshHands(); freezeNews(); lit(); }
    if (e.type === 'drop') { sound.play('drop'); refreshHands(); freezeNews(); }
    if (e.type === 'won') { sound.play('won'); say(''); wonFor = 0; }
  }
}
// Ghosts that start the next loop on their own bridge light it at once, before anybody moves.
function lit() { game.loop.real.forEach((r, i) => { if (r) { sound.play('real', game.room.pieces[i].owner); view.draw(game, $('field').getBoundingClientRect(), 0, 0); view.shine(i); } }); }
// Online my push is played a few steps later. So that I never feel that, my own figure is drawn where those pushes will take it.
function think() {
  const b = net.online && net.pair && game.loop.live.find((q) => q.seat === net.me); if (!b || b.out || game.fast || !(game.phase === 'run' || (game.phase === 'freeze' && game.armed[net.me]))) { ahead = null; return; }
  const me = { ...b }; let left = T.LOOP - game.loop.t; for (const i of net.pair.ahead()) { if (left-- <= 0 || me.out) break; moveBody(game.room, me, net.me, i, game.loop); }
  const now = { x: me.x, y: me.y, z: me.z }; ahead = me.out ? null : { seat: net.me, was: ahead?.now || now, now };
}
function playStep() {
  let inputs;
  if (net.online) {
    if (!net.pair) return; inputs = net.step(() => { const i = { ...hands.read(0), redo: redoAsked }; redoAsked = false; hands.stepped(); return i; });
    if (!inputs) { if (++apart === 90) say(`Waiting for ${NAME[1 - net.me]}…`); return; } if (apart >= 90) { if (game.phase === 'freeze') freezeNews(); else say(''); } apart = 0;
  } else { if (net.role === 'tv') hands.remote = net.sticks(mode === 'solo'); inputs = mode === 'solo' ? [hands.read(0)] : [hands.read(0), hands.read(1)]; hands.stepped(); }
  const had = game.tapes.length; game.play(inputs); react(); if (game.tapes.length < had) { refreshHands(); freezeNews(); } think();
  if (game.phase === 'run') {
    if (mode === 'two' && inputs[0].fast !== inputs[1].fast && !game.fast) { if (++alone === 20) say(`${NAME[inputs[0].fast ? 1 : 0]}, hold ▸▸ too to skip ahead.`, 2.5); } else alone = 0;
    sound.rhythm(game.loop.t, game.loop.ghosts.filter((g) => g.alive).length);
    idle = inputs.some((i) => i.x || i.z || i.fast) ? 0 : idle + 1;
    if (idle >= 150 && game.loop.t < 480 && newsLeft <= 0 && !skipSaid) { skipSaid = true; skipTold++; say(mode === 'solo' ? 'Nothing left to do? Hold ▸▸ to skip ahead.' : 'Nothing left to do? Hold ▸▸ together to skip ahead.', 3); }
  }
  if (newsLeft > 0 && (newsLeft -= 1 / 60) <= 0) say('');
  if (game.phase === 'won' && ++wonFor === 110) showEnd();
}

// ---------- the home screen plays rooms by itself, so the rule is there before anybody reads it
let demoAt = 0;
function newDemo() { const l = LEVELS[demoAt % 3 === 2 ? 4 : demoAt % 3 === 1 ? 2 : 0]; demo = { level: l, game: new Game(l), wait: 0, bots: null }; demoAt++; }
function demoStep() {
  const g = demo.game; demo.wait++; let inp = [{ x: 0, z: 0 }, { x: 0, z: 0 }];
  if (g.phase === 'freeze') { demo.bots = demo.level.plan[g.number - 1]?.map((p, s) => follower(g.room, s, p)); if (demo.wait > 45) inp = [{ x: 12, z: 0 }, { x: 0, z: 0 }]; if (!demo.bots) return newDemo(); }
  const idle = () => g.phase === 'run' && g.number < demo.level.par && g.loop.live.every((b) => !b.vx && !b.vz);
  if (g.phase === 'run') inp = g.loop.live.map((b, i) => demo.bots[i](b, g.loop.t));
  const was = g.phase; g.tick(inp); for (let i = 0; i < 4 && idle() && g.loop.t > 40; i++) g.tick(g.loop.live.map((b, n) => demo.bots[n](b, g.loop.t))); g.takeEvents(); if (g.phase !== was) demo.wait = 0;
  if (g.phase === 'won' && demo.wait > 150) newDemo();
}

// ---------- the clock of the whole thing
function frame(now) {
  requestAnimationFrame(frame);
  try {
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    hands.poll(); view.calm = calm(); if (screen === 'pad') { remote.frame(hands.read(0)); hands.stepped(); return; }
    if (net.role === 'tv') tellPads(now);
    const live = screen === 'play' || screen === 'end', run = live || ['home', 'rooms', 'how', 'link', 'lobby'].includes(screen) || (screen === 'settings' && from === 'home');
    if (run) { owed = Math.min(owed + dt * T.STEPS_PER_SECOND, 8); while (owed >= 1) { owed--; if (screen === 'play') { playStep(); if (net.pair?.behind) playStep(); } else if (!live && !view.calm) demoStep(); } }
    const g = game || demo.game;
    if (game) { view.draw(g, $('field').getBoundingClientRect(), owed, dt, { ahead: screen === 'play' ? ahead : null }); hud(); }
    else { // at home the room plays between the words and the buttons, or beside them on a wide screen
      const side = innerWidth > innerHeight * 1.25, home = screen === 'home' && !side; if (!game) view.table = ''; const top = home ? $('home').querySelector('.lead').getBoundingClientRect().bottom + 12 : side ? 24 : innerHeight * 0.45, low = home ? $('menu').getBoundingClientRect().top - 12 : innerHeight - 16, left = side ? innerWidth * 0.5 : 12;
      view.draw(g, { left, top, width: innerWidth - left - (side ? 40 : 12), height: Math.max(90, low - top) }, owed, dt, { still: true, names: true });
    }
  } catch (e) { broke(e); }
}
let secsShown = '';
function hud() {
  const t = game.phase === 'rewind' ? T.LOOP * game.rewindLeft / game.rewindLength : game.loop.t, left = (T.LOOP - t) / T.STEPS_PER_SECOND, text = game.phase === 'run' && left < 3 ? left.toFixed(1) : String(Math.ceil(left));
  const label = game.fast ? `${text} ▸▸` : text; if (label !== secsShown) { secsShown = label; for (const e of everywhere('secs')) e.textContent = label; }
  for (const e of everywhere('bar')) e.firstElementChild.style.transform = `scaleX(${left / 10})`;
  for (const q of seats) q.fill.style.transform = `scaleX(${game.phase === 'freeze' ? game.redo[mode === 'solo' ? game.seat : q.s] / T.REDO_HOLD : 0})`;
}
function broke(e) { if (screen === 'oops') return; console.error(e); $('oopsText').textContent = `Your stars are safe. What went wrong: ${e?.message || e}`; show('oops'); }

// ---------- wiring
const firstOpen = (m) => { const i = LEVELS.findIndex((l) => !store.stars[`${l.id}-${m}`]); return i < 0 ? 0 : i; };
$('play2').onclick = () => (hands.kind === 'touch' ? show('how') : start(firstOpen('two'), 'two'));
for (const [id, table] of [['onTable', true], ['sideBySide', false]]) $(id).onclick = () => { store.table = table; save(store); start(firstOpen('two'), 'two'); };
$('flip').onclick = () => { store.table = !store.table; save(store); buildHands(); freezeNews(); show('play'); if (game.phase !== 'freeze') say(''); };
wide.addEventListener('change', () => { if (onTable()) view.table = wide.matches ? 'wide' : 'tall'; });
 $('play1').onclick = () => start(firstOpen('solo'), 'solo');
$('asTwo').onclick = () => { mode = 'two'; openRooms(); }; $('asOne').onclick = () => { mode = 'solo'; openRooms(); };
$('linkBtn').onclick = () => { $('joinNote').textContent = ''; openLink(); }; $('asTv').onclick = () => openRoomFor('tv'); $('asHost').onclick = () => openRoomFor('host');
$('joinForm').onsubmit = (e) => { e.preventDefault(); const c = cleanCode($('joinCode').value); if (!goodCode(c)) { $('joinNote').textContent = 'A code is four letters or numbers, like the one on the other screen.'; return; } $('joinCode').blur(); net.knock(c); show('lobby'); lobby(); };
$('lobbyGo').onclick = () => { const m = net.role === 'tv' && net.here.length < 2 ? 'solo' : 'two'; start(firstOpen(m), m); }; $('lobbyRooms').onclick = openRooms; $('lobbyLeave').onclick = leaveNet; $('padLeave').onclick = leaveNet;
$('share').onclick = async () => { const url = joinAddress(net.code); try { if (navigator.share) await navigator.share({ title: 'Fractured Time', url }); else { await navigator.clipboard.writeText(url); lobby('Link copied. Paste it to your friend, and keep this page open.'); } } catch (e) { if (e?.name !== 'AbortError') lobby(`Send them this: ${url}`); } };
$('roomsBtn').onclick = openRooms; $('setBtn').onclick = () => openSettings('home');
for (const b of document.querySelectorAll('.back')) b.onclick = back;
$('pauseBtn').onclick = () => pause(); $('resume').onclick = resume; $('restart').onclick = () => start(index, mode); $('pauseSet').onclick = () => openSettings('paused'); $('quit').onclick = goHome;
$('next').onclick = () => (index === LEVELS.length - 1 ? goHome() : start(index + 1, mode)); $('again').onclick = () => start(index, mode); $('endHome').onclick = goHome;
$('reload').onclick = () => { game = null; goHome(); };
for (const n of ['music', 'sfx']) $(n).oninput = () => { store[n] = +$(n).value; save(store); sound.volume(); if (n === 'sfx') sound.play('real'); };
$('calm').onchange = () => { store.calm = $('calm').checked; save(store); };
for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, () => sound.unlock(), { passive: true });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') hands.setKind('touch'); }, true);
hands.onKind = () => { if (game) buildHands(); };
hands.onKey = (e) => {
  if (e.target?.id === 'joinCode') return false;
  if (e.code === 'Escape' || (e.code === 'KeyP' && (screen === 'play' || screen === 'paused'))) { if (!e.repeat) back(); return true; }
  if (screen !== 'play') return false;
  hands.setKind('keys');
  if (e.code === 'KeyQ' && !e.repeat) { swapSeat(); return true; }
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  return false;
};
hands.onPad = (what) => {
  sound.unlock();
  if (screen === 'play') { if (hands.kind !== 'keys') hands.setKind('keys'); if (what === 'start') pause(); if (what === 'swap') swapSeat(); return; }
  if (what === 'start' && screen === 'paused') return back();
  const all = [...$(screen).querySelectorAll('button, input')].filter((b) => b.offsetParent !== null), i = all.indexOf(document.activeElement), a = all[i];
  if (what === 'back') return back();
  if (what === 'ok') return (a || all[0])?.click();
  if (a?.type === 'range' && (what === 'left' || what === 'right')) { a.value = +a.value + (what === 'left' ? -1 : 1); a.dispatchEvent(new Event('input')); return; }
  all[(i + (what === 'up' || what === 'left' ? -1 : 1) + all.length) % all.length]?.focus();
};
for (const n of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(n, () => { hands.poll(); if (n === 'gamepaddisconnected') pause('A controller was unplugged.'); if (game) buildHands(); });
const hide = () => { if (net.role === 'pad') net.say({ t: 'away' }); pause(); hands.release(); sound.quiet(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else { last = performance.now(); sound.quiet(false); net.back(); awake(); } });
addEventListener('pagehide', hide);
addEventListener('error', (e) => { if (e.error) console.error('caught', e.error); });
addEventListener('unhandledrejection', (e) => console.error('caught', e.reason));
for (const n of ['gesturestart', 'dblclick']) addEventListener(n, (e) => e.preventDefault(), { passive: false });

globalThis.fracturedTime = { net, get ahead() { return ahead; }, get game() { return game; }, get screen() { return screen; }, view, hands, LEVELS, follower }; // for the tests and bug reports
// Dragging the room while time is stopped turns it a little.
let drag = null; const canvas = $('view');
canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, yaw: view.yaw }; });
addEventListener('pointermove', (e) => { if (drag && !view.table && e.pointerId === drag.id && (!game || game.phase === 'freeze' || game.phase === 'won')) view.yaw = Math.max(-0.9, Math.min(0.9, drag.yaw - (e.clientX - drag.x) * 0.006)); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; });
view.onLost = () => pause();
newDemo(); show('home'); arriveByLink(); requestAnimationFrame(frame);
