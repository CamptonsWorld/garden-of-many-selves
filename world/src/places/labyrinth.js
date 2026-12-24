// The Labyrinth, after art/labyrinth-path.webp and labyrinth-room.webp. The rules it keeps: world/places/labyrinth/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, Cards, ease, fbm, glow, lerp, rng, sheet, strokes, taperTube, TAU, time, tinted, turned, V } from './kit.js';
import { visit } from './visit.js';

// ---- the maze, by the same rules as the site's own (labyrinth.js) -------------------------------------------------------
const SIZE = 7, START = 42, GOAL = 24, DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] }, KEYS = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };
const near = (cell, [dx, dy]) => { const x = (cell % SIZE) + dx, y = Math.floor(cell / SIZE) + dy; return x >= 0 && x < SIZE && y >= 0 && y < SIZE ? y * SIZE + x : -1; };
function generate(seed) {
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const paths = Array.from({ length: SIZE * SIZE }, () => new Set()), seen = new Set([START]), todo = [START];
  while (todo.length) {
    const cell = todo[todo.length - 1], open = Object.values(DIRS).map((d) => near(cell, d)).filter((n) => n >= 0 && !seen.has(n));
    if (!open.length) { todo.pop(); continue; }
    const to = open[Math.floor(next() * open.length)];
    paths[cell].add(to); paths[to].add(cell); seen.add(to); todo.push(to);
  }
  return paths;
}
function nextOnPath(paths, from) {
  const line = [from], parent = new Map([[from, null]]);
  for (let i = 0; i < line.length; i++) { if (line[i] === GOAL) break; for (const q of paths[line[i]]) if (!parent.has(q)) { parent.set(q, line[i]); line.push(q); } }
  if (!parent.has(GOAL) || from === GOAL) return from;
  let here = GOAL;
  while (parent.get(here) !== from) here = parent.get(here);
  return here;
}

// ---- where things are ----------------------------------------------------------------------------------------------------
const ARCH = { z: 5.2, half: 0.98, spring: 1.75 }, HUB = V(0, 0, -0.6), M = V(0, 0.5, -13), C = 1.1, SLAB = { at: [1.7, 2.0], yaw: -0.42, high: 0.7 }, GATE = V(-4.5, 0, -1.4), BROOK = 4.75;
const cellAt = (n) => V(M.x + ((n % SIZE) - 3) * C, M.y, M.z + (Math.floor(n / SIZE) - 3) * C), brook = (z) => BROOK + 0.22 * Math.sin(z * 0.9);
const SYMBOLS = ['Moon', 'Star', 'Flower', 'Crystal'];
/** The four symbols, drawn the way a chisel would. */
function sign(c, i, x, y, r) {
  c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round'; c.beginPath();
  if (i === 0) { c.arc(0, 0, r, 0.7, TAU - 0.7); c.quadraticCurveTo(-r * 0.35, 0, r * Math.cos(0.7), r * Math.sin(0.7)); }
  else if (i === 1) { for (let k = 0; k <= 8; k++) { const a = (k / 8) * TAU - Math.PI / 2, q = k % 2 ? r * 0.36 : r * 1.12; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }
  else if (i === 2) { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; c.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24); c.bezierCurveTo(Math.cos(a - 0.62) * r, Math.sin(a - 0.62) * r, Math.cos(a - 0.2) * r * 1.2, Math.sin(a - 0.2) * r * 1.2, Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06); c.bezierCurveTo(Math.cos(a + 0.2) * r * 1.2, Math.sin(a + 0.2) * r * 1.2, Math.cos(a + 0.62) * r, Math.sin(a + 0.62) * r, Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24); } c.moveTo(r * 0.2, 0); c.arc(0, 0, r * 0.2, 0, TAU); }
  else { c.moveTo(0, -r * 1.1); c.lineTo(r * 0.72, -r * 0.2); c.lineTo(0, r * 1.1); c.lineTo(-r * 0.72, -r * 0.2); c.closePath(); c.moveTo(-r * 0.72, -r * 0.2); c.lineTo(-r * 0.16, -r * 0.06); c.lineTo(r * 0.72, -r * 0.2); c.moveTo(-r * 0.16, -r * 0.06); c.lineTo(0, r * 1.1); c.moveTo(-r * 0.16, -r * 0.06); c.lineTo(0, -r * 1.1); }
  c.stroke(); c.restore();
}

