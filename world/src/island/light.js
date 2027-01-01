// The island's light, shared by everything on it: one set of numbers for the sky, the sun, the soft light, the mist and
// the lamps, and the few lines of shader that use them. `mood` eases those numbers toward the hour of the place you are
// near (moods.js). The three.js lights beside them light Lumina, familiars and friends the same way.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, ease, lerp, time } from '../places/kit.js';
import { MOODS } from './moods.js';
import { at, PLACES } from './plan.js';

const V3 = () => ({ value: new THREE.Vector3() }), C3 = () => ({ value: new THREE.Color() }), F = (x = 0) => ({ value: x });
export const U = {
  uTime: time, uSunDir: V3(), uSunC: C3(), uUpC: C3(), uEarthC: C3(), uFillC: C3(), uFillDir: V3(), uLamps: F(1),
  uTop: C3(), uMid: C3(), uLow: C3(), uUnder: C3(), uGlow: C3(), uFogC: C3(), uFog: { value: new THREE.Vector4(0.004, 0.05, 6, 0) },
  uCloudC: C3(), uCloudK: F(0.5), uStars: F(), uMilky: F(), uMoon: V3(), uMoonK: F(), uDeep: C3(), uShallow: C3(), uWalker: { value: new THREE.Vector4(0, -99, 0, 0) }, uEye: V3(),
};

