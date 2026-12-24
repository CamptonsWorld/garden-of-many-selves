// The island's ground, painted: one colour for every quarter metre (earth, moss, path, sand, rock, the shade under trees),
// and beside it where path, sand, grass and shade lie, and what the lamps give. Pure sums; bake.mjs calls it once.
import { at, PLACES } from '../../world/src/island/plan.js';
import { coreOf, fbm, GRID, noise, PATH, read } from './land.js';
import { SIDE, HALF } from './size.js';

const { nx, nz, cell, x0, z0 } = GRID;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const C = Object.fromEntries(Object.entries({ earth: '#6b5340', moss: '#587633', lawn: '#729148', deep: '#3d562e', warm: '#8d9147', litter: '#8b6a45', path: '#cbb595', worn: '#e2d0b2', edge: '#6f6044', sand: '#e4cda2', wet: '#b39b74', rock: '#a89c90', dark: '#7a7069', bed: '#7f7a5e', gold: '#cdbb45', ash: '#8a7258', violet: '#8a7a9a' }).map(([k, v]) => [k, hex(v)]));

/** The half-metre grid the finer notes are kept on. */
export const HALF_GRID = { nx: 561, nz: 465, cell: 0.5, x0, z0 };

export function paintGround({ land, insets, soils, lawns, fulls, lits, list, lampAt, lights, painted }) {
  // ---- the shade that trees, bushes and stones throw on what is under them -----------------------------------------------------------
  const H = HALF_GRID, n2 = H.nx * H.nz, shade = new Float32Array(n2).fill(1), fall = new Float32Array(n2);
  const press = (grid, x, z, rad, k, soft = 1) => { const i0 = Math.max(0, Math.floor((x - rad - x0) / H.cell)), i1 = Math.min(H.nx - 1, Math.ceil((x + rad - x0) / H.cell)), j0 = Math.max(0, Math.floor((z - rad - z0) / H.cell)), j1 = Math.min(H.nz - 1, Math.ceil((z + rad - z0) / H.cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(x0 + i * H.cell - x, z0 + j * H.cell - z) / rad; if (d < 1) grid(j * H.nx + i, k * (1 - d ** (2 * soft)) ** 1.5); } };
  const dim = (i, k) => { shade[i] *= 1 - k; }, drop = (i, k) => { fall[i] = Math.max(fall[i], k); };
  const KIND = { 0: [3.4, 0.5], 1: [2.9, 0.42], 2: [2.0, 0.34], 3: [1.7, 0.34], 4: [0.95, 0.42], 5: [0.8, 0.4], 6: [0.6, 0.3], 9: [1.05, 0.5], 10: [1.5, 0.5], 13: [1.05, 0.42] };
  const petals = new Float32Array(n2 * 3);
  for (const q of list) {
    const k = KIND[q.kind];
    if (!k) continue;
    press(dim, q.x, q.z, k[0] * q.scale, k[1]);
    if (q.kind < 3) press(drop, q.x, q.z, k[0] * q.scale * 1.25, 1);
    if (q.kind === 1) press((i, w) => { if (w > petals[i * 3] + petals[i * 3 + 1]) { petals[i * 3] = w * q.tint[0]; petals[i * 3 + 1] = w * q.tint[1]; petals[i * 3 + 2] = w * q.tint[2]; } }, q.x, q.z, 3.1 * q.scale, 1);
  }
  // the great Tree's shade, and its own leaves lying in it; the bare ring round the fire
  const T = at(...PLACES.self.pin), F = at(...PLACES.campfire.pin); press(dim, T[0], T[1], 19, 0.42); press(drop, T[0], T[1], 16, 0.7);
  const half = (g, x, z, o = 0, w = 1) => { const a = clamp((x - x0) / H.cell, 0, H.nx - 1.001), b = clamp((z - z0) / H.cell, 0, H.nz - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * H.nx + i; return (g[k * w + o] * (1 - u) + g[(k + 1) * w + o] * u) * (1 - v) + (g[(k + H.nx) * w + o] * (1 - u) + g[(k + H.nx + 1) * w + o] * u) * v; };

  // ---- each place's own square, read in the world -------------------------------------------------------------------------------------------
  const pads = Object.entries(PLACES).filter(([id]) => insets[id]).map(([id, p]) => ({ id, p, c: at(...p.pin) }));
  const cellOf = (c, x, z) => { const i = Math.round(((x - c[0] + HALF) / (HALF * 2)) * (SIDE - 1)), j = Math.round(((z - c[1] + HALF) / (HALF * 2)) * (SIDE - 1)); return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? -1 : j * SIDE + i; };

  // ---- the colour ------------------------------------------------------------------------------------------------------------------------------------
  const rgb = new Uint8ClampedArray(nx * nz * 4), c = [0, 0, 0], mix = (to, k) => { if (k > 0) { k = Math.min(1, k); c[0] += (to[0] - c[0]) * k; c[1] += (to[1] - c[1]) * k; c[2] += (to[2] - c[2]) * k; } };
  const sandAt = (d, s, h) => (s < 0.42 ? ease((0.5 - s) * 8) * ease((9.5 - d) / 3) * ease((2.6 - h) / 0.9) : 0);
  for (let b = 0, k = 0; b < nz; b++) for (let a = 0; a < nx; a++, k++) {
    const x = x0 + a * cell, z = z0 + b * cell, h = land.height[k], d = land.coast[k];
    if (d < -14) { rgb.set([112, 118, 104, 255], k * 4); continue; }
    const A = Math.min(nx - 2, Math.max(1, a)), B = Math.min(nz - 2, Math.max(1, b)), q = B * nx + A, sx = (land.height[q + 1] - land.height[q - 1]) / (2 * cell), sz = (land.height[q + nx] - land.height[q - nx]) / (2 * cell), slope = Math.hypot(sx, sz);
    const f1 = fbm(x * 0.9, z * 0.9), f2 = fbm(x * 0.13 + 30, z * 0.13), f3 = noise(x * 2.6, z * 2.6), woods = half(fall, x, z), p = land.path[k];
    // moss and grass in drifts, darker and browner under the trees
    c[0] = C.moss[0]; c[1] = C.moss[1]; c[2] = C.moss[2];
    mix(C.lawn, ease((f2 - 0.42) * 4) * 0.85); mix(C.deep, ease((0.46 - f2) * 5) * 0.6); mix(C.warm, ease((fbm(x * 0.06 + 70, z * 0.06) - 0.5) * 5) * 0.4);
    mix(C.earth, woods * (0.25 + 0.4 * ease((f1 - 0.4) * 4))); mix(C.litter, woods * ease((f1 - 0.55) * 7) * 0.6);
    // (the painting's own hue, washed thinly over it all)
    const pt = painted(x, z), light = (pt[0] + pt[1] + pt[2]) / 3 || 0.01, here = (c[0] + c[1] + c[2]) / 3;
    mix([pt[0] / light * here, pt[1] / light * here, pt[2] / light * here], d > 6 ? 0.2 : 0);
    const pe = [half(petals, x, z, 0, 3), half(petals, x, z, 1, 3), half(petals, x, z, 2, 3)];
    if (pe[0] > 0.02) { const w = Math.max(...pe); mix([pe[0] / w * 0.95, pe[1] / w * 0.95, pe[2] / w * 0.95], w * ease((f3 - 0.52) * 6) * 0.62); }
    { const l = ease((19 - Math.hypot(x - T[0], z - T[1])) / 7); if (l > 0) mix(C.gold, l * ease((f3 - 0.6) * 9) * 0.6 * ease((noise(x * 0.5, z * 0.5 + 77) - 0.3) * 4)); }
    // rock where it is steep, sand where the shore is flat, stones and silt under water
    const stone = ease((slope - 0.75 - f1 * 0.35) * 3.2), layer = noise(h * 1.9 + f1 * 1.4, x * 0.05 + z * 0.05);
    mix(C.rock, stone); mix(C.dark, stone * ease((layer - 0.5) * 4) * 0.7); mix(C.moss, stone * ease((f2 - 0.55) * 6) * 0.45);
    const sand = sandAt(d, land.steep[k], h);
    mix(C.sand, sand); mix(C.wet, sand * ease((0.55 - h) / 0.5) * 0.75);
    if (h < 0.25 && sand < 0.5) mix(C.bed, ease((0.25 - h) / 0.8));
    // the paths
    const along = ease((PATH + 0.25 + (f1 - 0.5) * 0.7 - p) / 0.45);
    mix(C.edge, ease((PATH + 1 + (f1 - 0.5) - p) / 0.8) * 0.5 * (1 - sand)); mix(C.path, along * (1 - sand * 0.7)); mix(C.worn, along * ease((0.75 - p) / 0.6) * ease((f3 - 0.3) * 2) * 0.55 * (1 - sand * 0.7));
    { const q = Math.hypot(x - F[0], z - F[1]) + (f1 - 0.5) * 1.5; mix(C.earth, ease((4 - q) / 1) * 0.85); mix(C.ash, ease((2.5 - q) / 1.4) * 0.7); }
    // the streams' banks
    const w = land.wet[k];
    if (w < 3) { mix(C.bed, ease((1.7 - w) / 0.7) * 0.9); mix(C.deep, ease((2.6 - w) / 0.8) * 0.35 * (1 - ease((1.7 - w) / 0.7))); }
    // each place's own earth
    for (const { id, p: P, c: m } of pads) {
      if (Math.abs(x - m[0]) > HALF || Math.abs(z - m[1]) > HALF) continue;
      const e = coreOf(P, x, z), i = cellOf(m, x, z);
      if (e > 0 && i >= 0) mix([soils[id][i * 3] / 255 * 1.14, soils[id][i * 3 + 1] / 255 * 1.14, soils[id][i * 3 + 2] / 255 * 1.14], e * (1 - sand * 0.6));
    }
    const m = 0.93 + 0.14 * f3;
    rgb[k * 4] = c[0] * 255 * m; rgb[k * 4 + 1] = c[1] * 255 * m; rgb[k * 4 + 2] = c[2] * 255 * m; rgb[k * 4 + 3] = 255;
  }

  // ---- where path, sand and grass lie, and how open the sky is ----------------------------------------------------------------------------------------------
  const matter = new Uint8Array(n2 * 4), lamp = new Uint8Array(n2 * 3), root = (v) => Math.round(clamp(Math.sqrt(Math.max(0, v) / 4)) * 255);
  const iron = [...lampAt.map(([x, z]) => [x, read(land.height, x, z) + 1.75, z, 1.9, 0.65, 0.115, 5.5]), ...lights.map((l) => [...l.at, ...l.color.map((c) => c * l.power), l.reach])];
  const iron2 = new Map(); for (const l of iron) for (let m = Math.ceil(l[6] / 6), j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const key = `${Math.floor(l[0] / 6) + i},${Math.floor(l[2] / 6) + j}`; if (!iron2.has(key)) iron2.set(key, []); iron2.get(key).push(l); }
  for (let b = 0, k = 0; b < H.nz; b++) for (let a = 0; a < H.nx; a++, k++) {
    const x = x0 + a * H.cell, z = z0 + b * H.cell, h = read(land.height, x, z), d = read(land.coast, x, z), s = read(land.steep, x, z), p = read(land.path, x, z), slope = Math.hypot(read(land.height, x + 0.5, z) - read(land.height, x - 0.5, z), read(land.height, x, z + 0.5) - read(land.height, x, z - 0.5));
    let own = 0, open = shade[k], lawn = d > 1.4 && h > 0.5 ? ease((p - PATH - 0.05) / 0.35) * (1 - ease((slope - 0.7) * 3)) * (1 - sandAt(d, s, h)) * ease((land.wet[Math.min(nz - 1, b * 2) * nx + Math.min(nx - 1, a * 2)] - 1.3) / 0.5) : 0, path = clamp(0.5 + (PATH - p) / 3.2), l = [0, 0, 0];
    for (const { id, p: P, c: m } of pads) {
      if (Math.abs(x - m[0]) > HALF || Math.abs(z - m[1]) > HALF) continue;
      const e = coreOf(P, x, z), i = cellOf(m, x, z);
      if (i < 0) continue;
      // (a place's lamps shine past its edge; its floor and its lawn stop there)
      const G = 81, li = Math.round(((x - m[0] + HALF) / (HALF * 2)) * (G - 1)), lj = Math.round(((z - m[1] + HALF) / (HALF * 2)) * (G - 1)), o = (clamp(lj, 0, G - 1) * G + clamp(li, 0, G - 1)) * 4;
      for (let q = 0; q < 3; q++) l[q] += lits[id][o + 1 + q];
      open *= 1 - e * (1 - lits[id][o]);
      if (e > 0) { own = Math.max(own, e); lawn = lawn * (1 - e) + (lawns[id][i] / 255) * e; path = path * (1 - e) + 0 * e; }
      if (fulls[id][i]) lawn = 0;
    }
    for (const [lx, ly, lz, lr, lg, lb, reach] of iron2.get(`${Math.floor(x / 6)},${Math.floor(z / 6)}`) ?? []) { const dx = lx - x, dy = ly - h, dz = lz - z, r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), f = (1 - Math.min(1, r / reach) ** 4) ** 2 / r2 * Math.max(0, dy / r) / Math.PI; l[0] += f * lr; l[1] += f * lg; l[2] += f * lb; }
    { const q = Math.hypot(x - F[0], z - F[1]); lawn *= ease((q - 2.6) / 1.2); }
    matter[k * 4] = path * 255; matter[k * 4 + 1] = sandAt(d, s, h) * 255; matter[k * 4 + 2] = clamp(lawn) * 255; matter[k * 4 + 3] = clamp(open) * 255;
    lamp[k * 3] = root(l[0]); lamp[k * 3 + 1] = root(l[1]); lamp[k * 3 + 2] = root(l[2]);
    void own;
  }
  // the sea: how far to the shore, by the metre; and how steeply it goes down there
  const S = { nx: 281, nz: 233 }, sea = new Uint8Array(S.nx * S.nz * 2);
  for (let b = 0, k = 0; b < S.nz; b++) for (let a = 0; a < S.nx; a++, k++) { const x = x0 + a, z = z0 + b; sea[k * 2] = clamp(0.5 + read(land.coast, x, z) / 50) * 255; sea[k * 2 + 1] = clamp(-read(land.height, x, z) / 10) * 255; }
  return { rgb, matter, lamp, sea };
}
