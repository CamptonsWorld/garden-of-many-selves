// The Garden's wild creatures: deer, hares, squirrels, mice, owls, and its fairies. Their shapes are sculpted once, by
// tools/creatures, and kept in world/creatures/; here they are fetched, given bones and a painted coat, and made to live.
// Origin at the feet, facing +z. The designs are the Garden's own.
import * as THREE from '../../vendor/three/three.module.js';
import { fetchCrate } from '../island/crate.js';
import { clamp, ease, lerp, TAU, time } from '../places/kit.js';

const HERE = new URL('../../creatures/', import.meta.url), kept = new Map();
const crate = (name) => { if (!kept.has(name)) kept.set(name, fetchCrate(new URL(name + '.bin', HERE)).catch((e) => { kept.delete(name); throw e; })); return kept.get(name); };

// ---- the coat ---------------------------------------------------------------------------------------------------------------------------
/** For any vertex shader: call coatOf() first. */
export const COAT_VERTEX = /* glsl */ `attribute vec4 tone, kind; varying vec4 vTone, vKind; varying vec3 vRest, vRestN; void coatOf() { vTone = tone; vKind = kind; vRest = position; vRestN = normal; }`;
/** paintOf(tint, fine): the colour of the coat, its hair drawn along the way it lies. vTone.a: how wet; vKind: hair runs down, takes the tint, open, has hair. */
export const COAT_FRAGMENT = /* glsl */ `varying vec4 vTone, vKind; varying vec3 vRest, vRestN;
float coatHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float coatNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(coatHash(i), coatHash(i + vec2(1, 0)), f.x), mix(coatHash(i + vec2(0, 1)), coatHash(i + vec2(1, 1)), f.x), f.y); }
float hair(vec2 p, float fine) { vec2 q = p * vec2(fine * 0.11, fine); float near = 1.0 - smoothstep(0.35, 1.1, max(fwidth(q.x), fwidth(q.y))); return near <= 0.0 ? 0.0 : ((coatNoise(q) - 0.5) * 0.62 + (coatNoise(q * 2.1 + 7.0) - 0.5) * 0.38) * near; }
vec3 paintOf(vec3 tint, float fine) {
  vec3 c = min(pow(vTone.rgb, vec3(2.2)) * mix(vec3(1.0), tint, vKind.y), vec3(0.9)), w = pow(abs(normalize(vRestN)), vec3(3.0)); w /= w.x + w.y + w.z; vec3 p = vRest;
  float along = w.x * hair(p.zy, fine) + w.y * hair(p.zx, fine) + w.z * hair(p.yx, fine), down = w.x * hair(p.yz, fine) + w.y * hair(p.zx, fine) + w.z * hair(p.yx, fine);
  return c * (1.0 + 0.62 * vKind.w * mix(along, down, vKind.x)) * mix(vec3(0.42, 0.33, 0.34), vec3(1.0), smoothstep(0.0, 0.85, vKind.z));
}`;
/** The coat for places lit by three.js lights. */
export function litCoat({ tint, fine }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, side: THREE.DoubleSide }), own = { uTint: { value: tint }, uFine: { value: fine } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COAT_VERTEX).replace('#include <begin_vertex>', '#include <begin_vertex>\ncoatOf();');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uFine;\n' + COAT_FRAGMENT).replace('#include <color_fragment>', 'diffuseColor.rgb = paintOf(uTint, uFine);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.12, vTone.a);');
  };
  m.customProgramCacheKey = () => 'wild coat';
  return m;
}
const FINE = { stag: 150, doe: 150, fawn: 160, rabbit: 260, squirrel: 420, mouse: 620, owl: 170 };
/** Each kind's own colour, for a tint that turns it into another. */
const FUR = { rabbit: '#b99a78', squirrel: '#c25d28', mouse: '#a48c74', owl: '#94785a' };

/**
 * Fetches the creatures named and returns make(name, { fur }): a creature with `g` (put it somewhere), `bones` and stir().
 * coat: ({ tint, fine }) => a material. phone: no tufts.
 */
