// The ships: eight hulls somebody can live in, each with a real inside of about twenty-six metres by eleven, and everything
// that can be changed about them. They are the Garden's own designs, put together from the den's workbench (den/build.js),
// so a den's furniture, colours and papers belong in them.
//
// How a hull is made. Its plan is one closed line (outline()): a long round that can be blunter at one end, or have lobes.
// The line goes round at every height, drawn in toward the top and the keel (Hull.at). From that come the skin inside, the
// skin outside, the floor and the windows, which are holes cut by the paint (skin.js), so a window can be any size and
// stand anywhere on the curve. x runs from the stern (-) to the bow (+), the hatch is on the +z side, and the floor is at
// HIGH. It is all in the ship's own measure; den.js makes it wider and higher for the larger sizes.
import { Build, clamp, dark, ease, fbm, mix, pale, rng, TAU, THREE, V } from '../den/build.js';
import { around, GOLD, sides } from '../den/parts.js';
import { layDeck } from './decks.js';

export const HIGH = 0.09, WALL = 2.5;
const lerp = (a, b, t) => a + (b - a) * t, HALF = Math.PI / 2, N = 168;

let EVERY = 1, KIND = Build;   // (set while a ship is made for a small device or to be seen from far off)
/** The den's workbench with a lighter hand: the same shapes out of about a third as many pieces. */
class Spare extends Build {
  tube(key, pts, rad, c, o = {}) { return super.tube(key, pts, rad, c, { ...o, seg: Math.max(1, Math.ceil((o.seg ?? 14) * 0.45)), round: Math.max(3, Math.ceil((o.round ?? 7) * 0.55)) }); }
  ball(key, r, c, at, scale, detail = 12) { return super.ball(key, r, c, at, scale, Math.max(4, Math.round(detail * 0.5))); }
  lathe(key, pts, c, at, rot, scale, sides = 24, smooth = 3) { return super.lathe(key, pts, c, at, rot, scale, Math.max(7, Math.round(sides * 0.5)), Math.min(smooth, 1)); }
  move(kind, at, o, make) { const b = new Spare(this.a, this.b, 7 + this.moves.length); b.r = this.r; make(b); this.moves.push({ kind, at, o, built: b.done() }); return this; }
}

// ---- the shape ----------------------------------------------------------------------------------------------------------------
export class Hull {
  /** s: { A, B (half its length and its width), bow, stern (how blunt each end is), top, belly, ridge, lean, lobe(angle) } */
  constructor(s) {
    Object.assign(this, { A: 13, B: 5.4, bow: 2, stern: 2.5, top: 4.9, belly: 2.1, ridge: 0.32, lean: 0.06, ...s });
    const dense = [], M = 2880;
    for (let i = 0; i <= M; i++) { const f = -Math.PI + (i / M) * TAU, r = this.out(f); dense.push([Math.cos(f) * r, Math.sin(f) * r]); }
    const far = [0]; for (let i = 1; i <= M; i++) far.push(far[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    this.round = far[M]; this.line = [];
    for (let i = 0, k = 0; i <= N; i++) { const want = (i / N) * this.round; while (k < M - 1 && far[k + 1] < want) k++; const t = clamp((want - far[k]) / Math.max(1e-6, far[k + 1] - far[k])); this.line.push([lerp(dense[k][0], dense[k + 1][0], t), lerp(dense[k][1], dense[k + 1][1], t)]); }
    this.way = this.line.map((_, i) => { const a = this.line[i === 0 ? N - 1 : i - 1], b = this.line[i === N ? 1 : i + 1], x = b[1] - a[1], z = -(b[0] - a[0]), d = Math.hypot(x, z); return [x / d, z / d]; });
  }
  /** How far out the wall is at an angle (0 is the bow, a quarter turn is the hatch side). */
  out(f) { const c = Math.cos(f), s = Math.sin(f), n = lerp(this.stern, this.bow, ease((c + 0.5))); return ((Math.abs(c) / this.A) ** n + (Math.abs(s) / this.B) ** n) ** (-1 / n) * (1 + (this.lobe?.(f) ?? 0)); }
  inside(x, z, edge = 0) { return Math.hypot(x, z) + edge < this.out(Math.atan2(z, x)); }
  /** A place along the line: { x, z } and which way is out, at s metres round from the stern. */
  along(s) { s = ((s % this.round) + this.round) % this.round; const t = (s / this.round) * N, i = Math.min(N - 1, Math.floor(t)), k = t - i, a = this.line[i], b = this.line[i + 1], u = this.way[i], w = this.way[i + 1], nx = lerp(u[0], w[0], k), nz = lerp(u[1], w[1], k), d = Math.hypot(nx, nz); return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), nx: nx / d, nz: nz / d }; }
  /** How far round the line comes nearest a point. */
  near(x, z) { let best = 0, d = Infinity; for (let i = 0; i <= N; i++) { const [a, b] = this.line[i], e = (a - x) ** 2 + (b - z) ** 2; if (e < d) { d = e; best = i; } } return (best / N) * this.round; }
  /** How much the line is drawn in at a height: [along the ship, across it]. */
  drawn(y) {
    if (y < 0) { const q = clamp(-y / this.belly), c = Math.sqrt(Math.max(0, 1 - q ** 2.2)); return [1 - (1 - c) * 0.42, c]; }
    const k = 1 - this.lean * (Math.min(y, WALL) / WALL) ** 2; if (y <= WALL) return [k, k];
    const c = Math.sqrt(Math.max(0, 1 - clamp((y - WALL) / (this.top - WALL)) ** 2)); return [k * (1 - (1 - c) * (1 - this.ridge)), k * c];
  }
  /** A point on the wall: s metres round, y up, `off` metres outward of the inner skin. */
  at(s, y, off = 0, to = V()) { const p = this.along(s), [kx, kz] = this.drawn(y); return to.set((p.x + p.nx * off) * kx, y, (p.z + p.nz * off) * kz); }
  /** A point on the ceiling, by where it is in the plan. */
  over(x, z, off = 0) { let lo = WALL, hi = this.top; for (let i = 0; i < 22; i++) { const y = (lo + hi) / 2, [kx, kz] = this.drawn(y); if (kz > 0.001 && kx > 0.001 && this.inside(x / kx, z / kz)) lo = y; else hi = y; } return lo + off; }
  /** Half the width of the floor at x. */
  half(x) { let lo = 0, hi = this.B * 1.3; if (Math.abs(x) >= this.A * 1.2) return 0; for (let i = 0; i < 20; i++) { const z = (lo + hi) / 2; if (this.inside(x, z)) lo = z; else hi = z; } return lo; }
}

