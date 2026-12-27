// Quiet Grove, after art/grove-room.webp and grove-path.webp. The rules it keeps: world/places/grove/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, ease, fbm, glow, noise, sheet, taperTube, TAU, time, tinted, turned, V } from './kit.js';
import { visit } from './visit.js';
import { breathing, keepsake } from './rites.js';

const BENCH = { at: [-1.15, 0, -0.35], yaw: 0.42 }, LANTERN = V(2.02, 1.5, 0.35), ASTER = V(0.98, 0.43, 2.2);

async function build(w) {
  const { root, add, std, mats, leaf } = w, sun = V(-5, 6.2, -9);
  w.land({ paths: [[[0.9, 13], [0.1, 9.5], [0.75, 6.8], [1.9, 4.4], [1.5, 2], [0.4, 1.1]], [[1.6, 2], [2.6, 0], [3.4, -3], [2.4, -7]]], width: 0.75, clear: [[0.5, 0.9, 1.7], [1.2, 5.6, 0.7]], soil: '#6a5040', moss: '#66762f', deep: '#3f4c2c', litter: '#8a6a44', pathColor: '#7d6a50', tint: (x, z, d, c) => { if (d < 1.2) c.lerp(new THREE.Color('#6f7d34'), ease((fbm(x * 1.3 + 4, z * 1.3) - 0.42) * 5) * 0.75); } });
  w.flags([-1.6, 4, -4, 12.5], (x, z, j) => w.pathDistance(x, z) < 0.62 + j * 0.3 && Math.hypot(x - 0.98, z - 2.2) > 0.62, { step: 0.52, size: [0.23, 0.31], tone: '#e6cfc4' });
  w.rocks([[0.98, 2.2, 0.42, 5], [1.5, 2.62, 0.3, 9], [-2.5, 4.3, 0.7, 12], [3.5, 5.6, 0.95, 14], [4.1, 4.2, 0.7, 17], [3.6, 1.3, 0.42, 21], [-3.7, 7.3, 0.6, 25], [4.5, -1.2, 0.6, 31], [-3.4, -1.4, 0.6, 33], [-1, -2.6, 0.45, 35]]);

  // ---- the bench ------------------------------------------------------------------------------------------------------
  const b = w.group(BENCH.at, BENCH.yaw), pale = w.stoneTint('#efe2cc', 0.74, 6), green0 = new THREE.Color('#7f9638'), warm = (a, n, c) => { pale(a, n, c); c.lerp(green0, ease((fbm(a.x * 3 + 2, a.y * 3, a.z * 3) - 0.56 + Math.max(0, 0.25 - a.y) * 0.5) * 6) * 0.7); }, stone = (g, o) => add(tinted(g, warm), mats.stone, { to: b, ...o });
  const L = 2.05;
  stone(w.block(L, 0.42, 0.74, 3), { at: [0, 0.19, 0] });
  stone(w.block(L - 0.1, 0.09, 0.8, 4), { at: [0, 0.43, 0.02] });
  // the back: a long shoulder, rolled over at the top
  stone(sheet(40, 22, (u, v, q) => {
    const x = (u - 0.5) * L, top = 0.98 + 0.13 * Math.cos(x * 1.5) ** 2 - 0.05 * Math.abs(x), a = v * TAU;
    const c = Math.cos(a), s = Math.sin(a), hi = s > 0, k = (fbm(x * 4, s * 3, c * 2) - 0.5) * 0.03;
    q.set(x, hi ? top - 0.1 + s * 0.1 : 0.2 + (top - 0.3) * (1 + s), -0.36 + c * ((hi ? 0.12 : 0.1) + k) - (hi ? 0.035 : 0) - (1 + Math.min(0, s)) * 0.06);
  }, (u, v) => [u * 2, v * 1.6]));
  for (const s of [-1, 1]) {
    stone(w.block(0.2, 0.62, 0.84, 8 + s), { at: [s * (L / 2 + 0.02), 0.3, 0.02] });
    // the arm's roll, and the scroll cut in its face
    const roll = new THREE.CylinderGeometry(0.155, 0.155, 0.92, 22, 8).rotateX(Math.PI / 2), p = roll.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 8 + s, p.getY(i) * 8, p.getZ(i) * 4) - 0.5) * 0.1; p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
    roll.computeVertexNormals();
    stone(roll, { at: [s * (L / 2 + 0.06), 0.66, 0.03] });
    const curl = Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = t * TAU * 1.75, r = 0.13 * (1 - t * 0.8); return V(s * (L / 2 + 0.06) + Math.cos(a) * r * s, 0.66 + Math.sin(a) * r, 0.5); });
    stone(taperTube(curl, (t) => 0.016 * (1 - t * 0.4), { seg: 70, round: 7 }));
  }
  b.updateMatrixWorld(true);
  const on = (x, y, z) => b.localToWorld(V(x, y, z));
  const off = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), BENCH.yaw);
  w.climb(3, [on(-1.2, 0.05, 0.5), on(-1.25, 0.4, 0.5), on(-1.2, 0.75, 0.3), on(-1.05, 0.95, -0.2), on(-0.6, 1.12, -0.28), on(-0.1, 1.15, -0.28)], () => off(-0.2, 0.5, 1), { size: 0.12, every: 0.018, spread: 0.09 });
  w.climb(4, [on(1.22, 0.0, 0.46), on(1.2, 0.3, 0.5), on(1.18, 0.5, 0.5)], () => off(0.2, 0.2, 1), { size: 0.085, every: 0.022, spread: 0.05 });
  w.climb(5, [on(-1.3, 0, 0.2), on(-1.32, 0.5, 0.1), on(-1.25, 0.9, -0.35), on(-1.0, 1.05, -0.5)], () => off(-1, 0.3, 0.3), { size: 0.14, every: 0.016, spread: 0.12 });

  // ---- the old trees that frame it ------------------------------------------------------------------------------------------
  const green = leaf('spray', '#85a03c', { glow: 2 }), young = leaf('spray', '#a3b04c', { glow: 2.2 }), cool = leaf('spray', '#667a4c', { glow: 1.6 });
  const arch = w.oldTree(11, [[-3.1, -0.2, -1.9], [-2.75, 1.1, -1.8], [-1.9, 2.35, -1.75], [-0.3, 3.15, -1.8], [1.6, 3.25, -1.9], [3.2, 2.6, -2.1]], [0.42, 0.34, 0.25, 0.17, 0.1, 0.03], { leaves: green, size: 0.5, roots: 7, moss: 0.75,
    limbs: [[0.3, [-1.3, 1.6, 0.4], 0.14], [0.45, [0.2, 1.2, 1.1], 0.1], [0.6, [0.6, 0.9, 0.8], 0.08], [0.72, [1, 0.6, 0.5], 0.06]],
    clumps: [[-3.1, 3.8, -1.4, 1.1, 130], [-1.7, 3.5, -0.8, 0.95, 120], [-0.2, 3.95, -1.4, 1, 130], [1.2, 3.8, -1.3, 0.95, 120], [2.5, 3.3, -1.9, 0.8, 90], [3.3, 2.7, -2.1, 0.5, 46]] });
  w.oldTree(23, [[-3.4, -0.2, 6.6], [-3.2, 1.2, 6.4], [-2.6, 2.6, 6.0], [-1.5, 3.7, 5.6], [0.4, 4.3, 5.2], [2.6, 4.2, 5]], [0.62, 0.5, 0.4, 0.27, 0.15, 0.04], { leaves: green, size: 0.55, roots: 8, moss: 0.7,
    limbs: [[0.34, [-1.7, 1.6, 0.2], 0.2], [0.5, [0.3, 1.4, -1.2], 0.12]], clumps: [[-4, 4.6, 6.2, 1.2, 130], [-1.5, 4.6, 5, 1, 110], [0.4, 5, 5.2, 0.9, 90], [2.2, 4.6, 5, 0.8, 80]] });
  w.climb(8, [[-3.0, 0.1, 7.05], [-2.75, 1.2, 6.85], [-2.3, 2.4, 6.5], [-1.5, 3.4, 6.0]], (p, r) => V(0.6 + r() * 0.5, 0.1, 0.9), { size: 0.17, every: 0.02, spread: 0.2 });
  w.climb(9, [[-2.6, 0.2, -1.5], [-2.3, 1.2, -1.45], [-1.6, 2.1, -1.4], [-0.4, 2.85, -1.5]], () => V(0.3, -0.1, 1), { size: 0.13, every: 0.025, spread: 0.16 });
  // the bough with the lantern comes in from the right
  w.oldTree(37, [[4.4, -0.2, 0.3], [4.35, 1.2, 0.25], [3.9, 2.3, 0.3], [2.9, 2.85, 0.35], [1.9, 2.75, 0.35], [1.0, 2.95, 0.3]], [0.3, 0.24, 0.18, 0.12, 0.07, 0.02], { leaves: young, size: 0.36, roots: 6, moss: 0.8, limbs: [[0.45, [0.7, 1.2, -0.3], 0.1], [0.74, [-0.5, 0.6, 0.4], 0.04]], clumps: [[4.3, 3.6, 0.2, 0.9, 110], [2.6, 3.4, 0.5, 0.65, 80], [1.4, 3.2, 0.4, 0.5, 50], [3.4, 3.2, 0.6, 0.5, 44]] });
  const lamp = w.lantern(LANTERN, { scale: 2, hang: 0.6, strength: 3.4, reach: 6, gold: true });
  const far = w.lantern([-2.35, 1.62, 5.45], { scale: 1.35, hang: 0.5, strength: 1.6, reach: 4 });

  // ---- the woods round them ------------------------------------------------------------------------------------------------------
  const keep = (x, z) => (z > 2.5 && Math.abs(x) < 4.6) || (z < 2 && z > -5 && Math.abs(x) < 4.6) || (x > -6.5 && x < -0.5 && z < -4 && Math.abs(x / z - 0.55) < 0.16);
  for (const [x, z, s, n] of [[-1.5, -5.2, 1, 1], [-0.85, -5.9, 1.05, 2], [-0.1, -5.1, 0.9, 3], [1.6, -6.6, 1, 4], [4.9, -2.5, 1, 5], [5.5, -1.2, 1.05, 7], [5.2, 7.2, 1, 8], [5.9, 6.2, 1.1, 9], [-5.6, 1.2, 1, 10]]) w.tree('birch', x, z, { leaves: young, scale: s, seed: n });
  w.woods({ seed: 31, count: 56, from: 6.5, to: 23, apart: 1.9, avoid: keep, mix: [['birch', young, 5], ['oak', cool, 2], ['young', green, 2]] });
  w.farWoods({ sky: ['#2b2650', '#5f4a7c', '#8a6480', '#3a335e'], layers: [['#6b5a8a', '#b98a78', '#54477a'], ['#4a4468', '#94844a', '#38325a'], ['#333b3c', '#6d7a34', '#28253f']], mist: '#574b7e', sun, sunColor: ['rgba(255,200,104,1)', 'rgba(236,146,66,.62)', 'rgba(120,80,90,0)'], sunSize: 520, birch: 0.4, flowers: ['#d9b4f0', '#b98fe0', '#f0c8e0'] });
  w.mist([[-4, 0.9, -5, 7], [1, 0.8, -7, 9], [5, 1, -5, 7], [-6, 1, 0, 6], [0, 1.4, -11, 13]], '#c8a0b8', 0.17);
  w.rays([[-2.2, 2.6, -3.0, 0.9, 0.5, 0.5, 8], [-1.2, 2.7, -3.4, 0.5, 0.5, 0.46, 8], [-3.3, 2.7, -3.2, 1.2, 0.4, 0.55, 8], [0, 2.8, -3.8, 0.8, 0.36, 0.42, 8], [0.9, 2.5, -0.4, 0.7, 0.3, 0.48, 7], [2.2, 2.6, 1.6, 0.9, 0.24, 0.46, 7], [-0.6, 2.7, 3.2, 0.8, 0.22, 0.5, 7]], '#ffc476');

  // ---- what grows ----------------------------------------------------------------------------------------------------------------------
  w.ferns([[-0.95, 2.55, 0.62], [2.35, 2.75, 0.5], [-2.0, 1.7, 0.75], [-2.7, 0.9, 0.8], [-2.45, 2.5, 0.6], [3.0, 2.3, 0.6], [-1.7, 5.4, 0.7], [3.1, 6.9, 0.85], [2.6, 8.6, 0.7], [-2.2, 8.1, 0.7], [1.4, -2.4, 0.5], [-0.2, -1.9, 0.5], [4.1, 2.4, 0.7], [-3.8, 3.2, 0.8]], '#93a544');
  w.spires([[-1.75, 2.55, 0.62, 'lupin', 6], [-2.2, 6.9, 0.8, 'lupin', 7], [2.45, 7.6, 0.6, 'lupin', 6], [3.6, -0.6, 0.7, 'lupin', 8], [1.1, -3.1, 0.7, 'lupin', 8], [4.4, 0.9, 0.6, 'lupin', 5], [-3.2, 8.6, 0.8, 'lupin', 6], [2.2, -3.9, 0.7, 'lupin', 9], [3.2, 3.5, 0.5, 'white', 5], [-2.7, 5.5, 0.55, 'white', 5]], '#7d8a44');
  w.beds([[2.3, 1.75, 'violet'], [2.5, 3.2, 'lilac'], [-0.55, 2.35, 'violet'], [-1.35, 3.6, 'lilac'], [0.3, 4.9, 'violet'], [3.2, 0.3, 'lilac'], [2.2, -2.3, 'lilac'], [0.5, -2.4, 'violet'], [2.4, 6.2, 'violet'], [-1.3, 7.2, 'violet'], [1.75, 2.9, 'violet', { count: 9, spread: 0.25 }]], '#8a9448');
  w.grass({ count: 8500, reach: 11, color: '#7f9440', gap: 0.5, size: [0.08, 0.2], avoid: (x, z) => Math.hypot(x + 1.15, z + 0.35) < 1.1 });
  w.wisteria([[-2.6, 3.5, -1.0, 0.75], [-2.1, 3.3, -0.8, 0.55], [-1.5, 3.4, -0.9, 0.7], [-0.6, 3.45, -0.9, 0.5], [0.4, 3.6, -1.2, 0.6], [1.6, 3.5, -1.5, 0.62], [2.4, 3.15, -1.7, 0.5], [-0.9, 4.2, 5.2, 0.8], [0.3, 4.4, 5, 0.6], [1.3, 4.4, 5, 0.7], [1.2, 3.05, 0.3, 0.3], [-3.3, 3.5, -0.9, 0.7], [-1.6, 4.05, 5.4, 0.9], [-0.3, 4.25, 5.1, 0.7], [0.7, 4.3, 5.1, 0.85], [2, 4.2, 5, 0.75], [2.7, 4.1, 4.9, 0.6], [2.9, 3.05, 0.5, 0.55], [2.4, 3.0, 0.3, 0.45], [3.6, 2.9, 0.4, 0.6], [-2.4, 3.9, 5.8, 0.7]]);
  const petal = w.bloom('lilac');
  w.fallen(61, 90, (r) => { const a = r() * TAU, d = 2.8 * Math.sqrt(r()); return [0.4 + Math.cos(a) * d, undefined, 1.4 + Math.sin(a) * d]; }, petal, [0.02, 0.045]);
  w.fallen(62, 120, (r) => { const z = r.in(3, 12); return [r.in(-1.6, 3), undefined, z]; }, leaf('spray', '#c09a58', { glow: 0.2 }), [0.08, 0.15]);
  // little lights in the arch
  const bright = [];
  for (let i = 0; i < 22; i++) { const p = arch.curve.getPointAt(0.35 + (i / 22) * 0.62).add(V(Math.sin(i * 5.1) * 0.2, Math.cos(i * 3.3) * 0.18 - 0.08, 0.18)), s = glow(p, 0.13, '#ffd27a', 0.8); root.add(s); bright.push(s); }
  w.each(() => bright.forEach((s, i) => (s.material.opacity = 0.5 + 0.4 * Math.sin(time.value * 0.9 + i * 1.7))));

  // ---- the Moon Aster ----------------------------------------------------------------------------------------------------------------------
  const flower = w.group(ASTER, 0.1), petals = [], face = new THREE.Group();
  add(taperTube([V(-0.03, -0.16, 0), V(-0.02, 0.02, 0.01), V(0, 0.17, 0.01)], [0.008, 0.006], { seg: 10, round: 7 }), w.once('stem', () => std({ color: '#7c8f42' })), { to: flower });
  for (const [a, s] of [[0.4, 0.17], [2.6, 0.19], [4.4, 0.15], [5.5, 0.13]]) add(sheet(8, 10, (u, v, q) => { const x = (u - 0.5) * 0.075 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.06)) * 2, l = v * s; q.set(Math.cos(a) * l - Math.sin(a) * x, -0.1 + 0.11 * Math.sin(v * 2.4) + Math.abs(u - 0.5) * 0.03, Math.sin(a) * l + Math.cos(a) * x); }), w.once('asterLeaf', () => std({ color: '#86964a', side: THREE.DoubleSide })), { to: flower });
  face.position.set(0, 0.17, 0.01);
  face.rotation.set(-0.5, 0.04, 0);
  flower.add(face);
  const paint = std({ side: THREE.DoubleSide, roughness: 0.7, emissive: '#8a5fc0', emissiveIntensity: 0.3, map: w.once('asterPaint', () => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), f = g.createLinearGradient(0, 128, 0, 0); f.addColorStop(0, '#fff6ff'); f.addColorStop(0.35, '#ead4fa'); f.addColorStop(1, '#b083dc'); g.fillStyle = f; g.fillRect(0, 0, 64, 128); g.globalAlpha = 0.3; g.strokeStyle = '#8a5fc0'; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(32, 128); g.quadraticCurveTo(8 + i * 8, 70, 12 + i * 6.6, 0); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }) });
  const one = sheet(6, 12, (u, v, q) => q.set((u - 0.5) * 0.046 * Math.sin(Math.PI * (0.1 + v * 0.83)) ** 0.7, 0.018 + v * 0.125, 0.012 * Math.sin(v * 3) - Math.abs(u - 0.5) * 0.012), (u, v) => [u, v]);
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(), inner = i % 2; g.rotation.z = (i / 26) * TAU; const m = add(one, paint, { to: g, scale: inner ? [0.9, 0.86, 1] : 1 }); petals.push([m, inner]); face.add(g); }
  add(new THREE.SphereGeometry(0.034, 18, 12).scale(1, 1, 0.6), std({ color: '#e7a92e', emissive: '#a8650f', emissiveIntensity: 0.5, roughness: 0.9 }), { to: face, at: [0, 0, 0.012] });
  const halo = glow(ASTER.clone().add(V(0, 0.2, 0.06)), 0.7, '#d9b6ff', 0.12);
  root.add(halo);
  const aster = { open: 0.55, want: 0.55, lit: 0, kept: false };

  // ---- light --------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: [-8, 6.4, -4.2], color: '#ffb868', strength: 7.5, reach: 8.5, at: [0, 0, 1.5], leaves: 0.8, open: 0.52 });
  w.soft({ sky: '#b9a2d8', earth: '#6a4a30', strength: 1, fill: '#ffc68e', fillStrength: 1.7, from: [3, 3, 8] });
  // (the light off the warm stones, on the front of the bench)
  w.flame(V(-0.4, 0.75, 1.5), { color: '#ffb05a', strength: 1.7, reach: 4.2, halo: 0 });
  // the first gold leaves let go, and the wisteria sheds a little
  w.petals([-5, 0.02, -4], [5, 4.6, 10], ['#e9a53c', '#d9812f', '#c9a94a', '#dcb6ee', '#c59ae2'], { count: 90, size: 0.06, light: '#ffe3ae', shade: '#8a7796' });
  w.butterflies([[2.4, 0.75, 2.9], [-1.2, 0.8, 3.4], [2.6, 1, -1.6], [0.3, 0.9, 5.4]], ['#e7b04a', '#c99bea', '#f2d9a0'], { size: 0.08 });
  // where the sun comes through onto the stones
  for (const [x, z, s, k] of [[1.5, 0.6, 2.4, 0.3], [-0.9, -0.1, 1.6, 0.2], [0.6, 4.8, 2, 0.2]]) { const g = glow(V(x, w.ground(x, z) + 0.06, z), s, '#ffb765', k); const m = add(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: g.material.map, color: '#ffb765', transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false }), { at: [x, w.ground(x, z) + 0.07, z], cast: false, get: false }); w.each(() => (m.material.opacity = k * (0.8 + 0.2 * Math.sin(time.value * 0.4 + x)))); }
  w.dust([[-4, 0.2, -4], [4, 3, 6]], { count: 190, color: '#ffdc9a', size: 0.02 });
  // the soft light to follow while resting: "It moves at the pace of an easy breath."
  const soft = glow(V(0.6, 1.1, 1), 0.5, '#ffdf9c', 0);
  root.add(soft);

  let breath = null, held = 0, resting = 0, rest = false;
  return {
    sun, lamp, far, aster,
    breathe(k) { breath = k; },
    rest(on) { rest = on; },
    update(dt, ctx) {
      held += ((breath ?? 0.35) - held) * Math.min(1, dt * (breath === null ? 1.5 : 9));
      lamp.flame.bright = 0.62 + held * 0.95;
      lamp.flame.halo.scale.setScalar(lamp.flame.size * (0.85 + held * 0.55));
      ctx.scene.fog.density = 0.038 - held * 0.011;
      resting += ((rest ? 1 : 0) - resting) * Math.min(1, dt * 1.2);
      const t = calm ? 0 : time.value, up = 0.5 + 0.5 * Math.sin((t * TAU) / 7);
      soft.position.set(0.35 + Math.sin(t * 0.13) * 0.5, 0.85 + up * 0.45, 0.9);
      soft.material.opacity = resting * (0.35 + 0.4 * up);
      aster.open += (aster.want - aster.open) * Math.min(1, dt * 2);
      aster.lit += ((aster.kept ? 1 : 0) - aster.lit) * Math.min(1, dt * 1.5);
      const o = ease(clamp(aster.open));
      petals.forEach(([m, inner], i) => (m.rotation.x = (1 - o) * 1.15 + (inner ? 0.24 : 0.06) + (calm ? 0 : Math.sin(time.value * 0.8 + i) * 0.02)));
      paint.emissiveIntensity = 0.3 + aster.lit * 0.35;
      halo.material.opacity = 0.1 + aster.lit * 0.2 + 0.05 * Math.sin(time.value * 1.3);
      flower.rotation.z = calm ? 0 : Math.sin(time.value * 0.7) * 0.035;
    },
  };
}

