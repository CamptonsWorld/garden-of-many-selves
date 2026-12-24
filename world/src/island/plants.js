// Everything planted or laid on the island, from one list (tools/island/grow.js): trees, bushes, ferns, flowers, stones,
// steps and lamps. Each kind has a few shapes, and each shape is drawn all at once, wherever it stands: fine near by,
// simpler further off, and only what the eye can see.
import * as THREE from '../../vendor/three/three.module.js';
import { boulder, Cards, clamp, fbm, flagstone, lerp, mergeGeometries, mergeVertices, noise, paints, rng, sheet, taperTube, TAU, tinted, turned, V } from '../places/kit.js';
import { fetchCrate } from './crate.js';
import { outline, paint } from './light.js';
import { CUT } from './places.js';
import { LEAF } from './stacks.js';

// ---- shapes ---------------------------------------------------------------------------------------------------------------------------
const basis = (d, roll) => { const u = d.clone().normalize(), s = V().crossVectors(u, Math.abs(u.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(u, roll); return [u, s]; };
/**
 * A tree: a bent trunk, limbs winding up it, and at each limb's end a flat pad of leaves, one above another, as in the
 * painting. `fine`: 0 all of it, 1 for the middle distance, 2 for far away. `leaf`: the sheet; returns { wood, leaves }.
 */
function tree(seed, o, fine) {
  const { height = 9, girth = 0.32, crown = 3.2, limbs = 8, cards = 520, size = 0.9, from = 0.36, lean = 0.7, flat = 0.44, leaf, drop = 0, roots = 6 } = o;
  const r = rng(seed), wood = [], c = new Cards(), k = [1, 0.3, 0.085][fine], grow = [1, 1.62, 2.75][fine], pads = [];
  const bend = [V(0, -0.4, 0), V(r.in(-0.12, 0.12), height * 0.13, r.in(-0.12, 0.12)), V(r.in(-lean, lean) * 0.7, height * 0.4, r.in(-lean, lean) * 0.7), V(r.in(-lean, lean), height * 0.7, r.in(-lean, lean)), V(r.in(-lean, lean) * 1.3, height * 0.93, r.in(-lean, lean) * 1.3)];
  const trunk = new THREE.CatmullRomCurve3(bend);
  wood.push(taperTube(bend, (t) => girth * (1 - t * 0.84) * (1 + 1.25 * Math.exp(-t * 16)), { seg: [22, 10, 5][fine], round: [12, 7, 4][fine], bump: fine ? 0 : 0.2, seed, uvLen: height * 0.35 }));
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * TAU + r.in(-0.3, 0.3), l = girth * r.in(3, 5.4), x = Math.cos(a), z = Math.sin(a), w = r.in(-0.5, 0.5);
    if (fine < 1) wood.push(taperTube([V(x * girth * 0.5, girth * 1.5, z * girth * 0.5), V(x * girth * 1.5, girth * 0.42, z * girth * 1.5), V(x * l * 0.66 - z * w * 0.3, girth * 0.05, z * l * 0.66 + x * w * 0.3), V(x * l - z * w, -0.2, z * l + x * w)], [girth * 0.5, girth * 0.42, girth * 0.24, girth * 0.07], { seg: 9, round: 7, bump: 0.25, seed: seed + i, uvLen: 0.9 }));
  }
  for (let i = 0; i < limbs; i++) {
    const t = lerp(from, 0.95, i / (limbs - 1)), at = trunk.getPointAt(t), a = i * 2.4 + r.in(-0.4, 0.4), out = crown * (1.08 - 0.62 * Math.abs(t - 0.58) * 2) * r.in(0.72, 1.05);
    const tip = V(at.x + Math.cos(a) * out, at.y + crown * r.in(0.08, 0.34) - drop * out, at.z + Math.sin(a) * out), mid = at.clone().lerp(tip, 0.5).add(V(0, crown * r.in(0.02, 0.13), 0));
    if (fine < 2) wood.push(taperTube([at, mid, tip], [girth * (0.52 - t * 0.3), girth * 0.2, girth * 0.04], { seg: fine ? 4 : 9, round: fine ? 4 : 7, bump: fine ? 0 : 0.2, seed: seed + i * 3, uvLen: 1.6 }));
    pads.push([tip, crown * r.in(0.36, 0.52)], [mid.clone().add(V(r.in(-0.3, 0.3), crown * 0.12, r.in(-0.3, 0.3))), crown * r.in(0.3, 0.42)]);
  }
  pads.push([trunk.getPointAt(1).add(V(0, crown * 0.06, 0)), crown * 0.52]);
  const low = Math.min(...pads.map((p) => p[0].y)), high = Math.max(...pads.map((p) => p[0].y)), n = V(), d = V(), tint = new THREE.Color(), total = pads.reduce((s, p) => s + p[1] ** 2, 0);
  pads.forEach(([p, rad], j) => {
    const tone = r.in(0.86, 1.12), m = Math.max(fine === 2 ? 2 : 3, Math.round((cards * k * rad * rad) / total));
    for (let i = 0; i < m; i++) {
      const a = r() * TAU, q = Math.sqrt(r()), up = r() < 0.78;
      d.set(Math.cos(a) * q, (up ? Math.sqrt(Math.max(0, 1 - q * q)) : -0.35) * flat * r.in(0.55, 1.1), Math.sin(a) * q);
      const at = p.clone().addScaledVector(d, rad);
      n.set(d.x * 0.85, up ? 0.95 : -0.35, d.z * 0.85).normalize();
      // the cards lie like shingles: across the pad, drooping at its rim
      const [u, s] = basis(V(Math.cos(a) + r.in(-0.5, 0.5), -0.25 - q * 0.7 + r.in(-0.3, 0.5), Math.sin(a) + r.in(-0.5, 0.5)), r.in(-0.7, 0.7) + (r() < 0.5 ? 0 : Math.PI)), z = size * grow * r.in(0.72, 1.2);
      const deep = clamp((at.y - low) / (high - low + 0.01));
      tint.setScalar(tone * (0.6 + 0.24 * deep + 0.24 * q + (up ? 0.06 : -0.16)));
      c.add(at.addScaledVector(u, -z / 2), u.clone().multiplyScalar(z), s.clone().multiplyScalar(z), n, tint);
    }
    void j;
  });
  return { wood: fine === 2 ? wood[0] : mergeGeometries(wood), leaves: c.geometry(), leaf };
}
/** A low round bush: leaves all over a dome. */
function bush(seed, { r: rad = 0.85, tall = 0.8, cards = 150, size = 0.42, leaf }, fine) {
  const r = rng(seed), c = new Cards(), n = V(), tint = new THREE.Color(), m = Math.round(cards * [1, 0.34, 0.1][fine]), grow = [1, 1.6, 2.7][fine], lobes = Array.from({ length: 5 }, () => [r.in(-0.42, 0.42) * rad, r.in(0.2, 0.62) * tall, r.in(-0.42, 0.42) * rad, r.in(0.5, 0.72) * rad, r.in(0.86, 1.12)]);
  for (let i = 0; i < m; i++) {
    const [x, y, z, q, tone] = lobes[i % 5], a = r() * TAU, h = r.in(-0.35, 1), w = Math.sqrt(1 - h * h); n.set(Math.cos(a) * w, h, Math.sin(a) * w);
    const at = V(x, y, z).addScaledVector(n, q * r.in(0.8, 1.05)); at.y = Math.max(0.04, at.y);
    const [u, s] = basis(V(n.x + r.in(-0.6, 0.6), r.in(-0.5, 0.6), n.z + r.in(-0.6, 0.6)), r() * TAU), k = size * grow * r.in(0.75, 1.2);
    tint.setScalar(tone * (0.5 + 0.5 * clamp(at.y / (tall * 1.1)) + 0.08 * h)); n.y = n.y * 0.7 + 0.45; n.normalize();
    c.add(at.addScaledVector(u, -k / 2), u.clone().multiplyScalar(k), s.clone().multiplyScalar(k), n, tint);
  }
  return { wood: null, leaves: c.geometry(), leaf };
}
/** A slim evergreen, like a candle flame. */
function flame(seed, { tall = 3.4, wide = 0.62, cards = 210, size = 0.42, leaf }, fine) {
  const r = rng(seed), c = new Cards(), n = V(), tint = new THREE.Color(), m = Math.round(cards * [1, 0.34, 0.11][fine]), grow = [1, 1.6, 2.6][fine];
  for (let i = 0; i < m; i++) { const t = Math.sqrt(r()), y = (1 - t) * tall, a = r() * TAU, w = wide * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (t > 0.86 ? 1 - (t - 0.86) * 3 : 1); n.set(Math.cos(a), 0.4, Math.sin(a)).normalize(); const [u, s] = basis(V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), r.in(-0.6, 0.6)), k = size * grow * r.in(0.75, 1.15); tint.setScalar(0.62 + 0.4 * (1 - t) + r.in(-0.08, 0.08)); c.add(V(Math.cos(a) * w, y + 0.06, Math.sin(a) * w).addScaledVector(u, -k / 2), u.clone().multiplyScalar(k), s.clone().multiplyScalar(k), n, tint); }
  return { wood: null, leaves: c.geometry(), leaf };
}
function fern(seed, fine, leaf) {
  const r = rng(seed), c = new Cards(), tint = new THREE.Color(), m = [11, 7, 4][fine], links = [5, 2, 1][fine];
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU + r.in(-0.25, 0.25), l = r.in(0.52, 0.8), x = Math.cos(a), z = Math.sin(a), lift = r.in(0.5, 0.95), k = r.in(0.75, 1.08), pts = Array.from({ length: links + 1 }, (_, j) => { const t = j / links; return V(x * l * t * 0.95, l * (lift * t * 1.25 - t * t * (0.5 + lift * 0.6)), z * l * t * 0.95); }); tint.setRGB(k, k, k * 0.95); c.strip(pts, V(-z, 0, x), l * (0.36 + fine * 0.12), V(x * 0.35, 1, z * 0.35).normalize(), tint); }
  return { wood: null, leaves: c.geometry(), leaf };
}
/** A drift of flowers: painted bunches standing among grass. */
function flowers(seed, fine) {
  const r = rng(seed), a = new Cards(), white = new THREE.Color(1, 1, 1), m = [13, 6, 3][fine], grow = [1, 1.35, 1.9][fine];
  for (let i = 0; i < m; i++) { const q = r() * TAU, d = Math.sqrt(r()) * 0.5, b = r() * Math.PI, s = r.in(0.24, 0.38) * grow; a.add(V(Math.cos(q) * d, -0.02, Math.sin(q) * d), V(r.in(-0.06, 0.06), s, r.in(-0.06, 0.06)), V(Math.cos(b) * s, 0, Math.sin(b) * s), V(Math.cos(q) * 0.2, 1, Math.sin(q) * 0.2).normalize(), white); }
  return { wood: null, leaves: a.geometry(), leaf: LEAF.daisy };
}
/** Tall spires: foxglove and lupin, one card a bell up close. */
function spires(seed, fine, leaf) {
  const r = rng(seed), c = new Cards(), t = new THREE.Color(); 
  for (let i = 0; i < 5; i++) { const x = r.in(-0.24, 0.24), z = r.in(-0.24, 0.24), tall = r.in(0.55, 0.95), m = [38, 13, 5][fine], grow = [1, 1.7, 2.6][fine]; for (let j = 0; j < m; j++) { const k = j / m, a = r() * TAU, s = 0.062 * (1 - k * 0.55) * grow, d = 0.036 * (1 - k * 0.7); t.setScalar(r.in(0.8, 1.1)); c.add(V(x + Math.cos(a) * d, tall * (0.36 + 0.64 * k), z + Math.sin(a) * d), V(Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35).multiplyScalar(s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), V(Math.cos(a), 0.15, Math.sin(a)).normalize(), t); } }
  return { wood: null, leaves: c.geometry(), leaf };
}
/** Broken rock: a boulder cut by flat faces, standing in layers. */
function crag(seed, fine) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, [5, 3, 1][fine]).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, r = rng(seed), cuts = Array.from({ length: 9 }, () => [V(r.in(-1, 1), r.in(-0.35, 0.9), r.in(-1, 1)).normalize(), r.in(0.62, 0.88)]), a = V();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const k = a.dot(n) - d; if (k > 0) a.addScaledVector(n, -k * 0.94); } const l = Math.sin((a.y + 0.09 * noise(a.x * 3 + seed, a.z * 3)) * 13) * 0.035, q = 1 + l + (fbm(a.x * 2.2 + seed, a.y * 2.2, a.z * 2.2) - 0.5) * 0.16; p.setXYZ(i, a.x * q, a.y * 0.92, a.z * q); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); g.computeVertexNormals();
  // (half faceted, half smooth: edges that catch the light without looking cut from paper)
  const u = f.attributes.normal, w = f.attributes.position, uv = new Float32Array(w.count * 2), idx = g.index.array, s = g.attributes.normal, b = V(), c = V();
  for (let i = 0; i < w.count; i++) { b.fromBufferAttribute(u, i); c.fromBufferAttribute(s, idx[i]); b.lerp(c, 0.45).normalize(); u.setXYZ(i, b.x, b.y, b.z); uv[i * 2] = (w.getX(i) + w.getZ(i)) * 0.5; uv[i * 2 + 1] = w.getY(i) * 0.6; }
  f.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const moss = new THREE.Color('#7d8a4a'), dark = new THREE.Color('#8f8a88');
  tinted(f, (q, n, o) => { o.setRGB(1, 1, 1).lerp(dark, clamp(0.55 - q.y * 0.6)); o.lerp(moss, clamp((n.y - 0.55) * 2.4 + (fbm(q.x * 2 + seed, q.z * 2) - 0.6) * 2) * 0.75); });
  return { wood: f, leaves: null };
}
const stone = (seed, fine) => ({ wood: boulder(seed, 0.8, [7, 4, 2][fine]), leaves: null });
const slab = (seed, fine) => { const g = flagstone(seed, 0.3, 0.27); void fine; return { wood: g, leaves: null }; };
/** One worn step, wide enough for two. */
function step(seed) {
  const r = rng(seed), g = new THREE.BoxGeometry(2.3, 0.3, 0.62, 10, 2, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + (noise(z * 3 + seed, y * 4) - 0.5) * 0.12, y - (y > 0 ? 0.035 * (1 - (x / 1.15) ** 2) + noise(x * 2 + seed, z * 3) * 0.02 : 0), z + (noise(x * 1.7 + seed, y * 3) - 0.5) * 0.09); }
  g.translate(0, -0.13, 0); g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) * 0.5, p.getZ(i) * 0.5 + p.getY(i) * 0.5); void r;
  return { wood: tinted(g, (a, n, c) => c.setScalar(0.88 + 0.16 * noise(a.x * 3 + seed, a.z * 5)).multiplyScalar(n.y > 0.5 ? 1.05 : 0.8)), leaves: null };
}
/** A lantern on a crook, as in the places. */
function lamp(fine) {
  const seg = fine ? 14 : 30, l = [taperTube([V(0, -0.15, 0), V(0, 1.2, 0), V(0.02, 1.95, 0), V(0.16, 2.13, 0), V(0.31, 2.04, 0), V(0.3, 1.94, 0)], () => 0.017, { seg, round: fine ? 5 : 7 })], P = (g) => g.translate(0.3, 1.5, 0);
  l.push(P(turned([[0.1, 0], [0.108, 0.014], [0.08, 0.034]], 6, 0)), P(turned([[0.1, 0.27], [0.115, 0.29], [0.068, 0.345], [0.027, 0.372], [0.016, 0.405], [0, 0.41]], 6, 0)));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; l.push(P(new THREE.CylinderGeometry(0.007, 0.007, 0.256, 4).translate(Math.sin(a) * 0.092, 0.152, Math.cos(a) * 0.092))); }
  const iron = mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
  tinted(iron, (a, n, c) => c.set('#2f2925'));
  const glass = P(new THREE.CylinderGeometry(0.082, 0.082, 0.236, 6, 1, true).translate(0, 0.152, 0).toNonIndexed()); tinted(glass, (a, n, c) => c.setRGB(9, 4.4, 1.35));   // (brighter than any paint: it is the light itself)
  return { wood: mergeGeometries([iron, glass]), leaves: null };
}