/** A sheet round the hull between two heights. bump(s, y, angle) pushes it out; tone(s, y) darkens or lightens it. */
function skin(h, rows, off, { bump = null, tone = null, tint = null, grain = 0.35, along = true } = {}) {
  if (EVERY > 1) rows = rows.filter((_, j) => j % EVERY === 0 || j === rows.length - 1);
  const pos = [], uv = [], col = [], idx = [], n0 = N / EVERY, W = n0 + 1, p = V(), c = new THREE.Color();
  rows.forEach((y, j) => { for (let m = 0; m <= n0; m++) { const i = m * EVERY;
    const s = (i / N) * h.round, k = h.line[i], o = off + (bump ? bump(s, y, Math.atan2(k[1], k[0]), j) : 0); h.at(i === N ? 0 : s, y, o, p); pos.push(p.x, p.y, p.z);
    uv.push(s * grain, y * grain); c.set('#ffffff'); if (tint) tint(c, s, y, Math.atan2(k[1], k[0])); if (tone) c.multiplyScalar(tone(s, y, Math.atan2(k[1], k[0]), j)); col.push(c.r, c.g, c.b);
    if (j && m < n0) { const a = (j - 1) * W + m; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * W, b = a + n0, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), d = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / d, y / d, z / d); n.setXYZ(b, x / d, y / d, z / d); }   // (no seam at the stern)
  return g;
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Heights over the roof, closer together where it turns. */
const dome = (h, from, n) => Array.from({ length: n + 1 }, (_, i) => from + (h.top - from) * Math.sin((i / n) * HALF));
const keel = (h, n) => Array.from({ length: n + 1 }, (_, i) => -h.belly * (1 - (i / n)) ** 0.8).map((y, i) => (i === 0 ? -h.belly * 0.9995 : y));

// ---- windows -------------------------------------------------------------------------------------------------------------------------
const SQUARE = 2.6;   // (how square a window's corners are)
const ringAt = (k, n) => { const c = Math.cos(k), s = Math.sin(k); return [Math.sign(c) * Math.abs(c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)]; };
/** The frame, the bars and the pane of a window: { s, y (its middle), w, h (half its size), n } */
function windowFrame(b, h, o, c, { bars = 2, key = 'wood', t = 0.07, glass = '#cfe6f2', pane = 'glass' } = {}) {
  const at = (u, v, off) => h.at(o.s + u * o.w, o.y + v * o.h, off).toArray();
  for (const off of [-0.03, 0.24]) b.tube(key, Array.from({ length: 41 }, (_, i) => { const [u, v] = ringAt((i / 40) * TAU, o.n ?? SQUARE); return at(u, v, off); }), t, c, { seg: 56, round: 7 });
  for (let i = 1; i <= bars; i++) { const u = (i / (bars + 1)) * 2 - 1, r = (1 - Math.abs(u) ** (o.n ?? SQUARE)) ** (1 / (o.n ?? SQUARE)); b.tube(key, [-1, -0.5, 0, 0.5, 1].map((v) => at(u, v * r, 0.1)), t * 0.42, c, { seg: 10, round: 6 }); }
  if (glass) { const g = new THREE.BufferGeometry(), pos = [...at(0, 0, 0.1)], idx = []; for (let i = 0; i < 36; i++) { const [u, v] = ringAt((i / 36) * TAU, o.n ?? SQUARE); pos.push(...at(u, v, 0.1)); idx.push(0, 1 + i, 1 + ((i + 1) % 36)); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add(pane, g, glass, null, null, 1, { foot: false, vary: 0 }); }
}

// ---- what can be added outside --------------------------------------------------------------------------------------------------------
/** [id, name, coins, how it is made for one side (d: which side it is on)]. New ones go at the end: a link stores a place in the list. */
export const WINGS = [
  ['none', 'None', 0, null],
  ['leaf', 'Leaves', 0, (b, h, c, d) => { for (const [x, l, r, up, w] of [[1.6, 6.4, -0.34, 0.5, 1.5], [-1.6, 7.6, -0.62, 0.9, 1.8], [-4.6, 5, -0.95, 0.3, 1.25]]) blade(b, h, d, x, l, r, up, w, (t) => Math.sin(Math.PI * Math.min(1, t * 1.04) ** 0.72) ** 0.9, c, 'cloth', true); }],
  ['moth', 'Moth wings', 40, (b, h, c, d) => { blade(b, h, d, 1.2, 8.2, -0.18, 2.5, 3.1, (t) => (0.25 + 1.05 * t) * (t > 0.9 ? Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2)) : 1) * (1 + 0.05 * Math.cos(t * 40)), c, 'cloth', false, true); blade(b, h, d, -2.8, 5.6, -0.95, 0.7, 2.3, (t) => Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.6, mix(c, '#ffffff', 0.22), 'cloth', false, true); }],
  ['sail', 'Sun sails', 30, (b, h, c, d) => { for (const [x, l] of [[2.6, 6.6], [-2.4, 7.6]]) { const o = root(h, d, x), tip = [o[0] - 1.8, o[1] + 2.9, o[2] + d * l]; b.tube('wood', [o, [(o[0] + tip[0]) / 2, (o[1] + tip[1]) / 2 + 0.3, (o[2] + tip[2]) / 2], tip], [0.15, 0.06], '#7a5234', { seg: 14 }); for (let k = 0; k < 4; k++) { const t0 = k / 4 + 0.03, t1 = (k + 1) / 4, q = (t, v) => [lerp(o[0], tip[0], t) - v * (2.6 - 0.5 * t), lerp(o[1], tip[1], t) + 0.3 * Math.sin(t * Math.PI) + v * 0.1 + 0.3 * Math.sin(v * Math.PI), lerp(o[2], tip[2], t) - d * v * 0.5]; b.add('cloth', patch(10, 8, (u, v) => q(lerp(t0, t1, u), v)), k % 2 ? c : mix(c, '#fff6e2', 0.35), null, null, 1, { foot: false, vary: 0.1 }); b.tube('wood', [0, 0.5, 1].map((v) => q(t1, v)), 0.03, '#9a7448', { seg: 8, round: 5 }); } } }],
  ['feather', 'Feathers', 50, (b, h, c, d) => { for (let i = 0; i < 9; i++) blade(b, h, d, 3.2 - i * 0.62, 8.6 - i * 0.62, -0.12 - i * 0.105, 1.5 - i * 0.16, 0.62, (t) => (0.35 + 0.65 * Math.min(1, t * 3)) * (t > 0.85 ? Math.sqrt(Math.max(0, 1 - ((t - 0.85) / 0.15) ** 2)) : 1), i % 2 ? c : mix(c, '#ffffff', 0.18), 'cloth', true); }],
  ['petal', 'Sun petals', 45, (b, h, c, d) => { for (const [x, n, r] of [[3.4, 5, 2.1], [-3.4, 5, 2.5]]) { const o = root(h, d, x), m = [o[0], o[1] + 0.9, o[2] + d * (r + 0.8)]; b.tube('metal', [o, [o[0], o[1] + 0.6, o[2] + d * 1], m], 0.1, GOLD, { seg: 8 }); around(n + 2, (X, Z, a) => b.add('glaze', new THREE.CircleGeometry(1, 20).scale(r * 0.52, r * 0.3, 1).translate(r * 0.66, 0, 0).rotateZ(a), mix(c, '#1f3a6a', 0.2), m, [HALF - d * 0.35, 0, 0], 1, { foot: false })); b.ball('glow', 0.3, '#ffe08a', m, [1, 0.6, 1]); } }],
  ['fin', 'Sea fins', 20, (b, h, c, d) => { blade(b, h, d, 2.2, 5.6, -0.75, -0.5, 1.9, (t) => (1 - t) ** 0.5 * (0.7 + 0.3 * Math.sin(t * 3)), c, 'cloth', true); blade(b, h, d, -6.4, 3, -0.9, -0.1, 1.1, (t) => (1 - t) ** 0.6, c, 'cloth', true); }],
  ['lantern', 'Lantern arms', 35, (b, h, c, d) => { for (const x of [5, 1.6, -1.8, -5.2]) { const o = root(h, d, x), e = [o[0] - 0.3, o[1] + 1.5, o[2] + d * 2.7]; b.tube('wood', [o, [o[0], o[1] + 1.4, o[2] + d * 1.1], [o[0] - 0.2, o[1] + 2, o[2] + d * 2.1], e], [0.12, 0.05], '#7a5234', { seg: 16 }); lantern(b, e, 0.42, c); } }],
];
const root = (h, d, x, y = 0.25) => { const s = h.near(x, d * h.B), p = h.at(s, y, 0.16); return [p.x, p.y, p.z]; };
const patch = (nu, nv, f) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, u = g.attributes.uv; for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const [x, y, z] = f(i / nu, j / nv); p.setXYZ(k, x, y, z); u.setXY(k, (i / nu) * 2, (j / nv) * 2); } g.computeVertexNormals(); return g; };
/** One wing or leaf: from the hull at x, `long` metres out, swept back by `sweep`, `up` metres higher at its tip. */
function blade(b, h, d, x, long, sweep, up, wide, shape, c, key, ribs, eyes) {
  const o = root(h, d, x), line = (t) => [o[0] + Math.sin(sweep) * long * t, o[1] + up * t ** 1.3 + 0.5 * Math.sin(t * Math.PI), o[2] + d * Math.cos(sweep) * long * t], at = (t, v) => { const p = line(t), w = wide * shape(t) * v; return [p[0] + w, p[1] + 0.06 * Math.cos(v * 3) - 0.28 * v * v * shape(t), p[2]]; };
  b.add(key, patch(36, 12, (u, v) => at(u, v * 2 - 1)), c, null, null, 1, { foot: false, vary: 0.24 });
  b.tube('wood', [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = line(t); return [p[0], p[1] + 0.05, p[2]]; }), [0.11, 0.03], dark(c, 0.3), { seg: 20 });
  if (ribs) for (let i = 1; i < 8; i++) for (const v of [-1, 1]) { const t = i / 8; b.tube('wood', [at(t - 0.05, 0), at(t, v * 0.55), at(Math.min(1, t + 0.05), v * 0.92)].map((p) => [p[0], p[1] + 0.03, p[2]]), [0.03, 0.01], dark(c, 0.2), { seg: 6, round: 5 }); }
  if (eyes) { const p = at(0.68, 0.1); for (const [r, k, y] of [[0.9, dark(c, 0.55), 0.04], [0.62, GOLD, 0.055], [0.34, '#2a2048', 0.07]]) b.add('cloth', new THREE.CircleGeometry(r * wide * 0.36, 28).rotateX(-HALF), k, [p[0], p[1] + y + 0.02, p[2]], [0, 0, d * -Math.atan2(up, long) * 1.2], 1, { foot: false }); for (let i = 1; i < 14; i++) { const q = at(i / 14, -0.86); b.ball('plain', 0.07, '#fff2d0', [q[0], q[1] + 0.05, q[2]], 1, 6); } }
}
/** A lantern like the ones on Lull: a small woven gourd with a light in it. */
function lantern(b, [x, y, z], r, c) { b.rod('metal', 0.015, r * 0.7, '#3a332c', [x, y - r * 0.7, z]); b.ball('glow', r * 0.78, '#ffcf7a', [x, y - r * 1.6, z], [1, 1.1, 1]); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.tube('wood', steps(-HALF, HALF, 6).map((k) => [x + Math.cos(a) * Math.cos(k) * r * 0.88, y - r * 1.6 + Math.sin(k) * r, z + Math.sin(a) * Math.cos(k) * r * 0.88]), 0.028, c, { seg: 8, round: 5 }); } b.lathe('wood', [[0, r * 0.2], [r * 0.5, 0], [r * 0.56, -r * 0.1], [0, -r * 0.1]], dark(c, 0.3), [x, y - r * 0.6, z], null, 1, 14, 0); b.light([x, y - r * 1.6, z], '#ffbf6a', 0, 0, r * 2.4); }

