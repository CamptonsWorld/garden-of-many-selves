// What moves on the island of its own accord: the bloom of every lamp, motes in the sun that turn to fireflies after dark,
// falling petals and leaves, butterflies over the flowers, gulls to fly beside, light slanting through the great Tree,
// sparks from the fire, and out at sea, now and then, a whale. All of it is worked out by the graphics card from the
// clock, a few draws in all; with reduced motion it stays where it is.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, lerp, rng, taperTube, TAU, V } from '../places/kit.js';
import { paint, U } from './light.js';
import { at, LIGHTS, PLACES } from './plan.js';

export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const MIX = { transparent: true, depthWrite: false };
/** Many small things in one draw: `list` holds each one's numbers, four to a name. */
export function swarm(names, list, shape, material) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3)); g.setIndex(shape.idx);
  names.forEach((name, k) => { const a = new Float32Array(list.length * 4); list.forEach((q, i) => a.set(q[k], i * 4)); g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 4)); });
  g.instanceCount = list.length; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = 6;
  return m;
}
export const QUAD = { pos: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], idx: [0, 1, 2, 0, 2, 3] };
/** Faces a card at the eye: `right` and `up` from the picture's own axes. */
export const FACE = 'vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';
/** A box of air that goes with you: things drift through it and come in again at the other side. */
const WRAP = 'vec3 around(vec3 p, vec3 box) { vec3 c = uEye; return c + (fract((p - c) / box + 0.5) - 0.5) * box; } float inside(vec3 p, vec3 box) { vec3 d = abs(p - uEye) / (box * 0.5); return 1.0 - smoothstep(0.72, 1.0, max(d.x, max(d.y, d.z))); }\n';

// ---- lamps in bloom --------------------------------------------------------------------------------------------------------------------------------
function halos(land, places, plants) {
  const list = [];
  for (const g of plants.groups) if (g.name === 'lamp') for (let i = 0; i < g.n; i++) { const [x, y, z, s] = g.at.subarray(i * 4, i * 4 + 4), c = g.how[i * 4], d = g.how[i * 4 + 1]; list.push([[x + 0.3 * s * c, y + 1.65 * s, z - 0.3 * s * d, 1.5], [1, 0.42, 0.1, 0.42]]); }
  for (const p of Object.values(places.list)) for (const l of p.note.glows ?? []) { const s = Math.max(l.size[0], l.size[1]); if (s < 7) list.push([[p.x + l.at[0], p.y + l.at[1], p.z + l.at[2], s * 1.25], [...l.color, Math.min(0.8, l.k)]]); }
  for (const l of LIGHTS) if (l.of !== 'campfire') list.push([[...l.at, l.of === 'self' && !l.cord ? 5.5 : 2.2], [1, 0.46, 0.13, l.of === 'self' && !l.cord ? 0.16 : 0.4]]);
  const [fx, fz] = at(...PLACES.campfire.pin); list.push([[fx, PLACES.campfire.y + 0.9, fz, 7], [1, 0.36, 0.08, 0.34]]);
  return swarm(['spot', 'tone'], list, QUAD, paint({ ...ADD, vertex: `attribute vec4 spot, tone; varying vec2 vQ; varying vec3 vP; varying vec4 vC;
    void main() { ${FACE} vQ = position.xy * 2.0; vC = tone; vec3 c = spot.xyz, d = cameraPosition - c; float l = length(d); float s = spot.w * (1.0 + 0.05 * sin(uTime * 3.1 + spot.x)) * (1.0 + smoothstep(30.0, 160.0, l) * 1.2);
      vP = c + (right * position.x + up * position.y) * s + d / l * min(0.3, l * 0.3); vC.a *= smoothstep(0.5, 2.0, l) * smoothstep(0.1, 0.8, l / spot.w); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec2 vQ; varying vec3 vP; varying vec4 vC;
    void main() { float r = length(vQ); if (r > 1.0) discard; float k = pow(1.0 - r, 2.6) + 0.5 * exp(-r * r * 60.0); vec3 f = air(vec3(0.0), vP); float through = 1.0 - clamp(max(f.r, max(f.g, f.b)) * 1.1, 0.0, 0.9); gl_FragColor = vec4(vC.rgb * k * vC.a * (0.25 + 0.62 * uLamps) * through, 1.0); }` }));
}

