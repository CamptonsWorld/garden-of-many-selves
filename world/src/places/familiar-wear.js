// A familiar's clothes and the small lights round it. Each thing is made for the body that wears it: note.ring and note.saddle say
// how the skin lies round the neck and over the back (felt out when the figure was sculpted, tools/creatures/familiars.mjs).
// makeWorn(part, id, note, colours, flat) → { bone, object, sway? } or null. makeAura(id, colour, tall) → { object, update(t, burst) }.
import * as THREE from '../../vendor/three/three.module.js';
import { glow, TAU, V } from './kit.js';

export const SUN = new THREE.Vector3(0.32, 0.8, 0.5).normalize();
export const flatLight = (n) => Math.min(1, 0.62 + 0.4 * Math.max(0, n.dot(SUN)) + (n.y < -0.35 ? -0.1 : 0));
const C = (c) => new THREE.Color(c), dark = (c, k = 0.35) => C(c).lerp(C('#1a1018'), k), light = (c, k = 0.3) => C(c).lerp(C('#fff8e8'), k);

/** Gathers many small shapes into one: paint is laid on the points. */
class Bench {
  p = []; n = []; c = []; sp = []; sc = [];
  m = new THREE.Matrix4();
  put(geo, colour, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, shine = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, pos = g.attributes.position, nor = g.attributes.normal, v = V(0, 0, 0), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), own = typeof colour === 'function' ? null : C(colour);
    const m = this.m.compose(V(...at), q, Array.isArray(size) ? V(...size) : V(size, size, size)), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < pos.count; i++) {
      const c = own ?? C(colour(pos.getX(i), pos.getY(i), pos.getZ(i)));
      v.fromBufferAttribute(pos, i).applyMatrix4(m); (shine ? this.sp : this.p).push(v.x, v.y, v.z); (shine ? this.sc : this.c).push(c.r, c.g, c.b);
      if (!shine) { v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); }
    }
    return this;
  }
  /** A strip of cloth from rows of points, with two sides. */
  sheet(rows, colour, { thick = 0.0022 } = {}) {
    const R = rows.length, W = rows[0].length, g = new THREE.BufferGeometry(), idx = [];
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(idx); g.computeVertexNormals();
    const back = g.clone(), p = back.attributes.position, n = back.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) - n.getX(i) * thick, p.getY(i) - n.getY(i) * thick, p.getZ(i) - n.getZ(i) * thick); n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    back.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
    const hue = (geo) => { const q = geo.toNonIndexed(), col = [], at = geo.index.array; for (let i = 0; i < at.length; i++) { const k = at[i], c = C(typeof colour === 'function' ? colour(Math.floor(k / W) / (R - 1), (k % W) / (W - 1)) : colour); col.push(c.r, c.g, c.b); } this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array); this.c.push(...col); };
    hue(g); hue(back); return this;
  }
  done(flat) {
    const out = new THREE.Group(), geo = (p, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
    if (this.p.length) {
      const g = geo(this.p, this.c); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      if (flat) { const n = g.attributes.normal, c = g.attributes.color, v = V(0, 0, 0); for (let i = 0; i < n.count; i++) { const k = flatLight(v.fromBufferAttribute(n, i)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
      const m = new THREE.Mesh(g, flat ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })); m.castShadow = m.receiveShadow = !flat; out.add(m);
    }
    if (this.sp.length) out.add(new THREE.Mesh(geo(this.sp, this.sc), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    return out;
  }
}
const ball = (r = 1, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), dome = (r, deep = 0.5) => new THREE.SphereGeometry(r, 22, 10, 0, TAU, 0, Math.PI * deep);
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(1e-5, x), y)), n), torus = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 7, n).rotateX(Math.PI / 2);
const tube = (pts, r, n = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 7);
/** A leaf or petal lying along +y, its face to +z. */
function leaf(l, w, { cup = 0.25, point = 1 } = {}) {
  const rows = []; for (let i = 0; i <= 8; i++) { const t = i / 8, h = w * Math.sin(Math.PI * Math.pow(t, 0.75) * (1 - 0.06 * (1 - point))) * (point ? 1 : 1.08); rows.push([-1, -0.5, 0, 0.5, 1].map((u) => [u * h, t * l, cup * (u * u * h + t * t * l * 0.35)])); }
  return rows;
}
function leafGeo(l, w, o) { const rows = leaf(l, w, o), W = 5, idx = [], g = new THREE.BufferGeometry(); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W, a, a + W, a + 1, a + 1, a + W, a + W + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(idx); const n = []; for (const r of rows) for (const [x] of r) n.push(-x * 8 * (o?.cup ?? 0.25), 0.05, 1); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.normalizeNormals(); return g; }
function star(r, deep = 0.3, inner = 0.48) { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU, k = i % 2 ? r * inner : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); } return new THREE.ExtrudeGeometry(s, { depth: r * deep, bevelEnabled: true, bevelSize: r * 0.1, bevelThickness: r * 0.1, bevelSegments: 2 }).translate(0, 0, -r * deep * 0.5); }
function crescent(r, deep = 0.25) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0.55, TAU - 0.55, false); s.absarc(r * 0.42, 0, r * 0.68, TAU - 0.88, 0.88, true); return new THREE.ExtrudeGeometry(s, { depth: r * deep, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: r * 0.06, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -r * deep * 0.5); }
function flower(b, at, r, petal, heart, turn = [0, 0, 0], n = 5) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const g = leafGeo(r, r * 0.42, { cup: 0.25, point: 0 }); const z = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (i / n) * TAU); e.setFromQuaternion(q.clone().multiply(z)); b.put(g, petal, { at, turn: [e.x, e.y, e.z] }); }
  b.put(ball(r * 0.27, 8, 6), heart, { at: V(0, 0, r * 0.1).applyQuaternion(q).add(V(...at)).toArray() });
}
function bow(b, at, r, main, second, turn = [0, 0, 0]) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), P = (x, y, z) => V(x, y, z).multiplyScalar(r).applyQuaternion(q).add(V(...at)).toArray();
  for (const k of [-1, 1]) {
    b.sheet(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU, t = Math.sin(a / 2), x = k * (0.08 + 1.0 * t), y = Math.sin(a) * 0.1; return [-1, 0, 1].map((u) => P(x, u * (0.16 + 0.42 * t) + y * u + 0.1 * t, (i < 5 ? 1 : -1) * 0.22 * Math.abs(Math.sin(a)) + 0.02)); }), (t, u) => (Math.abs(u - 0.5) > 0.4 ? second : main), { thick: 0.0012 });
    b.sheet(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [-1, 0, 1].map((u) => P(k * (0.06 + 0.42 * t) + u * (0.1 + 0.13 * t), -0.1 - 1.02 * t + (u === 0 ? 0.13 * t : 0), 0.05 + 0.08 * Math.sin(t * 5))); }), (t) => (t > 0.85 ? second : main), { thick: 0.0012 });
  }
  b.put(ball(1), main, { at: P(0, 0, 0.1), size: [r * 0.2, r * 0.23, r * 0.17], turn });
}
const lantern = (b, at, r, wood, fire) => b.put(lathe([[0, 0], [0.55, 0], [0.6, 0.12], [0.5, 0.18]]), wood, { at, size: r }).put(lathe([[0.48, 0.16], [0.58, 0.5], [0.58, 0.85], [0.46, 1.15]]), fire, { at, size: r, shine: true }).put(lathe([[0.62, 1.12], [0.5, 1.22], [0.14, 1.5], [0, 1.52]]), wood, { at, size: r }).put(torus(0.16, 0.05, 12).rotateX(Math.PI / 2), wood, { at: [at[0], at[1] + r * 1.62, at[2]], size: r })
  .put(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), wood, { at: [at[0] + r * 0.57, at[1] + r * 0.66, at[2]], size: r }).put(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), wood, { at: [at[0] - r * 0.57, at[1] + r * 0.66, at[2]], size: r }).put(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), wood, { at: [at[0], at[1] + r * 0.66, at[2] + r * 0.57], size: r });

