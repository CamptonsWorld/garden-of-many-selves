// The island's ground, worked out from the plan (world/src/island/plan.js): how high it is, and where the shore, the
// paths and the streams run. Pure sums, no page and no three.
import { at, COAST, CREEK, HILLS, LEDGE, PATHS, PLACES, SPRING, STAIRS } from '../../world/src/island/plan.js';

/** The grid everything is kept on: quarter-metre squares, with a strip of sea all round. */
export const GRID = { nx: 1121, nz: 929, cell: 0.25, x0: -140, z0: -116 };
export const PATH = 1.45;   // half a path's width, metres
const { nx, nz, cell, x0, z0 } = GRID, N = nx * nz;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

/** A quick smooth noise, 0 to 1. */
const T = new Float32Array(65536);
{ let s = 20261224; for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; T[i] = s / 2147483647; } }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = ease(x - i), v = ease(z - j), h = (a, b) => T[(((a & 255) << 8) | (b & 255)) & 65535];
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
export const fbm = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 17, z * 2.1 + 5) * 0.3 + noise(x * 4.3 + 41, z * 4.3 + 11) * 0.15;
export function rng(seed) {
  let s = (seed * 16807 + 11) % 2147483647;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  r.in = (a, b) => a + (b - a) * r();
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}

/** A smooth line through points (each a list of numbers), a point about every `step` metres. */
export function along(points, step, closed = false) {
  const n = points.length, out = [], P = (i) => points[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  if (!closed) out.push(points[n - 1].slice());
  return out;
}

/** For every square, which of the points is nearest (two sweeps over the grid; true to a fraction of a metre). */
function nearest(points) {
  const at = new Int32Array(N).fill(-1), d2 = new Float32Array(N).fill(1e12);
  const put = (k, i, x, z) => { if (i < 0) return; const p = points[i], a = x - p[0], b = z - p[1], d = a * a + b * b; if (d < d2[k]) { d2[k] = d; at[k] = i; } };
  points.forEach((p, i) => { const a = Math.round((p[0] - x0) / cell), b = Math.round((p[1] - z0) / cell); if (a >= 0 && b >= 0 && a < nx && b < nz) put(b * nx + a, i, x0 + a * cell, z0 + b * cell); });
  for (let pass = 0; pass < 2; pass++) {
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const k = b * nx + a, x = x0 + a * cell, z = z0 + b * cell; if (a) put(k, at[k - 1], x, z); if (b) { put(k, at[k - nx], x, z); if (a) put(k, at[k - nx - 1], x, z); if (a < nx - 1) put(k, at[k - nx + 1], x, z); } }
    for (let b = nz - 1; b >= 0; b--) for (let a = nx - 1; a >= 0; a--) { const k = b * nx + a, x = x0 + a * cell, z = z0 + b * cell; if (a < nx - 1) put(k, at[k + 1], x, z); if (b < nz - 1) { put(k, at[k + nx], x, z); if (a) put(k, at[k + nx - 1], x, z); if (a < nx - 1) put(k, at[k + nx + 1], x, z); } }
  }
  for (let k = 0; k < N; k++) d2[k] = Math.sqrt(d2[k]);
  return { at, d: d2 };
}

/** How much of a place's own ground there is here, 1 in its middle, 0 beyond its edge. */
export function coreOf(p, x, z) {
  const [px, pz] = at(...p.pin), [rx, rz, dz] = p.core, dx = (x - px) / rx, dy = (z - pz - dz) / rz;
  return ease((1.18 - Math.hypot(dx, dy)) / 0.36);
}

/**
 * The whole ground.
 * `insets`: a place's own ground, { id: { size, half, y: Float32Array } }: a square of heights about its middle, in
 * metres above its y. Without one a place stands on level ground.
 */
