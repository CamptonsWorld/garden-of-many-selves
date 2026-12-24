// What a den is, as it is kept in this browser, and as a link someone can open to look at it.
// Kept under `garden-den-v1` (so it travels in the Garden file with everything else). Whatever comes in, from storage or
// from a link, is checked piece by piece: nothing in it is trusted.
import { BY_ID, DYES, PIECES } from './index.js';
import { FLOORS, HOME, HOMES } from './homes.js';
import { HOURS, LANDS, PLOT, SEASONS, WEATHERS } from './land.js';

export const KEY = 'garden-den-v1', PICTURE = 'garden-den-picture-v1', MOST = 240;
const ids = (list) => list.map((x) => (Array.isArray(x) ? x[0] : x.id));
const one = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
const dye = (v) => (DYES.includes(v) ? v : '');
/** The things made by the visitor (made.js) that can be moved about too. */
export const MADE = ['flowers', 'moments', 'dreams', 'days', 'plots', 'quests', 'stars', 'places', 'friends'];

function cleanItem(q) {
  if (!q || typeof q !== 'object') return null;
  const own = typeof q.i === 'string' && q.i[0] === '~' && MADE.includes(q.i.slice(1)), p = own ? null : Object.hasOwn(BY_ID, q.i) ? BY_ID[q.i] : null;
  if (!own && !p) return null;
  const x = num(q.x, -PLOT, PLOT, 0), z = num(q.z, -PLOT, PLOT, 0), k = Math.hypot(x, z), f = k > PLOT ? PLOT / k : 1;
  return { i: q.i, x: x * f, z: z * f, y: num(q.y, -0.6, 7, 0), r: num(q.r, -99, 99, 0) % (Math.PI * 2), s: num(q.s, 0.4, 2.6, 1), a: dye(q.a), b: dye(q.b) };
}
export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const h = d.home && typeof d.home === 'object' ? d.home : {}, made = new Set();
  return {
    v: 1, name: typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '',
    home: { id: one(h.id, ids(HOMES), 'root'), a: dye(h.a), b: dye(h.b), c: dye(h.c), f: dye(h.f), floor: one(h.floor, ids(FLOORS), HOME[one(h.id, ids(HOMES), 'root')].floor) },
    land: one(d.land, ids(LANDS), 'wood'), season: one(d.season, ids(SEASONS), 'summer'), hour: one(d.hour, ids(HOURS), 'now'), weather: one(d.weather, ids(WEATHERS), 'fireflies'),
    items: (Array.isArray(d.items) ? d.items : []).map(cleanItem).filter((q) => q && !(q.i[0] === '~' && (made.has(q.i) || !made.add(q.i)))).slice(0, MOST),
    away: Array.isArray(d.away) ? d.away.filter((x) => MADE.includes(x)) : [],   // (made things the visitor has put away)
    seen: d.seen && typeof d.seen === 'object' ? Object.fromEntries(MADE.map((k) => [k, num(d.seen[k], 0, 1e6, 0)])) : {},
    started: typeof d.started === 'string' ? d.started.slice(0, 10) : '',
  };
}
export function load() {
  try { const v = localStorage.getItem(KEY); return v ? clean(JSON.parse(v)) : null; } catch { return null; }
}
const short = (n) => Math.round(n * 1000) / 1000;
export function save(d) {
  const out = { ...d, items: d.items.map((q) => { const o = { i: q.i, x: short(q.x), z: short(q.z) }; if (q.y) o.y = short(q.y); if (q.r) o.r = short(q.r); if (q.s !== 1) o.s = short(q.s); if (q.a) o.a = q.a; if (q.b) o.b = q.b; return o; }) };
  try { localStorage.setItem(KEY, JSON.stringify(out)); return true; } catch { return false; }
}

