// Everything the den can hold. A piece is one entry: what it is called, where it is found in the basket, how many gold
// coins it asks for the first time (0: yours from the start), its two colours, and how it is made (build.js).
// The order here is the order a den link remembers pieces by: add new ones at the end of a file's list through LATER in
// index.js, and never take one out (retire it with `gone: true`).
import { Build } from './build.js';

export const CATS = [
  ['grow', 'Flowers & plants'], ['trees', 'Trees & shrubs'], ['paths', 'Paths & stone'], ['water', 'Water'], ['build', 'Building'], ['seats', 'Seats & tables'],
  ['home', 'Home comforts'], ['walls', 'On the walls'], ['kitchen', 'Kitchen & feasts'], ['craft', 'Music & making'], ['lights', 'Lights'], ['friends', 'Creatures'], ['wonders', 'Wonders'], ['ship', 'Aboard ship'],
];
/** Looks that run across the shelves, for choosing by feeling. A piece says which it belongs to with `looks`. */
/** The thing on each shelf's tab. */
export const FACES = { grow: 'poppies', trees: 'cherry', paths: 'stepping-path', water: 'pond', build: 'kit-window', seats: 'armchair', home: 'cosy-bed', walls: 'painting-library', kitchen: 'stove', craft: 'harp', lights: 'lantern', friends: 'stone-fox', wonders: 'balloon', ship: 'ships-wheel', lately: 'hourglass' };
export const LOOKS = [['moon', 'Moonlit'], ['fairy', 'Fairy'], ['harvest', 'Harvest'], ['sea', 'Seaside'], ['tea', 'Tea party'], ['scholar', 'Scholar'], ['ruin', 'Old stone'], ['winter', 'Winter'], ['crystal', 'Crystal'], ['sky', 'Sky & clouds'], ['play', 'Play'], ['desert', 'Desert']];
export const PIECES = [], BY_ID = {};
/**
 * o: { a, b } its colours · { small } may stand on other things · { top } the height of a surface small things may stand on ·
 *    { pass } you can walk through it · { flat } lies on the ground, under everything · { hang } starts this high up ·
 *    { two } both colours can be chosen (one, unless said) · { looks } the looks it belongs to ·
 *    { wall } hangs on a wall, its back at z = 0 and its middle at the height it is hung ·
 *    { deck } a floor anything can stand on and people can walk on, this high · { kit } made to be walked on and bumped into exactly ·
 *    { ends } where it joins its neighbours: points [x, z] · { rise } how high the next one stands when stacked ·
 *    { run } [axis, length]: it can be drawn in a row with a finger · { strew } this far apart when drawn like seeds ·
 *    { helm } steers the ship, on a ship ·
 *    { says } takes the visitor's own words · { frames } takes their own picture · { glowing } its light can be changed
 */