/** What moves it along, at the stern: [id, name, coins, make(b, hull, glow)] */
export const DRIVES = [
  ['lantern', 'Lantern engines', 0, (b, h, c, e) => { for (const z of [-2, 0, 2]) { const x = -h.half2(z) - 0.1, y = z ? 0.5 : 1.15, k = z ? 1 : 1.25; b.lathe('wood', [[0.3, 0], [0.55, 0.3], [0.68, 0.9], [0.56, 1.5], [0.72, 1.7]], c, [x + 0.35, y, z], [0, 0, HALF], k, 20, 3); for (const t of [0.35, 0.95, 1.45]) b.ring('metal', (0.56 + 0.12 * Math.sin(t * 2)) * k, 0.04, GOLD, [x + 0.35 - t * k, y, z], [0, HALF, 0]); b.move('flame', [x - 1.35 * k, y, z], { phase: z }, (m) => { m.add('glow', new THREE.SphereGeometry(0.5 * k, 18, 12).scale(1.5, 1, 1), e, [0, 0, 0]); m.light([0, 0, 0], e, 0, 0, 2.2 * k); }); } }],
  ['seed', 'A dandelion clock', 20, (b, h, c, e) => { const x = -h.A - 0.1, y = 1.2; b.tube('wood', [[x + 0.6, y - 0.4, 0], [x - 0.6, y, 0], [x - 1.5, y, 0]], [0.28, 0.12], c, { seg: 10 }); b.move('spin', [x - 1.6, y, 0], { axis: 'x', speed: 0.35 }, (m) => { m.ball('wood', 0.3, c, [0, 0, 0]); const g = 130; for (let i = 0; i < g; i++) { const u = 1 - (i + 0.5) / g * 1.72, a = i * 2.39996, s = Math.sqrt(1 - u * u), p = [-u * 2.1, Math.cos(a) * s * 2.1, Math.sin(a) * s * 2.1]; m.tube('plain', [[0, 0, 0], p], 0.009, '#f6efe0', { seg: 1, round: 4 }); m.bloom('daisy', p, 0.5, i % 3 ? '#ffffff' : '#fff2cf', p); } m.ball('glow', 0.42, e, [-0.1, 0, 0]); m.light([-0.4, 0, 0], e, 0, 0, 3); }); }],
  ['bell', 'Three bells', 30, (b, h, c, e) => { for (const [y, z, k] of [[1.9, 0, 1.15], [0.5, -2, 0.95], [0.5, 2, 0.95]]) { const x = -h.half2(z) + 0.3; b.lathe('metal', [[0, 0], [0.3, 0.02], [0.44, 0.3], [0.52, 0.9], [0.66, 1.35], [0.98, 1.72], [0.9, 1.72], [0.6, 1.35], [0.4, 0.5], [0, 0.3]], mix(c, GOLD, 0.6), [x, y, z], [0, 0, HALF], k, 28, 3); b.move('flame', [x - 1.45 * k, y, z], { phase: y }, (m) => { m.ball('glow', 0.42 * k, e, [0, 0, 0], [1.3, 1, 1]); m.light([0, 0, 0], e, 0, 0, 2 * k); }); } }],
  ['paddle', 'A great wheel', 35, (b, h, c, e) => { const x = -h.A - 1.9, y = 0.9; sides((s) => b.tube('wood', [[-h.half2(2.3) + 0.2, 0.5, s * 2.3], [x + 1, y, s * 2.1], [x, y, s * 2]], [0.2, 0.13], dark(c, 0.2), { seg: 10 })); b.move('spin', [x, y, 0], { axis: 'z', speed: 0.7 }, (m) => { m.add('wood', new THREE.CylinderGeometry(0.16, 0.16, 4.1, 12).rotateX(HALF), dark(c, 0.3)); sides((s) => { m.ring('wood', 1.9, 0.09, c, [0, 0, s * 1.7]); m.ring('metal', 0.5, 0.07, GOLD, [0, 0, s * 1.7]); around(10, (X, Y, a) => m.tube('wood', [[0, 0, s * 1.7], [X * 1.9, Y * 1.9, s * 1.7]], 0.055, c, { seg: 2, round: 6 })); }); around(10, (X, Y, a) => { m.board(0.62, 0.05, 3.5, c, [X * 1.78, Y * 1.78, 0], [0, 0, a]); m.ball('glow', 0.09, e, [X * 2.06, Y * 2.06, 0], 1, 8); }); m.light([0, 0, 0], e, 0, 0, 3); }); }],
  ['comet', 'A comet tail', 45, (b, h, c, e) => { const x = -h.A, y = 1.1; b.lathe('metal', [[1.5, 0], [1.3, 0.25], [1.05, 0.4], [0.9, 0.3]], mix(c, GOLD, 0.5), [x + 0.2, y, 0], [0, 0, HALF], 1, 30, 2); b.ball('glow', 0.86, e, [x - 0.1, y, 0], [0.7, 1, 1]); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, l = 6.5 + (i % 3) * 1.6; b.move('sway', [x - 0.2, y, 0], { amp: 0.05, speed: 0.7, phase: i * 1.3 }, (m) => { m.tube(i % 2 ? 'veil' : 'glow', [[0, Math.cos(a) * 0.5, Math.sin(a) * 0.5], [-l * 0.35, Math.cos(a) * 1.05, Math.sin(a) * 1.05], [-l, Math.cos(a + 0.6) * 0.7 + 0.5, Math.sin(a + 0.6) * 0.9]], [i % 2 ? 0.5 : 0.1, 0.01], mix(e, '#ffffff', i % 2 ? 0 : 0.3), { seg: 18, round: 8 }); }); } b.light([x - 0.6, y, 0], e, 0, 0, 4.6); }],
];
/** What looks ahead, at the bow. */
export const PROWS = [
  ['none', 'None', 0, null],
  ['star', 'A star', 0, (b, x, c, e) => { b.move('spin', [x + 1.3, 1.5, 0], { axis: 'x', speed: 0.3 }, (m) => { m.star('metal', 1, GOLD, [0, 0, 0], [0, HALF, 0], 0.16, 8); m.ball('glow', 0.26, e, [0, 0, 0]); m.light([0, 0, 0], e, 0, 0, 1.6); }); stem(b, x, [1, 1.5]); }],
  ['moon', 'A crescent', 15, (b, x, c, e) => { const s = new THREE.Shape(); s.absarc(0, 0, 1, 0.95, TAU - 0.95, false); s.absarc(0.5, 0, 0.82, TAU - 1.35, 1.35, true); b.add('metal', new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 30 }).translate(0, 0, -0.08), '#f0dca0', [x + 1.7, 1.6, 0], [0, Math.PI, 0]); b.ball('glow', 0.16, e, [x + 1.9, 1.6, 0]); b.light([x + 1.9, 1.6, 0], e, 0, 0, 1.3); stem(b, x, [1.1, 1.3]); }],
  ['flower', 'An open flower', 15, (b, x, c, e) => { const at = [x + 1.1, 1.5, 0]; stem(b, x, [1, 1.5]); for (const [n, r, t, k] of [[9, 1.15, 0.55, 0], [7, 0.8, 0.95, 0.4]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k; b.add('cloth', patch(6, 8, (u, v) => { const w = (u - 0.5) * r * 0.62 * Math.sin(Math.PI * (0.12 + 0.8 * v)), l = v * r, q = [l * Math.sin(t) * 0.9 + 0.1 * v * v, l * Math.cos(t * 0.6)]; return [q[0], q[1] * Math.cos(a) - w * Math.sin(a), q[1] * Math.sin(a) + w * Math.cos(a)]; }), k ? pale(c, 0.35) : c, at, null, 1, { foot: false }); } b.ball('glow', 0.24, e, [at[0] + 0.25, at[1], 0]); b.light([at[0] + 0.3, at[1], 0], e, 0, 0, 1.4); }],
  ['hare', 'A leaping hare', 30, (b, x, c) => { const o = [x + 0.7, 1.2, 0]; stem(b, x, [0.7, 1]); b.tube('wood', [[0, 0, 0], [0.5, 0.35, 0], [1.1, 0.5, 0], [1.6, 0.75, 0]], [0.3, 0.42, 0.36, 0.2], c, { at: o, seg: 14, round: 12 }); b.ball('wood', 0.3, c, [o[0] + 1.75, o[1] + 0.92, 0], [1.25, 0.95, 0.85]); sides((s) => { b.tube('wood', [[1.65, 1.1, s * 0.1], [1.35, 1.55, s * 0.18], [0.95, 1.75, s * 0.2]], [0.07, 0.11, 0.03], c, { at: o, seg: 8 }); b.tube('wood', [[1.3, 0.5, s * 0.2], [1.8, 0.2, s * 0.24], [2.2, 0.25, s * 0.22]], [0.12, 0.05], c, { at: o, seg: 8 }); b.ball('glaze', 0.05, '#1d1410', [o[0] + 1.9, o[1] + 1, s * 0.23], 1, 8); }); }],
  ['owl', 'A watching owl', 30, (b, x, c, e) => { const o = [x + 0.55, 1.15, 0]; stem(b, x, [0.5, 1]); b.ball('wood', 0.62, c, [o[0], o[1] + 0.5, 0], [0.9, 1.25, 0.95]); b.ball('wood', 0.5, c, [o[0] + 0.12, o[1] + 1.25, 0], [0.95, 0.85, 1.1]); sides((s) => { b.add('glow', new THREE.CircleGeometry(0.17, 20).rotateY(HALF), e, [o[0] + 0.6, o[1] + 1.3, s * 0.2], [0, -s * 0.2, 0]); b.ring('metal', 0.19, 0.035, GOLD, [o[0] + 0.6, o[1] + 1.3, s * 0.2], [0, HALF - s * 0.2, 0]); b.cone('wood', 0.13, 0.36, dark(c, 0.2), [o[0], o[1] + 1.55, s * 0.36], [s * 0.4, 0, 0], 8); b.ball('wood', 0.4, dark(c, 0.22), [o[0] - 0.1, o[1] + 0.5, s * 0.5], [0.8, 1.45, 0.3]); }); b.cone('metal', 0.08, 0.24, GOLD, [o[0] + 0.58, o[1] + 1.18, 0], [0, 0, -2.5], 8); for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) b.add('wood', new THREE.CircleGeometry(0.11, 10).rotateY(HALF), pale(c, 0.3), [o[0] + 0.57 - Math.abs(i) * 0.07 - Math.abs(j - 1.5) * 0.03, o[1] + 0.95 - j * 0.24, i * 0.2 + (j % 2) * 0.1]); }],
  ['compass', 'A compass', 40, (b, x, c, e) => { const at = [x + 1.1, 1.5, 0]; stem(b, x, [0.9, 1.5]); b.ring('metal', 1.05, 0.08, GOLD, at, [0, HALF, 0]); b.ring('metal', 0.8, 0.035, GOLD, at, [0, HALF, 0]); b.move('sway', at, { amp: 0.35, speed: 0.3 }, (m) => { m.star('metal', 0.95, '#f0dca0', [0.02, 0, 0], [0, HALF, 0], 0.1, 4); m.star('metal', 0.6, mix(c, GOLD, 0.2), [0, 0, 0], [HALF / 2, HALF, 0], 0.08, 4); m.ball('glow', 0.16, e, [0.08, 0, 0]); }); b.light(at, e, 0, 0, 1.5); }],
];
const stem = (b, x, [l, y]) => b.tube('wood', [[x - 0.7, 0.6, 0], [x + 0.2, 0.9, 0], [x + l * 0.75, y - 0.1, 0], [x + l, y, 0]], [0.3, 0.2, 0.1], '#7a5234', { seg: 12, round: 10 });

