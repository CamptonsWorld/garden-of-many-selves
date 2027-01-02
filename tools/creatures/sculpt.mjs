// A small sculptor's bench: a creature is built from soft shapes that melt into one another (a distance field), its skin is
// drawn over them, painted, given a coat of short tufts, and fastened to its bones. Used by bake.mjs.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => a.map((v) => v * k);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** 0 below a, 1 above b (or the other way about), softly. */
export const step = (a, b, x) => ease((x - a) / (b - a));
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const mix = (a, b, k) => [0, 1, 2].map((i) => lerp(a[i], b[i], clamp(k)));
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Soft noise in space, 0 to 1. */
export function noise(p, k = 1) {
  const q = mul(p, k), i = q.map(Math.floor), f = q.map((v, j) => ease(v - i[j])); let s = 0;
  for (let c = 0; c < 8; c++) { const o = [c & 1, (c >> 1) & 1, c >> 2]; s += hash(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((w, b, j) => w * (b ? f[j] : 1 - f[j]), 1); }
  return s;
}

export class Clay {
  parts = []; bones = []; extra = [];
  bone(name, at, parent = null) { this.bones.push({ name, at, parent: parent === null ? -1 : this.id(parent) }); return name; }
  id(name) { const i = this.bones.findIndex((b) => b.name === name); if (i < 0) throw Error('no bone ' + name); return i; }
  /** A limb from a to b, ra thick at one end and rb at the other. wide: how broad it is for its depth. k: how softly it melts into the rest. */
  limb(bone, a, b, ra, rb, { k = 0.03, wide = 1, cut = false } = {}) { this.parts.push({ t: 0, bone: this.id(bone), a, b, ra, rb, k, wide, cut, d: sub([b[0] / wide, b[1], b[2]], [a[0] / wide, a[1], a[2]]) }); return this; }
  /** An egg. tip: how far it is tipped forward (turned about x). */
  egg(bone, c, r, { k = 0.03, tip = 0, cut = false } = {}) { this.parts.push({ t: 1, bone: this.id(bone), c, r, k, cs: Math.cos(tip), sn: Math.sin(tip), cut }); return this; }
  one(s, p) {
    if (s.t === 0) {
      const x = (p[0] - s.a[0]) / s.wide, y = p[1] - s.a[1], z = p[2] - s.a[2], d = s.d, t = clamp((x * d[0] + y * d[1] + z * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]));
      return (Math.hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - lerp(s.ra, s.rb, t)) * Math.min(1, (1 + s.wide) / 2);
    }
    const x = p[0] - s.c[0], v = p[1] - s.c[1], w = p[2] - s.c[2], y = v * s.cs + w * s.sn, z = -v * s.sn + w * s.cs, [a, b, c] = s.r;
    const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
    return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }
  at(p) {
    let d = 9;
    for (const s of this.parts) {
      const e = this.one(s, p);
      if (s.cut) { const h = Math.max(s.k - Math.abs(d + e), 0) / s.k; d = Math.max(d, -e) + h * h * s.k * 0.25; } else { const h = Math.max(s.k - Math.abs(d - e), 0) / s.k; d = Math.min(d, e) - h * h * s.k * 0.25; }
    }
    return this.floor === undefined ? d : Math.max(d, this.floor - p[1]);
  }
  normal(p, e = 0.0015) { return unit([this.at([p[0] + e, p[1], p[2]]) - this.at([p[0] - e, p[1], p[2]]), this.at([p[0], p[1] + e, p[2]]) - this.at([p[0], p[1] - e, p[2]]), this.at([p[0], p[1], p[2] + e]) - this.at([p[0], p[1], p[2] - e])]); }
  weights(p, soft) {
    const best = new Map(); for (const s of this.parts) if (!s.cut) { const d = this.one(s, p); if (d < (best.get(s.bone) ?? 9)) best.set(s.bone, d); }
    const list = [...best].sort((a, b) => a[1] - b[1]).slice(0, 4), low = list[0][1], w = list.map(([b, d]) => [b, Math.exp(-(d - low) / soft)]).filter(([, v]) => v > 0.02), sum = w.reduce((s, [, v]) => s + v, 0);
    return w.map(([b, v]) => [b, v / sum]);
  }
  /** How open to the sky and to its surroundings a spot is: 1 open, 0 shut in. */
  open(p, n, reach) { let s = 0, k = 1, all = 0; for (let i = 1; i <= 4; i++) { const h = (reach * i) / 4; s += k * clamp(this.at(add(p, n, h)) / h); all += k; k *= 0.7; } return s / all; }

  /** The skin inside one box, its points `cell` apart. Boxes may overlap a little: they lie on the same surface. */
  net([lo, hi], cell) {
    const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), P = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell], D = new Float32Array(N[0] * N[1] * N[2]).fill(9), ix = (i, j, k) => i + N[0] * (j + N[1] * k);
    const B = 6; // (a block far from the skin is passed over)
    for (let a = 0; a < N[0]; a += B) for (let b = 0; b < N[1]; b += B) for (let c = 0; c < N[2]; c += B) {
      const m = this.at(P(a + B / 2, b + B / 2, c + B / 2)); if (Math.abs(m) > cell * B * 1.7) { if (m < 0) for (let i = a; i < Math.min(a + B, N[0]); i++) for (let j = b; j < Math.min(b + B, N[1]); j++) for (let k = c; k < Math.min(c + B, N[2]); k++) D[ix(i, j, k)] = -9; continue; }
      for (let i = a; i < Math.min(a + B, N[0]); i++) for (let j = b; j < Math.min(b + B, N[1]); j++) for (let k = c; k < Math.min(c + B, N[2]); k++) D[ix(i, j, k)] = this.at(P(i, j, k));
    }
    const pts = [], idx = [], id = new Int32Array(D.length).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], C = (c) => [c & 1, (c >> 1) & 1, c >> 2];
    for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
      const v = []; let inside = 0; for (let c = 0; c < 8; c++) { const o = C(c); v.push(D[ix(i + o[0], j + o[1], k + o[2])]); if (v[c] < 0) inside++; }
      if (!inside || inside === 8) continue;
      let s = [0, 0, 0], n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]), A = C(a), Bb = C(b); s = add(s, [0, 1, 2].map((q) => lerp(A[q], Bb[q], t))); n++; }
      let p = add(P(i, j, k), mul(s, cell / n)); for (let q = 0; q < 2; q++) p = add(p, this.normal(p), -this.at(p) * 0.9);
      id[ix(i, j, k)] = pts.length; pts.push(p);
    }
    const quad = (a, b, c, d, flip) => { const q = [a, b, c, d].map((x) => id[x]); if (q.some((x) => x < 0)) return; flip ? idx.push(q[0], q[2], q[1], q[0], q[3], q[2]) : idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
    for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
      const d = D[ix(i, j, k)] < 0;
      if (d !== D[ix(i + 1, j, k)] < 0) quad(ix(i, j - 1, k - 1), ix(i, j, k - 1), ix(i, j, k), ix(i, j - 1, k), !d);
      if (d !== D[ix(i, j + 1, k)] < 0) quad(ix(i - 1, j, k - 1), ix(i - 1, j, k), ix(i, j, k), ix(i, j, k - 1), !d);
      if (d !== D[ix(i, j, k + 1)] < 0) quad(ix(i - 1, j - 1, k), ix(i, j - 1, k), ix(i, j, k), ix(i - 1, j, k), !d);
    }
    return { pts, idx };
  }

  /** A thin curved leaf along `spine` (points), `wide` across at each, cupped toward `face`. For ears, feathers and wings. inner/outer: colours. */
  leaf(bone, spine, wide, face, { cup = 0.3, thick = 0.004, across = 6, paint, tag = {} }) {
    const path = curve(spine), W = curve(wide.map((w) => [w, 0, 0])), rows = Math.max(6, spine.length * 3), o = { pts: [], nrm: [], uv: [], idx: [], bone, paint, tag };
    for (const side of [1, -1]) {
      const base = o.pts.length;
      for (let i = 0; i <= rows; i++) { const t = i / rows, c = path(t), dir = unit(sub(path(Math.min(1, t + 0.02)), path(Math.max(0, t - 0.02)))), x = unit(cross(face, dir)), f = unit(cross(dir, x)), w = W(t)[0];
        for (let j = 0; j <= across; j++) { const u = (j / across) * 2 - 1, a = u * cup * 1.6; o.pts.push(add(add(add(c, x, u * w * (1 - 0.18 * cup * u * u)), f, w * cup * u * u), f, side * thick * (1 - u * u) * Math.sin(Math.PI * clamp(t, 0.05, 0.97)) )); o.nrm.push(unit(add(mul(f, side), x, -side * Math.sin(a)))); o.uv.push([t, u, side]); } }
      for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) { const a = base + i * (across + 1) + j, b = a + across + 1; side > 0 ? o.idx.push(a, a + 1, b, a + 1, b + 1, b) : o.idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    this.extra.push(o); return this;
  }
  /** A round branch along points, as thick as `r` says at each. For antlers, toes and arms of things. */
  tube(bone, pts, r, { sides = 7, paint, tag = {} }) {
    const path = curve(pts), R = curve(r.map((v) => [v, 0, 0])), rows = pts.length * 4, o = { pts: [], nrm: [], uv: [], idx: [], bone, paint, tag }; let x = unit(cross(sub(path(0.05), path(0)), [0.3, 0.2, 0.93]));
    for (let i = 0; i <= rows; i++) { const t = i / rows, c = path(t), d = unit(sub(path(Math.min(1, t + 0.02)), path(Math.max(0, t - 0.02)))); x = unit(sub(x, mul(d, dot(x, d)))); const y = cross(d, x), w = R(t)[0]; for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, n = add(mul(x, Math.cos(a)), y, Math.sin(a)); o.pts.push(add(c, n, w)); o.nrm.push(n); o.uv.push([t, j / sides, 1]); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; o.idx.push(a, a + 1, b, a + 1, b + 1, b); }
    this.extra.push(o); return this;
  }
  /** A ball, for an eye. paint gets the way out from its middle. */
  ball(bone, c, r, { paint, tag = {}, fine = 12, flat = null }) {
    const o = { pts: [], nrm: [], uv: [], idx: [], bone, paint, tag }, w = fine, h = Math.round(fine * 0.7);
    for (let i = 0; i <= h; i++) for (let j = 0; j <= w; j++) { const a = (i / h) * Math.PI, b = (j / w) * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; o.pts.push(add(c, flat ? n.map((v, q) => v * flat[q]) : n, r)); o.nrm.push(n); o.uv.push(n); }
    for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const a = i * (w + 1) + j, b = a + w + 1; o.idx.push(a, a + 1, b, a + 1, b + 1, b); }
    this.extra.push(o); return this;
  }
}
/** A smooth way through points: 0 at the first, 1 at the last. */
export function curve(P) {
  const n = P.length - 1;
  return (t) => { const x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f)); };
}

