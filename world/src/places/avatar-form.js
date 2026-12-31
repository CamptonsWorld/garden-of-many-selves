// The clay a person's own figure is modelled from (world/src/places/avatar.js): sheets of points laid out in rows and
// columns, drawn smooth through a few guiding points, softly shaded, and wrapped in painted skins.
//   A point is [x, y, z] with w: [[bone, weight], ...] (what it follows) and sometimes worn: [x, y, z] (where it lies when
//   worn, if that is not where it is bound: it is painted and shaded as worn).
//   grid: [row][column] of points. A closed grid (a sleeve, a trunk) goes round without repeating its first column.
import * as THREE from '../../vendor/three/three.module.js';

export const TAU = Math.PI * 2;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (u) => Math.exp(-u * u);
export const shade = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? '#1a1210' : '#fff8ec'), Math.abs(k)).getHexString();
export const blendHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
/** A smooth curve through a table of [at, value, value, ...] rows (rising `at`), without overshooting: at(v) -> [values]. */
export function curve(table) {
  const n = table.length, k = table[0].length - 1, m = table.map(() => new Array(k).fill(0));
  const slope = (i, c) => (table[i + 1][c + 1] - table[i][c + 1]) / (table[i + 1][0] - table[i][0]);
  for (let c = 0; c < k; c++) for (let i = 0; i < n; i++) {
    if (i === 0) m[i][c] = slope(0, c); else if (i === n - 1) m[i][c] = slope(n - 2, c);
    else { const a = slope(i - 1, c), b = slope(i, c); m[i][c] = a * b <= 0 ? 0 : (2 * a * b) / (a + b); }
  }
  return (v) => {
    let i = 0; while (i < n - 2 && table[i + 1][0] < v) i++;
    const h = table[i + 1][0] - table[i][0], t = clamp01((v - table[i][0]) / h), t2 = t * t, t3 = t2 * t;
    return m[i].map((_, c) => (2 * t3 - 3 * t2 + 1) * table[i][c + 1] + (t3 - 2 * t2 + t) * h * m[i][c] + (3 * t2 - 2 * t3) * table[i + 1][c + 1] + (t3 - t2) * h * m[i + 1][c]);
  };
}

// ---- weights ------------------------------------------------------------------------------------------------------------
/** Several points' bones, in the shares given: [[weights, share], ...] -> the four strongest. */
export function mixWeights(list) {
  const m = new Map(); let sum = 0;
  for (const [w, k] of list) if (w && k > 0) for (const [b, x] of w) m.set(b, (m.get(b) ?? 0) + x * k);
  const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).filter(([, x]) => x > 0.004);
  for (const [, x] of top) sum += x;
  return top.map(([b, x]) => [b, x / (sum || 1)]);
}

