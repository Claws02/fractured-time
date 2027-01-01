// Plays the built page like people do: real key presses and real touches, every room, two players and alone. Saves pictures of every screen.
//   TOOLS=/path/with/node_modules node qa/play.mjs [keys|solo|sideways|upright|table|tableside|pads|frame|screens] [room ids]
import { open, page, shots } from './lib.mjs';
const want = process.argv.slice(2), run = (n) => !want.length || want.includes(n); // no words: everything, which takes long; see CLAUDE.md
const b = await open(), url = `${b.url}dist/index.html`; let bad = 0;
const check = (ok, text) => { console.log(`${ok ? 'ok ' : 'BAD'} ${text}`); if (!ok) bad++; };
const state = (p) => p.evaluate(() => { const { game: g, screen } = globalThis.fracturedTime; return g ? { screen, phase: g.phase, t: g.loop.t, n: g.number, seat: g.seat, seats: g.seats, live: g.loop.live.map((q) => ({ x: q.x / 960, z: q.z / 960, vx: q.vx, vz: q.vz })), result: g.result, room: g.level.id } : { screen }; });
// The written plans say where to walk; the walking itself is done with real keys and real touches.
// The walker looks two steps ahead, since a key press takes that long to arrive.
const look = (p) => p.evaluate(() => { const { game: g } = fracturedTime, m = globalThis.minds; return { phase: g.phase, t: g.loop.t, n: g.number, seat: g.seat, room: g.level.id, want: g.phase === 'run' ? g.loop.live.map((b, i) => { const w = m[i](b.ground ? { ...b, x: b.x + b.vx * (globalThis.lookSteps || 2), z: b.z + b.vz * (globalThis.lookSteps || 2) } : b, g.loop.t); return [w.x, w.z]; }) : [], result: g.result }; });
async function playPlan(p, plan, solo, hand, pictures = '') {
  let s;
  for (let k = 0; k < plan.length; k++) {
    await p.waitForFunction(() => globalThis.fracturedTime.game.phase === 'freeze');
    await p.waitForTimeout(80); s = await state(p);
    if (solo && s.seat !== plan[k][0]) { await hand.swap(); s = await state(p); check(s.seat === plan[k][0], 'changed who you are'); }
    await p.evaluate((words) => { const { game: g, follower } = fracturedTime; globalThis.minds = words.map((w, i) => follower(g.room, g.seats[i], w)); }, solo ? [plan[k][1]] : plan[k]);
    let shot = 0, still = 0; await hand.nudge();
    for (;;) {
      s = await look(p); if (s.phase === 'freeze' && s.t === 0 && s.n === k + 1) { await p.waitForTimeout(60); if (++still % 6 === 0) await hand.nudge(); continue; }
      if (s.phase !== 'run') break;
      for (let i = 0; i < s.want.length; i++) await hand.walk(i, ...s.want[i]);
      if (pictures && shot < 1 && s.t > 200) { shot++; await p.screenshot({ path: `${shots}/${pictures}-${s.room}-loop${k + 1}.png` }); }
    }
    for (let i = 0; i < (solo ? 1 : 2); i++) await hand.walk(i, 0, 0);
  }
  return s;
}
function keyboard(p, solo) {
  const keys = solo ? [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']] : [['KeyA', 'KeyD', 'KeyW', 'KeyS'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']], now = [[0, 0], [0, 0]];
  const dir = (v, o) => (Math.abs(v) < 25 || Math.abs(v) < Math.abs(o) * 0.4 ? 0 : Math.sign(v));
  return { async walk(i, x, z) { const to = [dir(x, z), dir(z, x)]; for (const a of [0, 1]) if (now[i][a] !== to[a]) { const was = now[i][a]; now[i][a] = to[a]; if (was) await p.keyboard.up(keys[i][a * 2 + (was > 0 ? 1 : 0)]); if (to[a]) await p.keyboard.down(keys[i][a * 2 + (to[a] > 0 ? 1 : 0)]); } }, async nudge() { await p.keyboard.press(solo ? 'ArrowUp' : 'KeyW'); }, async swap() { await p.keyboard.press('KeyQ'); } };
}
async function touches(p) {
  const c = await p.context().newCDPSession(p), box = await p.locator('.stick').boundingBox(), y = box.y + box.height / 2, mid = box.x + box.width / 2; let now = '0,0', held = false;
  const send = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const walk = async (_, x, z) => { if (now === `${x},${z}`) return; now = `${x},${z}`; if (!x && !z) { held = false; return send('touchEnd', []); } if (!held) { held = true; await send('touchStart', [{ x: mid, y, id: 1 }]); } const r = Math.hypot(x, z); await send('touchMove', [{ x: mid + x / r * (4 + r * 0.34), y: y + z / r * (4 + r * 0.34), id: 1 }]); };
  return { walk, async nudge() { await walk(0, 0, 0); await walk(0, 0, -50); }, async swap() { await p.locator('.swap').tap(); } };
}
// Two thumbs at once, one at each end of the table. A push is always the way it goes on the glass.
async function twoThumbs(p) {
  const c = await p.context().newCDPSession(p), box = await Promise.all(['.s0 .stick', '.s1 .stick'].map((q) => p.locator(q).boundingBox())), mid = box.map((b2) => [b2.x + b2.width / 2, b2.y + b2.height / 2]), at = [null, null];
  const send = (type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: at.map((q, i) => q && { x: q[0], y: q[1], id: i + 1 }).filter(Boolean) });
  const dir = (v, o) => (Math.abs(v) < 25 || Math.abs(v) < Math.abs(o) * 0.4 ? 0 : Math.sign(v) * 100); // straight pushes only: fewer messages, so they arrive in time
  const walk = async (i, x0, z0) => { const x = dir(x0, z0), z = dir(z0, x0), r = Math.hypot(x, z), to = r ? [mid[i][0] + x / r * (4 + r * 0.34), mid[i][1] + z / r * (4 + r * 0.34)] : null; if (`${to}` === `${at[i]}`) return; if (!to) { const q = at[i]; at[i] = null; return c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: q[0], y: q[1], id: i + 1 }] }); } if (!at[i]) { at[i] = mid[i]; await send('touchStart'); } at[i] = to; await send('touchMove'); };
  return { walk, async nudge() { await walk(0, 0, 0); await walk(0, 0, -50); } };
}
const LEVELS = (await import('../src/rules/levels.js')).LEVELS;
const only = want.filter((w) => LEVELS.some((l) => l.id === w)), rooms = only.length ? LEVELS.filter((l) => only.includes(l.id)) : LEVELS;
const goTo = async (p, l, solo, press) => { await p[press]('#roomsBtn'); await p[press](solo ? '#asOne' : '#asTwo'); await p[press](`#roomList button >> nth=${LEVELS.indexOf(l)}`); };
const won = (s, l, solo) => s.phase === 'won' && s.result.used === (solo ? l.soloPar : l.par);

