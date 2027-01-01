// A phone as the remote for a big screen: a stick and fast forward while you play, and the big screen's own buttons in its menus.
// The game itself isn't here. The phone only says where its thumb is, and shows what the big screen tells it.
export class RemotePad {
  constructor(kit) { this.kit = kit; this.menu = ''; this.built = false; this.now = null; }
  open() {
    const { $, thumbs, net } = this.kit; this.menu = ''; this.now = null;
    if (!this.built) { this.built = true; const { stick, fast } = thumbs(); $('padHands').append(stick, fast); for (const [id, what] of [['padRedo', 'redo'], ['padSwap', 'swap'], ['padPause', 'pause']]) $(id).onclick = () => net.say({ t: 'do', what }); }
    this.shows({ you: net.me, text: 'Connected. Look at the big screen.', menu: [], playing: false });
  }
  lost() { this.kit.$('padNews').textContent = 'The connection dropped. Trying to get it back…'; }
  shows(d) {
    const { $, el, signSvg, NAME, net } = this.kit, text = (v, most = 200) => String(v ?? '').slice(0, most); this.now = d;
    const alone = d.mode === 'solo', me = alone ? (d.seat === 1 ? 1 : 0) : d.you === 1 ? 1 : 0, watching = d.playing && alone && !d.first, play = !!d.playing && !watching;
    $('pad').classList.toggle('moon', me === 1); $('padWho').replaceChildren(signSvg(me), watching ? 'Watching' : NAME[me]); $('padRoom').textContent = d.room ? `${text(d.room, 40)}, loop ${text(d.loop, 6)}` : '';
    $('padNews').textContent = watching ? 'The other phone is playing alone.' : text(d.text);
    $('padHands').hidden = !play; $('padRow').hidden = !play; $('padMenu').hidden = play;
    const mine = Array.isArray(d.ghosts) ? (alone ? (d.ghosts[0] || 0) + (d.ghosts[1] || 0) : d.ghosts[me] || 0) : 0;
    $('padRedo').style.visibility = $('padSwap').style.visibility = d.freeze ? '' : 'hidden'; $('padRedo').disabled = !mine; $('padRedo').textContent = alone ? 'Undo last' : 'Redo mine'; $('padSwap').hidden = !alone; $('padHands').style.setProperty('--ready', d.freeze ? 0.35 : 1);
    if (alone) $('padSwap').replaceChildren(signSvg(1 - me), `Be ${NAME[1 - me]}`);
    const menu = watching ? [{ label: 'Play together', main: true, what: 'together' }] : Array.isArray(d.menu) ? d.menu.slice(0, 60) : [], key = JSON.stringify(menu);
    if (key === this.menu) return; this.menu = key;
    $('padMenu').replaceChildren(...menu.map((b, n) => { if (b?.head) return el('h3', '', text(b.head, 60)); const e = el('button', b?.main ? 'main' : '', text(b?.label, 80)); e.type = 'button'; e.onclick = () => net.say(b.what ? { t: 'do', what: b.what } : { t: 'tap', n, label: b.label }); return e; }));
    $('padMenu').scrollTop = 0;
  }
  frame(push) { const on = this.now?.playing; this.kit.net.stick(on ? push : { x: 0, z: 0, fast: false }); }
}
