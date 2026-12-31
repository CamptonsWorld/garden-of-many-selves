// What stands round the campfire in art/campfire.webp, made to be sat beside: plank chairs with moss and velvet, a tufted
// plum seat with toadstools on it, a guitar, a stump under a knitted blanket, spruces against the lake. Each is a group with
// its foot at the origin, facing +z.
import * as THREE from '../../vendor/three/three.module.js';
import { canvasTexture, clamp, ease, fbm, hewn, lerp, mergeGeometries, mergeVertices, pillow, rng, sheet, taperTube, TAU, time, tinted, turned, V } from './kit.js';

const hex = (c) => new THREE.Color(c);

/** Velvet: a soft edge of light where it turns away from the eye, and gold leaves worked into it. */
export function velvet(color, { gold = 0.0, seed = 3, rim = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide, map: canvasTexture(256, 256, (g, W, H) => {
    const r = rng(seed), c = hex(color), css = (k, l) => `#${c.clone().offsetHSL(0, 0, l).lerp(hex('#000'), k).getHexString()}`;
    g.fillStyle = css(0, 0); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { g.globalAlpha = r.in(0.05, 0.2); g.fillStyle = r() < 0.5 ? css(0.4, 0) : css(0, 0.07); g.beginPath(); g.ellipse(r() * W, r() * H, r.in(3, 16), r.in(1.5, 6), r() * 3, 0, TAU); g.fill(); }
    if (gold) for (let i = 0; i < 9 * gold; i++) { // sprigs
      const x = r.in(20, W - 20), y = r.in(20, H - 20), a = r() * TAU, l = r.in(26, 44); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.75; g.strokeStyle = g.fillStyle = '#c4923e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, 5, l, 0); g.stroke();
      for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { g.save(); g.translate((l * k) / 7, 3 * Math.sin((k / 7) * 3)); g.rotate(s * 0.95); g.beginPath(); g.ellipse(5 * (1.15 - k / 9), 0, 5.5 * (1.15 - k / 9), 1.9, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); }
    g.globalAlpha = 1;
  }, { repeat: [1, 1] }) });
  const glowC = hex(color).offsetHSL(0, 0.05, 0.22);
  m.onBeforeCompile = (s) => { s.uniforms.uRim = { value: glowC.multiplyScalar(rim) }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim; void main() {').replace('#include <opaque_fragment>', 'float edge = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.4); outgoingLight += uRim * edge * (0.12 + length(reflectedLight.directDiffuse) * 0.9);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'velvet';
  return m;
}

/** A round tufted cushion: gathered to buttons, and a twisted cord round its middle. { velvet, cord } geometries. */
export function tufted(rad = 0.4, high = 0.15) {
  const spots = [[0, 0]]; for (let i = 0; i < 6; i++) spots.push([Math.cos((i / 6) * TAU) * rad * 0.46, Math.sin((i / 6) * TAU) * rad * 0.46]);
  const top = sheet(72, 26, (u, v, q) => {
    const a = u * TAU, k = v * 2, lower = k > 1, d = lower ? 2 - k : k, x = Math.cos(a), z = Math.sin(a), r = rad * Math.sin((d * Math.PI) / 2) ** 0.85;
    let y = Math.sqrt(Math.max(0, 1 - (r / rad) ** 3.4)) * high * 0.5;
    const scallop = 1 + 0.022 * Math.cos(a * 12) * ease((d - 0.55) * 2.6);
    if (!lower) { let near = 9; for (const [sx, sz] of spots) near = Math.min(near, Math.hypot(x * r - sx, z * r - sz) / rad); y -= high * 0.42 * Math.exp(-((near / 0.1) ** 2)) * (1 - d * 0.2); y += high * 0.1 * Math.sin(clamp(near * 4.2, 0, Math.PI)); y -= high * 0.06 * Math.abs(Math.sin(a * 6)) ** 6 * ease((d - 0.5) * 3); }
    q.set(x * r * scallop, high * 0.5 + (lower ? -y : y), z * r * scallop);
  }, (u, v) => [u * 5, v * 2]);
  const cord = [], n = 150; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; cord.push(V(Math.cos(a) * rad * 1.005, high * 0.5 + Math.sin(a * 60) * 0.0035, Math.sin(a) * rad * 1.005)); }
  const buttons = spots.map(([x, z]) => new THREE.SphereGeometry(rad * 0.032, 8, 6).translate(x, high * 0.72, z));
  return { velvet: top, cord: mergeGeometries([taperTube(cord, () => 0.0095, { seg: n, round: 6 }), ...buttons].map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'uv'].includes(k)) f.deleteAttribute(k); return f; })) };
}
let gold; export const cordPaint = () => (gold ??= new THREE.MeshStandardMaterial({ color: '#c08a3a', roughness: 0.6, metalness: 0.15 }));