// ---- on its head: 0 is the crown, r about half as wide as the head --------------------------------------------------------------------------
const HATS = {
  leaf(b, r, a, c) { b.put(tube([[0, -0.15, 0], [0, 0.35, 0.02], [0.04, 0.6, 0.02]], 0.055), dark(a, 0.2), { size: r }); for (const [k, s] of [[1, 1], [-1, 0.72]]) b.put(leafGeo(1.05 * s, 0.42 * s), k > 0 ? a : c, { at: [0.04 * r, 0.52 * r, 0.02 * r], size: r, turn: [-0.5, k * 0.5, -k * 0.95] }); },
  bow(b, r, a, c) { bow(b, [0, r * 0.34, r * 0.1], r * 0.85, a, c, [-0.15, 0, 0]); },
  daisies(b, r, a, c) { wreath(b, r, '#6f9a48'); for (let i = 0; i < 9; i++) { const q = (i / 9) * TAU; flower(b, [Math.sin(q) * r * 1.03, r * 0.08, Math.cos(q) * r * 1.03], r * (i % 3 ? 0.27 : 0.34), a, c, [-0.35 * Math.cos(q), q, 0], 8); } },
  acorn(b, r, a, c) { b.put(lathe([[1.08, -0.16], [1.16, -0.06], [1.12, 0.12], [0.86, 0.42], [0.45, 0.62], [0, 0.68]]), (x, y) => ((Math.round(y * 14) + Math.round(Math.atan2(x, 0.3) * 5)) % 2 ? a : light(a, 0.14)), { size: r }).put(torus(1.1, 0.1), c, { size: r, at: [0, -r * 0.1, 0] }).put(tube([[0, 0.62, 0], [0.02, 0.85, 0], [0.13, 1.06, 0.02]], 0.075), c, { size: r }); for (let y = 0; y < 4; y++) for (let i = 0; i < 12 - y * 2; i++) { const q = ((i + (y % 2) * 0.5) / (12 - y * 2)) * TAU, t = 0.2 + y * 0.24, R = 1.14 * Math.cos(t * 1.15), h = 0.66 * Math.sin(t * 1.35); b.put(ball(0.13, 7, 5), y % 2 ? a : light(a, 0.12), { at: [Math.sin(q) * R * r, h * r, Math.cos(q) * R * r], size: [r, r * 0.8, r] }); } },
  bobble(b, r, a, c) { b.put(lathe([[1.1, -0.1], [1.12, 0.2], [1.0, 0.55], [0.7, 0.88], [0.3, 1.04], [0, 1.07]]), (x, y) => (Math.floor(y * 6.5) % 2 === 0 && y > 0.25 ? c : a), { size: r }).put(torus(1.1, 0.17), c, { size: [r, r * 1.3, r], at: [0, -r * 0.02, 0] }); for (let i = 0; i < 26; i++) { const y = 1 - (i / 25) * 2, q = i * 2.4, s = Math.sqrt(1 - y * y); b.put(ball(0.12, 6, 4), i % 3 ? c : a, { at: [s * Math.sin(q) * 0.2 * r, (1.22 + y * 0.2) * r, s * Math.cos(q) * 0.2 * r], size: r }); } },
  bluebells(b, r, a, c) { wreath(b, r, c); for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU, at = [Math.sin(q) * r * 1.02, r * 0.16, Math.cos(q) * r * 1.02]; b.put(lathe([[0.02, 0.1], [0.12, 0.06], [0.15, -0.1], [0.14, -0.2], [0.24, -0.33]], 10), i % 2 ? a : light(a, 0.25), { at, size: r * 1.15, turn: [0.45 * Math.cos(q), 0, -0.45 * Math.sin(q)] }); b.put(leafGeo(0.5, 0.14), c, { at, size: r, turn: [0.3, q + 0.5, 0.4] }); } },
  mushroom(b, r, a, c) { b.put(lathe([[0, -0.1], [0.8, -0.12], [1.35, -0.14], [1.45, -0.05], [1.32, 0.28], [0.95, 0.64], [0.45, 0.84], [0, 0.89]], 30), (x, y) => (y < -0.11 ? c : a), { size: r }); for (const [q, h, s] of [[0.3, 0.45, 0.2], [1.5, 0.3, 0.15], [2.5, 0.5, 0.17], [3.7, 0.28, 0.19], [4.7, 0.48, 0.16], [5.6, 0.25, 0.14], [0, 0.9, 0.16], [1, 0.72, 0.11]]) { const R = h > 0.85 ? 0 : 1.4 * Math.sqrt(Math.max(0, 1 - (h / 0.95) ** 2)); b.put(ball(1, 10, 6), c, { at: [Math.sin(q) * R * 0.97 * r, h * 0.98 * r, Math.cos(q) * R * 0.97 * r], size: s * r }); } },
  straw(b, r, a, c) { b.put(lathe([[0.9, 0.02], [1.35, -0.06], [1.85, -0.1], [1.9, -0.06], [1.4, -0.01], [0.96, 0.06], [0.93, 0.4], [0.8, 0.62], [0.4, 0.7], [0, 0.7]], 34), (x, y, z) => (Math.round(Math.hypot(x, z) * 9 + y * 9) % 2 ? a : light(a, 0.22)), { size: r }).put(lathe([[0.98, 0.06], [0.99, 0.15], [0.98, 0.24]], 30), c, { size: r }); flower(b, [r * 0.72, r * 0.2, r * 0.72], r * 0.3, '#fff6e6', '#f2c043', [0, 0.78, 0]); },
  teacup(b, r, a, c) { b.put(lathe([[0, 0], [0.5, 0], [0.55, 0.05], [0.48, 0.1], [0.72, 0.28], [0.86, 0.56], [0.9, 0.86], [0.86, 0.86], [0.8, 0.56], [0.66, 0.32], [0, 0.24]], 28), (x, y) => (y > 0.8 ? c : y > 0.4 && y < 0.5 ? c : a), { size: r, turn: [0, 0, -0.1] }).put(lathe([[0, 0.72], [0.83, 0.72]], 24), '#a8642c', { size: r, turn: [0, 0, -0.1] }).put(new THREE.TorusGeometry(0.24, 0.06, 7, 16), a, { size: r, at: [r * 0.98, r * 0.4, 0] }).put(lathe([[0, -0.02], [0.9, -0.02], [1.15, 0.07], [1.12, 0.1], [0.85, 0.03], [0, 0.02]], 28), (x, y, z) => (Math.hypot(x, z) > 1.08 ? c : a), { size: r, turn: [0, 0, -0.1] }); },
  twigs(b, r, a, c) { for (const k of [-1, 1]) { const T = (...p) => p.map(([x, y, z]) => [x * k, y, z]); b.put(tube(T([0.35, -0.15, 0], [0.5, 0.45, -0.05], [0.9, 0.95, -0.1], [1.0, 1.5, 0]), 0.085), a, { size: r }).put(tube(T([0.55, 0.55, -0.05], [0.42, 0.9, 0.05], [0.45, 1.2, 0.12]), 0.06), a, { size: r }).put(tube(T([0.85, 0.85, -0.1], [1.25, 1.0, -0.05], [1.45, 1.25, 0]), 0.055), a, { size: r }); for (const [x, y, z] of [[1.0, 1.52, 0.03], [0.45, 1.22, 0.14], [1.46, 1.27, 0.03]]) flower(b, [x * k * r, y * r, z * r], r * 0.24, c, '#fff0b8', [-0.2, k * 0.3, 0]); b.put(leafGeo(0.4, 0.15), '#7fae4c', { at: [k * 0.72 * r, 0.75 * r, 0], size: r, turn: [0, 0, k * 0.9] }); } },
  wizard(b, r, a, c) { b.put(lathe([[0.9, 0.02], [1.5, -0.08], [1.78, -0.02], [1.8, 0.02], [1.4, 0.02], [1.0, 0.1]], 32), a, { size: r }); const rows = []; for (let i = 0; i <= 12; i++) { const t = i / 12, R = 1.02 * (1 - t) ** 0.9 + 0.01, bend = t * t * 0.55; rows.push(Array.from({ length: 21 }, (_, j) => { const q = (j / 20) * TAU; return [(Math.sin(q) * R + bend) * r, (0.05 + t * 1.75 - 0.25 * t ** 4) * r, (-Math.cos(q) * R - bend * 0.5) * r]; })); } b.sheet(rows, (t) => (t < 0.13 ? c : a), { thick: 0.001 }); for (const [q, t, s] of [[0.1, 0.35, 0.17], [1.3, 0.3, 0.12], [-1.1, 0.42, 0.13], [2.6, 0.35, 0.15], [0.7, 0.58, 0.1]]) { const R = 1.02 * (1 - t) ** 0.9 + 0.03, bend = t * t * 0.55; b.put(star(1), c, { at: [(Math.sin(q) * R + bend) * r, (0.05 + t * 1.75) * r, (Math.cos(q) * R - bend * 0.5) * r], size: [s * r, s * r, s * r * 0.3], turn: [-0.45, q, 0], shine: true }); } b.put(star(1), c, { at: [0.56 * r, 1.58 * r, -0.28 * r], size: r * 0.17, shine: true }); },
  star(b, r, a, c) { b.put(torus(1.05, 0.055), a, { size: r, at: [0, r * 0.03, 0] }); for (let i = -3; i <= 3; i++) { const q = i * 0.5, s = [0.42, 0.24, 0.2, 0.15][Math.abs(i)]; b.put(star(1), i % 2 ? a : c, { at: [Math.sin(q) * 1.06 * r, (0.05 + s * 0.85) * r, Math.cos(q) * 1.06 * r], size: s * r, turn: [0, q, 0], shine: i % 2 === 0 }); } },
  moon(b, r, a, c) { b.put(torus(1.05, 0.06), a, { size: r, at: [0, r * 0.03, 0] }).put(crescent(1), a, { at: [0, r * 0.62, r * 0.95], size: r * 0.55, turn: [0, 0, Math.PI / 2], shine: true }); for (const k of [-1, 1]) for (const [q, s] of [[0.55, 0.13], [0.95, 0.1], [1.35, 0.08]]) b.put(ball(1, 10, 8), c, { at: [Math.sin(k * q) * 1.07 * r, (0.08 + s) * r, Math.cos(q) * 1.07 * r], size: s * r, shine: true }); b.put(ball(1, 10, 8), c, { at: [0, r * 0.66, r * 1.0], size: r * 0.13, shine: true }); },
};
function wreath(b, r, green) { b.put(torus(1, 0.075), dark(green, 0.15), { size: r, at: [0, r * 0.02, 0] }); for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU; b.put(leafGeo(0.34, 0.11), i % 2 ? green : light(green, 0.2), { at: [Math.sin(q) * r, r * 0.05, Math.cos(q) * r], size: r, turn: [-0.5, q + 0.9 * (i % 2 ? 1 : -1), 0.3] }); } }