/** The lines every fragment shader here begins with. Colours are light, not paint: linear, and as bright as they like. */
export const SHADE = /* glsl */ `
#include <common>
#include <packing>
uniform float uTime, uLamps, uCloudK, uStars, uMilky, uMoonK; uniform vec3 uSunDir, uSunC, uUpC, uEarthC, uFillC, uFillDir, uTop, uMid, uLow, uUnder, uGlow, uFogC, uCloudC, uMoon, uDeep, uShallow; uniform vec4 uFog, uWalker;
vec3 skyBase(vec3 d) {
  float y = d.y;
  vec3 c = y < 0.0 ? mix(uLow, uUnder, smoothstep(0.0, -0.3, y)) : mix(mix(uLow, uMid, smoothstep(0.0, 0.24, y)), uTop, smoothstep(0.12, 0.68, y));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uGlow * (pow(s, 48.0) * 0.5 + pow(s, 7.0) * 0.26);
}
/** Mist: thicker low down, thinner as you climb, and the colour of the sky it hangs in. */
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float l = length(v); vec3 d = v / max(l, 0.001);
  float a = uFog.y * v.y, thin = exp(-uFog.y * max(cameraPosition.y - uFog.z, 0.0)) * (abs(a) < 0.001 ? 1.0 : (1.0 - exp(-clamp(a, -30.0, 30.0))) / a);
  float k = l * uFog.x * mix(0.07, 1.0, clamp(thin, 0.0, 1.4)); k = 1.0 - exp(-k * k - k * 0.35);
  float s = pow(max(dot(d, uSunDir), 0.0), 6.0);
  vec3 f = mix(uFogC + uGlow * s * 0.35, skyBase(normalize(vec3(d.x, max(d.y, 0.015), d.z))), smoothstep(60.0, 420.0, l));
  return mix(c, f, clamp(k, 0.0, 1.0));
}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
  uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
  uniform bool receiveShadow;
  float shadeTap(sampler2DShadow m, vec3 q, float r) {
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, s = 0.0;
    for (int i = 0; i < 6; i++) { float a = float(i) * 2.3999632 + n, l = sqrt((float(i) + 0.5) / 6.0) * r; s += texture(m, vec3(q.xy + vec2(cos(a), sin(a)) * l, q.z)); }
    return s / 6.0;
  }
  /** How much of the sun reaches a spot: a fine map close by, a wide one beyond it, and past that the open sky. */
  float sunAt(vec3 p, vec3 n) {
    if (!receiveShadow) return 1.0;
    vec4 a = directionalShadowMatrix[0] * vec4(p + n * 0.025, 1.0); vec2 e = abs(a.xy - 0.5); float k = smoothstep(0.42, 0.49, max(e.x, e.y));
    float s = 1.0;
    if (k < 1.0) s = shadeTap(directionalShadowMap[0], vec3(a.xy, min(a.z, 1.0) - 0.0011), 0.0011);
    if (k > 0.0) { vec4 b = directionalShadowMatrix[1] * vec4(p + n * 0.16, 1.0); vec2 f = abs(b.xy - 0.5); float o = smoothstep(0.4, 0.49, max(f.x, f.y));
      float w = o < 1.0 ? shadeTap(directionalShadowMap[1], vec3(b.xy, min(b.z, 1.0) - 0.0016), 0.0013) : 1.0; s = mix(s, mix(w, 1.0, o), k); }
    return s;
  }
#else
  float sunAt(vec3 p, vec3 n) { return 1.0; }
#endif
/** Paint in this light. n: the way it faces; open: 1 under the open sky, 0 shut in; lamp: what the lamps give; thru: how
 *  much sun a leaf lets through; gloss: 0 dull, 1 wet. */
vec3 lit(vec3 paint, vec3 n, vec3 p, float open, vec3 lamp, float thru, float gloss) {
  vec3 v = normalize(cameraPosition - p); float s = sunAt(p, n) * smoothstep(-0.1, 0.35, open + 0.12), nl = dot(n, uSunDir);
  vec3 c = uSunC * (max(nl, 0.0) * s) + mix(uEarthC, uUpC, n.y * 0.5 + 0.5) * open * open + uFillC * (max(dot(n, uFillDir), 0.0) * open) + lamp * uLamps;
  c += uSunC * (thru * pow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 3.0) * mix(0.25, 1.0, s));
  c *= paint;
  if (gloss > 0.01) { vec3 h = normalize(uSunDir + v); float e = exp2(3.0 + gloss * 7.0); c += uSunC * (s * gloss * 0.5 * pow(max(dot(n, h), 0.0), e) * (e + 2.0) * 0.12) + skyBase(reflect(-v, n)) * (gloss * gloss * open * (0.04 + 0.5 * pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 5.0))); }
  return c;
}
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
/** A thinning screen, for things that come and go: throws away more of the picture as k falls from 1 to 0. */
void fade(float k) { if (k < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > k) discard; }
`;
export const FIELD = /* glsl */ `
#include <common>
// (uEye is where the picture is taken from, also while a shadow is being drawn)
uniform float uTime; uniform vec4 uWalker; uniform vec3 uEye;
/** Wind: slow gusts over the island, and the small shake of a leaf. k: how freely the thing moves, metres. */
vec3 wind(vec3 p, float k) {
  float gust = 0.55 + 0.45 * sin(uTime * 0.5 + p.x * 0.11 + p.z * 0.07) * sin(uTime * 0.23 + p.z * 0.05);
  return vec3(sin(uTime * 1.7 + p.x * 1.9 + p.y * 1.3) + 0.8 * gust, sin(uTime * 2.1 + p.z * 1.7) * 0.35, cos(uTime * 1.4 + p.z * 1.8 + p.y)) * (k * gust);
}
`;
// A pixel that a triangle covers only in part takes its colour and light from inside the triangle (`centroid`). Taken at the pixel's
// middle, beyond the edge, a small leaf's colour runs far below black or above white, and leaves specks. Where things are (vP) and
// how a picture lies on them (vU, vQ, vW) stay as they were: their slopes are measured from pixel to pixel.
const within = (glsl) => glsl.replace(/(flat )?varying (\w+) ([^;]+);/g, (all, flat, type, names) => {
  if (flat) return all;
  const own = names.split(',').map((n) => n.trim()), slopes = own.filter((n) => /^v[PQUW]$/.test(n)), rest = own.filter((n) => !slopes.includes(n));
  return [slopes.length && `varying ${type} ${slopes.join(', ')};`, rest.length && `centroid varying ${type} ${rest.join(', ')};`].filter(Boolean).join(' ');
});
/** A paint for the island. `fragment` gives its colour to gl_FragColor and ends with air(colour, place). */
export function paint({ uniforms = {}, vertex, fragment, ...o }) {
  return new THREE.ShaderMaterial({ lights: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...uniforms }, vertexShader: FIELD + within(vertex), fragmentShader: SHADE + within(fragment), ...o });
}
/**
 * For a paint whose own light and dark is raised a little, so that its grain and joints catch the sun. `slope`: how much the
 * height changes over one pixel, across and down. `stride`: a pixel's step on a picture of `size` texels, but never less than
 * about one texel (`k` says how many times longer it is), or a close look would show the picture's squares.
 */