// ---- motes by day, fireflies by night ----------------------------------------------------------------------------------------------------------------
function motes(many) {
  const r = rng(71), list = Array.from({ length: many }, (_, i) => [[r() * 100, r() * 100, r() * 100, r() * TAU], [r.in(0.4, 1), r.in(0.5, 1.4), i % 5 === 0 ? 1 : 0, r()]]);
  return swarm(['seed', 'how'], list, QUAD, paint({ ...ADD, uniforms: { uNear: { value: 0 } }, vertex: `attribute vec4 seed, how; varying vec2 vQ; varying float vK, vF; varying vec3 vP; uniform float uLamps, uNear; ${WRAP}
    void main() { ${FACE} vec3 box = vec3(26.0, 13.0, 26.0), p = seed.xyz + vec3(sin(uTime * 0.21 * how.y + seed.w) * 1.4 + uTime * 0.09, sin(uTime * 0.3 * how.y + seed.w * 2.0) * 0.7, cos(uTime * 0.17 * how.y + seed.w * 3.0) * 1.4);
      p = around(p, box); float night = smoothstep(1.02, 1.3, uLamps), fly = how.z; vQ = position.xy * 2.0; vF = fly;
      float blink = smoothstep(0.1, 0.9, sin(uTime * (0.8 + how.y) + seed.w * 5.0)) * 0.9 + 0.1, size = mix(0.014, 0.06, fly * night) * mix(0.7, 1.3, how.x); size = mix(size, size * 1.6, smoothstep(4.0, 12.0, distance(p, cameraPosition)));
      vK = inside(p, box) * smoothstep(0.35, 1.2, distance(p, cameraPosition)) * mix(0.55, blink * 1.5, fly) * mix(1.0 - fly, mix(0.3, 1.0, fly), night) * uNear; vP = p + (right * position.x + up * position.y) * size * 2.0; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec2 vQ; varying float vK, vF; varying vec3 vP;
    void main() { float r = length(vQ); if (r > 1.0 || vK < 0.01) discard; float k = pow(1.0 - r, 2.0); vec3 day = (uSunC * 0.55 + uUpC * 0.5) * sunAt(vP, vec3(0.0, 1.0, 0.0)), fly = vec3(0.9, 1.0, 0.28) * 1.7; gl_FragColor = vec4(mix(day, fly, vF) * k * vK, 1.0); }` }));
}

// ---- falling petals, falling leaves -----------------------------------------------------------------------------------------------------------------------
function falling(land, plants, tree) {
  const r = rng(81), list = [], c = new THREE.Color();
  for (const g of plants.groups) if (g.name === 'blossom') for (let i = 0; i < g.n; i++) { const [x, y, z, s] = g.at.subarray(i * 4, i * 4 + 4); for (let k = 0; k < 4; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 3.6 * s; list.push([[x + Math.cos(a) * d, y + 5 * s, z + Math.sin(a) * d, 5 * s + 0.4], [g.tint[i * 3] ** 2.2, g.tint[i * 3 + 1] ** 2.2, g.tint[i * 3 + 2] ** 2.2, r() + 0.001]]); } }
  for (const [x, y, z, w] of tree?.pads ?? []) for (let k = 0; k < 2; k++) { const a = r() * TAU, d = Math.sqrt(r()) * w, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d; c.set(r.pick(['#d6cb45', '#c3ba40', '#a9b13c'])); list.push([[gx, y, gz, y - land.heightAt(gx, gz)], [c.r, c.g, c.b, -(r() + 0.001)]]); }
  return swarm(['from', 'tone'], list, { pos: [-0.5, 0, 0, 0, -0.32, 0.12, 0.5, 0, 0, 0, 0.32, 0.12], idx: [0, 1, 2, 0, 2, 3] }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 from, tone; varying vec3 vP, vN, vC; varying float vK;
    void main() { float s = abs(tone.w), big = tone.w < 0.0 ? 0.2 : 0.075, t = fract(uTime * (tone.w < 0.0 ? 0.62 : 0.5) / from.w + s * 13.7), a = uTime * (1.1 + s) + s * 40.0; vec3 p = from.xyz + vec3(sin(a) * 0.45 + t * 1.6 * sin(s * 50.0) + t * 0.9, -t * from.w, cos(a * 0.8) * 0.45 + t * 1.3 * cos(s * 31.0));
      vec3 x = normalize(vec3(cos(a), 0.45 * sin(a * 1.3), sin(a))), y = normalize(cross(vec3(0.3 * sin(a), 1.0, 0.2), x)), n = cross(x, y); float far = distance(p, uEye), grow = 1.0 + smoothstep(14.0, 60.0, far) * 1.6; vK = 1.0 - smoothstep(60.0, 95.0, far); vP = p + (x * position.x + y * position.y + n * position.z) * big * grow * step(0.001, vK); vN = n; vC = tone.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: 'varying vec3 vP, vN, vC; varying float vK; void main() { fade(vK); vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(air(lit(vC, n, vP, 0.9, vec3(0.0), 0.5, 0.0), vP), 1.0); }' }));
}

