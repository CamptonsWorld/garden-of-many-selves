// Healing Waters, after art/water-room.webp and water-path.webp. The rules it keeps: world/places/water/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, ease, fbm, glow, lerp, rng, sheet, taperTube, TAU, time, tinted, V } from './kit.js';
import { visit } from './visit.js';
import { writing } from './rites.js';

const POOL = 0.31, R = 2.0, STONE = V(0, 0, -2.62), SIGN = V(0, 1.5, -2.2);
// the creek: where it runs, and how high the water stands on each of its three steps
const CREEK = new THREE.CatmullRomCurve3([[2.2, -11], [3.2, -7.6], [3.7, -5.2], [4.0, -2.9], [4.3, -0.8], [4.4, 1.4], [5.0, 3.8], [6.4, 6.6], [8.6, 9.6]].map(([x, z]) => V(x, 0, z)));
const LINE = CREEK.getSpacedPoints(90);
const half = (z) => lerp(0.75, 1.75, ease((z + 8) / 10));
const LEVELS = [[-99, -5.4, 0.52], [-5.4, -3.1, 0.06], [-3.1, 99, -0.42]];
const level = (z) => LEVELS.find(([a, b]) => z >= a && z < b)[2];
const creekAt = (x, z) => { let d = 99, w = 1; for (const p of LINE) { const e = Math.hypot(x - p.x, z - p.z); if (e - half(p.z) < d - w) { d = e; w = half(p.z); } } return Math.min(d - w, Math.hypot(x - 3.0, z - 0.95) - 0.85); };

