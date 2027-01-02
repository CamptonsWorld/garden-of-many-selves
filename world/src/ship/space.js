// What is outside the ship's windows, and the light that comes in from it. It gives den.js the same things a den's land
// does (den/land.js): { root, ground, light, sun, falling, plot, fog, lit(), dispose() }, so the two can stand in for
// each other. The sky is Lull's own (world/places/ship/sky.webp is its still sky, six sides of a cube one under another),
// turned and tinted for each view, in large dots on purpose.
import { Build, clamp, ease, fbm, mix, paint, rng, TAU, THREE, time, V, waterLight } from '../den/build.js';
import { Cards, growTree, leafMaterial, leafTexture } from '../places/kit.js';

/** Where a ship can be: [id, name, coins]. New ones go at the end: a ship's link stores a place in the list. */
export const VIEWS = [['lull', 'Resting on Lull', 0], ['stars', 'Among the stars', 0], ['ringed', 'Beside a ringed world', 60], ['nebula', 'In the flower nebula', 80], ['hush', 'Over a quiet moon', 70], ['comet', 'Riding with a comet', 90], ['lamps', 'The sea of lanterns', 100], ['above', 'Above the Garden’s clouds', 0]];
export const LIGHTS = [['now', 'As it is where you are', 0], ['lamplit', 'Lamplight', 0], ['bright', 'Bright as day', 0], ['dawn', 'First light', 0], ['dusk', 'Violet dusk', 0], ['deep', 'Deep night', 0], ['ember', 'Firelight', 20], ['rose', 'Rose light', 20], ['tide', 'Sea light', 30]];
export const DRIFTS = [['clear', 'Nothing', 0], ['dust', 'Stardust', 0], ['petals', 'Petals', 0], ['seeds', 'Dandelion seeds', 10], ['stars', 'Shooting stars', 30], ['bubbles', 'Bubbles', 20], ['lanterns', 'Lanterns', 40], ['moths', 'Moon moths', 30]];

const LIGHT = {
  lamplit: { c: '#d8ccff', k: 1.7, sky: '#b9b0ea', earth: '#7c6474', amb: 1.25, lamps: 1.05 },
  bright: { c: '#fff2dc', k: 2.7, sky: '#e6e0f6', earth: '#9a8a90', amb: 1.75, lamps: 0.45 },
  dawn: { c: '#ffca9a', k: 2.7, sky: '#ecd4e6', earth: '#8f7468', amb: 1.4, lamps: 0.7 },
  dusk: { c: '#dca0ff', k: 1.8, sky: '#b692e6', earth: '#63436e', amb: 1.15, lamps: 1.05 },
  deep: { c: '#93a8ff', k: 1.1, sky: '#6672c4', earth: '#3c3558', amb: 0.85, lamps: 1.35 },
  ember: { c: '#ffb070', k: 1.1, sky: '#c89a90', earth: '#6a3f34', amb: 0.95, lamps: 1.5 },
  rose: { c: '#ffb9c8', k: 2.2, sky: '#f2cfe2', earth: '#8a6476', amb: 1.3, lamps: 0.8 },
  tide: { c: '#a8f0e4', k: 1.7, sky: '#8fd8dc', earth: '#3f6c78', amb: 1.15, lamps: 0.95 },
};
const clockLight = (h = new Date().getHours()) => (h < 5 || h >= 22 ? 'deep' : h < 9 ? 'dawn' : h < 17 ? 'bright' : h < 20 ? 'dusk' : 'lamplit');
export const lightFor = (id) => LIGHT[id === 'now' ? clockLight() : id] ?? LIGHT.lamplit;
/** Each view: how the sky is turned (round, then tipped), how it is tinted, and where its light comes from. */
const VIEW = {
  lull: { turn: 1.15, tip: 0, tint: '#ffffff', glow: 1.25, sun: [0.5, 0.62, 0.6], low: ['#123f4a', '#c98a5a'] },
  stars: { turn: -0.75, tip: 0.1, tint: '#ffffff', glow: 1.3, sun: [-0.35, 0.72, 0.6] },
  ringed: { turn: 2.3, tip: -0.25, tint: '#f4e6ff', glow: 1.15, sun: [0.3, 0.7, 0.65] },
  nebula: { turn: 0.1, tip: 0.35, tint: '#ffc8e6', glow: 1.7, sun: [0.4, 0.75, 0.5], wash: '#3a1040' },
  hush: { turn: 1.9, tip: -0.1, tint: '#c8d4ff', glow: 0.95, sun: [-0.5, 0.6, 0.62] },
  comet: { turn: 3.6, tip: 0.2, tint: '#c4f0ff', glow: 1.2, sun: [0.7, 0.5, 0.5], wash: '#04203a' },
  lamps: { turn: 4.4, tip: -0.15, tint: '#ffd8b4', glow: 1.05, sun: [0.1, 0.8, 0.6], wash: '#2a1030' },
  above: { turn: 2.6, tip: 0.05, tint: '#ffe2f2', glow: 1.1, sun: [0.75, 0.42, 0.5], low: ['#eeb0a4', '#f9cdb0'], haze: 1 },
};

