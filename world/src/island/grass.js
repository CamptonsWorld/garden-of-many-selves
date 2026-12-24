// Grass that follows you: fine blades around your feet, and broader tufts out to where the painted ground takes over. The
// blades keep their places in the world; as you move, only the rows that fall behind are planted again ahead of you.
import * as THREE from '../../vendor/three/three.module.js';
import { rng, TAU } from '../places/kit.js';
import { paint } from './light.js';

const hash = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** One tuft: `blades` bent blades round a point. Each corner knows how far up its blade it is, and its blade's own number. */
function tuft(blades, segs, seed) {
  const r = rng(seed), pos = [], how = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU + r.in(-0.5, 0.5), d = r.in(0.15, 1), x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * TAU, tall = r.in(0.62, 1.1), k = pos.length / 3;
    for (let j = 0; j <= segs; j++) { const t = j / segs, last = j === segs; for (const s of last ? [0] : [-1, 1]) { pos.push(x, t, z); how.push(s * (1 - t * 0.45), turn, tall, a); } }
    for (let j = 0; j < segs; j++) { const i = k + j * 2; if (j < segs - 1) idx.push(i, i + 1, i + 3, i, i + 3, i + 2); else idx.push(i, i + 1, i + 2); }
  }
  return { pos, how, idx };
}
const VERTEX = /* glsl */ `attribute vec4 how, at, own; attribute vec3 tint, lamp; varying vec3 vP, vN, vC, vL; varying float vT;
  uniform float uWide, uTall, uFrom, uTo, uSpread;
  void main() {
    float far = distance(at.xyz, uEye), k = own.x * smoothstep(uTo, uTo * 0.82, far) * (uFrom > 0.0 ? smoothstep(uFrom, uFrom * 1.35, far) : 1.0);
    if (k < 0.02) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    float t = position.y, tall = uTall * how.z * k, turn = how.y + own.y; vec2 out1 = vec2(cos(how.w + own.y), sin(how.w + own.y)), across = vec2(cos(turn), sin(turn));
    vec3 p = at.xyz; p.xz += vec2(position.x * cos(own.y) - position.z * sin(own.y), position.x * sin(own.y) + position.z * cos(own.y)) * uSpread;
    // the ground leans, and so does where each blade stands on it
    p.y -= dot(p.xz - at.xz, own.zw);
    float bend = t * t; vec3 w = wind(at.xyz * vec3(1.0, 1.0, 1.0), 0.16 + 0.1 * hash1(at.xz)); vec2 lean = out1 * (0.34 * how.z) + w.xz * 0.9;
    // blades lie down where someone treads
    vec2 d = p.xz - uWalker.xz; float l = length(d), tread = smoothstep(0.62, 0.12, l) * step(abs(at.y - uWalker.y), 1.2); lean = mix(lean, d / max(l, 0.05) * 1.2, tread); float up = 1.0 - tread * 0.62;
    vec3 q = p; q.xz += lean * bend * tall + across * (how.x * uWide * min(1.0, 0.4 + k)); q.y += (t - 0.22 * bend * min(1.0, dot(lean, lean))) * tall * up - 0.03;
    vP = q; vT = t; vC = tint; vL = lamp * lamp * 4.0;
    vec3 side = vec3(across.x, 0.0, across.y), n = normalize(cross(side, vec3(lean.x * t * 2.0, 1.0, lean.y * t * 2.0))); if (dot(n, cameraPosition - q) < 0.0) n = -n;
    vN = normalize(mix(vec3(-own.z, 1.0, -own.w), n, 0.34) + side * (how.x * 0.25));
    gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
  }`.replace('void main() {', 'float hash1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n  void main() {');
const FRAGMENT = /* glsl */ `varying vec3 vP, vN, vC, vL; varying float vT;
  void main() { vec3 c = vC * mix(0.42, 1.5, vT) + vec3(0.04, 0.045, 0.0) * vT * vT;
    vec3 o = lit(c, normalize(vN), vP, 0.42 + 0.58 * vT, vL * (0.4 + 0.6 * vT), 0.42 * vT, 0.0); gl_FragColor = vec4(air(o, vP), 1.0); }`;