// ---- drawing a sheet smooth ------------------------------------------------------------------------------------------------
/** For a line of points at places ts: how `steps` points between each two are made of the ones around them, as [[index, share], ...]. */
export function splineSteps(ts, steps, closed = false) {
  const n = ts.length, out = [], span = closed ? n : n - 1, period = closed ? ts.period : 0;
  const T = (i) => (closed ? ts[((i % n) + n) % n] + Math.floor(i / n) * period : ts[Math.min(n - 1, Math.max(0, i))]);
  const I = (i) => (closed ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)));
  for (let i = 0; i < span; i++) {
    const h = Math.max(1e-6, T(i + 1) - T(i)), k = Array.isArray(steps) ? steps[i] : steps;
    for (let s = 0; s < k; s++) {
      const t = s / k, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2, m = new Map();
      const add = (j, v) => m.set(I(j), (m.get(I(j)) ?? 0) + v);
      add(i, h0); add(i + 1, h2);
      const w0 = T(i + 1) - T(i - 1), w1 = T(i + 2) - T(i);
      if (closed || i > 0) { add(i + 1, (h1 * h) / w0); add(i - 1, (-h1 * h) / w0); } else { add(i + 1, h1); add(i, -h1); }
      if (closed || i < n - 2) { add(i + 2, (h3 * h) / w1); add(i, (-h3 * h) / w1); } else { add(i + 1, h3); add(i, -h3); }
      out.push({ at: i + t, from: I(i), to: I(i + 1), t, mix: [...m].filter(([, v]) => Math.abs(v) > 1e-6) });
    }
  }
  if (!closed) out.push({ at: n - 1, from: n - 1, to: n - 1, t: 0, mix: [[n - 1, 1]] });
  return out;
}
const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** Where the rows (or columns) of a grid stand along their own direction, on average. */
export function spacing(grid, along, closed = false) {
  const R = grid.length, C = grid[0].length, n = along === 'rows' ? R : C, ts = [0];
  const step = (i) => { let s = 0; const j = (i + 1) % n; if (along === 'rows') { for (let c = 0; c < C; c++) s += far(grid[i][c].worn ?? grid[i][c], grid[j][c].worn ?? grid[j][c]); return s / C; } for (let r = 0; r < R; r++) s += far(grid[r][i].worn ?? grid[r][i], grid[r][j].worn ?? grid[r][j]); return s / R; };
  for (let i = 0; i + 1 < n; i++) ts.push(ts[i] + Math.max(1e-5, step(i)));
  if (closed) ts.period = ts[n - 1] + Math.max(1e-5, step(n - 1));
  return ts;
}
/** A grid drawn smooth: `rows` and `cols` points for each one given, on curves through every point given. */
export function refine(grid, { rows = 3, cols = 1, closed = true } = {}) {
  const A = splineSteps(spacing(grid, 'rows'), rows), B = splineSteps(spacing(grid, 'cols', closed), cols, closed);
  const worn = grid.some((r) => r.some((p) => p.worn));
  return A.map((a) => B.map((b) => {
    const p = [0, 0, 0], q = worn ? [0, 0, 0] : null;
    for (const [i, u] of a.mix) for (const [j, v] of b.mix) { const s = grid[i][j], o = s.worn ?? s, k = u * v; for (let c = 0; c < 3; c++) { p[c] += s[c] * k; if (q) q[c] += o[c] * k; } }
    if (q) p.worn = q;
    const c = [grid[a.from][b.from], grid[a.from][b.to], grid[a.to][b.from], grid[a.to][b.to]];
    if (c[0].w) p.w = mixWeights([[c[0].w, (1 - a.t) * (1 - b.t)], [c[1].w, (1 - a.t) * b.t], [c[2].w, a.t * (1 - b.t)], [c[3].w, a.t * b.t]]);
    p.at = undefined; p.row = a.at; p.col = b.at;
    return p;
  }));
}

/**
 * One part of the figure: sheets and small shapes gathered into one mesh under one skin.
 * sheet(grid, { closed, uv(p, r, c, u, v), out(p) -> a direction that is outside, tip }): a smooth sheet. u and v run 0 to 1 across and down.
 * shapes(tris, crease): loose triangles (a buckle, a petal), rounded where faces meet at less than `crease` degrees.
 */