// ---- round its neck ------------------------------------------------------------------------------------------------------------------------
/** ring(a, h, out): the skin at the angle a (0 in front), h from -1 to 1 along the neck, `out` outside it. */
function neckOf(note) {
  const [, , , , tilt] = note.neck, R = note.ring, ct = Math.cos(tilt), st = Math.sin(tilt);
  const far = (a, h) => { const x = ((((a / TAU) % 1) + 1) % 1) * 24, i = Math.floor(x), f = x - i, row = (k) => R[k][i % 24] * (1 - f) + R[k][(i + 1) % 24] * f; return h < 0 ? row(1) * (1 + h) - row(0) * h : row(1) * (1 - h) + row(2) * h; };
  return (a, h = 0, out = 0.005) => { const r = far(a, Math.max(-1, Math.min(1, h))) + out, x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, h * 0.012 * ct - z * st, h * 0.012 * st + z * ct]; };
}
const around = (ring, out, h = 0, n = 32) => Array.from({ length: n + 1 }, (_, i) => ring((i / n) * TAU, h, out));
const NECKS = {
  kerchief(b, N, r, a, c) { const s = r * 0.34 / 0.012, rows = [-1, -0.3, 0.4, 1].map((h) => around(N, 0.006 + 0.0035 * (1 - h * h), h * Math.min(1.1, s))); b.sheet(rows, (t) => (t > 0.1 && t < 0.3 ? c : a)); const tip = []; for (let i = 0; i <= 8; i++) { const t = i / 8, half = 1.05 * (1 - t) + 0.02; tip.push(Array.from({ length: 9 }, (_, j) => { const u = (j / 4 - 1) * half, p = N(u, -1, 0.0085), down = t * r * 1.05; return [p[0] * (1 - t * 0.55), p[1] - down, p[2] + 0.22 * down * (1 - 0.3 * t) + 0.004 * t]; })); } b.sheet(tip, (t, u) => { const e = Math.min(u, 1 - u) * (1 - t); return e < 0.07 ? c : (Math.round(t * 8) + Math.round(u * 8)) % 4 === 0 && t > 0.1 && t < 0.8 ? c : a; }); },
  ribbon(b, N, r, a, c) { b.sheet([-0.7, 0, 0.7].map((h) => around(N, 0.006, h)), (t) => (t === 0.5 ? a : c)); const p = N(0, 0, 0.012); bow(b, p, r * 0.58, a, c, [0.1, 0, 0]); },
  bell(b, N, r, a, c) { b.sheet([-0.6, 0, 0.6].map((h) => around(N, 0.0065, h)), a, { thick: 0.003 }); for (let i = 1; i < 12; i++) b.put(ball(1, 7, 5), c, { at: N((i / 12) * TAU, 0, 0.0075), size: r * 0.045 }); const p = N(0, -0.6, 0.008); p[1] -= r * 0.2; p[2] += r * 0.05; b.put(ball(1, 16, 12), (x, y) => (Math.abs(y + 0.15) < 0.12 ? dark(c, 0.3) : c), { at: p, size: r * 0.22 }).put(ball(1, 8, 6), '#3a2414', { at: [p[0], p[1] - r * 0.12, p[2] + r * 0.16], size: r * 0.05 }).put(new THREE.TorusGeometry(1, 0.3, 6, 12), c, { at: [p[0], p[1] + r * 0.25, p[2]], size: r * 0.06 }); },
  scarf(b, N, r, a, c) { const stripe = (_, u) => (Math.floor(u * 22) % 4 === 0 ? c : a); for (const [h, o] of [[-0.9, 0.013], [0.35, 0.01]]) { const rows = []; for (let i = 0; i <= 8; i++) { const q = (i / 8) * TAU; rows.push(Array.from({ length: 41 }, (_, j) => { const p = N((j / 40) * TAU, h, o + Math.cos(q) * r * 0.13); p[1] += Math.sin(q) * r * 0.17; return p; })); } b.sheet(rows, stripe, { thick: 0.0005 }); } const s = N(0.55, -0.8, 0.02), rows = []; for (let i = 0; i <= 9; i++) { const t = i / 9; rows.push([-1, -0.4, 0.4, 1].map((u) => [s[0] + u * r * 0.17 + 0.1 * r * t, s[1] - t * r * 1.15, s[2] + 0.02 * r + 0.2 * r * Math.sin(t * 2.4) * 0.6])); } b.sheet(rows, (t) => (Math.floor(t * 9) % 4 === 1 || t > 0.95 ? c : a), { thick: 0.004 }); for (let j = -2; j <= 2; j++) b.put(tube([[0, 0, 0], [0.1 * j, -1, 0.1]], 0.16, 3), c, { at: [s[0] + j * r * 0.075 + 0.1 * r, s[1] - r * 1.14, s[2] + r * 0.1], size: r * 0.16 }); },
  beads(b, N, r, a, c) { for (let i = 0; i < 20; i++) { const q = (i / 20) * TAU, f = Math.cos(q) * 0.5 + 0.5, p = N(q, -0.5, 0.006); p[1] -= f * f * r * 0.2; b.put(ball(1, 10, 8), i % 4 === 0 ? c : i % 2 ? a : light(a, 0.2), { at: p, size: r * (i % 4 === 0 ? 0.13 : 0.105) }); } },
  leaves(b, N, r, a, c) { for (let row = 0; row < 2; row++) for (let i = 0; i < 13; i++) { const q = ((i + row * 0.5) / 13) * TAU, p = N(q, row ? 0.5 : -0.2, 0.005 + row * 0.003), g = leafGeo(r * (0.72 - row * 0.14), r * 0.23, { cup: 0.25 }); b.put(g, (i + row) % 2 ? a : c, { at: p, turn: e3(Math.PI - 0.62, q) }); } },
  garland(b, N, r, a, c) { b.put(tube(around(N, 0.005, -0.3, 18).slice(0, -1), r * 0.05, 40), '#6f9a48'); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; flower(b, N(q, -0.3, 0.009), r * (i % 2 ? 0.24 : 0.3), i % 2 ? c : a, i % 2 ? a : '#f2c043', [0.15 * Math.cos(q), q, 0]); } },
  moonstone(b, N, r, a, c) { b.put(tube(around(N, 0.004, -0.2, 20).slice(0, -1), r * 0.035, 40), a); const p = N(0, -0.5, 0.008); p[1] -= r * 0.28; p[2] += r * 0.08; b.put(new THREE.TorusGeometry(1, 0.13, 8, 24), a, { at: p, size: r * 0.23 }).put(ball(1, 16, 12), c, { at: p, size: [r * 0.21, r * 0.21, r * 0.11], shine: true }).put(ball(1, 6, 5), a, { at: [p[0], p[1] + r * 0.27, p[2] - r * 0.02], size: r * 0.06 }); },
  lantern(b, N, r, a, c) { b.sheet([-0.5, 0, 0.5].map((h) => around(N, 0.006, h)), a, { thick: 0.003 }); const p = N(0, -0.5, 0.012); lantern(b, [p[0], p[1] - r * 0.52, p[2] + r * 0.14], r * 0.3, dark(a, 0.1), c); },
  sun(b, N, r, a, c) { b.put(tube(around(N, 0.004, -0.2, 20).slice(0, -1), r * 0.045, 40), a); const p = N(0, -0.5, 0.008); p[1] -= r * 0.34; p[2] += r * 0.1; b.put(new THREE.CylinderGeometry(1, 1, 0.3, 24).rotateX(Math.PI / 2), c, { at: p, size: r * 0.2 }); for (let i = 0; i < 12; i++) b.put(new THREE.ConeGeometry(0.2, i % 2 ? 0.5 : 0.8, 5), i % 2 ? c : a, { at: [p[0] + Math.sin((i / 12) * TAU) * r * 0.3, p[1] + Math.cos((i / 12) * TAU) * r * 0.3, p[2]], size: r * 0.2, turn: [0, 0, (-i / 12) * TAU] }); b.put(ball(1, 12, 8), light(c, 0.4), { at: [p[0], p[1], p[2] + r * 0.03], size: [r * 0.1, r * 0.1, r * 0.05], shine: true }); },
};
/** Turned to lie along the neck: tipped by x, then facing out at the angle q. */
const e3 = (x, q) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), q).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), x))); return [e.x, e.y, e.z]; };

