// Settings and stars, kept in this browser only. Works without storage too.
const KEY = 'fractured-time', VERSION = 2; // version 1 was the flat game: its settings are kept, its stars were for other rooms
const fresh = () => ({ v: VERSION, music: 5, sfx: 7, calm: null, table: true, stars: {} });
const level = (v, d) => (Number.isInteger(v) && v >= 0 && v <= 10 ? v : d);
export function load() {
  const f = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!s || (s.v !== VERSION && s.v !== 1)) return f;
    f.music = level(s.music, f.music); f.sfx = level(s.sfx, f.sfx); f.calm = typeof s.calm === 'boolean' ? s.calm : null;
    f.table = s.table !== false;
    if (s.v === VERSION && s.stars && typeof s.stars === 'object') for (const [k, v] of Object.entries(s.stars)) if (v === 1 || v === 2) f.stars[k] = v;
  } catch { /* private window or a broken save: start fresh */ }
  return f;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* nothing to do, the game plays on */ } }
