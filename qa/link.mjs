// Several screens at once, as tabs of one browser: a TV with phones as remotes, and two friends online. Saves pictures.
//   TOOLS=/path/with/node_modules node qa/link.mjs tv|alone|online|lost [room id] [lag in ms]
// REAL=1 makes a real connection between the pages, through a meeting point of our own. LIVE=<address of the game on the web> tries the real thing.
import { open, page, shots } from './lib.mjs';
import { meetingPoint } from './meet.mjs';
import { LEVELS } from '../src/rules/levels.js';
const [what = 'tv', id = 'trade', lag = '0'] = process.argv.slice(2), level = LEVELS.find((l) => l.id === id), real = process.env.REAL || process.env.LIVE, b = await open(), port = 9200 + Math.floor(Math.random() * 700), base = process.env.LIVE || `${b.url}index.html?${real ? `meet=${encodeURIComponent(`ws://127.0.0.1:${port}`)}` : `net=local&lag=${lag}`}`; if (process.env.REAL) meetingPoint(port);
let bad = 0; const check = (ok, text) => { console.log(`${ok ? 'ok ' : 'BAD'} ${text}`); if (!ok) bad++; }, glue = base.includes('?') ? '&' : '?';
const first = await page(b.browser, base, 393, 852, true), ctx = first.context(), all = [first];
async function another(url, w, h) { const p = await ctx.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_|Close called/.test(m.text())) p.errors.push(m.text()); }); await p.setViewportSize({ width: w, height: h }); await p.goto(url); const shoot = p.screenshot.bind(p), draw = (n) => p.evaluate((k) => { if (globalThis.fracturedTime) fracturedTime.view.every = k; }, n); await draw(1e9); p.screenshot = async (o) => { await draw(1); await p.waitForTimeout(250); const s = await shoot(o); await draw(1e9); return s; }; all.push(p); return p; }
const on = (p, f, a) => p.evaluate(f, a), until = (p, f, a, ms = 30000) => p.waitForFunction(f, a, { timeout: ms }), pic = (p, n) => p.screenshot({ path: `${shots}/link-${n}.png` });
const code = (p) => on(p, () => fracturedTime.net.code), screen = (p) => on(p, () => fracturedTime.screen);
async function thumb(p) {
  const c = await ctx.newCDPSession(p), box = await p.locator('.stick:visible').boundingBox(), x0 = box.x + box.width / 2, y0 = box.y + box.height / 2; let now = '0,0', held = false; const send = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  return async (x, z) => { if (now === `${x},${z}`) return; now = `${x},${z}`; if (!x && !z) { held = false; return send('touchEnd', []); } if (!held) { held = true; await send('touchStart', [{ x: x0, y: y0, id: 1 }]); } const r = Math.hypot(x, z); await send('touchMove', [{ x: x0 + x / r * (4 + r * 0.34), y: y0 + z / r * (4 + r * 0.34), id: 1 }]); };
}
// Everybody follows the written plan with their own thumb. games[i]: the page where person i's game runs.
async function play(plan, games, thumbs, seats, ticks = null) {
  for (let k = 0; k < plan.length; k++) {
    for (const g of new Set(games)) await until(g, (n) => fracturedTime.game?.phase === 'freeze' && fracturedTime.game.number === n, k + 1); await games[0].waitForTimeout(150); if (ticks) await ticks(k);
    for (const [i, g] of games.entries()) await on(g, ([words, s]) => { const { game, follower } = fracturedTime; (globalThis.minds ||= {})[s] = follower(game.room, s, words); }, [plan[k][i], seats(k)[i]]);
    await thumbs[0](0, -50); await games[0].waitForTimeout(120);
    await Promise.all(games.map(async (g, i) => { for (;;) { const w = await on(g, (s) => { const { game, ahead } = fracturedTime; if (game.phase === 'freeze' && game.loop.t === 0) return { wait: true, n: game.number }; if (game.phase !== 'run') return null; const b = game.loop.live.find((q) => q.seat === s), a = ahead?.now, v = a || { x: b.x + b.vx * 3, z: b.z + b.vz * 3 }, d = globalThis.minds[s](b.ground ? { ...b, x: v.x, z: v.z } : b, game.loop.t); return { x: d.x, z: d.z }; }, seats(k)[i]); if (!w) break; if (w.wait) { if (w.n > k + 1) break; await g.waitForTimeout(20); continue; } await thumbs[i](w.x, w.z); } await thumbs[i](0, 0); }));
  }
}
const errors = () => all.flatMap((p) => p.errors);
if (what === 'tv' || what === 'alone') {
  const tv = await another(`${base}${glue}tv`, 1280, 720); await until(tv, () => fracturedTime.net.opened); await pic(tv, 'tv-wait'); const solo = what === 'alone', phones = [first]; if (!solo) phones.push(await another(base, 393, 852));
  for (const [i, p] of phones.entries()) { if (i) await p.goto(`${base}${glue}join=${await code(tv)}`); else { await p.locator('#linkBtn').tap(); await p.fill('#joinCode', (await code(tv)).toLowerCase()); await p.locator('#joinBtn').tap(); } await until(p, () => fracturedTime.screen === 'pad', null, 60000); }
  await until(tv, (n) => fracturedTime.net.here.length === n, phones.length); await tv.waitForTimeout(300); await pic(tv, 'tv-ready'); await pic(phones[0], 'pad-menu');
  const press = async (p, text) => { await p.locator('#padMenu button', { hasText: text }).first().tap(); await p.waitForTimeout(350); };
  await press(phones[0], 'Pick a room'); check(await screen(tv) === 'rooms', 'a phone opens the list of rooms on the TV'); await pic(phones[0], 'pad-rooms'); await press(phones[0], level.name); check(await screen(tv) === 'play' && await on(tv, () => fracturedTime.game.level.id) === id, `a phone starts ${level.name} on the TV`); await pic(tv, 'tv-play'); await pic(phones[0], 'pad-play');
  const thumbs = await Promise.all(phones.map(thumb));
  const t0 = Date.now(), seen = []; await thumbs[0](0, -100); for (let i = 0; i < 40; i++) { if (await on(tv, () => fracturedTime.net.people[0].stick.z === -100)) { seen.push(Date.now() - t0); break; } } await tv.waitForTimeout(250); await thumbs[0](0, 0); await tv.waitForTimeout(250); console.log(`   a push reaches the TV's game in ${seen[0]} ms or less`);
  await until(tv, () => fracturedTime.game.phase === 'run' || fracturedTime.game.phase === 'freeze'); await phones[0].locator('#padPause').tap(); await until(tv, () => fracturedTime.screen === 'paused'); await phones[0].waitForTimeout(300); await pic(phones[0], 'pad-paused'); await press(phones[0], 'Restart room'); check(await screen(tv) === 'play', 'pause and restart from the phone');
  if (solo) await play(level.soloPlan.map(([, w]) => [w]), [tv], thumbs, (k) => [level.soloPlan[k][0]], async (k) => { if (await on(tv, () => fracturedTime.game.seat) !== level.soloPlan[k][0]) { await phones[0].locator('#padSwap').tap(); await tv.waitForTimeout(250); } });
  else await play(level.plan, [tv, tv], thumbs, () => [0, 1]);
  await until(tv, () => fracturedTime.screen === 'end'); const r = await on(tv, () => fracturedTime.game.result); check(r.used === r.par, `${level.name} finished with ${phones.length === 1 ? 'one phone' : 'two phones'} as remotes in ${r.used} loops`); await phones[0].waitForTimeout(300); await pic(tv, 'tv-end'); await pic(phones[0], 'pad-end');
  if (!solo) {
    await press(phones[1], 'Next room'); await until(tv, () => fracturedTime.screen === 'play'); const where = await code(tv); await phones[1].goto('about:blank'); await until(tv, () => fracturedTime.screen === 'paused', null, 20000); check(await on(tv, () => document.getElementById('resume').disabled), 'a phone leaves: the TV pauses and waits'); await pic(tv, 'tv-gone');
    await phones[1].goto(`${base}${glue}join=${where}`); await until(phones[1], () => fracturedTime.screen === 'pad', null, 40000); await tv.waitForTimeout(400); check(await on(tv, () => fracturedTime.net.here.length === 2 && !document.getElementById('resume').disabled), 'it comes back as the same player'); await press(phones[1], 'Resume'); check(await screen(tv) === 'play', 'and the game goes on');
  } else { await first.locator('#padLeave').tap(); await tv.waitForTimeout(500); check(await on(tv, () => fracturedTime.net.people.length === 0), 'a phone that leaves is taken off the list'); }
} else {
  await first.locator('#linkBtn').tap(); await first.locator('#asHost').tap(); await until(first, () => fracturedTime.net.opened); await pic(first, 'host-wait'); const guest = await another(`${base}${glue}join=${await code(first)}`, 393, 852);
  await until(guest, () => fracturedTime.net.role === 'guest', null, 60000); await until(first, () => fracturedTime.net.here.length === 1); await first.waitForTimeout(700); await pic(first, 'host-ready'); await pic(guest, 'guest-ready');
  await guest.locator('#lobbyRooms').tap(); await guest.locator('#roomList button').nth(LEVELS.indexOf(level)).tap(); await until(first, () => fracturedTime.screen === 'play'); await until(guest, () => fracturedTime.screen === 'play'); check(await on(first, () => fracturedTime.game.level.id) === id, `the guest picks ${level.name} and both have it`);
  const lead = await on(first, () => fracturedTime.net.pair.lead); console.log(`   lead ${lead} steps`); await pic(guest, 'guest-play'); const thumbs = [await thumb(first), await thumb(guest)], games = [first, guest];
  if (what === 'lost') {
    await thumbs[1](0, -60); await first.waitForTimeout(700); await thumbs[1](0, 0); for (const g of games) await until(g, () => fracturedTime.game.number === 2 && fracturedTime.game.phase === 'freeze'); const before = await on(first, () => fracturedTime.game.sum()), where = await code(first);
    await guest.locator('#pauseBtn').tap(); await until(first, () => fracturedTime.screen === 'paused'); check(true, 'one pauses, both stop'); await first.locator('#resume').tap(); await until(guest, () => fracturedTime.screen === 'play');
    await guest.goto('about:blank'); await until(first, () => fracturedTime.screen === 'paused', null, 20000); await pic(first, 'host-lost'); await guest.goto(`${base}${glue}join=${where}`); await until(guest, () => fracturedTime.screen === 'play', null, 40000);
    check(await on(guest, () => fracturedTime.game.sum()) === before && await on(guest, () => fracturedTime.game.number) === 2, 'the friend drops out, comes back, and the ghosts are still there');
    await on(guest, () => { fracturedTime.game.tapes[0].x[100] += 7; fracturedTime.net.froze(2, fracturedTime.game.sum()); }); await on(first, () => fracturedTime.net.froze(2, fracturedTime.game.sum())); await first.waitForTimeout(1500); const s = await Promise.all(games.map((g) => on(g, () => fracturedTime.game.sum()))); check(s[0] === s[1] && s[0] === before, 'two games that differ are put right by themselves');
    await guest.locator('#pauseBtn').tap(); await guest.locator('#quit').tap(); await until(first, () => fracturedTime.screen === 'lobby'); check(true, 'leaving the room brings both back to the lobby'); await guest.locator('#lobbyLeave').tap(); await until(first, () => !fracturedTime.net.here.length); check(/left/.test(await first.textContent('#lobbyText')), 'the host is told that the friend left');
  } else {
    await play(level.plan, games, thumbs, () => [0, 1]); for (const g of games) await until(g, () => fracturedTime.screen === 'end'); const r = await Promise.all(games.map((g) => on(g, () => ({ ...fracturedTime.game.result, sum: fracturedTime.game.sum(), late: fracturedTime.net.pair.late, lead: fracturedTime.net.pair.lead, differ: fracturedTime.net.differ }))));
    check(r[0].used === r[0].par && r[1].used === r[0].used && r[0].sum === r[1].sum && !r[0].differ && !r[1].differ, `${level.name} finished online in ${r[0].used} loops, the same on both screens (waited ${r.map((q) => q.late).join(' and ')} steps, lead ${r.map((q) => q.lead).join(' and ')})`);
    await pic(guest, 'guest-end'); await guest.locator('#next').tap(); await until(first, () => fracturedTime.screen === 'play'); check(await on(first, () => fracturedTime.game.level.id) === LEVELS[LEVELS.indexOf(level) + 1].id, 'the next room opens on both');
  }
}
check(!errors().length, `no errors ${errors().slice(0, 3).join(' | ').slice(0, 400)}`);
if (real) console.log('   over a real connection'); await b.close(); process.exit(bad ? 1 : 0);
