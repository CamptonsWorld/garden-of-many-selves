// Moon Garden, after art/moon-room.webp and moon-path.webp. The rules it keeps: world/places/moon/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, ease, fbm, glow, lerp, mergeGeometries, mergeVertices, pillow, rng, sheet, taperTube, TAU, time, V } from './kit.js';
import { visit } from './visit.js';
import { keepsake, nice, writing } from './rites.js';
import { moments } from './keep.js';

const GATE = { r: 1.82, y: 1.62 }, BASIN = V(-1.2, 0, -2.5), ARBOUR = { at: [1.75, 0, -3.35], yaw: -0.5 }, MOON = V(4.3, 2.05, -9), SEA = -7;
const dreams = () => moments().filter((m) => m.title === 'Dream reflection');

/** Moonflowers: [x, y, z, size, out]. One mesh that can furl (influence 1) and open (0). */
function moonflowers(w, list, mat) {
  const r = rng(907), shape = (open, s, spin, tip) => sheet(30, 12, (u, v, q) => {
    const a = u * TAU, star = 0.5 + 0.5 * Math.cos(a * 5), k = ease((v - 0.35) / 0.65), tube = 0.07 + v * 0.07;
    const rad = lerp(0.05 + 0.03 * Math.sin(v * 3), tube + k * (0.3 + 0.14 * star), open), y = lerp(v * 0.62, v * 0.36 + k * 0.06 - k * k * 0.05, open), t = a + (1 - open) * v * 2.2;
    q.set(Math.cos(t + spin) * rad * s, y * s, Math.sin(t + spin) * rad * s).applyQuaternion(tip);
  }, (u, v) => [u, v]);
  const full = [], shut = [];
  for (const [x, y, z, s, out] of list) {
    const tip = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...out).normalize()), spin = r() * TAU;
    full.push(shape(1, s, spin, tip).translate(x, y, z));
    shut.push(shape(0.08, s, spin, tip).translate(x, y, z));
  }
  const g = mergeGeometries(full), c = mergeGeometries(shut);
  g.morphAttributes.position = [c.attributes.position];
  g.morphAttributes.normal = [c.attributes.normal];
  const m = w.add(g, mat);
  m.morphTargetInfluences = [0];
  m.frustumCulled = false;
  return m;
}

