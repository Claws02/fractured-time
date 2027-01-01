// Getting messages between devices, and nothing else. Devices find each other through public meeting points (Trystero, in vendor/),
// then talk straight to each other. CLAW's own relay carries the talk when two networks won't let them, if it knows this game.
// On a local test page ?net=local joins tabs of one browser instead, with no network at all.
const APP = 'fractured-time', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0 O 1 I L: they get read out wrong
const MEET = ['relay.damus.io', 'nos.lol', 'purplerelay.com', 'nostr.data.haus', 'relay.binaryrobot.com', 'nostr-01.yakihonne.com', 'nostr.sathoarder.com'].map((h) => `wss://${h}`);
const RELAY = 'https://claw-turn.calebtlawson.workers.dev/ice?game=fractured-time';
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] };
export const WEB = 'https://claws02.github.io/fractured-time/';
const testPage = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), ask = new URLSearchParams(location.search), fake = testPage && ask.get('net') === 'local';
// The one-file copy runs where the host allows no connections, so it sends people to the web page instead.
export const canLink = !globalThis.FRACTURED_ONE_FILE && (location.protocol === 'https:' || testPage);
export const makeCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
export const goodCode = (c) => c.length === 4 && [...c].every((l) => LETTERS.includes(l));
export const joinAddress = (c) => `${location.origin}${location.pathname}?${fake ? 'net=local&' : testPage && ask.get('meet') ? `meet=${encodeURIComponent(ask.get('meet'))}&` : ''}join=${c}`;

// A room between tabs of one browser.
function tabs(name) {
  const me = `tab-${makeCode()}${makeCode()}`, ch = new BroadcastChannel(`${APP}:${name}`), peers = new Set(), room = { onPeerJoin: null, onPeerLeave: null }, lag = +ask.get('lag') || 0; let hear = null, shut = false;
  const post = (m) => { if (!shut) ch.postMessage({ from: me, ...m }); }, meet = (id) => { if (!peers.has(id)) { peers.add(id); room.onPeerJoin?.(id); } };
  const got = ({ data: m }) => { if (shut || (m.to && m.to !== me)) return; if (m.k === 'hello') { meet(m.from); post({ k: 'here', to: m.from }); } else if (m.k === 'here') meet(m.from); else if (m.k === 'bye') { if (peers.delete(m.from)) room.onPeerLeave?.(m.from); } else if (m.k === 'data') hear?.(m.d, m.from); };
  ch.onmessage = lag ? (e) => setTimeout(got, lag, e) : got; addEventListener('pagehide', () => post({ k: 'bye' })); setTimeout(() => post({ k: 'hello' }));
  return Object.assign(room, { getPeers: () => Object.fromEntries([...peers].map((id) => [id, 1])), listen: (f) => { hear = f; }, talk: (d, to) => post({ k: 'data', d, to }), leave: async () => { post({ k: 'bye' }); shut = true; ch.close(); } });
}
async function relayServers() {
  if (testPage) return [];
  try { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000), r = await fetch(RELAY, { signal: stop.signal, cache: 'no-store' }), b = await r.json(); clearTimeout(t); return b.relay === 'on' && Array.isArray(b.iceServers) ? b.iceServers.filter((s) => s?.urls) : []; } catch { return []; }
}

export class Link {
  constructor() { this.room = null; this.onJoin = this.onLeave = this.onMessage = () => {}; this.turn = 0; this.relay = false; }
  get open() { return !!this.room; }
  async join(code) {
    await this.close(); const turn = ++this.turn, wire = (room) => { const on = () => this.room === room; room.onPeerJoin = (id) => on() && this.onJoin(id); room.onPeerLeave = (id) => on() && this.onLeave(id); this.room = room; };
    if (fake) { const r = tabs(code); r.listen((d, id) => this.onMessage(d, id)); this.talk = r.talk; wire(r); return; }
    const extra = await relayServers(); this.relay = extra.length > 0; if (turn !== this.turn) return;
    for (const way of ['nostr', 'torrent']) {
      const mod = way === 'nostr' ? await import('../../vendor/trystero-nostr.min.js') : await import('../../vendor/trystero-torrent.min.js'); if (turn !== this.turn) return;
      const meet = testPage && ask.get('meet') ? [ask.get('meet')] : MEET;
      const room = mod.joinRoom({ appId: APP, password: `${APP}-${code}`, rtcConfig: { iceServers: testPage && ask.get('meet') ? [] : [STUN, ...extra] }, ...(way === 'nostr' ? { relayConfig: { urls: meet } } : {}) }, `${APP}-${code}`, { onJoinError: () => {} });
      const a = room.makeAction('ft'); a.onMessage = (d, from) => this.onMessage(d, from.peerId); this.talk = (d, to) => a.send(d, to ? { target: to } : undefined); wire(room);
      if (way === 'torrent' || (await this.met(mod, turn))) return;
      if (turn !== this.turn) return; this.room = null; try { await room.leave(); } catch { /* it never opened */ } if (turn !== this.turn) return;
    }
  }
  // True once one meeting point has answered.
  async met(mod, turn) { for (let i = 0; i < 35 && turn === this.turn; i++) { if (Object.values(mod.getRelaySockets?.() || {}).some((s) => s?.readyState === 1)) return true; await new Promise((r) => setTimeout(r, 200)); } return false; }
  peers() { try { return Object.keys(this.room?.getPeers?.() || {}); } catch { return []; } }
  send(d, to) { if (this.room) try { this.talk(d, to)?.catch?.(() => {}); } catch { /* they just left */ } }
  async close() { this.turn++; const r = this.room; this.room = null; if (r) try { await new Promise((ok) => setTimeout(ok, 150)); await r.leave(); } catch { /* already gone */ } }
}
