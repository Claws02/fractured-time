// Plays the built page like people do: real key presses and real touches, both rooms, two players and alone. Saves pictures of every screen.
//   TOOLS=/path/with/node_modules node qa/play.mjs [keys|solo|touch|screens]
import { open, page, shots } from './lib.mjs';
const want = process.argv.slice(2), run = (n) => !want.length || want.includes(n);
const b = await open(), url = `${b.url}dist/index.html`; let bad = 0;
const check = (ok, text) => { console.log(`${ok ? 'ok ' : 'BAD'} ${text}`); if (!ok) bad++; };
const state = (p) => p.evaluate(() => { const { game: g, screen } = globalThis.fracturedTime; return g ? { screen, phase: g.phase, t: g.loop.t, n: g.number, seat: g.seat, seats: g.seats, live: g.loop.live.map((q) => ({ x: q.x / 960, vx: q.vx, ground: q.ground })), result: g.result, room: g.level.id, real: g.loop.real, open: g.loop.open } : { screen }; });
// plan words as in levels.js
function brain(text) { const todo = text.split(' ').map((w) => [w[0], +w.slice(1)]); return (q, t) => { while (todo.length) { const [k, v] = todo[0]; if (k === 'w') { if (t >= v * 60) { todo.shift(); continue; } return 0; } const d = v + 0.5 - q.x; if (Math.abs(d) < 0.32) { todo.shift(); continue; } return Math.sign(d); } return 0; }; }
async function playPlan(p, plan, solo, hand, pictures = '') {
  for (let k = 0; k < plan.length; k++) {
    await p.waitForFunction(() => globalThis.fracturedTime.game.phase === 'freeze');
    await p.waitForTimeout(60); let s = await state(p);
    if (solo && s.seat !== plan[k][0]) { await hand.swap(); s = await state(p); check(s.seat === plan[k][0], 'changed who you are'); }
    const brains = solo ? [brain(plan[k][1])] : plan[k].map(brain); let shot = 0; await hand.nudge();
    for (;;) {
      s = await state(p); if (s.phase === 'freeze' && s.t === 0 && s.n === k + 1) { await p.waitForTimeout(10); continue; }
      if (s.phase !== 'run') break;
      for (let i = 0; i < s.live.length; i++) await hand.walk(i, brains[i](s.live[i], s.t));
      if (pictures && shot < 2 && s.t > (shot ? 150 : 50)) { shot++; await p.screenshot({ path: `${shots}/${pictures}-${s.room}-loop${k + 1}-${shot}.png` }); }
    }
    for (let i = 0; i < s.live.length; i++) await hand.walk(i, 0);
    if (pictures && s.phase === 'rewind') await p.screenshot({ path: `${shots}/${pictures}-${s.room}-rewind${k + 1}.png` });
  }
  const s = await state(p); return s;
}
function keyboard(p, solo) {
  const keys = solo ? [['ArrowLeft', 'ArrowRight']] : [['KeyA', 'KeyD'], ['ArrowLeft', 'ArrowRight']], now = [0, 0];
  return { async walk(i, d) { if (now[i] === d) return; if (now[i]) await p.keyboard.up(keys[i][now[i] < 0 ? 0 : 1]); if (d) await p.keyboard.down(keys[i][d < 0 ? 0 : 1]); now[i] = d; }, async nudge() { await p.keyboard.press(solo ? 'Space' : 'KeyW'); }, async swap() { await p.keyboard.press('KeyQ'); } };
}
async function touches(p) {
  const c = await p.context().newCDPSession(p), box = await p.locator('.stick').boundingBox(), y = box.y + box.height / 2, mid = box.x + box.width / 2; let now = 0;
  const send = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  return { async walk(_, d) { if (now === d) return; if (!now) await send('touchStart', [{ x: mid, y, id: 1 }]); if (d) await send('touchMove', [{ x: mid + d * 40, y, id: 1 }]); else await send('touchEnd', []); now = d; }, async nudge() { await p.locator('.jump').tap(); }, async swap() { await p.locator('.swap').tap(); } };
}
const LEVELS = (await import('../src/rules/levels.js')).LEVELS;
const won = (s, l, solo) => s.phase === 'won' && s.result.used === (solo ? l.soloPar : l.par);