// ---- on its back: 0 is the top of the back, `S` the skin there ---------------------------------------------------------------------------------
function backOf(note) { // over(u, v, out): u -1..1 from side to side, v -1..1 from tail to neck
  const [, by, , br] = note.back, G = note.saddle, mid = note.mid - by;
  return (u, v, out = 0.007) => { const x = (Math.max(-1, Math.min(1, u)) + 1) * 6, y = (Math.max(-1, Math.min(1, v)) + 1) * 3, i = Math.min(11, Math.floor(x)), j = Math.min(5, Math.floor(y)), f = x - i, g = y - j, r = (G[j][i] * (1 - f) + G[j][i + 1] * f) * (1 - g) + (G[j + 1][i] * (1 - f) + G[j + 1][i + 1] * f) * g + out, a = u * 1.35; return [Math.sin(a) * r, mid + Math.cos(a) * r, v * br * 0.85]; };
}
const spread = (S, rows, cols, f) => Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, j) => f(i / rows, j / cols, S)));
const wingsOn = (b, r, two, colour, turn = 0) => { for (const k of [-1, 1]) for (const [l, w, up, out] of two) { const rows = []; for (let i = 0; i <= 12; i++) { const t = i / 12, h = w * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - 0.1 * t); rows.push(Array.from({ length: 9 }, (_, j) => { const u = j / 4 - 1, x = t * l, y = u * h + 0.2 * t * t * l; return [k * (0.12 + x * Math.cos(up) - y * Math.sin(up) * 0.5) * r, (0.05 + x * Math.sin(up) + y * Math.cos(up)) * r, (-0.1 - x * out - 0.12 * u * u * h + turn) * r]; })); } b.sheet(rows, (t, u) => colour(t, u), { thick: 0.0006 }); } };
const BACKS = {
  blanket(b, S, r, a, c) { b.sheet(spread(S, 12, 18, (i, j) => S((j * 2 - 1) * 0.86, (i * 2 - 1) * 0.78, 0.008)), (t, u) => { const e = Math.min(t, 1 - t, (1 - Math.abs(u * 2 - 1)) * 0.8); if (e < 0.06) return c; const k = (Math.floor(t * 3) + Math.floor(u * 6)) % 4; return [a, light(a, 0.35), c, dark(a, 0.25)][k]; }, { thick: 0.004 }); for (let i = 0; i <= 8; i++) for (const k of [-0.88, 0.88]) b.put(ball(1, 6, 5), c, { at: S(k, ((i / 8) * 2 - 1) * 0.74, 0.008), size: r * 0.06 }); },
  satchel(b, S, r, a, c) { b.sheet(Array.from({ length: 3 }, (_, i) => Array.from({ length: 25 }, (_, j) => S((j / 12 - 1) * 1, 0.12 + (i - 1) * 0.13, 0.006))), dark(a, 0.1), { thick: 0.003 }); for (const k of [-1, 1]) { const p = S(k * 0.82, 0.1, 0.02); b.put(new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), a, { at: p, size: [r * 0.3, r * 0.56, r * 0.62], turn: [0, 0, -k * 0.12] }); b.put(leafGeo(0.62, 0.34, { cup: 0.1 }), c, { at: [p[0] + k * r * 0.17, p[1] + r * 0.28, p[2]], size: r, turn: [Math.PI, k > 0 ? Math.PI / 2 : -Math.PI / 2, 0] }).put(ball(1, 8, 6), '#e8c77a', { at: [p[0] + k * r * 0.2, p[1] - r * 0.1, p[2]], size: r * 0.06 }); } },
  books(b, S, r, a, c) { const top = S(0, 0, 0.008), book = (y, w, h, col, q) => { b.put(new THREE.BoxGeometry(1, 1, 1), col, { at: [0, top[1] + y, 0], size: [r * w, r * h, r * w * 0.76], turn: [0, q, 0] }).put(new THREE.BoxGeometry(1, 1, 1), '#f6ead0', { at: [Math.cos(q) * r * 0.02, top[1] + y, -Math.sin(q) * r * 0.02], size: [r * w * 0.97, r * h * 0.72, r * w * 0.79], turn: [0, q, 0] }); }; book(r * 0.1, 1.0, 0.2, a, 0.1); book(r * 0.3, 0.88, 0.18, c, -0.25); book(r * 0.47, 0.74, 0.15, '#c8a04a', 0.3); for (const v of [-0.35, 0.35]) b.sheet([0, 1].map((i) => Array.from({ length: 21 }, (_, j) => { const u = j / 10 - 1, p = S(u, v + i * 0.12, 0.007); if (Math.abs(u) < 0.45) { p[1] = top[1] + r * 0.57; p[0] = u * r * 1.05; } return p; })), '#6a4a30', { thick: 0.002 }); flower(b, [r * 0.1, top[1] + r * 0.58, r * 0.05], r * 0.16, '#f6b8cc', '#f2c043', [-Math.PI / 2, 0, 0]); },
  cape(b, S, r, a, c) { b.sheet(spread(S, 14, 20, (i, j) => { const u = j * 2 - 1, p = S(u * (0.72 + 0.25 * i), 1 - Math.min(1, i * 1.25) * 2, 0.009 + 0.1 * r * i + 0.05 * r * i * Math.sin(u * 9)); if (i > 0.8) { p[2] -= (i - 0.8) * r * 1.5; p[1] -= (i - 0.8) * r * 1.3; } return p; }), (t, u) => (t > 0.93 || u < 0.04 || u > 0.96 ? c : t > 0.8 && t < 0.86 ? c : a), { thick: 0.003 }); b.sheet(Array.from({ length: 5 }, (_, i) => Array.from({ length: 21 }, (_, j) => { const q = S((j / 10 - 1) * 0.85, 0.95, 0.012 + i * 0.03 * r); q[1] += i * 0.05 * r; q[2] += i * 0.05 * r; return q; })), a, { thick: 0.003 }); },
  moss(b, S, r, a, c) { for (let i = 0; i < 46; i++) { const u = Math.sin(i * 2.4) * Math.sqrt(i / 46) * 0.66, v = Math.cos(i * 2.4) * Math.sqrt(i / 46) * 0.75; b.put(ball(1, 7, 5), i % 3 ? a : light(a, 0.2), { at: S(u, v, 0.002), size: r * (0.17 + 0.05 * Math.sin(i * 5)) }); } for (const [u, v, h, s] of [[0.1, 0.2, 0.5, 1], [-0.25, -0.15, 0.36, 0.75], [0.3, -0.4, 0.3, 0.62]]) { const p = S(u, v, 0); b.put(new THREE.CylinderGeometry(0.09, 0.13, 1, 8).translate(0, 0.5, 0), '#fff0d8', { at: p, size: [r * s, r * h, r * s] }).put(lathe([[0, 0], [0.36, -0.03], [0.4, 0.03], [0.28, 0.2], [0, 0.28]], 16), c, { at: [p[0], p[1] + r * h * 0.95, p[2]], size: r * s }); for (const q of [0.3, 2.2, 4.3]) b.put(ball(1, 6, 5), '#fff6e6', { at: [p[0] + Math.sin(q) * 0.24 * r * s, p[1] + r * h * 0.95 + 0.17 * r * s, p[2] + Math.cos(q) * 0.24 * r * s], size: r * s * 0.055 }); } flower(b, S(-0.2, 0.5, 0.02), r * 0.17, '#fdf8ea', '#f2c043', [-1, 0, 0], 7); },
  leafwings(b, S, r, a, c) { wingsOn(b, r, [[1.9, 0.5, 0.62, 0.55], [1.35, 0.4, 0.02, 0.6]], (t, u) => (Math.abs(u - 0.5) < 0.07 || Math.abs((((t * 7 + Math.abs(u - 0.5) * 3) % 1) + 1) % 1 - 0.5) < 0.1 ? c : a)); },
  wings(b, S, r, a, c) { wingsOn(b, r, [[2.2, 0.62, 0.8, 0.5], [1.5, 0.5, 0.05, 0.55]], (t, u) => { const e = Math.min(u, 1 - u) * 2; return e < 0.16 || t > 0.94 ? c : C(a).lerp(C(c), 0.55 * t * (0.5 + 0.5 * Math.sin(t * 9 + u * 5))); }); },
  lamp(b, S, r, a, c) { const s = S(0, -0.35, 0); b.put(tube([[0, 0, 0], [0, 0.9, -0.12], [0, 1.7, -0.05], [0, 1.95, 0.35], [0, 1.82, 0.62]], 0.055, 26), a, { at: s, size: r }); lantern(b, [s[0], s[1] + r * 1.12, s[2] + r * 0.62], r * 0.4, dark(a, 0.1), c); b.sheet([0, 1].map((i) => Array.from({ length: 21 }, (_, j) => S(j / 10 - 1, -0.42 + i * 0.16, 0.006))), a, { thick: 0.003 }); b.put(leafGeo(0.4, 0.15), '#7fae4c', { at: [s[0], s[1] + r * 1.2, s[2] - r * 0.1], size: r, turn: [0, 0, 0.9] }); },
  cloak(b, S, r, a, c) { BACKS.cape(b, S, r, a, c); for (let i = 0; i < 26; i++) { const u = Math.sin(i * 12.9) * 0.78, t = ((i * 0.618) % 1) * 1.55 - 0.85, p = S(u, -t, 0.014 + 0.05 * r * (t + 1) + 0.03 * r * Math.sin(u * 9)), q = u * 1.35; b.put(star(1), i % 4 ? c : '#ffffff', { at: p, size: [1, 1, 0.3].map((v) => v * r * (i % 3 ? 0.055 : 0.1)), turn: e3(-Math.PI / 2 + Math.abs(q) * 0.6, q * 0.9), shine: true }); } },
};