visit({
  id: 'grove', name: 'Quiet Grove', short: 'the grove', painted: '../index.html#grove', sit: 'Come and sit', hello: 'No task here. The bench is the whole destination.',
  lines: ['Following the stones in', 'Letting the morning through'], background: '#5d4f82', fog: ['#5d4f82', 0.034], exposure: 1.08, finish: { warmth: 0.09, saturation: 1.1 }, build,
  lumina: { at: [0.85, null, -1.7], toward: [0.8, 4.4], sun: [-5, 6.2, -9], sunColor: '#ffb870', sky: '#8f86a8', lamp: [1.6, 1.7, -0.2], lampStrength: 2.6 },
  roam: { from: [0.35, 8.6], face: [0.1, 0], at: [0.4, 2.6], reach: 8.4 },
  views: {
    far: { at: [0.4, 1.75, 13.2], to: [0.1, 1.35, 0], wide: 62 }, path: { at: [0.35, 1.62, 10.6], to: [0.1, 1.3, 0], wide: 64 },
    seat: { at: [1.0, 1.28, 4.25], to: [0.42, 0.92, -0.6], wide: 70 }, rest: { at: [0.55, 1.12, 3.7], to: [0.1, 1.15, -0.8], wide: 74 },
    lantern: { at: [1.35, 1.35, 3.1], to: [1.9, 1.55, 0], wide: 58 }, aster: { at: [0.98, 0.98, 3.35], to: [0.98, 0.58, 2.2], wide: 46, tall: 0.75 },
  },
  spots: ({ world, h, button, row, open }) => [
    { id: 'bench', label: 'Stone bench', hint: 'Take a moment of rest', at: [-1.0, 0.1, 0.35], hit: [-1.15, 0.55, -0.3], size: [2.4, 1.2, 1.1], aura: 2.6, view: 'rest', bare: true, title: 'Nothing to finish', back: 'I’m ready to leave the bench',
      open(body) {
        world.rest(true);
        body.append(h('p', 'Let the moment be as short or as long as you need. You don’t have to count, breathe a certain way, or feel any different.'), h('p.soft', 'Follow the soft light if you like. It moves at the pace of an easy breath.'),
          row(button('A flower for rest', () => open('aster'), 'quiet')));
        return () => world.rest(false);
      } },
    { id: 'lantern', label: 'Hanging lantern', hint: 'Follow the breathing light', at: [2.02, 1.34, 0.35], hit: [2.02, 1.7, 0.35], size: [0.5, 0.7, 0.5], aura: 1.5, view: 'lantern', title: 'Find your rhythm',
      open(body) { body.append(h('p', 'Choose how you want to feel. Let your breath remain gentle and comfortable. The lantern fills as you breathe in and settles as you breathe out.')); return breathing(body, { follow: world.breathe, what: 'the lantern' }); } },
    { id: 'aster', label: 'Moon Aster', hint: 'Keep a rest flower', at: [0.98, 0.3, 2.35], hit: [0.98, 0.6, 2.25], size: [0.4, 0.45, 0.4], aura: 0.8, color: '#d9b6ff', view: 'aster', title: 'Rest deserves a flower, too',
      open(body) {
        world.aster.want = 1;
        keepsake(body, { flower: 'moon-aster', kind: 'rest', say: ['A day spent resting deserves a flower just as much as a day spent accomplishing things.'], kept: () => (world.aster.kept = true) });
        return () => (world.aster.want = world.aster.kept ? 1 : 0.55);
      } },
  ],
});