if (run('keys')) {
  const p = await page(b.browser, url, 1280, 720); await p.click('#play2');
  for (const l of LEVELS) { const s = await playPlan(p, l.plan, false, keyboard(p, false), 'keys'); check(won(s, l), `two people on one keyboard finish ${l.name} in ${s.result?.used} loops`); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/keys-${l.id}-won.png` }); await p.waitForSelector('#end:not([hidden])'); await p.screenshot({ path: `${shots}/keys-${l.id}-end.png` }); await p.click('#next'); }
  check((await state(p)).screen === 'home', 'the last room leads home'); check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
if (run('solo')) {
  const p = await page(b.browser, url, 1280, 720); await p.click('#play1');
  for (const l of LEVELS) { const s = await playPlan(p, l.soloPlan, true, keyboard(p, true)); check(won(s, l, true), `one person on a keyboard finishes ${l.name} in ${s.result?.used} loops`); await p.waitForSelector('#end:not([hidden])'); await p.click('#next'); }
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
if (run('touch')) for (const [name, w, h] of [['side', 852, 393], ['up', 393, 852]]) {
  if (want.length && !want.includes(name) && (want.includes('side') || want.includes('up'))) continue;
  const p = await page(b.browser, url, w, h, true); await p.tap('#play1');
  for (const l of LEVELS) { const s = await playPlan(p, l.soloPlan, true, await touches(p), `touch-${name}`); check(won(s, l, true), `one person with thumbs, phone ${name}, finishes ${l.name} in ${s.result?.used} loops`); await p.waitForSelector('#end:not([hidden])'); await p.screenshot({ path: `${shots}/touch-${name}-${l.id}-end.png` }); await p.tap('#next'); }
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
// Two pretend controllers, seen by the page exactly as the browser reports real ones.
if (run('pads')) {
  const p = await page(b.browser, b.url, 1280, 720); // the page as separate files, with its content rules on
  await p.evaluate(() => { globalThis.fake = [0, 1].map(() => ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) })); navigator.getGamepads = () => globalThis.fake; });
  const press = async (i, n) => { await p.evaluate(([a, c]) => { fake[a].buttons[c].pressed = true; }, [i, n]); await p.waitForTimeout(80); await p.evaluate(([a, c]) => { fake[a].buttons[c].pressed = false; }, [i, n]); await p.waitForTimeout(80); };
  await press(0, 0); check((await state(p)).screen === 'play', 'A on a controller starts the game'); await p.screenshot({ path: `${shots}/screen-pads.png` });
  await p.evaluate(() => { fake[0].axes[0] = -1; fake[1].axes[0] = 1; }); await p.waitForTimeout(250); const s = await state(p); check(s.live[0].vx < 0 && s.live[1].vx > 0, 'two controllers move two players'); await p.evaluate(() => { fake[0].axes[0] = fake[1].axes[0] = 0; });
  await press(1, 9); check((await state(p)).screen === 'paused', 'Start pauses'); await press(0, 13); await press(0, 0); check((await state(p)).n === 1 && (await state(p)).phase === 'freeze', 'down and A restart the room');
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
}
if (run('screens')) {
  const p = await page(b.browser, url, 1280, 720), pic = (n) => p.screenshot({ path: `${shots}/screen-${n}.png` }), phase = (f) => p.waitForFunction((q) => fracturedTime.game.phase === q, f);
  // everybody holds fast forward: the loop runs fast, and the ghost that was just made is not dropped by the same press
  const quick = async () => { await p.keyboard.down('KeyS'); await p.keyboard.down('ArrowDown'); const a = Date.now(); await p.waitForFunction(() => fracturedTime.game.phase !== 'freeze'); await phase('freeze'); const ms = Date.now() - a; await p.waitForTimeout(1000); await p.keyboard.up('KeyS'); await p.keyboard.up('ArrowDown'); return ms; };
  await p.click('#play2'); await p.keyboard.press('KeyA');
  const ms = await quick(); check(ms < 5500, `holding fast forward together skips ahead (${ms} ms)`); check((await p.evaluate(() => fracturedTime.game.tapes.length)) === 2, 'and both ghosts are kept');
  await pic('freeze2');
  for (let k = 0; k < 3; k++) { await p.keyboard.press('KeyA'); await quick(); }
  await pic('full'); check((await p.textContent('#news')).includes('both have 3 ghosts'), 'says when three ghosts is the most');
  await p.keyboard.down('KeyS'); await p.waitForTimeout(400); await pic('redo'); await p.waitForTimeout(600); await p.keyboard.up('KeyS'); check((await p.evaluate(() => fracturedTime.game.ghostsOf(0).length)) === 2, 'holding fast forward drops one ghost');
  await p.click('.s1 .redo'); check((await p.evaluate(() => fracturedTime.game.ghostsOf(1).length)) === 2, 'the button drops one too'); await pic('hint');
  // pause keeps the very same moment
  await p.keyboard.press('KeyD'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); const t1 = (await state(p)).t; await pic('paused'); await p.waitForTimeout(500); check((await state(p)).t === t1, 'pause stops the clock');
  await p.click('#pauseSet'); await pic('settings'); await p.keyboard.press('Escape'); check((await state(p)).screen === 'paused', 'settings go back to pause'); await p.click('#resume'); await p.waitForTimeout(200); const t2 = (await state(p)).t; check(t2 > t1 && t2 < t1 + 40, 'resume carries on from there');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); check((await state(p)).screen === 'paused', 'leaving the page pauses'); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await p.click('#restart'); check((await state(p)).n === 1, 'restart gives the first loop again'); await p.keyboard.press('Escape'); await p.click('#quit'); await p.click('#roomsBtn'); await pic('rooms');
  // a ghost that breaks: Hold the Door, Moon's ghost without Sun's
  await p.click('#roomList button:nth-child(3)'); await playPlan(p, LEVELS[1].plan.slice(0, 1), false, keyboard(p, false)); await phase('freeze'); await p.click('.s0 .redo'); await p.keyboard.press('KeyW'); await p.waitForFunction(() => fracturedTime.game.loop.ghosts.some((g) => !g.alive)); await p.waitForTimeout(150); await pic('broken'); check((await p.textContent('#news')).includes('the gate was shut'), 'says why a ghost broke');
  check(!p.errors.length, `no errors ${p.errors}`); await p.context().close();
  // two people on one touch screen at the same time
  const q = await page(b.browser, url, 1180, 820, true); await q.tap('#play2'); const c = await q.context().newCDPSession(q), at = async (sel) => { const r = await q.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, A = await at('.s0 .stick'), B = await at('.s1 .stick');
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...A, id: 1 }, { ...B, id: 2 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: A.x - 40, y: A.y, id: 1 }, { x: B.x + 40, y: B.y, id: 2 }] }); await q.waitForTimeout(250);
  const s = await state(q); check(s.live[0].vx < 0 && s.live[1].vx > 0, 'two thumbs on one screen move two players'); await q.screenshot({ path: `${shots}/screen-ipad-two.png` }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await q.context().close();
}
if (run('frame')) {
  // inside a locked-down frame with no storage, as on a page host
  const f = await page(b.browser, `${b.url}css/game.css`, 900, 500); await f.setContent(`<iframe sandbox="allow-scripts" src="${url}" style="width:880px;height:480px;border:0"></iframe>`); await f.waitForTimeout(600); const fr = f.frames()[1]; await fr.click('#play2'); check((await fr.evaluate(() => fracturedTime.screen)) === 'play' && !f.errors.length, `runs in a locked-down frame ${String(f.errors).slice(0, 300)}`); await f.context().close();
}
await b.close(); process.exit(bad ? 1 : 0);
