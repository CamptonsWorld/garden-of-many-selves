// Where a den can stand, and the hour, the season and the weather over it. The plot itself is always the same flat
// round of ground (PLOT metres across from the middle), so a den can move from a wood to a cloud and stay as it was.
import { Build, clamp, ease, fbm, mix, paint, rng, sheet, TAU, THREE, time, V, waterLight } from './build.js';
import { canvasTexture, Cards, growTree, leafMaterial, leafTexture, paints } from '../places/kit.js';

export const PLOT = 9.4;
/** How big the garden is: [id, name, coins, metres from the middle to its edge]. */
export const PLOTS = [['snug', 'A snug garden', 0, PLOT], ['wide', 'A wide garden', 80, 13.5], ['great', 'A great garden', 160, 18]];
export const plotOf = (id) => (PLOTS.find(([x]) => x === id) ?? PLOTS[0])[3];
export const LANDS = [['wood', 'A clearing in the wood', 0], ['meadow', 'A hilltop meadow', 0], ['cove', 'A quiet cove', 60], ['lake', 'An island on a lake', 60], ['dunes', 'Among the dunes', 80], ['clouds', 'An isle in the clouds', 120], ['orchard', 'A blossom orchard', 70], ['peaks', 'High among the peaks', 90], ['reef', 'Under the sea', 140], ['moon', 'On the moon', 160]];
export const SEASONS = [['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']];
export const HOURS = [['now', 'As it is now', 0], ['dawn', 'Dawn', 0], ['day', 'Day', 0], ['gold', 'Golden hour', 0], ['dusk', 'Dusk', 0], ['night', 'Night', 0], ['aurora', 'Northern lights', 40], ['rose', 'A rose sky', 20], ['mist', 'A misty morning', 15], ['deep', 'A sky full of stars', 30]];
export const WEATHERS = [['clear', 'Clear', 0], ['petals', 'Petals', 0], ['leaves', 'Falling leaves', 0], ['fireflies', 'Fireflies', 0], ['rain', 'Soft rain', 0], ['snow', 'Snow', 0], ['stars', 'Falling stars', 30], ['seeds', 'Dandelion seeds', 10], ['bubbles', 'Bubbles', 20], ['lanterns', 'Floating lanterns', 40]];

/** Each hour's light. sun: where from; lamps: how much the lamps and their halos show. */
const LIGHT = {
  dawn: { top: '#7f9fd0', mid: '#eeb7b4', low: '#ffe0b0', sun: [-0.8, 0.42, 0.5], c: '#ffc794', k: 2.3, sky: '#e2d3ec', earth: '#8f7f68', amb: 1.25, fog: '#eccabf', lamps: 0.55, cloud: 0.5, stars: 0.1 },
  day: { top: '#4f93d4', mid: '#a3d0ea', low: '#e6f1e2', sun: [0.55, 0.95, 0.6], c: '#fff0cc', k: 2.9, sky: '#d6e8f6', earth: '#8a8a5c', amb: 1.45, fog: '#cfe3e2', lamps: 0.22, cloud: 0.75, stars: 0 },
  gold: { top: '#6b93c8', mid: '#f3c6a2', low: '#ffdcae', sun: [0.85, 0.42, 0.52], c: '#ffb45a', k: 3.1, sky: '#ecd9c6', earth: '#8c7850', amb: 1.2, fog: '#f0cdb0', lamps: 0.6, cloud: 0.6, stars: 0 },
  dusk: { top: '#34397c', mid: '#98639c', low: '#f3a184', sun: [-0.86, 0.3, 0.42], c: '#ff9a78', k: 1.5, sky: '#a99ad2', earth: '#5b4a58', amb: 1.05, fog: '#b0819c', lamps: 1, cloud: 0.5, stars: 0.45 },
  night: { top: '#0b1438', mid: '#1f3364', low: '#46608f', sun: [-0.45, 0.8, 0.5], c: '#a9c1ff', k: 1.25, sky: '#7186c4', earth: '#2f3450', amb: 0.95, fog: '#33497c', lamps: 1.25, cloud: 0.22, stars: 1, moon: 1 },
  aurora: { top: '#071028', mid: '#113248', low: '#2f6266', sun: [-0.45, 0.8, 0.5], c: '#a6e6e4', k: 1.1, sky: '#64a3ac', earth: '#2b3a48', amb: 0.95, fog: '#255060', lamps: 1.25, cloud: 0.05, stars: 1, moon: 0.7, aurora: 1 },
  rose: { top: '#8f7fc8', mid: '#f0a6b8', low: '#ffd2bc', sun: [0.7, 0.4, 0.6], c: '#ffb3a8', k: 2.5, sky: '#f2cfe0', earth: '#8a6a70', amb: 1.25, fog: '#f0bcc4', lamps: 0.7, cloud: 0.9, stars: 0.12 },
  mist: { top: '#b9c8cc', mid: '#d5dcd8', low: '#ece8dc', sun: [-0.6, 0.5, 0.6], c: '#fff0d4', k: 1.5, sky: '#e4ecec', earth: '#94988a', amb: 1.9, fog: '#dbe0da', lamps: 0.7, cloud: 0.2, stars: 0, thick: 3.2 },
  deep: { top: '#060a24', mid: '#14204e', low: '#3a3a72', sun: [-0.45, 0.8, 0.5], c: '#b4b8ff', k: 1.15, sky: '#6a74bc', earth: '#2b2c4c', amb: 1, fog: '#2a2f62', lamps: 1.3, cloud: 0, stars: 1.9, moon: 0, way: 1 },
};
/** The visitor's own hour, for "As it is now". */
export const hourNow = (h = new Date().getHours()) => (h < 5 || h >= 21 ? 'night' : h < 9 ? 'dawn' : h < 16 ? 'day' : h < 19 ? 'gold' : 'dusk');
export const lightFor = (hour) => LIGHT[hour === 'now' ? hourNow() : hour] ?? LIGHT.gold;

const TONES = {
  spring: { grass: '#86a83e', deep: '#5d8434', tips: '#b9d060', leaves: ['#9cc055', '#f3bccb', '#b4cf6c', '#f9dbe2'], bush: '#86ab4a', far: '#7d9a62' },
  summer: { grass: '#6f9436', deep: '#456d2b', tips: '#a5bd4c', leaves: ['#5f8a3a', '#7a9e42', '#4d7a38', '#88a84a'], bush: '#5d8838', far: '#5f8058' },
  autumn: { grass: '#b9a84c', deep: '#94813c', tips: '#dcc066', leaves: ['#d98a36', '#c4532e', '#e8b548', '#b8763a'], bush: '#b98a3c', far: '#a07c50' },
  winter: { grass: '#e9eff4', deep: '#c3d0dc', tips: '#f7fafc', leaves: ['#dfe8ee', '#c9d8e0', '#eef4f7', '#bccdd4'], bush: '#d9e4ea', far: '#a9bac6' },
};

