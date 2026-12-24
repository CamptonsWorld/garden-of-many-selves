// The Cove Community, after art/cove-room.webp, cove-path.webp, cove-circle.webp and cove-tide.webp: a ring of driftwood benches under
// two old wisteria trees, a great lantern on a round stone, and the bay at dusk beyond. The creek comes down on the right.
import * as THREE from '../../vendor/three/three.module.js';
import { canvasTexture, clamp, ease, fbm, lerp, paints, pillow, rng, sheet, taperTube, tinted, turned, TAU, V } from './kit.js';
import { visit } from './visit.js';
import { sleepingFox } from './fox.js';

const RING = V(0, 0, -0.3), GLOW = V(0.5, -0.75, -9), MOON = V(-1.25, 2.9, -9);
const creek = (z) => 7.4 + 0.62 * Math.sin(z * 0.63);
/** How far a point stands inside the shore of the bay and of the creek (below 0: in the water). */
const shore = (x, z) => Math.min(z + 5.5 - 0.95 * Math.cos(0.4 * x), Math.abs(x - creek(z)) - 1.05 - 0.25 * Math.max(0, 1 - z));
const blocked = (x, z) => shore(x, z) < 0.3 || x > creek(z);
/** A point of the ring: `a` 0 is the way in, half a turn on is the sea. */
const round = (a, r, y = 0) => V(RING.x + Math.sin(a) * r, y, RING.z + Math.cos(a) * r);