export async function loadWild(names, { coat = litCoat, phone = false } = {}) {
  const shapes = Object.fromEntries(await Promise.all(names.map(async (n) => {
    const q = await crate(n), geo = (k, idx = q[k + '.i']) => { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; };
    const dress = (g, k) => {
      const at = Float32Array.from(q[k + '.p'], (v) => (v / 32767) * q.note.size), A = (v, n_, norm = true) => new THREE.BufferAttribute(v, n_, norm);
      const own = { position: new THREE.BufferAttribute(at, 3), normal: A(q[k + '.n'], 3), tone: A(q[k + '.c'], 4), kind: A(q[k + '.k'], 4), skinIndex: A(q[k + '.b'], 4, false), skinWeight: A(q[k + '.w'], 4) };
      return (...gs) => gs.forEach((x) => { for (const [name, a] of Object.entries(own)) x.setAttribute(name, a); x.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, q.note.size * 0.5, 0), q.note.size * 1.3); });
    };
    const near = geo('skin'), far = geo('skin', q['skin.far'] ?? q['skin.i']); dress(near, 'skin')(near, far);
    let tufts = null; if (q['coat.i'] && !phone) { tufts = geo('coat'); dress(tufts, 'coat')(tufts); }
    return [n, { near, far, tufts, bones: q.note.bones }];
  })));
  const paints = new Map();
  return (name, { fur } = {}) => {
    const s = shapes[name], key = name + (fur ?? ''), tint = new THREE.Color(1, 1, 1);
    if (fur !== undefined && FUR[name]) { const a = new THREE.Color(fur), b = new THREE.Color(FUR[name]); tint.setRGB(a.r / b.r, a.g / b.g, a.b / b.b); }
    if (!paints.has(key)) paints.set(key, coat({ tint, fine: FINE[name] }));
    const g = new THREE.Group(), bones = {}, list = s.bones.map(([n, parent, at]) => { const b = new THREE.Bone(), up = parent < 0 ? [0, 0, 0] : s.bones[parent][2]; b.position.set(at[0] - up[0], at[1] - up[1], at[2] - up[2]); b.name = n; b.userData.rest = b.position.clone(); bones[n] = b; return b; });
    s.bones.forEach(([, parent], i) => (parent < 0 ? g : list[parent]).add(list[i])); g.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list), mesh = (geo) => { const m = new THREE.SkinnedMesh(geo, paints.get(key)); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; g.add(m); return m; };
    const near = mesh(s.near), far = mesh(s.far), tufts = s.tufts && mesh(s.tufts); far.visible = false; near.castShadow = far.castShadow = true; g.userData.pass = true;
    for (const m of [near, far, tufts]) if (m) m.receiveShadow = true;
    return { name, g, bones, p: 0, /** How near it is seen: up close with its tufts, further off a lighter figure. */ from(d) { const close = d < (phone ? 7 : 14); near.visible = close; far.visible = !close; if (tufts) tufts.visible = d < 16; } };
  };
}

// ---- how they move ------------------------------------------------------------------------------------------------------------------------
const wave = (t, p = 0) => Math.sin(t + p), quick = (t, every, p, wide = 0.05) => { const f = (((t / every + p) % 1) + 1) % 1; return f < wide ? Math.sin((f / wide) * Math.PI) : 0; };
const some = (t, p) => Math.sin(t * 0.37 + p * 3.1) + Math.sin(t * 0.23 + p * 5.7);
const both = (f) => { f('L', 1); f('R', -1); };
/** One bound, 0 to 1: gather, reach out, land. */
const bound = (f) => ({ gather: Math.max(0, 1 - Math.abs(f - 0.08) / 0.2), air: clamp((f - 0.16) / 0.66), reach: Math.sin(Math.PI * clamp((f - 0.12) / 0.5)), land: Math.max(0, 1 - Math.abs(f - 0.86) / 0.18) });
export const hopAt = (f) => ease((f - 0.14) / 0.7);

