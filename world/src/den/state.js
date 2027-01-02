// What a den is, as it is kept in this browser, and as a link someone can open to look at it.
// Kept under `garden-den-v1` (so it travels in the Garden file with everything else). Whatever comes in, from storage or
// from a link, is checked piece by piece: nothing in it is trusted.
// A ship (site.js) is kept the same way under names of its own, and its link begins with a 3.
import { FINISHES, PATTERNS } from './build.js';
import { BY_ID, DYES, PIECES } from './index.js';
import { cleanHull, DECKS, DRIVES, FIRST, FLOORS, HOME, HOMES, HOURS, LANDS, PLOTS, PROWS, ROOMS, SEASONS, SIZES, WEATHERS, WINGS } from './place.js';
import { SHIP } from './site.js';
import { SOUNDS } from './sounds.js';

export const KEY = SHIP ? 'garden-ship-v1' : 'garden-den-v1', PICTURE = SHIP ? 'garden-ship-picture-v1' : 'garden-den-picture-v1', MOST = 500, FAR = Math.max(...PLOTS.map((p) => p[3])), TALL = 14;
const ids = (list) => list.map((x) => (Array.isArray(x) ? x[0] : x.id));
const one = (v, list, d) => (list.includes(v) ? v : d);
const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
const dye = (v) => (DYES.includes(v) ? v : '');
/** The things made by the visitor (made.js) that can be moved about too. */
export const MADE = ['flowers', 'moments', 'dreams', 'days', 'plots', 'quests', 'stars', 'places', 'friends'];

const words = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');
/**
 * One thing: where it stands (x, z, y), which way it faces (r), how it leans (u forward, v to the side), its size (s), its
 * colours (a, b, and c for a pattern), its material (m), its pattern (p), its light (g: a colour, or 'off'), whether it is
 * held still (k), and on some the visitor's own words (w) or picture (o).
 */
