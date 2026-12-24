// Runs in the same page as take.js. Takes what a place is made of and makes it light enough to stand on the island with
// all the others: turned to the map, set down on the island's ground, thinned where nobody would see the difference, and
// with its shade and its lamplight painted in (so forty lanterns cost nothing). Two weights: near, and far.
import * as THREE from 'three';
import { MeshoptSimplifier as Thin } from '/tools/island/node_modules/meshoptimizer/meshopt_simplifier.module.js';
import { MeshBVH } from '/tools/island/node_modules/three-mesh-bvh/build/index.module.js';
import { coreOf, read, rng } from './land.js';
import { at } from '/world/src/island/plan.js';
import { pack } from '/world/src/island/crate.js';
import { HALF, SIDE } from './size.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** A place's own ground, seen the way the island lies: heights, soil colours, and where grass may grow. */
export function inset(T, p) {
  const c = Math.cos(p.turn ?? 0), s = Math.sin(p.turn ?? 0), y = new Float32Array(SIDE * SIDE), soil = new Uint8Array(SIDE * SIDE * 3), lawn = new Uint8Array(SIDE * SIDE), col = new THREE.Color();
  for (let j = 0, k = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, k++) {
    const X = (i / (SIDE - 1)) * HALF * 2 - HALF, Z = (j / (SIDE - 1)) * HALF * 2 - HALF, x = X * c - Z * s, z = X * s + Z * c;
    y[k] = T.w.ground(x, z);
    T.soil(x, z, col);
    const g = col.convertLinearToSRGB();
    soil[k * 3] = clamp(g.r) * 255; soil[k * 3 + 1] = clamp(g.g) * 255; soil[k * 3 + 2] = clamp(g.b) * 255;
    lawn[k] = T.lawn(x, z) ? 255 : 0;
  }
  return { size: SIDE, half: HALF, y, soil, lawn };
}

