// The Campfire in 3D, after art/campfire.webp: a level clearing above the lake, the fire in its ring of stones, an old tree
// to each side, and the northern lights over the far shore. Nobody walks here: people sit round the fire (together/fireside.js).
// The rules it keeps: world/places/campfire/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, ease, fbm, glow, lerp, rng, taperTube, TAU, time, V } from './kit.js';
import { workshop } from './props.js';
import { guitar, plankChair, plumSeat, spruces, stump, toadstools } from './campfire-props.js';

const LAKE = -1.15, NOISE = /* glsl */ `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return n(p) * 0.55 + n(p * 2.1 + 3.7) * 0.29 + n(p * 4.3 + 9.1) * 0.16; }`;

/** Tongues of fire on a card that turns to the eye but stands up straight. */
function flames(at, wide, high, seed, strength = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: time, uSize: { value: new THREE.Vector2(wide, high) }, uSeed: { value: seed }, uK: { value: strength } },
    vertexShader: /* glsl */ `varying vec2 vUv; uniform vec2 uSize;
      void main() { vUv = uv; vec3 c = modelMatrix[3].xyz; vec3 to = cameraPosition - c; vec3 side = normalize(vec3(to.z, 0.0, -to.x));
        vec3 w = c + side * position.x * uSize.x + vec3(0.0, position.y * uSize.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime, uSeed, uK; ${NOISE}
      void main() { float y = vUv.y, t = uTime * 1.1 + uSeed * 3.0, x = (vUv.x - 0.5) * 2.0;
        float sway = (fbm(vec2(uSeed * 5.0 + 1.0, y * 1.3 - t * 0.8)) - 0.47) * 1.5 * y * y; x += sway + (fbm(vec2(x * 1.7 + uSeed, y * 2.6 - t * 1.5)) - 0.47) * 1.1 * smoothstep(0.0, 0.7, y);
        // (several pointed tongues side by side, the middle ones tallest, each rising and falling)
        float k = -1.0; for (int i = -3; i <= 3; i++) { float n = float(i), own = h(vec2(n, uSeed)), at = n * 0.2 + (own - 0.5) * 0.12, tall = (1.0 - abs(n) * 0.2) * (0.62 + 0.42 * fbm(vec2(n * 7.0 + uSeed, t * 0.75))), q = y / tall;
          float w = 0.31 * pow(max(1.0 - q, 0.0), 1.25) * (0.75 + 0.9 * q); float v = (w - abs(x - at * (1.0 - q * 0.55))) / 0.2; k = max(k, v) + 0.12 * max(0.0, min(k, v)); }
        float fine = fbm(vec2(x * 4.0 + uSeed, y * 2.8 - t * 2.4)); k += (fine - 0.5) * (0.5 + y * 1.4); k -= smoothstep(0.62, 0.98, y) * 1.6 + smoothstep(0.75, 1.0, abs(vUv.x - 0.5) * 2.0) * 1.5; k *= smoothstep(0.0, 0.05, y);
        float a = smoothstep(0.0, 0.3, k), hot = smoothstep(0.5, 2.1, k * (1.15 - y * 0.6) + (fine - 0.5) * 0.9);
        vec3 c = mix(vec3(0.8, 0.07, 0.006), vec3(1.0, 0.27, 0.02), smoothstep(0.0, 0.5, k)); c = mix(c, vec3(1.0, 0.55, 0.09), hot); c = mix(c, vec3(1.0, 0.85, 0.42), smoothstep(0.7, 1.0, hot));
        gl_FragColor = vec4(c * a * uK * (1.2 + hot * 1.6), a * uK * (0.72 + 0.28 * hot)); }`,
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

const WIDE = 1.0, TALL = 0.54, NIGHT = new URL('../../places/campfire/night.webp', import.meta.url).href;
/** The painting's own night (places/campfire/night.webp, from art/campfire.webp): its aurora, its snow and its little lights, hung
 *  round the lake, moving a little; and the lake, which gives all of it back. */