const SOFT = { wings: [0.16, 9], leafwings: [0.12, 5] };
export function makeWorn(part, id, note, [a, c], flat = false) {
  const b = new Bench(), g = new THREE.Group(); let bone;
  if (part === 'hat') { if (!HATS[id]) return null; const [x, y, z, r, tilt] = note.crown; HATS[id](b, r, a, c); g.position.set(x, y, z); g.rotation.x = tilt; bone = 'head'; }
  else if (part === 'neck') { if (!NECKS[id]) return null; const [x, y, z, r] = note.neck; NECKS[id](b, neckOf(note), r, a, c); g.position.set(x, y, z); bone = 'neck'; }
  else { if (!BACKS[id]) return null; const [x, y, z, r] = note.back; BACKS[id](b, backOf(note), r, a, c); g.position.set(x, y, z); bone = 'body'; }
  g.add(b.done(flat));
  if (id === 'lantern' || id === 'lamp') { const r = note[part][3], at = id === 'lamp' ? [0, r * 1.9, 0] : [0, -r * 0.5, note.ring[1][0] + r * 0.2]; g.add(glow(V(...at), r * 7, c, 0.5)); }
  if (['moonstone', 'moon', 'star', 'sun'].includes(id)) { const r = (part === 'hat' ? note.crown : note[part])[3]; g.add(glow(part === 'hat' ? V(0, r * 0.5, r) : V(0, -r * 0.6, note.ring[1][0]), r * 3.4, c, 0.35)); }
  // (soft things flutter: the whole of them, a little)
  return { bone, object: g, flutter: SOFT[id] ?? null };
}

