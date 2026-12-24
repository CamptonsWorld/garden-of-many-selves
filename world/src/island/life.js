// What moves on the island of its own accord: the bloom of every lamp, motes in the sun that turn to fireflies after dark,
// falling petals and leaves, light slanting through the great Tree, sparks from the fire, gold behind whoever flies, and
// the creatures (creatures.js). All of it is worked out by the graphics card from the clock, a few draws in all; with
// reduced motion it stays where it is.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, rng, TAU } from '../places/kit.js';
import { butterflies, gulls, whale } from './creatures.js';
import { paint, U } from './light.js';
import { at, LIGHTS, PLACES } from './plan.js';
import { ADD, FACE, QUAD, swarm } from './swarm.js';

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

// ---- falling petals, falling leaves (what comes down right before the eye folds away: it would be a flat shape as big as a hand) -----------------------------------------------------------------------------------------------------------------------
function falling(land, plants, tree) {
  const r = rng(81), list = [], c = new THREE.Color();
  for (const g of plants.groups) if (g.name === 'blossom') for (let i = 0; i < g.n; i++) { const [x, y, z, s] = g.at.subarray(i * 4, i * 4 + 4); for (let k = 0; k < 4; k++) { const a = r() * TAU, d = Math.sqrt(r()) * 3.6 * s; list.push([[x + Math.cos(a) * d, y + 5 * s, z + Math.sin(a) * d, 5 * s + 0.4], [g.tint[i * 3] ** 2.2, g.tint[i * 3 + 1] ** 2.2, g.tint[i * 3 + 2] ** 2.2, r() + 0.001]]); } }
  for (const [x, y, z, w] of tree?.pads ?? []) for (let k = 0; k < 2; k++) { const a = r() * TAU, d = Math.sqrt(r()) * w, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d; c.set(r.pick(['#d6cb45', '#c3ba40', '#a9b13c'])); list.push([[gx, y, gz, y - land.heightAt(gx, gz)], [c.r, c.g, c.b, -(r() + 0.001)]]); }
  return swarm(['from', 'tone'], list, { pos: [-0.5, 0, 0, 0, -0.32, 0.12, 0.5, 0, 0, 0, 0.32, 0.12], idx: [0, 1, 2, 0, 2, 3] }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 from, tone; varying vec3 vP, vN, vC; varying float vK;
    void main() { float s = abs(tone.w), big = tone.w < 0.0 ? 0.2 : 0.075, t = fract(uTime * (tone.w < 0.0 ? 0.62 : 0.5) / from.w + s * 13.7), a = uTime * (1.1 + s) + s * 40.0; vec3 p = from.xyz + vec3(sin(a) * 0.45 + t * 1.6 * sin(s * 50.0) + t * 0.9, -t * from.w, cos(a * 0.8) * 0.45 + t * 1.3 * cos(s * 31.0));
      vec3 x = normalize(vec3(cos(a), 0.45 * sin(a * 1.3), sin(a))), y = normalize(cross(vec3(0.3 * sin(a), 1.0, 0.2), x)), n = cross(x, y); float far = distance(p, uEye), grow = 1.0 + smoothstep(14.0, 60.0, far) * 1.6; vK = 1.0 - smoothstep(60.0, 95.0, far); vP = p + (x * position.x + y * position.y + n * position.z) * big * grow * step(0.001, vK) * smoothstep(0.7, 1.7, far); vN = n; vC = tone.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: 'varying vec3 vP, vN, vC; varying float vK; void main() { fade(vK); vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(air(lit(vC, n, vP, 0.9, vec3(0.0), 0.5, 0.0), vP), 1.0); }' }));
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
  return { root, mark: (p) => sent.put(p), /** The whale leaps (creatures.js). */ leap: calm ? () => {} : big.leap, leaping: big.seen, /** Someone flies past `p`, `speed` metres a second. */ pass: (p, speed) => { if (!calm) gold.add(p, speed, U.uTime.value); }, update(camera, dt = 0) {
    sent.tick(dt);
    // (motes are for whoever is near the ground)
    near.value = clamp((22 - (camera.position.y - Math.max(0, land.heightAt(camera.position.x, camera.position.z)))) / 10);
    big.tick(U.uTime.value);
  } };
}