let board; const plank = (w) => (board ??= Object.assign(w.mats.wood.clone(), { color: hex('#e0d2b4'), roughness: 0.9 }));
/** The low plank chair of the painting, moss for a seat and a velvet cushion. */
export function plankChair(w, { cushion = '#5a1f3c', seed = 1 } = {}) {
  const g = new THREE.Group(), wood = [], put = (a, b, c, s, at, turn = [0, 0, 0]) => wood.push(hewn(a, b, c, seed * 13 + s, 0.028).applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))));
  for (let i = -2; i <= 2; i++) put(0.115, 0.82 - Math.abs(i) * 0.055, 0.035, i + 3, [i * 0.123, 0.66 - Math.abs(i) * 0.027, -0.31], [-0.32, 0, -i * 0.035]);
  put(0.66, 0.08, 0.045, 11, [0, 0.52, -0.31], [-0.32, 0, 0]); put(0.6, 0.07, 0.04, 12, [0, 0.86, -0.43], [-0.32, 0, 0]);
  for (const s of [-1, 1]) {
    put(0.075, 0.56, 0.085, 20 + s, [s * 0.35, 0.27, 0.27]); put(0.07, 0.09, 0.8, 24 + s, [s * 0.29, 0.25, -0.03], [-0.16, 0, 0]);
    put(0.13, 0.045, 0.72, 28 + s, [s * 0.37, 0.565, -0.0], [0.03, s * 0.03, 0]); put(0.06, 0.42, 0.07, 32 + s, [s * 0.32, 0.2, -0.3], [-0.2, 0, 0]);
  }
  put(0.62, 0.09, 0.04, 40, [0, 0.31, 0.33]);
  for (let i = 0; i < 4; i++) put(0.58, 0.03, 0.13, 44 + i, [0, 0.325 - i * 0.022, 0.25 - i * 0.14], [0.16, 0, 0]);
  w.add(mergeGeometries(wood), plank(w), { to: g });
  // moss, thick enough to sit on
  const pad = tinted(sheet(26, 26, (u, v, q) => { const x = u * 2 - 1, z = v * 2 - 1, k = (1 - x ** 6) * (1 - z ** 6); q.set(x * 0.285, 0.335 + 0.075 * Math.sqrt(Math.max(k, 0)) * (0.7 + 0.6 * fbm(x * 3 + seed, z * 3)) - (1 - v) * 0.06, z * 0.26 + 0.05); }, (u, v) => [u * 2, v * 2]), (a, n, c) => c.set('#53611f').lerp(hex('#93983a'), clamp(fbm(a.x * 22, a.z * 22, seed) * 1.5 - 0.35)));
  w.add(pad, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { to: g });
  const hair = []; { const r = rng(seed + 9); for (let i = 0; i < 260; i++) hair.push([r.in(-0.28, 0.28), r.in(-0.2, 0.3), r() * TAU, r.in(0.02, 0.05)]); }
  const b = new THREE.BufferGeometry(), P = [], C = [], c = new THREE.Color(); hair.forEach(([x, z, a, l]) => { const y = 0.38 - (0.3 - z) * 0.1 + 0.02, u = Math.cos(a) * 0.006, v = Math.sin(a) * 0.006; P.push(x - u, y - 0.02, z - v, x + u, y - 0.02, z + v, x + v * 3, y + l, z + u * 3); c.set('#6f7d2a').lerp(hex('#b3b34e'), (l - 0.02) * 30); C.push(...c.clone().multiplyScalar(0.55).toArray(), ...c.clone().multiplyScalar(0.55).toArray(), ...c.toArray()); });
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  w.add(b, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { to: g, cast: false });
  w.add(pillow(0.42, 0.4, 0.17), velvet(cushion, { gold: 1, seed }), { to: g, at: V(0.02, 0.6, -0.17), turn: [-0.38, 0, 0.1] });
  return g;
}