export const RAISED = /* glsl */ `
vec3 raised(vec3 n, vec3 p, vec2 slope, float k) { vec3 px = dFdx(p), py = dFdy(p), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); vec3 r = abs(det) * n - sign(det) * (slope.x * r1 + slope.y * r2) * k; return dot(r, r) > 0.0 ? normalize(r) : n; }
vec2 stride(vec2 d, float size, out float k) { k = max(1.0, 1.3 / max(length(d) * size, 1e-4)); return d * k; }`;
/** The same shape for the shadow's picture: only its outline matters. */
export const outline = ({ uniforms = {}, vertex, fragment = 'void main() { gl_FragColor = vec4(1.0); }', ...o }) => new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: FIELD + vertex, fragmentShader: fragment, ...o });

// ---- the hour --------------------------------------------------------------------------------------------------------------------
const lin = (c) => new THREE.Color(c);
/** A mood as plain numbers, so two can be mixed. */
const flat = (m) => {
  const n = [], c = (x, k = 1) => { const q = lin(x); n.push(q.r * k, q.g * k, q.b * k); }, d = (a) => { const q = new THREE.Vector3(...a).normalize(); n.push(q.x, q.y, q.z); }, P = Math.PI;
  m.sky.forEach((x) => c(x)); c(m.cloud[0]); n.push(m.cloud[1], m.stars ?? 0, m.milky ?? 0); d(m.sun); c(m.key[0], m.key[1] / P); c(m.up[0], m.up[2] / P); c(m.up[1], m.up[2] / P); c(m.fill[0], m.fill[1] / P); d(m.fill.slice(2));
  c(m.fog[0]); n.push(m.fog[1]); c(m.glow); n.push(m.lamps); c(m.sea[0]); c(m.sea[1]); n.push(m.bright); d(m.moon ?? [0.4, 0.2, -1]); n.push(m.moon ? 1 : 0);
  return Float32Array.from(n);
};
const LIST = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, flat(m)]));
export const WHERE = Object.entries(PLACES).map(([id, p]) => { const [x, z] = at(...p.pin); return { id, x, z, y: p.y, r: Math.max(p.core[0], p.core[1]) + 3 }; });