function build(w) {
  const { add, mats, std } = w, r = rng(413), join = (list) => w.join(list.map((g) => (g.index ? g.toNonIndexed() : g)));

  // ---- the sky at dusk, the headland, the sea arch ---------------------------------------------------------------------------------
  w.sky({ top: '#10164a', mid: '#28327f', low: '#544b98', ground: '#22305e', clouds: '#463f8c', cloudAmount: 0.6, sun: GLOW, sunColor: '#ff9348', haze: 0.22, band: '#f07a3a', stars: 0.6, moon: MOON, moonSize: 0.021, moonColor: '#fff2d6', crescent: 0.62 });
  // the headlands: a rocky foot, woods above it, and firs along the top
  const far = (line, high, deep, side, seed) => {
    const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => V(x, 0, z))), at = (u, v, q) => { const p = curve.getPointAt(clamp(u)), k = fbm(u * 9 + seed, v * 2.4, seed), up = high * (1 - 0.8 * clamp(u) ** 1.6) * (0.65 + 0.7 * fbm(u * 4 + seed, 2.5, seed)); return q.set(p.x + side * (v ** 1.7 * deep + (k - 0.5) * 1.8), -1.6 + (up + 1.6) * (0.55 * ease(v / 0.22) + 0.45 * ease((v - 0.15) / 0.75)) + (k - 0.5) * 1.1 * (v > 0.02), p.z + (k - 0.5) * 1.5); };
    const g = sheet(110, 22, at), rock = new THREE.Color('#8f86a4'), wood = new THREE.Color('#4b6a48'), n = 64, firs = [];
    add(tinted(g.toNonIndexed(), (p, m, c) => c.copy(rock).multiplyScalar(0.65 + 0.6 * fbm(p.x * 0.9, p.y * 1.6, p.z * 0.9)).lerp(wood, clamp(ease((m.y - 0.32) / 0.3) * ease((p.y - 0.4) / 0.9)))), w.once('headland', () => std({ map: mats.rock.map, vertexColors: true, side: THREE.DoubleSide })), { cast: false });
    for (let i = 0; i < n; i++) firs.push([at(i / n + r.in(-0.01, 0.01), r.in(0.24, 0.8), V()).clone(), r.in(1.6, 3.4) * (1 - 0.35 * (i / n))]);
    return firs;
  };
  const firs = [...far([[-11, -3], [-14, -12], [-14.5, -22], [-11, -33], [-4.5, -44]], 7.5, 17, -1, 3), ...far([[15, -4], [18, -13], [20, -24], [27, -34]], 5, 15, 1, 8)];
  const boughs = []; for (let i = 0; i < 7; i++) { const g = new THREE.ConeGeometry(0.34 * (1 - i / 7.6), 0.3, 11, 1, true).translate(0, 0.2 + i * 0.125, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0.1 + i * 0.125) { const k = 0.72 + 0.5 * r(); p.setXYZ(j, p.getX(j) * k, p.getY(j) - 0.05 * r(), p.getZ(j) * k); } boughs.push(g.toNonIndexed()); }
  { const g = tinted(join(boughs), (p, n, c) => c.set('#27413a').lerp(new THREE.Color('#5a7a56'), clamp((Math.hypot(p.x, p.z) / 0.3) * 0.7))), m = new THREE.InstancedMesh(g, w.once('fir', () => std({ vertexColors: true, side: THREE.DoubleSide })), firs.length), o = new THREE.Object3D(); firs.forEach(([p, s], i) => { o.position.copy(p).setY(p.y - 0.15 * s); o.rotation.y = i * 2.4; o.scale.set(s * r.in(0.8, 1.15), s, s * r.in(0.8, 1.15)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; w.root.add(m); }
  const cliff = (points, radii, seed) => add(w.planar(tinted(taperTube(points.map((p) => V(...p)), radii, { seg: 46, round: 20, bump: 0.34, seed }).toNonIndexed(), w.stoneTint('#8d86a0', 0.5, seed)), 0.35), mats.rock, { cast: false });
  cliff([[8.6, -1.8, -25], [9.1, 1.1, -25.2], [10.2, 3.3, -25.5], [12, 3.9, -25.8], [13.8, 2.5, -26], [15.2, 1.4, -26.2], [18.5, 1.9, -26.4], [23, 1.2, -26]], [1.5, 1.05, 0.95, 1.1, 1.3, 2.2, 2.8, 3.2], 4);
  cliff([[13.7, 2.4, -26], [14.4, 0.4, -26], [14.8, -1.8, -26]], [1.4, 1.7, 2.3], 7);

  // ---- the ground, the bay and the creek -----------------------------------------------------------------------------------------------
  w.land({ paths: [[[0.2, 15], [0.5, 11], [-0.25, 7.2], [0, 4.6], [0, 2.4]], [[0, -2.4], [0.1, -4.6]]], width: 1.0, clear: [[RING.x, RING.z, 2.9]], size: 46, rise: 1.2, rough: 0.5, seed: 27, soil: '#836349', moss: '#5c6d30', deep: '#3c4c28', litter: '#71543a', pathColor: '#ab8d6a',
    shape(x, z, y) { const e = shore(x, z), hill = ease((Math.abs(x) - 4.6) / 6) * ease((z + 5.4) / 4.5); return -0.95 - 0.3 * clamp(-e - 1.7, 0, 9) + ease((e + 1.7) / 2.3) * (0.95 + hill * (0.9 + y * 0.8) + 0.16 * ease((Math.abs(x) - 2.8) / 2) * fbm(x, z)); } });
  const bay = new THREE.Shape(); bay.moveTo(-34, -18); bay.lineTo(34, -18); bay.lineTo(34, 40); bay.lineTo(-34, 40); bay.closePath();
  const sea = w.water(bay, { y: -0.2, deep: '#0f3f66', shallow: '#3fb3b4', mirror: 0.72, flow: [0.004, 0.03], chop: 0.75, murk: 0.8, surf: [1, -3.4], fine: 224, bed: (x, z) => (Math.abs(x) > 17 || z < -15 ? -4 : w.ground(x, z)) }).mesh;
  sea.userData.pass = true;
  // (the open sea goes on beyond it, in the same paint; it hangs on the bay, so both leave the mirror's picture together)
  { const g = join([[280, 90, 0, -85], [106, 60, -87, -10], [106, 60, 87, -10]].map(([a, b, x, z]) => new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2).translate(x, 0, z))), open = new THREE.Mesh(g, sea.material); open.renderOrder = 1; open.frustumCulled = false; open.userData.view = true; sea.add(open); }
  const dark = []; for (let i = 0; i < 26; i++) { const x = r.in(-12, 11.5), z = -4.7 - r() * 4.4 - Math.abs(x) * 0.12; if (Math.abs(x) < 1.5 && z > -7) continue; dark.push([x, z, r.in(0.28, 0.95) * (0.7 + Math.abs(x) * 0.05), i * 3 + 2, -0.42]); }
  for (let i = 0; i < 12; i++) { const z = i * 1.15 - 3; dark.push([creek(z) - 1.35, z, r.in(0.26, 0.5), i + 60, -0.1], [creek(z) + 1.4, z + 0.4, r.in(0.35, 0.8), i + 80, -0.1]); }
  for (let i = 0; i < 9; i++) dark.push([(i % 2 ? -1 : 1) * r.in(12, 18), -8 - r() * 9, r.in(1.3, 2.8), i + 100, -1]);
  w.rocks(dark, { tone: '#b9a9b8', moss: 0.5 });

  // ---- the ring: driftwood, cushions, throws -----------------------------------------------------------------------------------------------
  const silver = new THREE.Color('#f2dfc8'), damp = new THREE.Color('#93a05a'), logs = [];
  const log = (a0, a1, rad, y, thick, seed, wave = 0.05) => logs.push(taperTube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return round(lerp(a0, a1, t), rad + wave * Math.sin(t * 9 + seed), y + 0.03 * Math.sin(t * 7 + seed * 2)); }), (t) => thick * (0.86 + 0.22 * Math.sin(t * 11 + seed) ** 2) * (1 - 0.25 * ease((Math.abs(t - 0.5) - 0.42) / 0.08)), { seg: 60, round: 16, bump: 0.13, seed, uvLen: 5 }));
  for (const [d, s] of [[-1, 3], [1, 20]]) {
    log(d * 0.62, d * 2.52, 2.38, 0.34, 0.15, s); log(d * 0.58, d * 2.56, 2.64, 0.345, 0.165, s + 1); log(d * 0.72, d * 2.5, 2.93, 0.62, 0.125, s + 2, 0.04); log(d * 0.95, d * 2.3, 2.97, 0.82, 0.07, s + 3, 0.05);
    // the root end by the way in, and the stubs of old boughs
    logs.push(taperTube([round(d * 0.66, 2.6, 0.34), round(d * 0.53, 2.75, 0.36), round(d * 0.44, 3.05, 0.2), round(d * 0.4, 3.3, -0.06)], [0.17, 0.15, 0.1, 0.04], { seg: 20, round: 12, bump: 0.2, seed: s + 5 }));
    for (const a of [0.8, 1.5, 2.2]) logs.push(taperTube([round(d * a, 2.95, 0.6), round(d * (a + 0.03), 3.05, 0.86), round(d * (a + 0.08), 3.16, 1.04)], [0.05, 0.038, 0.014], { seg: 10, round: 8, bump: 0.2, seed: s + a * 9 }));
    for (const a of [0.78, 1.2, 1.62, 2.04, 2.4]) logs.push(taperTube([round(d * a, 2.56, 0.26), round(d * a, 2.55, -0.1)], [0.19, 0.25], { seg: 6, round: 12, bump: 0.16, seed: s + a * 30 }));
  }
  add(tinted(join(logs), (p, n, c) => c.copy(silver).multiplyScalar(0.8 + 0.4 * fbm(p.x * 3, p.y * 3, p.z * 3)).lerp(damp, clamp((n.y * 0.5 + (fbm(p.x * 1.7, p.z * 1.7, 5) - 0.62) * 3.4) * 1.5) * 0.7)), w.once('driftwood', () => { const map = paints.wood(31, '#a08a74', ['#6f5b49', '#c9b59c', '#8d7862', '#dccab2', '#5f4d3e']); return std({ map, vertexColors: true, roughness: 0.95, ...(w.phone ? {} : { bumpMap: map, bumpScale: 3.4 }) }); }));
  const plum = w.weave(71, '#5c2444', ['#7d3a5f', '#41162f', '#8a4a6c', '#6a2f50'], 0.3), teal = w.weave(72, '#2f5f5c', ['#4a807a', '#1f4644', '#5d938b', '#3a6d69'], 0.3), violet = w.weave(73, '#4e3170', ['#6b4a92', '#37204f', '#7d5ba4', '#5a3a80'], 0.3);
  for (const [a, m, k = 1] of [[-0.86, teal], [-1.06, plum, 0.9], [-1.86, plum], [-2.12, teal, 1.06], [2.3, teal], [2.08, plum, 1.04], [1.46, teal, 1.05], [1.24, plum], [0.72, violet, 1.05]]) add(pillow(0.5 * k, 0.46 * k, 0.2), m, { at: round(a, 2.72, 0.7), turn: [-0.32, a + Math.PI + r.in(-0.14, 0.14), r.in(-0.16, 0.16)] });
  const throwAt = (a, m, fringe) => w.throwOver([[3.12, 0.5], [2.98, 0.77], [2.8, 0.6], [2.62, 0.54], [2.4, 0.51], [2.22, 0.44], [2.17, 0.2]].map(([d, y]) => round(a, d, y).toArray()), round(a + Math.PI / 2, 1).sub(RING).toArray(), 0.5, m, { fringe });
  throwAt(-1.46, w.knit('#6a2f52', '#8e5076', '#46203a'), '#8e5076');
  add(pillow(0.66, 0.56, 0.2), teal, { at: round(0.98, 2.44, 0.55), turn: [-Math.PI / 2, 0, -0.98] });
  const fox = round(0.98, 2.44, 0.62); sleepingFox(w, fox.toArray(), 0.98 + Math.PI + 0.35, { scale: 1.12 });

  // ---- the round stone and what stands on it ---------------------------------------------------------------------------------------------------
  const top = turned([[1.02, -0.14], [1.13, 0.02], [1.16, 0.2], [1.13, 0.33], [1.05, 0.4], [0.9, 0.425], [0.5, 0.43], [0, 0.43]], 56, 2).toNonIndexed(), q = top.attributes.position;
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getX(i), q.getZ(i)), k = 1 + (fbm(Math.cos(a) * 1.7 + 3, Math.sin(a) * 1.7, 2) - 0.5) * 0.24; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); }
  top.computeVertexNormals(); add(w.planar(tinted(top, w.stoneTint('#c4ae96', 0.24, 12))), mats.masonry, { at: RING });
  w.rocks([[-0.95, 0.55, 0.16, 5], [1.05, 0.35, 0.14, 7], [0.35, 0.92, 0.12, 9]], { tone: '#c9b4a4', moss: 0.8 });
  const Y = 0.435, great = w.lantern([RING.x - 0.18, Y, RING.z + 0.02], { scale: 3.1, gold: true, strength: 9, reach: 9.5, shadow: !w.phone });
  add(new THREE.CylinderGeometry(0.212, 0.212, 0.46, 6, 1, true).rotateY(Math.PI / 6), w.once('pierced', () => std({ color: '#c9963f', metalness: 0.46, roughness: 0.4, side: THREE.DoubleSide, alphaTest: 0.5, map: canvasTexture(1024, 384, (g, W, H) => {
    // (six panels, each a pierced flower between bands of small holes)
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; const hole = (x, y, a, b, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); };
    for (let i = 0; i < 6; i++) { const x = (i + 0.5) * (W / 6), y = H / 2; for (let k = 0; k < 8; k++) { const t = (k / 8) * TAU; hole(x + Math.cos(t) * 38, y + Math.sin(t) * 38, 25, 10.5, t); hole(x + Math.cos(t + 0.39) * 66, y + Math.sin(t + 0.39) * 72, 12, 7, t + 0.39); } hole(x, y, 8, 8); for (const s of [-1, 1]) { for (let k = -2; k <= 2; k++) { hole(x + k * 28, y + s * 158, 8, 12); hole(x + k * 28, y + s * 122, 5, 5); } for (const d of [-1, 1]) hole(x + d * 58, y + s * 92, 9, 15, d * s * -0.7); } }
  }) })), { at: [RING.x - 0.18, Y + 0.31, RING.z + 0.02], cast: false });
  // the tray: a teapot and two cups
  const tray = w.group([RING.x + 0.52, Y, RING.z + 0.16], -0.3), china = std({ color: '#e9ddc6', roughness: 0.32 }), tea = std({ color: '#8a4a24', roughness: 0.2 });
  add(turned([[0, 0.012], [0.29, 0.012], [0.32, 0.03], [0.335, 0.05], [0.325, 0.05], [0.3, 0.022], [0, 0.024]], 44), mats.dark, { to: tray, scale: [1.2, 1, 0.82] });
  add(turned([[0, 0], [0.07, 0.002], [0.115, 0.04], [0.135, 0.09], [0.12, 0.145], [0.075, 0.175], [0.05, 0.18]], 36), china, { to: tray, at: [0.08, 0.03, -0.04] });
  add(turned([[0.066, 0], [0.05, 0.016], [0.016, 0.026], [0.02, 0.042], [0, 0.05]], 26), china, { to: tray, at: [0.08, 0.207, -0.04] });
  add(taperTube([V(0.2, 0.11, -0.04), V(0.27, 0.15, -0.04), V(0.31, 0.225, -0.04)], [0.03, 0.019, 0.013], { seg: 14, round: 12 }), china, { to: tray });
  add(taperTube([V(-0.04, 0.18, -0.04), V(-0.11, 0.185, -0.04), V(-0.12, 0.12, -0.04), V(-0.045, 0.075, -0.04)], () => 0.011, { seg: 20, round: 8 }), china, { to: tray });
  for (const [x, z] of [[-0.2, 0.07], [0.03, 0.15]]) { add(turned([[0, 0], [0.028, 0], [0.034, 0.012], [0.055, 0.05], [0.058, 0.07], [0.052, 0.07], [0.045, 0.03], [0, 0.02]], 26), china, { to: tray, at: [x, 0.026, z] }); add(new THREE.CircleGeometry(0.05, 22).rotateX(-Math.PI / 2), tea, { to: tray, at: [x, 0.084, z], cast: false }); }
  w.throwOver([[0.5, Y + 0.012, 0.3], [0.62, Y + 0.02, 0.5], [0.76, Y + 0.012, 0.66], [0.86, Y - 0.06, 0.78], [0.9, Y - 0.2, 0.83], [0.92, Y - 0.32, 0.85]], [0.78, 0, -0.6], 0.42, w.knit('#5e2c4c', '#85486c', '#3f1c33'), { fringe: '#85486c' });
  { const sprig = []; for (let i = 0; i < 46; i++) { const t = r(); sprig.push([RING.x - 0.78 + t * 0.34 + r.in(-0.05, 0.05), Y + 0.03 + r() * 0.1, RING.z + 0.34 + t * 0.16 + r.in(-0.05, 0.05), 0.045, [r.in(-0.6, 0.6), 1, r.in(-0.2, 0.8)]]); } w.blooms(sprig, 'lilac'); w.climb(9, [[RING.x - 0.9, Y + 0.03, RING.z + 0.26], [RING.x - 0.62, Y + 0.05, RING.z + 0.36], [RING.x - 0.36, Y + 0.03, RING.z + 0.52]], () => V(0, 1, 0.2), { size: 0.09, every: 0.03, spread: 0.08, color: '#6f8f3c' }); }

  // ---- two old trees lean over the ring, with wisteria in their boughs ----------------------------------------------------------------------------
  const bough = w.leaf('spray', '#7d9440', { glow: 1.2 }), hang = [], lamps = [];
  const old = (d, seed, points, limbs, clumps) => {
    const tree = w.oldTree(seed, points.map(([x, y, z]) => [d * x, y, z]), [0.86, 0.6, 0.5, 0.36, 0.22, 0.08], { leaves: bough, size: 0.6, roots: 8, moss: 0.95, color: '#c9ab92', limbs: limbs.map(([t, [x, y, z], k]) => [t, [d * x, y, z], k]), clumps: clumps.map(([x, y, z, s, n]) => [d * x, y, z, s, Math.round(n * (w.phone ? 0.6 : 1))]) });
    const under = (p, long) => hang.push([p.x + r.in(-0.12, 0.12), p.y - 0.06, p.z + r.in(-0.16, 0.16), long]);
    for (let i = 0; i < 30; i++) { const t = r.in(0.5, 0.99); under(tree.curve.getPointAt(t), r.in(0.35, 0.95)); }
    for (const tip of tree.tips) for (let i = 0; i < 7; i++) { const p = tree.curve.getPointAt(0.55).lerp(tip, 0.35 + r() * 0.65); under(p, r.in(0.3, 0.9)); }
    return tree;
  };
  old(1, 31, [[4.5, -0.3, -1.5], [4.35, 1.1, -1.35], [3.9, 2.35, -1.1], [3.05, 3.25, -0.9], [2.1, 3.75, -1.0], [1.25, 3.9, -1.35]], [[0.42, [1.4, 1.7, -0.6], 0.24], [0.6, [0.4, 1.4, 1.6], 0.2], [0.72, [-0.5, 0.5, 1.7], 0.15], [0.5, [0.7, 1.6, 1.4], 0.2]], [[1.7, 4.15, -1.1, 0.85, 120], [2.7, 4.2, -0.6, 1.0, 150], [3.4, 4.4, 0.4, 1.15, 160], [4.5, 4.5, -0.6, 1.4, 200], [5.4, 4.5, -2.1, 1.4, 170], [2.5, 4.2, 0.9, 0.8, 100], [5.4, 3.9, 0.7, 1.2, 140]]);
  old(-1, 47, [[4.6, -0.3, -1.3], [4.5, 1.2, -1.2], [4.0, 2.5, -1.05], [3.1, 3.3, -1.0], [2.2, 3.7, -1.2], [1.5, 3.8, -1.6]], [[0.4, [1.3, 1.8, -0.8], 0.24], [0.58, [0.5, 1.3, 1.6], 0.2], [0.74, [-0.4, 0.6, 1.5], 0.15], [0.48, [0.8, 1.5, 1.3], 0.2]], [[2.0, 4.05, -1.4, 0.8, 110], [2.9, 4.2, -0.8, 1.0, 150], [3.6, 4.4, 0.3, 1.15, 160], [4.7, 4.5, -0.6, 1.4, 200], [5.5, 4.5, -2.2, 1.4, 170], [2.8, 4.2, 0.8, 0.8, 100], [5.5, 3.9, 0.8, 1.2, 140]]);
  w.wisteria(hang);
  for (const [x, y, z, k] of [[-3.05, 2.72, -0.35, 1.7], [-2.1, 2.95, -1.3, 1.25], [3.0, 2.72, -0.2, 1.7], [2.05, 2.95, -1.05, 1.25], [-4.0, 2.3, 0.7, 1.4], [4.0, 2.3, 0.8, 1.4]]) lamps.push(w.lantern([x, y, z], { scale: k, hang: 0.85, gold: true, light: k > 1.5, strength: 2.2, reach: 4.2 }));

  // ---- wild things round about ---------------------------------------------------------------------------------------------------------------------
  const inRing = (x, z) => Math.hypot(x - RING.x, z - RING.z) < 3.35, way = (x, z) => w.pathDistance(x, z);
  const beds = [], ferns = [], spires = [], stones = [];
  for (let i = 0; i < 74; i++) { const x = r.in(-6.3, 6), z = r.in(-3.6, 12.5); if (blocked(x, z) || inRing(x, z) || way(x, z) < 0.85) continue; beds.push([x, z, r.pick(['pink', 'white', 'aster', 'lilac', 'violet', 'white']), { spread: 0.42, high: [0.16, 0.46], size: 0.085 }]); if (i % 2) ferns.push([x + 0.2, z + 0.1, r.in(0.45, 0.85)]); }
  for (const [x, z, k] of [[-1.72, 3.2, 0.85], [1.78, 3.15, 0.9], [-2.9, 2.85, 0.95], [3.05, 2.8, 0.95], [-2.2, 4.5, 0.8], [2.4, 4.5, 0.85], [-3.3, 5.7, 0.9], [3.1, 6.2, 0.95], [-2.4, 7.6, 0.8], [2.2, 8.4, 0.8]]) ferns.push([x, z, k]);
  for (const [x, z, k] of [[-3.1, 3.7, 1.05], [-3.8, 2.3, 1.15], [-4.3, 1.5, 1], [3.8, 2.5, 1.1], [-2.7, 5.2, 0.95], [2.8, 5.4, 1.1], [3.6, 7.4, 1], [-3.2, 8.4, 1], [-4.6, -2.7, 0.9], [4.7, -2.8, 0.9]]) spires.push([x, z, k, 'lupin', 5]);
  for (const [x, z, s, n] of [[-1.75, 3.35, 0.42, 3], [-2.5, 4.6, 0.62, 5], [1.8, 3.4, 0.45, 7], [2.6, 4.9, 0.66, 9], [-1.7, 6.6, 0.4, 11], [1.55, 7.2, 0.42, 13], [-2.9, 9.4, 0.7, 15], [2.7, 10, 0.6, 17], [-5.4, 3.6, 0.9, 19], [5.2, 3.8, 0.8, 21]]) stones.push([x, z, s, n]);
  for (const [x, z, k] of [[-1.5, 3.75, 'white'], [-2.3, 3.4, 'pink'], [-3.2, 3.3, 'lilac'], [1.5, 3.7, 'pink'], [2.35, 3.4, 'white'], [3.4, 3.2, 'aster'], [-1.5, 4.6, 'violet'], [1.5, 4.7, 'pink']]) beds.push([x, z, k, { count: 20, spread: 0.34, high: [0.2, 0.44], size: 0.085 }]);
  w.beds(beds, '#7d9440'); w.ferns(ferns, '#84a03e'); w.spires(spires, '#6f8a3c'); w.rocks(stones, { tone: '#b7a698', moss: 0.95 });
  w.grass({ reach: 12, from: 1.2, color: '#6f8638', size: [0.1, 0.26], gap: 0.85, avoid: (x, z) => blocked(x, z) || inRing(x, z) || shore(x, z) < 0.9 });
  w.flags([-1.6, 1.8, 2.7, 14], (x, z, j) => way(x, z) < 0.62 + j * 0.2, { step: 0.74, size: [0.34, 0.47], seed: 44, tone: '#c4a68c' });
  for (let i = 0; i < 20; i++) { const d = i % 2 ? 1 : -1, x = d * r.in(5.8, 9.5), z = i * 0.95 - 4; if (blocked(x, z) && x < creek(z) + 1.8) continue; w.tree(i % 3 ? 'oak' : 'young', x + (x > creek(z) ? 1.5 : 0), z, { scale: r.in(0.62, 0.95), seed: i + 4, leaves: w.leaf('spray', r.pick(['#4f6a34', '#5f7440', '#6a5a78', '#465f3a']), { glow: 0.7 }) }); }
  for (let i = 0; i < 9; i++) w.tree('oak', i * 2.1 - 8.4, 15.5 + (i % 2), { seed: i, leaves: w.leaf('spray', '#4f6a34', { glow: 0.7 }) });
  // the wide chair by the water
  w.chair([-2.75, w.ground(-2.75, -3.75), -3.75], Math.PI - 0.42, { arms: true, cushion: teal, scale: 1.24 });
  w.lantern([-3.5, w.ground(-3.5, -3.35), -3.35], { scale: 1.7, strength: 1.5, reach: 3 });
  for (const [x, z] of [[-1.35, 5.0], [1.3, 8.0], [-1.2, 11]]) w.lantern([x, w.ground(x, z), z], { scale: 1.5, strength: 1.6, reach: 3.4 });

  // ---- light and air ---------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: [-3.4, 6.6, -6.5], color: '#a7aaff', strength: 3, reach: 9.5, at: [0, 0.4, 0], leaves: 0.5, open: 0.54 });
  w.soft({ sky: '#7c80d4', earth: '#6a4638', strength: 1.3, fill: '#ffb48c', fillStrength: 1.15, from: [0, 3.4, 8] });
  w.mist([[-9, 0.4, -9, 9], [10, 0.4, -10, 9], [-6, 0.6, 6, 6], [6.4, 0.6, 6, 6]], '#9a8fcf', 0.13);
  w.petals([-4.5, 0.02, -4], [4.5, 4, 8], ['#c9a4f0', '#e6cdf8', '#b48be4'], { count: 80, size: 0.05, fall: 0.2, light: '#ffe0d0', shade: '#7468b4' });
  w.butterflies([[-3.5, 0.9, 2.8], [3.6, 1.0, 3], [-2.6, 0.8, 5.4], [2.7, 0.9, 6.2]], ['#c7a4f4', '#ffd6a2', '#9ec2f2'], { size: 0.075, light: '#ffe0cc' });
  w.dust([[-4, 0.1, -3], [4, 2.6, 6]], { count: 90, color: '#ffd488', size: 0.026, drift: 0.5 });
  // (the sea keeps a little light of its own between the stones)
  w.dust([[-6, -0.2, -8.5], [6.5, 0.06, -4.6]], { count: 70, color: '#86efff', size: 0.024, seed: 19, drift: 0.12 });
}

