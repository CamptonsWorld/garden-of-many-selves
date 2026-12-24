// What carpets a 3D place and moves in it: real grass in bent blades, flowers with petals of their own, petals coming down,
// butterflies. All of it is instanced: one shape, drawn many times, so a whole lawn is two draws.
//
// The grass keeps its place in the world, and only the rows round the eye are there: as you move, those that fall behind are
// planted again ahead of you. It bends in the wind and lies down where someone treads (`tread`). The island grows its own grass
// the same way (world/src/island/grass.js), because its light, its ground and its distances are other ones.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, ease, fbm, rng, TAU, time, V } from './kit.js';

export const hash = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Where someone's feet are: x, y, z (y -99: nobody walks here). */
export const tread = { value: new THREE.Vector4(0, -99, 0, 0) };

// ---- grass --------------------------------------------------------------------------------------------------------------------
/** One tuft: `blades` bent blades round a point. Each corner knows how far up its blade it is, and its blade's own numbers. */
export function tuft(blades, segs, seed) {
  const r = rng(seed), pos = [], how = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU + r.in(-0.5, 0.5), d = r.in(0.15, 1), x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * TAU, tall = r.in(0.62, 1.1), k = pos.length / 3;
    for (let j = 0; j <= segs; j++) { const t = j / segs, last = j === segs; for (const s of last ? [0] : [-1, 1]) { pos.push(x, t, z); how.push(s * (1 - t * 0.45), turn, tall, a); } }
    for (let j = 0; j < segs; j++) { const i = k + j * 2; if (j < segs - 1) idx.push(i, i + 1, i + 3, i, i + 3, i + 2); else idx.push(i, i + 1, i + 2); }
  }
  return { pos, how, idx };
}
/**
 * `n` tufts a side, `step` metres apart, kept round the eye. `lists`: the numbers each tuft has, four of each: [name, array type,
 * normalised]. `plant(x, z, i, j, k, ...arrays)` writes tuft k, which stands at (x, z).
 */
export function rows(material, { shape, n, step, lists, plant, jump = 3 }) {
  const N = n * n, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3));
  g.setAttribute('how', new THREE.Float32BufferAttribute(shape.how, 4));
  g.setIndex(shape.idx);
  const held = lists.map(([name, T, norm]) => { const a = new THREE.InstancedBufferAttribute(new T(N * 4), 4, !!norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }), arrays = held.map((a) => a.array);
  g.instanceCount = N;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  let bi = NaN, bj = NaN;
  return {
    mesh, mat: material,
    follow(x, z) {
      const ni = Math.floor(x / step / jump) * jump - (n >> 1), nj = Math.floor(z / step / jump) * jump - (n >> 1);
      if (ni === bi && nj === bj) return;
      const all = !(Math.abs(ni - bi) < n && Math.abs(nj - bj) < n);
      for (let j = nj; j < nj + n; j++) for (let i = ni; i < ni + n; i++) {
        if (!all && i >= bi && i < bi + n && j >= bj && j < bj + n) continue;
        plant((i + 0.1 + hash(i, j, 1) * 0.8) * step, (j + 0.1 + hash(i, j, 2) * 0.8) * step, i, j, (((j % n) + n) % n) * n + (((i % n) + n) % n), ...arrays);
      }
      bi = ni; bj = nj;
      for (const a of held) a.needsUpdate = true;
    },
  };
}

