// Opens the built page in a real browser. Needs playwright-core and a Chromium; neither ships with the game.
//   TOOLS=/path/with/node_modules node qa/play.mjs   (default: a browser-tools folder beside the repo)
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path';
const need = createRequire(join(process.env.TOOLS || join(import.meta.dirname, '../../browser-tools'), 'x.js'));
export const shots = join(import.meta.dirname, 'shots'); mkdirSync(shots, { recursive: true });
export async function open() {
  const { chromium } = await import(need.resolve('playwright-core').replace(/index\.js$/, 'index.mjs')); let path, args = [];
  try { const c = (await import(need.resolve('@sparticuz/chromium'))).default; path = await c.executablePath(); args = ['--no-sandbox', '--disable-gpu']; } catch { /* use the installed one */ }
  const port = 8200 + Math.floor(Math.random() * 700), server = spawn('node', [join(import.meta.dirname, '../tools/serve.mjs'), String(port)], { stdio: 'pipe' });
  await new Promise((r) => server.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: path, args: [...args, '--autoplay-policy=user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'], headless: true });
  return { browser, url: `http://localhost:${port}/`, close: async () => { await browser.close(); server.kill(); } };
}
export async function page(browser, url, width, height, touch = false, more = {}) {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch, bypassCSP: !!process.env.REAL, ...more }), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(url); await p.waitForTimeout(300); 
  // Without a graphics chip every picture takes a tenth of a second, so the room is only drawn when a screenshot is taken.
  const draw = (n) => p.evaluate((k) => { if (globalThis.fracturedTime) fracturedTime.view.every = k; }, n), shoot = p.screenshot.bind(p); await draw(1e9);
  p.screenshot = async (o) => { await draw(1); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); const s = await shoot(o); await draw(1e9); return s; };
  p.errors = errors; return p;
}