// ---- the hulls --------------------------------------------------------------------------------------------------------------------------------
export const DECKS = [['split', 'Raised ends', 0], ['flat', 'All on one level', 0]];
export const ROOMS = [['open', 'One great room', 0], ['two', 'Two rooms', 0], ['three', 'Three rooms', 0]];
export const HULLS = [], HULL = {};
/** o: colours (a outside, b trim, c inside walls, f floor, d wings, e its lights), what it comes with (wing, drive, prow, floor), hint.
 *  s: its shape, and how its skin is made: side and roof are { key, bump, tone, tint, rows, c }; wide: its windows [x, half width, half height, middle]; sky: windows in the roof [x, z, half length, half width] */
const hull = (id, name, price, o, s, more) => { const h = { id, name, price, a: '#b98a52', b: '#6a4329', c: '#e8d9b8', f: '#b98a5a', d: '#8fae4a', e: '#ffd48a', floor: 'boards', wing: 'leaf', drive: 'lantern', prow: 'star', ...o, s, more }; HULLS.push(h); HULL[id] = h; };
const WIDE = [[7, 0.85, 0.62], [3.9, 1.15, 0.72], [0.4, 1.15, 0.72], [-3.2, 1.15, 0.72, 'hatch'], [-6.7, 1, 0.68], [-9.6, 0.62, 0.62]];
/** Planks that lap over each other, the lower edge of each standing out. */
const lap = (k = 0.36, deep = 0.07) => ({ bump: (s, y) => deep * (1 - (((y + 9) / k) % 1)), tone: (s, y) => { const t = ((y + 9) / k) % 1, n = Math.floor((y + 9) / k), j = Math.floor(s / 3.1 + n * 0.37); return (0.82 + 0.3 * Math.abs(Math.sin(n * 7.3 + j * 3.1))) * (t > 0.9 ? 0.62 : 1); }, rows: k / 4 });
/** Woven: strips over and under. */
const woven = (w = 0.34) => ({ bump: (s, y) => 0.045 * (1 + Math.sin((s / w) * Math.PI) * Math.sin((y / w) * Math.PI)), tone: (s, y) => 0.84 + 0.22 * (Math.sin((s / w) * Math.PI) * Math.sin((y / w) * Math.PI) * 0.5 + 0.5) - (Math.abs(Math.sin((y / w) * Math.PI)) < 0.16 ? 0.16 : 0), rows: w / 5 });

hull('dandelion', 'The Dandelion', 0, { a: '#c2935a', b: '#6a4329', c: '#efe0bd', d: '#8fae4a', hint: 'Woven wood, a glass crown and a seed’s own sail' }, { bow: 2, stern: 2.4, side: woven(), roof: { key: 'wood', ...lap(0.3, 0.05) }, sky: [[5, 0, 2.3, 1.5], [0, 0, 2.3, 1.5], [-5, 0, 2.3, 1.5]] }, (b, h, p) => crown(b, h, 0.4, p));
hull('gourd', 'The Lantern Gourd', 60, { a: '#e08a3c', b: '#5f7a35', c: '#f7d9a0', f: '#a9764a', d: '#6f8f3c', e: '#ffc062', wing: 'lantern', prow: 'flower', hint: 'Grown, not built, and lit from inside' }, { A: 12.6, B: 5.9, bow: 2.05, stern: 2.05, top: 5.2, belly: 2.5, ridge: 0.2, side: { key: 'glaze', bump: (s, y, f) => 0.36 * Math.abs(Math.sin(s * 0.79)) ** 0.7 - 0.1, tone: (s) => 0.7 + 0.36 * Math.abs(Math.sin(s * 0.79)) ** 0.6, rows: 0.3 }, roof: { key: 'glaze', bump: (s, y) => 0.36 * Math.abs(Math.sin(s * 0.79)) ** 0.7 - 0.1, tone: (s) => 0.7 + 0.36 * Math.abs(Math.sin(s * 0.79)) ** 0.6 }, sky: [[3.4, 0, 2, 1.3], [-3.4, 0, 2, 1.3]] }, (b, h, p) => { const y = h.top; b.tube('wood', [[0, y - 0.1, 0], [-0.1, y + 0.7, 0.1], [-0.7, y + 1.5, 0.2], [-1.5, y + 1.7, 0]], [0.55, 0.3, 0.2, 0.14], p.b, { seg: 16, round: 9, bump: 0.15 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.tube('wood', [0, 0.3, 0.6, 1].map((t) => [Math.cos(a) * t * 2.6, y + 0.16 - t * t * 0.34, Math.sin(a) * t * 1.7]), [0.3, 0.12, 0.03], p.b, { seg: 12 }); } for (const [x, z] of [[1, 1.3], [-1.6, -1.2], [1.7, -1]]) b.add('cloth', new THREE.CircleGeometry(0.9, 9).rotateX(-HALF), pale(p.b, 0.12), [x, y + 0.24, z], [0.2 * Math.sign(z), x, 0], [1, 1, 0.8], { foot: false }); });
hull('galleon', 'The Star Galleon', 100, { a: '#a5683f', b: '#3f4f86', c: '#f0dfb8', f: '#9a6c42', d: '#f0e4c8', wing: 'sail', drive: 'lantern', prow: 'hare', hint: 'Lapped planks, tall masts and sails that fill with light' }, { B: 5.3, bow: 1.85, stern: 4.2, top: 4.5, ridge: 0.6, belly: 2.5, side: { key: 'wood', ...lap(0.4, 0.1) }, roof: { key: 'wood', ...lap(0.34, 0.04) }, sky: [[4.6, 0, 1.7, 1.2], [-1.4, 0, 1.7, 1.2]] }, (b, h, p) => {
  for (const [x, tall, w] of [[1.7, 9.4, 4.4], [-4.4, 7.8, 3.6]]) { const y = h.over(x, 0) - 0.05; b.tube('wood', [[x, y, 0], [x, y + tall, 0]], [0.24, 0.09], dark(p.a, 0.3), { seg: 8, round: 10 }); for (const [k, s] of [[0.22, 1], [0.62, 0.7]]) { const lo = y + tall * k, hi = y + tall * (k + 0.33); for (const q of [lo, hi]) b.tube('wood', [[x + 0.14, q, -w * s], [x + 0.14, q, w * s]], 0.07, dark(p.a, 0.2), { seg: 4 }); b.add('cloth', patch(18, 10, (u, v) => [x + 0.2 + 1.15 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), lo + (hi - lo) * v, (u * 2 - 1) * w * s * (0.97 - 0.1 * v)]), p.d, null, null, 1, { foot: false, vary: 0.1 }); b.star('metal', 0.6 * s, GOLD, [x + 1.4, (lo + hi) / 2, 0], [0, HALF, 0], 0.04, 5); } sides((s) => b.tube('plain', [[x - 1.6, y - 0.25, s * 2.5], [x, y + tall * 0.94, 0]], 0.02, '#e8d9b8', { seg: 2, round: 5 })); b.move('sway', [x, y + tall, 0], { amp: 0.2, speed: 1.6 }, (m) => m.add('cloth', patch(12, 3, (u, v) => [-u * 1.9, 0.02 + (v - 0.5) * 0.62 * (1 - u * 0.8), 0.14 * Math.sin(u * 7) * u]), p.b, null, null, 1, { foot: false })); } });