/** How each kind is drawn: its shapes, and how far each weight reaches, metres. */
const kinds = () => ({
  maple: { shapes: (f) => [tree(11, { height: 9.4, girth: 0.42, crown: 3.7, limbs: 9, cards: 620, size: 0.98, leaf: LEAF.maple }, f), tree(23, { height: 8.2, girth: 0.33, crown: 3.3, limbs: 8, cards: 540, size: 0.95, lean: 1.1, leaf: LEAF.maple }, f), tree(37, { height: 10.6, girth: 0.46, crown: 3.9, limbs: 10, cards: 680, size: 1.0, from: 0.42, leaf: LEAF.maple }, f)], reach: [19, 58, 900], wood: 'bark', cast: true },
  blossom: { shapes: (f) => [tree(53, { height: 6.4, girth: 0.3, crown: 3.2, limbs: 8, cards: 560, size: 0.8, lean: 1.2, from: 0.32, leaf: LEAF.blossom }, f), tree(59, { height: 7.2, girth: 0.34, crown: 3.5, limbs: 9, cards: 600, size: 0.82, lean: 0.9, from: 0.3, drop: 0.12, leaf: LEAF.blossom }, f)], reach: [19, 58, 900], wood: 'bark', cast: true },
  birch: { shapes: (f) => [tree(71, { height: 9.6, girth: 0.16, crown: 2.1, limbs: 9, cards: 340, size: 0.72, lean: 0.55, from: 0.4, flat: 0.7, leaf: LEAF.small }, f), tree(79, { height: 8.4, girth: 0.14, crown: 1.9, limbs: 8, cards: 300, size: 0.7, lean: 0.9, from: 0.42, flat: 0.7, leaf: LEAF.small }, f)], reach: [19, 52, 700], wood: 'birch', cast: true },
  young: { shapes: (f) => [tree(83, { height: 4.2, girth: 0.09, crown: 1.6, limbs: 7, cards: 240, size: 0.58, lean: 0.5, from: 0.32, roots: 3, leaf: LEAF.small }, f)], reach: [16, 44, 420], wood: 'bark', cast: true },
  round: { shapes: (f) => [bush(61, { leaf: LEAF.round }, f), bush(67, { r: 1.05, tall: 1.15, cards: 190, size: 0.46, leaf: LEAF.round }, f)], reach: [13, 36, 320], cast: true },
  tall: { shapes: (f) => [flame(91, { leaf: LEAF.round }, f)], reach: [16, 44, 500], cast: true },
  fern: { shapes: (f) => [fern(97, f, LEAF.fernSheet ?? 0), fern(101, f, LEAF.fernSheet ?? 0)], reach: [9, 26, 95] },
  flowers: { shapes: (f) => [flowers(103, f), flowers(107, f)], reach: [10, 30, 150] },
  spires: { shapes: (f) => [spires(109, f, LEAF.bell ?? 0)], reach: [10, 28, 130] },
  boulder: { shapes: (f) => [stone(3, f), stone(8, f), stone(15, f)], reach: [14, 46, 330], wood: 'stone', cast: true },
  crag: { shapes: (f) => [crag(5, f), crag(9, f), crag(14, f), crag(21, f)], reach: [26, 80, 1200], wood: 'rock', cast: true },
  slab: { shapes: (f) => [slab(5, f), slab(9, f), slab(14, f), slab(20, f)], reach: [46, 46, 46], wood: 'stone' },
  step: { shapes: () => [step(3), step(8)], reach: [160, 160, 160], wood: 'stone', cast: true },
  lamp: { shapes: (f) => [lamp(f)], reach: [26, 200, 900], wood: 'plain', cast: true },
});

