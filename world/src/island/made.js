// For what the island makes for itself in the page (the Tree of Self, the campfire, the arch, the bridge): a pile to put
// shapes on by what they are made of. Built, each stuff is one draw, and the lamps beside it have lit every corner.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, lerp, mergeGeometries, noise, paints, rng, TAU, tinted, turned } from '../places/kit.js';
import { outline, paint, RAISED } from './light.js';
import { CUT } from './places.js';

// ---- paints, each made once and shared with the plants ------------------------------------------------------------------------------
const MAPS = { bark: () => paints.bark(2), stone: () => paints.stone(3), rock: () => paints.rock(6), wood: () => paints.wood(4), gnarl: () => paints.gnarl(8) }, made = {};
export const mapOf = (name) => (MAPS[name] ? (made[name] ??= MAPS[name]()) : null);

const VERTEX = /* glsl */ `attribute vec3 color; attribute vec4 lamp; varying vec3 vP, vN, vC; varying vec2 vU; varying vec4 vL;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; vC = color; vU = uv; vL = vec4(lamp.rgb * lamp.rgb * 4.0, lamp.a); gl_Position = projectionMatrix * viewMatrix * w; }`;
const LEAVES = /* glsl */ `attribute vec3 color; attribute vec4 lamp; attribute vec2 leaf; varying vec3 vP, vN, vC; varying vec2 vU; varying vec4 vL; flat varying float vS;
  void main() { vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; p += wind(p, leaf.y * mix(0.45, 1.0, uv.y)); vP = p; vN = normal; vC = color; vU = uv; vS = leaf.x; vL = vec4(lamp.rgb * lamp.rgb * 4.0, lamp.a); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;

/** How much each stuff's paint is brought up by, how much its grain stands out, how it shines, and how full its colour is. */
const STUFF = { gnarl: [2.1, 0.05, 0, 0.62], bark: [2.2, 0.05, 0, 1], wood: [2.3, 0.02, 0.14, 0.6], stone: [1.36, 0.03, 0.05, 0.9], rock: [1.5, 0.04, 0, 1], plain: [1, 0, 0, 1], shiny: [1, 0, 0.55, 1] };
/** Colours above 2 are light of their own (a lantern's glass, a window), as in the plants. */
export function stuffs(stacks, { sharp = true, own = {} } = {}) {
  const kept = {}, shade = outline({ vertex: VERTEX, side: THREE.DoubleSide }), leafShade = outline({ side: THREE.DoubleSide, uniforms: { tLeaf: stacks.tLeaf }, vertex: LEAVES, fragment: 'uniform highp sampler2DArray tLeaf; varying vec2 vU; flat varying float vS; void main() { if (texture(tLeaf, vec3(vU.x, 1.0 - vU.y, vS)).a < 0.4) discard; gl_FragColor = vec4(1.0); }' });
  const solid = (kind) => {
    const [gain, grain, gloss, full] = STUFF[kind], map = mapOf(kind);
    return paint({ side: THREE.DoubleSide, vertex: VERTEX, uniforms: { ...own, map: { value: map } }, defines: { GAIN: gain.toFixed(3), GRAIN: grain.toFixed(3), GLOSS: gloss.toFixed(3), FULL: full.toFixed(3), ...(map ? { MAPPED: 1 } : {}), ...(sharp && map ? { SHARP: 1 } : {}) }, fragment: /* glsl */ `
      varying vec3 vP, vN, vC; varying vec2 vU; varying vec4 vL; uniform sampler2D map; ${RAISED}
      vec3 stuff(vec3 t) { return mix(vec3(dot(t, vec3(0.3, 0.5, 0.2))), t, FULL); }
      void main() { vec3 n = normalize(vN), c = vC; if (!gl_FrontFacing) n = -n;
        #ifdef MAPPED
          vec3 t = stuff(texture2D(map, vU).rgb); c *= t * GAIN;
          #ifdef SHARP
            { float far = distance(vP, cameraPosition), a, b; vec2 dx = dFdx(vU), dy = dFdy(vU), sx = stride(dx, 512.0, a), sy = stride(dy, 512.0, b); if (far < 26.0) { float h = dot(t, vec3(0.5)); n = raised(n, vP, vec2((dot(stuff(textureGrad(map, vU + sx, dx, dy).rgb), vec3(0.5)) - h) / a, (dot(stuff(textureGrad(map, vU + sy, dx, dy).rgb), vec3(0.5)) - h) / b), GRAIN * (1.0 - far / 26.0)); } }
          #endif
        #endif
        vec3 o = vC.r > 2.0 ? vC * 0.42 * (0.5 + 0.6 * uLamps) : lit(c, n, vP, vL.a, vL.rgb, 0.0, GLOSS);
        gl_FragColor = vec4(air(o, vP), 1.0); }` });
  };
  const leaves = () => paint({ side: THREE.DoubleSide, alphaToCoverage: true, vertex: LEAVES, uniforms: { ...own, tLeaf: stacks.tLeaf }, fragment: /* glsl */ `
    varying vec3 vP, vN, vC; varying vec2 vU; varying vec4 vL; flat varying float vS; uniform highp sampler2DArray tLeaf; ${CUT}
    void main() { fade(smoothstep(0.5, 2.6, distance(vP, cameraPosition))); vec2 u = vec2(vU.x, 1.0 - vU.y); vec4 t = texture(tLeaf, vec3(u, vS)); float a = edge(t.a, u); if (a < 0.02) discard;
      vec3 o = lit(vC * t.rgb * 1.45, normalize(vN), vP, vL.a, vL.rgb, 0.3, 0.0); gl_FragColor = vec4(air(o, vP), a); }` });
  return { of: (kind) => (kept[kind] ??= kind === 'leaves' ? leaves() : solid(kind)), shadeOf: (kind) => (kind === 'leaves' ? leafShade : shade) };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
export const place = (g, [x, y, z] = [0, 0, 0], turn = 0, scale = 1) => { const t = typeof turn === 'number' ? [0, turn, 0] : turn; Q.setFromEuler(E.set(t[0], t[1], t[2], 'YXZ')); return g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q, typeof scale === 'number' ? one.clone().multiplyScalar(scale) : new THREE.Vector3(...scale))); };

/**
 * `lamps`: [{ at: [x, y, z], color: [r, g, b] as light, power, reach }], measured as the shapes are. `floor(x, z)`: how
 * high the ground is there, for the shade where things stand on it.
 */
export class Pile {
  constructor({ lamps = [], floor = () => 0 } = {}) { this.kinds = new Map(); this.lamps = lamps; this.floor = floor; }
  /** Puts a shape on. `color` paints all of it, unless the shape brings its own; `open`: 1 under the sky, 0 shut in. */
  add(kind, g, { at, turn = 0, scale = 1, color, open = 1, leaf = 0, sway = 0.03, solid = kind !== 'leaves' } = {}) {
    if (at || turn || scale !== 1) place(g, at, turn, scale);
    const n = g.attributes.position.count, o = new THREE.BufferGeometry();
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of ['position', 'normal', 'uv']) if (g.attributes[k]) o.setAttribute(k, g.attributes[k]);
    if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const c = color ? new THREE.Color(...(Array.isArray(color) ? color : [color])) : null, col = new Float32Array(n * 3), was = g.attributes.color;
    for (let i = 0; i < n; i++) col.set([(was ? was.getX(i) : 1) * (c ? c.r : 1), (was ? was.getY(i) : 1) * (c ? c.g : 1), (was ? was.getZ(i) : 1) * (c ? c.b : 1)], i * 3);
    o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('open', new THREE.BufferAttribute(new Float32Array(n).fill(open), 1));
    if (kind === 'leaves') { const l = new Float32Array(n * 2); for (let i = 0; i < n; i++) l.set([leaf, sway], i * 2); o.setAttribute('leaf', new THREE.BufferAttribute(l, 2)); }
    o.setIndex(g.index ?? [...Array(n).keys()]); o.userData.solid = solid;
    if (!this.kinds.has(kind)) this.kinds.set(kind, []);
    this.kinds.get(kind).push(o);
    return this;
  }
  /** One mesh for each stuff. `shut(p)`: more shade for a corner, 0 to 1 (inside a crown, under a floor). */
  build(use, { shut = null } = {}) {
    const root = new THREE.Group(), p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), solids = [];
    for (const [kind, list] of this.kinds) {
      for (const g of list) if (g.userData.solid) solids.push(g);
      const g = mergeGeometries(list), P = g.attributes.position, N = g.attributes.normal, O = g.attributes.open, lamp = new Uint8Array(P.count * 4), root8 = (v) => Math.round(clamp(Math.sqrt(Math.max(0, v) / 4)) * 255);
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
        let r = 0, gg = 0, b = 0;
        for (const l of this.lamps) {
          d.set(l.at[0] - p.x, l.at[1] - p.y, l.at[2] - p.z); const far = d.length(); if (far > l.reach) continue;
          const f = (1 - (far / l.reach) ** 4) ** 2 / (far * far + 0.05) * l.power / Math.PI * (kind === 'leaves' ? 0.6 : 0.12 + 0.88 * Math.max(0, d.dot(n) / (far || 1)));
          r += f * l.color[0]; gg += f * l.color[1]; b += f * l.color[2];
        }
        const up = p.y - this.floor(p.x, p.z), foot = 1 - 0.5 * Math.exp(-Math.max(0, up) * 3.2) * (1 - Math.max(0, n.y));
        lamp.set([root8(r), root8(gg), root8(b), clamp(O.getX(i) * foot * (shut ? 1 - shut(p, n) : 1)) * 255], i * 4);
      }
      g.setAttribute('lamp', new THREE.BufferAttribute(lamp, 4, true)); g.deleteAttribute('open');
      const m = new THREE.Mesh(g, use.of(kind)); m.name = kind; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = use.shadeOf(kind); g.computeBoundingSphere(); root.add(m);
    }
    /** The shapes a walker stands on or bumps into, as one plain shape. */
    root.userData.solid = () => { const g = mergeGeometries(solids.map((s) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', s.attributes.position); o.setIndex(s.index); return o; })); return g; };
    return root;
  }
}

// ---- shapes more than one of them uses --------------------------------------------------------------------------------------------------
/** A dressed stone laid on a curve: from radius `a` to `b`, angle `from` to `to` (from +z toward +x), `h` high, its top worn round. */
export function wedge(a, b, from, to, h, seed = 1, gap = 0.012) {
  const r = rng(seed), n = Math.max(2, Math.ceil(((to - from) * b) / 0.22)), mid = (a + b) / 2, g0 = gap / Math.max(0.2, mid), P = [], idx = [], low = -0.12, ring = [], t0 = from + g0, t1 = to - g0, A = a + gap * 0.5, B = b - gap * 0.5 + r.in(-0.02, 0.02), H = h + r.in(-0.012, 0.012), e = 0.035;
  // (rings of corners: the foot, the shoulder, the top)
  const loop = (inset, y) => { const from2 = P.length / 3, s = inset / Math.max(0.2, mid); for (let i = 0; i <= n; i++) { const t = lerp(t0 + s, t1 - s, i / n); P.push(Math.sin(t) * (B - inset), y + (noise(t * 9 + seed, 3) - 0.5) * (y > low ? 0.012 : 0), Math.cos(t) * (B - inset)); } for (let i = n; i >= 0; i--) { const t = lerp(t0 + s, t1 - s, i / n), q = Math.max(0.001, A + inset); P.push(Math.sin(t) * q, y + (noise(t * 9 + seed, 7) - 0.5) * (y > low ? 0.012 : 0), Math.cos(t) * q); } ring.push([from2, 2 * n + 2]); };
  loop(0, low); loop(0, H - e); loop(e * 0.35, H - e * 0.3); loop(e, H);
  for (let k = 0; k < 3; k++) { const [u, m] = ring[k], [v] = ring[k + 1]; for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(u + i, u + j, v + i, u + j, v + j, v + i); } }
  const [v, m] = ring[3]; for (let i = 0; i < n; i++) idx.push(v + i, v + i + 1, v + m - 1 - i, v + i + 1, v + m - 2 - i, v + m - 1 - i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx);
  const o = g.toNonIndexed(); o.computeVertexNormals(); const q = o.attributes.position, N = o.attributes.normal, uv = new Float32Array(q.count * 2), k = r() * 5;
  for (let i = 0; i < q.count; i++) uv.set(Math.abs(N.getY(i)) > 0.5 ? [q.getX(i) * 0.6 + k, q.getZ(i) * 0.6] : [(q.getX(i) + q.getZ(i)) * 0.6 + k, q.getY(i) * 0.6], i * 2);
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const tone = r.in(0.82, 1.12), warm = r.in(-0.05, 0.05);
  return tinted(o, (_, nn, c) => c.setRGB(tone * (1 + warm), tone, tone * (1 - warm)).multiplyScalar(nn.y > 0.6 ? 1.08 : 0.82));
}
/** A lantern's head, hanging from its ring at 0,0,0: six panes in an iron cage, 40 cm tall. */
export function lanternHead() {
  const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }, l = [];
  l.push(turned([[0.1, 0], [0.108, 0.014], [0.08, 0.034]], 6, 0), turned([[0.1, 0.27], [0.115, 0.29], [0.068, 0.345], [0.027, 0.372], [0.016, 0.405], [0, 0.41]], 6, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; l.push(new THREE.CylinderGeometry(0.007, 0.007, 0.256, 4).translate(Math.sin(a) * 0.092, 0.152, Math.cos(a) * 0.092)); }
  const iron = tinted(mergeGeometries(l.map(plain)), (a, n, c) => c.set('#2f2925')), glass = tinted(plain(new THREE.CylinderGeometry(0.082, 0.082, 0.236, 6, 1, true).translate(0, 0.152, 0)), (a, n, c) => c.setRGB(9, 4.4, 1.35));   // (brighter than any paint: it is the light itself)
  return mergeGeometries([iron, glass]).translate(0, -0.41, 0);
}