hull('whale', 'The Sky Whale', 120, { a: '#5f86b8', b: '#e9e2d2', c: '#dfe9f0', f: '#a9b8c8', d: '#4f76a8', e: '#bfe6ff', floor: 'boards', wing: 'fin', drive: 'comet', prow: 'none', hint: 'Slow, kind, and room for everybody inside' }, { A: 13.4, B: 5.7, bow: 2.6, stern: 1.75, top: 5.2, belly: 2.7, ridge: 0.42, side: { key: 'glaze', bump: (s, y, f) => (y < -0.3 ? 0.06 * Math.sin(s * 5) * ease(Math.cos(f) + 0.4) : 0), tint: (c, s, y, f) => c.lerp(new THREE.Color('#ffffff').multiplyScalar(1.9), ease((-y - 0.15 + 0.35 * Math.cos(f)) * 1.8) * 0.8), tone: (s, y) => 0.88 + 0.2 * fbm(s * 0.5, y * 0.8), rows: 0.2 }, roof: { key: 'glaze', tone: (s, y) => 0.84 + 0.22 * fbm(s * 0.5, y * 0.9) }, sky: [[2.4, 0, 2.5, 1.4], [-3.4, 0, 2, 1.1]] }, (b, h, p) => {
  sides((d) => { const s = h.near(h.A * 0.72, d * h.B), e = h.at(s, 0.95, 0.24), q = h.along(s), a = Math.atan2(q.nx, q.nz); b.ball('glaze', 0.34, '#1b2436', e.toArray(), 1, 16); b.ball('plain', 0.09, '#ffffff', [e.x + q.nx * 0.28 + 0.06, e.y + 0.14, e.z + q.nz * 0.28], 1, 8); b.ring('glaze', 0.42, 0.07, pale(p.a, 0.2), e.toArray(), [0, a, 0]); });
  b.tube('glaze', [[-h.A + 1, 1.3, 0], [-h.A - 1.6, 1.7, 0], [-h.A - 3.4, 2.7, 0]], [1.5, 0.95, 0.4], p.a, { seg: 18, round: 18 }); sides((d) => b.add('glaze', patch(16, 8, (u, v) => { const w = 1.5 * Math.sin(Math.PI * (0.1 + 0.9 * (1 - u)) ** 0.8) * (v * 2 - 1); return [-h.A - 3.4 - u * 1.3 + w - u * u, 2.7 + 0.4 * Math.sin(u * 2.4), d * u * 3.6]; }), p.a, null, null, 1, { foot: false }));
  b.move('rise', [3.5, h.top, 0], { h: 2.2, wide: 0.1 }, (m) => { m.ball('veil', 0.5, '#dff2ff', [0, 0.3, 0]); m.ball('veil', 0.3, '#dff2ff', [0.4, 0.7, 0.2]); }); });
hull('moth', 'The Moon Moth', 130, { a: '#e6e0d0', b: '#7a6a98', c: '#e6dcf4', f: '#b0a0c8', d: '#cbb8ea', e: '#dcd0ff', wing: 'moth', drive: 'seed', prow: 'moon', floor: 'carpet', hint: 'Soft as felt, and drawn to lamps' }, { A: 13.2, B: 5, bow: 2.2, stern: 1.8, top: 4.7, belly: 1.9, side: { key: 'cloth', bump: (s, y, f) => 0.16 * Math.abs(Math.sin(s * 0.42)), tone: (s, y) => 0.84 + 0.2 * Math.abs(Math.sin(s * 0.42)) ** 0.5, rows: 0.25 }, roof: { key: 'cloth', bump: (s) => 0.16 * Math.abs(Math.sin(s * 0.42)), tone: (s) => 0.84 + 0.2 * Math.abs(Math.sin(s * 0.42)) ** 0.5 }, sky: [[4.5, 0, 1.8, 1.2], [0, 0, 1.8, 1.2], [-4.5, 0, 1.8, 1.2]] }, (b, h, p) => { const x = h.A * 0.8, y = h.over(x * 0.9, 0) - 0.05; sides((d) => { b.tube('wood', [[x, y, d * 0.5], [x + 1.5, y + 1.7, d * 1], [x + 3.2, y + 2.1, d * 2.3]], [0.11, 0.03], p.b, { seg: 16 }); for (let i = 2; i < 15; i++) { const t = i / 15, q = [x + 3.2 * t, y + 1.7 * Math.sin(t * 1.9) + 0.35 * t, d * (0.5 + 1.8 * t ** 1.6)]; for (const k of [-1, 1]) b.tube('plain', [q, [q[0] - 0.35, q[1] + 0.3 * k, q[2] + d * 0.35 * k]], [0.022, 0.006], pale(p.b, 0.3), { seg: 2, round: 4 }); } }); for (let i = 0; i < 90; i++) { const f = b.r() * TAU, k = b.r() * 0.5; b.bloom('daisy', [h.A * (0.72 - k * 0.3) * (0.9 + 0.1 * Math.cos(f)), WALL + 0.35 + k * 0.5, Math.sin(f) * h.half(h.A * (0.72 - k * 0.3)) * 0.9], 0.6, '#fffaf0', [Math.cos(f) * 0.5, 0.6, Math.sin(f)]); } });
hull('nautilus', 'The Nautilus', 140, { a: '#f4e4cf', b: '#b4623c', c: '#f6e2da', f: '#e8d9b8', d: '#f0b89a', e: '#ffe0b8', floor: 'tiles', wing: 'fin', drive: 'bell', prow: 'star', hint: 'A shell with a spiral at its heart, pearl inside' }, { A: 12.8, B: 5.6, bow: 2.3, stern: 2, top: 5.3, belly: 2.5, ridge: 0.26, side: { key: 'glaze', bump: (s, y, f) => 0.09 * Math.sin(s * 2.1 + y * 0.9), tint: band, rows: 0.2 }, roof: { key: 'glaze', bump: (s, y) => 0.09 * Math.sin(s * 2.1 + y * 0.9), tint: band }, sky: [[3.2, 0, 2.3, 1.3], [-2.4, 0, 2, 1.2]] }, (b, h, p) => sides((d) => { const c = [-h.A * 0.5, 2.6, d * (h.half(-h.A * 0.5) * 0.93 + 0.1)], pts = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 2.4, r = 2.5 * Math.exp(-i / 24); pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.95, c[2] + d * 0.5 * (1 - r / 2.5)]); } b.tube('glaze', pts, [0.42, 0.27, 0.17, 0.11, 0.06], p.b, { seg: 110, round: 10 }); }));
function band(c, s, y) { const k = Math.sin(s * 0.72 - y * 0.55 + 0.7 * Math.sin(y * 1.1)); if (k > 0.2) c.lerp(new THREE.Color('#b4623c'), ease((k - 0.2) * 4) * 0.72); }
hull('ark', 'The Glasshouse Ark', 150, { a: '#f2efe4', b: '#4f8a78', c: '#f6f2e6', f: '#d8c8ae', d: '#8fae4a', e: '#fff0c0', floor: 'tiles', wing: 'petal', drive: 'paddle', prow: 'flower', hint: 'All glass overhead, for a garden among the stars' }, { A: 13.2, B: 5.6, bow: 2.7, stern: 2.9, top: 5.4, belly: 1.8, ridge: 0.5, wide: [[7.6, 1.15, 0.86], [4.5, 1.35, 0.9], [1, 1.35, 0.9], [-3.2, 1.3, 0.86, 'hatch'], [-7.2, 1.35, 0.9], [-10.4, 0.7, 0.8]], side: { key: 'wood', ...lap(0.5, 0.05) }, roof: 'glass' });
hull('compass', 'The Compass Rose', 160, { a: '#3a4a86', b: '#d8a94e', c: '#dfe4f4', f: '#8fa0cc', d: '#d8a94e', e: '#ffe6a0', floor: 'starlight', wing: 'none', drive: 'bell', prow: 'compass', hint: 'Round as a compass, with the whole sky for a lid' }, { A: 9.6, B: 8.6, bow: 2, stern: 2, top: 5.3, belly: 2, ridge: 0.06, lobe: (f) => 0.045 * Math.cos(f * 8), wide: [[5.2, 1.2, 0.72], [1.7, 1.3, 0.76], [-2, 1.2, 0.72, 'hatch'], [-5, 1.2, 0.72]], side: { key: 'glaze', bump: (s, y, f) => 0.06 * Math.cos(f * 8), tone: (s, y, f) => 0.86 + 0.2 * Math.cos(f * 8), rows: 0.25 }, roof: { key: 'glaze', tone: (s, y, f) => 0.84 + 0.24 * Math.cos(f * 8) }, sky: [[0, 0, 4.1, 3.7]] }, (b, h, p) => {
  around(16, (x, z, a, i) => { const s = h.near(x * h.A, z * h.B), q = [0, 1, 2, 3, 4, 5].map((k) => { const y = WALL + (h.top - WALL) * (k / 5) * 0.62; return h.at(s, y, 0.3).toArray(); }); b.tube('metal', q, i % 2 ? 0.05 : 0.1, p.b, { seg: 12 }); if (i % 2 === 0) { const e = h.at(s, 1.3, 0.3), r = i % 4 ? 1.7 : 3; if (i && i !== 8) b.add('metal', new THREE.ConeGeometry(0.5, r, 4).rotateZ(-HALF).translate(r / 2, 0, 0).rotateY(-a), p.b, [e.x - x * 0.1, -0.25, e.z - z * 0.1], null, [1, 0.5, 1]); } }); });