export class Form {
  constructor(name, fig) { this.name = name; this.fig = fig; this.pos = []; this.nor = []; this.uv = []; this.w = []; this.index = []; }
  get empty() { return !this.index.length; }
  sheet(grid, { closed = true, uv = null, out = null, normals = null } = {}) {
    const R = grid.length, C = grid[0].length, W = closed ? C + 1 : C, base = this.pos.length / 3, N = normalsOf(grid, closed, out);
    for (let r = 0; r < R; r++) for (let c = 0; c < W; c++) {
      const k = c % C, p = grid[r][k], n = normals?.(p, r, k, N[r * C + k]) ?? N[r * C + k];
      this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.w.push(p.w);
      const t = uv ? uv(p, r, c, c / (W - 1), r / (R - 1)) : p.uv ?? this.fig.uv?.(p, n) ?? [c / (W - 1), 1 - r / (R - 1)]; this.uv.push(t[0], t[1]);
    }
    const flip = N.flip;
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < W; c++) {
      const a = base + r * W + c, b = a + 1, d = a + W, e = d + 1;
      if (flip) this.index.push(a, b, e, a, e, d); else this.index.push(a, e, b, a, d, e);
    }
    return this;
  }
  shapes(tris, crease = 48) {
    const base = this.pos.length / 3, N = creased(tris, crease);
    tris.forEach((p, i) => { this.pos.push(p[0], p[1], p[2]); const n = N[i]; this.nor.push(n[0], n[1], n[2]); this.w.push(p.w); const t = p.uv ?? this.fig.uv(p, n); this.uv.push(t[0], t[1]); this.index.push(base + i); });
    return this;
  }
  /** The finished geometry, with each point's bones (index: bone name -> number) unless index is left out. */
  geometry(index, fallback = 0) {
    const n = this.pos.length / 3, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); geo.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    if (!index) return geo;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    this.w.forEach((w, i) => {
      const list = (w ?? []).filter(([b]) => index.has(b)).slice(0, 4), sum = list.reduce((s, [, x]) => s + x, 0);
      if (!sum) { si[i * 4] = fallback; sw[i * 4] = 1; return; }
      list.forEach(([b, x], k) => { si[i * 4 + k] = index.get(b); sw[i * 4 + k] = x / sum; });
    });
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return geo;
  }
}
/** The way each point of a grid faces, all of them outward (out(p) says which way that is; otherwise away from its row's middle). */
export function normalsOf(grid, closed = true, out = null) {
  const R = grid.length, C = grid[0].length, N = new Array(R * C), at = (r, c) => { const p = grid[r][closed ? (c + C) % C : Math.min(C - 1, Math.max(0, c))]; return p.worn ?? p; };
  let sum = 0;
  for (let r = 0; r < R; r++) {
    let mx = 0, my = 0, mz = 0; if (!out) { for (let c = 0; c < C; c++) { const p = at(r, c); mx += p[0]; my += p[1]; mz += p[2]; } mx /= C; my /= C; mz /= C; }
    for (let c = 0; c < C; c++) {
      let n = null;
      // (at a tip the columns meet: it is read from the rows beside it)
      for (const [a, b] of [[r - 1, r + 1], [r, r + 1], [r - 1, r]]) {
        if (n) break;
        const q0 = at(Math.max(0, a), c), q1 = at(Math.min(R - 1, b), c);
        for (const rr of [r, Math.min(R - 1, r + 1), Math.max(0, r - 1)]) {
          const s0 = at(rr, c - 1), s1 = at(rr, c + 1), dx = q1[0] - q0[0], dy = q1[1] - q0[1], dz = q1[2] - q0[2], ex = s1[0] - s0[0], ey = s1[1] - s0[1], ez = s1[2] - s0[2];
          const x = dy * ez - dz * ey, y = dz * ex - dx * ez, z = dx * ey - dy * ex, l = Math.hypot(x, y, z);
          if (l > 1e-12) { n = [x / l, y / l, z / l]; break; }
        }
      }
      n ??= [0, 1, 0]; N[r * C + c] = n;
      const p = at(r, c), o = out ? out(p) : [p[0] - mx, p[1] - my, p[2] - mz]; sum += n[0] * o[0] + n[1] * o[1] + n[2] * o[2];
    }
  }
  if (sum < 0) for (const n of N) { n[0] *= -1; n[1] *= -1; n[2] *= -1; }
  // points that share a place (a tip) share the way they face
  for (const r of [0, R - 1]) { const p = at(r, 0); let same = true; for (let c = 1; c < C && same; c++) if (far(p, at(r, c)) > 1e-5) same = false; if (same) { const m = [0, 0, 0]; for (let c = 0; c < C; c++) for (let k = 0; k < 3; k++) m[k] += N[r * C + c][k]; const l = Math.hypot(...m) || 1; for (let c = 0; c < C; c++) N[r * C + c] = [m[0] / l, m[1] / l, m[2] / l]; } }
  N.flip = sum < 0;
  return N;
}
/** Loose triangles' corners, each facing the average of the faces round it that turn less than `crease` degrees from its own. */
function creased(tris, crease) {
  const at = new Map(), faces = [], N = [], cos = Math.cos((crease * Math.PI) / 180), key = (p) => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`;
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]], x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    const f = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2], l = Math.hypot(...f) || 1; faces.push([f[0] / l, f[1] / l, f[2] / l, l]);
    for (let k = 0; k < 3; k++) { const q = key(tris[i + k]); (at.get(q) ?? at.set(q, []).get(q)).push(i / 3); }
  }
  tris.forEach((p, i) => { const f = faces[Math.floor(i / 3)], n = [0, 0, 0]; for (const j of at.get(key(p))) { const g = faces[j]; if (f[0] * g[0] + f[1] * g[1] + f[2] * g[2] >= cos) for (let k = 0; k < 3; k++) n[k] += g[k] * g[3]; } const l = Math.hypot(...n) || 1; N.push([n[0] / l, n[1] / l, n[2] / l]); });
  return N;
}

// ---- small smooth solids, as grids -----------------------------------------------------------------------------------------
/** Rings along a path: a tube whose section is wide across `side` and thin along `out`. path: points; size(t) -> [half width, half thickness]. outOf(p) -> the way that is up from the body there. */
export function tubeGrid(path, size, outOf, n = 8, { square = 2 } = {}) {
  const P = path.length;
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(P - 1, i + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), o = new THREE.Vector3(...outOf(p, i));
    const s = new THREE.Vector3().crossVectors(t, o); if (s.lengthSq() < 1e-8) s.crossVectors(t, new THREE.Vector3(0.3, 0.2, 1)); s.normalize(); o.crossVectors(s, t).normalize();
    const [w, h] = size(i / (P - 1), i);
    return Array.from({ length: n }, (_, k) => { const an = (k / n) * TAU, c = Math.cos(an), d = Math.sin(an), q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / square); const x = q(c) * w, y = q(d) * h; return [p[0] + s.x * x + o.x * y, p[1] + s.y * x + o.y * y, p[2] + s.z * x + o.z * y]; });
  });
}
/** A ball (or an egg) as a grid: middle, half sizes, rows and columns. */
export function ballGrid(c, rx, ry = rx, rz = rx, rows = 7, cols = 10) {
  return Array.from({ length: rows }, (_, i) => { const b = (i / (rows - 1)) * Math.PI, s = Math.sin(b); return Array.from({ length: cols }, (_, j) => { const a = (j / cols) * TAU; return [c[0] + Math.sin(a) * s * rx, c[1] + Math.cos(b) * ry, c[2] + Math.cos(a) * s * rz]; }); });
}
/** A smooth line through a few points, `k` steps between each two. */
export function through(points, k = 3) { return refine(points.map((p) => [p]), { rows: k, cols: 1, closed: false }).map((r) => [r[0][0], r[0][1], r[0][2]]); }

// ---- paint -----------------------------------------------------------------------------------------------------------------
export const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
export const textureOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const paintOf = (map, more = {}) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, ...more }); m.userData.shaped = true; return m; };
/**
 * A painted skin wrapped round a part: across it runs all the way round (in metres on a cylinder of radius R, 0 in front, the figure's
 * left positive), up it is height. brushOf makes the brush; paint(b, half) is given it, half being how far it is round to the back.
 */
export function wrapSkin({ R, y: [y0, y1], size: [w, h] }, brushOf, paint, more) {
  const c = canvasOf(w, h), g = c.getContext('2d'), half = Math.PI * R;
  paint(brushOf(g, 0, c.width, c.height, -half, half, y0, y1), half);
  return { material: paintOf(textureOf(c), more), across: (a) => a / TAU + 0.5, up: (y) => clamp01((y - y0) / (y1 - y0)) };
}
/** Small patches of plain cloth, leather, metal and wood in one picture, each with a little grain, for all that is sewn or strapped on. */
export function patches(colours, brushOf, more) {
  const names = Object.keys(colours), cols = 6, px = 64, rows = Math.ceil(names.length / cols), c = canvasOf(cols * px, rows * px), g = c.getContext('2d'), cell = {};
  names.forEach((k, i) => {
    const x = (i % cols) * px, y = Math.floor(i / cols) * px, [hex, grain = 0.1] = [].concat(colours[k]), b = brushOf(g, x, px, px, 0, 1, 0, 1);
    g.save(); g.beginPath(); g.rect(x, y, px, px); g.clip(); g.translate(0, y); b.fill(hex); if (grain) b.strokes(i + 3, 46, shade(hex, 0.2), shade(hex, -0.26), grain, 0.3, 0.05, true); g.restore();
    cell[k] = [x, y];
  });
  const at = (k, u = 0.5, v = 0.5) => { const [x, y] = cell[k] ?? cell[names[0]], f = (t) => 5 + (px - 10) * Math.abs((((t % 2) + 2) % 2) - 1); return [(x + f(u)) / c.width, 1 - (y + f(v)) / c.height]; };
  const map = textureOf(c); map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  return { material: paintOf(map, more), at, uv: (p) => p.dab ?? [0, 0], paint: (k) => (x, y, z) => Object.assign([x, y, z], { dab: at(k, x * 9 + z * 7, y * 9) }) };
}