// ---- the sky ---------------------------------------------------------------------------------------------------------------
function makeSky() {
  const u = { uTime: time, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: V() }, glow: { value: new THREE.Color() }, stars: { value: 0 }, cloud: { value: 0.5 }, moon: { value: 0 }, aurora: { value: 0 }, way: { value: 0 }, earth: { value: 0 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform vec3 top, mid, low, sun, glow; uniform float uTime, stars, cloud, moon, aurora, way, earth;
      float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float f(vec2 p) { float a = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { a += n(p) * k; p = p * 2.03 + 7.1; k *= 0.5; } return a; }
      void main() { vec3 d = normalize(vD); float y = max(d.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.24, y + 0.03 * (n(d.xz * 5.0) - 0.5))); c = mix(c, top, smoothstep(0.14, 0.75, y));
        float s = max(dot(d, normalize(sun)), 0.0);
        c += glow * (0.55 * pow(s, 6.0) * (1.0 - moon * 0.7) + 0.35 * pow(s, 40.0));
        if (stars > 0.01) { vec2 q = vec2(atan(d.x, d.z) * 40.0, d.y * 62.0); vec2 i = floor(q), g = fract(q) - 0.5; float r = h(i), z = h(i + 9.3);
          vec2 o = vec2(h(i + 3.1), h(i + 5.7)) * 0.6 - 0.3; float t = 0.6 + 0.4 * sin(uTime * (0.6 + z * 2.0) + r * 40.0);
          c += step(0.72, r) * smoothstep(0.13 * z + 0.03, 0.0, length((g - o) * vec2(max(0.25, sqrt(1.0 - d.y * d.y)), 1.0))) * t * stars * smoothstep(0.02, 0.3, y) * mix(vec3(1.0, 0.9, 0.7), vec3(0.8, 0.9, 1.0), z) * 1.5; }
        if (way > 0.01) { float b = dot(d, normalize(vec3(0.55, 0.42, 0.72))), g = exp(-b * b * 14.0) * smoothstep(0.02, 0.35, y); float w = f(d.xz * 5.0 + d.y * 7.0); c += way * g * (0.55 * smoothstep(0.35, 0.8, w) * vec3(0.72, 0.66, 1.0) + 0.3 * smoothstep(0.55, 0.85, f(d.zx * 9.0 + 3.0)) * vec3(1.0, 0.8, 0.72)); }
        if (earth > 0.01) { vec3 E = normalize(vec3(-0.34, 0.4, -0.86)); float a = acos(clamp(dot(d, E), -1.0, 1.0)); if (a < 0.15) { vec3 q = (d - E * cos(a)) / 0.15; float l = f(q.xy * 2.3 + vec2(uTime * 0.004 + 4.0, q.z)), w = f(q.xy * 3.6 + vec2(uTime * 0.01, 9.0)); vec3 k = mix(vec3(0.1, 0.32, 0.66), vec3(0.28, 0.5, 0.26), smoothstep(0.5, 0.56, l)); k = mix(k, vec3(1.0), smoothstep(0.52, 0.7, w) * 0.85); c = mix(c, k * (0.25 + 1.1 * smoothstep(-0.9, 0.7, dot(q, vec3(0.7, 0.6, 0.0)))), smoothstep(0.15, 0.146, a)); } c += vec3(0.25, 0.45, 0.9) * 0.4 * exp(-max(0.0, a - 0.14) * 26.0) * step(0.146, a); }
        if (moon > 0.01) { float a = acos(clamp(dot(d, normalize(sun)), -1.0, 1.0)); vec3 M = vec3(1.0, 0.97, 0.88) * (0.86 + 0.18 * n(d.xy * 60.0)); c = mix(c, M * 1.7, smoothstep(0.062, 0.056, a) * moon); c += glow * 0.3 * exp(-a * 7.0) * moon; }
        else { float a = acos(clamp(dot(d, normalize(sun)), -1.0, 1.0)); c += glow * 1.6 * smoothstep(0.075, 0.05, a); }
        if (cloud > 0.01) { vec2 p = d.xz / (d.y + 0.22) * 1.5 + uTime * 0.006; float k = f(p + f(p * 1.7) * 0.6), e = f(p + normalize(sun).xz * 0.12 + f(p * 1.7) * 0.6);
          float a = smoothstep(0.5, 0.74, k) * cloud * smoothstep(0.0, 0.22, y); vec3 w = mix(mix(mid, low, 0.5) * 0.92 + 0.12, glow * 0.6 + 0.62, clamp((k - e) * 6.0 + 0.5, 0.0, 1.0)); c = mix(c, w, a * (1.0 - 0.55 * moon)); }
        if (aurora > 0.01) { float a = atan(d.x, -d.z); for (int i = 0; i < 3; i++) { float j = float(i), w = a * 2.2 + j * 1.7 + 0.8 * sin(a * 1.6 + uTime * 0.07 + j), base = 0.1 + 0.09 * j + 0.05 * sin(w * 1.4 + uTime * 0.1);
            float v = (d.y - base) * (2.6 - j * 0.4), k = smoothstep(0.0, 0.06, v) * exp(-max(v, 0.0) * 2.6) * (0.45 + 0.55 * n(vec2(a * 26.0 + uTime * 0.25 + j * 9.0, v * 1.2 + j))) * (0.5 + 0.5 * n(vec2(a * 3.0 - uTime * 0.06, j)));
            c += aurora * k * mix(vec3(0.25, 1.0, 0.62), vec3(0.62, 0.4, 1.0), clamp(v * 1.3 + 0.12 * j, 0.0, 1.0)) * 0.95; } }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 28), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.raycast = () => {};
  return { mesh, u };
}