// ---- small tools for lists of corners -----------------------------------------------------------------------------------
/** Corners that are the same in every way become one. `keys`: whole numbers, `k` for each corner. */
function weld(keys, k, n) {
  const size = 1 << Math.ceil(Math.log2(n * 2 + 2)), table = new Int32Array(size).fill(-1), to = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    for (let j = 0; j < k; j++) h = Math.imul(h ^ keys[i * k + j], 16777619);
    h ^= h >>> 15;
    for (let q = h & (size - 1); ; q = (q + 1) & (size - 1)) {
      const o = table[q];
      if (o < 0) { table[q] = i; to[i] = i; break; }
      let same = true;
      for (let j = 0; j < k && same; j++) same = keys[o * k + j] === keys[i * k + j];
      if (same) { to[i] = o; break; }
    }
  }
  return to;
}
/** A mesh as one list of numbers a corner: place 0-2, normal 3-5, picture 6-7, colour 8-10, shade 11, lamplight 12-14. */
const W = 15;
function compact(m) {
  const to = new Int32Array(m.v.length / W).fill(-1), idx = new Uint32Array(m.i.length);
  let n = 0;
  for (let k = 0; k < m.i.length; k++) { const a = m.i[k]; if (to[a] < 0) to[a] = n++; idx[k] = to[a]; }
  const v = new Float32Array(n * W);
  for (let a = 0; a < to.length; a++) if (to[a] >= 0) v.set(m.v.subarray(a * W, a * W + W), to[a] * W);
  return { ...m, v, i: idx };
}
function thin(m, error, count = 0, weights = [0.03, 0.03, 0.03, 0.1, 0.1, 0.04, 0.04, 0.04, 0.05, 0.03, 0.03, 0.03], flags = ['ErrorAbsolute']) {
  if (m.i.length < 12) return m;
  const n = m.v.length / W, P = new Float32Array(n * 3), A = new Float32Array(n * 12);
  for (let a = 0; a < n; a++) { for (let j = 0; j < 3; j++) P[a * 3 + j] = m.v[a * W + j]; for (let j = 0; j < 12; j++) A[a * 12 + j] = m.v[a * W + 3 + j]; }
  const [i] = Thin.simplifyWithAttributes(m.i, P, 3, A, 12, weights, null, count, error, flags);
  return compact({ ...m, i });
}
/** Long edges cut in half, so shade and lamplight have corners to live on. */
function finer(m, most) {
  for (let round = 0; round < 6; round++) {
    const v = [], n = m.v.length / W, mid = new Map(), out = [], P = m.v;
    const cut = (a, b) => {
      if (Math.hypot(P[a * W] - P[b * W], P[a * W + 1] - P[b * W + 1], P[a * W + 2] - P[b * W + 2]) <= most) return -1;
      const k = a < b ? a * n + b : b * n + a;
      if (!mid.has(k)) {
        mid.set(k, n + v.length / W);
        const at = Array.from({ length: W }, (_, j) => (P[a * W + j] + P[b * W + j]) / 2), l = Math.hypot(at[3], at[4], at[5]) || 1;
        at[3] /= l; at[4] /= l; at[5] /= l;
        v.push(...at);
      }
      return mid.get(k);
    };
    for (let t = 0; t < m.i.length; t += 3) {
      const [a, b, c] = [m.i[t], m.i[t + 1], m.i[t + 2]], ab = cut(a, b), bc = cut(b, c), ca = cut(c, a), k = (ab >= 0) + (bc >= 0) + (ca >= 0);
      if (!k) out.push(a, b, c);
      else if (k === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (k === 1) { if (ab >= 0) out.push(a, ab, c, ab, b, c); else if (bc >= 0) out.push(a, b, bc, a, bc, c); else out.push(a, b, ca, ca, b, c); }
      else if (ab < 0) out.push(c, ca, bc, ca, a, b, ca, b, bc);
      else if (bc < 0) out.push(a, ab, ca, ab, b, c, ab, c, ca);
      else out.push(b, bc, ab, bc, c, a, bc, a, ab);
    }
    if (!v.length) break;
    const all = new Float32Array(m.v.length + v.length);
    all.set(m.v); all.set(v, m.v.length);
    m = { ...m, v: all, i: Uint32Array.from(out) };
  }
  return m;
}
/**
 * Shade, evened out over a hand's breadth or two. Where few corners are left, a stone's one corner in the dark of its joint
 * would darken the whole stone; so every corner takes most of its shade from the most open one close by.
 */
function even(m, wide = 0.32) {
  if (m.glowing) return m;
  const v = m.v.slice(), open = new Map(), cells = (a, tell) => { for (let k = 0; k < 8; k++) tell((Math.imul(Math.floor(v[a] / wide + (k & 1) * 0.5), 73856093) ^ Math.imul(Math.floor(v[a + 1] / wide + ((k >> 1) & 1) * 0.5), 19349663) ^ Math.imul(Math.floor(v[a + 2] / wide + (k >> 2) * 0.5), 83492791)) * 8 + k); };
  for (let a = 0; a < v.length; a += W) cells(a, (key) => { if (!(open.get(key) >= m.v[a + 11])) open.set(key, m.v[a + 11]); });
  for (let a = 0; a < v.length; a += W) { let most = 0; cells(a, (key) => { most = Math.max(most, open.get(key)); }); v[a + 11] = m.v[a + 11] * 0.2 + most * 0.8; }
  return { ...m, v };
}
const triangles = (list) => Math.round(list.reduce((s, m) => s + m.i.length, 0) / 3);

/**
 * Sets the place down and thins it.
 * `heights`: the island's ground (land.js's grid); `layer`: { picture name: [which stack, which sheet] }.
 */
export async function stand({ T, p, heights, layer, seed = 1, rays = 26 }) {
  await Thin.ready;
  const [cx, cz] = at(...p.pin), c = Math.cos(-(p.turn ?? 0)), s = Math.sin(-(p.turn ?? 0)), r = rng(seed + 5);
  const turn = (a, o = 0) => { const x = a[o], z = a[o + 2]; a[o] = x * c - z * s; a[o + 2] = x * s + z * c; };
  const own = (x, z) => T.w.ground(x * c + z * s, -x * s + z * c), isle = (x, z) => read(heights, cx + x, cz + z) - p.y;
  // (on its own ground a place stands exactly as it was built; only out where the island's takes over is a thing moved)
  const settle = (x, z) => { const k = clamp((1 - coreOf(p, cx + x, cz + z)) * 8); return k && (isle(x, z) - own(x, z)) * k; };
  const [rx, rz, dz = 0] = p.core, reach = (x, z) => Math.hypot(x / rx, (z - dz) / rz), KEEP = p.keep ?? 1.55;

  // ---- solids: turned, set down, welded -------------------------------------------------------------------------------------
  const parts = [], said = { was: 0, kept: 0 };
  for (const S of T.solids) {
    const n = S.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let a = 0; a < n; a++) { turn(S.pos, a * 3); turn(S.nor, a * 3); for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], S.pos[a * 3 + j]); hi[j] = Math.max(hi[j], S.pos[a * 3 + j]); } }
    said.was += S.idx.length / 3;
    const mx = (lo[0] + hi[0]) / 2, mz = (lo[2] + hi[2]) / 2, big = Math.max(hi[0] - lo[0], hi[2] - lo[2]);
    if (!Number.isFinite(big + lo[1] + hi[1])) { console.error(`left out: a shape with no place (${n} corners, ${S.pic ?? 'plain'}, ${S.col.slice(0, 3).map((c) => c.toFixed(2))})`); continue; }
    if (big < 5 && reach(mx, mz) > KEEP) continue;
    // (a thing moves as one, so nothing upright leans; only what runs along the ground follows it)
    const lift = big < 3.2 ? settle(mx, mz) : null, size = Math.hypot(big, hi[1] - lo[1]);
    const v = new Float32Array(n * W), q = new Int32Array(n * 11);
    let u0 = 1e9, v0 = 1e9;
    for (let a = 0; a < n; a++) { u0 = Math.min(u0, S.uv[a * 2]); v0 = Math.min(v0, S.uv[a * 2 + 1]); }
    u0 = Math.floor(u0 + 0.001); v0 = Math.floor(v0 + 0.001);
    for (let a = 0; a < n; a++) {
      const o = a * W, x = S.pos[a * 3], z = S.pos[a * 3 + 2];
      v[o] = x; v[o + 1] = S.pos[a * 3 + 1] + (lift ?? settle(x, z)); v[o + 2] = z;
      for (let j = 0; j < 3; j++) { v[o + 3 + j] = S.nor[a * 3 + j]; v[o + 8 + j] = S.col[a * 3 + j]; }
      v[o + 6] = S.uv[a * 2] - u0; v[o + 7] = S.uv[a * 2 + 1] - v0; v[o + 11] = 1;
      const K = a * 11;
      for (let j = 0; j < 3; j++) { q[K + j] = Math.round(v[o + j] * 5000); q[K + 3 + j] = Math.round(v[o + 3 + j] * 40); q[K + 8 + j] = Math.round(v[o + 8 + j] * 90); }
      q[K + 6] = Math.round(v[o + 6] * 800); q[K + 7] = Math.round(v[o + 7] * 800);
    }
    const to = weld(q, 11, n), i = [];
    for (let k = 0; k < S.idx.length; k += 3) {
      const a = to[S.idx[k]], b = to[S.idx[k + 1]], d = to[S.idx[k + 2]];
      if (a === b || b === d || d === a) continue;
      if (big >= 5 && reach((v[a * W] + v[b * W] + v[d * W]) / 3, (v[a * W + 2] + v[b * W + 2] + v[d * W + 2]) / 3) > KEEP * 1.06) continue;
      i.push(a, b, d);
    }
    if (!i.length) continue;
    const emit = Math.max(...S.emit), glowing = S.glow || emit > 0.25;
    let m = compact({ v, i: Uint32Array.from(i), size, sheet: S.pic ? layer[S.pic] ?? null : null, rough: S.rough, metal: S.metal, glow: S.glow ? 1 : emit < 1 ? emit * (0.35 + 0.65 * emit) : 1, two: S.two, clear: S.clear, pass: S.pass, glowing });
    // (what shines a little shines in its own colour, not in the colour of its paint)
    if (emit > 0.03 && !S.glow) for (let a = 0, k = clamp(emit * 1.8) * (emit < 1 ? 0.55 : 0.2); a < m.v.length; a += W) { const pale = Math.max(m.v[a + 8], m.v[a + 9], m.v[a + 10]); for (let j = 0; j < 3; j++) m.v[a + 8 + j] = Math.max(m.v[a + 8 + j], S.emit[j] * 0.8) * (1 - k) + (S.emit[j] / emit) * pale * k; }
    m = thin(m, clamp(size * 0.03, size < 0.2 ? 0.0035 : 0.001, 0.006));
    parts.push(m);
  }

  // ---- shade and lamplight, worked out by looking about from every corner --------------------------------------------------------
  const lamps = T.lights.map((l) => { const a = [...l.at]; turn(a); a[1] += isle(a[0], a[2]) - own(a[0], a[2]); return { at: a, color: l.color, power: l.power, reach: l.reach || 8 }; }).filter((l) => reach(l.at[0], l.at[2]) < KEEP);
  const near = parts.map((m) => (m.size > 0.9 ? finer(m, 0.75) : m)), blockers = near.filter((m) => !m.glowing && m.clear > 0.6);
  const H = 72, step = 0.5, P = [], I = [];
  for (const m of blockers) { const base = P.length / 3; for (let a = 0; a < m.v.length; a += W) P.push(m.v[a], m.v[a + 1], m.v[a + 2]); for (const k of m.i) I.push(k + base); }
  { const base = P.length / 3; for (let j = 0; j <= H; j++) for (let i = 0; i <= H; i++) { const x = (i - H / 2) * step, z = (j - H / 2) * step; P.push(x, isle(x, z) - 0.02, z); } for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) { const a = base + j * (H + 1) + i; I.push(a, a + H + 1, a + 1, a + 1, a + H + 1, a + H + 2); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1));
  const tree = new MeshBVH(g), ray = new THREE.Ray(), dirs = [], n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), FAR = 1.7;
  for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, a = i * 2.39996323; dirs.push([Math.cos(a) * Math.sqrt(u), Math.sin(a) * Math.sqrt(u), Math.sqrt(1 - u)]); }
  /** How open a spot is (1 open, 0 shut in) and what the lamps give it. */
  const look = (x, y, z, nx, ny, nz, out, soft = 0) => {
    n.set(nx, ny, nz);
    if (n.lengthSq() < 0.5) n.set(0, 1, 0);
    t.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(); b.crossVectors(n, t);
    o.set(x, y, z).addScaledVector(n, 0.018);
    let shut = 0;
    if (!soft) {
      const spin = r() * 6.283, cs = Math.cos(spin), sn = Math.sin(spin);
      for (const [e, f, h] of dirs) {
        d.copy(n).multiplyScalar(h).addScaledVector(t, e * cs - f * sn).addScaledVector(b, e * sn + f * cs);
        ray.origin.copy(o); ray.direction.copy(d);
        const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, FAR);
        if (hit) shut += (1 - hit.distance / FAR) ** 1.4;
      }
    }
    out[0] = 1 - shut / rays; out[1] = out[2] = out[3] = 0;
    for (const l of lamps) {
      d.set(l.at[0], l.at[1], l.at[2]).sub(o);
      const far = d.length();
      if (far > l.reach) continue;
      d.divideScalar(far || 1);
      const face = soft ? 0.55 + 0.45 * d.dot(n) : Math.max(0, d.dot(n) * 0.9 + 0.1);
      if (face <= 0) continue;
      ray.origin.copy(o); ray.direction.copy(d);
      const hit = far > 0.16 ? tree.raycastFirst(ray, THREE.DoubleSide, 0, far - 0.13) : null;
      const k = (l.power * face * (1 - (far / l.reach) ** 4) ** 2) / Math.max(far * far, 0.02) / Math.PI * (hit ? 0.12 : 1);
      for (let j = 0; j < 3; j++) out[1 + j] += l.color[j] * k;
    }
    return out;
  };
  const seen = [0, 0, 0, 0];
  for (const m of near) for (let a = 0; a < m.v.length; a += W) {
    if (m.glowing) continue;
    look(m.v[a], m.v[a + 1], m.v[a + 2], m.v[a + 3], m.v[a + 4], m.v[a + 5], seen);
    m.v.set(seen, a + 11);
  }
  const close = near.map((m) => (m.size > 0.9 ? thin(m, m.size < 2.8 ? 0.0012 : 0.004) : m)); // (a small thing keeps what lies on it: a dial on its plate, boards on their table)

  // ---- the far weight: big shapes only, in few corners -------------------------------------------------------------------------------
  const far = close.filter((m) => m.size > 0.3 || m.glowing).map((m) => thin(even(m), 0.055, 0, [0.02, 0.02, 0.02, 0.01, 0.01, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05], ['ErrorAbsolute', 'Prune'])).filter((m) => m.i.length);

  // ---- the walker's weight: what can be stood on or bumped into, as bare shapes, up to a little over a head --------------------------------
  const walk = { pos: [], idx: [] };
  for (const m of close) {
    // (cups, books and pebbles are left out: nobody walks on those)
    if (m.pass || m.glowing || m.clear < 0.6 || m.size < 0.55) continue;
    const n = m.v.length / W, q = new Int32Array(n * 3), P = new Float32Array(n * 3);
    for (let a = 0; a < n; a++) for (let j = 0; j < 3; j++) { P[a * 3 + j] = m.v[a * W + j]; q[a * 3 + j] = Math.round(P[a * 3 + j] * 500); }
    const to = weld(q, 3, n), i = [];
    for (let k = 0; k < m.i.length; k += 3) {
      const a = to[m.i[k]], b1 = to[m.i[k + 1]], e = to[m.i[k + 2]];
      if (a === b1 || b1 === e || e === a) continue;
      if (Math.min(P[a * 3 + 1], P[b1 * 3 + 1], P[e * 3 + 1]) - isle((P[a * 3] + P[b1 * 3] + P[e * 3]) / 3, (P[a * 3 + 2] + P[b1 * 3 + 2] + P[e * 3 + 2]) / 3) > 2.7) continue;
      i.push(a, b1, e);
    }
    // (each piece by itself: what is smaller than a footstool is left out, what is smaller than a chair is roughly itself)
    const up = Int32Array.from({ length: n }, (_, a) => a), top = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, pieces = new Map();
    for (let k = 0; k < i.length; k += 3) { const a = top(i[k]); up[top(i[k + 1])] = a; up[top(i[k + 2])] = a; }
    for (let k = 0; k < i.length; k += 3) { const a = top(i[k]); if (!pieces.has(a)) pieces.set(a, []); pieces.get(a).push(i[k], i[k + 1], i[k + 2]); }
    for (const own of pieces.values()) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const a of own) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], P[a * 3 + j]); hi[j] = Math.max(hi[j], P[a * 3 + j]); }
      const big = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      if (big < 0.42 || (big < 1.3 && hi[1] - isle((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2) < 0.12)) continue;
      // (a carved or knobbly thing first has its corners gathered on a coarse grid)
      let list = own;
      if (big < 2.6 && own.length > 180) {
        const cell = clamp(big * 0.075, 0.05, 0.13), at3 = new Map(), to3 = new Map();
        for (const a of new Set(own)) { const key = `${Math.round(P[a * 3] / cell)},${Math.round(P[a * 3 + 1] / cell)},${Math.round(P[a * 3 + 2] / cell)}`; if (!at3.has(key)) at3.set(key, a); to3.set(a, at3.get(key)); }
        list = [];
        for (let k = 0; k < own.length; k += 3) { const [a, b1, e] = [to3.get(own[k]), to3.get(own[k + 1]), to3.get(own[k + 2])]; if (a !== b1 && b1 !== e && e !== a) list.push(a, b1, e); }
      }
      if (!list.length) continue;
      const [few] = Thin.simplify(Uint32Array.from(list), P, 3, Math.min(list.length, big < 1.3 ? 40 * 3 : big < 2.6 ? 100 * 3 : 0), big < 1.3 ? big * 0.12 : big < 2.6 ? 0.09 : 0.045, ['ErrorAbsolute', 'Prune']), at2 = new Map();
      for (const a of few) { if (!at2.has(a)) { at2.set(a, walk.pos.length / 3); walk.pos.push(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); } walk.idx.push(at2.get(a)); }
    }
  }

  // ---- cards --------------------------------------------------------------------------------------------------------------------------
  const cards = [];
  for (const deck of T.cards) for (const q of deck.quads) {
    turn(q.foot); turn(q.up); turn(q.side); turn(q.n);
    if (reach(q.foot[0], q.foot[2]) > KEEP) continue;
    q.foot[1] += isle(q.foot[0], q.foot[2]) - own(q.foot[0], q.foot[2]);
    const mid = q.foot.map((x, j) => x + q.up[j] / 2);
    look(...mid, ...q.n, seen, 1);
    cards.push({ ...q, sheet: layer[deck.pic]?.[1] ?? 0, lamp: seen.slice(1), size: Math.max(Math.hypot(...q.up), Math.hypot(...q.side)) });
  }
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  // (in a far wood a few big leaves stand for many small ones)
  const some = cards.filter((q) => q.size > 0.16), few = Math.ceil(some.length / 5), tiny = cards.filter((q) => q.size <= 0.16 && q.size > 0.05), specks = Math.ceil(tiny.length / 14);
  const grow = (list, k, by) => list.slice(0, k).map((q) => ({ ...q, foot: q.foot.map((x, j) => x + (q.up[j] * (1 - by)) / 2), up: q.up.map((x) => x * by), side: q.side.map((x) => x * by) }));
  const farCards = [...grow(some, few, 2.05), ...grow(tiny, specks, 3)];

  // ---- water, falls, glows, trees -----------------------------------------------------------------------------------------------------------
  const water = T.log.water.map(({ mesh, y, ...k }) => {
    mesh.updateWorldMatrix(true, false);
    const G = mesh.geometry, Q = G.attributes.position, pos = [];
    for (let a = 0; a < Q.count; a++) { t.fromBufferAttribute(Q, a).applyMatrix4(mesh.matrixWorld); const e = t.toArray(); turn(e); pos.push(+e[0].toFixed(3), +e[2].toFixed(3)); }
    return { y: mesh.position.y, pos, idx: [...G.index.array], ...k };
  });
  const move = (a) => { const e = [...a]; turn(e); return e.map((x) => +x.toFixed(3)); }, dir = (a) => { const e = [...a]; turn(e); return e; };
  const note = {
    water,
    falls: T.log.falls.map((f) => ({ ...f, points: f.points.map((q) => move(Array.isArray(q) ? q : q.toArray())), side: dir(f.side) })),
    foams: T.log.foams.map((f) => ({ at: move(Array.isArray(f.at) ? f.at : f.at.toArray()), size: f.size })),
    lamps: lamps.map((l) => ({ ...l, at: l.at.map((x) => +x.toFixed(3)) })),
    glows: T.glows.map((q) => { const a = [...q.at]; turn(a); a[1] += isle(a[0], a[2]) - own(a[0], a[2]); return { ...q, at: a.map((x) => +x.toFixed(3)) }; }).filter((q) => reach(q.at[0], q.at[2]) < KEEP),
    frames: T.frames.map((q) => { const a = move(q.at); a[1] = +(a[1] + isle(a[0], a[2]) - own(a[0], a[2])).toFixed(3); return { ...q, at: a, size: q.size.map((x) => +x.toFixed(3)), face: q.face ? dir(q.face).map((x) => +x.toFixed(4)) : null }; }),
    dust: T.log.dust.map((q) => ({ box: q.box.map((e) => move(e)), count: q.count ?? 120, color: q.color ?? '#ffd98a', size: q.size ?? 0.022, drift: q.drift ?? 0.25 })),
    trees: T.log.trees.map((q) => { const a = move([q.x, 0, q.z]); return { ...q, x: a[0], z: a[2], y: q.y === undefined ? null : q.y }; }).filter((q) => reach(q.x, q.z) < 1.02),
  };

  // ---- where something stands, so nothing is planted through it ---------------------------------------------------------------------------------
  const full = new Uint8Array(SIDE * SIDE);
  for (const m of close) for (let k = 0; k < m.i.length; k += 3) {
    const a = m.i[k] * W, b2 = m.i[k + 1] * W, e = m.i[k + 2] * W, v = m.v, xs = [v[a], v[b2], v[e]], zs = [v[a + 2], v[b2 + 2], v[e + 2]], low = Math.min(v[a + 1], v[b2 + 1], v[e + 1]);
    const mx = (xs[0] + xs[1] + xs[2]) / 3, mz = (zs[0] + zs[1] + zs[2]) / 3;
    if (low - isle(mx, mz) > 1.9 || Math.max(v[a + 1], v[b2 + 1], v[e + 1]) - isle(mx, mz) < 0.03) continue;
    const to = (x) => ((x + HALF) / (HALF * 2)) * (SIDE - 1);
    for (let j = Math.max(0, Math.floor(to(Math.min(...zs)))); j <= Math.min(SIDE - 1, Math.ceil(to(Math.max(...zs)))); j++) for (let i = Math.max(0, Math.floor(to(Math.min(...xs)))); i <= Math.min(SIDE - 1, Math.ceil(to(Math.max(...xs)))); i++) full[j * SIDE + i] = 1;
  }

  // ---- lamplight on the ground --------------------------------------------------------------------------------------------------------------------
  const G2 = 81, lit = new Float32Array(G2 * G2 * 4);
  for (let j = 0; j < G2; j++) for (let i = 0; i < G2; i++) { const x = (i / (G2 - 1)) * HALF * 2 - HALF, z = (j / (G2 - 1)) * HALF * 2 - HALF; if (reach(x, z) > KEEP * 1.3) { lit[(j * G2 + i) * 4] = 1; continue; } look(x, isle(x, z) + 0.02, z, 0, 1, 0, seen); lit.set(seen, (j * G2 + i) * 4); }

  said.kept = triangles(close);
  return {
    near: pack({ ...solids(close), ...leaves(cards) }, note), far: { solids: solids(far), leaves: leaves(farCards) }, note, full, lit,
    walk: pack({ pos: [Int16Array.from(walk.pos, (x) => Math.round(clamp(x, -31.9, 31.9) * 1024)), 3], idx: [walk.pos.length / 3 > 65535 ? Uint32Array.from(walk.idx) : Uint16Array.from(walk.idx), 1] }),
    said: { ...said, was: Math.round(said.was), near: triangles(close), nearCorners: close.reduce((q, m) => q + m.v.length / W, 0), far: triangles(far), farCorners: far.reduce((q, m) => q + m.v.length / W, 0), walk: walk.idx.length / 3, cards: cards.length, farCards: farCards.length, lamps: lamps.length, trees: note.trees.length },
  };
}