const LIFE = {
  /** o.watch: 0 at ease, 1 looking up at someone near; o.look: which way that is (radians, from where it faces). */
  deer(c, t, { watch = 0, look = 0 } = {}) {
    const B = c.bones, p = c.p, cycle = 0.5 + 0.5 * Math.sin(t * 0.17 + p), down = ease((cycle - 0.45) / 0.3) * (1 - watch), chew = down > 0.9 ? 0.03 * wave(t * 5.5) : 0, about = (1 - down) * (0.55 * clamp(some(t, p), -1, 1) * (1 - watch) + clamp(look, -1.2, 1.2) * watch);
    const breath = wave(t * 1.5, p); B.chest.scale.set(1 + 0.01 * breath, 1 + 0.007 * breath, 1); B.body.rotation.z = 0.012 * wave(t * 0.4, p); B.body.rotation.x = 0.05 * down; B.body.position.y = B.body.userData.rest.y - 0.02 * down;
    B.neck.rotation.set(1.32 * down + 0.02 * breath, about * 0.35, 0); B.nape.rotation.set(0.78 * down, about * 0.35 + down * 0.16 * wave(t * 0.35, p), 0); B.head.rotation.set(-0.42 * down + chew + 0.05 * wave(t * 0.6, p), about * 0.42, 0.08 * wave(t * 0.5, p * 2) * (1 - down));
    both((s, k) => {
      B['ear' + s].rotation.set(-0.12 * down, k * (0.5 * quick(t, 3.7, p + k * 0.2, 0.09) - 0.35 * watch + 0.12 * wave(t * 0.7, k + p)), k * 0.12 * wave(t * 0.9, p));
      // (one fore foot goes ahead as it grazes, and the weight comes off a hind foot now and then)
      const out = (k > 0 ? 0.3 : -0.1) * down, rest = ease(Math.sin(t * 0.11 + p + (k > 0 ? 0 : Math.PI)) * 4 - 2.4) * (1 - watch);
      B['arm' + s].rotation.x = -out - 0.05 * down; B['fore' + s].rotation.x = 0.08 * Math.max(0, out); B['fetF' + s].rotation.x = out * 0.6;
      B['thigh' + s].rotation.x = -0.05 * down - 0.2 * rest; B['gaskin' + s].rotation.x = 0.34 * rest; B['hock' + s].rotation.x = -0.3 * rest; B['fetH' + s].rotation.x = 0.55 * rest;
    });
    B.tail.rotation.set(-0.25 * quick(t, 5.3, p, 0.12), 0, 0.5 * quick(t, 5.3, p, 0.12) * wave(t * 22));
  },
  /** o.hop: 0 to 1 through one hop, or null at rest. */
  rabbit(c, t, { hop = null } = {}) {
    const B = c.bones, p = c.p, q = hop === null ? null : bound(hop), up = q ? 0 : ease(some(t, p) * 1.6 - 0.7), a = q ? Math.sin(Math.PI * q.air) : 0;
    B.body.position.y = B.body.userData.rest.y + 0.17 * a - (q ? 0.02 * (q.gather + q.land) : 0) + 0.012 * up; B.body.rotation.x = q ? -0.24 * Math.sin(Math.PI * 2 * q.air) - 0.1 * q.gather + 0.08 * q.land : -0.42 * up;
    B.chest.rotation.x = q ? 0.2 * q.gather - 0.12 * q.reach + 0.12 * q.land : -0.2 * up + 0.012 * wave(t * 4.4, p); B.neck.rotation.x = q ? 0.42 * q.reach - 0.05 * q.gather : 0.24 * up; B.head.rotation.set(q ? 0.05 : 0.22 * up + 0.05 * wave(t * 0.8, p), q ? 0 : 0.5 * clamp(some(t * 1.3, p + 2), -1, 1), 0); if (!q) B.head.position.y = B.head.userData.rest.y + 0.0012 * wave(t * 26) * (up < 0.4 ? 1 : 0.3);
    both((s, k) => {
      const lay = q ? -0.55 - 0.25 * q.reach : -0.08 + 0.35 * quick(t, 4.1, p + k * 0.13, 0.1);
      B['ear' + s].rotation.set(lay, q ? 0 : k * 0.5 * quick(t, 5.9, p + k * 0.31, 0.12), k * (q ? -0.05 : -0.08));
      B['arm' + s].rotation.x = q ? 0.5 * q.gather - 0.8 * q.reach + 0.25 * q.land : 0.75 * up; B['fore' + s].rotation.x = q ? 0.35 * q.reach + 0.4 * q.gather : -0.9 * up;
      B['thigh' + s].rotation.x = q ? -0.3 * q.gather + 1.05 * q.reach - 0.45 * q.land : 0.42 * up; B['foot' + s].rotation.x = q ? 0.35 * q.gather + 0.75 * q.reach : 0;
    });
    B.tail.rotation.x = 0.3 * quick(t, 3.1, p, 0.1);
  },
  /** o.hop as for the hare; o.sit: how far it has sat up. */
  squirrel(c, t, { hop = null } = {}) {
    const B = c.bones, p = c.p, q = hop === null ? null : bound(hop), sit = q ? 0 : 1, a = q ? Math.sin(Math.PI * q.air) : 0, nib = sit ? Math.abs(wave(t * 9, p)) * 0.1 * (some(t * 1.4, p) > 0 ? 1 : 0) : 0;
    B.body.position.y = B.body.userData.rest.y + 0.075 * a + 0.004 * sit; B.body.rotation.x = q ? 0.25 - 0.3 * Math.sin(Math.PI * 2 * q.air) : -0.5; B.chest.rotation.x = q ? 0.2 * q.gather - 0.2 * q.reach : -0.12 + 0.015 * wave(t * 5, p);
    B.neck.rotation.x = q ? 0.1 + 0.35 * q.reach : 0.3; B.head.rotation.set(q ? -0.1 : 0.28 + nib, q ? 0 : 0.9 * clamp(Math.round(some(t * 2.1, p) * 1.2) * 0.5 + 0.1 * wave(t, p), -1, 1), 0);
    both((s, k) => { B['arm' + s].rotation.set(q ? 0.6 * q.gather - 1.15 * q.reach : -0.55, 0, sit * k * -0.25); B['fore' + s].rotation.x = q ? -0.3 * q.reach : -1.3 - nib; B['thigh' + s].rotation.x = q ? -0.25 * q.gather + 1.15 * q.reach : 0.5; B['foot' + s].rotation.x = q ? 0.6 * q.reach : 0; });
    const flick = quick(t, 2.6, p, 0.2) * wave(t * 24) * 0.16;
    for (let i = 0; i < 4; i++) B['tail' + i].rotation.x = q ? [-0.75, -0.42, -0.2, -0.1][i] + 0.22 * Math.sin(hop * TAU - i * 0.9) : [0.42, 0.06, -0.04, -0.06][i] + 0.05 * wave(t * 1.3, p - i * 0.7) + flick * (i + 1) * 0.4;
  },
  mouse(c, t, { hop = null } = {}) { const B = c.bones; B.body.rotation.x = hop === null ? -0.1 * ease(some(t, c.p)) : 0.04 * wave(t * 24); B.head.rotation.set(0.05 * wave(t * 17), hop === null ? 0.4 * wave(t * 1.1, c.p) : 0, 0); B.tail0.rotation.y = 0.25 * wave(t * (hop === null ? 1 : 9), c.p); B.tail1.rotation.y = 0.4 * wave(t * (hop === null ? 1 : 9), c.p - 0.8); },
  owl(c, t) {
    const B = c.bones, p = c.p, n = Math.floor(t / 3.4 + p), f = (((t / 3.4 + p) % 1) + 1) % 1, side = (i) => (((Math.sin(i * 12.9898 + p) * 43758.5) % 1) + 1) % 1 * 2.6 - 1.3, blink = quick(t, 4.6, p, 0.05), ruffle = quick(t, 13, p, 0.1);
    B.head.rotation.set(0.06 * wave(t * 0.7, p), lerp(side(n), side(n + 1), ease(f * 5)), 0.22 * wave(t * 0.31, p)); B.body.scale.set(1 + 0.012 * wave(t * 1.8, p) + 0.06 * ruffle, 1, 1 + 0.012 * wave(t * 1.8, p) + 0.06 * ruffle);
    both((s, k) => { B['lid' + s].scale.setScalar(blink > 0.02 ? 1 : 0.86); B['lid' + s].rotation.x = 0.9 * blink - 0.55; B['wing' + s].rotation.set(0, 0, k * (0.22 * ruffle * (1 + 0.4 * wave(t * 30)))); });
  },
};
/** Sets a creature's bones for this moment. */
export const stir = (c, t, o) => LIFE[c.name === 'stag' || c.name === 'doe' || c.name === 'fawn' ? 'deer' : c.name](c, t, o);