async function build(w) {
  const { root, add, std, mats, leaf } = w, cut = w.planar, stone = mats.masonry, rock = { color: '#cdb9a6', moss: 0.82 };
  w.land({ paths: [[[0.5, 14], [0.9, 10.5], [-0.2, 7.2], [-0.1, 4.4], [0, 2.4]], [[-0.4, 4.6], [-2.4, 2.4], [-2.9, 0], [-2.6, -2.2], [-3.8, -4.6], [-4.4, -8]]], width: 0.85, clear: [[0, 0, 2.3]], rise: 2.2, rough: 0.6, seed: 31, soil: '#7a4f38', moss: '#56702f', deep: '#34502a', litter: '#86603a', pathColor: '#a5745c',
    shape: (x, z, y) => { const d = creekAt(x, z), l = level(z), bank = Math.max(y, l + 0.12); return Math.hypot(x, z) < 1.8 ? -0.3 : d < 0.9 ? lerp(l - 0.5, bank, ease((d + 0.35) / 1.1)) : y; },
    tint: (x, z, d, c) => { const e = creekAt(x, z); if (e < 0.25) c.lerp(new THREE.Color('#5a5a44'), ease((0.25 - e) * 3)); c.lerp(new THREE.Color('#9a6c55'), ease((0.95 - d + (fbm(x * 1.6, z * 1.6, 12) - 0.5) * 2.4) * 2.2) * 0.85); if (d < 0.8 && Math.hypot(x, z) > 2.2) c.lerp(new THREE.Color('#d8ab8a'), ease((fbm(x * 1.9, z * 1.9, 7) - 0.46) * 5) * 0.6 * ease((0.8 - d) * 3)); } });

  // ---- the pool: a mossy ring, its steps, its clear water ----------------------------------------------------------------------------------
  const off = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); };
  const FRONT = 0.48, SPILL = 1.13;
  add(cut(w.wall({ from: -Math.PI, to: Math.PI, y0: -0.35, y1: 0.36, row: 0.36, long: 0.62, deep: 0.5, radius: R, seed: 12, ...rock, skip: (a, y) => off(a, 0) < FRONT || (off(a, SPILL) < 0.17 && y > 0.2) })), stone);
  const top = []; const r0 = rng(5); for (let a = FRONT + 0.1; a < TAU - FRONT - 0.05;) { const l = r0.in(0.26, 0.44); if (off(a + l / 2, SPILL) > 0.28) top.push(w.block(l * R * 0.97, r0.in(0.13, 0.2), r0.in(0.5, 0.62), Math.round(a * 50), { ...rock, moss: 0.62, wear: 0.05 }).rotateY(a + l / 2).translate(Math.sin(a + l / 2) * R, 0.42, Math.cos(a + l / 2) * R)); a += l; }
  add(cut(w.join(top)), stone);
  // the two shoulders beside the steps, and the steps
  w.rocks([[-1.32, 2.16, 0.34, 5, 0.05], [1.36, 2.16, 0.36, 7, 0.05], [1.62, 2.72, 0.25, 9], [-1.62, 2.65, 0.24, 11]], { tone: '#f2dfce', moss: 1 });
  const st = [0, 1, 2].map((i) => w.wall({ from: -FRONT + 0.02 - i * 0.015, to: FRONT - 0.02 + i * 0.015, y0: -0.3, y1: 0.33 - i * 0.145, row: 0.64, long: 0.7, deep: 0.46, radius: R + 0.02 + i * 0.36, seed: 40 + i, color: '#dcc6ae', moss: 0.08 }));
  add(cut(w.join(st)), stone);
  // the pool's floor: pale stones under clear water
  w.flags([-1.9, 1.9, -1.9, 1.9], (x, z) => Math.hypot(x, z) < 1.8, { step: 0.36, size: [0.17, 0.22], seed: 91, tone: '#bfe0cf' });
  const ringShape = (r) => new THREE.Shape(Array.from({ length: 72 }, (_, i) => new THREE.Vector2(Math.cos((i / 72) * TAU) * r, Math.sin((i / 72) * TAU) * r)));
  const pool = w.water(ringShape(1.95), { y: POOL, deep: '#0f6a66', shallow: '#4fb79a', mirror: 0.72, chop: calm ? 0.12 : 0.26, flow: [0.01, 0.016], tint: '#f2fff2', murk: 1.15, bed: () => -0.28, res: 0.55 });

  // ---- the standing stone and its sign --------------------------------------------------------------------------------------------------------
  const slab = new THREE.Shape(), W = 1.42, H = 2.3;
  slab.moveTo(-W, -0.4); slab.lineTo(-W * 1.0, 0.9); slab.bezierCurveTo(-W * 0.98, H * 0.86, -W * 0.5, H * 1.06, 0.04, H * 1.08); slab.bezierCurveTo(W * 0.58, H * 1.06, W * 0.98, H * 0.82, W, 0.85); slab.lineTo(W, -0.4); slab.lineTo(-W, -0.4);
  const tablet = new THREE.ExtrudeGeometry(slab, { depth: 0.42, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 4, curveSegments: 30, steps: 2 }).translate(0, 0, -0.2);
  const tone = w.stoneTint('#c9a78f', 0.3, 4);
  add(cut(tinted(tablet, tone)), stone, { at: [STONE.x, STONE.y, STONE.z - 0.1] });
  const wideAt = (y) => W * 1.05 * (y < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - ((y - 0.8) / 1.72) ** 2.3)));
  const front = sheet(56, 56, (u, v, q) => { const y = -0.3 + v * 2.8, s1 = u * 2 - 1, x = s1 * wideAt(y); q.set(x, y, 0.27 - 0.34 * Math.max(Math.abs(s1) ** 7, v ** 14) + (fbm(x * 2.2, y * 2.2, 3) - 0.5) * 0.14 + (fbm(x * 8, y * 8, 5) - 0.5) * 0.04); }).toNonIndexed();
  front.computeVertexNormals();
  add(cut(tinted(front, (q, n, c) => { tone(q, n, c); c.lerp(new THREE.Color('#6d5c62'), ease((fbm(q.x * 1.7, q.y * 1.7, 8) - 0.42) * 4) * 0.5); c.lerp(new THREE.Color('#6f7f3a'), ease((0.75 - q.y) * 1.4) * ease((fbm(q.x * 3, q.y * 3, 2) - 0.4) * 5) * 0.75); })), std({ map: stone.map, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { at: STONE });
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb53e').multiplyScalar(2.2), fog: false }), coil = [], cy = SIGN.y - 0.12;
  for (let i = 0; i <= 90; i++) { const t = i / 90, a = Math.PI / 2 + t * TAU * 2.75, r = 0.37 * (1 - t) ** 0.9; coil.push(V(SIGN.x + Math.cos(a) * r, cy + Math.sin(a) * r, SIGN.z)); }
  const sign = w.group([0, 0, 0]);
  add(w.join([taperTube(coil, () => 0.0155, { seg: 200, round: 7 }), taperTube([V(0, SIGN.y + 0.5, SIGN.z), V(0, SIGN.y, SIGN.z), V(0, SIGN.y - 0.62, SIGN.z)], (t) => 0.0155 * (1 - t * 0.35), { seg: 20, round: 7 }), taperTube([V(-0.2, SIGN.y + 0.5, SIGN.z), V(0, SIGN.y + 0.505, SIGN.z), V(0.2, SIGN.y + 0.5, SIGN.z)], () => 0.0155, { seg: 10, round: 7 })]), lit, { to: sign, cast: false, get: false });
  const halos = [[0, cy, 1.7, 0.2], [0, cy, 0.9, 0.3], [0, SIGN.y + 0.5, 0.7, 0.3]].map(([x, y, s, k]) => { const g = glow(V(x, y, SIGN.z + 0.05), s, '#ffa63a', k); root.add(g); return g; });
  const signLight = w.flame(V(0, cy, SIGN.z + 0.5), { color: '#ffab4a', strength: 1.15, reach: 4, halo: 0 });
  // ivy round its shoulders
  const edge = (t) => { const p = slab.getPointAt(clamp(0.1 + t * 0.62)); return [p.x * 0.99, p.y * 1.0 + 0.02, STONE.z + 0.28]; };
  const rim = Array.from({ length: 12 }, (_, i) => edge(i / 11)), outward = (p, r) => V(p.x * 0.5 + (r ? r() - 0.5 : 0), (p.y - 1.1) * 0.5 + 0.15, 0.8).normalize();
  for (const [s, o] of [[3, { size: 0.16, every: 0.007, spread: 0.2 }], [4, { size: 0.13, every: 0.008, spread: 0.3 }], [5, { size: 0.18, every: 0.01, spread: 0.16 }]]) w.climb(s, rim.map(([x, y, z], i) => [x * (1 + s * 0.006), y + Math.sin(i * s) * 0.04, z - s * 0.03 + 0.1]), outward, { color: '#648d36', ...o });
  w.climb(8, [[-1.6, 0, -2.3], [-1.45, 0.7, -2.28], [-1.3, 1.35, -2.3]], () => V(-0.2, 0.1, 1), { size: 0.16, every: 0.012, spread: 0.22, color: '#648d36' });
  w.climb(9, [[1.6, 0, -2.3], [1.48, 0.7, -2.28], [1.3, 1.3, -2.3]], () => V(0.2, 0.1, 1), { size: 0.16, every: 0.012, spread: 0.22, color: '#648d36' });
  // the spout: a hollowed stone, and what falls from it
  add(cut(tinted(sheet(40, 18, (u, v, q) => { const a = u * TAU, k = v < 0.5 ? v * 2 : 2 - v * 2, r = Math.sin(k * 1.45) * (v < 0.5 ? 1 : 0.86), y = v < 0.5 ? -0.24 + 0.26 * k ** 1.5 : 0.02 - (1 - k) * 0.13; q.set(Math.cos(a) * r * 0.46 * (1 + 0.06 * Math.sin(a * 5)), y - (Math.sin(a) > 0.6 && v > 0.4 ? 0.02 : 0), Math.sin(a) * r * 0.36); }).toNonIndexed(), w.stoneTint('#cbb39a', 0.5, 9))), std({ map: stone.map, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), { at: [0.1, 0.86, -1.98] });
  const bowlWater = add(new THREE.CircleGeometry(0.37, 28).rotateX(-Math.PI / 2).scale(1, 1, 0.75), std({ color: '#8fd0bb', roughness: 0.08, metalness: 0.2, emissive: '#2c6b58', emissiveIntensity: 0.4 }), { at: [0.1, 0.86, -1.98], cast: false });
  w.fall([[0.16, 0.87, -1.8], [0.18, 0.86, -1.62], [0.2, 0.74, -1.52], [0.21, 0.32, -1.46]], [1, 0, 0.1], 0.2, { strength: 0.95, speed: 0.9 });
  w.foam([0.21, 0.35, -1.42], 0.26);
  // the spill into the creek
  const sp = V(Math.sin(SPILL), 0, Math.cos(SPILL)), side = [Math.cos(SPILL), 0, -Math.sin(SPILL)], over = (d, y) => [sp.x * d, y, sp.z * d];
  w.fall([over(1.75, 0.32), over(2.15, 0.315), over(2.36, 0.2), over(2.46, -0.4)], side, 0.46, { strength: 0.95, speed: 1.1 });
  w.foam(over(2.6, -0.38), 0.5);

  // ---- the creek ----------------------------------------------------------------------------------------------------------------------------------
  const brook = { deep: '#0e3a3c', shallow: '#3f8474', plain: '#8fa562', mirror: 0.62, murk: 0.5 };
  const bank = (z0, z1, wide) => { const pts = LINE.filter((p) => p.z > z0 && p.z < z1), l = [], rr = []; for (const p of pts) { l.push(new THREE.Vector2(p.x - half(p.z) - wide, -p.z)); rr.unshift(new THREE.Vector2(p.x + half(p.z) + wide, -p.z)); } return new THREE.Shape([...l, ...rr]); };
  w.water(bank(-12, -5.3, 0.7), { y: 0.52, ...brook, flow: [0.01, -0.08], chop: 0.8 });
  w.water(bank(-5.6, -3.0, 0.7), { y: 0.06, ...brook, flow: [0.01, -0.09], chop: 0.9 });
  const main = new THREE.Shape([...bank(-3.4, 12, 1.0).getPoints()]);
  w.water(main, { y: -0.42, ...brook, flow: [-0.02, -0.06], chop: 0.7 });
  w.water(ringShape(1.25).clone(), { y: -0.421, ...brook, flow: [-0.05, 0.0], chop: 0.6, bed: (x, z) => w.ground(x + 3.0, z + 0.95) }).mesh.position.set(3.0, -0.421, 0.95);
  for (const [x, z, a, b, wide] of [[3.45, -5.5, 0.55, 0.08, 1.0], [4.25, -5.35, 0.54, 0.08, 0.5], [3.75, -3.2, 0.09, -0.4, 0.9], [4.6, -3.0, 0.09, -0.4, 0.6]]) { w.fall([[x, a, z - 0.3], [x, a, z], [x + 0.02, (a + b) / 2 + 0.08, z + 0.14], [x + 0.04, b, z + 0.2]], [1, 0, 0.1], wide, { strength: 0.95, speed: 1.2 }); w.foam([x, b + 0.03, z + 0.32], wide * 0.6); }
  w.rocks([[2.65, -5.5, 0.42, 21], [3.95, -5.6, 0.26, 23, 0.3], [4.85, -5.5, 0.55, 25], [2.85, -3.2, 0.4, 27], [4.22, -3.15, 0.24, 29, -0.15], [5.35, -3.0, 0.5, 31], [2.7, -1.7, 0.5, 33], [3.05, -0.5, 0.34, 35, -0.45], [5.9, -1.4, 0.75, 37], [6.3, 0.8, 0.8, 39], [4.6, 0.2, 0.22, 41, -0.62], [5.2, 2.0, 0.24, 43, -0.62], [3.7, 2.35, 0.3, 45, -0.55], [4.3, 3.7, 0.34, 47, -0.58], [2.75, 2.5, 0.3, 49], [3.0, 4.2, 0.4, 51], [6.9, 3.4, 0.85, 53], [2.3, 3.6, 0.35, 55], [5.5, 4.9, 0.3, 57, -0.6], [1.9, -7.6, 0.6, 59], [5.2, -7.6, 0.8, 61], [6.2, -4.6, 0.9, 63]], { tone: '#e6d6d6', moss: 0.8 });
  w.rocks([[-2.0, 4.6, 0.34, 71], [-2.7, 5.5, 0.45, 73], [-1.9, 3.5, 0.22, 75], [2.3, 5.4, 0.4, 77], [2.7, 6.8, 0.42, 79], [-3.9, 1.0, 0.5, 81], [-4.0, -1.9, 0.6, 83]], { tone: '#efdcd0', moss: 0.9 });

  // ---- what stands on the rim ---------------------------------------------------------------------------------------------------------------------------
  // the star lantern: a pierced clay pot with a light in it
  const pot = w.group([-1.42, 0.5, -1.42]);
  add(w.round([[0.12, 0], [0.16, 0.02], [0.17, 0.1], [0.165, 0.3], [0.15, 0.36], [0.12, 0.35], [0.13, 0.3]], { color: '#a9754a', moss: 0.02, sides: 32 }), std({ vertexColors: true, roughness: 0.8, emissive: '#7a3208', emissiveIntensity: 0.15, side: THREE.DoubleSide }), { to: pot });
  const star = new THREE.Shape(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU, d = i % 2 ? 0.026 : i % 4 ? 0.062 : 0.085; return new THREE.Vector2(Math.sin(a) * d, Math.cos(a) * d); })), shine = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd389').multiplyScalar(2.6), side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5, g = w.group([Math.sin(a) * 0.173, 0.19, Math.cos(a) * 0.173], a, pot); add(new THREE.ShapeGeometry(star), shine, { to: g, cast: false, get: false }); for (const [x, y] of [[-0.085, 0.1], [0.085, 0.1], [-0.085, -0.1], [0.085, -0.1]]) add(new THREE.CircleGeometry(0.013, 10), shine, { to: g, at: [x, y, -0.003], cast: false, get: false }); }
  w.flame(V(-1.36, 0.74, -1.18), { strength: 1.5, reach: 3.2, size: 0.8, halo: 0.16 });
  const cairn = w.group([-0.98, 0.5, -1.72]); let y = 0; for (const [a, b, c, n] of [[0.15, 0.062, 0.12, 1], [0.12, 0.052, 0.1, 2], [0.092, 0.045, 0.08, 3], [0.066, 0.036, 0.058, 4], [0.042, 0.028, 0.038, 5]]) { add(new THREE.SphereGeometry(1, 24, 16), w.once(`river${n % 3}`, () => std({ color: ['#a99484', '#8d7f78', '#bda893'][n % 3], roughness: 0.75 })), { to: cairn, at: [Math.sin(n * 2) * 0.01, y + b, Math.cos(n * 3) * 0.008], scale: [a, b, c], turn: [0, n, 0.04 * Math.sin(n * 4)] }); y += b * 1.9; }
  // the lotus in its bowl: it opens for a moment that is kept
  const dish = w.group([-0.6, 0.52, -1.86]);
  add(w.round([[0.05, 0], [0.1, 0.01], [0.15, 0.06], [0.155, 0.08], [0.14, 0.07], [0.08, 0.03], [0, 0.03]], { color: '#b99a7c', moss: 0.1 }), w.once('clay', () => std({ vertexColors: true, side: THREE.DoubleSide })), { to: dish });
  const petals = [], pink = std({ color: '#f7bfdc', emissive: '#c8408a', emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.6 });
  for (const [n, tilt, l, o] of [[9, 1.15, 0.13, 0], [8, 0.75, 0.125, 0.3], [6, 0.35, 0.105, 0.1]]) for (let i = 0; i < n; i++) { const g = w.group([0, 0.05, 0], (i / n) * TAU + o, dish), m = add(sheet(6, 8, (u, v, q) => q.set((u - 0.5) * 0.062 * Math.sin(Math.PI * (0.12 + v * 0.83)), v * l, 0.03 * Math.sin(v * 2.6) - Math.abs(u - 0.5) * 0.02)), pink, { to: g, turn: [tilt, 0, 0], cast: false }); petals.push([m, tilt]); }
  add(new THREE.SphereGeometry(0.018, 12, 8), std({ color: '#f5cf5a', emissive: '#a86a10', emissiveIntensity: 0.6 }), { to: dish, at: [0, 0.075, 0] });

  // ---- trees and growing things ---------------------------------------------------------------------------------------------------------------------------------
  const green = leaf('spray', '#8fae3f', { glow: 2 }), soft = leaf('spray', '#a9bb57', { glow: 2.2 }), cool = leaf('spray', '#6f8f4a', { glow: 1.6 }), maple = leaf('ivy', '#a5c03f', { glow: 2.2, sway: 0.02 });
  w.oldTree(17, [[-4.3, -0.2, 3.9], [-4.2, 1.2, 3.6], [-3.7, 2.3, 3.0], [-2.6, 3.0, 2.2], [-0.9, 3.4, 1.5], [1.4, 3.4, 1.1], [3.2, 3.1, 0.9]], [0.66, 0.5, 0.38, 0.25, 0.15, 0.08, 0.02], { leaves: maple, size: 0.3, roots: 9, moss: 0.95, limbs: [[0.32, [-1.5, 2, 0.3], 0.2], [0.5, [0.3, 1.1, 1.0], 0.1], [0.68, [0.8, -0.35, 0.9], 0.05], [0.82, [0.6, 0.5, -0.5], 0.035]],
    clumps: [[-4.8, 4.4, 3.6, 1.4, 170], [-3.0, 3.75, 2.6, 0.8, 70], [-1.5, 3.95, 1.9, 0.75, 60], [0.0, 3.85, 1.2, 0.75, 56], [1.6, 3.75, 1.2, 0.7, 50], [2.9, 3.4, 0.9, 0.55, 40], [3.5, 3.0, 0.8, 0.3, 16], [-0.4, 3.2, 1.9, 0.3, 14], [0.9, 3.15, 1.7, 0.28, 12], [-1.6, 3.0, 2.0, 0.34, 18], [2.3, 2.92, 1.3, 0.32, 16]] });
  w.oldTree(19, [[7.8, -0.6, 1.2], [7.6, 1.2, 1.1], [7.0, 2.8, 1.2], [5.8, 4.1, 1.5], [4.3, 4.7, 1.9]], [0.5, 0.38, 0.28, 0.14, 0.03], { leaves: maple, size: 0.3, roots: 6, moss: 0.8, clumps: [[7.4, 4.6, 1.2, 1.2, 130], [5.8, 4.8, 1.5, 0.9, 100], [4.5, 4.6, 1.9, 0.6, 60]] });
  w.woods({ seed: 91, count: 64, tries: 3000, from: 6.5, to: 24, apart: 1.9, avoid: (x, z) => creekAt(x, z) < 0.6 || (z > 2.5 && Math.abs(x) < 4.6) || (Math.abs(x) < 1.3 && z < 0 && z > -8), mix: [['oak', green, 4], ['young', soft, 3], ['oak', cool, 2]] });
  w.farWoods({ sky: ['#8f9a56', '#b3b45e', '#98a052', '#4a5c30'], layers: [['#9aa650', '#c3bf62', '#979a58'], ['#748c3c', '#a0a648', '#7e7c46'], ['#54703a', '#8a9a3e', '#665f3c']], mist: '#8f9a56', sun: V(-2, 3, -9), sunColor: ['rgba(255,240,180,1)', 'rgba(246,208,120,.6)', 'rgba(150,130,60,0)'], sunSize: 460, seed: 12, thick: 0.42 });
  w.mist([[-4, 0.7, -5, 7], [2, 0.6, -8, 9], [6, 0.4, -5, 7], [-5, 0.8, 6, 5], [5.5, 0.2, 5, 5]], '#dfe3a8', 0.13);
  w.rays([[-1.8, 3.4, -4.2, 1.0, 0.5, 0.42, 9], [-0.6, 3.5, -4.6, 0.7, 0.46, 0.38, 9], [0.8, 3.6, -4.9, 1.1, 0.4, 0.34, 9], [-3.2, 3.3, -4.4, 1.2, 0.26, 0.48, 9], [3.0, 3.4, -6, 0.9, 0.22, 0.3, 8]], '#ffe49a');
  w.ferns([[-2.3, 4.9, 0.8], [-1.55, 3.3, 0.45], [-3.2, 2.4, 0.6], [2.0, 4.3, 0.55], [2.5, 5.6, 0.7], [-2.1, -2.6, 0.75], [2.1, -2.6, 0.7], [6.2, 2.3, 0.75], [5.9, -2.6, 0.75], [2.4, -4.4, 0.6], [-3.6, -3.4, 0.7], [1.7, 7.2, 0.7], [-1.9, 7.3, 0.7]], '#93b441');
  w.spires([[-1.95, -2.25, 1.15, 'lupin', 7], [-2.9, -2.4, 0.8, 'lupin', 5], [1.95, -2.3, 1.1, 'lupin', 7], [2.35, -1.85, 0.75, 'lupin', 5], [-1.75, 4.35, 0.34, 'white', 8], [-1.5, 4.75, 0.3, 'white', 6], [2.2, 4.75, 0.36, 'white', 6], [-3.6, 3.0, 0.6, 'lupin', 5], [6.1, -3.6, 0.7, 'lupin', 8], [5.0, -6.3, 0.7, 'lupin', 8], [1.6, -6.2, 0.7, 'lupin', 8], [-4.6, -3.2, 0.7, 'lupin', 7]], '#7f9c3f');
  w.beds([[-1.55, 5.5, 'violet', { count: 18, size: 0.1 }], [-1.15, 4.15, 'violet'], [1.35, 3.6, 'violet'], [1.6, 4.7, 'violet', { count: 18, size: 0.095 }], [1.25, 5.9, 'lilac'], [-2.4, 1.9, 'violet'], [-2.35, 0.9, 'white'], [-2.45, -0.9, 'white'], [-2.4, -1.4, 'lilac'], [2.3, -1.2, 'white'], [-1.3, 6.9, 'white'], [1.6, 7.9, 'violet'], [5.9, 2.9, 'white'], [5.7, -2.0, 'lilac', { count: 26, spread: 0.6 }], [2.2, -5.0, 'lilac', { count: 26, spread: 0.6 }], [6.4, -0.4, 'lilac', { count: 26, spread: 0.6 }], [-3.8, -2.6, 'lilac', { count: 26, spread: 0.6 }], [5.6, -5.2, 'white', { count: 20, spread: 0.5 }], [2.5, 1.9, 'violet']], '#86a53f');
  w.grass({ count: 9000, reach: 11, from: 2.4, color: '#88a83c', gap: 0.35, size: [0.08, 0.22], avoid: (x, z) => creekAt(x, z) < 0.3 || Math.hypot(x, z) < 2.4 });
  const r2 = rng(404), floor = [], far = [];
  for (let i = 0; i < 400 && floor.length < (w.phone ? 34 : 64); i++) { const a = r2() * TAU, d = r2.in(4.5, 13), x = Math.sin(a) * d, z = Math.cos(a) * d; if (w.pathDistance(x, z) < 1.1 || creekAt(x, z) < 0.5 || (z > 3 && Math.abs(x) < 2.4)) continue; floor.push([x, z, r2.in(0.5, 0.95)]); if (far.length < 26) far.push([x + r2.in(-0.8, 0.8), z + r2.in(-0.6, 0.6), r2.pick(['lilac', 'lilac', 'violet', 'white']), { count: 22, spread: 0.6 }]); }
  w.ferns(floor, '#7f9c3a');
  w.beds(far.filter(([x, z]) => w.pathDistance(x, z) > 0.9 && creekAt(x, z) > 0.3), '#7b983a');
  // low bushes where the wood begins
  const bush = [], r3 = rng(77);
  for (let i = 0; i < 300 && bush.length < (w.phone ? 18 : 32); i++) { const a = r3.in(1.7, TAU - 1.7), d = r3.in(6, 12.5), x = Math.sin(a) * d, z = Math.cos(a) * d; if (w.pathDistance(x, z) < 1.3 || creekAt(x, z) < 0.8 || bush.some((b) => Math.hypot(b[0] - x, b[2] - z) < 1.3)) continue; const k = r3.in(0.5, 0.95); bush.push([x, w.ground(x, z) + k * 0.55, z, k, 46]); }
  w.oldTree(23, [[-9, -0.4, -9], [-9, 0.3, -9.1], [-9.1, 0.8, -9]], [0.1, 0.07, 0.02], { leaves: leaf('spray', '#5f7d31', { glow: 1.2 }), size: 0.34, roots: 2, clumps: bush });
  // lily pads in the slack water
  const pad = w.once('pad', () => std({ color: '#7fa044', side: THREE.DoubleSide, roughness: 0.6 })), padG = new THREE.CircleGeometry(0.15, 24, 0.25, TAU - 0.5).rotateX(-Math.PI / 2);
  for (const [x, z, s] of [[5.75, 3.0, 1], [6.0, 3.35, 1.2], [5.5, 3.35, 0.8], [5.95, 2.65, 0.9], [6.3, 3.0, 0.8]]) add(padG, pad, { at: [x, -0.405, z], scale: s, turn: [0, x * 9, 0], cast: false });
  w.blooms([[5.8, -0.36, 3.1, 0.14, [0, 1, 0.5]], [6.05, -0.36, 2.75, 0.12, [0, 1, 0.5]]], 'white');
  const petal = w.bloom('pink');
  w.fallen(91, 34, (r) => { const a = r() * TAU, d = 1.75 * Math.sqrt(r()); return d > 0.5 ? [Math.sin(a) * d, POOL + 0.008, Math.cos(a) * d] : null; }, petal, [0.03, 0.055]);

  // ---- light ----------------------------------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: [-3.4, 7.4, -5.4], color: '#ffdd95', strength: 4.8, reach: 8.5, at: [0.4, 0, 0.6] });
  w.soft({ sky: '#c9d6a8', earth: '#6b4c30', strength: 1.25, fill: '#fff0d2', fillStrength: 1.45, from: [2, 5, 9] });
  w.dust([[-4, 0.1, -4], [5, 3, 5]], { count: 170, color: '#fff0b0', size: 0.019 });
  const restLight = glow(V(0.4, 0.8, 0.4), 0.6, '#ffe6a6', 0); root.add(restLight);

  // a light let go on the water: from the pool, over the spill, away down the creek
  const boat = new THREE.CatmullRomCurve3([V(-0.1, POOL + 0.04, 0.9), V(0.7, POOL + 0.04, 0.8), V(...over(1.8, 0.36)), V(...over(2.4, 0.12)), V(...over(2.7, -0.36)), V(3.7, -0.36, 1.8), V(4.6, -0.36, 3.4), V(5.8, -0.36, 5.6), V(7.8, -0.36, 8.6)]), ember = glow(V(), 0.55, '#ffd07a', 0);
  root.add(ember);
  let want = 0, held = 0, rest = 0, resting = 0, sail = -1, next = 2;
  return {
    pool, sign,
    lift(on) { want = on ? 1 : 0; },
    rest(on) { rest = on ? 1 : 0; },
    release() { sail = 0; pool.ripple(-0.1, 0.9, 1.2); },
    tap(ray) { const hit = ray.intersectObject(pool.mesh, false)[0]; if (hit && Math.hypot(hit.point.x, hit.point.z) < 1.9) pool.ripple(hit.point.x, hit.point.z, 0.9); },
    update(dt) {
      const t = time.value, k = Math.min(1, dt * 1.6), step = calm ? 1 : k;
      held += (want - held) * step;
      resting += (rest - resting) * step;
      const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.9), on = 1 + held * 0.7 + pulse * 0.14;
      lit.color.set('#ffb53e').multiplyScalar(1.9 * on);
      halos.forEach((g) => (g.material.opacity = Math.min(1, g.userData.base * on * 0.95)));
      signLight.bright = on;
      petals.forEach(([m, tilt], i) => (m.rotation.x = tilt * (0.82 + 0.18 * held) + (calm ? 0 : Math.sin(t * 0.7 + i) * 0.015)));
      pink.emissiveIntensity = 0.35 + held * 0.35;
      const up = calm ? 0.5 : 0.5 + 0.5 * Math.sin((t * TAU) / 7);
      restLight.position.set(0.3, 0.65 + up * 0.4, 0.2);
      restLight.material.opacity = resting * (0.3 + 0.35 * up);
      if (sail >= 0) { sail += calm ? 1 : dt / 14; if (sail >= 1) { sail = -1; ember.material.opacity = 0; } else { boat.getPointAt(sail, ember.position); ember.position.y += Math.sin(t * 3) * 0.006; ember.material.opacity = 0.95 * ease(sail * 12) * ease((1 - sail) * 5); } }
      if (!calm && t > next) { const q = rng(Math.floor(t * 77)); pool.ripple(q.in(-1.2, 1.2), q.in(-0.6, 1.2), 0.3); next = t + q.in(4, 8); }
      bowlWater.position.y = 0.86 + (calm ? 0 : Math.sin(t * 2.2) * 0.002);
    },
  };
}

