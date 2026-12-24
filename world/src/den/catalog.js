// Everything the den can hold. A piece is one entry: what it is called, where it is found in the basket, how many gold
// coins it asks for the first time (0: yours from the start), its two colours, and how it is made (build.js).
// The order here is the order a den link remembers pieces by: add new ones at the end of a file's list through LATER in
// index.js, and never take one out (retire it with `gone: true`).
import { Build } from './build.js';

export const CATS = [
  ['grow', 'Flowers & plants'], ['trees', 'Trees & shrubs'], ['paths', 'Paths & stone'], ['water', 'Water'], ['seats', 'Seats & tables'],
  ['home', 'Home comforts'], ['lights', 'Lights'], ['friends', 'Creatures'], ['wonders', 'Wonders'],
];
export const PIECES = [], BY_ID = {};
/**
 * o: { a, b } its colours · { small } may stand on other things · { top } the height of a surface others may stand on ·
 *    { pass } you can walk through it · { flat } lies on the ground, under everything · { hang } starts this high up ·
 *    { two } both colours can be chosen (one, unless said)
 */
export function piece(id, name, cat, price, o, make) {
  if (BY_ID[id]) throw new Error(`Two pieces called ${id}`);
  const p = { id, name, cat, price, a: '#8a5a34', b: '#e8c35a', ...o, make, n: PIECES.length };
  PIECES.push(p); BY_ID[id] = p;
  return p;
}
const built = new Map();
/** A piece's shapes in two colours, made once and shared by every copy. */
export function shapes(id, a, b) {
  const p = BY_ID[id], k = `${id}|${a}|${b}`;
  if (!built.has(k)) { const w = new Build(a || p.a, b || p.b, p.n + 3); p.make(w); built.set(k, w.done()); }
  return built.get(k);
}
/** The colours anything can be painted in. */
export const DYES = [
  '#f6efe0', '#e8d9b8', '#c9a876', '#a9764a', '#7a4d2b', '#4a2f20', '#2c2623', '#8a8580',
  '#f7d6dc', '#eb9db3', '#d1557c', '#a02c4d', '#6b1f3a', '#e8623f', '#f08a3c', '#f4b13e',
  '#f7dc6f', '#cfd66a', '#8fae4a', '#5d8a3f', '#2f5e3a', '#1f4a45', '#3f8f8a', '#7cc4bd',
  '#bfe0ea', '#7fb2dc', '#3f74b5', '#263f7c', '#cbb8ea', '#9d78cf', '#653f9c', '#d58ad0',
];