export function makeLand(insets = {}) {
  const height = new Float32Array(N), X = (a) => x0 + a * cell, Z = (b) => z0 + b * cell;

  // ---- the shore: how far in (or out, below nought) and how steeply it climbs there -----------------------------------------
  const shore = along(COAST.map(([a, b, s]) => [...at(a, b), s]), 0.7, true).map(([x, z, s]) => { const k = s > 0.4 ? 1.5 : 0.7; return [x + (noise(x * 0.16, z * 0.16) - 0.5) * 3 * k + (noise(x * 0.6 + 9, z * 0.6) - 0.5) * 1.1 * k, z + (noise(x * 0.16 + 50, z * 0.16) - 0.5) * 3 * k + (noise(x * 0.6, z * 0.6 + 70) - 0.5) * 1.1 * k, s]; });
  const near = nearest(shore), coast = near.d, inside = new Uint8Array(N);
  for (let b = 0; b < nz; b++) {
    const z = Z(b), cuts = [];
    for (let i = 0, n = shore.length; i < n; i++) { const p = shore[i], q = shore[(i + 1) % n]; if (p[1] > z !== q[1] > z) cuts.push(p[0] + ((z - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }
    cuts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i += 2) for (let a = Math.max(0, Math.ceil((cuts[i] - x0) / cell)); a < nx && X(a) <= cuts[i + 1]; a++) inside[b * nx + a] = 1;
  }
  for (let k = 0; k < N; k++) if (!inside[k]) coast[k] = -coast[k];
  // (the steepness of the shore near by, not only of its nearest point: so no line runs inland where sand meets rock)
  const some = shore.filter((_, i) => i % 5 === 0), slope = coarse(12, (x, z) => { let s = 0, w = 0; for (const p of some) { const q = 1 / ((x - p[0]) ** 2 + (z - p[1]) ** 2 + 9) ** 2; s += q * p[2]; w += q; } return s / w; });
  const steep = new Float32Array(N);
  for (let b = 0, k = 0; b < nz; b++) for (let a = 0; a < nx; a++, k++) steep[k] = slope(X(a), Z(b));

  // ---- the lie of the land between the places --------------------------------------------------------------------------------
  const marks = [...Object.values(PLACES).map((p) => [...at(...p.pin), p.y, 2.2]), ...HILLS.map(([a, b, y, w]) => [...at(a, b), y, w])];
  const base = coarse(16, (x, z) => { let s = 0, w = 0; for (const [mx, mz, y, k] of marks) { const q = (x - mx) ** 2 + (z - mz) ** 2 + 40, u = k / (q * q); s += u * y; w += u; } return s / w; });

  // ---- the paths: their line, and how high each goes ----------------------------------------------------------------------------
  const lines = [], walk = [];
  for (const [name, pts] of Object.entries(PATHS)) {
    const line = along(pts.map(([a, b]) => at(a, b)), 0.5), stairs = STAIRS.includes(name) ? 1 : 0;
    let y = line.map(([x, z]) => {
      let h = base(x, z);
      for (const p of Object.values(PLACES)) h = lerp(h, p.y, coreOf(p, x, z));
      return h;
    });
    const d = line.map(([x, z]) => { const k = Math.round((z - z0) / cell) * nx + Math.round((x - x0) / cell); return coast[k] ?? 0; });
    y = y.map((h, i) => Math.min(h, d[i] < 0 ? 0.35 : 0.35 + d[i] * (0.16 + 0.55 * steep[Math.round((line[i][1] - z0) / cell) * nx + Math.round((line[i][0] - x0) / cell)])));
    for (let n = 0; n < 60; n++) y = y.map((h, i) => (i === 0 || i === y.length - 1 ? h : lerp(h, (y[i - 1] + y[i + 1]) / 2, 0.9)));
    lines.push({ name, stairs, line, y });
  }
  // (where paths meet they are one height: each end takes the middle of what comes together there)
  const ends = lines.flatMap((l) => [[l, 0], [l, l.line.length - 1]]);
  for (const [l, i] of ends) {
    let s = 0, w = 0;
    for (const m of lines) for (let j = 0; j < m.line.length; j++) if (Math.hypot(m.line[j][0] - l.line[i][0], m.line[j][1] - l.line[i][1]) < 0.6) { s += m.y[j]; w++; }
    l.fix = [...(l.fix ?? []), [i, s / w - l.y[i]]];
  }
  for (const l of lines) for (const [i, off] of l.fix) for (let j = 0; j < l.y.length; j++) l.y[j] += off * ease(1 - Math.abs(j - i) / Math.min(24, l.y.length));
  for (const l of lines) l.line.forEach(([x, z], i) => walk.push([x, z, l.y[i], l.stairs, i * 0.5]));
  const paths = nearest(walk), path = paths.d;

  // ---- the streams ------------------------------------------------------------------------------------------------------------------
  const flow = [CREEK, SPRING].flatMap((s) => along(s.map(([a, b, y]) => [...at(a, b), y]), 0.5));
  const streams = nearest(flow), wet = streams.d;

  // ---- all of it together --------------------------------------------------------------------------------------------------------------
  const pads = Object.entries(PLACES).map(([id, p]) => ({ id, p, inset: insets[id], c: at(...p.pin) }));
  const own = new Uint8Array(N);
  for (let b = 0, k = 0; b < nz; b++) for (let a = 0; a < nx; a++, k++) {
    const x = X(a), z = Z(b), d = coast[k], s = steep[k];
    if (d < -1) { height[k] = -Math.min(11, 0.35 + Math.pow(-d, s < 0.4 ? 1.12 : 0.9) * (s < 0.4 ? 0.075 : 0.42)) - (fbm(x * 0.09, z * 0.09) - 0.3) * Math.min(1, -d / 14) * 2; continue; }
    let h = base(x, z);
    const free = ease((path[k] - PATH - 0.4) / 5);
    h += free * ((fbm(x * 0.045 + 3, z * 0.045) - 0.45) * 4.6 + (fbm(x * 0.16, z * 0.16 + 9) - 0.45) * 1.5);
    // the paths lie in it
    const w = walk[paths.at[k]];
    h = lerp(w[2] - 0.06, h, ease((path[k] - PATH * 0.8) / 4.2));
    // the shore: the land climbs from the water no faster than it may there
    const climb = d < 0 ? d * 0.4 : s < 0.4 ? 0.12 + d * s * (1 + d * 0.035) : s * d * (0.72 + 0.6 * noise(x * 0.35, z * 0.35)) + 0.2 * Math.min(1, d);
    const m = h - climb, soft = 0.8 + Math.min(1.6, s);   // (a soft lesser-of-the-two, so no crease runs round the island)
    h = m > soft ? climb : m < -soft ? h : h - ((m + soft) ** 2) / (4 * soft);
    // (a cliff stands in courses, each worn back a little from the one below)
    if (s > 1.2 && d > 0) { const course = 2.7, k2 = ease((s - 1.2) / 1.5) * ease(m / 1.6) * ease(d / 0.8), q = h + 2.4 * noise(x * 0.11 + 8, z * 0.11) + 0.7 * noise(x * 0.5, z * 0.5 + 30); h -= k2 * 0.92 * (course / 6.2832) * Math.sin((q / course) * 6.2832); }
    { const [lx, lz, ly, lr] = LEDGE, q = Math.hypot(x - lx, z - lz) / lr; if (q < 1.7 && d > 0.9) h = lerp(h, ly - 0.35 * ease(1.1 - q), ease((1.62 - q) / 0.6)); }
    // the streams cut their beds
    if (wet[k] < 4.5) { const y = flow[streams.at[k]][2], bed = y - 0.5 + ease((wet[k] - 0.5) / 1.6) * 0.72; h = lerp(Math.min(h, bed), h, ease((wet[k] - 1.7) / 2.4)); }
    // and each place keeps its own ground
    for (const { p, inset, c } of pads) {
      const u = Math.abs(x - c[0]), v = Math.abs(z - c[1]);
      if (u > 26 || v > 26) continue;
      const q = coreOf(p, x, z);
      if (q <= 0) continue;
      own[k] = Math.max(own[k], Math.round(q * 255));
      h = lerp(h, p.y + (inset ? sample(inset, x - c[0], z - c[1]) : 0), q);
    }
    height[k] = h;
  }
  return { height, coast, path, wet, own, steep, walk, flow, pathAt: paths.at, wetAt: streams.at, lines, shore, base };
}
/** A number worked out on every `step`th corner and smoothed between. */
function coarse(step, f) {
  const w = Math.ceil(nx / step) + 2, h = Math.ceil(nz / step) + 2, v = new Float32Array(w * h), s = cell * step;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[j * w + i] = f(x0 + i * s, z0 + j * s);
  return (x, z) => { const a = clamp((x - x0) / s, 0, w - 1.001), b = clamp((z - z0) / s, 0, h - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, t = b - j, k = j * w + i; return lerp(lerp(v[k], v[k + 1], u), lerp(v[k + w], v[k + w + 1], u), t); };
}
/** Reads a square of numbers about a place's middle, smoothly. */
export function sample({ size, half, y }, x, z) {
  const a = clamp(((x + half) / (half * 2)) * (size - 1), 0, size - 1.001), b = clamp(((z + half) / (half * 2)) * (size - 1), 0, size - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * size + i;
  return lerp(lerp(y[k], y[k + 1], u), lerp(y[k + size], y[k + size + 1], u), v);
}
/** Reads any of the grids at a point, smoothly. */
export function read(grid, x, z) {
  const a = clamp((x - x0) / cell, 0, nx - 1.001), b = clamp((z - z0) / cell, 0, nz - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * nx + i;
  return lerp(lerp(grid[k], grid[k + 1], u), lerp(grid[k + nx], grid[k + nx + 1], u), v);
}