export function cleanItem(q) {
  if (!q || typeof q !== 'object') return null;
  const own = typeof q.i === 'string' && q.i[0] === '~' && MADE.includes(q.i.slice(1)), p = own ? null : Object.hasOwn(BY_ID, q.i) ? BY_ID[q.i] : null;
  if (!own && !p) return null;
  const x = num(q.x, -FAR, FAR, 0), z = num(q.z, -FAR, FAR, 0), k = Math.hypot(x, z), f = k > FAR ? FAR / k : 1;
  const out = { i: q.i, x: x * f, z: z * f, y: num(q.y, -0.6, TALL, 0), r: num(q.r, -99, 99, 0) % (Math.PI * 2), s: num(q.s, SMALL, BIG, 1), a: dye(q.a), b: dye(q.b) };
  const more = { c: dye(q.c), m: one(q.m, ids(FINISHES), ''), p: one(q.p, ids(PATTERNS), ''), g: q.g === 'off' ? 'off' : dye(q.g), u: num(q.u, -3.2, 3.2, 0), v: num(q.v, -3.2, 3.2, 0), k: q.k ? 1 : 0, w: p?.says ? words(q.w) : '', o: p?.frames && /^[a-z0-9]{1,16}$/.test(q.o ?? '') ? q.o : '' };
  for (const [n, v] of Object.entries(more)) if (v) out[n] = v;
  return out;
}
export const SMALL = 0.3, BIG = 4;
export function clean(d) {
  d = d && typeof d === 'object' ? d : {};
  const h = d.home && typeof d.home === 'object' ? d.home : {}, made = new Set(), hull = SHIP ? { ...cleanHull(h), d: dye(h.d), e: dye(h.e), x: 0, z: 0, r: 0 } : null;
  return {
    v: 2, name: typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '',
    home: { id: one(h.id, ids(HOMES), FIRST), a: dye(h.a), b: dye(h.b), c: dye(h.c), f: dye(h.f), floor: one(h.floor, ids(FLOORS), HOME[one(h.id, ids(HOMES), FIRST)].floor), paper: one(h.paper, ids(PATTERNS), ''), ink: dye(h.ink), size: one(h.size, ids(SIZES), 'cosy'), x: num(h.x, -FAR, FAR, 0), z: num(h.z, -FAR, FAR, 0), r: num(h.r, -99, 99, 0) % (Math.PI * 2), ...hull },
    plot: one(d.plot, ids(PLOTS), PLOTS[0][0]), grass: dye(d.grass), sound: one(d.sound, ids(SOUNDS), ''),
    land: one(d.land, ids(LANDS), SHIP ? 'stars' : 'wood'), season: one(d.season, ids(SEASONS), SHIP ? '' : 'summer'), hour: one(d.hour, ids(HOURS), SHIP ? 'lamplit' : 'now'), weather: one(d.weather, ids(WEATHERS), SHIP ? 'dust' : 'fireflies'),
    items: (Array.isArray(d.items) ? d.items : []).map(cleanItem).filter((q) => q && !(q.i[0] === '~' && (made.has(q.i) || !made.add(q.i)))).slice(0, MOST),
    away: Array.isArray(d.away) ? d.away.filter((x) => MADE.includes(x)) : SHIP ? [...MADE] : [],   // (made things the visitor has put away; on a ship they begin that way, because they live in the den)
    seen: d.seen && typeof d.seen === 'object' ? Object.fromEntries(MADE.map((k) => [k, num(d.seen[k], 0, 1e6, 0)])) : {},
    started: typeof d.started === 'string' ? d.started.slice(0, 10) : '',
  };
}
export function load() {
  try { const v = localStorage.getItem(KEY); return v ? clean(JSON.parse(v)) : null; } catch { return null; }
}
const short = (n) => Math.round(n * 1000) / 1000;
export function save(d) {
  const out = { ...d, items: d.items.map((q) => { const o = { i: q.i, x: short(q.x), z: short(q.z) }; if (q.y) o.y = short(q.y); if (q.r) o.r = short(q.r); if (q.s !== 1) o.s = short(q.s); for (const k of ['a', 'b', 'c', 'm', 'p', 'g', 'k', 'w', 'o']) if (q[k]) o[k] = q[k]; for (const k of ['u', 'v']) if (q[k]) o[k] = short(q[k]); return o; }) };
  try { localStorage.setItem(KEY, JSON.stringify(out)); return true; } catch { return false; }
}