// ---- the small things that keep it company ---------------------------------------------------------------------------------------------------------
const PICTURES = new Map();
function picture(id) {
  if (!PICTURES.has(id)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.translate(32, 32);
    if (id === 'bubbles') { const q = g.createRadialGradient(-6, -8, 4, 0, 0, 28); q.addColorStop(0, 'rgba(255,255,255,.35)'); q.addColorStop(0.75, 'rgba(255,255,255,.1)'); q.addColorStop(0.93, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 28, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-11, -13, 6, 4, -0.7, 0, TAU); g.fill(); }
    else if (id === 'petals') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-26, 6, -18, -26, 0, -20); g.bezierCurveTo(18, -26, 26, 6, 0, 26); g.fill(); g.strokeStyle = 'rgba(160,80,110,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 22); g.lineTo(0, -8); g.stroke(); }
    else if (id === 'stars') { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 7 : 29; g.lineTo(Math.sin(a) * r, Math.cos(a) * r); } g.fill(); }
    else { const q = g.createRadialGradient(0, 0, 0, 0, 0, 30); q.addColorStop(0, '#fff'); q.addColorStop(id === 'snow' ? 0.45 : 0.18, 'rgba(255,255,255,.95)'); q.addColorStop(id === 'snow' ? 0.7 : 0.35, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; PICTURES.set(id, t);
  }
  return PICTURES.get(id);
}
export function makeAura(id, colour, tall = 0.45) {
  const bright = id === 'fireflies' || id === 'stars' || id === 'sparkle', n = id === 'sparkle' ? 22 : id === 'snow' ? 16 : 10, pic = picture(id === 'sparkle' ? 'stars' : id), object = new THREE.Group(), list = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: pic, color: i % 3 === 2 && bright ? '#ffffff' : colour, transparent: true, depthWrite: false, fog: false, toneMapped: !bright, blending: bright ? THREE.AdditiveBlending : THREE.NormalBlending })); m.userData.own = (i * 0.618) % 1; object.add(m); list.push(m); }
  const size = { bubbles: 0.042, petals: 0.034, snow: 0.02, fireflies: 0.05, stars: 0.045, sparkle: 0.05 }[id];
  return { object, /** burst: 0 to 1 through a shower of stars, or null. */ update(t, burst = null) {
    list.forEach((m, i) => {
      const o = m.userData.own, q = i * 2.399 + o; let x, y, z, k = 1, s = size * (0.7 + 0.6 * o);
      if (id === 'sparkle') { object.visible = burst !== null; if (burst === null) return; const f = Math.min(1, Math.max(0, burst * 1.35 - o * 0.35)), r = 0.12 + 0.42 * f ** 0.6; x = Math.sin(q) * r; z = Math.cos(q) * r; y = tall * 0.7 + (0.55 + 0.35 * o) * Math.sin(f * 2.4) * 0.6 - 0.25 * f * f; k = Math.sin(Math.PI * f); m.material.rotation = t * 2 + q; }
      else if (id === 'fireflies' || id === 'stars') { const a = q + t * (0.16 + 0.14 * o) * (i % 2 ? 1 : -1), r = 0.2 + 0.16 * o + 0.03 * Math.sin(t * 0.9 + q); x = Math.sin(a) * r; z = Math.cos(a) * r; y = tall * (0.25 + 0.95 * o) + 0.035 * Math.sin(t * 1.1 + q * 3); k = 0.35 + 0.65 * Math.max(0, Math.sin(t * (1 + o) + q * 5)); if (id === 'stars') m.material.rotation = 0.3 * Math.sin(t + q); }
      else { const up = id === 'bubbles', f = (((t * (0.13 + 0.07 * o) + o * 7.3) % 1) + 1) % 1, r = 0.12 + 0.2 * o; x = Math.sin(q + t * 0.3) * r + 0.03 * Math.sin(t * 2 + q); z = Math.cos(q + t * 0.3) * r; y = (up ? f : 1 - f) * tall * 1.5; k = Math.sin(Math.PI * f) * 0.95; if (id === 'petals') m.material.rotation = t * (i % 2 ? 1 : -1) + q; }
      m.position.set(x, y, z); m.scale.setScalar(s); m.material.opacity = k;
    });
  } };
}