/** Red caps with white spots, the way the paintings have them. */
export function toadstools(w, list, to) {
  const stem = [], cap = [], dots = [], r = rng(8);
  for (const [x, y, z, s] of list) {
    const put = (g) => g.scale(s, s, s).rotateZ(r.in(-0.1, 0.1)).translate(x, y, z), lean = r.in(-0.03, 0.03);
    stem.push(put(turned([[0.045, 0], [0.05, 0.02], [0.03, 0.06], [0.026, 0.13], [0.034, 0.15]], 14, 3)));
    const line = [[0.0, 0.225], [0.05, 0.218], [0.09, 0.19], [0.115, 0.15], [0.11, 0.135], [0.06, 0.142], [0.02, 0.145]]; cap.push(put(turned(line, 22, 4).translate(lean, 0, 0)));
    const spot = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, k = Math.sqrt((i + 0.4) / 12.5), h = 0.226 - 0.075 * k ** 2.3; spot.push(new THREE.SphereGeometry(0.0125 * (1.15 - k * 0.45), 7, 5).scale(1, 0.55, 1).translate(Math.cos(a) * k * 0.105 + lean, h, Math.sin(a) * k * 0.105)); } dots.push(put(mergeGeometries(spot)));
  }
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, ...o });
  w.add(mergeGeometries(stem), std({ color: '#e8dcc0', emissive: '#3a2a18', emissiveIntensity: 0.5 }), { to }); w.add(mergeGeometries(cap), std({ color: '#b32318', emissive: '#4a0a06', emissiveIntensity: 0.5, roughness: 0.38 }), { to }); w.add(mergeGeometries(dots), std({ color: '#f6ead2' }), { to, cast: false });
}

/** The plum seat: a tufted round with a curved back, and toadstools growing where nobody sits. */
export function plumSeat(w) {
  const g = new THREE.Group(), paint = velvet('#5b1d3e', { gold: 0.8, seed: 21, rim: 0.7 }), seat = tufted(0.5, 0.24);
  w.add(seat.velvet, paint, { to: g }); w.add(seat.cord, cordPaint(), { to: g, cast: false });
  const at = (u, v, out) => { const a = lerp(-1.35, 1.35, u), rise = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 3.2)), y = 0.1 + v * (0.12 + 0.5 * rise), r = 0.46 + v * 0.13 + out; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
  const tuftAt = (u, v) => { const x = u * 9, y = v * 3.4 + (Math.floor(x) % 2) * 0.5, fx = x - Math.floor(x) - 0.5, fy = y - Math.floor(y) - 0.5; return 0.055 * (1 - Math.exp(-(fx * fx + fy * fy) * 9)) ; };
  w.add(sheet(90, 34, (u, v, q) => { const e = Math.min(1, Math.min(u, 1 - u) * 14, (1 - v) * 7); q.set(...at(u, v, -(0.015 + tuftAt(u, v)) * Math.sqrt(Math.max(e, 0)))); }, (u, v) => [u * 3, v]), paint, { to: g });
  w.add(sheet(60, 10, (u, v, q) => q.set(...at(u, v, 0.03 * Math.sqrt(Math.max(0, Math.min(1, Math.min(u, 1 - u) * 14, (1 - v) * 7))))), (u, v) => [u * 3, v]), paint, { to: g });
  const edge = []; for (let i = 0; i <= 60; i++) edge.push(V(...at(i / 60, 1, 0))); w.add(taperTube(edge, () => 0.013, { seg: 110, round: 7, bump: 0.5 }), cordPaint(), { to: g, cast: false });
  toadstools(w, [[-0.13, 0.2, -0.16, 1.15], [0.04, 0.2, -0.2, 0.8], [0.13, 0.19, -0.05, 0.55]], g);
  return g;
}