const BLADE = /* glsl */ `
  float far = distance(at.xyz, cameraPosition), k = own.x * smoothstep(uTo, uTo * 0.82, far) * (uFrom > 0.0 ? smoothstep(uFrom, uFrom * 1.35, far) : 1.0);
  if (k < 0.02) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float t = position.y, tall = uTall * how.z * k, turn = how.y + own.y; vec2 out1 = vec2(cos(how.w + own.y), sin(how.w + own.y)), across = vec2(cos(turn), sin(turn));
  vec3 q = at.xyz; q.xz += vec2(position.x * cos(own.y) - position.z * sin(own.y), position.x * sin(own.y) + position.z * cos(own.y)) * uSpread;
  q.y -= dot(q.xz - at.xz, own.zw);
  float bend = t * t; vec2 lean = out1 * (0.34 * how.z) + breeze(at.xyz) * (0.7 + 0.5 * fract(own.y * 7.0)) * uStill;
  vec2 away = q.xz - uTread.xz; float l = length(away), down = smoothstep(0.62, 0.12, l) * step(abs(at.y - uTread.y), 0.9); lean = mix(lean, away / max(l, 0.05) * 1.2, down);
  q.xz += lean * bend * tall + across * (how.x * uWide * min(1.0, 0.4 + k)); q.y += (t - 0.22 * bend * min(1.0, dot(lean, lean))) * tall * (1.0 - down * 0.62) - 0.03;
  vec3 side = vec3(across.x, 0.0, across.y), objectNormal = normalize(cross(side, vec3(lean.x * t * 2.0, 1.0, lean.y * t * 2.0))); if (dot(objectNormal, cameraPosition - q) < 0.0) objectNormal = -objectNormal;
  objectNormal = normalize(mix(vec3(-own.z, 1.0, -own.w), objectNormal, 0.34) + side * (how.x * 0.25)); vUp = t; vTint = tint.rgb;`;
const BREEZE = /* glsl */ `vec2 breeze(vec3 p) { float g = 0.5 + 0.5 * sin(uTime * 0.5 + p.x * 0.35 + p.z * 0.2), a = uTime * 1.5 + p.x * 1.1 + p.z * 0.7; return vec2(sin(a) * 0.6 + sin(a * 2.3 + 1.0) * 0.25, cos(a * 0.8) * 0.55) * (0.35 + 0.65 * g) * 0.26; }`;
/** Lights a thin thing from behind as well: `much` of the first great light comes through it. */
const through = (much) => /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
    outgoingLight += diffuseColor.rgb * directionalLights[0].color * pow(clamp(dot(normalize(-vViewPosition), directionalLights[0].direction) * 0.5 + 0.5, 0.0, 1.0), 3.0) * ${much};
  #endif
  #include <opaque_fragment>`;