/** A dandelion's crown of long seeds over the roof. */
function crown(b, h, x, p) { const y = h.top + 0.1; b.lathe('wood', [[0.75, 0], [0.6, 0.35], [0.34, 0.6], [0, 0.7]], p.b, [x, y - 0.12, 0]); for (let i = 0; i < 44; i++) { const a = i * 2.39996, t = 0.32 + 0.95 * Math.sqrt(i / 44), l = 4.6 - 0.5 * t, e = [x + Math.cos(a) * Math.sin(t) * l, y + Math.cos(t) * l, Math.sin(a) * Math.sin(t) * l]; b.tube('wood', [[x, y + 0.4, 0], [(x + e[0]) / 2, (y + 0.4 + e[1]) / 2 + 0.18, e[2] / 2], e], [0.035, 0.014], pale(p.a, 0.2), { seg: 6, round: 5 }); for (let k = 0; k < 9; k++) { const q = (k / 9) * TAU, u = [Math.cos(q), Math.sin(q)]; b.tube('plain', [e, [e[0] + u[0] * 0.55, e[1] + 0.32, e[2] + u[1] * 0.55]], [0.011, 0.003], '#fffaf0', { seg: 1, round: 3 }); } } }

// ---- putting one together ------------------------------------------------------------------------------------------------------------------------
const one = (v, list, d) => (list.some((x) => (Array.isArray(x) ? x[0] : x.id) === v) ? v : d);
/** Everything a hull's own fields may be, checked. (Its colours are checked with the den's: state.js.) */
export const cleanHull = (h) => { const id = one(h?.id, HULLS, 'dandelion'), k = HULL[id]; return { id, wing: one(h?.wing, WINGS, k.wing), drive: one(h?.drive, DRIVES, k.drive), prow: one(h?.prow, PROWS, k.prow), deck: one(h?.deck, DECKS, 'split'), rooms: one(h?.rooms, ROOMS, 'open') }; };
const shapes = new Map();
const shapeOf = (id) => { if (!shapes.has(id)) { const h = new Hull(HULL[id].s); h.half2 = (z) => { let lo = 0, hi = h.A; for (let i = 0; i < 18; i++) { const x = (lo + hi) / 2; if (h.inside(-x, z)) lo = x; else hi = x; } return lo; }; shapes.set(id, h); } return shapes.get(id); };

