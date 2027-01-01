// Small makings shared by the pieces added in January 2027: legs, frames, pots, books, leaves of cloth.
import { dark, mix, pale, TAU, THREE } from './build.js';

export const WOOD = '#9a6c42', DARK = '#6a4329', STONE = '#b9ae9e', GOLD = '#d8a94e', PAPER = '#f3e6c8', GREEN = '#6f8f3c', IRON = '#4a4442', CREAM = '#f6efe0', BRICK = '#b0664a';
export const HALF = Math.PI / 2;
export const around = (n, f, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * TAU; f(Math.cos(a), Math.sin(a), a, i); } };
export const sides = (f) => { f(-1); f(1); };
/** Four legs: how far out (x, z), how high, their colour and thickness; `out` splays them. */
export const legs = (b, x, z, h, c, r = 0.025, out = 1, key = 'wood') => { for (const i of [-1, 1]) for (const j of [-1, 1]) b.tube(key, [[i * x, h, j * z], [i * x * out, 0, j * z * out]], r, c, { seg: 3, round: 8 }); };
/** A flat frame round a picture, its back at z = 0. */
export function frame(b, w, h, c, { t = 0.06, deep = 0.045, key = 'wood', round = false } = {}) {
  if (round) { b.add(key, new THREE.TorusGeometry(1, t / Math.min(w, h) * 1.3, 10, 44), c, [0, 0, deep * 0.6], null, [w / 2, h / 2, 0.5]); return; }
  sides((s) => { b.board(w + t * 2, t, deep, c, [0, s * (h / 2 + t / 2), deep / 2], null, key); b.board(t, h, deep, c, [s * (w / 2 + t / 2), 0, deep / 2], null, key); });
  b.board(w + 0.01, h + 0.01, 0.012, dark(c, 0.4), [0, 0, 0.008], null, 'plain');
}
/** A row of books standing along x. */
export function books(b, x0, x1, y, z, h = 0.22, deep = 0.15, from = ['#a02c4d', '#3f5a48', '#263f7c', '#c98a3c', '#7a6a98', '#8f3f2a', '#e8d9b8', '#5a86a8']) { let x = x0, i = 0; while (x < x1 - 0.02) { const w = b.r.in(0.022, 0.045), k = h * b.r.in(0.74, 1); if (b.r() > 0.06) { b.board(w, k, deep, from[(i * 3 + (b.r() * 3 | 0)) % from.length], [x + w / 2, y + k / 2, z], b.r() > 0.92 ? [0, 0, 0.16] : null, 'cloth'); } x += w + 0.002; i++; } }
export const pot = (b, r, h, c, at = [0, 0, 0], key = 'glaze') => { b.lathe(key, [[r * 0.66, 0], [r * 0.86, h * 0.5], [r, h * 0.9], [r * 1.08, h * 0.92], [r * 1.08, h], [r * 0.9, h], [r * 0.86, h * 0.86]], c, at, null, 1, 24, 2); b.disc('plain', 0, r * 0.88, '#5a4030', at[1] + h * 0.88, [at[0], at[2]], 20); };
export const bottle = (b, r, h, c, at, key = 'glass') => { b.lathe(key, [[0, 0], [r, 0.01], [r, h * 0.55], [r * 0.38, h * 0.74], [r * 0.34, h], [r * 0.42, h]], c, at, null, 1, 14, 2); b.rod('wood', r * 0.34, h * 0.1, '#b98a5a', [at[0], at[1] + h * 0.97, at[2]], null, r * 0.34, 8); };
export const jar = (b, r, h, c, fill, at) => { b.lathe('glass', [[0, 0], [r, 0.01], [r, h * 0.82], [r * 0.8, h * 0.9], [r * 0.8, h]], c, at, null, 1, 16, 2); b.rod('plain', r * 0.88, h * 0.56, fill, [at[0], at[1] + 0.012, at[2]], null, r * 0.88, 14); b.rod('wood', r * 0.84, h * 0.1, '#c9a070', [at[0], at[1] + h * 0.96, at[2]], null, r * 0.84, 14); };
/** Hanging cloth, w across and h down from the top edge, with soft folds. */
export function drape(w, h, folds = 5, deep = 0.05, hem = null) { const g = new THREE.PlaneGeometry(w, h, 40, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = 0.5 - p.getY(i) / h; p.setZ(i, Math.sin(u * folds * TAU) * deep * (0.25 + 0.75 * v)); p.setY(i, -v * (hem ? hem(u) * h : h)); } g.computeVertexNormals(); return g; }
export const cut = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
export const flat = (shape, deep = 0.04, bevel = 0) => new THREE.ExtrudeGeometry(shape, bevel ? { depth: deep, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 } : { depth: deep, bevelEnabled: false, curveSegments: 24 });
/** A spray of small flowers over a surface. */
export const flowers = (b, n, where, colours, size = [0.07, 0.12], key = 'bloom5') => { for (let i = 0; i < n; i++) { const [at, out] = where(b.r, i); b.bloom(key, at, b.r.in(...size), colours[(b.r() * colours.length) | 0], out); } };
export { dark, mix, pale, TAU, THREE };