// ---- what falls or drifts ----------------------------------------------------------------------------------------------------
const FALL = {
  petals: { n: 260, size: 0.075, speed: 0.42, wind: 0.5, shape: 1, colors: ['#f9c6d4', '#fbe3e8', '#f3a9c0'], add: false },
  leaves: { n: 170, size: 0.13, speed: 0.55, wind: 0.6, shape: 1, colors: ['#d98a36', '#c4532e', '#e8b548'], add: false },
  snow: { n: 750, size: 0.05, speed: 0.6, wind: 0.3, shape: 0, colors: ['#ffffff', '#eaf2fa'], add: false },
  rain: { n: 900, size: 0.24, speed: 8, wind: 0.05, shape: 2, colors: ['#cfe2f2'], add: false },
  fireflies: { n: 90, size: 0.12, speed: 0, wind: 0.7, shape: 3, colors: ['#ffe58a', '#e8f08a'], add: true },
  stars: { n: 26, size: 0.5, speed: 5, wind: 0, shape: 4, colors: ['#fff2c0', '#cfe0ff'], add: true },
  seeds: { n: 120, size: 0.15, speed: -0.14, wind: 1.1, shape: 5, colors: ['#ffffff', '#fbf6e4'], add: false },
  bubbles: { n: 110, size: 0.22, speed: -0.3, wind: 0.5, shape: 6, colors: ['#d8f0ff', '#ffdcf0', '#e6ffdc'], add: true },
  lanterns: { n: 42, size: 0.42, speed: -0.24, wind: 0.5, shape: 7, colors: ['#ffb45c', '#ffc97a', '#ff9f6a'], add: true },
};
function makeWeather(kind, few) {
  const f = FALL[kind];
  if (!f) return null;
  const n = Math.round(f.n * (few ? 0.55 : 1)), r = rng(5), p = [], q = [], c = [], t = new THREE.Color(), far = kind === 'stars' ? 40 : 13, high = kind === 'stars' ? 26 : kind === 'lanterns' ? 15 : kind === 'fireflies' ? 2.6 : 9;
  for (let i = 0; i < n; i++) { const a = r() * TAU, d = far * Math.sqrt(kind === 'stars' ? 0.35 + 0.65 * r() : r()); p.push(Math.cos(a) * d, r() * high + (kind === 'fireflies' ? 0.25 : 0), Math.sin(a) * d); q.push(r(), r(), r()); t.set(r.pick(f.colors)); c.push(t.r, t.g, t.b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const uView = { value: 800 };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true, blending: f.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTime: time, uView, uLit: { value: 1 } },
    vertexShader: `attribute vec3 rnd; uniform float uTime, uView; varying vec3 vC; varying float vK, vA; void main() { vC = color; vec3 p = position; float t = uTime, H = ${high.toFixed(1)};
      ${kind === 'stars' ? 'float k = fract(t * (0.05 + rnd.x * 0.05) + rnd.y); p += vec3(-14.0, -10.0, 0.0) * k; p.y += 6.0; vK = smoothstep(0.0, 0.05, k) * smoothstep(0.16, 0.08, k);'
    : kind === 'fireflies' ? 'float a = t * (0.2 + rnd.x * 0.3) + rnd.y * 40.0; p += vec3(sin(a), 0.5 * sin(a * 1.3), cos(a * 0.8)) * 0.8; vK = pow(0.5 + 0.5 * sin(t * (0.8 + rnd.x) + rnd.z * 30.0), 3.0);'
      : `p.y = mod(p.y - t * ${f.speed.toFixed(2)} * (0.7 + 0.6 * rnd.x), H); p.x += sin(t * (0.5 + rnd.y) + rnd.z * 20.0) * ${f.wind.toFixed(2)}; p.z += cos(t * (0.4 + rnd.z) + rnd.y * 20.0) * ${f.wind.toFixed(2)}; vK = smoothstep(H, H * 0.86, p.y) * smoothstep(0.0, 0.25, p.y);`}
      vA = rnd.z * 6.3 + t * (rnd.x - 0.5) * 3.0; vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(${f.size.toFixed(3)} * (0.6 + 0.8 * rnd.x) * uView / -v.z, 1.0, 90.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec3 vC; varying float vK, vA; uniform float uLit; void main() { vec2 q = gl_PointCoord - 0.5; float a;
      ${[ 'a = smoothstep(0.5, 0.1, length(q)) * 0.9;',
    'float s = sin(vA), k = cos(vA); q = mat2(k, -s, s, k) * q; q.x *= 1.0 + 1.3 * abs(sin(vA * 1.7)); a = smoothstep(0.02, -0.03, length(vec2(q.x * 1.7, q.y)) - 0.42 * (1.0 - 0.3 * q.y));',
    'a = smoothstep(0.035, 0.0, abs(q.x)) * smoothstep(0.5, 0.2, abs(q.y)) * 0.42;',
    'float d = length(q) * 2.0; a = pow(max(0.0, 1.0 - d), 2.4) * 1.4;',
    'vec2 w = mat2(0.814, 0.581, -0.581, 0.814) * q; a = smoothstep(0.03, 0.0, abs(w.y)) * smoothstep(-0.5, 0.45, -w.x) * smoothstep(0.5, 0.44, abs(w.x));',
    'float l = length(q - vec2(0.0, -0.12)), t = atan(q.y + 0.12, q.x); a = smoothstep(0.34, 0.1, l) * (0.35 + 0.65 * step(0.45, fract(t * 2.55))) * 0.8 + smoothstep(0.03, 0.0, abs(q.x)) * step(0.0, q.y + 0.12) * step(q.y, 0.34) * 0.8;',
    'float l = length(q) * 2.0; a = smoothstep(0.7, 0.96, l) * smoothstep(1.0, 0.96, l) * 0.5 + smoothstep(0.2, 0.0, length(q - vec2(-0.16, -0.18))) * 0.6;',
    'vec2 k = vec2(q.x / (0.17 + 0.05 * (0.5 - q.y)), q.y / 0.26); float s = smoothstep(1.05, 0.8, max(abs(k.x), abs(k.y))); a = s * (0.55 + 0.6 * smoothstep(-0.6, 1.0, k.y)) + 0.35 * pow(max(0.0, 1.0 - length(q) * 2.0), 2.0);'][f.shape]}
      gl_FragColor = vec4(vC * ${f.add ? '1.7' : 'uLit'}, a * vK); }` });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false; o.raycast = () => {}; o.userData.view = uView; o.userData.lit = m.uniforms.uLit;
  return o;
}