/** One field: `n` tufts a side, `step` metres apart. */
function field(land, { n, step, blades, segs, wide, tall, from, to, spread, seed }) {
  const N = n * n, shape = tuft(blades, segs, seed), g = new THREE.InstancedBufferGeometry(), at = new Float32Array(N * 4), own = new Float32Array(N * 4), tint = new Uint8Array(N * 4), lamp = new Uint8Array(N * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3)); g.setAttribute('how', new THREE.Float32BufferAttribute(shape.how, 4)); g.setIndex(shape.idx);
  const list = [['at', at, 4, false], ['own', own, 4, false], ['tint', tint, 4, true], ['lamp', lamp, 4, true]].map(([name, d, k, norm]) => { const a = new THREE.InstancedBufferAttribute(d, k, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
  g.instanceCount = N;
  const mat = paint({ side: THREE.DoubleSide, uniforms: { uWide: { value: wide }, uTall: { value: tall }, uFrom: { value: from }, uTo: { value: to }, uSpread: { value: spread } }, vertex: VERTEX, fragment: FRAGMENT });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true;
  let bi = NaN, bj = NaN;
  const plant = (i, j) => {
    const k = (((j % n) + n) % n) * n + (((i % n) + n) % n), x = (i + 0.1 + hash(i, j, 1) * 0.8) * step, z = (j + 0.1 + hash(i, j, 2) * 0.8) * step, thick = land.matterOf(x, z, 2), drift = land.drift(x, z);
    let s = thick * (0.72 + 0.5 * drift) > 0.12 + hash(i, j, 3) * 0.62 ? 1 : 0;
    const y = land.heightAt(x, z); if (y < 0.35) s = 0;
    const e = 0.2, sx = s ? (land.heightAt(x + e, z) - land.heightAt(x - e, z)) / (2 * e) : 0, sz = s ? (land.heightAt(x, z + e) - land.heightAt(x, z - e)) / (2 * e) : 0;
    at.set([x, y, z, 0], k * 4); own.set([s * (0.55 + 0.35 * thick + 0.5 * drift * thick + 0.2 * hash(i, j, 4)), hash(i, j, 5) * TAU, -sx, -sz], k * 4);
    if (!s) return;
    const c = land.paintOf(x, z), v = 0.86 + hash(i, j, 6) * 0.34, warm = hash(i, j, 7) * 0.16 + drift * 0.12;
    // (where the ground is bare earth the grass is still green, only paler)
    const deep = 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
    tint[k * 4] = Math.min(255, 255 * v * ((c[0] * 0.4 + deep * 0.44) * (0.78 + warm) + 0.012)); tint[k * 4 + 1] = Math.min(255, 255 * v * ((c[1] * 0.4 + deep * 0.66) * 1.14 + 0.03)); tint[k * 4 + 2] = Math.min(255, 255 * v * (c[2] * 0.4 + deep * 0.22) * 0.8);
    const m = land.lampOf(x, z); for (let q = 0; q < 3; q++) lamp[k * 4 + q] = Math.min(255, Math.sqrt(m[q] / 4) * 255);
  };
  return {
    mesh, mat,
    update(eye, high) {
      mesh.visible = high < to; if (!mesh.visible) return;
      const jump = 3, ni = Math.floor(eye.x / step / jump) * jump - (n >> 1), nj = Math.floor(eye.z / step / jump) * jump - (n >> 1);
      if (ni === bi && nj === bj) return;
      const all = !(Math.abs(ni - bi) < n && Math.abs(nj - bj) < n);
      for (let j = nj; j < nj + n; j++) for (let i = ni; i < ni + n; i++) if (all || i < bi || i >= bi + n || j < bj || j >= bj + n) plant(i, j);
      bi = ni; bj = nj; for (const a of list) a.needsUpdate = true;
    },
  };
}

/** `dense`: 1 for a good graphics card; less for a phone, with broader blades set wider apart. */
export function createGrass(land, { dense = 1 } = {}) {
  const root = new THREE.Group(), k = Math.sqrt(dense), fields = [
    field(land, { n: Math.round(100 * k), step: 0.17 / k, blades: 7, segs: 3, wide: 0.0082 / k, tall: 0.19, from: 0, to: 8.2, spread: 0.11 / k, seed: 4 }),
    field(land, { n: Math.round(136 * k), step: 0.42 / k, blades: 7, segs: 2, wide: 0.0165 / k, tall: 0.24, from: 6, to: 28, spread: 0.25 / k, seed: 9 }),
  ];
  for (const f of fields) root.add(f.mesh);
  return { root, fields, update(eye, high) { for (const f of fields) f.update(eye, high); } };
}
export async function create({ scene, land, dense }) { const g = createGrass(land, { dense }); scene.add(g.root); return { ...g, update: (camera) => { const e = camera.position; g.update(e, e.y - Math.max(0, land.heightAt(e.x, e.z))); } }; }