// ---- the lists the island reads (world/src/island/places.js knows this order) ----------------------------------------------------------------------------
const byte = (x) => Math.round(clamp(x) * 255), small = (x) => Math.round(clamp(x, -1, 1) * 127);
/** Colours are kept as square roots, up to 1.6 for paint and 4 for lamplight. */
const paint = (x) => byte(Math.sqrt(Math.max(0, x) / 1.6)), lamp = (x) => byte(Math.sqrt(Math.max(0, x) / 4));
function solids(list) {
  const n = list.reduce((k, m) => k + m.v.length / W, 0), count = list.reduce((k, m) => k + m.i.length, 0);
  const pos = new Int16Array(n * 3), nor = new Int8Array(n * 3), uv = new Int16Array(n * 2), col = new Uint8Array(n * 4), lit = new Uint8Array(n * 3), kind = new Uint8Array(n * 4), idx = n > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  let v = 0, i = 0;
  for (const m of list) {
    let most = 0;
    for (let a = 0; a < m.v.length; a += W) most = Math.max(most, Math.abs(m.v[a + 6]), Math.abs(m.v[a + 7]));
    const wide = most > 3.99, k = wide ? 1000 : 8000, stack = m.sheet ? m.sheet[0] : 0, sheet = m.sheet ? m.sheet[1] : 255;
    for (const q of m.i) idx[i++] = q + v;
    for (let a = 0; a < m.v.length; a += W, v++) {
      for (let j = 0; j < 3; j++) { pos[v * 3 + j] = Math.round(clamp(m.v[a + j], -31.9, 31.9) * 1024); nor[v * 3 + j] = small(m.v[a + 3 + j]); col[v * 4 + j] = paint(m.v[a + 8 + j]); lit[v * 3 + j] = lamp(m.v[a + 12 + j]); }
      col[v * 4 + 3] = byte(m.v[a + 11]);
      uv[v * 2] = clamp(m.v[a + 6] * k, -32767, 32767); uv[v * 2 + 1] = clamp(m.v[a + 7] * k, -32767, 32767);
      kind.set([sheet, stack | (wide ? 2 : 0), byte(m.rough), m.glow > 0.02 ? 128 + Math.round(m.glow * 127) : Math.round(m.metal * 100)], v * 4);
    }
  }
  return { pos: [pos, 3], nor: [nor, 3], uv: [uv, 2], col: [col, 4], lit: [lit, 3], kind: [kind, 4], idx: [idx, 1] };
}
function leaves(list) {
  const n = list.length, foot = new Int16Array(n * 3), up = new Int16Array(n * 3), side = new Int16Array(n * 3), face = new Int8Array(n * 3), tint = new Uint8Array(n * 3), glow = new Uint8Array(n * 3), leaf = new Uint8Array(n * 3);
  list.forEach((q, i) => {
    for (let j = 0; j < 3; j++) { foot[i * 3 + j] = Math.round(clamp(q.foot[j], -31.9, 31.9) * 1024); up[i * 3 + j] = Math.round(clamp(q.up[j], -3.9, 3.9) * 8192); side[i * 3 + j] = Math.round(clamp(q.side[j], -3.9, 3.9) * 8192); face[i * 3 + j] = small(q.n[j]); tint[i * 3 + j] = paint(q.tint[j]); glow[i * 3 + j] = lamp(q.lamp[j]); }
    leaf.set([q.sheet, byte(q.v[0]), byte(q.v[1])], i * 3);
  });
  return { foot, up, side, face, tint, glow, leaf };
}