// ---- the far line: a painted row of trees, hills or dunes that stands at the end of the land -----------------------------------
function farLine(kind, tones, L) {
  const tint = (c, k) => `#${mix(c, L.fog, k).getHexString()}`;
  const t = canvasTexture(2048, 256, (g, w, h) => {
    const r = rng(11), wave = (x, k, s) => Math.sin((x / w) * TAU * k + s);
    const ridge = (base, rise, c, bumps, seed) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, base - rise * (0.5 + 0.3 * wave(x, 3, seed) + 0.2 * wave(x, 7, seed * 2)) - bumps * Math.abs(wave(x, 64, seed)) * (0.6 + 0.4 * wave(x, 9, seed))); g.lineTo(w, h); g.fillStyle = c; g.fill(); };
    if (kind === 'wood') { ridge(150, 60, tint(tones.far, 0.72), 26, 1); ridge(178, 50, tint(tones.far, 0.52), 34, 4); ridge(212, 40, tint(tones.far, 0.3), 40, 7); for (let i = 0; i < 260; i++) { const x = r() * w, y = r.in(130, 235), s = r.in(10, 26); g.globalAlpha = 0.16; g.fillStyle = tint(r.pick(tones.leaves), 0.45); g.beginPath(); g.ellipse(x, y, s, s * 0.7, 0, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    else if (kind === 'dunes') { ridge(170, 70, tint('#e0b27c', 0.6), 0, 2); ridge(205, 60, tint('#d69f66', 0.4), 0, 5); }
    else { ridge(120, 90, tint(kind === 'lake' ? '#6f86a8' : '#7f9ab0', 0.66), 0, 2); ridge(165, 70, tint(tones.far, 0.56), 0, 5); ridge(206, 44, tint(tones.far, 0.36), kind === 'lake' ? 16 : 5, 8); }
  });
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(74, 74, kind === 'meadow' ? 27 : 17, 72, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false }));
  m.position.y = kind === 'meadow' ? 1 : kind === 'lake' || kind === 'cove' ? 4.2 : 5; m.raycast = () => {}; m.renderOrder = -9;
  return m;
}

// ---- the lands ---------------------------------------------------------------------------------------------------------------
// (`r` here is counted as if the garden were the snug one: a bigger garden pushes the land outward)
const flat = (r, a = PLOT + 0.6, b = 6) => ease(clamp((r - a) / b));
let GROW = 0;
const CRATERS = [[-16, -9, 4.2], [14, -15, 5.5], [19, 4, 3.4], [-19, 9, 3.8], [6, 21, 3.2], [-7, -23, 4.6], [-29, -12, 6], [30, -22, 7], [1, -34, 6.5]];
const HEIGHT = {
  wood: (x, z, r) => flat(r) * (1.6 * (fbm(x * 0.06 + 3, z * 0.06) - 0.38) + 0.025 * (r - 10)),
  meadow: (x, z, r) => flat(r, PLOT + 1, 22) * (-0.16 * (r - 10) + 7 * (fbm(x * 0.03 + 9, z * 0.03) - 0.42)),
  cove: (x, z, r) => { const sea = clamp((-z * 0.8 - x * 0.6 - 6.5) / 9), up = clamp((z * 0.8 + x * 0.6 - 3) / 16); return flat(r, PLOT, 7) * (-2.4 * ease(sea) + 5.5 * ease(up) * (0.45 + fbm(x * 0.09, z * 0.09 + 4)) + 0.4 * (fbm(x * 0.2, z * 0.2) - 0.5)); },
  lake: (x, z, r) => -2.2 * ease(clamp((r - PLOT - 0.3 - 1.2 * (fbm(x * 0.2 + 2, z * 0.2) - 0.5)) / 5)),
  dunes: (x, z, r) => flat(r, PLOT + 0.5, 14) * (4.2 * Math.abs(Math.sin((x * 0.6 + z) * 0.07 + 2.2 * fbm(x * 0.03, z * 0.03))) - 0.6 + 1.2 * fbm(x * 0.07, z * 0.07)),
  orchard: (x, z, r) => flat(r, PLOT + 1, 12) * (1.1 * (fbm(x * 0.05 + 3, z * 0.05) - 0.42) + 0.02 * (r - 10)),
  peaks: (x, z, r) => { const back = clamp((-z * 0.9 + Math.abs(x) * 0.35 - 4) / 14), down = clamp((z * 0.9 + Math.abs(x) * 0.5 - 6) / 16); return flat(r, PLOT + 0.4, 9) * (3.2 * ease(back) * (0.35 + fbm(x * 0.07 + 5, z * 0.07)) - 7 * ease(down) * (0.6 + 0.6 * fbm(x * 0.08, z * 0.08)) + 0.7 * (fbm(x * 0.25, z * 0.25) - 0.5)); },
  reef: (x, z, r) => flat(r, PLOT + 0.4, 12) * (2.6 * (fbm(x * 0.07 + 2, z * 0.07) - 0.34) + 0.9 * (fbm(x * 0.25, z * 0.25 + 7) - 0.5)),
  moon: (x, z, r) => { let y = 1.4 * (fbm(x * 0.05 + 11, z * 0.05) - 0.45); for (const [a, b, R] of CRATERS) { const k = Math.hypot(x - a * (1 + (r > 0 ? GROW / 16 : 0)), z - b * (1 + GROW / 16)) / R; if (k < 1.5) y += R * 0.26 * (k < 1 ? k * k * 1.35 - 1 : 0.35 * Math.pow(1 - (k - 1) / 0.5, 2)); } return flat(r, PLOT + 0.3, 5) * y; },
  clouds: (x, z, r) => { const e = PLOT + 0.7 + 1.5 * (fbm(Math.atan2(x, z) * 1.4 + 5, 2) - 0.4); return r > e ? -3.6 * Math.pow(clamp((r - e) / 1.6), 0.6) : 0.0; },
};
const GROUND = { cove: ['#e6d3a6', '#cdb488', '#f3e6c4'], dunes: ['#e2b57e', '#c98f5e', '#f0d09c'], reef: ['#d8cfa4', '#a9b49a', '#efe6c4'], moon: ['#b9b6b4', '#8f8d92', '#d6d2cc'] };