let atlas = null;
const sky = () => (atlas ??= new THREE.TextureLoader().load(new URL('../../places/ship/sky.webp', import.meta.url).href, () => dispatchEvent(new CustomEvent('den-draw'))));
function makeSky(v, tint) {
  const t = sky(); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
  const turn = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(v.turn).premultiply(new THREE.Matrix4().makeRotationZ(v.tip)));
  const u = { uSky: { value: t }, uTurn: { value: turn }, uTint: { value: new THREE.Color(tint || v.tint) }, uGlow: { value: v.glow }, uTime: time, uWash: { value: new THREE.Color(v.wash ?? '#000000') }, uLow: { value: new THREE.Color(v.low?.[0] ?? '#000') }, uWarm: { value: new THREE.Color(v.low?.[1] ?? '#000') }, uHaze: { value: v.low ? (v.haze ? 1.6 : 1) : 0 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform sampler2D uSky; uniform mat3 uTurn; uniform vec3 uTint, uWash, uLow, uWarm; uniform float uGlow, uTime, uHaze;
      void main() { vec3 w = normalize(vD), d = uTurn * w, q = vec3(-d.z, d.x, d.y), a = abs(q); float f, u, v;
        if (a.x >= a.y && a.x >= a.z) { f = q.x > 0.0 ? 0.0 : 2.0; u = q.y / q.x; v = -q.z / a.x; } else if (a.y >= a.z) { f = q.y > 0.0 ? 1.0 : 3.0; u = -q.x / q.y; v = -q.z / a.y; } else { f = q.z > 0.0 ? 4.0 : 5.0; u = q.y / a.z; v = (q.z > 0.0 ? q.x : -q.x) / a.z; }
        ivec2 p = ivec2(clamp(floor((u + 1.0) * 240.0), 0.0, 479.0), clamp(floor((v + 1.0) * 240.0), 0.0, 479.0)); vec3 c = texelFetch(uSky, ivec2(p.x, p.y + 480 * int(f)), 0).rgb;
        float l = max(c.r, max(c.g, c.b)), k = fract(sin(float(p.x * 7 + p.y * 131) + f * 17.0) * 43758.5);
        if (l > 0.75 && k > 0.5) c *= 0.72 + 0.4 * sin(uTime * (0.5 + 2.0 * k) + k * 60.0);
        c = pow(c, vec3(1.9)) * uTint * uGlow + uWash * uWash * 0.9;
        if (uHaze > 0.0) { // (the light lying low round a world, in bands of large dots)
          vec2 g = floor(vec2(atan(w.x, w.z), w.y) * 150.0); float h = g.y / 150.0 + 0.022 * mod(g.x + g.y, 2.0), b = floor(h * 20.0 / uHaze) / 20.0 * uHaze;
          float warm = smoothstep(0.2, -0.9, dot(normalize(w.xz), vec2(0.8, 0.6))); vec3 e = mix(uLow * uLow, uWarm * uWarm, uHaze > 1.0 ? smoothstep(0.35, 0.0, b) : warm); c = mix(c, e * 1.1, smoothstep(0.27 * uHaze, -0.02, b) * 0.94); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; o.raycast = () => {}; return o;
}

// ---- what goes by outside ------------------------------------------------------------------------------------------------------------
const PASS = {
  dust: { n: 420, size: 0.13, speed: 1.1, colors: ['#fff2d0', '#d8ccff', '#bfe6ff'], add: 1, a: 'a = pow(max(0.0, 1.0 - length(q) * 2.0), 2.2) * 1.3;' },
  petals: { n: 240, size: 0.3, speed: 1.3, colors: ['#f9c6d4', '#fbe3e8', '#f3a9c0', '#d9b8f4'], a: 'float s = sin(vA), k = cos(vA); q = mat2(k, -s, s, k) * q; q.x *= 1.0 + 1.3 * abs(sin(vA * 1.7)); a = smoothstep(0.02, -0.03, length(vec2(q.x * 1.7, q.y)) - 0.42 * (1.0 - 0.3 * q.y));' },
  seeds: { n: 130, size: 0.6, speed: 0.7, colors: ['#ffffff', '#fbf6e4'], a: 'float l = length(q - vec2(0.0, -0.12)), t = atan(q.y + 0.12, q.x); a = smoothstep(0.34, 0.1, l) * (0.35 + 0.65 * step(0.45, fract(t * 2.55))) * 0.8 + smoothstep(0.03, 0.0, abs(q.x)) * step(0.0, q.y + 0.12) * step(q.y, 0.34) * 0.8;' },
  stars: { n: 26, size: 3.4, speed: 26, far: 50, colors: ['#fff2c0', '#cfe0ff', '#f4ccfe'], add: 1, a: 'a = smoothstep(0.03, 0.0, abs(q.y)) * smoothstep(0.5, -0.45, q.x) * smoothstep(0.5, 0.44, abs(q.x));' },
  bubbles: { n: 130, size: 0.7, speed: 0.6, colors: ['#d8f0ff', '#ffdcf0', '#e6ffdc'], add: 1, a: 'float l = length(q) * 2.0; a = smoothstep(0.7, 0.96, l) * smoothstep(1.0, 0.96, l) * 0.5 + smoothstep(0.2, 0.0, length(q - vec2(-0.16, -0.18))) * 0.6;' },
  lanterns: { n: 60, size: 1.1, speed: 0.5, colors: ['#ffb45c', '#ffc97a', '#ff9f6a'], add: 1, a: 'vec2 k = vec2(q.x / (0.17 + 0.05 * (0.5 - q.y)), q.y / 0.26); float s = smoothstep(1.05, 0.8, max(abs(k.x), abs(k.y))); a = s * (0.55 + 0.6 * smoothstep(-0.6, 1.0, k.y)) + 0.35 * pow(max(0.0, 1.0 - length(q) * 2.0), 2.0);' },
  moths: { n: 46, size: 0.75, speed: 0.9, colors: ['#f4efff', '#d8ccff', '#fff2d0'], a: 'float w = 0.35 + 0.65 * abs(sin(vA * 4.0)); q.x /= w; vec2 k = vec2(abs(q.x), q.y); a = smoothstep(0.02, -0.02, length((k - vec2(0.2, -0.08)) * vec2(1.0, 1.3)) - 0.19) + smoothstep(0.02, -0.02, length((k - vec2(0.14, 0.15)) * vec2(1.2, 1.0)) - 0.13);' },
};
function makePass(kind, few, W) {
  const f = PASS[kind]; if (!f) return null;
  const n = Math.round(f.n * (few ? 0.5 : 1)), r = rng(5), p = [], q = [], c = [], t = new THREE.Color(), far = f.far ?? 30;
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = 1.25 + (far / 9 - 1.25) * r(); p.push((r() - 0.5) * 90, 1.5 + Math.sin(a) * d * 6, Math.cos(a) * d * 9.5 * W); q.push(r(), r(), r()); t.set(r.pick(f.colors)); c.push(t.r, t.g, t.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const uView = { value: 800 }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, blending: f.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime: time, uView, uLit: { value: 1 } },
    vertexShader: `attribute vec3 rnd; uniform float uTime, uView; varying vec3 vC; varying float vK, vA; void main() { vC = color; vec3 p = position; float t = uTime; p.x = mod(p.x - t * ${f.speed.toFixed(2)} * (0.7 + 0.6 * rnd.x) + 45.0, 90.0) - 45.0; p.y += sin(t * (0.3 + rnd.y * 0.4) + rnd.z * 20.0) * 0.5; p.z += cos(t * (0.3 + rnd.z * 0.3) + rnd.y * 20.0) * 0.4;
      vK = smoothstep(45.0, 36.0, abs(p.x)); vA = rnd.z * 6.3 + t * (rnd.x + 0.4) * 1.5; vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(${f.size.toFixed(3)} * (0.6 + 0.8 * rnd.x) * uView / -v.z, 1.0, 130.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec3 vC; varying float vK, vA; void main() { vec2 q = gl_PointCoord - 0.5; float a; ${f.a} gl_FragColor = vec4(vC * ${f.add ? '1.6' : '0.95'}, clamp(a, 0.0, 1.0) * vK); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.raycast = () => {}; o.userData.view = uView; o.userData.lit = m.uniforms.uLit; return o;
}

// ---- worlds, near and far -------------------------------------------------------------------------------------------------------------
const box = new THREE.BoxGeometry(1, 1, 1);
/** A world put together from blocks, with a wide ring: like the one over Lull. */
function ringed(R, block, { spot = 0.5, colours = [['#3f5fb0', '#2f4690', '#4f74c4'], ['#c8743a', '#a85c30'], ['#b8a06a']], ring = '#a8a0c8' } = {}) {
  const at = [], q = new THREE.Object3D(), c = new THREE.Color(), r = rng(41), root = new THREE.Group();
  const n = Math.round(R / block); for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) { const d = Math.hypot(x, y, z); if (d > n || d < n - 1.25) continue; const f = fbm(x * 3.2 / n + 4, y * 3.2 / n + 2, z * 3.2 / n), set = colours[f > spot + 0.07 ? 1 : f > spot + 0.02 ? 2 % colours.length : 0]; at.push([x * block, y * block, z * block, block, r.pick(set), 0]); }
  for (const [a, b, k] of [[1.45, 1.72, 1], [1.8, 2.15, 0.86], [2.22, 2.36, 1.1]]) for (let d = a * R; d < b * R; d += block * 0.95) { const m = Math.round((TAU * d) / (block * 1.25)); for (let i = 0; i < m; i++) { const h = (i / m) * TAU + d; at.push([Math.cos(h) * d, (r() - 0.5) * block * 0.3, Math.sin(h) * d, block * (0.95 + r() * 0.2), mix(ring, r() < 0.5 ? '#6f689a' : '#d8d2ee', r() * 0.45).multiplyScalar(k), -h]); } }
  const mesh = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 1, fog: false, emissive: '#ffffff', emissiveIntensity: 0 }), at.length);
  at.forEach(([x, y, z, s, k, turn], i) => { q.position.set(x, y, z); q.rotation.set(0, turn, 0); q.scale.set(s, turn ? s * 0.35 : s, s); q.updateMatrix(); mesh.setMatrixAt(i, q.matrix); mesh.setColorAt(i, c.set(k)); }); mesh.frustumCulled = false; mesh.raycast = () => {}; root.add(mesh); return root;
}
/** A small world with a wood on it. */
function islet(b, [x, y, z], s, r, leaf) { b.lathe('stone', [[0, -2.4], [0.9, -1.4], [1.9, -0.45], [2.15, 0]], '#8a7f9c', [x, y, z], null, s, 14, 2); b.lathe('plain', [[2.2, -0.14], [2, 0.14], [1, 0.32], [0, 0.38]], '#7f9f4a', [x, y, z], null, s, 20, 2); for (let i = 0; i < 3; i++) { const a = r() * TAU, d = (0.3 + r()) * s, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, h = (0.8 + r() * 0.7) * s; b.rod('wood', 0.09 * s, h, '#6a4a3a', [X, y + 0.2 * s, Z]); b.puff([X, y + h + 0.5 * s, Z], 0.75 * s, 46, leaf[i % leaf.length], { size: 0.6 * s, squash: 0.8 }); } b.lathe('plain', [[0, 0.5], [0.5, 0.42], [0.62, 0.3], [0.1, 0.3]], '#f4ecf4', [x + 1.1 * s, y + 0.25 * s, z + 0.5 * s], null, s, 14, 1); }
const gourd = (b, [x, y, z], s, c = '#ffb45c') => { b.ball('glow', s, c, [x, y, z], [1, 1.15, 1], 8); b.lathe('wood', [[0, 1.45], [0.3, 1.3], [0.62, 0.98], [0.5, 0.95]], '#6a4329', [x, y - 0.0, z], null, s, 9, 0); };

/** Builds the view. base: how high the ground is under a resting ship (hulls.js's `stands`); W, H: how much bigger it is than it was drawn. */
export function makeSpace({ land = 'stars', hour = 'lamplit', weather = 'dust', grass = '' }, few = false, { base = -3, reach = 14, W = 1 } = {}) {
  const v = VIEW[land] ?? VIEW.stars, L = { ...lightFor(hour), sun: v.sun, fog: '#1a1740', low: '#4a4590', mid: '#6a62b0', stars: 1, cloud: 0, moon: 0 }, root = new THREE.Group(), own = [], r = rng(77), turning = [];
  root.add(makeSky(v, grass ? mix(grass, '#ffffff', 0.45) : ''));
  const keep = (g) => { own.push(g); return g; }, b = new Build('#fff', '#fff', 31);
  let ground = () => -60;
  const still = (o, x, y, z) => { o.position.set(x, y, z); root.add(o); o.traverse((m) => { if (m.isInstancedMesh) own.push(m); if (m.isMesh && m.geometry !== box) own.push(m.geometry); }); return o; };

  if (land === 'lull') {
    const R = 160; ground = (x, z) => { const d = Math.hypot(x, z); return base - R + Math.sqrt(Math.max(1, R * R - d * d)) + 0.5 * ease(clamp((d - 20) / 20)) * (fbm(x * 0.06, z * 0.06) - 0.4); };
    const n = 80, rings = []; for (let d = 0; d < 96; d += d < 24 ? 1.5 : 4) rings.push(d); const pos = [], col = [], uv = [], idx = [], c = new THREE.Color(), a = new THREE.Color('#5d8a2c'), d2 = new THREE.Color('#3b6b28'), t = new THREE.Color('#9dbb3c');
    rings.forEach((d, j) => { for (let i = 0; i <= n; i++) { const h = (i / n) * TAU, x = Math.sin(h) * d, z = Math.cos(h) * d; pos.push(x, ground(x, z), z); uv.push(x * 0.3, z * 0.3); c.copy(a).lerp(d2, ease((fbm(x * 0.2 + 2, z * 0.2) - 0.4) * 2.6) * 0.8).lerp(t, ease((fbm(x * 0.9, z * 0.9 + 8) - 0.52) * 3) * 0.5); col.push(c.r, c.g, c.b); if (j && i < n) { const k = j * (n + 1) + i, q = k - n - 1; idx.push(q, k, k + 1, q, k + 1, q + 1); } } });
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, paint('plain')); m.receiveShadow = true; m.raycast = () => {}; root.add(m);
    const cards = new Cards(), k = new THREE.Color(); for (let i = 0; i < (few ? 2600 : 6500); i++) { const h = r() * TAU, d = 3 + 47 * r() ** 0.8, x = Math.sin(h) * d, z = Math.cos(h) * d, s = r.in(0.22, 0.5), q = r() * Math.PI; cards.add(V(x, ground(x, z) - 0.03, z), V(r.in(-0.06, 0.06), s, r.in(-0.06, 0.06)), V(Math.cos(q) * s * 1.5, 0, Math.sin(q) * s * 1.5), V(0, 1, 0.2).normalize(), k.set('#6f9a30').lerp(t, r()).multiplyScalar(r.in(0.75, 1.1))); }
    const grassy = new THREE.Mesh(keep(cards.geometry()), (grassPaint ??= leafMaterial(leafTexture('grass', 8), { sway: 0.035, glow: 1.2 }))); grassy.receiveShadow = true; grassy.raycast = () => {}; root.add(grassy);
    const away = (near, far) => { const h = r() * TAU, d = r.in(near, far) + reach; return [Math.sin(h) * d, Math.cos(h) * d]; };
    for (let i = 0; i < (few ? 26 : 46); i++) { const [x, z] = away(1, 26), y = ground(x, z), s = r.in(0.3, 0.75); for (let q = 0; q < 8; q++) { const A = (q / 8) * TAU; b.ball('glaze', s * 0.5, i % 4 ? '#e07a2c' : '#f0e8dc', [x + Math.cos(A) * s * 0.42, y + s * 0.5, z + Math.sin(A) * s * 0.42], [0.8, 0.9, 0.8], 5); } b.rod('wood', 0.07 * s, 0.35 * s, '#5f7a35', [x, y + s * 0.86, z]); }
    for (let i = 0; i < (few ? 16 : 30); i++) { const [x, z] = away(2, 30), y = ground(x, z), h = r.in(0.7, 1.5); b.rod('plain', 0.03, h, '#5f8a3a', [x, y, z]); b.bloom('daisy', [x, y + h, z], 0.62, i % 2 ? '#e8823a' : '#cbb8ea', [r.in(-0.5, 0.5), 0.5, r.in(-0.5, 0.8)]); }
    for (let i = 0; i < (few ? 9 : 16); i++) { const [x, z] = away(4, 40), y = ground(x, z), s = r.in(0.7, 1.7); b.lathe('plain', [[0.16, 0], [0.13, 0.5], [0.16, 0.8]], '#efe6d8', [x, y, z], null, s, 10, 1); b.lathe('glaze', [[0, 1.3], [0.45, 1.18], [0.78, 0.86], [0.7, 0.76], [0, 0.78]], i % 3 ? '#f2ecf4' : '#b8422c', [x, y, z], null, s, 16, 2); }
    const places = Array.from({ length: few ? 9 : 16 }, () => away(8, 46)), wood = ['#6a4f44', '#584038'];
    for (const [i, o] of [{ seed: 83, height: 5.6, crown: 2.6 }, { seed: 31, height: 9, crown: 4, girth: 0.34 }].entries()) { const T = growTree(o.seed, { girth: 0.24, limbs: 8, cards: few ? 260 : 430, size: 1.15, ...o }), mine = places.filter((_, j) => j % 2 === i), q = new THREE.Object3D(), K = new THREE.Color(); for (const [geo, mat, tone] of [[T.wood, paint('wood'), () => wood[i]], [T.leaves, paint('spray'), (j) => (i ? ['#4f8a30', '#5f9a38', '#3f7a34'] : ['#d8ccf0', '#c4b4e8', '#eee6fa'])[j % 3]]]) { if (!geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); const I = new THREE.InstancedMesh(keep(geo), mat, mine.length); mine.forEach(([x, z], j) => { q.position.set(x, ground(x, z) - 0.1, z); q.rotation.set(0, j * 2, 0); q.scale.setScalar(0.85 + (j % 3) * 0.22); q.updateMatrix(); I.setMatrixAt(j, q.matrix); I.setColorAt(j, K.set(tone(j))); }); I.frustumCulled = false; I.raycast = () => {}; I.castShadow = true; root.add(I); } }
    const big = still(ringed(17, few ? 2 : 1.45), 46, 58, -72); big.rotation.set(0.42, 0, -0.28);
  }
  if (land === 'stars' || land === 'comet' || land === 'nebula') for (const [x, y, z, s] of [[34, -5, -30, 2.2], [-30, 6, -42, 2.8], [-12, -9, 38, 1.9], [52, 9, 16, 2.4], [-46, -3, 20, 2]].slice(0, land === 'stars' ? 5 : 2)) islet(b, [x, y, z], s, r, land === 'nebula' ? ['#f3a9c0', '#fbe3ea'] : ['#cbb8ea', '#8fae4a', '#f2c8dc']);
  if (land === 'ringed') { const big = still(ringed(15, few ? 1.8 : 1.3), 92, 5, -13); big.rotation.set(0.3, 0, 0.34); const wee = still(ringed(5, 1.1, { colours: [['#d8b8ea', '#b898d8'], ['#f2d8ee'], ['#8f78b8']], ring: '#f0dcc0' }), -30, 12, 52); wee.rotation.set(-0.4, 0, 0.5); for (const p of [[-22, -7, -34, 2], [22, -8, 32, 1.6]]) islet(b, p.slice(0, 3), p[3], r, ['#8fae4a', '#cbb8ea']); }
  if (land === 'nebula') {
    // flowers as big as houses, open to the light
    for (let i = 0; i < (few ? 13 : 22); i++) {
      const ahead = i < 5, h = ahead ? (i - 2) * 0.27 : (i / 22) * TAU * 2.4 + 0.3, d = ahead ? 40 + (i % 2) * 14 : r.in(24, 64), y = ahead ? 1 + ((i * 7) % 5) * 1.3 : r.in(-12, 16), s = ahead ? 5.5 : r.in(2.6, 6.5), at = V(Math.cos(h) * d, y, Math.sin(h) * d), look = at.clone().negate().add(V(r.in(-14, 14), r.in(0, 26), r.in(-14, 14))).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), look), C = r.pick([['#f3a9c0', '#fbe3e8'], ['#cbb8ea', '#f4ecff'], ['#f7c98a', '#fff2d0'], ['#9fd8e8', '#e8fbff'], ['#e88ac0', '#ffd6ec']]), e = new THREE.Euler().setFromQuaternion(turn).toArray().slice(0, 3);
      for (const [n, k, up] of [[9, 1, 0.25], [7, 0.66, 0.62]]) for (let j = 0; j < n; j++) { const A = (j / n) * TAU + k, g = new THREE.PlaneGeometry(1, 1, 5, 7), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getX(q) + 0.5, w = p.getY(q) + 0.5, x = (u - 0.5) * 0.66 * k * Math.sin(Math.PI * (0.1 + 0.82 * w)), l = w * k; p.setXYZ(q, Math.cos(A) * l * Math.cos(up) - Math.sin(A) * x, l * Math.sin(up) + 0.34 * x * x * 4 + 0.12 * w * w, Math.sin(A) * l * Math.cos(up) + Math.cos(A) * x); } g.computeVertexNormals(); b.add('cloth', g, k === 1 ? C[0] : C[1], at.toArray(), e, s, { foot: false, vary: 0.2 }); }
      b.ball('glow', s * 0.17, '#ffe6a0', at.clone().addScaledVector(look, s * 0.12).toArray(), 1, 8);
    }
  }
  if (land === 'hush') {
    const R = 120, top = -7, g = keep(new THREE.PlaneGeometry(168, 168, few ? 110 : 170, few ? 110 : 170).rotateX(-Math.PI / 2)), p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color(), holes = Array.from({ length: 46 }, () => [r.in(-70, 70), r.in(-70, 70), r.in(3, 11)]);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = 2.2 * (fbm(x * 0.05 + 3, z * 0.05) - 0.45); for (const [a, e, k] of holes) { const d = Math.hypot(x - a, z - e) / k; if (d < 1.5) y += k * 0.24 * (d < 1 ? d * d * 1.35 - 1 : 0.35 * (1 - (d - 1) / 0.5) ** 2); } p.setY(i, Math.sqrt(Math.max(1, R * R - x * x - z * z)) - R + top + y); t.set('#b4aecb').lerp(new THREE.Color('#7f78a0'), clamp(0.5 - y * 0.16)).lerp(new THREE.Color('#e6dff4'), 0.5 * ease((fbm(x * 0.3, z * 0.3) - 0.5) * 3)); t.toArray(c, i * 3); }
    b.ball('glow', 9, '#c9c2ea', [86, 2, 10], 1, 30); b.lathe('plain', [[0.14, 0], [0.1, 0.6], [0.13, 0.95]], '#e8e2f4', [34, -12, -13], null, 13, 14, 2); b.lathe('glow', [[0, 1.3], [0.34, 1.2], [0.6, 0.95], [0.5, 0.9], [0, 0.92]], '#a8d8ff', [34, -12, -13], null, 13, 24, 2); b.lathe('plain', [[0.14, 0], [0.1, 0.6], [0.13, 0.95]], '#e8e2f4', [44, -14, 20], null, 15, 14, 2); b.lathe('glow', [[0, 1.3], [0.34, 1.2], [0.6, 0.95], [0.5, 0.9], [0, 0.92]], '#e6c8ff', [44, -14, 20], null, 15, 24, 2);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, paint('stone')); m.receiveShadow = true; m.raycast = () => {}; root.add(m); ground = () => top;
    for (let i = 0; i < 26; i++) { const x = r.in(-34, 34), z = r.in(-34, 34), y = Math.sqrt(R * R - x * x - z * z) - R + top + 0.6; b.lathe('glow', [[0, 1.2], [0.42, 1.02], [0.6, 0.72], [0.1, 0.7]], r.pick(['#a8d8ff', '#cbb8ff', '#fff0c0']), [x, y - 0.6, z], null, r.in(0.7, 1.7), 12, 1); b.rod('plain', 0.08, 1, '#e8e2f4', [x, y - 0.9, z]); }
  }
  if (land === 'comet') {
    const C = V(84, 5, -20); b.ball('glow', 4.4, '#e6fbff', C.toArray(), 1, 20); for (const [k, c, l, w] of [[0.34, '#8fe4ff', 96, 5.6], [0.2, '#cfc0ff', 74, 8.5], [0.42, '#ffffff', 58, 2.4]]) { const g = keep(new THREE.ConeGeometry(w, l, 26, 12, true).translate(0, -l / 2, 0).rotateZ(-Math.PI / 2)), p = g.attributes.position, a = new Float32Array(p.count * 3), t = new THREE.Color(c); for (let i = 0; i < p.count; i++) { const f = 1 + p.getX(i) / l, q = clamp(f) ** 1.6 * k * (0.7 + 0.5 * fbm(p.getX(i) * 0.2, p.getY(i))); a[i * 3] = t.r * q; a[i * 3 + 1] = t.g * q; a[i * 3 + 2] = t.b * q; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.scale(1, 1, 1); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.copy(C); m.rotation.set(0, 0.12, 0.1); m.raycast = () => {}; root.add(m); turning.push((s) => { m.scale.y = m.scale.z = 1 + 0.06 * Math.sin(s * 1.7 + w); }); }
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r.in(20, 54), s = r.in(0.3, 1.7); b.rock(i % 7, s, '#9ab4d0', [Math.cos(a) * d, r.in(-13, 15), Math.sin(a) * d], 0, 0.8); }
  }
  if (land === 'lamps') for (let i = 0; i < (few ? 90 : 170); i++) { const a = r() * TAU, d = 16 + 58 * r() ** 0.7, y = i % 2 ? -4 - 9 * r() : r.in(-3, 15); gourd(b, i % 5 === 1 ? [r.in(26, 70), r.in(-2, 7), r.in(-20, 20)] : [Math.cos(a) * d * 1.2, y, Math.sin(a) * d], r.in(0.45, 1.25), r.pick(['#ffb45c', '#ffcf8a', '#ff9f6a', '#f7a8c0'])); }
  if (land === 'above') {
    const k = new Build('#fff', '#fff', 13), g = new THREE.IcosahedronGeometry(1, 3); for (let i = 0; i < (few ? 150 : 280); i++) { const h = r() * TAU, d = 8 + 90 * r() ** 0.75, s = r.in(2.6, 7) * (0.6 + d / 70); k.add('cloud', g, mix('#fff4f4', '#f2b8b0', r() * 0.45), [Math.sin(h) * d, -12 - r() * 3, Math.cos(h) * d], [0, r() * 3, 0], [s * 1.4, s * 0.55, s], { foot: false, vary: 0.05 }); }
    for (let i = 0; i < 16; i++) { const h = (i / 16) * TAU + 0.15, d = 66 + (i % 3) * 12, x = Math.sin(h) * d, z = Math.cos(h) * d; for (let j = 0; j < 6; j++) { const s = 9 - j * 1.1 + r.in(-1, 1); k.add('cloud', g, mix('#fff4f4', '#f2b8b0', r() * 0.4), [x + r.in(-7, 7), -9 + j * (2.4 + (i % 4) * 0.7), z + r.in(-7, 7)], [0, r() * 3, 0], [s * 1.25, s * 0.72, s], { foot: false, vary: 0.05 }); } }   // (and towers of it, as high as the windows)
    const fluff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#f2b0a0', emissiveIntensity: 0.3, fog: false }); own.push(fluff); for (const { geo } of k.done().parts) { const m = new THREE.Mesh(keep(geo), fluff); m.raycast = () => {}; root.add(m); }
    for (const [x, y, z, s] of [[-30, -3, -30, 3], [34, -2, -38, 3.8], [46, -1, 9, 3], [-38, -2, 26, 2.6], [6, -1, -54, 4.4], [64, 3, -14, 4]]) islet(b, [x, y, z], s, r, ['#8fae4a', '#f2b8c8', '#a9c45a']); ground = () => -11;
  }
  for (const { key, geo } of b.done().parts) { const m = new THREE.Mesh(keep(geo), paint(key)); m.raycast = () => {}; m.receiveShadow = land === 'lull'; m.castShadow = land === 'lull' && key !== 'glow'; root.add(m); }

  // ---- the light ------------------------------------------------------------------------------------------------------------------------
  const sun = new THREE.DirectionalLight(L.c, L.k), S = sun.shadow, far = 19 * W;
  sun.position.set(...v.sun).normalize().multiplyScalar(40 * W); sun.castShadow = true; S.mapSize.setScalar(few ? 1024 : 2048);
  Object.assign(S.camera, { left: -far, right: far, top: far, bottom: -far, near: 2, far: 84 * W }); S.bias = -0.0005; S.normalBias = 0.05; S.radius = 3;
  root.add(sun, sun.target, new THREE.HemisphereLight(L.sky, L.earth, L.amb));
  const falling = makePass(weather, few, W); if (falling) root.add(falling); waterLight('#8f88d0', 0.8);
  return {
    root, ground, light: L, sun, falling, plot: reach, rests: land === 'lull', fog: [L.fog, 0.0006], tick(t) { for (const f of turning) f(t); },
    lit: () => ({ sun: V(...v.sun).normalize(), sunColor: new THREE.Color(L.c).multiplyScalar(L.k * 0.42), sky: new THREE.Color(L.sky).multiplyScalar(L.amb * 0.55), lamp: V(0, 2.6, 0), lampColor: new THREE.Color('#ffc890').multiplyScalar(1.4 * L.lamps) }),
    dispose() { for (const g of own) g.dispose?.(); sun.shadow.map?.dispose(); falling?.geometry.dispose(); root.removeFromParent(); },
  };
}
let grassPaint = null;