const end = async (p, press) => { await p.waitForSelector('#end:not([hidden])', { timeout: 20000 }); };
if (run('keys')) {
  const p = await page(b.browser, url, 1280, 720);
  for (const l of rooms) { await goTo(p, l, false, 'click'); const s = await playPlan(p, l.plan, false, keyboard(p, false), 'keys'); check(won(s, l), `two people on one keyboard finish ${l.name}, loops: ${s.result?.used}`); if (s.phase !== 'won') { await p.screenshot({ path: `${shots}/keys-${l.id}-failed.png` }); await p.click('#pauseBtn'); await p.click('#quit'); continue; } await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/keys-${l.id}-won.png` }); await end(p); await p.screenshot({ path: `${shots}/keys-${l.id}-end.png` }); await p.evaluate(() => (document.querySelector('#endHome').hidden ? document.querySelector('#next') : document.querySelector('#endHome')).click()); check((await state(p)).screen === 'home', 'and back home'); }
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
for (const [name, w, h] of [['keyboard', 1280, 720], ['sideways', 852, 393], ['upright', 393, 852]]) {
  if (want.length && !want.includes(name === 'keyboard' ? 'solo' : name)) continue;
  const touch = name !== 'keyboard', press = touch ? 'tap' : 'click', p = await page(b.browser, url, w, h, touch);
  for (const l of rooms) { await goTo(p, l, true, press); const s = await playPlan(p, l.soloPlan, true, touch ? await touches(p) : keyboard(p, true), touch ? `touch-${name}` : ''); check(won(s, l, true), `one person, ${touch ? `thumbs, phone ${name}` : 'keyboard'}, finishes ${l.name}, loops: ${s.result?.used}`); if (s.phase !== 'won') { await p[press]('#pauseBtn'); await p[press]('#quit'); continue; } await end(p); await p.screenshot({ path: `${shots}/solo-${name}-${l.id}-end.png` }); await p.evaluate(() => (document.querySelector('#endHome').hidden ? document.querySelector('#next') : document.querySelector('#endHome')).click()); }
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
for (const [name, w, h] of [['table', 393, 852], ['tableside', 852, 393]]) if (run(name)) {
  const p = await page(b.browser, url, w, h, true); await p.evaluate(() => { globalThis.lookSteps = 3; }); await p.tap('#play2'); await p.tap('#onTable'); await p.tap('#pauseBtn'); await p.tap('#quit');
  for (const l of rooms) { await goTo(p, l, false, 'tap'); await p.waitForTimeout(150); const s = await playPlan(p, l.plan, false, await twoThumbs(p), name); check(won(s, l), `two people across a ${name === 'table' ? 'standing' : 'lying'} phone finish ${l.name}, loops: ${s.result?.used}`); if (s.phase !== 'won') { await p.screenshot({ path: `${shots}/${name}-${l.id}-failed.png` }); await p.tap('#pauseBtn'); await p.tap('#quit'); continue; } await end(p); await p.screenshot({ path: `${shots}/${name}-${l.id}-end.png` }); await p.evaluate(() => (document.querySelector('#endHome').hidden ? document.querySelector('#next') : document.querySelector('#endHome')).click()); }
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
// Two pretend controllers, seen by the page exactly as the browser reports real ones.
if (run('pads')) {
  const p = await page(b.browser, b.url, 1280, 720); // the page as separate files, with its content rules on
  await p.evaluate(() => { globalThis.fake = [0, 1].map(() => ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) })); navigator.getGamepads = () => globalThis.fake; });
  const press = async (i, n) => { await p.evaluate(([a, c]) => { fake[a].buttons[c].pressed = true; }, [i, n]); await p.waitForTimeout(80); await p.evaluate(([a, c]) => { fake[a].buttons[c].pressed = false; }, [i, n]); await p.waitForTimeout(80); };
  await press(0, 13); await press(0, 13); await press(0, 0); check((await state(p)).screen === 'play' && (await state(p)).seats.length === 2, 'down and A on a controller start a game for two'); await p.screenshot({ path: `${shots}/screen-pads.png` });
  await p.evaluate(() => { fake[0].axes[1] = -1; fake[1].axes[0] = 1; }); await p.waitForTimeout(250); const s = await state(p); check(s.live[0].z < 6 && s.live[1].x > 5.6, 'two controllers move two players'); await p.evaluate(() => { fake[0].axes[1] = fake[1].axes[0] = 0; });
  await press(1, 9); check((await state(p)).screen === 'paused', 'Start pauses'); await press(0, 13); await press(0, 0); check((await state(p)).n === 1 && (await state(p)).phase === 'freeze', 'down and A restart the room');
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
if (run('screens')) {
  const p = await page(b.browser, url, 1280, 720), pic = (n) => p.screenshot({ path: `${shots}/screen-${n}.png` }), phase = (f) => p.waitForFunction((q) => fracturedTime.game.phase === q, f);
  // everybody holds fast forward: the loop runs fast, and the ghost that was just made is not dropped by the same press
  const quick = async () => { await p.keyboard.down('KeyE'); await p.keyboard.down('Enter'); const a = Date.now(); await p.waitForFunction(() => fracturedTime.game.phase !== 'freeze'); await phase('freeze'); const ms = Date.now() - a; await p.waitForTimeout(1000); await p.keyboard.up('KeyE'); await p.keyboard.up('Enter'); return ms; };
  await p.click('#play2'); await p.keyboard.press('KeyA');
  const ms = await quick(); check(ms < 5500, `holding fast forward together skips ahead (${ms} ms)`); check((await p.evaluate(() => fracturedTime.game.tapes.length)) === 2, 'and both ghosts are kept');
  await pic('freeze2');
  for (let k = 0; k < 3; k++) { await p.keyboard.press('KeyA'); await quick(); }
  await pic('full'); check((await p.textContent('#news')).includes('both have 3 ghosts'), 'says when three ghosts is the most');
  await p.keyboard.down('KeyE'); await p.waitForTimeout(400); await pic('redo'); await p.waitForTimeout(600); await p.keyboard.up('KeyE'); check((await p.evaluate(() => fracturedTime.game.ghostsOf(0).length)) === 2, 'holding fast forward drops one ghost');
  await p.click('.s1 .redo'); check((await p.evaluate(() => fracturedTime.game.ghostsOf(1).length)) === 2, 'the button drops one too'); await pic('hint');
  // pause keeps the very same moment
  await p.keyboard.press('KeyD'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); const t1 = (await state(p)).t; await pic('paused'); await p.waitForTimeout(500); check((await state(p)).t === t1, 'pause stops the clock');
  await p.click('#pauseSet'); await pic('settings'); await p.keyboard.press('Escape'); check((await state(p)).screen === 'paused', 'settings go back to pause'); await p.click('#resume'); await p.waitForTimeout(200); const t2 = (await state(p)).t; check(t2 > t1 && t2 < t1 + 40, 'resume carries on from there');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); check((await state(p)).screen === 'paused', 'leaving the page pauses'); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await p.click('#restart'); check((await state(p)).n === 1, 'restart gives the first loop again'); await p.keyboard.press('Escape'); await p.click('#quit'); await p.click('#roomsBtn'); await pic('rooms');
  // a ghost that breaks: Hold the Door, Moon's ghost without Sun's
  await p.click('#asTwo'); await p.click('#roomList button >> nth=2'); await playPlan(p, LEVELS[2].plan.slice(0, 1), false, keyboard(p, false)); await phase('freeze'); await p.click('.s0 .redo'); await p.keyboard.press('KeyW'); await p.waitForFunction(() => fracturedTime.game.loop.ghosts.some((g) => !g.alive)); await p.waitForTimeout(150); await pic('broken'); check((await p.textContent('#news')).includes('the gate was shut'), 'says why a ghost broke');
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
  // two people on one touch screen at the same time
  const q = await page(b.browser, url, 1180, 820, true); await q.tap('#play2'); await q.tap('#sideBySide'); const c = await q.context().newCDPSession(q), at = async (sel) => { const r = await q.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, A = await at('.s0 .stick'), B = await at('.s1 .stick');
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...A, id: 1 }, { ...B, id: 2 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: A.x, y: A.y - 40, id: 1 }, { x: B.x + 40, y: B.y, id: 2 }] }); await q.waitForTimeout(250);
  const s = await state(q); check(s.live[0].z < 6 && s.live[1].x > 5.6, 'two thumbs on one screen move two players'); await q.screenshot({ path: `${shots}/screen-ipad-two.png` }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await q.context().close();
}
if (run('frame')) {
  // inside a locked-down frame with no storage, as on a page host
  const f = await page(b.browser, `${b.url}css/game.css`, 900, 500); await f.setContent(`<iframe sandbox="allow-scripts" src="${url}" style="width:880px;height:480px;border:0"></iframe>`); await f.waitForTimeout(600); const fr = f.frames()[1]; await fr.click('#play2'); check((await fr.evaluate(() => fracturedTime.screen)) === 'play' && !f.errors.length, `runs in a locked-down frame ${String(f.errors).slice(0, 300)}`); await f.context().close();
}
await b.close(); process.exit(bad ? 1 : 0);