// ---- butterflies ---------------------------------------------------------------------------------------------------------------------------------------------
function butterflies(plants, many) {
  const r = rng(91), homes = [], list = [], c = new THREE.Color(), C = ['#f4c23c', '#f08a34', '#7fa8f0', '#f6f0e6', '#e87fb0', '#b48ae8'];
  for (const g of plants.groups) if (['flowers', 'lilac'].includes(g.name)) for (let i = 0; i < g.n; i++) homes.push(g.at.subarray(i * 4, i * 4 + 3));
  for (let i = 0; i < many && homes.length; i++) { const h = homes[Math.floor(r() * homes.length)]; c.set(r.pick(C)); list.push([[h[0], h[1], h[2], r() * TAU], [c.r, c.g, c.b, r.in(0.1, 0.17)]]); }
  // (two wings, each two leaves of a fan; x is how far from the body)
  const pos = [], idx = []; for (const s of [-1, 1]) { const k = pos.length / 3; for (const [x, z] of [[0, 0.1], [0.55, 0.62], [0.95, 0.42], [0.72, 0.02], [0.74, -0.4], [0.36, -0.62], [0, -0.16]]) pos.push(s * x, 0, z); for (let i = 1; i < 6; i++) idx.push(k, k + i, k + i + 1); }
  return swarm(['home', 'tone'], list, { pos, idx }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 home, tone; varying vec3 vP, vN, vC; varying vec2 vW; varying float vK;
    vec3 way(float t) { float k = home.w; return home.xyz + vec3(sin(t * 0.5 + k) * 1.7 + sin(t * 1.3 + k * 3.0) * 0.6, 0.75 + sin(t * 0.9 + k * 2.0) * 0.35 + sin(t * 2.6 + k) * 0.12, cos(t * 0.43 + k) * 1.7 + cos(t * 1.1 + k * 2.0) * 0.6); }
    void main() { float t = uTime * 1.1 + home.w * 9.0; vec3 p = way(t), d = way(t + 0.12) - p; float a = atan(d.x, d.z), f = 0.2 + 1.05 * abs(sin(uTime * 11.0 + home.w * 7.0) * (0.55 + 0.45 * sin(uTime * 1.3 + home.w))), s = sign(position.x), w = abs(position.x);
      vec3 q = vec3(s * w * cos(f), w * sin(f), position.z); q = vec3(q.x * cos(a) + q.z * sin(a), q.y, q.z * cos(a) - q.x * sin(a)); float far = distance(p, uEye); vK = 1.0 - smoothstep(38.0, 56.0, far); vP = p + q * tone.w * (1.0 + smoothstep(8.0, 40.0, far)) * step(0.001, vK); vW = position.xz; vN = normalize(vec3(-s * sin(f) * cos(a), cos(f), s * sin(f) * sin(a))); vC = tone.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec3 vP, vN, vC; varying vec2 vW; varying float vK;
    void main() { fade(vK); float e = length(vW * vec2(1.0, 1.25)); vec3 c = mix(vC, vC * vC * 0.05 + 0.012, smoothstep(0.62, 0.86, e)); c = mix(c, vec3(0.03, 0.02, 0.02), 1.0 - smoothstep(0.02, 0.07, abs(vW.x))); vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(air(lit(c, n, vP, 1.0, vec3(0.0), 0.6, 0.0), vP), 1.0); }` }));
}

// ---- gulls, turning over the shore; the low ones are company in the air ---------------------------------------------------------------------------------------------
function gulls() {
  const r = rng(101), list = [], ring = (x, z, y, rad, n, speed) => { for (let i = 0; i < n; i++) list.push([[x, y + r.in(-3, 4), z, rad * r.in(0.75, 1.25)], [(i / n) * TAU + r.in(-0.3, 0.3), speed * r.in(0.92, 1.1), r.in(0.85, 1.2), r() * TAU]]); };
  ring(96, -40, 34, 30, 9, 0.16); ring(100, 72, 17, 21, 7, -0.24); ring(-50, 60, 30, 46, 8, 0.12); ring(-24, -24, 44, 34, 6, 0.17); ring(10, -90, 26, 30, 7, -0.18);
  const pos = [], idx = []; // body, tail, and two wings that bend at the wrist
  const add = (...v) => { const k = pos.length / 3; for (const p of v) pos.push(...p); for (let i = 1; i < v.length - 1; i++) idx.push(k, k + i, k + i + 1); };
  add([0, 0.02, 0.62], [0.09, 0.03, 0.3], [0.08, 0.02, -0.3], [0, 0.01, -0.5], [-0.08, 0.02, -0.3], [-0.09, 0.03, 0.3]); add([0, 0.01, -0.4], [0.13, 0.01, -0.72], [-0.13, 0.01, -0.72]); add([0, -0.07, 0.3], [0.08, 0.02, 0.3], [0.07, 0.02, -0.3], [0, -0.05, -0.3]); add([0, -0.07, 0.3], [0, -0.05, -0.3], [-0.07, 0.02, -0.3], [-0.08, 0.02, 0.3]);
  for (const s of [-1, 1]) { add([s * 0.07, 0.02, 0.24], [s * 0.68, 0.02, 0.32], [s * 0.72, 0.02, -0.02], [s * 0.07, 0.02, -0.16]); add([s * 0.68, 0.02, 0.32], [s * 1.5, 0.02, -0.12], [s * 0.72, 0.02, -0.02]); }
  return swarm(['round', 'how'], list, { pos, idx }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 round, how; varying vec3 vP, vN; varying vec2 vQ;
    void main() { float a = how.x + uTime * how.y, rest = smoothstep(-0.25, 0.35, sin(uTime * 0.37 + how.w)), f = sin(uTime * 7.4 + how.w * 3.0) * mix(0.62, 0.05, rest), w = max(abs(position.x) - 0.07, 0.0), s = sign(position.x);
      vec3 q = position; float bend = w > 0.62 ? 0.62 * sin(f + 0.12) + (w - 0.62) * sin(f * 1.5 - 0.16 - 0.5 * cos(uTime * 7.4 + how.w * 3.0) * (1.0 - rest)) : w * sin(f + 0.12); q.y += bend; q *= how.z; float dir = sign(how.y), bank = 0.32 * dir; q = vec3(q.x * cos(bank) + q.y * sin(bank), q.y * cos(bank) - q.x * sin(bank), q.z);
      float rad = round.w * (1.0 + 0.12 * sin(uTime * 0.11 + how.w)), h = a * 1.0; vec3 c = round.xyz + vec3(cos(h) * rad, sin(uTime * 0.19 + how.w * 2.0) * 2.4, sin(h) * rad), fwd = vec3(-sin(h), 0.0, cos(h)) * dir, side = vec3(fwd.z, 0.0, -fwd.x);
      vP = c + side * q.x + vec3(0.0, q.y, 0.0) + fwd * q.z; vN = normalize(vec3(-s * f * 0.6 * side.x, 1.0, -s * f * 0.6 * side.z)); vQ = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec3 vP, vN; varying vec2 vQ;
    void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = mix(vec3(0.82, 0.82, 0.84), vec3(0.42, 0.46, 0.54), smoothstep(0.12, 0.4, abs(vQ.x)) * step(0.0, n.y)); c = mix(c, vec3(0.06), smoothstep(1.12, 1.3, abs(vQ.x))); c = mix(c, vec3(0.85, 0.5, 0.1), smoothstep(0.5, 0.54, vQ.y)); gl_FragColor = vec4(air(lit(c, n, vP, 1.0, vec3(0.0), 0.35, 0.0), vP), 1.0); }` }));
}