const ONE_NORMAL = 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';
/** `still`: how much of the wind a blade feels. */
function bladePaint({ wide, tall, from, to, spread, still = 1 }) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: time, uTread: tread, uWide: { value: wide }, uTall: { value: tall }, uFrom: { value: from }, uTo: { value: to }, uSpread: { value: spread }, uStill: { value: still } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 how, at, own, tint; uniform float uTime, uWide, uTall, uFrom, uTo, uSpread, uStill; uniform vec4 uTread; centroid varying vec3 vTint; varying float vUp;\n${BREEZE}`)
      .replace('#include <beginnormal_vertex>', BLADE).replace('#include <begin_vertex>', 'vec3 transformed = q;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\ncentroid varying vec3 vTint; varying float vUp;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint * mix(0.42, 1.95, vUp) + vec3(0.03, 0.036, 0.0) * vUp * vUp;')
      .replace('#include <normal_fragment_begin>', ONE_NORMAL)
      .replace('#include <opaque_fragment>', through('0.3 * vUp'));
  };
  m.customProgramCacheKey = () => 'blades';
  return m;
}

/**
 * A lawn for a place. `ground(x, z)`: its height; `soil(x, z, colour)`: what it is painted; `beds`: where grass was asked for, each
 * { color, from, reach, gap, size, avoid(x, z) }; `path(x, z)`: metres from the path; `stones`: [x, z, radius] it grows round.
 */
export function lawn({ ground, soil, path, beds, stones = [], phone = false, dense = 1 }) {
  const root = new THREE.Group(), far = Math.max(...beds.map((b) => b.reach)) + 3, G = phone ? 0.3 : 0.2, half = Math.ceil(far / G), S = half * 2 + 1, high = new Float32Array(S * S), much = new Float32Array(S * S), size = new Float32Array(S * S), shade = new Float32Array(S * S * 3);
  const c = new THREE.Color(), green = beds.map((b) => new THREE.Color(b.color));
  // everything asked once on a small grid, since the place's own sums are long
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) {
    const x = (i - half) * G, z = (j - half) * G, d = Math.hypot(x, z);
    high[k] = ground(x, z);
    if (d > far) continue;
    const e = path(x, z); let best = 0, which = 0;
    beds.forEach((b, q) => { if (d < b.from - 0.1 || b.avoid?.(x, z)) return; const s = ease((e - b.gap * 0.55) / 0.95) * (1 - ease((d - b.reach) / 3)); if (s > best) { best = s; which = q; } });
    if (best) {
      const f = fbm(x * 0.75 + 3, z * 0.75, 9), n = fbm(x * 2.3, z * 2.3 + 7, 2); let tall = 0.62 + 0.75 * f + 0.25 * n, thick = best * clamp(0.42 + 1.25 * (f - 0.18));
      for (const [sx, sz, sr] of stones) { const l = Math.hypot(x - sx, z - sz) / sr; if (l < 0.8) thick = 0; else if (l < 1.7) { tall += 0.45 * (1.7 - l); thick = Math.max(thick, best * 0.9 * (1.7 - l)); } }
      much[k] = thick; size[k] = tall * (beds[which].size[1] / 0.2);
      soil(x, z, c); c.lerp(green[which], 0.62); shade.set([c.r, c.g, c.b], k * 3);
    }
  }
  const at = (list, x, z, w = 1, o = 0) => { const u = clamp(x / G + half, 0, S - 1.001), v = clamp(z / G + half, 0, S - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * S + i, q = (n) => list[n * w + o]; return (q(k) * (1 - a) + q(k + 1) * a) * (1 - b) + (q(k + S) * (1 - a) + q(k + S + 1) * a) * b; };
  const LISTS = [['at', Float32Array], ['own', Float32Array], ['tint', Uint8Array, true]];
  const plant = (x, z, i, j, k, A, O, T) => {
    const thick = Math.abs(x) < far && Math.abs(z) < far ? at(much, x, z) : 0, on = thick > 0.06 + hash(i, j, 3) * 0.44, y = at(high, x, z);
    A[k * 4] = x; A[k * 4 + 1] = y; A[k * 4 + 2] = z; O[k * 4] = 0;
    if (!on) return;
    const s = at(size, x, z), v = 0.8 + hash(i, j, 6) * 0.42, dry = hash(i, j, 7) ** 3 * 0.34;
    O[k * 4] = s * (0.55 + 0.45 * thick) * (0.8 + 0.4 * hash(i, j, 4)); O[k * 4 + 1] = hash(i, j, 5) * TAU;
    O[k * 4 + 2] = -(at(high, x + 0.2, z) - at(high, x - 0.2, z)) / 0.4; O[k * 4 + 3] = -(at(high, x, z + 0.2) - at(high, x, z - 0.2)) / 0.4;
    const cr = at(shade, x, z, 3, 0), cg = at(shade, x, z, 3, 1), cb = at(shade, x, z, 3, 2);
    T[k * 4] = Math.min(255, 255 * v * (cr * (1 - dry) + cg * 1.05 * dry)); T[k * 4 + 1] = Math.min(255, 255 * v * cg); T[k * 4 + 2] = Math.min(255, 255 * v * cb * (1 - dry * 0.5));
  };
  const k = Math.sqrt(dense) * (phone ? 0.68 : 1), wide = Math.min(far * 2, 34);
  const fields = [
    rows(bladePaint({ wide: 0.0125, tall: 0.24, from: 0, to: 7, spread: 0.1 }), { shape: tuft(phone ? 6 : 8, 3, 4), n: Math.round(98 * k), step: 0.15 / k, lists: LISTS, plant }),
    rows(bladePaint({ wide: 0.024, tall: 0.29, from: 5, to: wide, spread: 0.22 }), { shape: tuft(phone ? 5 : 7, 2, 9), n: Math.ceil(((wide * 1.1) / 0.34) * k), step: 0.34 / k, lists: LISTS, plant }),
  ];
  // (three.js's own light wants normals to be there, though each blade works out its own)
  for (const f of fields) { const g = f.mesh.geometry; g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); root.add(f.mesh); }
  return { root, /** Before each picture. */ follow(eye) { fields[0].follow(eye.x, eye.z); fields[1].follow(eye.x * 0.5, eye.z * 0.5); } };
}

/**
 * Short growth on things that are not the ground: moss on a stone's shoulders, grass out of a wall. `list`: [x, y, z, size, r, g, b,
 * nx, nz], the last two how the surface leans (its normal's x and z over its y).
 */
export function tufts(list, { tall = 0.05, wide = 0.0075, spread = 0.036, blades = 6, to = 12 } = {}) {
  const n = list.length, shape = tuft(blades, 2, 21), g = new THREE.InstancedBufferGeometry(), at = new Float32Array(n * 4), own = new Float32Array(n * 4), tint = new Uint8Array(n * 4);
  list.forEach(([x, y, z, s, cr, cg, cb, nx = 0, nz = 0], i) => { at.set([x, y, z, 0], i * 4); own.set([s, hash(i, 7, 5) * TAU, nx, nz], i * 4); tint.set([cr, cg, cb].map((v) => Math.min(255, v * 255)), i * 4); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3)); g.setAttribute('how', new THREE.Float32BufferAttribute(shape.how, 4)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(shape.pos.length), 3)); g.setIndex(shape.idx);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('own', new THREE.InstancedBufferAttribute(own, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4, true));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, bladePaint({ wide, tall, from: 0, to, spread, still: 0.25 }));
  m.frustumCulled = false; m.receiveShadow = true;
  return m;
}

// ---- flowers --------------------------------------------------------------------------------------------------------------------------
/** A flower's head, facing +z and one across: `petals` cupped petals, `round` how wide each is, and a heart. uv.y runs up a petal; the heart has uv.x 2. */
export function flowerHead(petals, round = 0.5) {
  const pos = [], uv = [], idx = [], layers = petals > 9 ? 1 : petals > 5 ? 2 : 1, w = Math.min(0.44, (1.5 / petals) * (0.8 + round * 0.9));
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU, up = layers === 2 && i % 2 ? 0.05 : 0, S = Math.sin(a), C = Math.cos(a), k = pos.length / 3;
    // (from the heart out: along, across, forward; a petal rises, spreads and turns back at its tip)
    for (const [l, x, z] of [[0.03, 0, 0.02], [0.2, -w * 0.62, 0.1], [0.19, 0, 0.055], [0.2, w * 0.62, 0.1], [0.38, -w * 0.86, 0.13], [0.38, 0, 0.085], [0.38, w * 0.86, 0.13], [0.485, -w * 0.4, 0.09], [0.5, 0, 0.06], [0.485, w * 0.4, 0.09]]) { pos.push(S * l + C * x * 0.5, C * l - S * x * 0.5, z * 0.9 + up); uv.push(x / w, l * 2); }
    for (const t of [[0, 2, 1], [0, 3, 2], [1, 2, 5], [1, 5, 4], [2, 3, 6], [2, 6, 5], [4, 5, 8], [4, 8, 7], [5, 6, 9], [5, 9, 8]]) idx.push(...t.map((q) => q + k));
  }
  const k = pos.length / 3, n = 7;
  pos.push(0, 0, 0.13); uv.push(2, 1);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pos.push(Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0.055); uv.push(2, 0); idx.push(k, k + 1 + ((i + 1) % n), k + 1 + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Paint for flower heads: from `inner` at the heart to `outer` at the tips, veined, with the light coming through. */
export function flowerPaint(inner, outer, heart, { sway = 0.012, glow = 0.35, own = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: time, uInner: { value: new THREE.Color(inner) }, uOuter: { value: new THREE.Color(outer) }, uHeart: { value: new THREE.Color(heart) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; centroid varying vec2 vPetal;\n${BREEZE}`)
      .replace('#include <project_vertex>', /* glsl */ `vPetal = uv;
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition = modelMatrix * mvPosition; mvPosition.xz += breeze(mvPosition.xyz) * ${(sway * 4).toFixed(4)}; mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInner, uOuter, uHeart; centroid varying vec2 vPetal;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      { float up = vPetal.y, x = clamp(vPetal.x, -1.0, 1.0), vein = 0.5 + 0.5 * cos(x * 15.0); vec3 petal = mix(uInner, uOuter, smoothstep(0.1, 0.95, up)); petal *= (0.86 + 0.14 * vein * (1.0 - up * 0.6)) * mix(0.62, 1.0, smoothstep(0.02, 0.42, up)) * (1.0 - 0.14 * x * x);
        diffuseColor.rgb *= vPetal.x > 1.5 ? uHeart * (0.55 + 0.6 * up) : petal; }`)
      .replace('#include <normal_fragment_begin>', ONE_NORMAL)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * ${own.toFixed(3)};${through(glow.toFixed(3))}`);
  };
  m.customProgramCacheKey = () => `petals-${sway}-${glow}-${own}`;
  return m;
}
/** Collects heads as `Cards.add` does (foot, up, across, normal, tint), and stands them all as one mesh. */
export class Heads {
  constructor() { this.list = []; }
  add(at, up, side, normal, tint) { this.list.push([at.clone().addScaledVector(up, 0.5), side.clone().normalize(), up.clone().normalize(), up.length(), tint.clone()]); }
  mesh(shape, paint) {
    const n = this.list.length, m = new THREE.InstancedMesh(shape, paint, n), M = new THREE.Matrix4(), z = V();
    this.list.forEach(([p, x, y, s, tint], i) => { z.crossVectors(x, y).normalize(); M.makeBasis(x, y, z).scale(V(s, s, s)).setPosition(p); m.setMatrixAt(i, M); m.setColorAt(i, tint); });
    m.frustumCulled = false; m.receiveShadow = true;
    return m;
  }
}

// ---- in the air ---------------------------------------------------------------------------------------------------------------------------
const instanced = (shape, lists, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3)); g.setIndex(shape.idx); for (const [name, list] of Object.entries(lists)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = n; return g; };
const flying = (mesh) => { mesh.frustumCulled = false; mesh.castShadow = false; mesh.userData.pass = true; return mesh; };
const AIR = /* glsl */ `uniform float uTime; uniform vec3 uLight, uShade; centroid varying vec3 vC; varying vec2 vQ; centroid varying float vL, vF; float h1(float x) { return fract(sin(x * 91.7) * 4373.5); }`;
const airPaint = (vertex, fragment, uniforms) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: time, ...uniforms }, vertexShader: `${AIR}\n#include <fog_pars_vertex>\n${vertex}`, fragmentShader: `${AIR}\n#include <fog_pars_fragment>\n${fragment}` });
/**
 * Petals (or small leaves) coming down inside a box ([x, y, z] low, [x, y, z] high), turning as they fall. `colors`: what they are;
 * `light` and `shade`: the hour's light on them. One that comes down right before the eye folds away, or it would be a flat
 * shape as big as a hand.
 */