async function build(w) {
  const { root, add, std, mats, leaf } = w;
  const cliff = (x, z) => ease((x - 5.2 - Math.max(0, z) * 0.12 + (fbm(z * 0.4, 3) - 0.5) * 2) / 2.2);
  w.land({ paths: [[[0.6, 14], [-0.4, 10], [0.6, 6.6], [0.05, 3], [0, 0], [0.15, -2], [0.5, -4], [-0.4, -6.2], [-1.8, -7.6]], [[0.5, -2.6], [1.3, -2.8]]], width: 0.78, clear: [[1.6, -3, 0.9]], size: 46, soil: '#54433f', moss: '#61773f', deep: '#425638', litter: '#5f4a44', pathColor: '#96808a', rise: 1.2, rough: 0.5, seed: 12,
    shape: (x, z, y) => {
      const bank = y + ease((-z - 9) / 10) * ease((3.5 - x) / 5) * 5.5 + ease((-x - 5) / 6) * 2;
      const pond = ease(1 - Math.hypot((x + 1.9) / 1.5, (z + 8.2) / 0.95)) * 1.1;
      return lerp(bank, SEA - 3, cliff(x, z)) - pond;
    },
    tint: (x, z, d, c) => { const k = cliff(x, z); if (k > 0.05) c.lerp(new THREE.Color('#5d5263'), ease(k * 4)); } });

  // ---- pebbles on the path, a row of kerb stones beside it ------------------------------------------------------------------------
  {
    const r = rng(19), one = mergeVertices(new THREE.IcosahedronGeometry(1, 0).deleteAttribute('uv').deleteAttribute('normal')), n = w.phone ? 2600 : 5200, m = new THREE.InstancedMesh(one, std({ color: '#b3a0a8', roughness: 0.7 }), n), o = new THREE.Object3D(), c = new THREE.Color();
    one.computeVertexNormals();
    let k = 0;
    for (let i = 0; k < n && i < n * 8; i++) {
      const z = lerp(9.2, -5.5, r() ** 0.8), x = (z > 0 ? 0.2 : 0.2) + r.in(-1.7, 1.9);
      if (w.pathDistance(x, z) > 0.74 + r() * 0.06) continue;
      const s = r.in(0.018, 0.042);
      o.position.set(x, w.ground(x, z) + s * 0.12, z);
      o.rotation.set(0, r() * 6, 0);
      o.scale.set(s * r.in(0.9, 1.4), s * 0.5, s);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
      m.setColorAt(k++, c.set(r.pick(['#a8949c', '#c2b0b0', '#8d7d8a', '#b59d92', '#9d8fa0'])).multiplyScalar(r.in(0.75, 1.1)));
    }
    m.count = k;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
    const kerb = [];
    for (let z = 9; z > -5.6; z -= 0.27) for (const s of [-1, 1]) {
      let x = 0.2;
      for (let t = 0; t < 40 && w.pathDistance(x, z) < 0.84; t++) x += s * 0.06;
      if (Math.abs(x) > 2.6 || (Math.abs(z) < 0.45) || Math.hypot(x - BASIN.x, z - BASIN.z) < 0.85 || (s > 0 && z < -2.2 && z > -4.6)) continue;
      kerb.push(w.block(0.15, 0.13, 0.24, Math.round(z * 10) + s, { color: '#d9ccd2', moss: 0.4 }).rotateY(Math.sin(z * 3 + s) * 0.14).translate(x, w.ground(x, z) + 0.02, z));
    }
    add(w.join(kerb), mats.stone, { cast: false });
  }

  // ---- the moon gate and its wall ----------------------------------------------------------------------------------------------------
  const rose = { color: '#f4e6ea', moss: 0.22 };
  const masonry = mats.masonry, cut = w.planar;
  const gate = w.group([0, GATE.y, 0]);
  add(cut(w.arch({ r: GATE.r, thick: 0.42, deep: 0.5, n: 30, from: 0, to: TAU, seed: 5, ...rose })), masonry, { to: gate });
  const inRing = (x, y, half, high) => Math.hypot(Math.max(0, Math.abs(x) - half), y - GATE.y) < GATE.r + 0.3;
  for (const [a, b, top] of [[-7.6, -1.35, 1.12], [1.35, 5.1, 1.0]]) add(cut(w.wall({ from: a, to: b, y0: -0.2, y1: top, row: 0.26, long: 0.5, deep: 0.36, seed: 8 + Math.round(a), ...rose, skip: inRing })), masonry);
  const cap = []; for (let x = -7.5; x < 5; x += 0.46) if (Math.abs(x) > 2.2) cap.push(w.block(0.44, 0.09, 0.46, Math.round(x * 20), { ...rose, moss: 0.75 }).translate(x, x < 0 ? 1.15 : 1.03, 0)); add(cut(w.join(cap)), masonry);
  // ivy over the ring, and moonflowers in it
  const ring = (a, r = GATE.r + 0.42, z = 0.2) => [Math.cos(a) * r, GATE.y + Math.sin(a) * r, z];
  const over = (a0, a1, r, z) => Array.from({ length: 9 }, (_, i) => ring(lerp(a0, a1, i / 8), r + Math.sin(i * 2) * 0.05, z));
  const outward = (p, r) => V(p.x * 0.5, (p.y - GATE.y) * 0.5, 0.9).normalize();
  for (const [s, a0, a1, r, z, o] of [[3, -0.5, 1.5, 2.2, 0.26, {}], [4, 0.2, 2.2, 2.26, 0.2, {}], [5, 3.5, 2.0, 2.2, 0.26, { spread: 0.14 }], [6, 1.2, 2.8, 2.3, 0.1, {}]]) w.climb(s, over(a0, a1, r, z), outward, { size: 0.15, every: 0.011, spread: 0.2, color: '#5c7a3c', ...o });
  w.climb(7, [[1.9, 0.1, 0.25], [2.4, 0.7, 0.25], [3.2, 1.08, 0.25], [4.6, 1.05, 0.25]], () => V(0, 0.4, 1), { size: 0.14, every: 0.018, spread: 0.2, color: '#5c7a3c' });
  w.climb(9, [[-2.2, 0.4, 0.25], [-2.8, 1.1, 0.25], [-4.2, 1.18, 0.25], [-6.4, 1.15, 0.25]], () => V(0, 0.4, 1), { size: 0.14, every: 0.016, spread: 0.2, color: '#5c7a3c' });

  // ---- the arbour ----------------------------------------------------------------------------------------------------------------------
  const ar = w.group(ARBOUR.at, ARBOUR.yaw), parts = [], W = 1.05, D = 0.5;
  const pole = (a, b, r = 0.05, seed = 1) => parts.push(taperTube([V(...a), V((a[0] + b[0]) / 2 + Math.sin(seed) * 0.03, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + Math.cos(seed) * 0.03), V(...b)], [r, r * 0.92, r * 0.86], { seg: 12, round: 9, bump: 0.12, seed, uvLen: 1.2 }));
  for (const x of [-W, W]) for (const z of [-D, D]) pole([x, -0.1, z], [x, 1.85, z], 0.058, x * 3 + z * 7);
  for (const z of [-D, 0, D]) parts.push(taperTube(Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1 - i / 6); return V(Math.cos(a) * (W + 0.06), 1.8 + Math.sin(a) * 0.62, z); }), () => 0.042, { seg: 30, round: 8, bump: 0.1, seed: z + 4 }));
  for (let i = 0; i <= 6; i++) { const a = Math.PI * (0.06 + 0.88 * (i / 6)); pole([Math.cos(a) * (W + 0.06), 1.83 + Math.sin(a) * 0.62, -D - 0.2], [Math.cos(a) * (W + 0.06), 1.83 + Math.sin(a) * 0.62, D + 0.2], 0.026, i); }
  for (const x of [-W, W]) for (const y of [0.55, 1.05, 1.5]) pole([x, y, -D], [x, y, D], 0.024, y * 5);
  for (const x of [-0.6, 0, 0.6]) pole([x, 0.9, -D], [x * 0.94, x ? 2.28 : 2.4, -D], 0.022, x * 9);
  add(w.join(parts), mats.bark, { to: ar });
  const st = { color: '#f0e4e4', moss: 0.12 };
  add(cut(w.join([w.block(1.75, 0.13, 0.56, 3, st).translate(0, 0.46, -0.12), w.block(0.22, 0.42, 0.46, 4, st).translate(-0.62, 0.2, -0.12), w.block(0.22, 0.42, 0.46, 5, st).translate(0.62, 0.2, -0.12), w.block(1.72, 0.5, 0.13, 6, st).rotateX(-0.08).translate(0, 0.78, -0.42), w.block(1.5, 0.1, 0.15, 7, st).rotateX(-0.08).translate(0, 1.06, -0.44)])), masonry, { to: ar });
  add(pillow(0.42, 0.4, 0.2), w.weave(61, '#d9c3c4', ['#e9d8d3', '#b99aa8', '#8c6f86', '#f1e6df'], 0.25), { to: ar, at: [-0.42, 0.72, -0.2], turn: [-0.24, 0.25, 0.08] });
  w.throwOver([[-0.72, 1.12, -0.5], [-0.7, 1.1, -0.35], [-0.72, 0.62, -0.28], [-0.7, 0.55, -0.1], [-0.68, 0.55, 0.14], [-0.67, 0.4, 0.2], [-0.67, 0.12, 0.2]], [1, 0, 0.05], 0.42, w.knit('#6d3f63', '#8e5a80', '#4d2947'), { to: ar, fringe: '#8e5a80' });
  // an open notebook and a pencil
  const page = w.once('page', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(5); g.fillStyle = '#efe2c8'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(90,64,70,.55)'; g.lineWidth = 2; for (let y = 40; y < 180; y += 18) { g.beginPath(); g.moveTo(24, y); for (let x = 24; x < r.in(150, 236); x += 7) g.lineTo(x, y + r.in(-3, 3)); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return std({ map: t, side: THREE.DoubleSide, emissive: '#6a4a30', emissiveIntensity: 0.25 }); });
  const book = w.group([0.28, 0.535, 0.0], 0.2, ar);
  add(new THREE.BoxGeometry(0.4, 0.012, 0.27), std({ color: '#4a2f45' }), { to: book });
  for (const s of [-1, 1]) add(sheet(10, 1, (u, v, q) => q.set(s * u * 0.19, 0.01 + 0.03 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.9) * (1 - u * 0.6), (v - 0.5) * 0.25), (u, v) => [u, v]), page, { to: book });
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6).rotateZ(Math.PI / 2).rotateY(0.5), std({ color: '#b98a3e' }), { to: ar, at: [0.62, 0.538, 0.02] });
  ar.updateMatrixWorld(true);
  const on = (x, y, z) => ar.localToWorld(V(x, y, z)), turnBy = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), ARBOUR.yaw);
  const hoop = (z, dir = 1) => Array.from({ length: 11 }, (_, i) => { const t = i / 10, k = dir > 0 ? t : 1 - t; if (k < 0.3) return on(-W - 0.04, 0.1 + (k / 0.3) * 1.7, z); if (k > 0.7) return on(W + 0.04, 0.1 + ((1 - k) / 0.3) * 1.7, z); const a = Math.PI * (1 - (k - 0.3) / 0.4); return on(Math.cos(a) * (W + 0.1), 1.85 + Math.sin(a) * 0.65, z); });
  for (const [s, z, d] of [[11, D + 0.06, 1], [12, D + 0.02, -1], [13, 0, 1], [14, -D, -1]]) w.climb(s, hoop(z, d), (p) => { const l = ar.worldToLocal(p.clone()); return turnBy(l.x * 0.6, (l.y - 1.4) * 0.8, 0.7).normalize(); }, { size: 0.15, every: 0.011, spread: 0.2, color: '#5c7a3c' });
  const lampAt = on(0.42, 1.48, 0.12), lamp = w.lantern(lampAt, { scale: 1.15, hang: 0.5, strength: 3.2, reach: 4.6, gold: true, shadow: !w.phone });
  const near = w.lantern([-2.05, 0.62, 4.3], { scale: 1.5, strength: 5.5, reach: 7 });

  // ---- moonflowers --------------------------------------------------------------------------------------------------------------------------
  const r = rng(77), list = [], white = std({ color: '#fffaf0', side: THREE.DoubleSide, roughness: 0.6, emissive: '#b9a5d8', emissiveIntensity: 0.34 });
  white.map = (() => { const c = document.createElement('canvas'); c.width = 320; c.height = 64; const g = c.getContext('2d'), f = g.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, '#d8dfa0'); f.addColorStop(0.4, '#fff9ea'); f.addColorStop(1, '#f5ecfb'); g.fillStyle = f; g.fillRect(0, 0, 320, 64); g.fillStyle = 'rgba(176,178,140,.95)'; for (let i = 0; i <= 5; i++) { g.beginPath(); g.moveTo(i * 64 - 5, 64); g.lineTo(i * 64, 4); g.lineTo(i * 64 + 5, 64); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [a, off] of [[-0.35, 0.05], [0.08, 0.1], [0.42, 0], [0.8, 0.08], [1.12, 0.02], [1.45, 0.1], [2.05, 0.06], [2.4, 0.0], [2.72, 0.1], [3.2, 0.04]]) { const [x, y] = ring(a, GATE.r + 0.36 + off); list.push([x, y, 0.42, r.in(0.34, 0.46), [Math.cos(a) * 0.35 + r.in(-0.2, 0.2), Math.sin(a) * 0.2, 1]]); }
  for (const [a, z] of [[0.25, 1], [0.7, 1], [1.2, 1], [1.75, 1], [2.2, 1], [2.65, 1], [1.45, 0.2], [2.0, 0.1]]) { const p = on(Math.cos(a) * (W + 0.14), 1.88 + Math.sin(a) * 0.68, D * z + 0.27), o = turnBy(Math.cos(a) * 0.5, 0.1 + Math.sin(a) * 0.2, 1); list.push([p.x, p.y, p.z, r.in(0.27, 0.38), o.toArray()]); }
  for (const [x, y] of [[-W - 0.06, 1.35], [-W - 0.08, 0.8], [W + 0.06, 1.45], [W + 0.1, 0.95], [W + 0.02, 0.5]]) { const p = on(x * 1.04, y, D + 0.28); list.push([p.x, p.y, p.z, r.in(0.22, 0.3), turnBy(x * 0.3, 0, 1).toArray()]); }
  const bells = moonflowers(w, list, white), shine = list.slice(0, 18).map(([x, y, z, s]) => { const g = glow(V(x, y, z + 0.14), s * 2.2, '#cdbcff', 0.12); root.add(g); return g; });

  // ---- the basin ---------------------------------------------------------------------------------------------------------------------------------
  add(w.round([[0.52, -0.05], [0.6, 0.1], [0.74, 0.36], [0.82, 0.56], [0.8, 0.6], [0.7, 0.6], [0.66, 0.54], [0.5, 0.4], [0, 0.36]], { color: '#cfc4c6', moss: 0.62, seed: 7, smooth: 4, sides: 48 }), masonry, { at: BASIN });
  const drops = Array.from({ length: 3 }, () => new THREE.Vector3(0, 0, -99));
  const pool = add(new THREE.CircleGeometry(0.69, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uTime: time, uDrops: { value: drops }, uLit: { value: 0 } }, vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vW; uniform float uTime, uLit; uniform vec3 uDrops[3];
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vP; vec2 g = (vec2(n(p * 5.0 + uTime * 0.25), n(p * 5.0 + 9.0 - uTime * 0.21)) - 0.5) * 0.03;
        for (int i = 0; i < 3; i++) { float a = uTime - uDrops[i].z; if (a > 0.0 && a < 6.0) { vec2 d = p - uDrops[i].xy; float l = length(d); g += d / max(l, 0.04) * sin((l - a * 0.22) * 60.0) * exp(-abs(l - a * 0.22) * 9.0) * exp(-a * 0.6) * 0.05; } }
        vec2 q = p + g; vec3 c = mix(vec3(0.012, 0.014, 0.05), vec3(0.05, 0.04, 0.14), smoothstep(0.7, -0.6, q.y + n(q * 3.0) * 0.4));
        float s = h(floor(q * 46.0)); vec2 f = fract(q * 46.0) - 0.5; c += step(0.975, s) * exp(-dot(f, f) * 30.0) * vec3(0.8, 0.85, 1.0);
        vec2 m = (q - vec2(0.06, 0.0)) * 3.6; float ca = cos(0.5), sa = sin(0.5); m = vec2(m.x * ca - m.y * sa, (m.x * sa + m.y * ca) * 1.25);
        float o = length(m), i = length(m - vec2(-0.3, -0.12)); float moon = smoothstep(0.74, 0.7, o) * smoothstep(0.63, 0.69, i);
        c += vec3(1.0, 0.95, 0.82) * moon * 1.9 + vec3(0.5, 0.46, 0.9) * exp(-o * 2.4) * (0.2 + uLit * 0.3);
        c += vec3(0.9, 0.6, 0.35) * pow(max(0.0, 1.0 - abs(length(p) - 0.66) * 18.0), 2.0) * 0.12; gl_FragColor = vec4(c, 1.0); }` }), { at: BASIN.clone().add(V(0, 0.53, 0)), cast: false, get: false });
  // a blossom for each dream already kept
  const petals = w.once('dreamBlossom', () => { const g = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.push(sheet(5, 5, (u, v, q) => { const x = (u - 0.5) * 0.07 * Math.sin(Math.PI * (0.12 + v * 0.8)), l = 0.008 + v * 0.058; q.set(Math.cos(a) * l - Math.sin(a) * x, 0.004 + v * v * 0.02, Math.sin(a) * l + Math.cos(a) * x); })); } return w.join(g); }), pink = std({ color: '#ffe9f2', emissive: '#b98fd0', emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const floats = [];
  const float = (i) => { if (i > 13) return; const a = i * 2.4 + 2.2, d = 0.2 + 0.4 * Math.sqrt((i + 0.4) / 14), m = add(petals, pink, { at: BASIN.clone().add(V(Math.cos(a) * d, 0.535, Math.sin(a) * d)), turn: [0, a * 3, 0], scale: 1.25, cast: false }); floats.push(m); };
  dreams().forEach((_, i) => float(i));
  const drip = (x = 0.1, z = 0.1) => { drops.unshift(drops.pop()); drops[0].set(x, z, time.value); };

  // ---- the fall and its pool ---------------------------------------------------------------------------------------------------------------------------
  const brook = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), std({ color: '#2d3a5c', roughness: 0.12, metalness: 0.35, emissive: '#2b2a55', emissiveIntensity: 0.5 }));
  brook.scale.set(1.75, 1, 1.1);
  brook.position.set(-1.9, w.ground(-1.9, -7.1) - 0.12, -8.2);
  root.add(brook);
  w.rocks([[-2.95, -9.4, 0.85, 41], [-0.85, -9.4, 0.8, 43], [-1.9, -10.6, 1.3, 45], [-3.7, -8.7, 0.6, 47], [-0.2, -8.6, 0.5, 49], [-3.4, -7.5, 0.34, 51], [-0.5, -7.35, 0.3, 53]], { tone: '#e4d8ea' });
  const py = brook.position.y;
  add(cut(w.join([w.block(1.25, 0.2, 0.8, 91, { color: '#b9aab8', moss: 0.7 }).translate(0, 1.1, 0), w.block(1.1, 1.1, 0.5, 92, { color: '#6d6478', moss: 0.5 }).translate(0, 0.45, -0.15)])), masonry, { at: [-1.9, py, -9.35] });
  w.fall([[-1.9, py + 1.24, -9.6], [-1.9, py + 1.23, -9.0], [-1.9, py + 1.0, -8.86], [-1.9, py + 0.02, -8.8]], [1, 0, 0], 0.8, { strength: 0.95 });
  w.foam([-1.9, py + 0.06, -8.7], 0.7);

  // ---- rocks, trees, growing things -----------------------------------------------------------------------------------------------------------------------
  w.rocks([[-2.05, 4.3, 0.62, 3, -0.1], [-2.9, 3.4, 0.7, 5], [2.35, 2.9, 0.62, 9], [3.6, 5.2, 1.15, 11], [2.4, 1.0, 0.4, 13], [-2.2, 1.2, 0.42, 15], [4.6, 2.2, 0.8, 17], [-2.4, -3.6, 0.45, 19], [-2.0, -1.4, 0.3, 21], [0.75, -4.9, 0.3, 23], [3.4, -2.2, 0.5, 25], [-1.3, -4.0, 0.3, 27]], { tone: '#f2e6ee', moss: 0.7 });
  const bloom = w.bloom('magnolia', { glow: 1.1 });
  const blossom = (seed, pts, radii, o) => w.oldTree(seed, pts, radii, { leaves: bloom, size: 0.19, color: '#b59a98', moss: 0.35, ...o });
  blossom(61, [[-3.6, -0.2, 2.9], [-3.35, 1.0, 2.7], [-2.9, 2.1, 2.3], [-2.0, 2.95, 1.9], [-0.7, 3.5, 1.6], [0.9, 3.75, 1.5]], [0.5, 0.38, 0.28, 0.17, 0.08, 0.025], { roots: 8, limbs: [[0.36, [-1.4, 1.5, 0.2], 0.17], [0.5, [0.3, 1.4, 0.6], 0.1], [0.66, [0.9, 0.2, 1.1], 0.05], [0.8, [0.6, 0.7, -0.4], 0.035]],
    clumps: [[-4.6, 3.6, 2.9, 1.1, 210], [-3.4, 3.9, 2.6, 1, 190], [-2.2, 3.9, 2.4, 0.9, 170], [-1.1, 4.0, 1.9, 0.8, 150], [0.2, 3.95, 1.6, 0.7, 110], [-1.4, 3.15, 2.8, 0.45, 60], [1.0, 3.8, 1.5, 0.45, 50]] });
  blossom(67, [[-3.5, -0.1, -4.6], [-3.3, 1.1, -4.6], [-2.7, 2.1, -4.7], [-1.7, 2.75, -4.9], [-0.5, 2.95, -5.1]], [0.26, 0.2, 0.14, 0.07, 0.02], { roots: 6, limbs: [[0.4, [-0.9, 1.3, 0.2], 0.1], [0.62, [0.4, 0.9, 0.5], 0.05]], clumps: [[-4.1, 3.4, -4.4, 0.9, 170], [-2.9, 3.3, -4.6, 0.85, 170], [-1.8, 3.35, -4.8, 0.75, 150], [-0.7, 3.1, -5.1, 0.6, 100]] });
  const night = leaf('spray', '#5d7a6c', { glow: 1.2 }), plum = leaf('spray', '#9a7fae', { glow: 1.3 }), green = leaf('spray', '#789a5a', { glow: 1.3 });
  w.woods({ seed: 33, count: 96, tries: 5000, from: 8, to: 30, apart: 1.5, size: [0.6, 1.0], avoid: (x, z) => cliff(x, z) > 0 || x > 4.3 || (z > 1 && x > -4.4) || Math.hypot(x + 1.9, z + 8.6) < 2 || (z > -7 && Math.abs(x) < 4.5), mix: [['oak', night, 5], ['young', plum, 2], ['young', green, 2]] });
  for (const [x, z, k, s] of [[-3.3, -6.4, plum, 1], [1.2, -6.2, plum, 0.9], [2.6, -5.9, green, 1.05], [0.4, -7.4, green, 1], [3.9, -4.6, plum, 1], [-4.3, -2.4, green, 1.1], [-5.2, 1.3, plum, 1.2], [4.2, -1.4, green, 0.9], [-4.9, 4.6, green, 1]]) w.tree('bush', x, z, { leaves: k, scale: s, seed: Math.round(x * 3 + 20) });
  w.ferns([[-2.6, 5.1, 0.75], [-1.75, 3.5, 0.55], [-1.5, 1.9, 0.42], [-2.1, -2.0, 0.6], [-2.2, -3.1, 0.55], [3.3, 3.9, 0.75], [2.9, 1.8, 0.6], [1.4, -5.1, 0.55], [-0.9, -5.6, 0.5], [3.1, -3.9, 0.6], [-3.2, 1.2, 0.7]], '#73944a');
  w.spires([[-2.9, 5.6, 0.95, 'lupin', 7], [-1.6, 4.6, 0.5, 'lupin', 4], [-2.4, 2.3, 0.65, 'lupin', 6], [2.5, 4.6, 0.75, 'lupin', 5], [-1.85, -3.4, 0.6, 'lupin', 5], [-0.7, -5.3, 0.65, 'lupin', 6], [0.7, -5.6, 0.6, 'lupin', 5], [2.75, -1.6, 0.55, 'lavender', 12], [1.85, -1.3, 0.42, 'lavender', 10], [1.6, 1.2, 0.45, 'lupin', 4], [2.9, -4.6, 0.6, 'lupin', 5]], '#5f7a44');
  w.beds([[-1.45, 5.0, 'white'], [-1.35, 2.7, 'white'], [-1.75, 0.7, 'lilac'], [1.45, 0.75, 'pink'], [1.95, 1.9, 'lilac', { count: 24, spread: 0.6 }], [1.5, 3.7, 'white'], [2.4, 4.2, 'violet', { count: 30, spread: 0.6 }], [1.75, 5.6, 'lilac', { count: 34, spread: 0.7, size: 0.085 }], [-0.6, -4.4, 'pink'], [-0.95, -1.35, 'white'], [-1.9, -1.0, 'violet'], [0.6, -4.5, 'white'], [1.25, -2.0, 'white'], [2.5, -2.3, 'violet'], [1.4, -1.3, 'white'], [-2.6, -5.4, 'pink', { count: 26, spread: 0.7 }], [0, -6.6, 'lilac', { count: 26, spread: 0.8 }], [1.7, -5.3, 'pink', { count: 26, spread: 0.6 }], [3.4, 0.9, 'pink', { count: 24, spread: 0.6 }], [-3.6, 0.9, 'lilac', { count: 24, spread: 0.6 }], [-5, 0.9, 'pink', { count: 24, spread: 0.6 }]], '#66834a');
  w.grass({ count: 8500, reach: 11, color: '#5f7c48', size: [0.08, 0.2], gap: 0.9, avoid: (x, z) => cliff(x, z) > 0.2 || Math.abs(z) < 0.35 });
  w.fallen(71, 190, (q) => { const z = q.in(-5.5, 9), x = q.in(-2, 2.2); return [x, w.ground(x, z) + 0.03, z]; }, bloom, [0.06, 0.12]);

  // ---- sky, sea, far land ------------------------------------------------------------------------------------------------------------------------------------
  w.sky({ top: '#12133f', mid: '#2f3078', low: '#76509a', ground: '#22224c', clouds: '#5f4a94', cloudAmount: 0.42, stars: 0.9, milky: 0.35, moon: MOON, moonSize: 0.036, moonColor: '#fff0cf' });
  const md = MOON.clone().normalize();
  add(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uTime: time, uMoon: { value: md } }, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `varying vec3 vW; uniform float uTime; uniform vec3 uMoon; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec3 V = vW - cameraPosition; float l = length(V.xz); vec2 p = vW.xz; float w = n(p * vec2(0.35, 1.1) + uTime * vec2(0.1, 0.3)) * 0.6 + n(p * vec2(1.1, 3.1) - uTime * vec2(0.2, 0.5)) * 0.4;
        vec3 c = mix(vec3(0.012, 0.018, 0.07), vec3(0.05, 0.045, 0.16), w); c = mix(c, vec3(0.17, 0.09, 0.25), smoothstep(20.0, 115.0, l));
        vec2 d = normalize(V.xz), m = normalize(uMoon.xz); float a = abs(d.x * m.y - d.y * m.x) * step(0.0, dot(d, m)) + step(dot(d, m), 0.0); float path = exp(-a * a * 260.0);
        c += vec3(1.0, 0.88, 0.72) * path * smoothstep(0.45, 0.8, w) * 1.1 + vec3(0.6, 0.5, 0.75) * path * 0.07; gl_FragColor = vec4(c, 1.0); }` }), { at: [0, SEA, 0], cast: false, get: false }).frustumCulled = false;
  // the headland that runs down into the sea behind the gate
  const behind = (a) => ease((2.62 - a) / 0.35) * 0 + ease((a - 2.55) / 0.5) + ease((-a - 0.2) / 0.6);
  w.hills([[62, 24, '#453a72', 4, SEA - 1, 0.8], [40, 17, '#2f2c58', 9, SEA - 1, 0.9], [31, 12, '#25274a', 15, SEA + 1, 1]], { sun: MOON, light: '#c9c4ff', gap: (a) => { const q = a > Math.PI ? a - TAU : a; return clamp(behind(q)); } });
  w.mist([[-3, 0.6, -7.5, 8], [2, 0.5, -8.5, 8], [-6, 0.9, -3, 7], [6, -1, -6, 9], [-6, 0.8, 5, 6]], '#7f86cc', 0.16);
  w.dust([[-4, 0.2, -6], [4, 2.4, 6]], { count: 120, color: '#ffe2a0', size: 0.022, drift: 0.4 });

  w.sunlight({ from: [3.4, 5.2, -6.5], color: '#c2ccff', strength: 4.6, reach: 8, at: [0, 0.5, 0], leaves: 0.5, open: 0.55 });
  w.soft({ sky: '#7a8bd2', earth: '#4b3a44', strength: 1.4, fill: '#ffcfc0', fillStrength: 1.15, from: [-3, 4, 8] });
  // blossom comes down through the moonlight
  w.petals([-4.5, 0.02, -6], [3, 4.4, 7], ['#ffe8f3', '#f6cde1', '#e8c8f4'], { count: 130, size: 0.06, fall: 0.22, light: '#f4ecff', shade: '#7b7ab8' });

  let want = 0, lit = 0, next = 3;
  return {
    bells, lamp, near,
    unfurl(on) { want = on ? 1 : 0; },
    look(on) { lit = on ? 1 : 0; if (on) drip(); },
    rise() { float(floats.length); drip(0.2, -0.1); },
    tap(ray) { const hit = ray.intersectObject(pool, false)[0]; if (hit) drip(hit.point.x - BASIN.x, hit.point.z - BASIN.z); },
    update(dt) {
      const m = bells.morphTargetInfluences, rest = calm ? 0.2 : 0.22 + 0.05 * Math.sin(time.value * 0.5);
      m[0] += ((want ? 0 : rest) - m[0]) * Math.min(1, dt * 1.4);
      white.emissiveIntensity += ((want ? 0.44 : 0.34) - white.emissiveIntensity) * Math.min(1, dt * 1.5);
      shine.forEach((g, i) => (g.material.opacity = 0.1 + (0.22 - m[0]) * 0.7 + 0.03 * Math.sin(time.value + i)));
      pool.material.uniforms.uLit.value += (lit - pool.material.uniforms.uLit.value) * Math.min(1, dt * 2);
      floats.forEach((f, i) => { f.rotation.y = i * 7.2 + time.value * 0.03; f.position.y = BASIN.y + 0.535 + Math.sin(time.value * 0.9 + i) * 0.002; });
      if (!calm && time.value > next) { const q = rng(Math.floor(time.value * 90)); drip(q.in(-0.4, 0.4), q.in(-0.4, 0.4)); next = time.value + q.in(5, 10); }
    },
  };
}

const QUESTIONS = [
  ['An emotion', 'What feeling stayed with you after waking? Where else do you recognize it?'],
  ['A symbol or object', 'What personal associations do you have with the object? What possibilities does it suggest?'],
  ['A person or place', 'How did this person or place make you feel? What do you associate with them?'],
];
visit({
  id: 'moon', name: 'Moon Garden', short: 'the garden', painted: '../explore.html#moon', sit: 'Step up to the gate', hello: 'Dreams leave images, not instructions. Write one down before it fades.',
  lines: ['Finding the gate by moonlight', 'Waiting for the flowers to open'], background: '#363d7a', fog: ['#363e7c', 0.026], exposure: 1.16, finish: { warmth: 0.02, saturation: 1.14 }, build,
  lumina: { at: [-0.32, null, -4.15], toward: [0, 3], sun: [3.4, 5.2, -6.5], sunColor: '#b9b4ff', sky: '#7d74b8', lamp: [0.9, 1.6, -3], lampStrength: 2.6 },
  roam: { from: [0.45, 7.8], face: [0.3, 0], at: [0, 0.8], reach: 8.2, light: 1.7, block: (x, z) => x > 4.2 + Math.max(0, z) * 0.12 || Math.hypot((x + 1.9) / 1.6, (z + 8.2) / 1.05) < 1 },
  views: {
    far: { at: [0.3, 1.85, 12.4], to: [0.5, 1.6, 0], wide: 62 }, path: { at: [0.15, 1.7, 8.2], to: [0.6, 1.5, 0], wide: 66 },
    seat: { at: [-0.02, 1.5, 2.75], to: [0.12, 1.22, -3], wide: 74 }, bench: { at: [0.75, 1.3, -1.55], to: [1.75, 0.82, -3.5], wide: 62 },
    flowers: { at: [0.35, 1.75, -0.2], to: [1.45, 1.95, -3.0], wide: 58 }, basin: { at: [-0.45, 1.65, -0.7], to: [-1.15, 0.5, -2.6], wide: 62 },
  },
  spots: ({ world, h, button, link, row, open }) => [
    { id: 'bench', label: 'Moonlit bench', hint: 'Open a dream journal prompt', at: [1.55, 0.35, -3.0], hit: [1.75, 0.7, -3.35], size: [1.9, 1.1, 1], aura: 2.2, view: 'bench', title: 'Follow the moonlight',
      open(body) {
        body.append(h('p', 'Dream symbols have no universal fixed meaning. Explore what they mean to you.'), h('p.soft', 'What stood out?'));
        writing(body, { kind: 'Dream reflection', label: 'Dream reflection', prompts: QUESTIONS, placeholder: 'One image, a color, a mood.', saveLabel: 'Keep this dream', kept: () => world.rise(), note: 'Nothing is kept unless you press the button. Then it goes into your Reflection Pool, in this browser only, and a blossom comes up in the basin. Browser storage is not encrypted.' });
      } },
    { id: 'flowers', label: 'Moonflowers', hint: 'Keep a dream flower', at: [1.0, 2.45, -2.75], hit: [1.6, 2.2, -3.0], size: [2.2, 0.9, 1.1], aura: 1.9, color: '#d9ccff', view: 'flowers', title: 'A flower for a dream',
      open(body) {
        world.unfurl(true);
        keepsake(body, { flower: 'moonflower', kind: 'dream', say: ['They open after dark, and they don’t hurry. Keep one for a dream, or a piece of one.'] });
        return () => world.unfurl(false);
      } },
    { id: 'basin', label: 'Moon in the basin', hint: 'Read back your dreams', at: [-1.2, 0.5, -1.9], hit: [-1.2, 0.4, -2.5], size: [1.6, 0.8, 1.6], aura: 1.7, color: '#bcb4ff', view: 'basin', title: 'Dreams you’ve kept',
      open(body) {
        world.look(true);
        const all = dreams();
        body.append(h('p', all.length ? 'A blossom on the water for each one.' : 'The water is holding the moon for now. When you keep a dream at the bench, a blossom comes up here.'),
          h('ul.kept', ...all.slice(0, 30).map((m) => h('li', h('time', { datetime: m.date }, nice(m.date)), m.note ? h('p', { style: 'white-space:pre-line' }, m.note) : h('p.soft', 'No words, just the moment.')))),
          row(button('Write one down', () => open('bench'), 'quiet'), link('Open the Reflection Pool', './pool.html')));
        return () => world.look(false);
      } },
  ],
});