// ---- light through the great Tree ----------------------------------------------------------------------------------------------------------------------------------
function shafts() {
  const r = rng(111), [x, z] = at(...PLACES.self.pin), y = PLACES.self.y, list = [];
  for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r.in(3.5, 13); list.push([[x + Math.cos(a) * d, y, z + Math.sin(a) * d, r.in(0.5, 1.5)], [r() * TAU, r.in(0.5, 1), 0, 0]]); }
  return swarm(['foot', 'how'], list, { pos: [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], idx: [0, 1, 2, 0, 2, 3] }, paint({ ...ADD, side: THREE.DoubleSide, vertex: `attribute vec4 foot, how; uniform vec3 uSunDir; varying vec2 vQ; varying vec3 vP; varying float vK;
    void main() { vec3 d = normalize(uSunDir + vec3(0.0, 0.5, 0.0)), c = foot.xyz + d * position.y * 15.0 / max(d.y, 0.35), v = normalize(cameraPosition - c), s = normalize(cross(d, v)); vQ = vec2(position.x * 2.0, position.y); vP = c + s * position.x * foot.w * 2.0 * (1.0 + position.y * 0.5); vK = how.y * (0.6 + 0.4 * sin(uTime * 0.35 + how.x)); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec2 vQ; varying vec3 vP; varying float vK;
    void main() { float k = (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.18, vQ.y) * smoothstep(1.0, 0.6, vQ.y); float l = distance(vP, cameraPosition); vec3 v = (cameraPosition - vP) / l; float s = pow(max(dot(-v, uSunDir) * 0.5 + 0.5, 0.0), 2.0); gl_FragColor = vec4(uSunC * k * vK * 0.05 * (0.25 + s) * smoothstep(1.0, 6.0, l) * smoothstep(120.0, 60.0, l), 1.0); }` }));
}