// ---- fairies --------------------------------------------------------------------------------------------------------------------------------
/** The way a fairy flies: round `from`, in and out, up and down. from.w is free. */
export const FLIGHT = /* glsl */ `vec3 flight(vec4 from, vec4 way, vec4 rise, float t) { float a = way.x + way.y * t, r = way.z + way.w * sin(rise.x * t + rise.w); return from.xyz + vec3(sin(a) * r, rise.y * sin(rise.z * t + rise.w * 2.0), cos(a) * r); }`;
/**
 * The fairies themselves, all in two draws: list of { from: [x, y, z], way, rise, colour: THREE.Color }. Everything they do, the picture card does.
 * They carry their own light, so they look the same in every place. sight: how far off they are still drawn.
 */
export async function loadFairies(list, { size = 1.6, sight = 45, light = false } = {}) {
  const q = await crate('fairy'), at = Float32Array.from(q['skin.p'], (v) => (v / 32767) * q.note.size);
  const dress = (g) => {
    const per = (name, f) => g.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(f)), 4));
    per('from', (f, i) => [...f.from, i * 1.7]); per('way', (f) => f.way); per('rise', (f) => f.rise); per('hue', (f, i) => [f.colour.r, f.colour.g, f.colour.b, (i * 0.618) % 1]); g.instanceCount = list.length; return g;
  };
  const body = dress(new THREE.InstancedBufferGeometry()); body.setAttribute('position', new THREE.BufferAttribute(at, 3)); body.setAttribute('normal', new THREE.BufferAttribute(q['skin.n'], 3, true)); body.setAttribute('tone', new THREE.BufferAttribute(q['skin.c'], 4, true)); body.setAttribute('kind', new THREE.BufferAttribute(q['skin.k'], 4, true)); body.setIndex(new THREE.BufferAttribute(light ? q['skin.far'] : q['skin.i'], 1));
  const wing = dress(new THREE.InstancedBufferGeometry()); wing.setAttribute('position', new THREE.BufferAttribute(q['wings.p'], 3)); wing.setAttribute('lie', new THREE.BufferAttribute(q['wings.uv'], 4)); wing.setIndex(new THREE.BufferAttribute(q['wings.i'], 1));
  const uniforms = { uTime: time, uSize: { value: size }, uSight: { value: sight } }, HEAD = `#include <common>
    attribute vec4 from, way, rise, hue; uniform float uTime, uSize, uSight; varying vec4 vHue; varying vec3 vP, vN;
    ${FLIGHT}
    // (she leans into her flight, and banks as she turns)
    void fly(vec3 p, vec3 n) {
      vec3 c = flight(from, way, rise, uTime), v = (flight(from, way, rise, uTime + 0.06) - flight(from, way, rise, uTime - 0.06)) / 0.12, w = (flight(from, way, rise, uTime + 0.3) - c) / 0.3; float fast = length(v), far = distance(c, cameraPosition);
      vec3 ahead = normalize(vec3(v.x, 0.0, v.z) + 1e-4), over = normalize(vec3(0.0, 1.0, 0.0) + v * 0.42 / (1.0 + fast * 0.28) + (w - v) * 0.8), side = normalize(cross(over, ahead)); ahead = cross(side, over);
      vP = c + (side * p.x + over * p.y + ahead * p.z) * uSize * (1.0 - smoothstep(uSight * 0.8, uSight, far)); vN = side * n.x + over * n.y + ahead * n.z; vHue = hue; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`;
  const figure = new THREE.Mesh(body, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: `${HEAD} attribute vec4 tone, kind; varying vec4 vTone, vKind; void main() { vTone = tone; vKind = kind; vec3 p = position; float low = smoothstep(-0.01, -0.12, p.y); p.z += low * 0.016 * sin(uTime * 3.1 + from.w + sign(p.x) * 1.4); p.x += low * 0.004 * sin(uTime * 2.3 + from.w); fly(p, normal); }`,
    fragmentShader: `#include <common>
    varying vec4 vHue, vTone, vKind; varying vec3 vP, vN;
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = -n; vec3 c = pow(vTone.rgb, vec3(2.2)); float s = vHue.w, h = fract(s * 5.0);
      if (vKind.x > 0.5) c *= h < 0.25 ? vec3(0.16, 0.18, 0.32) : h < 0.5 ? vec3(0.62, 0.42, 0.35) : h < 0.75 ? vec3(1.25, 1.15, 0.6) : vec3(0.95, 0.5, 1.3);   // hair
      else if (vKind.y < 0.01 && vTone.a < 0.5) c *= mix(vec3(0.28, 0.22, 0.2), vec3(1.0), smoothstep(0.0, 0.8, fract(s * 3.0 + 0.4)));            // skin
      c *= mix(vec3(1.0), vHue.rgb * 0.95 + 0.05, vKind.y);
      float up = n.y * 0.5 + 0.5, rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
      vec3 l = mix(vec3(0.62, 0.48, 0.58), vec3(1.25, 1.12, 0.98), up) * mix(0.55, 1.0, vKind.z) + max(dot(n, normalize(vec3(0.4, 0.7, 0.55))), 0.0) * vec3(0.5, 0.42, 0.3);
      gl_FragColor = vec4(c * l * 0.74 + vHue.rgb * rim * 0.45 + vTone.a * step(0.5, vTone.a) * pow(max(dot(n, normalize(v + vec3(0.2, 0.7, 0.2))), 0.0), 40.0), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const wings = new THREE.Mesh(wing, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${HEAD} attribute vec4 lie; varying vec4 vLie; void main() { vLie = lie; vec3 p = position; float k = lie.w, a = k * (0.18 + 0.62 * sin(uTime * 27.0 + from.w * 3.0 - lie.z * 0.7) + 0.18 * sin(uTime * 27.0 - 1.2) * lie.x), c = cos(a), s = sin(a); p.z += 0.009; p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); p.z -= 0.009; fly(p, vec3(0.0, 0.0, 1.0)); }`,
    fragmentShader: `#include <common>
    varying vec4 vHue, vLie; varying vec3 vP, vN;
    void main() {
      float t = vLie.x, u = vLie.y, edge = smoothstep(0.72, 1.0, abs(u)) + smoothstep(0.9, 1.0, t), vein = 0.0; for (int i = -2; i <= 2; i++) vein += smoothstep(0.07, 0.0, abs(u - float(i) * 0.36 * (0.4 + t * 0.6))) * 0.5;
      vec3 shine = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + t * 0.8 + abs(dot(normalize(cameraPosition - vP), normalize(vN))) * 0.9 + vHue.w)), c = mix(vHue.rgb, shine, 0.35);
      gl_FragColor = vec4(c * 0.7 * (0.3 + edge * 0.75 + vein * 0.5) * (0.65 + 0.35 * t), 0.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const g = new THREE.Group(); for (const m of [figure, wings]) { m.frustumCulled = false; g.add(m); } wings.renderOrder = 7; g.userData.pass = true;
  return g;
}