// the offerings, in the site's own words (services.html)
const BOOK = 'https://planoly.store/danidownloads';
const OFFERS = [
  ['Reiki Sessions', 'Complementary wellness', 'A quiet space to pause and receive. See Dani Downloads for current session details or availability.', [['Arrive', 'Settle in. There’s nothing you need to prepare.'], ['Receive', 'A quiet session of Reiki with Dani.'], ['Return gently', 'Take a moment before stepping back into your day.']], 'Check Reiki availability', 'Reiki is a complementary wellness practice, not medical care.'],
  ['General Question Reading', 'Personal reading', 'Bring one question or situation you’d like to explore. The reading offers space for reflection and perspective.', [['Bring a question', 'Choose one question or situation that’s on your mind.'], ['The reading', 'Dani offers a reading around what you brought.'], ['Take it with you', 'Keep what resonates. Note it in your Atlas if you like.']], 'Check reading availability', 'Readings are for reflection and perspective, not predictions or professional advice.'],
];
visit({
  id: 'water', name: 'Healing Waters', short: 'the spring', painted: '../map.html#room-water', sit: 'Come to the spring', hello: 'Rest by the shrine, or open Dani’s offerings when you feel ready.',
  lines: ['Following the sound of water', 'Letting the spring fill'], background: '#8f9a56', fog: ['#939c58', 0.027], exposure: 1.02, finish: { warmth: 0.1, saturation: 1.12 }, build,
  lumina: { at: [-2.15, null, -1.65], toward: [0.4, 5], sun: [-3.4, 7.4, -5.4], sunColor: '#ffdd95', sky: '#a5b088', lamp: [-1.2, 1.2, -1], lampStrength: 2.4 },
  roam: { from: [0.4, 9], face: [0.2, 0], at: [-0.4, 1.4], reach: 8, block: (x, z) => Math.hypot(x, z) < R || creekAt(x, z) < 0.12 },
  views: {
    far: { at: [0.7, 1.9, 12.6], to: [0.5, 0.9, 0], wide: 62 }, path: { at: [0.25, 1.75, 8.9], to: [0.55, 0.85, 0], wide: 64 },
    seat: { at: [0.15, 1.6, 5.9], to: [0.55, 0.92, -0.6], wide: 72 }, shrine: { at: [0.05, 1.35, 1.2], to: [0.02, 1.32, -2.4], wide: 64 },
    bank: { at: [0.7, 1.2, 3.9], to: [0.9, 0.8, -1], wide: 80 }, water: { at: [0.1, 1.55, 2.9], to: [0, 0.25, 0], wide: 64 },
  },
  spots: ({ world, h, button, link, row, choices }) => [
    { id: 'shrine', label: 'Shrine', hint: 'Reiki and Dani’s sessions', at: [0, 1.0, -2.1], hit: [0, 1.35, -2.4], size: [2.3, 1.9, 0.6], aura: 2.4, view: 'shrine', title: 'Sessions with Dani',
      open(body) {
        world.lift(true);
        const box = h('div');
        const show = (i) => { const [name, kind, say, steps, go, fine] = OFFERS[i]; box.replaceChildren(h('p.eyebrow', kind), h('h3', name), h('p', say), h('ol.kept', ...steps.map(([a, b]) => h('li', h('b', a), h('p', b)))), row(link(`${go} ↗`, BOOK, 'primary')), h('p.reader-note', fine)); };
        body.append(h('p', 'Personal readings and Reiki, offered beside the spring where the Garden’s water runs clear.'), choices('Choose an offering', OFFERS.map(([n], i) => [i, n]), show, 0), box,
          h('p.reader-note', 'Current prices, availability and booking details are handled at Dani Downloads, outside the Garden.'), row(link('All offerings', '../services.html?from=water'), link('Try a free card pile', './oracle.html')));
        show(0);
        return () => world.lift(false);
      } },
    { id: 'bank', label: 'Quiet bank', hint: 'Take an unpaced pause', at: [1.75, 0.55, 2.35], hit: [1.3, 0.4, 2.5], size: [1.2, 0.8, 1.0], aura: 1.4, view: 'bank', bare: true, title: 'Nothing to finish', back: 'I’m ready to leave the water',
      open(body) { world.rest(true); body.append(h('p', 'Let the moment be as short or as long as you need. You don’t have to count, breathe a certain way, or feel any different.'), h('p.soft', 'Watch the water, or follow the soft light over it.'), row(link('Follow a faint glint behind the spring','../heart-cave.html?from=water-3d'))); return () => world.rest(false); } },
    { id: 'still', label: 'Still water', hint: 'Reflect on a healing or growth moment', at: [-0.5, 0.35, 0.75], hit: [0, 0.3, 0.2], size: [3.2, 0.12, 2.8], aura: 1.5, color: '#bff0d8', view: 'water', title: 'A moment of healing or growth',
      open(body) {
        let kind = 'Rest';
        body.append(h('p', 'What would you like to remember?'), choices('What kind of moment', ['Rest', 'Meditation', 'Breathwork', 'Other experience'].map((k) => [k, k]), (k) => (kind = k), kind));
        writing(body, { kind: () => kind, label: 'Optional reflection', placeholder: 'Something that eased, or something that grew.', saveLabel: 'Keep it, and let a light go', kept: () => { world.release(); world.lift(true); setTimeout(() => world.lift(false), 6000); }, note: 'Nothing is kept unless you press the button. Then it goes into your Reflection Pool, in this browser only. Browser storage is not encrypted.' });
      } },
  ],
});