// ---- sparks over the fire --------------------------------------------------------------------------------------------------------------------------------------------------
function sparks() {
  const r = rng(121), [x, z] = at(...PLACES.campfire.pin), y = PLACES.campfire.y + 0.5, list = Array.from({ length: 46 }, () => [[x + r.in(-0.3, 0.3), y, z + r.in(-0.3, 0.3), r()], [r.in(0.16, 0.34), r.in(0.25, 0.8), r() * TAU, r.in(0.008, 0.018)]]);
  return swarm(['from', 'how'], list, QUAD, paint({ ...ADD, vertex: `attribute vec4 from, how; varying vec2 vQ; varying float vK;
    void main() { ${FACE} float t = fract(uTime * how.x + from.w); vec3 p = from.xyz + vec3(sin(t * 7.0 + how.z) * how.y * t, t * 4.4, cos(t * 6.0 + how.z * 2.0) * how.y * t); vQ = position.xy * 2.0; vK = (1.0 - t) * smoothstep(0.0, 0.08, t) * (0.6 + 0.4 * sin(uTime * 21.0 + how.z)); vec3 q = p + (right * position.x + up * position.y) * how.w * 2.2; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`, fragment: 'varying vec2 vQ; varying float vK; void main() { float r = length(vQ); if (r > 1.0) discard; gl_FragColor = vec4(vec3(1.0, 0.42, 0.1) * 5.0 * vK * (1.0 - r), 1.0); }' }));
}