// ---- paints -----------------------------------------------------------------------------------------------------------------------------------
const PLACE = /* glsl */ `attribute vec4 iAt, iHow; attribute vec3 iTint; varying vec3 vP, vN, vC; varying vec2 vU; varying float vK, vR;
  vec3 set(vec3 p) { p *= iAt.w; p.x += p.y * iHow.w; return vec3(p.x * iHow.x + p.z * iHow.y, p.y, p.z * iHow.x - p.x * iHow.y); }`;
const WOOD = `${PLACE} void main() { vec3 p = set(position) + iAt.xyz; vP = p; vN = vec3(normal.x * iHow.x + normal.z * iHow.y, normal.y, normal.z * iHow.x - normal.x * iHow.y); vC = color * PAINTED; vU = uv * vec2(1.0, 1.0); vK = iHow.z; vR = 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const LEAFY = `${PLACE} void main() { vec3 q = set(position); vec3 p = q + iAt.xyz; p += wind(p, SWAY * mix(0.35, 1.0, uv.y) * min(1.0, 0.4 + q.y * 0.12));
  // (low things lean away from whoever walks through them)
  if (q.y < 1.6) { vec2 d = p.xz - uWalker.xz; float l = length(d); p.xz += d / max(l, 0.05) * smoothstep(0.75, 0.1, l) * 0.22 * min(1.0, q.y * 2.0) * step(abs(p.y - uWalker.y), 1.6); }
  vP = p; vN = vec3(normal.x * iHow.x + normal.z * iHow.y, normal.y, normal.z * iHow.x - normal.x * iHow.y); vC = color * mix(iTint * iTint, vec3(1.0), 0.0); vU = uv; vK = iHow.z; vR = q.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const THIN = 'varying float vK; void thin() { float k = abs(vK); if (k < 0.999) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vK > 0.0 ? n > k : n <= 1.0 - k) discard; } }\n';

export async function createPlants(base, land, stacks, { density = 1, sharp = true } = {}) {
  const file = await fetchCrate(new URL('plants.bin', base)), root = new THREE.Group(), table = kinds(), n = file.where.length / 3, names = [];
  const rock = paints.stone(12, '#a89c90', ['#8b8077', '#bdb1a3', '#9a8e84', '#766c65', '#b3a59a', '#a3989c']), MAPS = { bark: paints.bark(2), birch: null, stone: paints.stone(3), rock, plain: null };
  const uniforms = { ...land.uniforms, ...stacks };
  const PRE = `uniform sampler2D tLamp; uniform vec4 uGrid2; vec3 lampAt(vec2 p) { vec3 l = texture(tLamp, (p - uGrid2.xy + 0.25) / uGrid2.zw).rgb; return l * l * 4.0; }`;
  const woods = Object.fromEntries(Object.entries(MAPS).map(([k, map]) => [k, paint({ vertexColors: true, uniforms: { ...uniforms, map: { value: map } }, vertex: WOOD.replace('PAINTED', k === 'stone' || k === 'rock' ? 'iTint * iTint * 1.12' : 'vec3(1.0)'), defines: { [`IS_${k.toUpperCase()}`]: 1, ...(sharp ? { SHARP: 1 } : {}) }, fragment: `
    varying vec3 vP, vN, vC; varying vec2 vU; varying float vR; uniform sampler2D map; ${THIN} ${PRE}
    void main() { thin(); vec3 n = normalize(vN), c = vC; float far = distance(vP, cameraPosition), low = 1.0;
      #ifdef IS_BIRCH
        { vec2 q = vec2(vU.x * 7.0, vP.y * 5.2); float m = noise2(q * vec2(1.0, 2.6)), l = smoothstep(0.74, 0.8, noise2(vec2(vU.x * 5.0, vP.y * 9.0))); c = mix(vec3(0.72, 0.68, 0.62), vec3(0.5, 0.45, 0.41), m * 0.6) * mix(1.0, 0.13, l); }
      #elif !defined(IS_PLAIN)
        vec3 t = texture2D(map, vU).rgb; c *= t;
        #ifdef SHARP
          if (far < 22.0) { float h = dot(t, vec3(0.5)); vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); n = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 0.05 * (1.0 - far / 22.0)); }
        #endif
      #endif
      vec3 o; if (vC.r > 2.0) o = vC * 0.42 * (0.5 + 0.6 * uLamps); else o = lit(c, n, vP, 0.86, lampAt(vP.xz) * 0.8, 0.0, 0.0);
      gl_FragColor = vec4(air(o, vP), 1.0); }` })]));
  const leafy = paint({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uniforms, uSheet: { value: 0 } }, defines: { SWAY: '0.05' }, vertex: LEAFY, fragment: `
    varying vec3 vP, vN, vC; varying vec2 vU; varying float vR; uniform highp sampler2DArray tLeaf; uniform float uSheet; ${THIN} ${PRE} ${CUT}
    void main() { thin(); vec2 u = vec2(vU.x, 1.0 - vU.y); vec4 t = texture(tLeaf, vec3(u, uSheet)); float a = edge(t.a, u); if (a < 0.02) discard;
      vec3 o = lit(vC * t.rgb * 1.45, normalize(vN), vP, 0.62 + 0.38 * smoothstep(0.0, 1.0, vR), lampAt(vP.xz) * 0.7, 0.3, 0.0); gl_FragColor = vec4(air(o, vP), a); }` });
  const woodShadow = outline({ vertex: WOOD.replace('PAINTED', '1.0').replace('vec3(1.0)', 'vec3(1.0)'), vertexColors: true, side: THREE.DoubleSide });
  const leafShadow = (sheet1) => outline({ vertexColors: true, side: THREE.DoubleSide, uniforms: { tLeaf: stacks.tLeaf, uSheet: { value: sheet1 } }, defines: { SWAY: '0.05' }, vertex: LEAFY, fragment: 'uniform highp sampler2DArray tLeaf; uniform float uSheet; varying vec2 vU; void main() { if (texture(tLeaf, vec3(vU.x, 1.0 - vU.y, uSheet)).a < 0.4) discard; }' });

  // ---- every plant sorted under its shape -------------------------------------------------------------------------------------------------------
  const order = file.note.count, groups = [];
  for (const name of Object.keys(order)) names.push(name);
  let from = 0;
  for (const name of names) {
    const count = order[name], k = table[name];
    if (k) {
      const fines = [0, 1, 2].map((f) => k.shapes(f)), many = fines[0].length;
      for (let s = 0; s < many; s++) {
        const mine = []; for (let i = from; i < from + count; i++) if ((i * 7 + 3) % many === s && (density >= 1 || !['fern', 'flowers', 'spires', 'round', 'slab'].includes(name) || ((i * 37) % 100) / 100 < density)) mine.push(i);
        const at4 = new Float32Array(mine.length * 4), how = new Float32Array(mine.length * 4), tint = new Float32Array(mine.length * 3);
        mine.forEach((i, j) => {
          const yaw = (file.how[i * 4 + 1] / 255) * TAU, y = file.where[i * 3 + 1] / 220;
          at4.set([file.where[i * 3] / 220, y, file.where[i * 3 + 2] / 220, (file.how[i * 4 + 2] / 255) * 5], j * 4); how.set([Math.cos(yaw), Math.sin(yaw), 1, file.how[i * 4 + 3] / 255 - 0.5], j * 4);
          for (let q = 0; q < 3; q++) tint[j * 3 + q] = file.tint[i * 3 + q] / 255;
        });
        const draws = fines.map((f, w) => {
          const shape = f[s], out = [], A = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 4), 4), H = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 4), 4), T = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3);
          for (const a of [A, H, T]) a.setUsage(THREE.DynamicDrawUsage);
          for (const part of ['wood', 'leaves']) {
            const g0 = shape[part]; if (!g0) continue;
            const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const [q, v] of Object.entries(g0.attributes)) g.setAttribute(q, v);
            if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
            g.setAttribute('iAt', A); g.setAttribute('iHow', H); g.setAttribute('iTint', T); g.instanceCount = 0;
            let m = part === 'wood' ? woods[k.wood ?? 'bark'] : leafy;
            if (part === 'leaves') { m = leafy.clone(); m.uniforms = { ...leafy.uniforms, uSheet: { value: shape.leaf ?? 0 } }; }
            const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = !!k.cast; if (k.cast) o.customDepthMaterial = part === 'wood' ? woodShadow : leafShadow(shape.leaf ?? 0);
            o.visible = false; root.add(o); out.push(o);
          }
          return { out, A, H, T, n: 0, w };
        });
        groups.push({ name, reach: k.reach, n: mine.length, at: at4, how, tint, draws, size: { maple: 7, blossom: 6, birch: 7, young: 4, tall: 4, crag: 2.4, boulder: 1.4, round: 1.4 }[name] ?? 1.2, cast: !!k.cast });
      }
    }
    from += count;
  }
  void n; void sheet;
  const planes = Array.from({ length: 6 }, () => new THREE.Vector4()), fr = new THREE.Frustum(), M = new THREE.Matrix4(), eye = new THREE.Vector3();
  let kept = 0;
  return {
    root, groups, get drawn() { return kept; },
    /** Sorts everything by how far off it is, and leaves out what is out of sight. `scale`: how far detail reaches. */
    update(camera, scale = 1) {
      fr.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); eye.setFromMatrixPosition(camera.matrixWorld);
      fr.planes.forEach((p, i) => planes[i].set(p.normal.x, p.normal.y, p.normal.z, p.constant)); kept = 0;
      for (const g of groups) {
        const [r0, r1, r2] = g.reach.map((v, i) => v * (i < 2 || v < 400 ? scale : 1)), b0 = r0 * 0.12 + 0.5, b1 = r1 * 0.1, same = g.reach[0] === g.reach[2]; for (const d of g.draws) d.n = 0;
        for (let i = 0; i < g.n; i++) {
          const x = g.at[i * 4], y = g.at[i * 4 + 1], z = g.at[i * 4 + 2], s = g.at[i * 4 + 3], h = g.size * s, dx = x - eye.x, dy = y + h * 0.5 - eye.y, dz = z - eye.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d > r2 + h) continue;
          // (what is close may throw its shadow into the picture from outside it)
          if (d > (g.cast ? 24 : 4)) { let out = false; for (const p of planes) if (p.x * x + p.y * (y + h * 0.5) + p.z * z + p.w < -h) { out = true; break; } if (out) continue; }
          const put = (w, k) => { const q = g.draws[w], j = q.n++; q.A.array[j * 4] = x; q.A.array[j * 4 + 1] = y; q.A.array[j * 4 + 2] = z; q.A.array[j * 4 + 3] = s; q.H.array[j * 4] = g.how[i * 4]; q.H.array[j * 4 + 1] = g.how[i * 4 + 1]; q.H.array[j * 4 + 2] = k; q.H.array[j * 4 + 3] = g.how[i * 4 + 3]; q.T.array[j * 3] = g.tint[i * 3]; q.T.array[j * 3 + 1] = g.tint[i * 3 + 1]; q.T.array[j * 3 + 2] = g.tint[i * 3 + 2]; kept++; };
          if (same) { put(0, clamp((r2 - d) / 8)); continue; }
          const a = clamp((r0 + b0 - d) / (2 * b0)), b = clamp((r1 + b1 - d) / (2 * b1)), c = clamp((r2 - d) / (r2 * 0.12));
          // two weights share the stretch where one gives way to the other: what the first lets through, the second fills
          if (a > 0) put(0, a); if (a < 1 && b > 0) put(1, a > 0 ? -(1 - a) : b); if (b < 1 && a === 0) put(2, b > 0 ? -(1 - b) : c);
        }
        for (const q of g.draws) for (const o of q.out) { o.visible = q.n > 0; o.geometry.instanceCount = q.n; }
        for (const q of g.draws) if (q.n) for (const [a, w] of [[q.A, 4], [q.H, 4], [q.T, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * w); a.needsUpdate = true; }
      }
    },
  };
}