export function piece(id, name, cat, price, o, make) {
  if (BY_ID[id]) throw new Error(`Two pieces called ${id}`);
  const p = { id, name, cat, price, a: '#8a5a34', b: '#e8c35a', looks: [], ...o, make, n: PIECES.length };
  PIECES.push(p); BY_ID[id] = p;
  return p;
}
/** Adds to what a piece made elsewhere can do. */
export const extend = (id, o) => { if (!BY_ID[id]) throw new Error(`No piece called ${id}`); Object.assign(BY_ID[id], o); };
const built = new Map();
const KEYS = ['a', 'b', 'c', 'm', 'p', 'g', 'w', 'o'];
/** A piece's shapes as its owner has made it, made once and shared by every copy alike. `q`: what is saved for it (state.js). */
export function shapes(q) {
  const p = BY_ID[q.i], k = [q.i, ...KEYS.map((x) => q[x] || '')].join('|');
  if (!built.has(k)) {
    const w = new Build(q.a || p.a, q.b || p.b, p.n + 3);
    w.finish = q.m || ''; w.weave = q.p || ''; w.c = q.c || ''; w.lit = q.g || ''; w.words = q.w || ''; w.photo = q.o || '';
    // (a pattern goes on the cloth of a thing that has cloth, and on all of one that has none)
    if (w.weave) w.clothOnly = !w.finish && hasCloth(p);
    p.make(w); built.set(k, w.done());
  }
  return built.get(k);
}
export const hasCloth = (p) => (p.cloth ??= (() => { const s = shapes({ i: p.id }), big = (x) => { const c = x.parts.find((y) => y.key === 'cloth'); return !!c && Math.max(...['x', 'y', 'z'].map((k) => c.geo.boundingBox.max[k] - c.geo.boundingBox.min[k])) > 0.25; }; return big(s) || s.moves.some((m) => big(m.built)); })());
/** Whether a piece has a light of its own. */
export const isLamp = (p) => !p.guest && (p.lamp ??= (() => { const s = shapes({ i: p.id }), has = (x) => x.lights.length > 0 || x.moves.some((m) => has(m.built)); return has(s); })());
/** The colours anything can be painted in. New ones go at the end: a den link stores a colour by its place. */
export const DYES = [
  '#f6efe0', '#e8d9b8', '#c9a876', '#a9764a', '#7a4d2b', '#4a2f20', '#2c2623', '#8a8580',
  '#f7d6dc', '#eb9db3', '#d1557c', '#a02c4d', '#6b1f3a', '#e8623f', '#f08a3c', '#f4b13e',
  '#f7dc6f', '#cfd66a', '#8fae4a', '#5d8a3f', '#2f5e3a', '#1f4a45', '#3f8f8a', '#7cc4bd',
  '#bfe0ea', '#7fb2dc', '#3f74b5', '#263f7c', '#cbb8ea', '#9d78cf', '#653f9c', '#d58ad0',
  '#ffffff', '#d9d4cc', '#b5aea6', '#5f5a57', '#f3c9a5', '#dfa27a', '#c46f4a', '#8f3f2a',
  '#f2b8a0', '#e88a7a', '#c8443c', '#7e1f24', '#ffe9a8', '#d8a94e', '#a8852c', '#6e5a22',
  '#dfe8b0', '#a9c48a', '#7a9a7a', '#3f5a48', '#cdeade', '#9fd8c8', '#4fb0a8', '#14383e',
  '#dce8f4', '#a8c4e0', '#5a86a8', '#15244a', '#e6dcf4', '#b0a0c8', '#7a6a98', '#3a2452',
];
/** The same colours, as they are laid out to choose from: each row one family, light to dark. */
export const DYE_ROWS = [[32, 0, 33, 34, 7, 35, 6], [1, 2, 37, 3, 4, 5, 47], [36, 40, 41, 38, 42, 39, 43], [8, 9, 31, 10, 11, 12, 13], [44, 16, 15, 45, 14, 46, 17], [48, 49, 18, 19, 50, 20, 51], [52, 53, 23, 54, 22, 21, 55], [56, 24, 57, 25, 58, 26, 27, 59], [60, 28, 61, 29, 62, 30, 63]].map((r) => r.map((i) => DYES[i]));
/** Colours that sit well together: [id, name, five of them]. */
export const PALETTES = [
  ['moonlit', 'Moonlit', ['#263f7c', '#cbb8ea', '#f7dc8f', '#dce8f4', '#653f9c']], ['meadow', 'Meadow', ['#8fae4a', '#f6efe0', '#f7dc6f', '#e88a7a', '#5d8a3f']],
  ['harvest', 'Harvest', ['#c46f4a', '#f4b13e', '#7a4d2b', '#e8d9b8', '#8f3f2a']], ['rose', 'Rose garden', ['#eb9db3', '#f7d6dc', '#a02c4d', '#7a9a7a', '#f6efe0']],
  ['sea', 'Sea glass', ['#4fb0a8', '#bfe0ea', '#f6efe0', '#5a86a8', '#f3c9a5']], ['forest', 'Deep forest', ['#2f5e3a', '#a9764a', '#a9c48a', '#4a2f20', '#d8a94e']],
  ['dusk', 'Dusk', ['#7a6a98', '#f2b8a0', '#3a2452', '#e88a7a', '#ffe9a8']], ['tea', 'Tea and cream', ['#e8d9b8', '#c9a876', '#ffffff', '#dfa27a', '#7cc4bd']],
  ['snow', 'First snow', ['#ffffff', '#dce8f4', '#a8c4e0', '#b5aea6', '#5a86a8']], ['jewel', 'Jewels', ['#7e1f24', '#14383e', '#d8a94e', '#3a2452', '#3f74b5']],
].map(([id, name, c]) => [id, name, c.map((x) => (DYES.includes(x) ? x : DYES[16]))]);
