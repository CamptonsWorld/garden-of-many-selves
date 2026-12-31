// The Campfire in 3D, after art/campfire.webp: a level clearing above the lake, the fire in its ring of stones, an old tree
// to each side, and the northern lights over the far shore. Nobody walks here: people sit round the fire (together/fireside.js).
// The rules it keeps: world/places/campfire/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, ease, fbm, glow, lerp, rng, taperTube, TAU, time, V } from './kit.js';
import { workshop } from './props.js';

const LAKE = -1.15, NOISE = /* glsl */ `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return n(p) * 0.55 + n(p * 2.1 + 3.7) * 0.29 + n(p * 4.3 + 9.1) * 0.16; }`;

/** Tongues of fire on a card that turns to the eye but stands up straight. */
function flames(at, wide, high, seed, strength = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: time, uSize: { value: new THREE.Vector2(wide, high) }, uSeed: { value: seed }, uK: { value: strength } },
    vertexShader: /* glsl */ `varying vec2 vUv; uniform vec2 uSize;
      void main() { vUv = uv; vec3 c = modelMatrix[3].xyz; vec3 to = cameraPosition - c; vec3 side = normalize(vec3(to.z, 0.0, -to.x));
        vec3 w = c + side * position.x * uSize.x + vec3(0.0, position.y * uSize.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime, uSeed, uK; ${NOISE}
      void main() { float y = vUv.y, t = uTime * 1.25 + uSeed; float bend = (fbm(vec2(y * 1.6 - t * 1.1, uSeed * 3.0)) - 0.5) * 0.62 * y;
        float x = (vUv.x - 0.5) * 2.0 + bend * 1.4; float tongue = fbm(vec2(x * 2.6 + uSeed * 7.0, y * 1.9 - t * 1.9)), fine = fbm(vec2(x * 6.0 - uSeed, y * 3.6 - t * 3.0));
        float shape = (1.0 - abs(x) * (1.08 + y * 1.1)) * (1.05 - y * 0.55); float k = shape + (tongue - 0.5) * (0.55 + y * 1.35) + (fine - 0.5) * 0.4 - y * y * 0.62;
        k *= smoothstep(0.0, 0.07, y); float a = smoothstep(0.1, 0.42, k), hot = smoothstep(0.3, 0.95, k);
        vec3 c = mix(vec3(0.85, 0.13, 0.015), vec3(1.0, 0.42, 0.06), smoothstep(0.1, 0.5, k)); c = mix(c, vec3(1.0, 0.8, 0.36), hot);
        gl_FragColor = vec4(c * a * uK * (0.9 + hot * 1.3), a); }`,
  }));
  m.position.copy(at); m.renderOrder = 4; m.frustumCulled = false;
  return m;
}

/** Sparks that climb, wander and go out. */
function sparks(count) {
  const r = rng(77), g = new THREE.BufferGeometry(), a = new Float32Array(count * 3), b = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const t = r() * TAU, d = Math.sqrt(r()) * 0.24; a.set([Math.cos(t) * d, 0.3, Math.sin(t) * d], i * 3); b.set([r(), r.in(0.12, 0.3), r() * 40, r.in(0.6, 1.5)], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aS', new THREE.BufferAttribute(b, 4));
  const u = { uTime: time, uPx: { value: 700 }, uMore: { value: 0 } };
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: u,
    vertexShader: /* glsl */ `attribute vec4 aS; uniform float uTime, uPx, uMore; varying float vA;
      void main() { float k = fract(aS.x + uTime * aS.y); vec3 p = position; p.y += k * (1.9 + aS.w * 0.9); p.x += sin(aS.z + k * 5.0) * k * 0.42 + k * 0.12; p.z += cos(aS.z * 1.7 + k * 4.2) * k * 0.4;
        vA = smoothstep(0.0, 0.08, k) * (1.0 - k) * (0.55 + 0.45 * sin(uTime * 13.0 + aS.z)) * step(fract(aS.z * 7.13), 0.5 + uMore * 0.5);
        vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * 0.021 * aS.w / max(0.5, -v.z) + 0.6; }`,
    fragmentShader: 'varying float vA; void main() { vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(q)) * vA; gl_FragColor = vec4(vec3(2.6, 1.05, 0.3) * a, a); }' }));
  p.frustumCulled = false; p.renderOrder = 5;
  return { object: p, uniforms: u };
}