function night(map) {
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.MirroredRepeatWrapping; map.anisotropy = 4;
  const LIVE = /* glsl */ `uniform sampler2D map; uniform float uTime; ${NOISE}
    vec3 night(float a, float e) { vec2 uv = vec2(a / ${WIDE.toFixed(3)}, clamp(e / ${TALL}, 0.002, 0.998)); float past = max(abs(uv.x) - 0.5, 0.0); uv.x += sign(uv.x) * past * (uv.y * 1.3 - 0.25) + 0.5; // (turned round past its edges, and leaning, so it doesn't mirror itself)
      float sky = smoothstep(0.3, 0.42, uv.y) * smoothstep(0.98, 0.7, uv.y);
      vec2 w = vec2(fbm(vec2(a * 5.0, uTime * 0.05 + uv.y * 3.0)) - 0.48, fbm(vec2(a * 4.0 + 9.0, uTime * 0.04)) - 0.48) * sky;
      vec3 still = texture2D(map, uv).rgb, c = texture2D(map, uv + w * vec2(0.034, 0.03)).rgb; float veil = smoothstep(0.02, 0.2, max(c.r, c.g) * 1.2) * sky;
      c = mix(still, c, sky); c *= 1.0 + veil * (fbm(vec2(a * 9.0 - uTime * 0.07, uTime * 0.03 + uv.y * 2.0)) - 0.32) * 1.7; return c; }`;
  const vert = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(120, 120, 74, 72, 1, true, Math.PI - 2.1, 4.2).translate(0, 37, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { map: { value: map }, uTime: time }, vertexShader: vert,
    fragmentShader: `varying vec3 vW; ${LIVE} void main() { float a = atan(vW.x, -vW.z), e = atan((vW.y - ${LAKE.toFixed(2)}) / 120.0); vec3 c = night(a, e);
      vec2 g = vec2(a * 90.0, e * 90.0), k = floor(g); float s = h(k), tw = 0.5 + 0.5 * sin(uTime * (0.8 + s * 2.4) + s * 90.0); c += vec3(0.8, 0.88, 1.0) * step(0.965, s) * smoothstep(0.16, 0.0, length(fract(g) - 0.5 - 0.3 * (vec2(h(k + 3.1), h(k + 7.7)) - 0.5))) * tw * smoothstep(0.3, 0.5, e / ${TALL}) * 0.9;
      gl_FragColor = vec4(c * 1.75, smoothstep(${TALL}, ${(TALL * 0.8).toFixed(3)}, e)); }` }));
  dome.position.y = LAKE; dome.renderOrder = -8; dome.frustumCulled = false;
  const lake = new THREE.Mesh(new THREE.CircleGeometry(121, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ fog: false, uniforms: { map: { value: map }, uTime: time }, vertexShader: vert,
    fragmentShader: `varying vec3 vW; ${LIVE} void main() { vec3 v = vW - cameraPosition; float d = length(v); v /= d; vec2 p = vW.xz; float near = smoothstep(70.0, 6.0, d);
      vec2 r = vec2(n(p * vec2(0.55, 1.5) + uTime * vec2(0.1, 0.32)) + 0.5 * n(p * vec2(1.7, 4.6) - uTime * vec2(0.2, 0.5)) - 0.75, n(p * vec2(0.4, 2.0) - uTime * vec2(0.08, 0.38)) + 0.5 * n(p * vec2(1.3, 5.7) + uTime * vec2(0.13, 0.6)) - 0.75);
      vec3 o = normalize(vec3(r.x * 0.05, 1.0, r.y * mix(0.05, 0.13, near))), f = reflect(v, o); float a = atan(f.x, -f.z), e = abs(asin(clamp(f.y, -1.0, 1.0)));
      vec3 c = (night(a, e) + night(a, e * 1.25 + 0.012) + night(a, e * 0.7)) / 3.0; float fres = mix(0.42, 0.95, pow(1.0 - clamp(-v.y, 0.0, 1.0), 5.0)); c = c * 1.75 * fres + vec3(0.004, 0.012, 0.04);
      c += vec3(0.32, 0.42, 0.9) * smoothstep(0.42, 0.75, r.x + r.y * 0.6) * 0.1 * (0.3 + near);
      c += vec3(1.0, 0.42, 0.1) * exp(-p.x * p.x * 0.06) * smoothstep(-26.0, -9.0, p.y) * smoothstep(0.1, 0.6, r.y + 0.2) * 0.35; gl_FragColor = vec4(c, 1.0); }` }));
  lake.position.y = LAKE; lake.frustumCulled = false;
  return [dome, lake];
}