visit({
  id:'cove',name:'The Cove Community',short:'the Cove',painted:'../map.html#room-cove',
  sit:'Take a seat',hello:'There’s a place at the table. You can sit by the water, too.',
  lines:['Following the creek','Setting out the cups'],build,background:'#5a5698',fog:['#5f5a9c',.014],exposure:1.1,finish:{warmth:.05,saturation:1.14},
  lumina:{at:[-1.62,null,2.75],toward:[0,8],sun:[-3.4,6.6,-6.5],sunColor:'#a7aaff',sky:'#8c86c8',lamp:[0,0.9,-.3]},
  roam:{from:[-.1,8.1],face:[0,0],at:[0,2.2],reach:9.6,block:blocked,ceiling:4.6},
  views:{
    far:{at:[.2,7.6,8.6],to:[0,.2,-2.6],wide:70},path:{at:[.1,1.7,9.2],to:[0,1.45,-1],wide:72},
    seat:{at:[.05,1.74,5.7],to:[0,1.16,-2.4],wide:78},fox:{at:[1.1,1.16,.75],to:[2.1,.55,1.1],wide:60},
    circle:{at:[.2,1.62,1.75],to:[.05,.62,-.5],wide:76},
    tide:{at:[-1.5,1.2,-3.5],to:[1.2,.45,-12],wide:80},
    bank:{at:[4.5,1.55,5.2],to:[6.9,.1,-.6],wide:74}
  },
  spots:({h,link,row})=>[
    {id:'circle',label:'Weekly circle',hint:'Gratitude, dreams and support',at:[0,.75,-.3],hit:[0,.55,-.3],size:[2.3,.9,2.3],view:'circle',title:'The stone goes round',
      open(body){body.append(h('p','What have you learned this week, or what are you grateful for? You can always pass.'),row(link('Gather at the table','../cove.html#circle','primary'),link('Choose a small step','../cove.html#dream')));}},
    {id:'chair',label:'Wide chair',hint:'Listen to the tide',at:[-2.75,.9,-3.75],size:[.9,1.1,.9],view:'tide',title:'The chair by the water',bare:true,
      open(body){body.append(h('p','If you like, listen for the small stones as the water slips away. You can stay as long as you like.'),row(link('A quiet moment','../cove.html#quiet')));}},
    {id:'creek',label:'Creek path',hint:'Back to Healing Waters',at:[5.4,.5,3.2],size:[1.1,.85,1.4],view:'bank',title:'Upstream',
      open(body){body.append(h('p','Follow the stream back to the spring. A faint glint between the creek stones leads into the Heart Crystal Cave.'),row(link('Healing Waters','./water.html?walk&via=cove','primary'),link('Heart Crystal Cave in 3D','./cave.html?via=cove'),link('Painted cave','../heart-cave.html?from=cove-3d')));}}
  ]
});