/** A guitar, leaning back a little. */
export function guitar(w) {
  const g = new THREE.Group(), line = [[0, 0], [0.105, 0.006], [0.178, 0.05], [0.198, 0.13], [0.168, 0.2], [0.122, 0.255], [0.12, 0.3], [0.142, 0.355], [0.138, 0.42], [0.09, 0.465], [0, 0.475]];
  const right = new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48), shape = new THREE.Shape([...right, ...right.slice(1, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y))]);
  const lac = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.32, ...o }), side = lac(null, { color: '#5a2712' });
  const face = lac(canvasTexture(256, 512, (c, W, H) => { const r = rng(5), f = c.createRadialGradient(W / 2, H * 0.55, 20, W / 2, H * 0.55, 260); f.addColorStop(0, '#d48a3c'); f.addColorStop(0.6, '#a9561f'); f.addColorStop(1, '#4a1c0b'); c.fillStyle = f; c.fillRect(0, 0, W, H); for (let i = 0; i < 120; i++) { c.globalAlpha = r.in(0.05, 0.16); c.strokeStyle = r() < 0.5 ? '#5e2a10' : '#efb366'; c.lineWidth = r.in(0.6, 2); const x = r() * W; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 5, H / 3, x - 5, H / 1.5, x + 2, H); c.stroke(); } c.globalAlpha = 1; }));
  const body = new THREE.ExtrudeGeometry(shape, { depth: 0.085, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -0.085);
  w.add(body, side, { to: g });
  const top = new THREE.ShapeGeometry(shape, 4), p = top.attributes.position, uv = top.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.4 + 0.5, p.getY(i) / 0.48); w.add(top, face, { to: g, at: V(0, 0, 0.0075), cast: false });
  const dark = lac(null, { color: '#1d0f0a', roughness: 0.6 }), brass = w.mats.brass, flat = (geo, m, z, o = {}) => w.add(geo, m, { to: g, at: V(0, 0, z), cast: false, ...o });
  flat(new THREE.CircleGeometry(0.05, 30).translate(0, 0.29, 0), dark, 0.009); flat(new THREE.RingGeometry(0.053, 0.062, 36).translate(0, 0.29, 0), new THREE.MeshStandardMaterial({ color: '#e6c27a' }), 0.0092);
  w.add(new THREE.BoxGeometry(0.05, 0.62, 0.02).translate(0, 0.655, 0.012), dark, { to: g }); w.add(hewn(0.075, 0.15, 0.02, 4, 0.01).translate(0, 1.03, 0.004), side, { to: g }); w.add(new THREE.BoxGeometry(0.13, 0.02, 0.012).translate(0, 0.13, 0.012), dark, { to: g });
  const bits = []; for (let i = 0; i < 13; i++) bits.push(new THREE.BoxGeometry(0.05, 0.0025, 0.003).translate(0, 0.5 + 0.46 * (1 - 0.92 ** i) * 1.45, 0.023)); for (let i = -2.5; i < 3; i++) bits.push(new THREE.BoxGeometry(0.0012, 0.85, 0.0012).translate(i * 0.0072, 0.555, 0.026)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bits.push(new THREE.BoxGeometry(0.028, 0.012, 0.012).translate(s * 0.048, 0.98 + i * 0.045, 0.004));
  w.add(mergeGeometries(bits), brass, { to: g, cast: false });
  return g;
}