/** One burnt log: black, split into scales, with the fire looking out from between them. */
const charred = () => new THREE.ShaderMaterial({ uniforms: { uTime: time },
  vertexShader: 'varying vec3 vP, vN; varying vec2 vUv; void main() { vUv = uv; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP, vN; varying vec2 vUv; uniform float uTime; ${NOISE}
    void main() { vec2 p = vec2(atan(vN.x, vN.z) * 2.2, vP.y * 17.0 + length(vP.xz) * 9.0), i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 o = vec2(float(x), float(y)), q = o + vec2(h(i + o), h(i + o + 7.3)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      float crack = 1.0 - smoothstep(0.0, 0.16, sqrt(b) - sqrt(a)), low = smoothstep(0.62, 0.05, vP.y), breathe = 0.65 + 0.35 * sin(uTime * 1.7 + n(vP.xz * 9.0) * 12.0); float inward = clamp(-dot(normalize(vP.xz + 1e-4), normalize(vN.xz + 1e-4)) * 0.6 + 0.5, 0.0, 1.0);
      vec3 c = mix(vec3(0.035, 0.02, 0.015), vec3(0.15, 0.08, 0.048), n(p * 2.3) * (0.4 + 0.6 * smoothstep(0.2, 0.6, vP.y))); c += vec3(1.0, 0.36, 0.06) * (0.12 + 0.88 * inward) * 0.26; c = mix(c, c * 0.35, crack * 0.8); c += vec3(3.2, 0.72, 0.09) * crack * low * breathe * (0.35 + inward); gl_FragColor = vec4(c, 1.0); }` });

export async function createCampfire({ phone = false, dense = 1 } = {}) {
  const w = workshop({ phone, dense }), { root, add, std, mats, leaf } = w, picture = new THREE.TextureLoader().loadAsync(NIGHT);
  const shore = (x, z) => ease((-z - 6.6 - Math.abs(x) * 0.12 + (fbm(x * 0.35, 5) - 0.5) * 2.2) / 3.4);
  const mossy = (x, z) => ease((fbm(x * 0.8 + 4, z * 0.8) - 0.4) * 6) * ease((Math.hypot(x, z) - 1.15) / 0.5);
  w.land({ paths: [[[0.3, 15], [-0.2, 10], [0.1, 6.5], [0, 4.4]]], width: 0.7, clear: [[0, 0, 4.9]], size: 50, soil: '#6b5038', moss: '#59692c', deep: '#33451f', litter: '#7a5836', pathColor: '#6b523a', rise: 1.1, rough: 0.5, seed: 21,
    shape: (x, z, y) => lerp(y * ease((Math.hypot(x, z) - 4.4) / 3) + 0.018 * (fbm(x * 2.6, z * 2.6) - 0.5) * ease((Math.hypot(x, z) - 1) / 0.5), LAKE - 1.6, shore(x, z)),
    tint: (x, z, d, c) => { const r = Math.hypot(x, z), k = ease((5.4 - r + (fbm(x * 1.3, z * 1.3) - 0.5) * 1.6) / 1.5); c.lerp(new THREE.Color('#5a4532'), k * 0.9); c.lerp(new THREE.Color('#6f8a34'), mossy(x, z) * 0.85); c.lerp(new THREE.Color('#1c1512'), ease((1.02 - r) / 0.4) * 0.85); c.lerp(new THREE.Color('#2b3346'), ease(shore(x, z) * 3) * 0.75); } });

  // ---- the fire: stones, logs leaning together, a bed of coals ---------------------------------------------------------------
  {
    const r = rng(5), ring = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + r.in(-0.06, 0.06), d = r.in(0.75, 0.83); ring.push([Math.sin(a) * d, Math.cos(a) * d, r.in(0.15, 0.215), 60 + i * 3]); }
    for (let i = 0; i < 11; i++) { const a = r() * TAU, d = r.in(0.98, 1.12); ring.push([Math.sin(a) * d, Math.cos(a) * d, r.in(0.05, 0.1), 160 + i * 3]); }
    w.rocks(ring, { tone: '#cdbba6', moss: 0.62 });
    const log = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r.in(-0.2, 0.2), lean = r.in(0.38, 0.52), top = V(Math.sin(a + 2.7) * 0.08, r.in(0.36, 0.56), Math.cos(a + 2.7) * 0.08), foot = V(Math.sin(a) * lean, 0.03, Math.cos(a) * lean), t = r.in(0.042, 0.068);
      log.push(taperTube([foot, foot.clone().lerp(top, 0.5).add(V(0, 0.015, 0)), top], [t, t * 0.98, t * 0.72], { seg: 12, round: 11, bump: 0.2, seed: i + 3, uvLen: 0.8 }), new THREE.CircleGeometry(t * 0.74, 10).lookAt(top.clone().sub(foot)).translate(top.x, top.y, top.z));
    }
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, l = 0.36; log.push(taperTube([V(Math.sin(a) * l, 0.07, Math.cos(a) * l), V(0, 0.09 + i * 0.02, 0), V(-Math.sin(a) * l, 0.07, -Math.cos(a) * l)], [0.05, 0.055, 0.045], { seg: 10, round: 9, bump: 0.2, seed: i + 30, uvLen: 0.8 })); }
    add(w.join(log), charred(), { cast: false, get: false });
  }
  const coals = add(new THREE.CircleGeometry(0.66, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE} void main() { float l = length(vP) / 0.66, c = fbm(vP * 17.0), g = smoothstep(0.4, 0.68, c + 0.13 * sin(uTime * 1.3 + c * 20.0)) * (1.0 - l * l); gl_FragColor = vec4(vec3(0.05, 0.03, 0.025) + vec3(3.0, 0.62, 0.07) * g, smoothstep(1.0, 0.75, l)); }` }), { at: [0, 0.05, 0], cast: false, get: false, order: 1 });
  const sizes = [[1.0, 1.24, 1, 0.82], [0.66, 0.92, 4.4, 0.75], [0.66, 1.05, 9.2, 0.75], [0.56, 0.75, 13.1, 0.7]], fires = sizes.map(([wide, high, seed, k], i) => flames(V([0, 0.17, -0.18, 0.05, -0.08][i], 0.05, [0, 0.12, -0.05, -0.2, 0.22][i]), wide, high, seed, k));
  root.add(...fires);
  const embers = sparks(phone ? 70 : 140); root.add(embers.object);
  const fire = w.flame(V(0, 0.92, 0), { color: '#ffa45c', strength: 21, reach: 16, size: 3.0, halo: 0.15, haloColor: '#ff7a2a', shadow: !phone });
  fire.light.shadow.radius = 5; fire.light.decay = 1.7;
  // (light that finds its way round to the near side of the stones and the people)
  const round = new THREE.PointLight('#ff9a58', 3.4, 9, 1.6); round.position.set(0, 1.5, 2.1); root.add(round);
  root.add(Object.assign(glow(V(0, 0.4, 0), 1.3, '#ff8a38', 0.16)));

  // ---- two old trees with wisteria, lanterns in them, spruces by the lake --------------------------------------------------------
  const oak = leaf('spray', '#6f8240', { glow: 1.3 }), dusk = leaf('spray', '#4d6654', { glow: 1 }), warm = leaf('spray', '#93934a', { glow: 1.4 });
  w.oldTree(31, [[-5.9, -0.2, -2.4], [-5.95, 1.3, -2.5], [-5.5, 2.7, -2.5], [-4.5, 3.75, -2.4], [-3.0, 4.35, -2.3], [-1.6, 4.4, -2.2]], [0.58, 0.44, 0.34, 0.22, 0.12, 0.05], { roots: 9, leaves: oak, size: 0.34, color: '#a99c8a', moss: 0.85, limbs: [[0.4, [-1.7, 1.8, 0.5], 0.17], [0.55, [0.6, 1.5, 0.9], 0.11], [0.75, [0.9, -0.35, 0.7], 0.06]],
    clumps: [[-7.1, 4.9, -2.0, 1.5, 420], [-5.4, 4.9, -2.1, 1.35, 420], [-4.0, 4.8, -2.1, 1.1, 340], [-2.7, 4.8, -2.1, 0.8, 230], [-1.7, 4.65, -2.0, 0.55, 120], [-3.4, 3.75, -1.7, 0.55, 110]] });
  w.oldTree(43, [[5.7, -0.2, -2.2], [5.9, 1.4, -2.4], [5.5, 2.8, -2.5], [4.5, 3.6, -2.4], [3.2, 3.8, -2.3], [2.3, 3.7, -2.2]], [0.54, 0.42, 0.32, 0.19, 0.1, 0.04], { roots: 9, leaves: warm, size: 0.32, color: '#a99c8a', moss: 1.0, limbs: [[0.36, [1.5, 1.9, -0.2], 0.16], [0.55, [-0.2, 1.6, 0.6], 0.1]],
    clumps: [[7.0, 4.8, -2.3, 1.4, 400], [5.5, 4.7, -2.1, 1.2, 380], [4.3, 4.4, -2.2, 0.95, 290], [3.1, 4.25, -2.1, 0.7, 180], [2.4, 4.0, -2.1, 0.45, 90]] });
  w.wisteria([[-5.0, 3.95, -1.7, 0.85], [-4.4, 3.95, -1.75, 1.05], [-3.9, 3.90, -1.8, 0.70], [-3.2, 4.05, -1.75, 0.95], [-2.6, 4.10, -1.8, 0.70], [-2.0, 4.10, -1.9, 0.55], [-5.7, 3.75, -1.5, 0.90], [-6.4, 3.95, -1.4, 1.00], [5.2, 3.75, -1.7, 0.90], [4.6, 3.70, -1.75, 1.05], [4.1, 3.65, -1.8, 0.65], [3.4, 3.60, -1.8, 0.80], [2.7, 3.50, -1.85, 0.50], [6.0, 3.65, -1.5, 1.00], [6.7, 3.85, -1.5, 0.80]]);
  const lamp = w.lantern([3.75, 2.22, -2.3], { scale: 1.9, hang: 0.85, strength: 5, reach: 6, gold: true });
  const small = [[-3.7, 2.75, -2.15, 1.1, 1.0], [-2.3, 3.2, -2.1, 0.9, 0.85], [2.65, 2.75, -2.1, 0.95, 0.65], [-4.9, 2.3, -1.9, 1.2, 1.4]].map(([x, y, z, scale, hang], i) => w.lantern([x, y, z], { scale, hang, gold: true, light: i === 3 && !phone, strength: 2.4, reach: 5 }));
  const near = w.crook(-4.9, 2.7, 1.2, { side: 1, scale: 1.2, strength: 3, reach: 4 });
  w.climb(77, [[-5.75, 0.05, -1.95], [-5.6, 0.7, -2.02], [-5.75, 1.4, -2.05], [-5.45, 2.2, -2.1], [-5.1, 2.9, -2.1]], [0.35, 0.1, 1], { color: '#5f7d35', spread: 0.2, size: 0.12, every: 0.03 });
  w.climb(78, [[5.4, 0.05, -1.8], [5.6, 0.8, -1.98], [5.5, 1.6, -2.02], [5.35, 2.4, -2.1]], [-0.35, 0.1, 1], { color: '#6d8a3a', spread: 0.2, size: 0.12, every: 0.03 });
  // (nothing stands between the eye and the fire, however far it goes round: together/fireside.js keeps it in this wedge)
  const open = (x, z) => shore(x, z) > 0.02 || (z > -1.5 && Math.abs(Math.atan2(x, z)) < 1.2) || Math.hypot(x, z) < 6.6 || Math.abs(x) < 4.6;
  w.woods({ seed: 51, count: 46, tries: 4000, from: 7, to: 22, apart: 2.1, size: [0.6, 0.95], avoid: open, mix: [['oak', dusk, 5], ['oak', oak, 2], ['young', dusk, 2], ['young', warm, 1]] });
  {
    const r = rng(63), list = [];
    for (let i = 0; i < 400 && list.length < (phone ? 60 : 110); i++) { const side = r() < 0.5 ? -1 : 1, x = side * r.in(3.2, 30), z = r.in(-26, -5.5), a = Math.abs(Math.atan2(x, -z)); if (a < 0.42 || list.some((q) => Math.hypot(q[0] - x, q[2] - z) < 1.1)) continue; const h = r.in(2.2, 4.4) * (0.55 + Math.min(1.25, (a - 0.3) * 1.5)); list.push([x, -0.75, z, h]); }
    for (const [x, z, h] of [[-2.6, -8.9, 1.15], [-2.0, -9.3, 0.8], [2.2, -9.0, 1.0], [2.9, -8.6, 1.5], [3.5, -9.0, 1.2], [1.6, -9.6, 0.7], [-3.4, -8.6, 1.5], [-1.2, -9.7, 0.6]]) list.push([x, -0.8, z, h]);
    root.add(spruces(list));
  }
  for (const [x, z, s, m] of [[-5.4, 0.2, 0.85, oak], [-5.0, -4.2, 0.95, dusk], [5.5, 0.5, 0.8, warm], [5.0, -4.1, 0.95, dusk], [-3.3, -6.1, 0.6, dusk], [3.5, -6.2, 0.65, dusk], [-6.4, 1.8, 1, dusk], [6.5, 2, 1, oak]]) w.tree('bush', x, z, { leaves: m, scale: s, seed: Math.round(x * 3 + 30), cast: false });
  w.rocks([[-4.9, -3.2, 0.5, 3], [4.7, -3.3, 0.55, 9], [5.0, 2.2, 0.42, 13], [-2.2, -6.3, 0.4, 17], [1.6, -6.7, 0.5, 19], [0.2, -7.2, 0.3, 23], [4.4, -5.6, 0.5, 27], [-5.0, 2.2, 0.45, 29], [2.6, 5.4, 0.34, 33], [-2.7, 5.2, 0.3, 37]], { tone: '#b5ada6', moss: 0.85 });
  // flat stones round the hearth, and the path that leads to it
  w.flags([-1.0, 1.0, 1.75, 9], (x, z, j) => Math.abs(x - 0.12 * Math.sin(z * 1.3)) < 0.62 + j * 0.3, { step: 0.66, size: [0.24, 0.31], seed: 41, lift: 0.004, tone: '#b9b8a0' });
  w.flags([-1.7, 1.7, -1.7, 1.7], (x, z, j) => { const r = Math.hypot(x, z); return r > 1.3 && r < 1.68 && j > -0.25; }, { step: 0.45, size: [0.19, 0.26], seed: 47, lift: 0.01, tone: '#bdb79f' });
  w.ferns([[-5.0, 0.0, 0.9], [-4.8, -2.4, 0.95], [-4.7, 3.4, 0.9], [5.0, -0.9, 0.9], [4.8, 2.8, 0.95], [5.3, 3.6, 0.8], [-3.9, -5.0, 0.7], [3.9, -5.2, 0.7], [-1.0, -6.3, 0.5], [2.6, -6.2, 0.55], [-3.6, 5.0, 0.8], [3.5, 5.2, 0.85], [-4.3, 1.6, 0.7], [4.6, 0.8, 0.75]], '#7a9a48');
  w.beds([[-4.6, 0.7, 'violet'], [-4.4, -3.4, 'lilac'], [4.7, 1.5, 'violet'], [4.4, -3.6, 'violet'], [-5.0, 2.9, 'lilac'], [5.0, 2.3, 'lilac'], [-2.9, -5.5, 'violet'], [2.7, -5.6, 'lilac'], [-3.3, 4.4, 'violet'], [3.2, 4.6, 'violet'], [-2.3, 5.7, 'lilac'], [2.2, 6.0, 'violet'], [-1.3, -5.9, 'violet'], [1.1, -6.1, 'lilac'], [-4.2, 2.3, 'violet'], [4.3, 3.3, 'lilac']], '#6c8a45');
  w.grass({ count: 6000, from: 1.7, reach: 12, color: '#6b8040', size: [0.03, 0.085], gap: -1, avoid: (x, z) => { const r = Math.hypot(x, z); return shore(x, z) > 0.12 || (r < 5.2 && mossy(x, z) < 0.4) || (Math.abs(x) < 0.75 && z > 0) || r < 1.7; } });
  w.fallen(17, 420, (q) => { const a = q() * TAU, d = 1.05 + Math.sqrt(q()) * 4.4; return [Math.sin(a) * d, 0.016, Math.cos(a) * d]; }, warm, [0.05, 0.11], ['#d98a3f', '#b8642c', '#c9a04c', '#8c5a32', '#a8482a']);
  w.fallen(19, 160, (q) => [q.in(-5.5, 5.5), 0.018, q.in(-3.4, 0.5)], w.bloom?.('lilac') ?? warm, [0.025, 0.045], ['#ffffff', '#e2cff5']);
  toadstools(w, [[-4.35, 0.0, 3.1, 1.5], [-4.2, 0.0, 3.28, 1.0], [-4.52, 0.0, 3.3, 0.8], [4.5, 0.0, -1.5, 1.3], [4.36, 0.0, -1.32, 0.85], [-1.35, 0.03, -6.15, 1.2]]);

  // ---- what people left by the fire; it draws back when more of them come (company) -----------------------------------------------
  const left = plankChair(w, { seed: 1 }), right = plankChair(w, { seed: 2, cushion: '#6a4318' }), plum = plumSeat(w), log = stump(w), song = guitar(w), ground = w.lantern([0, 0.0, 0], { scale: 1.15, gold: true, light: false });
  right.add(song); song.position.set(0.5, 0.02, 0.0); song.rotation.set(-0.2, 0.25, -0.12); left.scale.setScalar(1.12); right.scale.setScalar(1.12); log.add(ground.group); ground.group.position.set(0.5, 0, 0.05);
  root.add(left, right, plum, log);
  let wide = 2.6, deep = 2, wideNow = 0, deepNow = 0;
  const place = (o, x, z, extra = 0) => { o.position.set(x, 0, z); o.rotation.y = Math.atan2(-x, -z) + extra; };

  // ---- the lake, the far shore, the night ------------------------------------------------------------------------------------------
  const moon = V(6.4, 5.0, -13);
  w.sky({ top: '#060b2c', mid: '#0a1240', low: '#0d1a55', ground: '#0a0f26', stars: 1.0, milky: 0.4 });
  const [dome, lake] = night(await picture); root.add(dome, lake);
  { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(128, 128, (g) => { g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(64, 64, 40, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(50, 54, 39, 0, TAU); g.fill(); }), color: new THREE.Color('#fff0cc').multiplyScalar(2.2), transparent: true, depthWrite: false, fog: false })), at = moon.clone().normalize().multiplyScalar(100); c.position.copy(at); c.scale.setScalar(7); const h = glow(at, 26, '#8fa8ff', 0.3); c.renderOrder = h.renderOrder = -6; root.add(h, c); }
  w.mist([[-9, 0.1, -14, 11], [8, 0.0, -16, 12], [0, -0.5, -24, 20], [-7.5, 0.6, -6, 7], [8, 0.6, -6, 7]], '#6a74d0', 0.1);
  w.dust([[-5.5, 0.3, -5.5], [5.5, 2.8, 4.5]], { count: 110, color: '#ffd98a', size: 0.022, drift: 0.5 });
  w.dust([[-6, 0.2, -7], [6, 2.0, -2.5]], { count: 40, color: '#c8ff9a', size: 0.03, drift: 0.7, seed: 23 });
  w.sunlight({ from: [6.4, 7.0, -10], color: '#8b9dff', strength: 2.3, reach: 8, at: [0, 0, 0], size: 1024 });
  w.soft({ sky: '#4b5fc4', earth: '#5a3a26', strength: 1.0, fill: '#8a90e0', fillStrength: 0.55, from: [-1, 5, 9] });
  w.finish();
  for (const o of root.children) if (o.isSprite && o.userData.base) { o.userData.base *= 0.62; o.material.opacity = o.userData.base; }
  // (only what stands by the fire throws a shadow: the rest would be drawn again for every side of the light, and never seen)
  const ball = new THREE.Sphere(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !o.castShadow) return; o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (Math.hypot(ball.center.x, ball.center.z) + ball.radius > 7.5 && o.parent === root) o.castShadow = false; });
  if (phone) root.traverse((o) => { if (o.isDirectionalLight) o.castShadow = false; });
  let more = 0;
  const company = (x, z) => { wide = x; deep = z; if (!wideNow) { wideNow = x; deepNow = z; } };
  return {
    root, w, embers, coals, company, fog: ['#141c4a', 0.014], background: '#0a1030', exposure: 1.12, finish: { warmth: 0.05, saturation: 1.12, vignette: 0.34, strength: 0.45, radius: 1.6, bleed: 0.06 },
    /** How the light falls on Lumina's body and robes, which have a paint of their own (places/lumina.js). */
    lit: { sun: V(6.4, 7.0, -10).normalize(), sunColor: new THREE.Color('#8b9dff').multiplyScalar(0.7), sky: new THREE.Color('#4a58a8'), lamp: V(0, 0.95, 0), lampColor: new THREE.Color('#ffa462').multiplyScalar(2.9) },
    /** The fire leaps for a moment (somebody cheered, somebody sat down). */
    leap() { more = 1; },
    setView: (px) => { w.setView(px); embers.uniforms.uPx.value = px; },
    update(dt) {
      more = Math.max(0, more - dt * 0.55); embers.uniforms.uMore.value = more;
      const t = time.value, k = calm ? 1 : 1 + 0.07 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 17.7), go = Math.min(1, dt * 1.6);
      fire.bright = k * (1 + more * 0.3); round.intensity = 3.4 * fire.bright;
      fires.forEach((f, i) => { f.material.uniforms.uSize.value.y = sizes[i][1] * (1 + more * 0.35); });
      wideNow += ((wide || 2.6) - wideNow) * go; deepNow += ((deep || 2) - deepNow) * go;
      place(left, -(wideNow + 1.05), -deepNow * 0.62 - 0.5); place(right, wideNow + 0.95, -deepNow * 0.62 - 0.5); place(plum, -(wideNow + 1.3), deepNow * 0.25 + 0.4, -0.2); place(log, wideNow + 1.1, deepNow * 0.25 + 0.35, -0.3);
      lamp.group.rotation.z = calm ? 0 : Math.sin(t * 0.7) * 0.02; small.forEach((l, i) => { l.group.rotation.z = calm ? 0 : Math.sin(t * 0.8 + i * 2) * 0.03; });
      w.update(dt); near.flame.bright = 1;
    },
  };
}