// ---- the whale ---------------------------------------------------------------------------------------------------------------------------------------------------------------
/** Rises off the shore, rolls, blows and shows its tail, once every three quarters of a minute, somewhere new each time. */
function whale() {
  const long = 11, body = taperTube([V(0, -0.1, long * 0.5), V(0, 0.05, long * 0.4), V(0, 0.16, long * 0.2), V(0, 0.1, 0), V(0, 0.02, -long * 0.25), V(0, 0, -long * 0.5)], (t) => 1.42 * Math.sin(Math.min(1, t * 1.9 + 0.07) * Math.PI * 0.5) * (1 - clamp((t - 0.34) / 0.66) ** 1.35) + 0.12, { seg: 40, round: 18 }), p = [...body.attributes.position.array], n = [...body.attributes.normal.array], idx = [...body.index.array];
  const flat = (pts) => { const k = p.length / 3; for (const [x, y, z] of pts) { p.push(x, y, z); n.push(0, 1, 0); } for (let i = 1; i < pts.length - 1; i++) idx.push(k, k + i, k + i + 1); };
  for (const s of [-1, 1]) { flat([[0, 0, -long * 0.47], [s * 0.9, 0.02, -long * 0.53], [s * 2.3, 0.06, -long * 0.6], [s * 1.5, 0.02, -long * 0.585], [0, 0, -long * 0.55]]); flat([[s * 1.1, -0.45, long * 0.2], [s * 2.6, -0.9, long * 0.1], [s * 3.2, -1.1, -long * 0.02], [s * 2.2, -0.8, long * 0.04], [s * 1.05, -0.5, long * 0.12]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx);
  const uDive = { value: 0 }, m = new THREE.Mesh(g, paint({ side: THREE.DoubleSide, uniforms: { uDive }, vertex: 'varying vec3 vP, vN, vQ; uniform float uDive; void main() { vec3 q = position; float a = q.z * 0.085 + sin(uTime * 1.3 - q.z * 0.3) * 0.02 * max(0.0, -q.z); q.y -= q.z * q.z * 0.028; q.y += max(0.0, -q.z - 2.6) * max(0.0, uDive) * 0.72; vQ = position; vec4 w = modelMatrix * vec4(q, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * (normal + vec3(0.0, 0.0, q.z * 0.05 * normal.y))); gl_Position = projectionMatrix * viewMatrix * w; }', fragment: `varying vec3 vP, vN, vQ;
    void main() { if (vP.y < -0.4) discard; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float belly = smoothstep(-0.15, -0.65, vQ.y) * step(-3.5, vQ.z); vec3 c = mix(vec3(0.035, 0.06, 0.1), vec3(0.5, 0.52, 0.52) * (0.75 + 0.25 * sin(vQ.x * 22.0)), belly); c *= 0.8 + 0.4 * noise2(vQ.xz * 2.4); gl_FragColor = vec4(air(lit(c, n, vP, 1.0, vec3(0.0), 0.0, 0.85), vP), 1.0); }` }));
  const r = rng(131), drops = swarm(['one'], Array.from({ length: 70 }, () => [[r() * TAU, r(), r.in(0.6, 1.2), r()]]), QUAD, paint({ ...MIX, uniforms: { uBlow: { value: 0 }, uFoam: { value: 0 } }, vertex: `attribute vec4 one; uniform float uBlow, uFoam; varying vec2 vQ; varying float vK; varying vec3 vP;
    void main() { ${FACE} float spout = step(one.w, 0.5), t = spout > 0.5 ? clamp(uBlow * 1.3 - one.y * 0.3, 0.0, 1.0) : one.y; vec3 c = modelMatrix[3].xyz, d = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz), p;
      if (spout > 0.5) { p = c + d * 3.6 + vec3(cos(one.x) * (0.2 + t * 1.5 * one.y), 1.2 + (t * 9.0 - t * t * 6.4) * one.z, sin(one.x) * (0.2 + t * 1.5 * one.y)); vK = uBlow > 0.0 ? smoothstep(0.0, 0.1, t) * (1.0 - t) * 0.55 : 0.0; }
      else { p = c + d * (one.y - 0.5) * 11.0 + vec3(cos(one.x), 0.0, sin(one.x)) * (1.6 + one.z); p.y = 0.12; vK = uFoam * 0.5; }
      vQ = position.xy * 2.0; float s = spout > 0.5 ? 0.6 + t * 1.6 : 1.7 * one.z; vP = p + (spout > 0.5 ? right * position.x + up * position.y : vec3(position.x, 0.0, position.y)) * s * 1.6; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: 'varying vec2 vQ; varying float vK; varying vec3 vP; void main() { float r = length(vQ); float k = smoothstep(1.0, 0.1, r + noise2(vP.xz * 2.0 + vP.y) * 0.3) * vK; if (k < 0.01) discard; gl_FragColor = vec4(air((uSunC * 0.4 + uUpC) * 0.95, vP), k); }' })), root = new THREE.Group();
  root.add(m, drops); m.frustumCulled = drops.frustumCulled = false;
  const WHERE = [[150, 40], [-60, 128], [146, -78], [20, -138], [-162, 10], [60, 132]];
  return { root, tick(t) {
    const every = 44, k = Math.floor(t / every), u = (t - k * every) / every, [x, z] = WHERE[((k * 5) % 6 + 6) % 6], away = k * 1.7, s = clamp(u / 0.34), up = Math.sin(clamp(s) * Math.PI);
    root.visible = u < 0.36; if (!root.visible) return;
    const go = lerp(-9, 9, s); root.position.set(x + Math.sin(away) * go, -2.5 + 2.75 * up, z + Math.cos(away) * go); root.rotation.set(lerp(-0.2, 0.5, s) * 0.6, away, 0, 'YXZ'); uDive.value = clamp((s - 0.62) / 0.3); drops.material.uniforms.uBlow.value = clamp((s - 0.3) / 0.36); drops.material.uniforms.uFoam.value = up;
  } };
}

// ---- gold in the air behind whoever flies, and a ring of light where you sent them ---------------------------------------------------------------------------
function trail(many) {
  const from = new Float32Array(many * 4).fill(-99), how = new Float32Array(many * 4), r = rng(141), was = new THREE.Vector3(), at = new THREE.Vector3();
  const m = swarm(['from', 'how'], Array.from({ length: many }, () => [[0, -99, 0, -99], [0, 0, 0, 0]]), QUAD, paint({ ...ADD, vertex: `attribute vec4 from, how; varying vec2 vQ; varying float vK; varying vec3 vP;
    void main() { ${FACE} float t = (uTime - from.w) / (1.5 + how.w * 14.0); vK = t < 0.0 || t > 1.0 ? 0.0 : smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.6) * (0.65 + 0.35 * sin(uTime * 13.0 + how.x * 40.0)); vQ = position.xy * 2.0;
      vP = from.xyz + how.xyz * t * 1.6 + vec3(0.0, -0.5 * t * t, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP + (right * position.x + up * position.y) * how.w * step(0.001, vK), 1.0); }`, fragment: 'varying vec2 vQ; varying float vK; varying vec3 vP; void main() { float r = length(vQ); if (r > 1.0) discard; gl_FragColor = vec4(vec3(1.0, 0.62, 0.2) * vK * (pow(1.0 - r, 2.4) * 1.5 + 3.4 * exp(-r * r * 42.0)), 1.0); }' }));
  const A = m.geometry.attributes.from, H = m.geometry.attributes.how; let next = 0, owed = 0, dirty = false;
  m.onBeforeRender = () => { dirty = false; };
  return { root: m, add(p, speed, now) {
    const gone = was.distanceTo(p); if (gone > 6) { was.copy(p); return; }
    owed += gone * clamp((speed - 2.5) / 5) * 4.4;
    for (; owed > 1; owed--) {
      at.copy(was).lerp(p, r()); const k = next++ % many, s = r.in(0.05, 0.16);
      A.setXYZW(k, at.x + r.in(-0.4, 0.4), at.y + 0.9 + r.in(-0.35, 0.35), at.z + r.in(-0.4, 0.4), now); H.setXYZW(k, r.in(-0.5, 0.5), r.in(-0.3, 0.4), r.in(-0.5, 0.5), s); dirty = true;
    }
    if (dirty) A.needsUpdate = H.needsUpdate = true;
    was.copy(p);
  } };
}
function ring() {
  const uAge = { value: 9 }, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint({ ...ADD, uniforms: { uAge }, vertex: 'varying vec2 vQ; uniform float uAge; void main() { vQ = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (0.5 + 0.9 * sqrt(uAge)), 1.0); }', fragment: 'varying vec2 vQ; uniform float uAge; void main() { float r = length(vQ), k = 1.0 - uAge; if (r > 1.0) discard; gl_FragColor = vec4(vec3(1.0, 0.72, 0.32) * k * k * (smoothstep(0.55, 0.9, r) * smoothstep(1.0, 0.9, r) * 1.6 + 0.25 * (1.0 - r)), 1.0); }' }));
  m.visible = false; m.renderOrder = 6;
  return { root: m, put(p) { m.position.copy(p); m.position.y += 0.05; uAge.value = 0; m.visible = true; }, tick(dt) { if (!m.visible) return; uAge.value += dt * 1.3; if (uAge.value > 1) m.visible = false; } };
}

export function create({ scene, land, places, plants, tree = null, light, phone = false }) {
  const root = new THREE.Group(), air = motes(phone ? 170 : 420), big = whale(), near = air.material.uniforms.uNear, gold = trail(phone ? 120 : 280), sent = ring();
  root.add(halos(land, places, plants), air, falling(land, plants, tree), butterflies(plants, phone ? 90 : 220), gulls(), shafts(), sparks(), big.root, gold.root, sent.root); scene.add(root);
  void light;
  return { root, mark: (p) => sent.put(p), /** Someone flies past `p`, `speed` metres a second. */ pass: (p, speed) => { if (!calm) gold.add(p, speed, U.uTime.value); }, update(camera, dt = 0) {
    sent.tick(dt);
    // (motes are for whoever is near the ground)
    near.value = clamp((22 - (camera.position.y - Math.max(0, land.heightAt(camera.position.x, camera.position.z)))) / 10);
    big.tick(U.uTime.value);
  } };
}