async function build(w) {
  const { root, add, std, mats, leaf } = w, cut = w.planar, stone = mats.masonry, pale = { color: '#e8d6cc', moss: 0.2 }, grey = { color: '#a5989c', moss: 0.45 };
  w.land({ paths: [[[0.6, 17], [-0.4, 12.5], [0.2, 8.6], [0, 5.2], [0, 2.6]], [[0, -2.8], [0.8, -4.6], [0.5, -6.4], [-1.6, -7.8], [-3.3, -9.2]], [[-2.2, -1.1], [-4, -1.4], [-6.4, -1.9], [-8.4, -1.4]], [[2.2, -1.1], [4, -1.4], [6.2, -1.9], [8.4, -1.6]]], width: 0.72, clear: [[HUB.x, HUB.z, 2.6], [M.x, M.z, 5.4]], size: 46, rise: 1.6, rough: 0.5, seed: 57, soil: '#4b3f47', moss: '#4f6238', deep: '#38492f', litter: '#5c4858', pathColor: '#8a7680',
    shape: (x, z, y) => y + M.y * ease((-z - 4.8) / 3.6) - 0.34 * ease(1.25 - Math.abs(x - brook(z)) / 0.74) * ease((2.4 - z) / 1.2) * ease((z + 5.4) / 1.2) + 0.16 * Math.max(0, 1 - (Math.hypot(x - HUB.x, z - HUB.z) / 0.9) ** 2) });

  // ---- hedges: one way of growing them, for the garden and the maze --------------------------------------------------------
  const green = leaf('spray', '#a3c25c', { glow: 1.5, sway: 0.006 });
  const grown = (points, { high = 0.8, wide = 0.6, seed = 1, seg = 60, foot = (x, z) => w.ground(x, z) - 0.06, close = 0.8 }) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z))), long = curve.getLength(), q = Math.min(0.5, (wide * close) / long) * 2, P = V(), T = V();
    const at = (u, v, o) => {
      curve.getPoint(u, P); curve.getTangent(u, T);
      const e = Math.abs(2 * u - 1), cap = e > 1 - q ? Math.sqrt(Math.max(0, 1 - ((e - 1 + q) / q) ** 2)) : 1, t = v * Math.PI, c = Math.cos(t), s = Math.sin(t), tall = typeof high === 'function' ? high(u) : high;
      const n = 1 + (fbm(P.x * 1.7 + c * 0.9 + seed, P.z * 1.7 + s * 1.4) - 0.5) * 0.3, a = Math.sign(c) * Math.abs(c) ** 0.55 * (wide / 2) * (0.12 + 0.88 * cap) * n, y = Math.abs(s) ** 0.5 * tall * (0.5 + 0.5 * cap) * (0.94 + n * 0.06);
      return o.set(P.x - T.z * a, foot(P.x, P.z) + y, P.z + T.x * a);
    };
    return { at, long, high: typeof high === 'function' ? high(0.5) : high, wide, seed, body: () => tinted(sheet(seg, 16, (u, v, o) => at(u, v, o)), (p, n, c) => c.set('#31482c').lerp(new THREE.Color('#5f7f3e'), ease(n.y * 0.6 + 0.35))) };
  };
  const leafy = (h, cards, per, size = 0.13) => {
    const r = rng(h.seed * 13 + 5), n = Math.round(h.long * (h.high * 2 + h.wide) * per * (w.phone ? 0.6 : 1)), p = V(), a = V(), b = V(), t = new THREE.Color(), far = [0];
    // leaves by the length of the curve, so the sides get their share
    for (let i = 1; i <= 60; i++) far.push(far[i - 1] + h.at(0.5, i / 60, a).distanceTo(h.at(0.5, (i - 1) / 60, b)));
    const down = (k) => { const d = k * far[60]; let i = 1; while (i < 60 && far[i] < d) i++; return (i - 1 + (d - far[i - 1]) / (far[i] - far[i - 1] || 1)) / 60; };
    for (let i = 0; i < n; i++) {
      const u = r.in(0.004, 0.996), v = down(r.in(0.02, 0.98));
      h.at(u, v, p); h.at(Math.min(1, u + 0.01), v, a).sub(p); h.at(u, Math.min(1, v + 0.004), b).sub(p);
      const out = V().crossVectors(a, b).normalize(); if (out.lengthSq() < 0.5) continue;
      const up = a.normalize().multiplyScalar(r.in(-1, 1)).add(V(0, 0.7, 0)).addScaledVector(out, r.in(0.2, 0.75)).normalize(), s = size * r.in(0.75, 1.25);
      t.setScalar(r.in(0.62, 1.1) * (0.7 + 0.4 * Math.max(0, out.y)));
      cards.add(p.clone().addScaledVector(out, 0.008), up.clone().multiplyScalar(s), V().crossVectors(up, out).normalize().multiplyScalar(s * 0.9), out, t);
    }
  };
  const dark = std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), bodies = [], dome = (a, b) => (u) => lerp(a, b, Math.sin(Math.PI * u) ** 0.7), cards = w.deck(green, { cast: false });
  for (const [seed, pts, o] of [
    [1, [[-1.75, 4.2], [-3.2, 4.1], [-4.8, 4.2], [-6.6, 4.6]], { high: dome(1.35, 2.15), wide: 0.95 }], [2, [[1.75, 4.2], [3.2, 4.1], [4.8, 4.2], [6.6, 4.6]], { high: dome(1.35, 2.1), wide: 0.95 }],
    [3, [[-2.95, -0.35], [-3.15, 0.8], [-2.85, 2.1], [-2.3, 3.3]], { high: 0.98, wide: 0.8 }], [4, [[2.95, -0.35], [3.25, 0.8], [3.3, 2.1], [2.9, 3.3]], { high: 0.92, wide: 0.8 }],
    [5, [[-0.95, -3.55], [-1.75, -2.75], [-2.75, -2.5], [-3.55, -3.0], [-3.5, -4.1], [-2.5, -4.7]], { high: 0.72, wide: 0.62 }], [6, [[1.75, -3.5], [2.2, -2.75], [3.05, -2.5], [3.75, -3.0], [3.75, -4.0], [2.9, -4.75]], { high: 0.72, wide: 0.62 }],
    [7, [[-6.1, -3.2], [-5.6, -4.9], [-4.2, -5.9], [-2.4, -5.9], [-1.1, -5.2]], { high: 0.82, wide: 0.66 }], [8, [[6.4, -3.2], [5.9, -4.8], [4.6, -5.9], [3.0, -6.2], [1.9, -5.9]], { high: 0.82, wide: 0.66 }],
    [9, [[-6.3, 3.6], [-6.8, 1.6], [-6.2, -0.2]], { high: 1.5, wide: 1 }], [10, [[6.5, 3.6], [7.0, 1.6], [6.6, -0.4]], { high: 1.5, wide: 1 }], [11, [[1.7, -7.4], [0.2, -8.1], [-1.0, -8.6]], { high: 0.6, wide: 0.55 }],
  ]) { const h = grown(pts, { seed, ...o }); bodies.push(h.body()); leafy(h, cards, 165); }
  add(w.join(bodies.map((g) => (g.index ? g.toNonIndexed() : g))), dark);

  // ---- the maze itself: sixty-three hedges that can be set down again anywhere ------------------------------------------------
  const maze = w.group(M.toArray()), one = grown([[-C / 2 - 0.15, 0], [0, 0], [C / 2 + 0.15, 0]], { high: 0.66, wide: 0.36, seed: 21, seg: 22, foot: () => -0.04, close: 0.55 }), coat = new Cards(); leafy(one, coat, 170, 0.115);
  const walls = [new THREE.InstancedMesh(one.body(), dark, 64), new THREE.InstancedMesh(coat.geometry(), green, 64)];
  walls.forEach((m, i) => { m.frustumCulled = false; m.castShadow = !i; m.receiveShadow = true; maze.add(m); });
  add(new THREE.PlaneGeometry(C * SIZE + 0.3, C * SIZE + 0.3).rotateX(-Math.PI / 2), w.paving({ size: C * SIZE + 0.3, step: 0.55, seed: 33, moss: 0.6, tones: ['#7d6c78', '#8b7884', '#6f6070', '#947f86'], gap: '#3a3a36' }), { to: maze, at: [0, 0.0, 0], cast: false });
  const soft = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const trod = new THREE.InstancedMesh(new THREE.PlaneGeometry(C * 1.15, C * 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 49), spot = new THREE.Matrix4(), black = new THREE.Color(0, 0, 0);
  for (let i = 0; i < 49; i++) { const p = cellAt(i).sub(M); trod.setMatrixAt(i, spot.makeTranslation(p.x, 0.012, p.z)); trod.setColorAt(i, black); }
  trod.frustumCulled = false; maze.add(trod);
  const ringShape = new THREE.RingGeometry(0.2, 0.222, 40).rotateX(-Math.PI / 2), rings = Array.from({ length: 4 }, () => { const m = add(ringShape, new THREE.MeshBasicMaterial({ color: '#ffd79a', transparent: true, opacity: 0.7, depthWrite: false }), { to: maze, cast: false, get: false }); m.visible = false; return m; });
  const beads = Array.from({ length: 5 }, () => { const m = add(new THREE.CircleGeometry(0.05, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdb96').multiplyScalar(1.6), transparent: true, depthWrite: false }), { to: maze, cast: false, get: false }); m.visible = false; return m; });
  const carried = w.lantern([0, 0, 0], { scale: 1.55, strength: 3.4, reach: 3.6, gold: true }); carried.group.userData.pass = true;
  // the moonflower in the middle
  const bud = w.group([0, 0.0, -0.2], 0, maze), bloom = w.group([0, 0.34, 0.02], 0, bud), white = std({ color: '#fffaf2', side: THREE.DoubleSide, roughness: 0.6, emissive: '#b9a5d8', emissiveIntensity: 0.22, map: canvasTexture(320, 64, (c) => { const f = c.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, '#c9d68a'); f.addColorStop(0.45, '#f6edf6'); f.addColorStop(1, '#e8d2f2'); c.fillStyle = f; c.fillRect(0, 0, 320, 64); c.fillStyle = 'rgba(150,120,176,.8)'; for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(i * 64 - 6, 64); c.lineTo(i * 64, 4); c.lineTo(i * 64 + 6, 64); c.fill(); } }) });
  bloom.rotation.x = 0.5;
  add(sheet(60, 14, (u, v, q) => { const a = u * TAU, star = 0.5 + 0.5 * Math.cos(a * 5), k = ease((v - 0.3) / 0.7), r = 0.025 + v * 0.05 + k * (0.17 + 0.055 * star); q.set(Math.cos(a) * r, v * 0.21 + k * 0.03 - k * k * (0.04 + 0.035 * star), Math.sin(a) * r); }, (u, v) => [u, v]), white, { to: bloom, cast: false });
  add(taperTube([V(0, 0, 0), V(0.03, 0.18, 0), V(0, 0.36, 0.02)], () => 0.014, { seg: 10, round: 7 }), w.once('stem', () => std({ color: '#6c8a4a' })), { to: bud });
  { const c = new Cards(), r = rng(3), t = new THREE.Color(1, 1, 1); for (let i = 0; i < 14; i++) { const a = r() * TAU, d = V(Math.cos(a), r.in(0.3, 0.9), Math.sin(a)).normalize(); c.add(V(0, 0.02, 0), d.clone().multiplyScalar(r.in(0.16, 0.26)), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.15), V(0, 1, 0), t); } add(c.geometry(), leaf('ivy', '#7f9c50'), { to: bud, cast: false }); }
  const shine = glow(M.clone().add(V(0, 0.45, -0.15)), 1.1, '#d9c2ff', 0.5); root.add(shine);

  // ---- the arch, its walls, its lanterns --------------------------------------------------------------------------------------
  const gate = w.group([0, 0, ARCH.z]), A = [w.arch({ r: ARCH.half, thick: 0.38, deep: 0.52, n: 13, seed: 61, ...pale, key: 0.06 }).translate(0, ARCH.spring, 0)], lines = [];
  for (const d of [-1, 1]) {
    const x = d * (ARCH.half + 0.19);
    A.push(w.block(0.54, 0.26, 0.64, 62 + d, pale).translate(x, 0.08, 0), w.block(0.4, 0.74, 0.5, 64 + d, pale).translate(x, 0.56, 0), w.block(0.4, 0.72, 0.5, 66 + d, pale).translate(x, 1.28, 0), w.block(0.54, 0.14, 0.64, 68 + d, pale).translate(x, 1.7, 0));
    for (const y of [0.42, 0.95, 1.42]) w.carve(lines, x, y - 0.06, 0.262, 0.16, 5);
  }
  for (let i = -3; i <= 3; i++) { if (!i) continue; const a = Math.PI / 2 - i * 0.4, g = []; w.carve(g, 0, 0, 0.268, 0.15, 5); const m = w.join(g); m.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (ARCH.half + 0.17), ARCH.spring + Math.sin(a) * (ARCH.half + 0.17), 0); lines.push(m); }
  w.carve(lines, 0, ARCH.spring + ARCH.half + 0.15, 0.3, 0.22, 7);
  add(cut(w.join(A)), stone, { to: gate }); add(w.join(lines.map((g) => (g.index ? g.toNonIndexed() : g))), w.once('groove', () => std({ color: '#7d6a68', roughness: 1 })), { to: gate, cast: false });
  for (const [a, b] of [[-7.4, -1.42], [1.42, 7.4]]) add(cut(w.wall({ from: a, to: b, y0: -0.25, y1: 0.95, row: 0.3, long: 0.6, deep: 0.42, seed: 70 + Math.round(a), ...grey })), stone, { at: [0, 0, ARCH.z] });
  { const l = []; for (let x = -7.2; x < 7.3; x += 0.5) if (Math.abs(x) > 1.6) l.push(w.block(0.48, 0.1, 0.54, Math.round(x * 20), { color: '#8f8a72', moss: 0.95 }).translate(x, 1.0, ARCH.z)); add(cut(w.join(l)), stone); }
  for (const d of [-1, 1]) { const x = d * (ARCH.half + 0.2); add(taperTube([V(x, 1.62, ARCH.z + 0.26), V(x, 1.72, ARCH.z + 0.42), V(x, 1.66, ARCH.z + 0.5)], () => 0.014, { seg: 14, round: 7 }), mats.brass); w.lantern([x, 1.1, ARCH.z + 0.5], { scale: 1.6, strength: 4.2, reach: 5.5, gold: true }); }
  const ring = (a, r, z) => [Math.cos(a) * r, ARCH.spring + Math.sin(a) * r, ARCH.z + z], lift = (p) => V(p.x * 0.4, (p.y - ARCH.spring) * 0.5 + 0.2, 0.8).normalize();
  for (const [s, a0, a1, r, z] of [[3, -0.1, 1.7, 1.5, 0.2], [4, 3.3, 1.5, 1.5, 0.2], [5, 0.3, 2.8, 1.56, 0.02], [6, 2.9, 0.6, 1.54, -0.2]]) w.climb(s, Array.from({ length: 9 }, (_, i) => ring(lerp(a0, a1, i / 8), r, z)), lift, { size: 0.15, every: 0.008, spread: 0.2, color: '#6f8f48' });
  for (const [s, d] of [[7, -1], [8, 1]]) { w.climb(s, [[d * 1.5, 0.05, ARCH.z + 0.28], [d * 1.46, 0.8, ARCH.z + 0.3], [d * 1.5, 1.6, ARCH.z + 0.28]], () => V(d * 0.3, 0.1, 1), { size: 0.14, every: 0.013, spread: 0.12, color: '#6f8f48' }); w.climb(s + 2, [[d * 1.6, 0.98, ARCH.z + 0.28], [d * 3, 1.06, ARCH.z + 0.3], [d * 4.6, 0.98, ARCH.z + 0.28], [d * 6.6, 1.04, ARCH.z + 0.28]], () => V(0, 0.5, 1), { size: 0.16, every: 0.012, spread: 0.22, color: '#6f8f48' }); }
  const r = rng(15), stars = []; for (let i = 0; i < 30; i++) { const a = r.in(0.15, 2.99), [x, y, z] = ring(a, 1.52 + r.in(-0.14, 0.18), 0.3); stars.push([x, y, z, r.in(0.13, 0.2), [Math.cos(a) * 0.4, 0.2, 1]]); } for (const d of [-1, 1]) for (let i = 0; i < 9; i++) stars.push([d * r.in(1.4, 1.62), r.in(0.2, 1.6), ARCH.z + 0.36, r.in(0.12, 0.17), [d * 0.3, 0.1, 1]]); w.blooms(stars, 'white');
  w.wisteria([[1.0, 2.75, ARCH.z + 0.4, 0.42], [1.3, 2.55, ARCH.z + 0.42, 0.5], [1.55, 2.2, ARCH.z + 0.36, 0.44], [0.72, 2.86, ARCH.z + 0.4, 0.3], [-1.35, 2.5, ARCH.z + 0.4, 0.46], [-1.6, 2.05, ARCH.z + 0.36, 0.4], [1.72, 1.6, ARCH.z + 0.34, 0.36]]);

  // ---- the round, the bed and the great lantern ----------------------------------------------------------------------------------
  add(new THREE.RingGeometry(0.82, 2.5, 64, 4).rotateX(-Math.PI / 2), w.paving({ size: 5, step: 0.5, seed: 12, moss: 0.6, tones: ['#86705a', '#94806a', '#75634f', '#9c876f'], gap: '#3c3a26' }), { at: [HUB.x, w.ground(HUB.x + 1.6, HUB.z) + 0.012, HUB.z], cast: false });
  { const l = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; l.push(w.block(0.23, 0.12, 0.13, 200 + i, { color: '#a08f86', moss: 0.7 }).rotateY(a).translate(HUB.x + Math.sin(a) * 0.84, 0.04, HUB.z + Math.cos(a) * 0.84)); } add(cut(w.join(l)), stone); }
  const P = w.group([HUB.x, 0.1, HUB.z]); add(cut(w.round([[0.29, -0.1], [0.3, 0.07], [0.24, 0.11], [0.215, 0.18], [0.215, 0.5], [0.25, 0.55], [0.3, 0.58], [0.3, 0.66], [0, 0.66]], { color: '#c9b39c', moss: 0.2, seed: 9, smooth: 3, sides: 40 })), stone, { to: P });
  { const l = []; for (let i = 0; i < 6; i++) { const g = []; w.carve(g, 0, 0.3, 0.222, 0.15, 5); l.push(w.join(g).rotateY((i / 6) * TAU)); } add(w.join(l), w.once('groove', () => 0), { to: P, cast: false }); }
  const big = w.group([0, 0.66, 0], 0, P), frame = [turned([[0.17, 0], [0.19, 0.02], [0.17, 0.05], [0.14, 0.06]], 30), turned([[0.15, 0.36], [0.16, 0.375], [0.12, 0.42], [0.05, 0.47], [0.03, 0.5], [0.04, 0.52], [0.02, 0.55], [0, 0.6]], 30), new THREE.TorusGeometry(0.208, 0.01, 8, 40).rotateX(Math.PI / 2).translate(0, 0.21, 0)];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; frame.push(taperTube(Array.from({ length: 7 }, (_, j) => { const t = j / 6, q = 0.15 + 0.06 * Math.sin(t * Math.PI); return V(Math.sin(a) * q, 0.05 + t * 0.32, Math.cos(a) * q); }), () => 0.008, { seg: 14, round: 6 })); }
  add(w.join(frame.map((g) => (g.index ? g.toNonIndexed() : g))), mats.brass, { to: big });
  add(new THREE.SphereGeometry(0.2, 28, 18).scale(1, 0.84, 1), w.once('paneMat', () => new THREE.MeshBasicMaterial({ color: '#ffb04d', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })), { to: big, at: [0, 0.21, 0], cast: false, get: false });
  add(turned([[0, 0.06], [0.03, 0.1], [0.045, 0.17], [0.02, 0.27], [0, 0.32]], 14), w.once('flameMat', () => 0), { to: big, cast: false, get: false });
  const heart = w.flame(V(HUB.x, 1.02, HUB.z), { strength: 9, reach: 9, size: 1.5, halo: 0.55, shadow: !w.phone });

  // ---- the stone with its four tokens -----------------------------------------------------------------------------------------------
  const slab = w.group([SLAB.at[0], w.ground(...SLAB.at), SLAB.at[1]], SLAB.yaw);
  add(cut(w.join([w.block(1.62, 0.62, 0.56, 301, { color: '#a3958e', moss: 0.4 }).translate(0, 0.26, 0), w.block(1.8, 0.14, 0.72, 302, { color: '#b5a497', moss: 0.35 }).translate(0, SLAB.high - 0.07, 0)])), stone, { to: slab });
  slab.updateMatrixWorld(true);
  const tokens = SYMBOLS.map((_, i) => {
    const g = w.group([-0.62 + i * 0.415, SLAB.high, 0.04 + (i % 2) * 0.04], [0.1, -0.06, 0.08, -0.1][i], slab);
    const face = canvasTexture(256, 256, (c) => { const q = rng(i + 40); c.fillStyle = '#d3bfa6'; c.fillRect(0, 0, 256, 256); strokes(c, 256, 256, q, 240, ['#e6d5bd', '#b9a48c', '#c6b8a6'], { len: [6, 20], wide: [5, 14], spread: 3, alpha: [0.1, 0.25] }); for (const [col, off, wide] of [['rgba(255,244,222,.7)', 2.5, 8], ['#6b5548', 0, 7]]) { c.strokeStyle = col; c.lineWidth = wide; sign(c, i, 128 + off, 128 + off, 52); c.lineWidth = wide * 0.55; c.beginPath(); c.arc(128 + off, 128 + off, 104, 0, TAU); c.stroke(); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; c.beginPath(); c.arc(128 + off + Math.cos(a) * 88, 128 + off + Math.sin(a) * 88, 8, a, a + 4.2); c.stroke(); } } });
    const rim = std({ color: '#bba68f', roughness: 0.9 }), top = std({ map: face, roughness: 0.85, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0 });
    add(new THREE.CylinderGeometry(0.162, 0.172, 0.055, 44), [rim, top, rim], { to: g, at: [0, 0.028, 0], turn: [0, Math.PI / 2, 0] });
    const aura = glow(slab.localToWorld(V(-0.62 + i * 0.415, SLAB.high + 0.1, 0.06)), 0.62, '#ffd08a', 0); root.add(aura);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.06; g.add(hit);
    return { g, top, aura, hit, up: 0, want: 0 };
  });
  w.climb(301, [[-0.8, 0.62, 0.36], [-0.5, 0.5, 0.34], [-0.1, 0.6, 0.36], [0.3, 0.42, 0.34], [0.75, 0.55, 0.36]].map((p) => slab.localToWorld(V(...p)).toArray()), () => V(0, 0.2, 1).applyAxisAngle(V(0, 1, 0), SLAB.yaw), { size: 0.12, every: 0.013, spread: 0.18, color: '#6f8f48' });

  // ---- the crossroads: a mossy gate, stones in a stream, an amber lantern ----------------------------------------------------------------
  const mg = w.group([GATE.x, w.ground(GATE.x, GATE.z), GATE.z], Math.PI / 2 - 0.2), gs = []; for (const d of [-1, 1]) gs.push(w.block(0.3, 0.62, 0.3, 320 + d, grey).translate(d * 0.72, 0.28, 0), w.block(0.28, 0.5, 0.28, 323 + d, grey).translate(d * 0.72, 0.82, 0), w.block(0.4, 0.12, 0.4, 326 + d, { color: '#8f9066', moss: 1 }).translate(d * 0.72, 1.12, 0)); add(cut(w.join(gs)), stone, { to: mg });
  { const leafOf = w.group([-0.56, 0, 0], -0.75, mg), l = []; for (let i = 0; i < 6; i++) { const t = i / 5, h = 0.72 + 0.16 * Math.sin(t * Math.PI); l.push(new THREE.BoxGeometry(0.13, h, 0.035).translate(0.1 + t * 0.9, h / 2 + 0.05, 0)); } for (const y of [0.22, 0.6]) l.push(new THREE.BoxGeometry(1.04, 0.08, 0.03).translate(0.55, y, -0.03)); add(w.join(l), mats.wood, { to: leafOf }); }
  { const g = w.group([-6.7, w.ground(-6.7, -3.0), -3.05], 0.12); add(cut(w.wall({ from: -1.5, to: 1.5, y0: -0.2, y1: 0.95, row: 0.26, long: 0.5, deep: 0.3, seed: 88, color: '#e2b48a', moss: 0.25 })), stone, { to: g }); w.flame(V(-6.4, 0.9, -2.2), { color: '#ffb56a', strength: 3.2, reach: 3.2, size: 0.1, halo: 0 }); }
  w.climb(330, [[-4.6, 0.3, -2.2], [-4.45, 0.9, -2.1], [-4.4, 1.2, -2.0]], () => V(1, 0.3, 0.4).normalize(), { size: 0.13, every: 0.014, spread: 0.12, color: '#7d9a48' });
  const flow = []; for (let z = 2.0; z >= -5.0; z -= 0.25) flow.push([brook(z) - 0.86, z]); for (let z = -5.0; z <= 2.0; z += 0.25) flow.push([brook(z) + 0.86, z]);
  w.water(new THREE.Shape(flow.map(([x, z]) => new THREE.Vector2(x, -z))), { y: -0.15, deep: '#1b2c48', shallow: '#4c5878', plain: '#8f86c4', flow: [0.01, -0.07], chop: 1.5, murk: 0.5 });
  const steps = []; for (const [x, z, k, top, q] of [[3.92, -1.36, 0.27, -0.04, 1], [4.36, -1.58, 0.19, -0.07, 2], [4.8, -1.4, 0.2, -0.138, 3], [5.22, -1.68, 0.2, -0.075, 4], [5.7, -1.66, 0.28, -0.05, 5]]) steps.push(w.round([[k * 1.05, -0.3], [k * 1.08, -0.08], [k, -0.015], [k * 0.8, 0], [0, 0.005]], { color: '#c0aeb2', moss: 0.22, seed: 340 + q * 7, sides: 26, smooth: 3 }).scale(1.15, 1, 0.92).rotateY(q * 1.3).translate(x, top, z)); add(cut(w.join(steps)), stone);
  const amber = w.crook(1.35, -5.15, 1.25, { side: -1, scale: 1.5, strength: 4, reach: 4.6, gold: true });

  // ---- paths, rocks and growing things -----------------------------------------------------------------------------------------------
  w.flags([-9, 9, -10, 17], (x, z, j) => w.pathDistance(x, z) < 0.74 + j * 0.2 && Math.hypot(x - HUB.x, z - HUB.z) > 2.62 && !(Math.abs(x - M.x) < 4.1 && z < -9.1) && Math.abs(x - brook(z)) > 1.15, { step: 0.62, size: [0.3, 0.4], seed: 44, tone: '#b7a08e' });
  w.rocks([[-2.1, 7.2, 0.7, 3], [2.3, 7.0, 0.65, 5], [-2.7, 9.8, 0.6, 7], [2.6, 9.4, 0.75, 9], [3.6, 10.8, 0.6, 11], [-3.9, 7.9, 0.5, 13], [5.6, -0.4, 0.3, 15], [3.95, -0.3, 0.3, 17], [5.7, -2.9, 0.34, 19], [3.9, -2.5, 0.3, 21]], { tone: '#c9bccb', moss: 0.95 });
  const fern = '#7d9a4c'; w.ferns([[-1.75, 6.3, 0.6], [1.75, 6.2, 0.55], [-2.5, 8.4, 0.75], [2.6, 8.2, 0.8], [-1.9, 10.6, 0.6], [2.0, 11.2, 0.6], [-2.05, 2.5, 0.6], [-2.2, 1.5, 0.5], [2.55, 1.2, 0.55], [0.75, 2.75, 0.42], [-1.35, -3.9, 0.4], [4.0, -0.4, 0.45], [5.6, -2.5, 0.45], [-3.7, -2.2, 0.45], [-3.6, -0.6, 0.4], [1.75, -4.9, 0.4]], fern);
  w.beds([[-1.8, 5.9, 'lilac'], [1.9, 5.75, 'pink'], [-1.4, 7.6, 'violet', { count: 26, spread: 0.5 }], [1.5, 7.4, 'white'], [-1.7, 9.2, 'white'], [1.7, 9.6, 'violet', { count: 24, spread: 0.5 }], [-1.6, 11.6, 'violet'], [1.3, 12.2, 'pink'], [-3.2, 6.1, 'pink', { count: 24, spread: 0.6 }], [3.4, 6.1, 'lilac', { count: 24, spread: 0.6 }], [-2.15, 1.9, 'violet', { count: 20, spread: 0.36, size: 0.09 }], [-2.1, 0.9, 'lilac'], [-2.3, 0.0, 'violet'], [2.45, 0.2, 'violet'], [2.3, 1.0, 'lilac'], [0.95, 2.7, 'violet', { count: 18, spread: 0.3, size: 0.09 }], [2.75, 2.2, 'violet'], [-1.2, -2.95, 'pink', { count: 16, spread: 0.34 }], [-2.4, -3.4, 'violet', { count: 26, spread: 0.5 }], [2.5, -3.4, 'lilac', { count: 26, spread: 0.5 }], [1.6, -2.95, 'violet', { count: 16, spread: 0.3 }], [-3.2, -5.2, 'pink'], [4.1, -5.1, 'violet'], [-0.6, -6.7, 'lilac'], [1.6, -6.6, 'pink'], [-4.4, -3.4, 'lilac'], [4.0, -3.6, 'pink'], [-5.5, -0.5, 'violet', { count: 22, spread: 0.4 }], [-6.4, -0.9, 'pink'], [-5.4, -2.5, 'lilac'], [-7.2, -2.4, 'violet'], [6.1, -0.9, 'violet'], [6.4, -2.6, 'pink'],
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + 0.2; return [HUB.x + Math.sin(a) * 0.55, HUB.z + Math.cos(a) * 0.55, i % 3 ? 'violet' : 'lilac', { count: 9, spread: 0.2, size: 0.075 }]; })], '#6f8a48');
  w.spires([[-2.7, 7.0, 0.8, 'lupin', 6], [3.0, 7.4, 0.8, 'lupin', 6], [-2.0, 3.0, 0.6, 'lupin', 4], [2.75, -3.1, 0.5, 'lupin', 5], [-2.2, -3.1, 0.5, 'lupin', 5], [-3.0, -5.1, 0.6, 'lupin', 5], [4.2, -4.6, 0.6, 'lupin', 5], [2.6, 1.6, 0.5, 'lupin', 4]], '#67824a');
  w.grass({ count: 7500, reach: 12, color: '#637d46', size: [0.07, 0.18], gap: 0.75, avoid: (x, z) => Math.hypot(x - HUB.x, z - HUB.z) < 2.6 || Math.abs(x - brook(z)) < 0.6 || (z < -8.9 && Math.abs(x) < 4.2) });
  const night = leaf('spray', '#5c7466', { glow: 1.1 }), plum = leaf('spray', '#86709c', { glow: 1.2 }), pink = leaf('ivy', '#c97f98', { glow: 1.3, sway: 0.02 }), mag = w.bloom('magnolia', { glow: 1.0 });
  w.oldTree(81, [[-3.9, -0.2, 8.3], [-3.7, 1.2, 8.1], [-3.2, 2.6, 7.7], [-2.2, 3.5, 7.2], [-0.8, 3.95, 6.8], [0.6, 4.0, 6.6]], [0.5, 0.4, 0.3, 0.18, 0.09, 0.03], { leaves: leaf('spray', '#8a9a58', { glow: 1.2 }), size: 0.24, roots: 9, moss: 0.8, color: '#a58f8c', limbs: [[0.4, [-1.3, 1.4, 0.2], 0.16], [0.6, [0.4, 1.0, 0.8], 0.07]], clumps: [[-4.4, 4.6, 8.0, 1.1, 120], [-2.6, 4.5, 7.4, 0.9, 110], [-1.0, 4.4, 6.9, 0.75, 80], [0.5, 4.2, 6.6, 0.5, 40]] });
  { const l = [], q = rng(9); for (let i = 0; i < 44; i++) { const t = q(); l.push([lerp(-4.2, 0.9, t) + q.in(-0.4, 0.4), lerp(4.3, 4.1, t) + q.in(-0.7, 0.3), lerp(8.1, 6.8, t) + q.in(0, 0.7), q.in(0.17, 0.27), [q.in(-0.5, 0.5), -0.3, 1]]); } for (let i = 0; i < 26; i++) { const t = q(); l.push([lerp(-3.6, -0.2, t), lerp(2.85, 3.42, t ** 0.6) + q.in(-0.1, 0.14), 0.72 + q.in(-0.08, 0.16), q.in(0.12, 0.18), [q.in(-0.4, 0.4), -0.3, 1]]); } w.blooms(l, 'magnolia'); }
  w.oldTree(83, [[-5.0, -0.2, 0.6], [-4.8, 1.2, 0.6], [-4.0, 2.5, 0.6], [-2.8, 3.2, 0.7], [-1.4, 3.45, 0.8], [0, 3.4, 0.8]], [0.34, 0.27, 0.2, 0.12, 0.06, 0.02], { leaves: leaf('spray', '#8a9a58', { glow: 1.2 }), size: 0.2, roots: 7, moss: 0.7, color: '#a58f8c', limbs: [[0.5, [-0.8, 1.2, -0.3], 0.1]], clumps: [[-4.8, 4.1, 0.4, 1.0, 120], [-3.0, 3.7, 0.7, 0.7, 80], [-1.5, 3.65, 0.8, 0.5, 50]] });
  w.oldTree(85, [[4.6, -0.2, 8.4], [4.5, 1.5, 8.2], [4.1, 2.9, 7.8], [3.3, 3.8, 7.3]], [0.34, 0.26, 0.17, 0.05], { leaves: pink, size: 0.24, roots: 7, moss: 0.5, color: '#9c8589', limbs: [[0.5, [0.9, 1.4, 0], 0.1], [0.7, [-0.5, -0.1, 0.6], 0.05]], clumps: [[4.9, 4.4, 8.0, 1.1, 150], [3.6, 4.3, 7.5, 0.9, 130], [2.8, 3.7, 7.2, 0.6, 70]] });
  w.woods({ seed: 41, count: 130, tries: 6500, from: 8, to: 27, apart: 1.7, size: [0.6, 1.05], avoid: (x, z) => (z > 2 && Math.abs(x) < 5.4) || (Math.abs(x) < 6.4 && z > -18.6 && z < 3), mix: [['oak', night, 5], ['young', plum, 2], ['oak', plum, 2]] });
  for (const [x, z, k, s] of [[-5.2, -6.6, plum, 1], [5.4, -6.8, plum, 1], [-7.6, -4.2, night, 1.2], [8.0, -3.8, plum, 1.2], [-8.0, 0.6, plum, 1.2], [8.4, 0.6, night, 1.2], [5.8, 5.9, plum, 0.9], [-5.6, 6.2, plum, 0.9], [-5.9, -9.5, night, 1.1], [5.9, -10, plum, 1.1], [-5.8, -14, plum, 1.1], [6.0, -14.5, night, 1.1], [-3, -18.8, plum, 1.1], [2.4, -19, plum, 1.2], [-0.4, -19.4, night, 1.4], [5.2, -18.2, plum, 1.2], [-5.6, -18, night, 1.2], [-7.4, -7.4, plum, 1.3], [7.6, -7.2, night, 1.3], [-7.6, -11.6, plum, 1.3], [7.8, -12, plum, 1.3], [-1.8, -21, plum, 1.5], [3.6, -21.4, night, 1.5]]) w.tree('bush', x, z, { leaves: k, scale: s, seed: Math.round(x * 3 + 70) });
  w.fallen(72, 150, (q) => { const z = q.in(-3, 13), x = q.in(-1.2, 1.2); return [x, w.ground(x, z) + 0.03, z]; }, mag, [0.05, 0.1]);

  // ---- the night -------------------------------------------------------------------------------------------------------------------------
  w.sky({ top: '#16163f', mid: '#332f70', low: '#6a5090', ground: '#26264a', clouds: '#7c5c9c', cloudAmount: 0.5, stars: 0.8, milky: 0.2, moon: V(2.9, 3.0, -9), moonSize: 0.034, moonColor: '#fff0cf' });
  w.hills([[58, 13, '#5a4a88', 4, -1, 0.9], [38, 8, '#4a4078', 9, -1, 1], [27, 5.5, '#3d3a68', 15, -1, 1]], { sun: V(2.9, 3.0, -9), light: '#c4c0ff' });
  w.farWoods({ sky: ['#1c1d46', '#3c3a72', '#5c4a80', '#26284e'], layers: [['#4c4c86', '#6a5a92', '#3e3e74'], ['#35406a', '#50527e', '#2c3058'], ['#27384a', '#3a4c58', '#20264a']], mist: '#3f3f74', birch: 0.25, seed: 17, thick: 0.5, flowers: ['#b79ae6', '#d9c4f2'] });
  w.mist([[-4, 0.6, -7.5, 8], [4, 0.6, -8, 8], [0, 1.0, -18.5, 10], [-7, 0.6, 4, 7], [7, 0.6, 4, 7]], '#9483c4', 0.18);
  w.dust([[-4.5, 0.25, -9], [4.5, 2.0, 7]], { count: 130, color: '#ffe09a', size: 0.026, drift: 0.5 });
  w.sunlight({ from: [4.2, 7.2, -5.5], color: '#becbff', strength: 3, reach: 10, at: [0, 0.4, -2], leaves: 0.42, open: 0.56 }); w.soft({ sky: '#7686cc', earth: '#4a3c36', strength: 1.3, fill: '#ffc9a4', fillStrength: 1.05, from: [-2, 5, 9] });
  w.petals([-5, 0.02, -9], [5, 4.2, 9], ['#f3d3ea', '#d9baf2', '#ffe9f4'], { count: 100, size: 0.055, fall: 0.2, light: '#f0e6ff', shade: '#7775b4' });

  // ---- moving things ------------------------------------------------------------------------------------------------------------------------
  const rest = (n) => cellAt(n).add(V(n === GOAL ? 0.2 : 0, 0, n === GOAL ? 0.26 : 0)), here = cellAt(START), from = here.clone(), to = here.clone(), plane = new THREE.Plane(V(0, 1, 0), -M.y), hitAt = V(); let hop = 1, grow = 1, old = [], set = [], bright = 0, happy = 0, showing = null, pick = null;
  const lay = (k) => { const m = new THREE.Object3D(); set.forEach(([x, z, yaw], i) => { m.position.set(x, 0, z); m.rotation.y = yaw; m.scale.set(1, Math.max(0.02, k), 1); m.updateMatrix(); for (const q of walls) q.setMatrixAt(i, m.matrix); }); for (const q of walls) { q.count = set.length; q.instanceMatrix.needsUpdate = true; } };
  walls[0].userData.pass = true;
  const api = {
    cellAt,
    // (walking it, the hedges are what they are in the game: she goes only where the maze is open, and cannot hop them)
    roam: { block: (x, z) => {
      const px = x - M.x, pz = z - M.z, l = C / 2 + 0.12;
      if (Math.abs(px) > 4.5 || Math.abs(pz) > 4.5) return false;
      return set.some(([sx, sz, yaw]) => { const on = Math.abs(Math.sin(yaw)) > 0.5; return Math.abs(px - sx) < (on ? 0.3 : l) && Math.abs(pz - sz) < (on ? l : 0.3); });
    } },
    /** Sets the hedges down wherever the maze has no way through. */
    plant(paths) {
      const half = (SIZE * C) / 2; old = set; set = [];
      for (let i = 0; i < SIZE; i++) { set.push([(i - 3) * C, -half, 0], [-half, (i - 3) * C, Math.PI / 2], [half, (i - 3) * C, Math.PI / 2]); if (i) set.push([(i - 3) * C, half, 0]); }
      for (let n = 0; n < 49; n++) { const p = cellAt(n).sub(M), a = near(n, DIRS.right), b = near(n, DIRS.down); if (a >= 0 && !paths[n].has(a)) set.push([p.x + C / 2, p.z, Math.PI / 2]); if (b >= 0 && !paths[n].has(b)) set.push([p.x, p.z + C / 2, 0]); }
      set.forEach((s, i) => { if (i % 2) s[2] += Math.PI; }); grow = calm || !old.length ? 1 : 0; lay(grow ? 1 : 0.02);
    },
    put(n) { here.copy(rest(n)); from.copy(here); to.copy(here); hop = 1; },
    step(n) { from.copy(here); to.copy(rest(n)); hop = calm ? 1 : 0; if (calm) here.copy(to); },
    show({ cell, visited, open, hint, done }) {
      const c = new THREE.Color(); for (let i = 0; i < 49; i++) trod.setColorAt(i, visited.has(i) ? c.set('#5c3c1c') : black); trod.instanceColor.needsUpdate = true;
      rings.forEach((m, i) => { m.visible = !done && i < open.length; if (m.visible) m.position.copy(cellAt(open[i]).sub(M)).setY(0.03); });
      const a = cellAt(cell).sub(M), b = hint == null ? a : cellAt(hint).sub(M); beads.forEach((m, i) => { m.visible = hint != null && !done; m.position.lerpVectors(a, b, 0.3 + i * 0.14).setY(0.04); m.scale.setScalar(i === 4 ? 1.7 : 1); }); happy = done ? 1 : 0;
    },
    rings(on) { showing = on; if (!on) { rings.forEach((m) => (m.visible = false)); beads.forEach((m) => (m.visible = false)); } },
    onpick(f) { pick = f; },
    table(chosen, drawn) { tokens.forEach((t, i) => { t.want = i === chosen || i === drawn ? 1 : 0; t.aura.material.color.set(i === drawn ? '#c9a6ff' : '#ffd08a'); t.drawn = i === drawn; }); },
    tap(ray) { if (!pick) return; const i = tokens.findIndex((t) => ray.ray.intersectsBox(new THREE.Box3().setFromObject(t.hit))); if (pick.token) { if (i >= 0) pick.token(i); return; } if (pick.cell && ray.ray.intersectPlane(plane, hitAt)) { const x = Math.round((hitAt.x - M.x) / C) + 3, y = Math.round((hitAt.z - M.z) / C) + 3; if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) pick.cell(y * SIZE + x); } },
    update(dt, ctx) {
      const t = time.value, k = calm ? 1 : Math.min(1, dt * 3);
      if (ctx.walking && ctx.state === 'walk' && !run.done) {
        const x = Math.round((ctx.feet.x - M.x) / C) + 3, y = Math.round((ctx.feet.z - M.z) / C) + 3, n = y * SIZE + x;
        if (x >= 0 && x < SIZE && y >= 0 && y < SIZE && n !== run.cell) {
          run.cell = n; run.visited.add(n); run.done = n === GOAL; api.step(n);
          api.show({ cell: n, visited: run.visited, open: [], hint: null, done: run.done });
          if (run.done) ctx.say('You reached the moonflower. The lantern can rest.');
        }
      }
      if (grow < 1) { grow = Math.min(1, grow + dt / 1.3); lay(ease(grow)); }
      if (hop < 1) { hop = Math.min(1, hop + dt / 0.55); here.lerpVectors(from, to, ease(hop)); }
      const up = hop < 1 ? Math.sin(hop * Math.PI) * 0.16 : 0; carried.group.position.set(here.x, here.y + up, here.z); carried.flame.light.position.set(here.x, here.y + 0.5 + up, here.z); carried.flame.halo.position.set(here.x, here.y + 0.2 + up, here.z + 0.02);
      rings.forEach((m, i) => { if (m.visible) m.material.opacity = calm ? 0.5 : 0.4 + 0.18 * Math.sin(t * 2.2 + i); });
      bright += (happy - bright) * k; bloom.scale.setScalar(1 + bright * 0.3); white.emissiveIntensity = 0.2 + bright * 0.14; shine.material.opacity = 0.28 + bright * 0.16 + (calm ? 0 : 0.05 * Math.sin(t * 1.1)); shine.scale.setScalar(1.1 + bright * 0.5);
      tokens.forEach((q) => { q.up += (q.want - q.up) * k; q.g.position.y = SLAB.high + q.up * 0.07; q.top.emissiveIntensity = q.up * 0.35; q.aura.material.opacity = q.up * 0.75; });
    },
  };
  api.plant(generate(20789)); api.put(START);
  return api;
}