// ---- the den (or the ship) somebody finds the first time: a few free things, set out as a room and a garden ----------------------------------
const put = (i, x, z, r = 0, o = {}) => ({ i, x, z, y: 0, r, s: 1, a: '', b: '', ...o });
const aboard = () => clean({
  home: { id: 'dandelion' }, land: 'stars', hour: 'lamplit', weather: 'dust', items: [
    // the bridge
    put('ships-wheel', 9.1, 0, -Math.PI / 2), put('captains-chair', 7.9, -2.1, Math.PI / 2 - 0.4), put('chart-table', 8.2, 2.5, -2.6, { s: 0.9 }), 
    // the great room
    put('compass-rug', 1.4, 0, 0, { s: 1.15 }), put('round-rug', -3.3, 0.6, 0, { s: 1.1 }), put('armchair', 0.5, -2.1, 0.5), put('armchair', 2.5, -2.0, -0.5), put('tea-table', 1.5, -1.5, 0, { s: 0.85 }), put('tea-set', 1.5, -1.5, 0.4, { y: 0.56 }),
    put('travel-chest', -0.4, 3.9, Math.PI), put('bookcase-low', 3.2, -4.2, 0), put('side-table', -5.1, -3.6, 0), put('candles', -5.1, -3.6, 0, { y: 0.65 }), put('rope-coil', -1.1, 4.3, 0.6), put('pot-herbs', 5.1, 3.6, 0), put('pot-herbs', 5.2, -3.5, 1), put('swinging-lamp', -5.2, 1.9, 0), put('cat-basket', 3.9, 1.9, 0.4),
    // the quarters
    put('berth', -9.1, -2.75, 0.14), put('round-rug', -9, -0.3, 0), put('book-stack', -10.6, -1.2, 0.5), put('ladder-chair', -9.8, 2.5, 2.6), put('side-table', -8.8, 2.9, 0),
  ].filter((q) => Object.hasOwn(BY_ID, q.i)),
});
export const starter = () => SHIP ? aboard() : clean({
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
/**
 * [2, home, its four colours, floor, land, season, hour, weather, wallpaper, its colour, size, plot, grass, sound, the home's
 * place (x, z as two bytes each, its turn), name length, name ..., then for each piece 13 bytes and up to 7 more].
 * A ship's begins with a 3 and has its wings, drive, prow, decks, rooms and two more colours before its place.
 * A visitor's own words and pictures are never in it: a sign is blank to whoever opens the link, and a frame shows one of
 * the Garden's paintings.
 */
export function pack(d) {
  const name = new TextEncoder().encode(d.name).slice(0, 80), items = d.items.filter((q) => q.i[0] !== '~'), h = d.home, T = Math.PI * 2, out = [];
  const two = (n) => { const k = Math.min(65535, Math.max(0, Math.round(n))); out.push(k >> 8, k & 255); }, turn = (r) => Math.round((((r % T) + T) % T) / T * 255), from1 = (list, v) => (v ? at(list, v) + 1 : 0);
  out.push(SHIP ? 3 : 2, at(HOMES, h.id), dyeAt(h.a), dyeAt(h.b), dyeAt(h.c), dyeAt(h.f), at(FLOORS, h.floor), at(LANDS, d.land), at(SEASONS, d.season), at(HOURS, d.hour), at(WEATHERS, d.weather), from1(PATTERNS, h.paper), dyeAt(h.ink), at(SIZES, h.size), at(PLOTS, d.plot), dyeAt(d.grass), from1(SOUNDS, d.sound));
  if (SHIP) out.push(at(WINGS, h.wing), at(DRIVES, h.drive), at(PROWS, h.prow), at(DECKS, h.deck), at(ROOMS, h.rooms), dyeAt(h.d), dyeAt(h.e));
  two((h.x + 30) * 100); two((h.z + 30) * 100); out.push(turn(h.r), name.length, ...name);
  for (const q of items) {
    const more = [[q.c, () => dyeAt(q.c)], [q.m, () => from1(FINISHES, q.m)], [q.p, () => from1(PATTERNS, q.p)], [q.g, () => (q.g === 'off' ? 255 : dyeAt(q.g))], [q.u, () => turn(q.u)], [q.v, () => turn(q.v)]];
    two(BY_ID[q.i].n); two((q.x + 30) * 100); two((q.z + 30) * 100); two((q.y + 1) * 200);
    out.push(turn(q.r), Math.round(q.s * 60), dyeAt(q.a), dyeAt(q.b), more.reduce((n, [v], i) => n | (v ? 1 << i : 0), 0));
    for (const [v, f] of more) if (v) out.push(f());
  }
  return b64u(Uint8Array.from(out));
}
export function unpack(text) {
  try {
    if (!/^[A-Za-z0-9_-]{16,16000}$/.test(text)) return null;
    const v = unb64u(text);
    if (SHIP) return v[0] === 3 ? unpack2(v) : null;
    return v[0] === 1 ? unpack1(v) : v[0] === 2 ? unpack2(v) : null;
  } catch { return null; }
}
const shade = (k) => DYES[k - 1] ?? '', nth = (list, k) => ids(list)[k], read = (bytes) => new TextDecoder().decode(bytes);
function unpack2(v) {
  let o = 0;
  const T = Math.PI * 2, one = () => { if (o >= v.length) throw new Error('short'); return v[o++]; }, two = () => (one() << 8) | one(), turn = () => (one() / 255) * T, lean = () => { const t = turn(); return t > Math.PI ? t - T : t; };
  one();
  const home = { id: nth(HOMES, one()), a: shade(one()), b: shade(one()), c: shade(one()), f: shade(one()), floor: nth(FLOORS, one()) }, d = { home, land: nth(LANDS, one()), season: nth(SEASONS, one()), hour: nth(HOURS, one()), weather: nth(WEATHERS, one()) };
  home.paper = nth(PATTERNS, one() - 1); home.ink = shade(one()); home.size = nth(SIZES, one()); d.plot = nth(PLOTS, one()); d.grass = shade(one()); d.sound = nth(SOUNDS, one() - 1);
  if (SHIP) Object.assign(home, { wing: nth(WINGS, one()), drive: nth(DRIVES, one()), prow: nth(PROWS, one()), deck: nth(DECKS, one()), rooms: nth(ROOMS, one()), d: shade(one()), e: shade(one()) });
  home.x = two() / 100 - 30; home.z = two() / 100 - 30; home.r = turn();
  const len = Math.min(80, one()); d.name = read(v.slice(o, o + len)); o += len; d.items = [];
  while (o < v.length && d.items.length <= MOST) {
    const p = PIECES[two()], q = { i: p?.id, x: two() / 100 - 30, z: two() / 100 - 30, y: two() / 200 - 1, r: turn(), s: one() / 60, a: shade(one()), b: shade(one()) }, has = one();
    if (has & 1) q.c = shade(one()); if (has & 2) q.m = nth(FINISHES, one() - 1); if (has & 4) q.p = nth(PATTERNS, one() - 1);
    if (has & 8) { const g = one(); q.g = g === 255 ? 'off' : shade(g); } if (has & 16) q.u = lean(); if (has & 32) q.v = lean();
    if (p) d.items.push(q);
  }
  return clean(d);
}
/** Links made before January 2027: 12 bytes, the name, then 11 bytes a piece. */
function unpack1(v) {
  const len = Math.min(80, v[11]), n = (v.length - 12 - len) / 11, items = [];
  if (!Number.isInteger(n) || n < 0 || n > 240) return null;
  for (let k = 0; k < n; k++) {
    const o = 12 + len + k * 11, p = PIECES[(v[o] << 8) | v[o + 1]];
    if (p) items.push({ i: p.id, x: ((v[o + 2] << 8) | v[o + 3]) / 100 - 10, z: ((v[o + 4] << 8) | v[o + 5]) / 100 - 10, y: v[o + 6] / 32 - 0.6, r: (v[o + 7] / 255) * Math.PI * 2, s: v[o + 8] / 80, a: shade(v[o + 9]), b: shade(v[o + 10]) });
  }
  return clean({ name: read(v.slice(12, 12 + len)), home: { id: nth(HOMES, v[1]), a: shade(v[2]), b: shade(v[3]), c: shade(v[4]), f: shade(v[5]), floor: nth(FLOORS, v[6]) }, land: nth(LANDS, v[7]), season: nth(SEASONS, v[8]), hour: nth(HOURS, v[9]), weather: nth(WEATHERS, v[10]), items });
}

// ---- dens kept aside, and corners the visitor has put together ---------------------------------------------------------------------
const SHELF = SHIP ? 'garden-ship-kept-v1' : 'garden-den-kept-v1', SETS = 'garden-den-sets-v1', read2 = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } }, put2 = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const KEPT_MOST = 8, SETS_MOST = 24;
/** Dens kept aside: [{ name, day, den }]. */
export const keptDens = () => read2(SHELF).filter((x) => x && x.den).slice(0, KEPT_MOST).map((x) => ({ name: words(x.name) || (SHIP ? 'A ship' : 'A den'), day: String(x.day ?? '').slice(0, 10), den: clean(x.den) }));
export const keepDens = (list) => put2(SHELF, list.slice(0, KEPT_MOST));
/** Corners: [{ name, items }], each thing set out round the middle of the corner. */
export const ownSets = () => read2(SETS).filter((x) => x && Array.isArray(x.items)).slice(0, SETS_MOST).map((x) => ({ name: words(x.name) || 'A corner', items: x.items.map(cleanItem).filter((q) => q && q.i[0] !== '~').slice(0, 60) })).filter((x) => x.items.length);
export const keepSets = (list) => put2(SETS, list.slice(0, SETS_MOST));