/** The northern lights: two curtains hung over the far shore. */
function aurora() {
  const g = new THREE.CylinderGeometry(88, 88, 46, 96, 1, true, Math.PI - 1.45, 2.9).translate(0, 25, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime; ${NOISE}
      vec3 veil(float x, float y, float at, float sway, float seed, vec3 low, vec3 high) {
        float line = at + (fbm(vec2(x * 2.3 + seed, uTime * 0.02 + seed)) - 0.5) * sway; float up = y - line; if (up < -0.06) return vec3(0.0);
        float rays = 0.35 + 0.65 * fbm(vec2(x * 26.0 + fbm(vec2(x * 5.0, uTime * 0.05)) * 5.0, seed + uTime * 0.045)); float reach = 0.2 + 0.3 * fbm(vec2(x * 4.0 - uTime * 0.02, seed * 2.0));
        float a = smoothstep(-0.05, 0.02, up) * exp(-max(up, 0.0) / reach * 2.4) * rays; a *= smoothstep(0.32, 0.62, fbm(vec2(x * 2.9 + uTime * 0.012, seed * 5.0)) + 0.14);
        return mix(low, high, smoothstep(0.0, reach * 0.75, up)) * a; }
      void main() { float x = vUv.x * 2.4, y = vUv.y; vec3 c = veil(x, y, 0.13, 0.36, 1.7, vec3(0.62, 0.2, 0.95), vec3(0.28, 0.12, 0.85)) + veil(x * 0.9 + 4.0, y, 0.2, 0.42, 6.3, vec3(0.08, 0.72, 0.66), vec3(0.32, 0.18, 0.9)) * 0.85;
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(1.0, 0.7, y); gl_FragColor = vec4(c * edge * 0.5, 1.0); }` }));
  m.renderOrder = -8; m.frustumCulled = false;
  return m;
}

export async function createCampfire({ phone = false, dense = 1 } = {}) {
  const w = workshop({ phone, dense }), { root, add, std, mats, leaf } = w;
  const shore = (x, z) => ease((-z - 6.4 - Math.abs(x) * 0.1 + (fbm(x * 0.35, 5) - 0.5) * 2.2) / 3.4);
  w.land({ paths: [[[0.3, 15], [-0.2, 10], [0.1, 6.5], [0, 4.4]]], width: 0.7, clear: [[0, 0, 4.9]], size: 50, soil: '#5b402c', moss: '#4c5c2c', deep: '#2f4527', litter: '#6d482b', pathColor: '#7c5f45', rise: 1.1, rough: 0.5, seed: 21,
    shape: (x, z, y) => lerp(y * ease((Math.hypot(x, z) - 4.4) / 3), LAKE - 1.6, shore(x, z)),
    tint: (x, z, d, c) => { const r = Math.hypot(x, z), k = ease((5.1 - r + (fbm(x * 1.3, z * 1.3) - 0.5) * 1.6) / 1.5); c.lerp(new THREE.Color('#6a4729'), k * 0.85); c.lerp(new THREE.Color('#241a16'), ease((1.05 - r) / 0.5) * 0.85); c.lerp(new THREE.Color('#3a4150'), ease(shore(x, z) * 3) * 0.7); } });

  // ---- the fire: stones, logs leaning together, a bed of coals ---------------------------------------------------------------
  {
    const r = rng(5), ring = [];
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + r.in(-0.07, 0.07), d = r.in(0.72, 0.8); ring.push([Math.sin(a) * d, Math.cos(a) * d, r.in(0.15, 0.225), 60 + i * 3]); }
    w.rocks(ring, { tone: '#d8c7b8', moss: 0.35 });
    const log = [], char = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + r.in(-0.2, 0.2), lean = r.in(0.4, 0.5), top = V(Math.sin(a + 2.7) * 0.07, r.in(0.44, 0.58), Math.cos(a + 2.7) * 0.07), foot = V(Math.sin(a) * lean, 0.02, Math.cos(a) * lean), t = r.in(0.05, 0.075);
      (i % 3 ? log : char).push(taperTube([foot, foot.clone().lerp(top, 0.5).add(V(0, 0.015, 0)), top], [t, t * 0.96, t * 0.8], { seg: 8, round: 9, bump: 0.16, seed: i + 3, uvLen: 0.8 }));
    }
    add(w.join(log), mats.bark, { cast: false });
    add(w.join(char), std({ color: '#2a1a13', emissive: '#ff4a10', emissiveIntensity: 0.5, roughness: 1 }), { cast: false });
  }
  const coals = add(new THREE.CircleGeometry(0.58, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE} void main() { float l = length(vP) / 0.58, c = fbm(vP * 13.0), g = smoothstep(0.42, 0.7, c + 0.16 * sin(uTime * 1.3 + c * 20.0)) * (1.0 - l); gl_FragColor = vec4(vec3(0.05, 0.03, 0.025) + vec3(2.6, 0.62, 0.08) * g, smoothstep(1.0, 0.75, l)); }` }), { at: [0, 0.045, 0], cast: false, get: false, order: 1 });
  const fires = [flames(V(0, 0.06, 0), 1.02, 1.08, 1, 0.72), flames(V(0.13, 0.05, 0.09), 0.6, 0.72, 4.4, 0.6), flames(V(-0.15, 0.05, -0.05), 0.56, 0.8, 9.2, 0.6)];
  root.add(...fires);
  const embers = sparks(phone ? 60 : 110); root.add(embers.object);
  const fire = w.flame(V(0, 0.86, 0), { color: '#ff9445', strength: 24, reach: 15, size: 3.6, halo: 0.42, haloColor: '#ff7a2a', shadow: !phone });
  root.add(Object.assign(glow(V(0, 0.45, 0), 1.7, '#ff9a48', 0.4)));

  // ---- the two old trees, a lantern, the woods behind them ---------------------------------------------------------------------
  const pine = leaf('spray', '#4a6b52', { glow: 0.9 }), dusk = leaf('spray', '#5d6f8c', { glow: 0.9 }), warm = leaf('spray', '#7d8a48', { glow: 1 });
  w.oldTree(31, [[-6.1, -0.2, -1.5], [-6.0, 1.5, -1.6], [-5.5, 3.1, -1.7], [-4.5, 4.5, -1.8], [-3.0, 5.4, -1.8]], [0.55, 0.42, 0.33, 0.2, 0.07], { roots: 8, leaves: pine, size: 0.46, color: '#a98a72', moss: 0.7, limbs: [[0.45, [-1.7, 1.8, 0.5], 0.17], [0.62, [0.6, 1.5, 0.9], 0.11], [0.8, [1.0, -0.1, 0.7], 0.06]],
    clumps: [[-7.3, 5.4, -1.2, 1.5, 190], [-5.6, 5.8, -1.4, 1.4, 190], [-4.1, 5.8, -1.6, 1.2, 160], [-2.6, 5.5, -1.7, 0.9, 110], [-3.3, 4.75, -1.1, 0.7, 70]] });
  w.oldTree(43, [[6.0, -0.2, -1.0], [6.15, 1.5, -1.2], [5.7, 3.0, -1.4], [4.7, 4.0, -1.5], [3.4, 4.2, -1.5]], [0.5, 0.4, 0.3, 0.17, 0.05], { roots: 8, leaves: warm, size: 0.42, color: '#a98a72', moss: 0.85, limbs: [[0.4, [1.5, 1.9, -0.2], 0.16], [0.6, [-0.2, 1.6, 0.6], 0.1]],
    clumps: [[7.2, 5.2, -1.3, 1.4, 180], [5.8, 5.3, -1.1, 1.2, 170], [4.6, 4.9, -1.4, 1.0, 130], [3.3, 4.6, -1.5, 0.7, 80]] });
  const lamp = w.lantern([3.75, 2.55, -1.42], { scale: 1.7, hang: 1.12, strength: 5, reach: 6, gold: true });
  const near = w.crook(-4.7, 2.6, 1.2, { side: 1, scale: 1.2, strength: 3, reach: 4 });
  // (nothing stands between the eye and the fire, however far it goes round: together/fireside.js keeps it in this wedge)
  const open = (x, z) => shore(x, z) > 0.02 || (z > -1.5 && Math.abs(Math.atan2(x, z)) < 1.2) || Math.hypot(x, z) < 6.3;
  w.woods({ seed: 51, count: 84, tries: 4000, from: 6.5, to: 25, apart: 1.7, size: [0.7, 1.15], avoid: open, mix: [['oak', pine, 5], ['oak', dusk, 2], ['young', pine, 3], ['young', warm, 1]] });
  for (const [x, z, s, m] of [[-5.4, 0.6, 0.9, pine], [-5.2, -3.4, 1.1, dusk], [5.3, 0.9, 0.85, warm], [5.2, -3.3, 1.1, pine], [-3.3, -5.7, 0.7, pine], [3.5, -5.9, 0.75, dusk]]) w.tree('bush', x, z, { leaves: m, scale: s, seed: Math.round(x * 3 + 30), cast: false });
  w.rocks([[-4.9, -2.4, 0.5, 3], [4.7, -2.3, 0.62, 9], [5.0, 1.6, 0.4, 13], [-2.2, -6.0, 0.45, 17], [1.6, -6.4, 0.6, 19], [0.2, -7.0, 0.35, 23], [4.4, -5.4, 0.5, 27], [-5.0, 1.7, 0.45, 29]], { tone: '#b9b6c4', moss: 0.75 });
  // a guitar's worth of company: two logs to lean on, set back from the seats
  for (const [x, z, yaw, l, s] of [[-4.35, -0.5, 0.18, 1.7, 5], [4.35, 0.1, -0.22, 1.6, 8]]) add(taperTube([V(0, 0, -l / 2), V(0.03, 0.02, 0), V(0, 0, l / 2)], [0.2, 0.21, 0.19], { seg: 12, round: 14, bump: 0.18, seed: s, uvLen: 1.4 }), mats.mossBark && mats.bark, { at: [x, 0.15, z], turn: [0, yaw, 0] });
  w.ferns([[-5.0, 0.0, 0.8], [-4.8, -1.6, 0.9], [-4.9, 3.4, 0.8], [5.0, -0.4, 0.8], [4.8, 2.6, 0.85], [5.3, 3.4, 0.8], [-3.9, -4.4, 0.7], [3.9, -4.6, 0.7], [-1.0, -6.1, 0.55], [2.6, -5.9, 0.6]], '#5f8a48');
  w.beds([[-4.6, 1.0, 'violet'], [-4.5, -3.2, 'lilac'], [4.6, 0.9, 'violet'], [4.5, -3.3, 'violet'], [-5.2, 2.5, 'lilac'], [5.1, 2.0, 'lilac'], [-2.9, -5.1, 'violet'], [2.7, -5.2, 'lilac']], '#58743f');
  w.grass({ count: 6000, from: 4.7, reach: 12, color: '#51683a', size: [0.07, 0.19], gap: 0.4, avoid: (x, z) => shore(x, z) > 0.12 || Math.hypot(x, z) < 4.55 });
  w.fallen(17, 220, (q) => { const a = q() * TAU, d = 1.3 + Math.sqrt(q()) * 3.8; return [Math.sin(a) * d, 0.012, Math.cos(a) * d]; }, warm, [0.05, 0.1], ['#d98a3f', '#b8642c', '#c9a04c', '#8c5a32']);

  // ---- the lake, the far shore with its small lights, the night ------------------------------------------------------------------
  const moon = V(5.6, 5.2, -9);
  w.sky({ top: '#0b1440', mid: '#1d2568', low: '#3b2f7c', ground: '#12162e', stars: 1.05, milky: 0.6, moon, moonSize: 0.026, moonColor: '#ffe9c0', crescent: 0.62 });
  root.add(aurora());
  add(new THREE.PlaneGeometry(260, 130).rotateX(-Math.PI / 2).translate(0, 0, -68), new THREE.ShaderMaterial({ uniforms: { uTime: time },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `varying vec3 vW; uniform float uTime; ${NOISE}
      void main() { vec2 p = vW.xz; float far = smoothstep(8.0, 58.0, -p.y), w = n(p * vec2(0.5, 1.7) + uTime * vec2(0.06, 0.22)) * 0.6 + n(p * vec2(1.5, 4.9) - uTime * vec2(0.12, 0.35)) * 0.4;
        vec3 c = mix(vec3(0.012, 0.02, 0.07), vec3(0.05, 0.06, 0.2), w * 0.7 + far * 0.3); float x = p.x / max(1.0, -p.y);
        c += (vec3(0.3, 0.1, 0.5) * smoothstep(0.35, 0.75, fbm(vec2(x * 3.0 + 1.0, uTime * 0.02))) + vec3(0.03, 0.3, 0.3) * smoothstep(0.45, 0.8, fbm(vec2(x * 3.6 + 7.0, uTime * 0.02)))) * (0.25 + w * 0.75) * (0.25 + far * 0.6);
        // what the little windows and the moon lay on the water
        float id = floor(x * 26.0), lx = fract(x * 26.0) - 0.5, on = step(0.55, h(vec2(id, 4.0))); c += vec3(1.0, 0.56, 0.2) * on * exp(-lx * lx * 60.0) * smoothstep(0.42, 0.75, w) * smoothstep(20.0, 60.0, -p.y) * 0.8;
        float m = x - 0.62; c += vec3(1.0, 0.86, 0.6) * exp(-m * m * 700.0) * smoothstep(0.45, 0.8, w) * 0.55; gl_FragColor = vec4(c, 1.0); }` }), { at: [0, LAKE, 0], cast: false, get: false }).frustumCulled = false;
  const back = (a) => { const q = a > Math.PI ? a - TAU : a; return clamp((Math.abs(q) - 1.1) / 0.6); };
  w.hills([[92, 21, '#2a3670', 4, LAKE - 1, 0.35], [78, 11, '#1b2454', 9, LAKE - 1, 0.5], [66, 4.2, '#10183a', 15, LAKE - 1, 0.9]], { sun: moon, light: '#8f93e8', gap: back });
  { // windows along the far shore
    const r = rng(29), g = new THREE.BufferGeometry(), list = []; for (let i = 0; i < 46; i++) { const a = r.in(-0.78, 0.78); if (Math.abs(a) < 0.08) continue; list.push(Math.sin(a) * 64, LAKE + r.in(0.35, 1.8), -Math.cos(a) * 64); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color('#ffb45a').multiplyScalar(2.4), size: 0.42, map: glow(V(), 1, '#fff', 1).material.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
  }
  w.mist([[-9, 0.2, -13, 11], [8, 0.1, -15, 12], [0, -0.2, -20, 14], [-7.5, 0.7, -5, 7], [8, 0.7, -5, 7]], '#5a63b0', 0.13);
  w.dust([[-5, 0.4, -5], [5, 2.6, 4.5]], { count: 90, color: '#ffd98a', size: 0.02, drift: 0.5 });
  w.sunlight({ from: [5.6, 7.5, -7], color: '#8fa0ff', strength: 1.9, reach: 8, at: [0, 0, 0], size: 1024 });
  w.soft({ sky: '#5363b5', earth: '#4a2f22', strength: 1.25, fill: '#8d92d8', fillStrength: 0.75, from: [-1, 5, 9] });
  w.finish();
  if (phone) root.traverse((o) => { if (o.isDirectionalLight) o.castShadow = false; });
  let more = 0;
  return {
    root, w, embers, coals, fog: ['#1a2050', 0.02], background: '#141a40', exposure: 1.12, finish: { warmth: 0.07, saturation: 1.16, vignette: 0.42 },
    /** How the light falls on Lumina's body and robes, which have a paint of their own (places/lumina.js). */
    lit: { sun: V(5.6, 7.5, -7).normalize(), sunColor: new THREE.Color('#8fa0ff').multiplyScalar(0.55), sky: new THREE.Color('#5a66a8'), lamp: V(0, 0.95, 0), lampColor: new THREE.Color('#ff9a4a').multiplyScalar(3.2) },
    /** The fire leaps for a moment (somebody cheered, somebody sat down). */
    leap() { more = 1; },
    setView: (px) => { w.setView(px); embers.uniforms.uPx.value = px; },
    update(dt) {
      more = Math.max(0, more - dt * 0.55); embers.uniforms.uMore.value = more;
      const t = time.value, k = calm ? 1 : 1 + 0.07 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 17.7);
      fire.bright = k * (1 + more * 0.3);
      fires.forEach((f, i) => { f.material.uniforms.uSize.value.y = [1.08, 0.72, 0.8][i] * (1 + more * 0.35); });
      lamp.group.rotation.z = calm ? 0 : Math.sin(t * 0.7) * 0.02;
      w.update(dt); near.flame.bright = 1;
    },
  };
}