// ---- what there is to do ------------------------------------------------------------------------------------------------
const BEATS = [
  ['Moss Gate', 'Beyond the gate, a path narrows beside a sun-warmed wall. It looks familiar, but there’s a birdcall you don’t recognize.', 'gate'],
  ['River Stones', 'The stepping stones look steady from here. Then a little ripple shows which one is just below the surface.', 'river'],
  ['Amber Lantern', 'The lantern makes the next few steps clear, not the whole path. You can take one step, or pause where you are.', 'amber'],
];
const run = { paths: generate(20789), cell: START, visited: new Set([START]), hint: false, done: false, walk: 1, close: false };
const table = { turn: 1, target: null };
const follow = (n) => { const p = cellAt(n); return { at: p.clone().add(V(0, 2.5, 2.3)), to: p.clone().add(V(0, 0.1, -0.45)), wide: 66, tall: 0.62, shift: 0 }; };

visit({
  id: 'labyrinth', name: 'The Labyrinth', short: 'the lantern', painted: '../labyrinth.html', sit: 'Step through the arch', hello: 'In the maze, the first turn you want is the one worth noticing.',
  lines: ['Finding the arch by moonlight', 'Setting the lantern down'], background: '#33305f', fog: ['#373363', 0.026], exposure: 1.14, finish: { warmth: 0.03, saturation: 1.14 }, build,
  lumina: { at: [-1.22, null, 0.75], toward: [0.2, 5], sun: [4.2, 7.2, -5.5], sunColor: '#bcb4ff', sky: '#7c74b4', lamp: [0.5, 1.5, 2.6], lampColor: '#ffc890', lampStrength: 3 },
  roam: { from: [0.1, 9], face: [0, 0], at: [0, -4.2], reach: 14, eye: 3, light: 1.7 },
  views: {
    far: { at: [0.2, 1.7, 13.4], to: [0.15, 1.5, 4], wide: 60 }, path: { at: [-0.1, 1.55, 10.6], to: [0.1, 1.5, 4], wide: 62 },
    seat: { at: [0.1, 1.95, 4.35], to: [0.05, 0.62, -1.7], wide: 78 }, maze: { at: [0, 10.4, -6.2], to: [0, 0.4, -12.7], wide: 84, tall: 0.75 }, tokens: { at: [1.18, 2.0, 3.2], to: [1.7, 0.62, 2.02], wide: 80 },
    cross: { at: [0, 2.3, 2.6], to: [0, 0.5, -2.4], wide: 92 }, gate: { at: [-2.35, 1.35, -0.75], to: [-5.0, 0.6, -1.65], wide: 66 }, river: { at: [2.75, 1.5, -0.55], to: [4.95, -0.1, -1.75], wide: 66 }, amber: { at: [0.35, 1.35, -2.75], to: [1.05, 0.95, -5.3], wide: 64 },
  },
  spots: ({ world, h, button, link, row, choices, goTo }) => [
    { id: 'walk', label: 'Lantern path', hint: 'Walk the hedge maze', at: [0.1, 1.15, -7.6], hit: [0, 0.9, -9.5], size: [7, 1.6, 4], foot: [-3.3, -8.5], near: 0.9, aura: 1.5, view: 'maze', title: 'Find the moonflower', back: 'Back to the arch',
      open(body) {
        const status = h('p.ask', { 'aria-live': 'polite' }), pad = h('div.pad', { role: 'group', 'aria-label': 'Move the lantern' }), center = h('div', h('h3', 'A place to pause'), h('p', 'Which turn felt clear to you? Which one became clearer after trying it? No answer needs to be saved.'));
        const keys = Object.fromEntries(Object.keys(DIRS).map((d) => [d, button(d[0].toUpperCase() + d.slice(1), () => go(near(run.cell, DIRS[d])), 'quiet')]));
        for (const d of Object.keys(DIRS)) { keys[d].classList.add(`to-${d}`); pad.append(keys[d]); }
        const hint = button('Show next step', () => { run.hint = !run.hint; render(run.hint ? `Suggested path: ${Object.keys(DIRS).find((d) => near(run.cell, DIRS[d]) === nextOnPath(run.paths, run.cell))}.` : 'Suggestion hidden.'); }, 'quiet');
        const look = button('', () => { run.close = !run.close; see(1.4); render(); }, 'quiet'), see = (s) => goTo(run.close ? follow(run.cell) : 'maze', s, 1);
        const render = (message) => {
          const open = Object.keys(DIRS).filter((d) => run.paths[run.cell].has(near(run.cell, DIRS[d])));
          status.textContent = run.done ? 'You reached the moonflower. The lantern can rest.' : `${message || 'Lantern lit.'} Row ${Math.floor(run.cell / SIZE) + 1}, column ${(run.cell % SIZE) + 1}. Open paths: ${open.join(', ')}.`;
          for (const [d, b] of Object.entries(keys)) b.disabled = run.done || !open.includes(d);
          hint.disabled = run.done; hint.textContent = run.hint ? 'Hide next step' : 'Show next step'; hint.setAttribute('aria-pressed', String(run.hint)); look.textContent = run.close ? 'See the whole maze' : 'Walk closer'; center.hidden = !run.done; pad.hidden = run.done;
          world.show({ cell: run.cell, visited: run.visited, open: [...run.paths[run.cell]], hint: run.hint && !run.done ? nextOnPath(run.paths, run.cell) : null, done: run.done });
        };
        const go = (n) => { if (run.done || n < 0 || !run.paths[run.cell].has(n)) return; run.cell = n; run.visited.add(n); run.done = n === GOAL; world.step(n); if (run.close) see(0.9); render('Lantern moved.'); };
        const reset = () => { run.paths = generate((20789 + run.walk++ * 5981) >>> 0); run.cell = START; run.visited = new Set([START]); run.hint = run.done = false; world.plant(run.paths); world.put(START); if (run.close) see(0.9); render('The walk begins.'); };
        const press = (e) => { if (!KEYS[e.key] || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('textarea,select,input')) return; e.preventDefault(); go(near(run.cell, DIRS[KEYS[e.key]])); };
        addEventListener('keydown', press);
        body.append(h('p', 'Follow the open paths. Tap a lit ring, use the direction buttons, or press the arrow keys. A turn back is part of the walk.'), status, pad, center, row(hint, look, button('Reset walk', reset, 'quiet')));
        world.rings(true); world.onpick({ cell: go });
        if (run.paths) render(); else reset();
        if (run.close) see(1.6);
        return () => { removeEventListener('keydown', press); world.onpick(null); world.rings(false); };
      } },
    { id: 'tokens', label: 'Stone tokens', hint: 'The symbol table', at: [1.62, 0.98, 2.05], hit: [1.7, 0.6, 2.0], size: [1.8, 0.8, 0.9], aura: 1.1, view: 'tokens', title: 'Notice your first hunch',
      open(body) {
        let locked = false;
        const status = h('p.ask', { 'aria-live': 'polite' }), next = button('Next turn', () => { table.turn = table.turn === 4 ? 1 : table.turn + 1; draw(); status.textContent = `Turn ${table.turn} of 4. What catches your attention this time?`; tabs.querySelector('button')?.focus({ preventScroll: true }); });
        const draw = () => { table.target = crypto.getRandomValues(new Uint8Array(1))[0] % 4; locked = false; next.hidden = true; world.table(-1, -1); for (const b of tabs.querySelectorAll('button')) { b.disabled = false; b.setAttribute('aria-pressed', 'false'); } };
        const reveal = (i) => {
          if (locked) return;
          locked = true; world.table(i, table.target);
          [...tabs.querySelectorAll('button')].forEach((b, j) => { b.disabled = true; b.setAttribute('aria-pressed', String(j === i)); });
          status.textContent = `Turn ${table.turn} of 4. You chose ${SYMBOLS[i]}. The table drew ${SYMBOLS[table.target]}. ${table.turn === 4 ? 'Take a moment to notice how you chose.' : 'Continue whenever you’re ready.'}`;
          next.textContent = table.turn === 4 ? 'Play another set' : 'Next turn'; next.hidden = false; next.focus({ preventScroll: true });
        };
        const tabs = choices('Choose a symbol', SYMBOLS.map((s, i) => [i, s]), reveal, -1);
        body.append(row(link('Take the single-path Moonstone Walk', '../moonstone-walk.html'), link('Play the Wayside Trials', '../labyrinth-trials.html'), link('Visit the Prism Well', '../labyrinth.html#color-game'), link('Visit the Shape Reliquary', '../labyrinth.html#shape-game'), link('Explore the longer painted walk', '../labyrinth.html#lantern-walk')), h('p', 'Take up to four turns. Notice your first choice before revealing a randomly picked symbol. Every symbol has an equal chance each turn; a match is not evidence of psychic ability.'), tabs, status, row(next), h('p.reader-note', 'The Labyrinth doesn’t save your choices or grade your intuition. Want to see how chance varies across more turns? ', h('a', { href: '../explore.html#intuition' }, 'Try 20 turns at the Symbol Table'), '.'));
        table.turn = 1; draw(); status.textContent = 'Take a breath. Choose whichever symbol catches your attention.';
        world.onpick({ token: reveal });
        return () => { world.onpick(null); world.table(-1, -1); };
      } },
    { id: 'cross', label: 'The crossroads', hint: 'Try a first hunch', at: [0, 1.62, -0.6], hit: [0, 0.8, -0.6], size: [1.1, 1.7, 1.1], aura: 1.6, view: 'cross', title: 'What calls to you first?',
      open(body) {
        let picked = -1;
        const box = h('div', { 'aria-live': 'polite' }), tabs = choices('Pick a path', BEATS.map(([t], i) => [i, t]), (i) => {
          const changed = picked >= 0 && picked !== i; picked = i;
          [...tabs.querySelectorAll('button')].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
          goTo(BEATS[i][2], 2, 1);
          box.replaceChildren(h('h3', BEATS[i][0]), h('p', BEATS[i][1]), h('p.ask', changed ? 'What made the other path feel different when you came back to it? Changing your mind is part of the game.' : 'Did the new detail change what you wanted to do? You can stay with your first choice, try another path, or stop.'), row(button('Start over', () => { picked = -1; box.replaceChildren(); for (const b of tabs.querySelectorAll('button')) b.setAttribute('aria-pressed', 'false'); goTo('cross', 2, 1); tabs.querySelector('button')?.focus({ preventScroll: true }); }, 'quiet')));
        }, -1);
        body.append(h('p', 'Pick a path before explaining why. Then notice what changes as you learn a little more.'), tabs, box);
      } },
  ],
});