// ---- the den somebody finds the first time: a few free things, set out as a room and a garden ----------------------------------
const put = (i, x, z, r = 0, o = {}) => ({ i, x, z, y: 0, r, s: 1, a: '', b: '', ...o });
export const starter = () => clean({
  home: { id: 'root' }, land: 'wood', season: 'summer', hour: 'now', weather: 'fireflies', items: [
    put('round-rug', 0, -3.1, 0, { y: 0.09, s: 1.25 }), put('armchair', -1.05, -3.7, 0.75, { y: 0.09 }), put('tea-table', 0.15, -3.75, 0, { y: 0.09, s: 0.85 }), put('tea-set', 0.15, -3.75, 0.4, { y: 0.62 }),
    put('cosy-bed', 1.35, -4.2, -0.35, { y: 0.09, s: 0.86 }), put('book-stack', -1.6, -4.55, 0.5, { y: 0.09 }), put('candles', -1.85, -3.0, 0, { y: 0.09 }), put('cat-basket', 0.9, -2.35, 0, { y: 0.09, s: 0.85 }),
    put('stepping-path', 0.35, 0.6, 0.1), put('stepping-path', 0.1, 3.2, -0.15), put('lantern-post', -1.7, 0.1, 0), put('lantern-post', 2.1, 1.9, Math.PI),
    put('garden-bench', -4.6, -0.2, 1.05), put('young-oak', -6.6, -2.6, 0.4), put('birch', 6.4, -3.2, 1), put('round-bush', 4.2, -4.4, 0), put('ferns', -3.4, -2.2, 0), put('ferns', 3.5, -2.6, 1),
    put('daisies', -3.0, 1.6, 0), put('daisies', -5.6, 1.8, 2), put('violets', 3.4, 0.2, 0), put('poppies', 4.7, -1.4, 1), put('lavender', -2.5, -0.9, 0), put('pot-herbs', 2.35, -1.5, 0),
    put('mushrooms', -7.2, 0.6, 0), put('boulder', 7.2, 0.6, 1, { s: 0.8 }), put('snail', 6.6, 1.2, -0.8), put('log-bench', 1.6, 5.4, 3.4), put('campfire', 1.6, 6.7, 0, { s: 0.7 }),
  ].filter((q) => Object.hasOwn(BY_ID, q.i)),
});

// ---- a link to look at a den: only what it looks like, nothing anyone wrote or kept -----------------------------------------------
const b64u = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const at = (list, v) => Math.max(0, ids(list).indexOf(v)), dyeAt = (c) => (c ? DYES.indexOf(c) + 1 : 0);
/** [version, home, four colours, floor, land, season, hour, weather, name length, name..., then 11 bytes a piece] */
export function pack(d) {
  const name = new TextEncoder().encode(d.name).slice(0, 80), items = d.items.filter((q) => q.i[0] !== '~'), out = new Uint8Array(12 + name.length + items.length * 11), h = d.home, T = Math.PI * 2;
  out.set([1, at(HOMES, h.id), dyeAt(h.a), dyeAt(h.b), dyeAt(h.c), dyeAt(h.f), at(FLOORS, h.floor), at(LANDS, d.land), at(SEASONS, d.season), at(HOURS, d.hour), at(WEATHERS, d.weather), name.length]);
  out.set(name, 12);
  items.forEach((q, k) => {
    const n = BY_ID[q.i].n, x = Math.round((q.x + 10) * 100), z = Math.round((q.z + 10) * 100);
    out.set([n >> 8, n & 255, x >> 8, x & 255, z >> 8, z & 255, Math.min(255, Math.round((q.y + 0.6) * 32)), Math.round((((q.r % T) + T) % T) / T * 255), Math.round(q.s * 80), dyeAt(q.a), dyeAt(q.b)], 12 + name.length + k * 11);
  });
  return b64u(out);
}
export function unpack(text) {
  try {
    if (!/^[A-Za-z0-9_-]{16,8000}$/.test(text)) return null;
    const v = unb64u(text);
    if (v[0] !== 1) return null;
    const len = Math.min(80, v[11]), rest = v.length - 12 - len, n = rest / 11;
    if (!Number.isInteger(n) || n < 0 || n > MOST) return null;
    const c = (k) => DYES[k - 1] ?? '', id = (list, k) => ids(list)[k], items = [];
    for (let k = 0; k < n; k++) {
      const o = 12 + len + k * 11, p = PIECES[(v[o] << 8) | v[o + 1]];
      if (p) items.push({ i: p.id, x: ((v[o + 2] << 8) | v[o + 3]) / 100 - 10, z: ((v[o + 4] << 8) | v[o + 5]) / 100 - 10, y: v[o + 6] / 32 - 0.6, r: (v[o + 7] / 255) * Math.PI * 2, s: v[o + 8] / 80, a: c(v[o + 9]), b: c(v[o + 10]) });
    }
    return clean({ name: new TextDecoder().decode(v.slice(12, 12 + len)), home: { id: id(HOMES, v[1]), a: c(v[2]), b: c(v[3]), c: c(v[4]), f: c(v[5]), floor: id(FLOORS, v[6]) }, land: id(LANDS, v[7]), season: id(SEASONS, v[8]), hour: id(HOURS, v[9]), weather: id(WEATHERS, v[10]), items });
  } catch { return null; }
}