/** Two places have a sky of their own: under the sea the light comes down green and dim, and the moon is always dark above. */
function lightIn(land, hour) {
  const L = lightFor(hour), to = (a, b, k) => `#${mix(a, b, k).getHexString()}`, night = L.lamps > 0.9;
  if (land === 'reef') return { ...L, top: to(L.top, night ? '#0a2a4a' : '#3fa0b4', 0.8), mid: to(L.mid, night ? '#0f3a54' : '#4fb4bc', 0.82), low: to(L.low, night ? '#14485c' : '#3a8f9c', 0.85), fog: to(L.fog, night ? '#103e52' : '#4aa6b0', 0.85), c: to(L.c, '#bff4ea', 0.6), sky: to(L.sky, '#8fe0e4', 0.55), earth: to(L.earth, '#3a7a80', 0.5), k: L.k * 0.75, cloud: 0, stars: 0, moon: 0, aurora: 0, way: 0, lamps: Math.max(0.6, L.lamps) };
  if (land === 'moon') return { ...L, top: '#05060f', mid: '#0b0d1e', low: '#191c34', fog: '#1a1d33', c: night ? '#b9c6ff' : '#fff4e0', k: night ? 1.5 : 2.8, sky: '#7f86b8', earth: '#4a4a5c', amb: 0.9, cloud: 0, stars: 1.4, moon: 0, lamps: 1.15, thick: 1, way: L.way ?? 0.6 };
  return L;
}
let farRock = null;
const farStone = () => (farRock ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false }));
let grassPaint = null, soil = null;
/** Builds the land: { root, ground(x, z), tick, dispose, light }. `few` for a phone. */
export function makeLand({ land = 'wood', season = 'summer', hour = 'gold', weather = 'clear', plot = 'snug', grass = '' }, few = false) {
  const P = plotOf(plot), grow = GROW = P - PLOT, sea = land === 'reef', bare = land === 'dunes' || land === 'moon' || sea;
  const root = new THREE.Group(), L = lightIn(land, hour), T = { ...(TONES[season] ?? TONES.summer), ...(land === 'orchard' && (season === 'spring' || season === 'summer') ? { leaves: ['#f6c3d2', '#fbe3ea', '#f0a9c0', '#f9d3de'] } : {}), ...(grass ? { grass, deep: `#${mix(grass, '#1d2a14', 0.34).getHexString()}`, tips: `#${mix(grass, '#fff6d0', 0.34).getHexString()}` } : {}) }, r = rng(77), sandy = grass ? null : GROUND[land], own = [], high = HEIGHT[land] ?? HEIGHT.wood;
  const keep = (g) => { own.push(g); return g; };
  const ground = (x, z) => { const d = Math.hypot(x, z); GROW = grow; return d < P ? 0 : high(x, z, d - grow); };
  const G = sandy ? { grass: season === 'winter' ? '#eee8dc' : sandy[0], deep: season === 'winter' ? '#cfc8bc' : sandy[1], tips: sandy[2] } : T;

  // the ground: rings of points, finer where people are
  {
    const rings = [], reach = land === 'clouds' ? 11.8 + grow : 78;
    for (let d = 0; d < reach; d += d < 12 + grow ? 0.5 : d < 24 + grow ? 1 : 3) rings.push(d);
    rings.push(reach);
    const n = 96, pos = [], col = [], uv = [], idx = [], a = mix(G.grass, '#000', 0), b = mix(G.deep, '#000', 0), t = mix(G.tips, '#000', 0), c = new THREE.Color(), wet = mix('#8a7a58', '#000', 0), path = mix(sandy ? '#d8c29a' : season === 'winter' ? '#d6dde4' : '#a8925f', '#000', 0);
    rings.forEach((d, j) => { for (let i = 0; i <= n; i++) {
      const h = (i / n) * TAU, x = Math.sin(h) * d, z = Math.cos(h) * d, y = ground(x, z);
      pos.push(x, y, z); uv.push(x * 0.32, z * 0.32);
      const f = fbm(x * 0.35 + 2, z * 0.35), g = fbm(x * 1.3, z * 1.3 + 8);
      c.copy(a).lerp(b, ease((f - 0.42) * 2.6) * 0.75).lerp(t, ease((g - 0.52) * 3) * 0.55);
      // a worn way up to the door
      if (z > 0 && z < 40 && land !== 'moon' && !sea && !grass) c.lerp(path, 0.75 * ease(1 - Math.abs(x - 0.5 * Math.sin(z * 0.5)) / 0.85) * ease((g + 0.25) * 1.6) * ease(z / 2));
      if (y < -0.18 && (land === 'cove' || land === 'lake')) c.lerp(wet, ease((-0.18 - y) * 3) * 0.6);
      col.push(c.r, c.g, c.b);
      if (j && i < n) { const k = j * (n + 1) + i, q = k - n - 1; idx.push(q, k, k + 1, q, k + 1, q + 1); }
    } });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (!soil) { const map = paints.ground(4); soil = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, color: '#ffffff' }); soil.color.setScalar(1.35); }
    const m = new THREE.Mesh(g, soil); m.receiveShadow = true; m.name = 'ground'; root.add(m);
  }
  // grass, thin on the plot and thicker past it
  if (!bare) {
    const cards = new Cards(), c = new THREE.Color(), n = Math.round((sandy ? 420 : 3000 + grow * 260) * (few ? 0.5 : 1)), a = mix(sandy ? '#a9b06a' : T.grass, '#fff', 0), b = mix(sandy ? '#7f8a4a' : T.tips, '#fff', 0);
    for (let i = 0; i < n; i++) {
      const h = r() * TAU, d = land === 'clouds' ? (10.6 + grow) * Math.sqrt(r()) : 1.5 + (23 + grow) * r() ** 0.9, x = Math.sin(h) * d, z = Math.cos(h) * d, k = fbm(x * 0.5 + 8, z * 0.5);
      if ((d < P && k < 0.5) || (sandy && d < P) || (z > 0 && Math.abs(x - 0.5 * Math.sin(z * 0.5)) < 0.8) || ground(x, z) < -0.15) continue;
      const s = (d < P ? r.in(0.09, 0.17) : r.in(0.2, 0.46)) * (season === 'winter' ? 0.75 : 1), t = r() * Math.PI;
      cards.add(V(x, ground(x, z) - 0.02, z), V(r.in(-0.05, 0.05), s, r.in(-0.05, 0.05)), V(Math.cos(t) * s * 1.5, 0, Math.sin(t) * s * 1.5), V(0, 1, 0.2).normalize(), c.copy(a).lerp(b, r()).multiplyScalar(r.in(0.75, 1.08)));
    }
    if (!grassPaint) grassPaint = leafMaterial(leafTexture('grass', 8), { sway: 0.035, glow: 1.2 });
    const m = new THREE.Mesh(keep(cards.geometry()), grassPaint); m.receiveShadow = true; m.raycast = () => {}; root.add(m);
  }
  // wild flowers in drifts, in the seasons that have them
  const b = new Build('#fff', '#fff', 31);
  if (season !== 'winter' && !sandy && !bare) for (let i = 0; i < (few ? 14 : 26); i++) {
    const h = r() * TAU, d = grow + (land === 'clouds' ? r.in(7, 9.6) : land === 'lake' ? r.in(7.5, 9.6) : r.in(8.5, 20)), cx = Math.sin(h) * d, cz = Math.cos(h) * d, key = r.pick(['daisy', 'bloom5', 'bloom6', 'full']), c = r.pick(season === 'autumn' ? ['#e8b548', '#d98a36', '#a85a8a', '#f3e6c8'] : season === 'spring' ? ['#f7bfd0', '#fffaf0', '#cbb8ea', '#f7dc6f'] : ['#fffaf0', '#e2574a', '#7a6fd0', '#f7dc6f', '#eb9db3']);
    if (cz > 0 && Math.abs(cx) < 1.6) continue;
    for (let k = 0; k < 16; k++) { const x = cx + r.in(-1.1, 1.1), z = cz + r.in(-1.1, 1.1), y = ground(x, z), s = r.in(0.13, 0.32); if (y < -0.1) continue; b.bloom(key, [x, y + s, z], r.in(0.09, 0.17), c, [r.in(-0.4, 0.4), 0.9, r.in(-0.2, 0.7)]); b.tuft([x, y - 0.02, z], s * 1.05, T.grass, { n: 1, wide: 0.5 }); }
  }
  // trees and bushes, each kind made once and stood in many places
  const scatter = (geo, mat, spots, cast = true) => { if (!spots.length) return; const m = new THREE.InstancedMesh(keep(geo), mat, spots.length), q = new THREE.Object3D(), t = new THREE.Color(); spots.forEach(([x, z, s, turn, c, dy = 0, sy = 1], i) => { q.position.set(x, ground(x, z) + dy, z); q.rotation.set(0, turn, 0); q.scale.set(s, s * sy, s); q.updateMatrix(); m.setMatrixAt(i, q.matrix); if (c) m.setColorAt(i, t.set(c)); }); m.castShadow = cast; m.receiveShadow = true; m.raycast = () => {}; m.frustumCulled = false; root.add(m); };
  const tinted = (g, c, foot) => { const k = g.attributes.color, p = g.attributes.position, t = mix(c, '#000', 0), n = p.count, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const f = foot ? 0.75 + 0.25 * fbm(p.getX(i) * 3, p.getY(i) * 2) : 1; o[i * 3] = (k ? k.getX(i) : 1) * t.r * f; o[i * 3 + 1] = (k ? k.getY(i) : 1) * t.g * f; o[i * 3 + 2] = (k ? k.getZ(i) : 1) * t.b * f; } g.setAttribute('color', new THREE.BufferAttribute(o, 3)); return g; };
  const ring = (n, near, far, gap, test = () => true) => { const out = []; for (let k = 0; k < n * 14 && out.length < n; k++) { const h = r() * TAU, d = r.in(near, far) + grow, x = Math.sin(h) * d, z = Math.cos(h) * d; if (out.some((p) => Math.hypot(p[0] - x, p[1] - z) < gap) || (z > 2 && Math.abs(x) < 3.4 + z * 0.12) || !test(x, z, d)) continue; out.push([x, z]); } return out; };
  // (tall things stand behind the home, or beyond where the eye goes as it turns round the den)
  const clear = (x, z, d) => d > (few ? 23 : 20) + grow || (z < -10 - grow && Math.abs(x) < 10.5 + grow);
  const grove = (places, sorts, tall = [0.85, 1.3]) => {
    for (const [i, o] of sorts.entries()) {
      const mine = places.filter((_, k) => k % sorts.length === i).map(([x, z]) => [x, z, r.in(...tall), r() * TAU]);
      const t = growTree(o.seed, { height: 7.5, girth: 0.24, crown: 2.7, limbs: 8, cards: few ? 260 : 430, size: 1.15, ...o });
      scatter(tinted(t.wood, o.bark ?? (season === 'winter' ? '#8d8078' : '#7a5c42'), true), paint('wood'), mine);
      scatter(tinted(t.leaves, '#ffffff'), paint('spray'), mine.map((m, k) => [...m, T.leaves[(i + k * 3) % 4]]));
    }
  };
  const bushes = (places, c) => { const k = new Build('#fff', '#fff', 9); k.puff([0, 0.5, 0], 0.9, few ? 60 : 110, '#ffffff', { size: 0.42, squash: 0.65 }); for (const { key, geo } of k.done().parts) scatter(geo, paint(key), places.map(([x, z], i) => [x, z, r.in(0.6, 1.4), r() * TAU, c ?? (i % 5 ? T.bush : T.leaves[i % 4])]), key !== 'plain'); };
  const pines = (places) => { const k = new Build('#fff', '#fff', 6), up = season === 'winter' ? '#dfe9ee' : '#3f6b46'; k.rod('wood', 0.17, 1.4, '#6a4a34', [0, -0.2, 0]); for (let i = 0; i < 7; i++) { const t = i / 6; k.lathe('plain', [[(1.6 - t * 1.28) * 1, 0.9 + t * 4.5], [(1.6 - t * 1.28) * 0.62, 1.35 + t * 4.5], [0, 2.35 + t * 4.5]], mix(up, i % 2 ? '#5d8a5a' : '#2f5540', 0.35), [0, 0, 0], null, 1, 13, 0); } for (const { key, geo } of k.done().parts) scatter(geo, paint(key), places.map(([x, z]) => [x, z, r.in(0.75, 1.35), r() * TAU])); };
  const rocks = (places, c, size = [0.4, 1.3]) => { for (let i = 0; i < 3; i++) { const k = new Build('#fff', '#fff', i); k.rock(i * 5 + 2, 1, c, [0, -0.25, 0], season === 'winter' || sandy ? 0 : 0.4, 0.8); scatter(k.done().parts[0].geo, paint('stone'), places.filter((_, j) => j % 3 === i).map(([x, z]) => [x, z, r.in(...size), r() * TAU])); } };
  const water = (y, c, R = 76) => { const k = new Build(); k.pool(R, c, y); const m = new THREE.Mesh(keep(k.done().parts[0].geo), paint('water')); m.raycast = () => {}; root.add(m); };

  if (land === 'wood') { grove(ring(few ? 36 : 62, 13.2, 38, 2.6, clear), [{ seed: 83 }, { seed: 31, crown: 3.1 }, { seed: 53, height: 8.6, lean: 0.8 }, { seed: 73, height: 9, girth: 0.17, crown: 2.1, bark: '#e6ddcf' }]); bushes(ring(few ? 16 : 34, 11.4, 24, 1.4)); rocks(ring(14, 10.8, 22, 1.6), '#a89e92', [0.3, 0.9]); }
  if (land === 'meadow') { grove(ring(9, 17, 40, 6, clear), [{ seed: 31, crown: 3.4 }, { seed: 83, crown: 3.2 }]); bushes(ring(12, 12, 30, 3)); rocks(ring(9, 11.5, 28, 3), '#b2a898', [0.3, 0.8]); }
  if (land === 'cove') { water(-0.62, '#4f9fae'); pines(ring(20, 14, 34, 2.4, (x, z, d) => clear(x, z, d) && z * 0.8 + x * 0.6 > 5)); bushes(ring(12, 12, 22, 1.8, (x, z) => z * 0.8 + x * 0.6 > 3), season === 'winter' ? null : '#8fa05a'); rocks(ring(30, 10.8, 26, 1.7, (x, z) => z * 0.8 + x * 0.6 < 4), '#a79a8c', [0.35, 1.7]); }
  if (land === 'lake') {
    water(-0.42, '#4a86a4'); const shore = ring(few ? 26 : 44, 9.6, 11.4, 0.6);
    rocks(shore.slice(0, 18), '#9a948c', [0.25, 0.6]); for (const [x, z] of shore.slice(14)) { const y = ground(x, z); for (let i = 0; i < 5; i++) b.tuft([x + r.in(-0.3, 0.3), y - 0.05, z + r.in(-0.3, 0.3)], r.in(0.7, 1.2), season === 'winter' ? '#c9bb94' : T.deep, { n: 1, wide: 0.45 }); }
    for (let i = 0; i < 26; i++) { const h = r() * TAU, d = r.in(13, 22) + grow, x = Math.sin(h) * d, z = Math.cos(h) * d; b.add('plain', new THREE.CircleGeometry(r.in(0.2, 0.42), 16, 0.3, TAU - 0.6).rotateX(-Math.PI / 2), season === 'winter' ? '#e4eef4' : '#5f8f4a', [x, -0.4, z], [0, r() * TAU, 0], 1, { foot: false }); if (i % 3 === 0 && season !== 'winter') for (let k = 0; k < 4; k++) b.bloom('bloom8', [x, -0.32, z], 0.36, '#f9d3dc', [Math.cos(k * 1.6) * 0.6, 1, Math.sin(k * 1.6) * 0.6]); }
    pines(ring(0, 60, 70, 3));
  }
  if (land === 'orchard') {
    // (blossom trees in rows, as someone planted them)
    const rows = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = i * 5.4 + (j % 2) * 1.2 + r.in(-0.4, 0.4), z = j * 5 + r.in(-0.4, 0.4), d = Math.hypot(x, z); if (d > 12.6 + grow && d < 40 && clear(x, z, d)) rows.push([x, z]); }
    grove(rows, [{ seed: 31, height: 5.2, crown: 2.7, girth: 0.2 }, { seed: 83, height: 5, crown: 2.6, girth: 0.19 }], [0.85, 1.1]); bushes(ring(few ? 8 : 14, 11.6, 22, 2)); rocks(ring(7, 11, 22, 2.6), '#b2a898', [0.25, 0.6]);
  }
  if (land === 'peaks') {
    pines(ring(few ? 20 : 34, 12, 30, 2.2, (x, z, d) => clear(x, z, d) && ground(x, z) < 6)); rocks(ring(34, 10.8, 30, 1.8), '#9d9aa0', [0.5, 2.4]);
    for (const [x, z, s, h] of [[-34, -46, 20, 30], [-4, -62, 26, 42], [32, -50, 22, 34], [56, -24, 20, 27], [-58, -16, 19, 25], [14, -48, 12, 21]]) { const k = new Build('#fff', '#fff', 5), g = new THREE.ConeGeometry(1, 1, 46, 26, true), p = g.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color(); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i) + 0.5, Z = p.getZ(i), a = Math.atan2(X, Z), ridge = 1 + (0.5 * (Math.abs(Math.sin(a * 3.5 + x + Y * 2)) - 0.4) + 0.5 * (fbm(Math.cos(a) * 3 + x, Y * 5, Math.sin(a) * 3) - 0.5)) * (1 - Y) * 0.9; p.setXYZ(i, X * ridge, Y - 0.06 * ridge, Z * ridge); const f = fbm(X * 6 + z, Y * 8, Z * 6); t.copy(mix('#7f8496', '#5f6478', f)).lerp(mix('#ffffff', '#fff', 0), ease((Y - (season === 'winter' ? 0.15 : 0.44) + (f - 0.5) * 0.5) * 6)).lerp(mix(L.fog, '#fff', 0), 0.28); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); k.add('stone', g, '#ffffff', [x, -6, z], null, [s * 1.1, h, s * 1.1], { vary: 0.06, foot: false }); const m = new THREE.Mesh(keep(k.done().parts[0].geo), farStone()); m.raycast = () => {}; root.add(m); }
  }
  if (land === 'reef') {
    const C = ['#f0857a', '#f4b86a', '#d98ad0', '#8fd0c4', '#f7d6a0', '#b08ae0'];
    rocks(ring(26, 10.8, 30, 1.8), '#8a9a94', [0.5, 2.2]);
    for (const [i, [x, z]] of ring(few ? 30 : 54, 10.4, 26, 1.1).entries()) { const y = ground(x, z) - 0.05, c = C[i % 6], s = r.in(0.7, 1.6); if (i % 4 === 0) for (let j = 0; j < 7; j++) { const h = (j / 7) * TAU, l = r.in(0.4, 0.8) * s; b.tube('plain', [[x, y, z], [x + Math.cos(h) * l * 0.5, y + l * 0.9, z + Math.sin(h) * l * 0.5], [x + Math.cos(h) * l * 0.7, y + l * 1.5, z + Math.sin(h) * l * 0.7]], [0.1 * s, 0.07 * s, 0.035 * s], c, { seg: 6, round: 6 }); } else if (i % 4 === 1) b.add('plain', new THREE.SphereGeometry(0.5 * s, 14, 8, 0, TAU, 0, Math.PI / 2), c, [x, y, z], null, [1, 0.8, 1], { vary: 0.4 }); else if (i % 4 === 2) { const f = sheet(10, 10, (u, v, q) => { const a = (u - 0.5) * 2.2, k = v * 1.3 * s; q.set(x + Math.sin(a) * k, y + Math.cos(a) * k, z + 0.1 * Math.sin(a * 7)); }); b.add('cloth', f, c, null, null, 1, { vary: 0.3, foot: false }); } else for (let j = 0; j < 5; j++) b.tuft([x + r.in(-0.3, 0.3), y, z + r.in(-0.3, 0.3)], r.in(1.2, 3), j % 2 ? '#5f9a6a' : '#8fae5a', { n: 2, wide: 0.35 }); }
    for (let i = 0; i < 9; i++) { const h = r() * TAU, d = r.in(9, 26) + grow; if (Math.cos(h) * d > 3) continue; b.add('veil', new THREE.CylinderGeometry(0.4, 2.2, 16, 12, 1, true), '#0b2229', [Math.sin(h) * d, 7, Math.cos(h) * d], [0.14, 0, 0.18], 1, { foot: false }); }
  }
  if (land === 'moon') rocks(ring(40, 10.5, 34, 1.5), '#a3a0a0', [0.25, 1.5]);
  if (land === 'dunes') { rocks(ring(16, 11, 30, 2.4), '#c08a62', [0.4, 2]); for (const [x, z] of ring(20, 10.8, 26, 1.8)) { const y = ground(x, z), h = r.in(0.8, 1.9); b.tube('plain', [[x, y - 0.1, z], [x, y + h * 0.6, z], [x, y + h, z]], [0.17, 0.18, 0.1], '#7f9a5a', { seg: 8, round: 10 }); if (h > 1.2) for (const s of [-1, 1]) b.tube('plain', [[x, y + h * 0.45, z], [x + s * 0.34, y + h * 0.5, z], [x + s * 0.36, y + h * 0.8, z]], [0.09, 0.08], '#7f9a5a', { seg: 8, round: 8 }); b.bloom('full', [x, y + h + 0.03, z], 0.2, '#f08aa0', [0, 1, 0.2]); } for (let i = 0; i < 26; i++) { const h = r() * TAU, d = r.in(10, 22) + grow, x = Math.sin(h) * d, z = Math.cos(h) * d; for (let k = 0; k < 3; k++) b.tuft([x + r.in(-0.2, 0.2), ground(x, z) - 0.02, z + r.in(-0.2, 0.2)], r.in(0.3, 0.6), '#c2b06a', { n: 1, wide: 0.9 }); } }
  if (land === 'clouds') {
    // the isle's underside, and a sea of cloud below it with other small isles standing in it
    b.lathe('stone', [[0, -9], [1.2, -7.6], [3.4, -5.4], [6.5, -3.2], [9.2, -1.4], [10.5, -0.35], [10.4, 0.0]].map(([a, y]) => [a * (1 + grow / 10.4), y]), season === 'winter' ? '#b9c2cc' : '#a2927e', null, null, 1, 40, 4, { moss: 0.2 });
    const k = new Build('#fff', '#fff', 13), g = new THREE.IcosahedronGeometry(1, 3);
    for (let i = 0; i < (few ? 120 : 210); i++) { const h = r() * TAU, d = 13 + grow + 58 * r() ** 0.8, s = r.in(1.8, 5.5) * (0.55 + d / 60); k.add('cloud', g, mix('#ffffff', L.low, r() * 0.3), [Math.sin(h) * d, -6.5 - r() * 2.2, Math.cos(h) * d], [0, r() * 3, 0], [s * 1.35, s * 0.62, s], { foot: false, vary: 0.05 }); }
    const fluff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: L.low, emissiveIntensity: 0.22 }); own.push(fluff);
    for (const { geo } of k.done().parts) { const m = new THREE.Mesh(keep(geo), fluff); m.raycast = () => {}; root.add(m); }
    for (const [x, y, z, s] of [[-20, -2.4, -22, 1.5], [24, 0.6, -26, 1.9], [30, -3, 4, 1.2], [-27, 1.6, 2, 1.1], [3, 3.6, -40, 2.2]]) { b.lathe('stone', [[0, -2.2], [0.8, -1.2], [1.7, -0.4], [1.95, 0]], '#a2927e', [x, y, z], null, s, 16, 3); b.lathe('plain', [[2.0, -0.12], [1.85, 0.12], [1, 0.26], [0, 0.3]], T.grass, [x, y, z], null, s, 24, 3); b.rod('wood', 0.09 * s, 1.1 * s, '#7a5c42', [x, y + 0.2 * s, z]); b.puff([x, y + 1.8 * s, z], 0.95 * s, 90, T.leaves[1], { size: 0.62 * s, squash: 0.8 }); }
    grove(ring(5, 7.8, 9, 3, (x, z) => z < 1), [{ seed: 83, height: 5, girth: 0.16, crown: 1.9, size: 0.8 }], [0.8, 1]);
  } else if (!['peaks', 'reef', 'moon'].includes(land)) root.add(farLine(land === 'orchard' ? 'wood' : land, T, L));
  const bits = b.done();
  for (const { key, geo } of bits.parts) { const m = new THREE.Mesh(keep(geo), paint(key)); m.receiveShadow = true; m.castShadow = key === 'wood'; m.raycast = () => {}; root.add(m); }

  // ---- the light --------------------------------------------------------------------------------------------------------------
  const sky = makeSky(), u = sky.u;
  u.top.value.set(L.top); u.mid.value.set(L.mid); u.low.value.set(L.low); u.sun.value.set(...L.sun).normalize(); u.glow.value.set(L.c); u.stars.value = L.stars; u.cloud.value = L.cloud; u.moon.value = L.moon ?? 0; u.aurora.value = L.aurora ?? 0; u.way.value = L.way ?? 0; u.earth.value = land === 'moon' ? 1 : 0;
  root.add(sky.mesh);
  const sun = new THREE.DirectionalLight(L.c, L.k), S = sun.shadow;
  sun.position.set(...L.sun).normalize().multiplyScalar(26); sun.castShadow = true; S.mapSize.setScalar(few ? 1024 : 2048);
  Object.assign(S.camera, { left: -13 - grow, right: 13 + grow, top: 13 + grow, bottom: -11 - grow, near: 4 - grow, far: 52 + grow * 1.5 }); S.bias = -0.0005; S.normalBias = 0.045; S.radius = 3;
  const amb = new THREE.HemisphereLight(L.sky, L.earth, L.amb);
  root.add(sun, sun.target, amb);
  const falling = makeWeather(weather, few);
  if (falling) { falling.userData.lit.value = clamp(0.35 + L.k * 0.28 + L.amb * 0.15); root.add(falling); }
  waterLight(mix(L.mid, L.low, 0.4), L.moon ? 0.5 : L === LIGHT.dusk ? 0.75 : 1);
  return {
    root, ground, light: L, sun, falling,
    plot: P,
    fog: [L.fog, (L.thick ?? 1) * (1 - grow * 0.03) * (land === 'reef' ? 0.03 : land === 'moon' ? 0.004 : land === 'clouds' ? 0.009 : land === 'wood' ? 0.013 : 0.0095)],
    /** For the walker (walk.js): the sun and sky as she is lit by them. */
    lit: () => ({ sun: V(...L.sun).normalize(), sunColor: new THREE.Color(L.c).multiplyScalar(L.k * 0.5), sky: new THREE.Color(L.sky).multiplyScalar(L.amb * 0.45), lamp: V(0, 2.1, -3), lampColor: new THREE.Color('#ffb870').multiplyScalar(1.4 * L.lamps) }),
    dispose() { for (const g of own) g.dispose(); sun.shadow.map?.dispose(); falling?.geometry.dispose(); root.removeFromParent(); },
  };
}