let last = null;
/** A whole ship: { shell, roof, floor (shapes, as build.js makes them), skins, arms, inside, wall, level, levels, reach, top, hull, spots }. */
export function makeHull(id, o = {}, { outside = false, few = false } = {}) {
  EVERY = few ? 2 : 1; KIND = few ? Spare : Build;
  try { return raiseHull(id, o, outside, few); } finally { EVERY = 1; KIND = Build; }
}
function raiseHull(id, o, outside, few) {
  const K = HULL[id] ?? HULL.dandelion, key = JSON.stringify([K.id, outside, few, ...['a', 'b', 'c', 'f', 'd', 'e', 'floor', 'paper', 'ink', 'wing', 'drive', 'prow', 'deck', 'rooms'].map((k) => o[k] || '')]);
  if (last?.key === key) return last.made;
  const p = Object.fromEntries(['a', 'b', 'c', 'f', 'd', 'e'].map((k) => [k, o[k] || K[k]])), h = shapeOf(K.id), s = K.s, glass = s.roof === 'glass', B = (n) => { return new KIND(p.a, p.b, n); };
  const { wing, drive, prow, deck, rooms } = cleanHull({ ...o, id: K.id });
  // the decks: a bridge at the bow and quarters at the stern, each up two steps
  const bridge = h.A * 0.52, aft = -h.A * 0.56, RISE = 0.5, AFT = 0.34, STEP = 0.42, split = deck === 'split';
  const level = (x) => (!split ? 0 : x > bridge ? RISE : x > bridge - STEP ? RISE * 2 / 3 : x > bridge - STEP * 2 ? RISE / 3 : x < aft ? AFT : x < aft + STEP ? AFT / 2 : 0);
  const walls = (rooms === 'three' ? [bridge - STEP * 2 - 0.25, aft + STEP + 0.25] : rooms === 'two' ? [-h.A * 0.12] : []), GAP = 1.25;
  // windows along both sides, a wide one ahead, and the hatch
  const wide = (s.wide ?? WIDE).flatMap(([x, w, hh, what]) => [-1, 1].filter((d) => !(what === 'hatch' && d > 0)).map((d) => ({ s: h.near(x, d * h.B * 0.9), y: 1.55 + level(x) * 0.7, w, h: hh - level(x) * 0.15 }))), mid = h.round / 2, ahead = [0, -3.5, 3.5].map((k, i) => ({ s: mid + k, y: 1.58, w: i ? 1.45 : 1.8, h: 0.8 }));
  const cuts = [...ahead, ...wide], hatch = h.near((s.wide ?? WIDE).find((x) => x[3])[0], h.B * 0.9), sky = glass ? [] : s.sky ?? [];
  // the skins
  const sideRows = (() => { const st = s.side.rows ?? 0.25, out = []; for (let y = WALL; y > 0.001; y -= st) out.push(y); out.push(0); return out.reverse(); })();
  const inner = B(21), outer = B(22), lid = B(23), lidOut = B(24), lay = [1 / 0.35, 1 / 0.35]; inner.paper = lid.paper = outside ? '' : o.paper || ''; inner.c = lid.c = o.ink || '';
  if (outside && glass) inner.add('plain', patch(28, 2, (u, v) => { const x = (u * 2 - 1) * h.A * 0.985, z = h.half(x) * 0.985 * (v * 2 - 1); return [x, 0.1, z]; }), p.f, null, null, 1, { foot: false, vary: 0.1 });
  if (!outside || glass) inner.add(inner.papered('plain'), skin(h, steps(0, WALL, 10), 0), p.c, null, null, 1, { vary: 0.07, lay, foot: false });
  const look = (k) => ({ bump: k.bump, tone: k.tone, tint: k.tint });
  outer.add(s.side.key ?? 'wood', skin(h, sideRows, 0.16, look(s.side)), p.a, null, null, 1, { vary: 0.14, foot: false });
  outer.add(s.side.key ?? 'wood', skin(h, keel(h, 14), 0.16, look(s.side)), mix(p.a, p.b, 0.12), null, null, 1, { vary: 0.16, foot: false });
  const roof = B(25), ribs = B(26);
  if (glass) lidOut.add('glass', skin(h, dome(h, WALL, 12), 0.08), '#dff0f2', null, null, 1, { foot: false, vary: 0 });
  else { if (!outside) lid.add('plain', skin(h, dome(h, WALL, 14), 0), pale(p.c, 0.12), null, null, 1, { vary: 0.06, foot: false }); lidOut.add(s.roof.key ?? 'wood', skin(h, dome(h, WALL, s.roof.rows ? 40 : 18), 0.16, look(s.roof)), glass ? p.a : mix(p.a, p.b, 0.18), null, null, 1, { vary: 0.14, foot: false }); }
  // the rails, the ribs and the frames
  const shell = B(27), round = (y, off, t, c, key = 'wood', into = shell) => into.add(key, tubeRound(h, y, off, t), c, null, null, 1, { foot: false, vary: 0.14 });
  round(WALL, 0.1, 0.13, p.b); round(0.02, 0.26, 0.15, p.b); if (!outside) { round(0.12, -0.02, 0.07, dark(p.c, 0.3)); round(WALL - 0.16, -0.05, 0.035, GOLD, 'metal'); }
  const many = glass ? 26 : 14; for (let i = 0; i < many; i++) { const at = ((i + 0.5) / many) * h.round; if (!cuts.some((w) => Math.abs(w.s - at) < w.w + 0.16) && Math.abs(hatch - at) > 1.1 && !outside) shell.tube('wood', steps(0.05, WALL, 4).map((y) => h.at(at, y, -0.03).toArray()), 0.085, mix(p.c, p.b, 0.5), { seg: 8, round: 7 }); const arc = Array.from({ length: 9 }, (_, k) => h.at(at, WALL + (h.top - WALL) * Math.sin((k / 8) * HALF * 0.985), glass ? 0.02 : -0.03).toArray()); if (glass || !outside) ribs.tube('wood', arc, glass ? [0.1, 0.06] : [0.085, 0.05], glass ? p.a : mix(p.c, p.b, 0.5), { seg: 14, round: 7 }); }
  if (glass) for (const k of [0.34, 0.64, 0.86]) round(WALL + (h.top - WALL) * k, 0.04, 0.05, p.a, 'wood', ribs);
  ribs.tube('wood', Array.from({ length: 9 }, (_, i) => [(-1 + i / 4) * h.A * h.drawn(h.top)[0] * 0.94 * (1 - h.lean), h.top + (glass ? 0.04 : -0.04), 0]), 0.13, p.b, { seg: 16 });
  for (const w of cuts) windowFrame(shell, h, w, p.b, { bars: w.w > 1 ? 2 : 1, ...(outside ? { pane: 'glow', glass: mix(p.e, '#c8742c', 0.5) } : {}) });
  // windows in the roof: a frame that lies on the curve, and a star of bars
  if (outside) for (const [x, z, l, w] of sky) ribs.add('glow', patch(18, 3, (u, v) => { const a = u * TAU, X = x + Math.cos(a) * l * v, Z = z + Math.sin(a) * w * v; return [X, h.over(X, Z, 0.02), Z]; }), mix(p.e, '#c8742c', 0.5), null, null, 1, { foot: false, vary: 0 });
  for (const [x, z, l, w] of sky) { const rim = (k, off) => Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, X = x + Math.cos(a) * l * k, Z = z + Math.sin(a) * w * k; return [X, h.over(X, Z, off), Z]; }); for (const off of [-0.04, 0.2]) ribs.tube('wood', rim(1, off), 0.09, p.b, { seg: 60, round: 7 }); for (let i = 0; i < (l > 3 ? 8 : 4); i++) { const a = (i / (l > 3 ? 8 : 4)) * Math.PI; ribs.tube('wood', [-1, -0.5, 0, 0.5, 1].map((t) => { const X = x + Math.cos(a) * l * t, Z = z + Math.sin(a) * w * t; return [X, h.over(X, Z, 0.06), Z]; }), 0.035, p.b, { seg: 12, round: 6 }); } ribs.star('metal', Math.min(0.5, w * 0.3), GOLD, [x, h.over(x, z, 0.04), z], [HALF, 0, 0], 0.06, 8); }
  doorIn(shell, h, hatch, p, outside);
  // rooms: walls across, each with a wide way through
  const split2 = B(28); for (const x of walls) if (!outside) bulkhead(split2, h, x, GAP, p, o, level(x));
  // lamps down the middle
  const roofB = roof; if (!outside) for (const x of [0.74, 0.37, 0, -0.37, -0.72].map((k) => k * h.A)) { if (walls.some((w) => Math.abs(w - x) < 0.5)) continue; const y = h.over(x, 0) - 0.1, d = 1.15; roofB.rod('metal', 0.014, d, '#5a4a3a', [x, y - d, 0]); roofB.ball('glow', 0.2, mix(p.e, '#fff4d8', 0.25), [x, y - d - 0.12, 0], [1, 1.1, 1]); around(7, (X, Z, a) => roofB.tube('wood', steps(-HALF, HALF, 5).map((k) => [x + X * Math.cos(k) * 0.24, y - d - 0.12 + Math.sin(k) * 0.28, Z * Math.cos(k) * 0.24]), 0.014, '#8a5a34', { seg: 6, round: 5 })); roofB.light([x, y - d - 0.15, 0], p.e, 4.6, 10, 1.5); }
  // the floor, one deck at a time
  const floor = B(29), kind = o.floor || K.floor;
  if (!outside) {
    const decks = split ? [[aft + STEP, bridge - STEP * 2, 0], [bridge, h.A, RISE], [-h.A, aft, AFT]] : [[-h.A, h.A, 0]];
    for (const [x0, x1, y] of decks) layDeck(floor, kind, p.f, h, x0, x1, y, HIGH);
    for (const [x0, x1, y] of decks) floor.add('wood', patch(44, 2, (u, v) => { const t = x0 < -h.A + 0.01 ? u * u : x1 > h.A - 0.01 ? 1 - (1 - u) ** 2 : u, x = lerp(x0, x1, t), z = h.half(x) * (v * 2 - 1); return [x, y + HIGH - 0.012, -z]; }), dark(p.f, 0.04), null, null, 1, { foot: false, vary: 0.08 });   // (under the boards, out to the wall)
    // (a raised deck has a side too, seen when the near wall is let down)
    for (const [x0, x1, y] of decks) if (y) sides((d) => { const at = (t) => { const x = lerp(x0, x1, x0 < -h.A + 0.01 ? t * t : 1 - (1 - t) ** 2); return [x, h.half(x) - 0.01]; }; floor.add('wood', patch(44, 1, (u, v) => { const [x, z] = at(d > 0 ? u : 1 - u); return [x, lerp(0, y + HIGH, v), d * z]; }), mix(p.f, p.b, 0.35), null, null, 1, { foot: false, vary: 0.06 }); floor.tube('wood', Array.from({ length: 23 }, (_, k) => { const [x, z] = at(k / 22); return [x, y + HIGH - 0.03, d * z]; }), 0.05, mix(p.f, p.b, 0.35), { seg: 44, round: 6 }); });
    if (split) for (const [x0, x1, y] of [[bridge - STEP * 2, bridge - STEP, RISE / 3], [bridge - STEP, bridge, RISE * 2 / 3], [aft, aft + STEP, AFT / 2]]) { const w = Math.min(h.half(x0), h.half(x1)) * 2 - 0.02; floor.board(x1 - x0 + 0.02, y + HIGH, w, mix(p.f, p.b, 0.35), [(x0 + x1) / 2, (y + HIGH) / 2, 0]); floor.board(0.05, 0.04, w, GOLD, [x0 < 0 ? x1 : x0, y + HIGH - 0.005, 0], null, 'metal'); }
    if (split) for (const [x, y] of [[bridge, RISE], [aft, AFT]]) { const w = h.half(x) * 2 - 0.02; floor.board(0.08, y + HIGH - 0.01, w, mix(p.f, p.b, 0.35), [x, (y + HIGH) / 2 - 0.005, 0]); floor.board(0.07, 0.04, w, GOLD, [x, y + HIGH - 0.005, 0], null, 'metal'); sides((d) => { const wall = h.half(x) - 0.15; if (wall < 2.9) return; const from = 2.1, n = Math.max(2, Math.round((wall - from) / 0.42)); for (let i = 0; i <= n; i++) floor.lathe('wood', [[0.045, 0], [0.03, 0.1], [0.055, 0.35], [0.03, 0.6], [0.045, 0.8]], p.b, [x, y + HIGH, d * (from + ((wall - from) * i) / n)], null, 1, 10, 2); floor.board(0.1, 0.07, wall - from + 0.16, p.b, [x, y + HIGH + 0.83, (d * (wall + from)) / 2]); floor.ball('metal', 0.09, GOLD, [x, y + HIGH + 0.95, d * from]); }); }
  }
  // outside: the legs it stands on, the prow, the drive and the wings
  const body = B(30), port = B(31), star = B(32), gear = B(33);
  K.more?.(roofB, h, p); ramp(gear, h, hatch, p); sides((d) => { for (const x of [h.A * 0.46, -h.A * 0.46]) { const q = h.half(x) * 0.62, y = -h.belly * 0.55; gear.tube('wood', [[x, y, d * q], [x * 1.08, y - 0.5, d * (q + 0.7)], [x * 1.1, -h.belly - 0.5, d * (q + 0.95)]], [0.24, 0.16], p.b, { seg: 10 }); gear.lathe('wood', [[0, 0.1], [0.46, 0.06], [0.52, 0], [0.4, -0.55], [0, -0.55]], dark(p.b, 0.1), [x * 1.1, -h.belly - 0.5, d * (q + 0.95)], null, 1, 16, 0); } });
  PROWS.find(([x]) => x === prow)[3]?.(body, h.A, p.d, p.e); DRIVES.find(([x]) => x === drive)[3](body, h, p.b, p.e);
  const w = WINGS.find(([x]) => x === wing)[3]; if (w) { w(port, h, p.d, -1); w(star, h, p.d, 1); }
  for (let i = 0; i < 20; i++) { const at = (i / 20) * h.round; if (Math.abs(at - hatch) > 1.3) { const q = h.at(at, WALL, 0.26); body.ball('glow', 0.07, p.e, q.toArray(), 1, 8); } }   // (small lights along the rail)
  const made = {
    shell: join(inner, outer, shell, split2), few, roof: join(lid, lidOut, ribs, roof), floor: floor.done(), body: body.done(), gear: gear.done(), stands: -h.belly - 1.05, arms: [port.done(), star.done()],
    hull: h, cuts, sky, level, levels: split ? [0, RISE / 3, RISE * 2 / 3, RISE, AFT / 2, AFT] : [0], top: h.top, reach: h.A, walls,
    inside: (x, z) => h.inside(x, z, 0.02),
    wall: (x, z) => !h.inside(x, z, 0.2) || walls.some((k) => Math.abs(x - k) < 0.16 && Math.abs(z) > GAP - 0.1),
    hatch: (() => { const q = h.at(hatch, 0, 0), u = h.along(hatch); return { x: q.x, z: q.z, nx: u.nx, nz: u.nz, s: hatch }; })(),
    flag: (x, z) => walls.some((k) => Math.abs(x - k) < 0.3 && h.inside(x, z, 0.25)),
  };
  last = { key, made }; return made;
}
/** Several builds as one shape; the skins keep to themselves (their key ends in '#'), because their paint cuts the windows. */
function join(skinA, skinB, ...rest) { const a = [skinA, skinB].map((b) => b.done()), r = rest.map((b) => b.done()), box = new THREE.Box3(); for (const x of [...a, ...r]) box.union(x.box); return { skins: a.flatMap((x) => x.parts), parts: [...a.flatMap((x) => x.parts), ...r.flatMap((x) => x.parts)], trim: r.flatMap((x) => x.parts), lights: r.flatMap((x) => x.lights), moves: r.flatMap((x) => x.moves), box }; }
/** A tube that goes all the way round the hull at one height. */
function tubeRound(h, y, off, t) { const pos = [], idx = [], uv = [], K = EVERY > 1 ? 5 : 8, W = K + 1, [kx, kz] = h.drawn(y); for (let m = 0; m <= N / EVERY; m++) { const i = m * EVERY; const q = h.line[i], n = h.way[i], x = (q[0] + n[0] * off) * kx, z = (q[1] + n[1] * off) * kz; for (let j = 0; j <= K; j++) { const a = (j / K) * TAU; pos.push(x + n[0] * Math.cos(a) * t, y + Math.sin(a) * t, z + n[1] * Math.cos(a) * t); uv.push(j / K, i * 0.13); if (m && j < K) { const c = m * W + j, d = c - W; idx.push(d, d + 1, c, c, d + 1, c + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/** The hatch: an arched door set in the wall, with a round window, and a ramp down outside. */
function doorIn(b, h, s, p, outside) {
  const arch = (k, off) => Array.from({ length: 23 }, (_, i) => { const t = i / 22, w = 0.78 * k, top = 1.45; let u, y; if (t < 0.3) { u = -w; y = lerp(0.1, top, t / 0.3); } else if (t > 0.7) { u = w; y = lerp(top, 0.1, (t - 0.7) / 0.3); } else { const a = Math.PI - ((t - 0.3) / 0.4) * Math.PI; u = Math.cos(a) * w; y = top + Math.sin(a) * w; } return h.at(s + u, y, off).toArray(); });
  const leaf = (off) => patch(14, 16, (u, v) => { const x = (u * 2 - 1) * 0.76, y = 0.1 + v * (1.35 + Math.sqrt(Math.max(0, 0.76 ** 2 - x * x))); return h.at(s + x, y, off).toArray(); });
  for (const [side, off] of outside ? [[1, 0.3]] : [[-1, -0.05], [1, 0.3]]) {
    b.tube('wood', arch(1.08, off), 0.1, p.b, { seg: 50, round: 8 }); b.add('wood', leaf(off), mix(p.d, p.b, 0.25), null, null, 1, { vary: 0.2, foot: false });
    for (const x of [-0.38, 0, 0.38]) b.tube('wood', [0.14, 0.8, 1.5].map((y) => h.at(s + x, y, off + side * 0.02).toArray()), 0.018, dark(p.b, 0.2), { seg: 4, round: 5 });
    const ring = (r) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return h.at(s + Math.cos(a) * r, 1.52 + Math.sin(a) * r, off + side * 0.05).toArray(); }); b.tube('metal', ring(0.3), 0.045, GOLD, { seg: 26, round: 7 }); b.add('glow', new THREE.CircleGeometry(0.29, 22), mix(p.e, '#ffffff', 0.1), h.at(s, 1.52, off + side * 0.03).toArray(), [0, Math.atan2(h.along(s).nx, h.along(s).nz), 0]); b.ball('metal', 0.07, GOLD, h.at(s + 0.5, 0.95, off + side * 0.08).toArray());
  }
}
/** The way down from the hatch to the ground. */
function ramp(b, h, s, p) {
  const u = h.along(s), a = Math.atan2(u.nx, u.nz), down = h.belly + 1.05, long = 4.2, from = h.at(s, 0, 0.3); b.board(1.5, 0.1, Math.hypot(long, down) + 0.1, mix(p.b, '#b98a52', 0.5), [from.x + u.nx * long / 2, -down / 2 + 0.05, from.z + u.nz * long / 2], new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.atan2(down, long)))).toArray().slice(0, 3));
  for (let i = 1; i < 9; i++) { const t = i / 9; b.board(1.3, 0.06, 0.09, dark(p.b, 0.15), [from.x + u.nx * long * t, -down * t + 0.14, from.z + u.nz * long * t], [0, a, 0]); }
}
/** A wall across the ship with an arched way through. */
function bulkhead(b, h, x, gap, p, o, y0) {
  const T = 0.14, high = (z) => Math.max(WALL - 0.05, h.over(x, z, -0.03)), H2 = 2.25 + y0, pts = []; const edge = h.half(x) * (1 - h.lean * 0.5) - 0.01;
  sides((d) => { const g = patch(14, 12, (u, v) => { const z = lerp(gap, edge, u); return [0, lerp(0.05, Math.min(high(Math.min(z, edge * 0.97)), WALL + (h.top - WALL) * 0.999), v), d * z]; }); for (const q of [-T / 2, T / 2]) b.add(o.paper ? `plain~${o.paper}` : 'plain', g, p.c, [x + q, 0, 0], null, 1, { vary: 0.06, foot: false }); b.board(T + 0.1, H2, 0.16, p.b, [x, H2 / 2, d * gap]); b.board(T + 0.06, 0.16, edge - gap, p.b, [x, 0.14 + y0 * 0.9, (d * (gap + edge)) / 2]); });
  const top = patch(20, 6, (u, v) => { const z = (u * 2 - 1) * gap, a = H2 + 0.5 * Math.sqrt(Math.max(0, 1 - (z / gap) ** 2)); return [0, lerp(a, high(z), v), z]; }); for (const q of [-T / 2, T / 2]) b.add(o.paper ? `plain~${o.paper}` : 'plain', top, p.c, [x + q, 0, 0], null, 1, { vary: 0.06, foot: false });
  b.tube('wood', Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [x, H2 + Math.sin(a) * 0.5, Math.cos(a) * gap]; }), 0.11, p.b, { seg: 26 }); b.star('metal', 0.2, GOLD, [x - T / 2 - 0.05, H2 + 0.75, 0], [0, HALF, 0], 0.04, 8);
}