/** A sawn stump with a moss-green blanket thrown over it, and a mug left on top. */
export function stump(w) {
  const g = new THREE.Group(), bark = turned([[0.33, 0], [0.27, 0.08], [0.245, 0.24], [0.25, 0.42]], 40, 4), p = bark.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.cos(a * 5 + 1) * (1 - p.getY(i) * 1.4) + 0.035 * Math.sin(a * 17); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } bark.computeVertexNormals();
  w.add(bark, w.mats.bark, { to: g });
  w.add(new THREE.CircleGeometry(0.252, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(256, 256, (c, W) => { const r = rng(4); c.fillStyle = '#b98a55'; c.fillRect(0, 0, W, W); for (let i = 1; i < 22; i++) { c.globalAlpha = r.in(0.25, 0.6); c.strokeStyle = r.pick(['#7a4e28', '#94663a', '#6a4322']); c.lineWidth = r.in(1, 3); c.beginPath(); for (let a = 0; a <= TAU + 0.1; a += 0.15) { const d = i * 5.9 + Math.sin(a * 3 + i * 0.2) * 3; c.lineTo(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d); } c.stroke(); } c.globalAlpha = 1; }) }), { to: g, at: V(0, 0.421, 0), cast: false });
  // the blanket: over the back half, down the side in folds and out along the ground
  const knit = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, map: canvasTexture(256, 256, (c, W, H) => { c.fillStyle = '#303d1b'; c.fillRect(0, 0, W, H); for (let y = -8; y < H + 8; y += 16) for (let x = 0; x < W; x += 16) for (const s of [0, 1]) { c.save(); c.translate(x + 4 + s * 8, y + 8); c.rotate(s ? 0.5 : -0.5); const f = c.createLinearGradient(-4, 0, 4, 0); f.addColorStop(0, '#4d5f26'); f.addColorStop(0.5, '#6f8040'); f.addColorStop(1, '#3f4e1e'); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, 4, 9.5, 0, 0, TAU); c.fill(); c.restore(); } }, { repeat: [1, 1] }) });
  if (!w.phone) { knit.bumpMap = knit.map; knit.bumpScale = 3; }
  const cloth = sheet(120, 40, (u, v, q) => { // (laid over the back and one side: long there, only just over the edge in front)
    const a = u * TAU, side = 0.5 - 0.5 * Math.cos(a - 2.5), long = 0.1 + 0.62 * ease(side * 1.15), d = v * long, over = Math.max(0, d - 0.235), hang = ease(over * 7), fold = Math.sin(a * 11 + Math.sin(a * 3) * 1.4) * 0.62 + Math.sin(a * 23 + 1) * 0.24;
    const down = Math.min(0.405, over * 1.25), along = over - down / 1.25, r = Math.min(d, 0.262) + down * 0.16 + along + fold * 0.034 * hang; q.set(Math.sin(a) * r, 0.44 - down + (along > 0 ? 0.013 * (fold + 0.8) : 0) + 0.006 * Math.sin(a * 5) * v - 0.02 * ease(over * 30) * (1 - hang), Math.cos(a) * r);
  }, (u, v) => { const a = u * TAU, r = v * 0.9; return [Math.sin(a) * r * 5, Math.cos(a) * r * 5]; });
  w.add(cloth, knit, { to: g });
  const mug = turned([[0, 0], [0.036, 0], [0.042, 0.02], [0.041, 0.08], [0.036, 0.081], [0.035, 0.02], [0, 0.015]], 26, 2); w.add(mergeGeometries([mug, new THREE.TorusGeometry(0.024, 0.006, 8, 18).translate(0.056, 0.042, 0)].map((k) => k.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#2f5f63', roughness: 0.35 }), { to: g, at: V(-0.02, 0.452, 0.05), turn: [0, 0.9, 0] });
  return g;
}

/** Spruces: painted once, stood upright and turned to the eye. list: [x, y, z, height]. */
export function spruces(list, { near = '#0c1f22', far = '#16264f', fade = [10, 40] } = {}) {
  const map = canvasTexture(256, 512, (g, W, H) => {
    const r = rng(12); g.clearRect(0, 0, W, H); g.fillStyle = '#6a6a6a'; g.fillRect(W / 2 - 4, H * 0.1, 8, H * 0.9);
    for (let y = 12; y < H - 14;) { const k = y / H, half = 5 + k ** 0.85 * W * 0.44; for (const s of [-1, 1]) { const l = half * r.in(0.72, 1.06), droop = 10 + 34 * k;
      for (let i = 0; i < 26 + k * 40; i++) { const t = r() ** 0.8, x = W / 2 + s * l * t, yy = y + droop * t ** 1.5 + r.in(-3, 3), v = Math.round(lerp(120, 235, r()) * (0.62 + 0.38 * t)); g.globalAlpha = 0.9; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = r.in(1.4, 3); g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * r.in(3, 12), yy + r.in(5, 16)); g.stroke(); } } y += r.in(8, 13) + k * 8; }
    g.globalAlpha = 1;
  });
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), r = rng(31), at = [], own = [];
  for (const [x, y, z, h] of list) { at.push(x, y, z, h); own.push(r() < 0.5 ? -1 : 1, r.in(0.8, 1.15)); }
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 2)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map }, uNear: { value: hex(near) }, uFar: { value: hex(far) }, uFade: { value: new THREE.Vector2(...fade) }, uTime: time },
    vertexShader: /* glsl */ `attribute vec4 at; attribute vec2 own; varying vec2 vUv; varying float vD, vG; uniform float uTime; void main() { vUv = vec2(own.x < 0.0 ? 1.0 - uv.x : uv.x, uv.y); vec3 to = cameraPosition - at.xyz; vec3 side = normalize(vec3(to.z, 0.0, -to.x));
      vec3 p = at.xyz + side * position.x * at.w * 0.5 * own.y; p.y += position.y * at.w; p.x += sin(uTime * 0.6 + at.x) * 0.012 * at.w * position.y * position.y; vD = length(at.xz); vG = 1.0 / (1.0 + vD * vD * 0.045) * (1.0 - position.y * 0.6); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `uniform sampler2D map; uniform vec3 uNear, uFar; uniform vec2 uFade; varying vec2 vUv; varying float vD, vG; void main() { vec4 t = texture2D(map, vUv); if (t.a < 0.45) discard; vec3 c = mix(uNear, uFar, smoothstep(uFade.x, uFade.y, vD)) * (0.45 + t.r * 1.5); c += vec3(0.85, 0.36, 0.1) * vG * t.r * 0.8; c += vec3(0.10, 0.09, 0.26) * smoothstep(0.55, 1.0, t.r) * 0.5; gl_FragColor = vec4(c, 1.0); }` }));
  m.frustumCulled = false; m.renderOrder = -3;
  return m;
}