export function createLight(scene, { phone = false, size = phone ? 1024 : 2048 } = {}) {
  const now = LIST.garden.slice(), want = now.slice(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  // (the first is fine and close; the second is wide, is drawn seldom, and gives no light of its own)
  const near = new THREE.DirectionalLight('#fff', 1), wide = new THREE.DirectionalLight('#fff', 0), fill = new THREE.DirectionalLight('#fff', 1), hemi = new THREE.HemisphereLight('#fff', '#fff', 1);
  for (const [l, half] of [[near, 11], [wide, 62]]) {
    l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0009; l.shadow.normalBias = 0.03; l.shadow.radius = 2.2;
    Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half > 20 ? 260 : 90 });
    l.userData.half = half; l.shadow.autoUpdate = false; scene.add(l, l.target);
  }
  scene.add(fill, fill.target, hemi);
  scene.fog = new THREE.FogExp2('#ffffff', 0.004);
  const read = () => {
    const n = now; let i = 0;
    const c = (u) => { u.value.setRGB(n[i], n[i + 1], n[i + 2]); i += 3; }, f = (u) => { u.value = n[i++]; }, d = (u) => { u.value.set(n[i], n[i + 1], n[i + 2]).normalize(); i += 3; };
    c(U.uTop); c(U.uMid); c(U.uLow); c(U.uUnder); c(U.uCloudC); f(U.uCloudK); f(U.uStars); f(U.uMilky); d(U.uSunDir); c(U.uSunC); c(U.uUpC); c(U.uEarthC); c(U.uFillC); d(U.uFillDir); c(U.uFogC); U.uFog.value.x = n[i++] * light.haze; c(U.uGlow); f(U.uLamps); c(U.uDeep); c(U.uShallow);
    light.bright = n[i++]; d(U.uMoon); f(U.uMoonK);
    // (the sun never lies so low that a shadow runs the length of the island)
    if (U.uSunDir.value.y < 0.3) { U.uSunDir.value.y = 0.3; U.uSunDir.value.normalize(); }
    near.color.copy(U.uSunC.value).multiplyScalar(Math.PI); fill.color.copy(U.uFillC.value).multiplyScalar(Math.PI); fill.position.copy(U.uFillDir.value);
    hemi.color.copy(U.uUpC.value).multiplyScalar(Math.PI); hemi.groundColor.copy(U.uEarthC.value).multiplyScalar(Math.PI);
    scene.fog.color.copy(U.uFogC.value); scene.fog.density = U.uFog.value.x * 1.1;
  };
  let wideAt = null, wideSun = new THREE.Vector3(), turn = 0;
  const aim = (l, at, dir) => {
    // the map's grid stays put on the ground as you move, so shadow edges do not crawl
    const half = l.userData.half, texel = (half * 2) / size, far = half > 20 ? 120 : 45;
    m.lookAt(dir, q.set(0, 0, 0), up); const inv = m.clone().invert(), p = at.clone().applyMatrix4(inv);
    p.x = Math.round(p.x / texel) * texel; p.y = Math.round(p.y / texel) * texel; p.applyMatrix4(m);
    l.target.position.copy(p); l.position.copy(p).addScaledVector(dir, far); l.target.updateMatrixWorld(); l.updateMatrixWorld(); l.shadow.needsUpdate = true;
  };
  const light = {
    near, wide, fill, hemi, bright: 1, haze: 1, place: null, k: 0, /** The Night of Lanterns: the same night everywhere. */ night: false,
    /** Whether the shadows have been drawn yet: until then nothing in this paint can be. */
    get drawn() { return !!(near.shadow.map && wide.shadow.map); },
    /** Where you are decides the hour. `quick`: at once, not over a few seconds. */
    mood(at, high, dt, quick = false) {
      let best = null, k = 0;
      for (const w of WHERE) { const d = Math.hypot(at.x - w.x, at.z - w.z), e = ease((w.r + 11 - d) / 12); if (e > k) { k = e; best = w; } }
      k *= ease((30 - high) / 14);
      light.place = best && k > 0.02 ? best.id : null; light.k = k;
      const a = light.night ? LIST.lanterns : LIST.garden, b = best && !light.night ? LIST[best.id] : a, t = quick ? 1 : 1 - Math.exp(-dt / 1.1);
      light.haze = 1 - 0.55 * ease((high - 4) / 14);   // (from the air you look over the mist, not through it)
      for (let i = 0; i < now.length; i++) { want[i] = lerp(a[i], b[i], k); now[i] = lerp(now[i], want[i], t); }
      read();
    },
    /** Moves the shadows with you. `spread`: how much ground the fine map must hold (more as you climb). */
    follow(at, spread = 11) {
      const dir = U.uSunDir.value, half = clamp(spread, 11, 34);
      if (Math.abs(half - near.userData.half) > near.userData.half * 0.12) { near.userData.half = half; Object.assign(near.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); near.shadow.camera.updateProjectionMatrix(); }
      if (!phone || turn++ % 3 === 0) aim(near, at, dir);
      if (!wideAt || wideAt.distanceToSquared(at) > 64 || wideSun.dot(dir) < 0.9996) { wideAt = (wideAt ?? new THREE.Vector3()).copy(at); wideSun.copy(dir); aim(wide, at, dir); }
    },
  };
  read();
  return light;
}