/**
 * The finished figure: skin, then its tufts apart, so that they can be left off far away.
 * paint(p, n) → { c: colour, gloss, tint: how much of a fur's own colour it takes, leg: 1 where the hair runs down, fur: length of the coat there (0 none), way: the way the hair lies }
 */
export function finish(clay, { boxes, soft, paint, tufts = 0, long = 0.03, broad = 0.006, lift = 0.25, reach = 0.08, seed = 1 }) {
  const skin = { p: [], n: [], c: [], k: [], w: [], i: [] }, coat = { p: [], n: [], c: [], k: [], w: [], i: [] };
  const put = (o, p, n, q, ao, w) => { if (q.z) { (o.z ??= []).push(q.z); (o.l ??= []).push([...q.look, 0]); } o.p.push(p); o.n.push(n); o.c.push([...q.c.map((v) => clamp(v)), q.gloss ?? 0]); o.k.push([q.leg ?? 0, q.tint ?? 1, ao, q.fur > 0 ? 1 : 0]); o.w.push(w); return o.p.length - 1; };
  const tris = []; let area = 0;
  for (const [box, cell] of boxes) {
    const { pts, idx } = clay.net(box, cell), base = skin.p.length;
    for (const p of pts) { const n = clay.normal(p); put(skin, p, n, paint(p, n), clay.open(p, n, reach), clay.weights(p, soft)); }
    for (let t = 0; t < idx.length; t += 3) { const q = [base + idx[t], base + idx[t + 1], base + idx[t + 2]]; skin.i.push(...q); const [a, b, c] = q.map((x) => skin.p[x]), s = len(cross(sub(b, a), sub(c, a))) / 2; area += s; tris.push([q, area]); }
  }
  const r = rng(seed);
  for (let m = 0; m < tufts; m++) {
    const want = r() * area; let lo = 0, hi = tris.length - 1; while (lo < hi) { const q = (lo + hi) >> 1; tris[q][1] < want ? (lo = q + 1) : (hi = q); }
    const [a, b, c] = tris[lo][0].map((x) => skin.p[x]); let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const p = add(add(a, sub(b, a), u), sub(c, a), v), n = clay.normal(p), q = paint(p, n); if (!(q.fur > 0.05)) continue;
    let way = sub(q.way, mul(n, dot(q.way, n))); if (len(way) < 0.05) continue; way = unit(way);
    const side = cross(n, way), turn = (r() - 0.5) * 0.7; way = unit(add(way, side, turn)); const s = unit(cross(n, way)), L = long * q.fur * (0.6 + 0.8 * r()), W = broad * (0.7 + 0.6 * r()) * Math.min(1.4, 0.5 + q.fur * 0.5), up = lift * (0.6 + r() * 0.8);
    const ao = clay.open(p, n, reach), w = clay.weights(p, soft), v0 = 0.9 + 0.2 * r(), tone = (f) => ({ ...q, c: q.c.map((x) => x * f * v0) }), N = (e) => unit(add(n, s, e)), base = add(p, n, -0.0015);
    const i0 = put(coat, add(base, s, -W / 2), N(-0.35), tone(0.93), ao, w), i1 = put(coat, add(base, s, W / 2), N(0.35), tone(0.93), ao, w), tip = add(add(p, way, L), n, L * up), i2 = put(coat, tip, unit(add(n, way, 0.25)), q.tip ? { ...tone(1.07), z: q.tip } : tone(1.07), Math.min(1, ao + 0.12), w);
    coat.i.push(i0, i2, i1);
  }
  for (const o of clay.extra) {
    const base = skin.p.length, own = [[clay.id(o.bone), 1]];
    o.pts.forEach((p, i) => put(skin, p, o.nrm[i], o.paint(o.uv[i], p), o.tag.open ?? 1, own));
    o.idx.forEach((i) => skin.i.push(base + i));
  }
  return { bones: clay.bones, skin, coat };
}