export function petals(low, high, colors, { count = 60, size = 0.05, fall = 0.28, light = '#fff2dc', shade = '#8a7f9a', seed = 5, long = 1.25 } = {}) {
  const r = rng(seed), seeds = [], tones = [];
  for (let i = 0; i < count; i++) { const c = new THREE.Color(r.pick(colors)); seeds.push([r(), r(), r(), r() * TAU]); tones.push([c.r, c.g, c.b, r.in(0.65, 1.3) * size]); }
  const box = high.map((h, i) => h - low[i]), shape = { pos: [0, -0.5, 0, -0.34, -0.1, 0.09, 0.34, -0.1, 0.09, -0.26, 0.3, 0.06, 0.26, 0.3, 0.06, 0, 0.5, 0.02], idx: [0, 2, 1, 1, 2, 4, 1, 4, 3, 3, 4, 5] };
  const m = airPaint(/* glsl */ `attribute vec4 seed, tone; uniform vec3 uLow, uBox; uniform float uFall, uLong;
    void main() { float k = 0.7 + 0.6 * h1(seed.w), t = uTime * uFall * k / uBox.y + seed.y, down = fract(t), turn = floor(t); vec3 p = uLow + uBox * vec3(fract(seed.x + turn * 0.37), 1.0 - down, fract(seed.z + turn * 0.61));
      float a = uTime * (0.9 + k) + seed.w; p.x += sin(a * 0.8) * 0.28 + uTime * 0.0; p.z += cos(a * 0.62) * 0.24;
      vec3 q = position * tone.w; q.y *= uLong; float c = cos(a * 1.7), s = sin(a * 1.7), e = cos(a), f = sin(a); q = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c); q = vec3(q.x, q.y * e - q.z * f, q.y * f + q.z * e);
      vC = tone.rgb; vF = smoothstep(0.0, 0.08, down) * smoothstep(1.0, 0.93, down); vL = 0.5 + 0.5 * e; vF *= smoothstep(0.7, 1.7, length(p - cameraPosition)); vec4 mvPosition = viewMatrix * vec4(p + q * vF, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */ `void main() { gl_FragColor = vec4(vC * mix(uShade, uLight, vL), 1.0);
      #include <fog_fragment>
    }`, { uLow: { value: V(...low) }, uBox: { value: V(...box) }, uFall: { value: calm ? 0 : fall }, uLong: { value: long }, uLight: { value: new THREE.Color(light) }, uShade: { value: new THREE.Color(shade) } });
  return flying(new THREE.Mesh(instanced(shape, { seed: seeds, tone: tones }, count), m));
}
/** Butterflies, each keeping about one of `spots` ([x, y, z]), wings beating and resting. */
export function butterflies(spots, colors, { each = 1, size = 0.085, light = '#fff4dc', shade = '#9a8fae', seed = 9, roam = 0.9 } = {}) {
  const r = rng(seed), homes = [], tones = [];
  for (const [x, y, z] of spots) for (let i = 0; i < each; i++) { const c = new THREE.Color(r.pick(colors)); homes.push([x, y, z, r() * 90]); tones.push([c.r, c.g, c.b, size * r.in(0.75, 1.2)]); }
  // (a fore wing and a hind wing on each side, and a thin body: `position.z` says which side beats)
  const pos = [], idx = [], wing = (s) => { const k = pos.length / 3; for (const [x, y] of [[0, 0.06], [0.42, 0.62], [0.95, 0.72], [0.98, 0.32], [0.5, 0.02], [0.74, -0.24], [0.52, -0.62], [0.16, -0.46]]) pos.push(x * s, y, s); for (const t of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4], [0, 6, 5], [0, 7, 6]]) idx.push(...t.map((q) => q + k)); };
  wing(1); wing(-1); { const k = pos.length / 3; pos.push(-0.045, -0.42, 0, 0.045, -0.42, 0, 0.055, 0.34, 0, -0.055, 0.34, 0); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const m = airPaint(/* glsl */ `attribute vec4 home, tone; uniform float uRoam;
    vec3 way(float t, float w) { return vec3(sin(t * 0.31 + w) + 0.5 * sin(t * 0.83 + w * 2.0), 0.5 * sin(t * 0.47 + w * 1.7) + 0.22 * sin(t * 1.9 + w), cos(t * 0.27 + w * 1.3) + 0.5 * cos(t * 0.71 + w)); }
    void main() { float w = home.w, t = uTime * 0.8 + w * 3.0; vec3 p = home.xyz + way(t, w) * vec3(uRoam, 0.42, uRoam), go = way(t + 0.12, w) - way(t, w); float yaw = atan(go.x, go.z), rest = smoothstep(0.5, 0.9, sin(uTime * 0.23 + w)), beat = mix(0.25 + 1.05 * (0.5 + 0.5 * sin(uTime * (17.0 + 5.0 * h1(w)) + w)), 1.2 + 0.12 * sin(uTime * 2.0), rest);
      vec3 q = position; float s = sign(q.z), x = abs(q.x); vQ = vec2(x, q.y); vF = abs(q.z); q = vec3(s * x * cos(beat), x * sin(beat), q.y); if (vF < 0.5) q = vec3(position.x, 0.02, position.y); q *= tone.w * smoothstep(0.5, 1.1, length(p - cameraPosition));
      vL = 0.35 + 0.65 * abs(cos(beat)); vC = tone.rgb; q = vec3(q.x * cos(yaw) + q.z * sin(yaw), q.y, q.z * cos(yaw) - q.x * sin(yaw)); vec4 mvPosition = viewMatrix * vec4(p + q, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */ `void main() { float rim = smoothstep(0.62, 0.95, length(vQ - vec2(0.18, 0.1))), spot = smoothstep(0.11, 0.07, length(vQ - vec2(0.7, 0.42))); vec3 c = mix(vC, vC * 0.22, rim); c = mix(c, vec3(1.0, 0.92, 0.72), spot * 0.8); if (vF < 0.5) c = vec3(0.05, 0.035, 0.03); gl_FragColor = vec4(c * mix(uShade, uLight, vL), 1.0);
      #include <fog_fragment>
    }`, { uRoam: { value: roam }, uLight: { value: new THREE.Color(light) }, uShade: { value: new THREE.Color(shade) } });
  return flying(new THREE.Mesh(instanced({ pos, idx }, { home: homes, tone: tones }, homes.length), m));
}
