// What stands on the island between its places, as the map paints it: the flowered arch you come in by, the campfire with
// its four armchairs, a stone bridge over the stream, the great sea arch by the cove, the Fairy House in its oak stump,
// and the door to your own den.
import * as THREE from '../../vendor/three/three.module.js';
import { DEN, makeDenDoor } from '../den/door.js';
import { boulder, Cards, clamp, fbm, hewn, lerp, mergeGeometries, noise, pillow, rng, sheet, taperTube, TAU, tinted, turned, V } from '../places/kit.js';
import { paint } from './light.js';
import { lanternHead, Pile, stuffs, wedge } from './made.js';
import { at, LIGHTS, OWN, PLACES } from './plan.js';
import { crag } from './plants.js';
import { LEAF } from './stacks.js';

const lampsOf = (id, [x, y, z]) => LIGHTS.filter((l) => l.of === id).map((l) => ({ ...l, at: [l.at[0] - x, l.at[1] - y, l.at[2] - z] }));
const tube = (pts, rad, o = {}) => taperTube(pts.map((p) => V(...p)), Array.isArray(rad) ? rad : () => rad, { seg: 12, round: 8, ...o });
const LEAFS = ['#5f8a34', '#7fa33d', '#4f7634', '#93ad45'], VIOLET = ['#a98fdc', '#8d6fc6', '#bba3e6', '#7c62ba'], ROSE = ['#e59ac0', '#f3c3d8', '#d982ae'], WHITE = ['#fff8f0', '#f6ecf6'];
const colour = new THREE.Color(), tintOf = (r, list, k = 1) => colour.set(r.pick(list)).multiplyScalar(k * r.in(0.85, 1.15)).clone();

/** Leaves and blossom heaped along a line: `out(t)` gives the way they face. */
function garland(pile, points, r, { count = 220, wide = 0.34, size = 0.42, bloom = 0.45, colours = [VIOLET, WHITE, ROSE], face = V(0, 1, 0) } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), leaf = new Cards(), flower = new Cards(), star = new Cards(), n = V(), white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const t = r(), p = c.getPoint(t), a = r() * TAU, b = r.in(-1, 1), w = Math.sqrt(1 - b * b);
    n.set(Math.cos(a) * w, b, Math.sin(a) * w).addScaledVector(face, 0.7).normalize();
    const spot = p.clone().addScaledVector(n, wide * r.in(0.5, 1.1)), u = V(n.x + r.in(-0.6, 0.6), r.in(-0.6, 0.5), n.z + r.in(-0.6, 0.6)).normalize(), s = V().crossVectors(u, n).normalize().applyAxisAngle(u, r.in(-0.5, 0.5)), isBloom = r() < bloom, z = size * r.in(0.7, 1.2) * (isBloom ? 0.86 : 1), patch = colours[Math.floor(noise(t * 7 + count, i % 2 ? 3 : 9) * colours.length * 0.999)];
    (isBloom ? flower : r() < 0.2 ? star : leaf).add(spot.addScaledVector(u, -z / 2), u.multiplyScalar(z), s.multiplyScalar(z), n, isBloom ? tintOf(r, patch) : tintOf(r, LEAFS, 0.8 + 0.3 * n.y));
  }
  void white;
  for (const [cards, sheet1] of [[leaf, LEAF.round], [flower, LEAF.blossom], [star, LEAF.stars]]) if (cards.p.length) pile.add('leaves', cards.geometry(), { leaf: sheet1, sway: 0.035 });
}
/** Hanging bunches of wisteria from points, each `long` metres. */
function wisteria(pile, points, r, { long = [0.8, 1.7], size = 0.34, colours = VIOLET } = {}) {
  const c = new Cards(), n = V();
  for (const p of points) {
    const l = r.in(...long), m = Math.max(4, Math.round(l / 0.13)), a0 = r() * TAU, pale = r.in(0, 0.35);
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), a = a0 + i * 2.4, w = 0.13 * (1 - t * 0.8), z = size * (1.05 - t * 0.6) * r.in(0.85, 1.15); n.set(Math.cos(a), 0.25, Math.sin(a)).normalize();
      const u = V(Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(u, r.in(-0.4, 0.4));
      c.add(V(p[0] + Math.cos(a) * w, p[1] - t * l + z * 0.5, p[2] + Math.sin(a) * w), u.multiplyScalar(z), s.multiplyScalar(z), n, colour.set(r.pick(colours)).lerp(new THREE.Color('#f1e6fb'), clamp(pale + 0.45 * (1 - t))).multiplyScalar(r.in(0.85, 1.12)).clone());
    }
  }
  pile.add('leaves', c.geometry(), { leaf: LEAF.blossom, sway: 0.05 });
}
/** Boulders heaped at a spot, sunk in the ground. */
const heap = (pile, r, list, floor) => { for (const [x, z, s, y = 0] of list) pile.add('rock', boulder(Math.floor(r() * 60), 0.85, 5), { at: [x, floor(x, z) + y - s * 0.18, z], turn: r() * TAU, scale: s, color: new THREE.Color('#efe8de').multiplyScalar(r.in(0.85, 1.08)) }); };

// ---- the arch you come in by -----------------------------------------------------------------------------------------------------------------
function arch(land) {
  const [X, Z] = at(...OWN.arch.pin), Y = 3.4, r = rng(5), floor = (x, z) => land.heightAt(X + x, Z + z) - Y, pile = new Pile({ lamps: lampsOf('arch', [X, Y, Z]), floor }), R = 1.95, up = 2.75, pale = () => new THREE.Color('#fbf0de').multiplyScalar(r.in(0.84, 1.1));
  for (const s of [-1, 1]) {
    const x = s * (R + 0.42); pile.add('stone', hewn(1.12, 0.42, 1.12, 3 + s, 0.03), { at: [x, floor(x, 0) + 0.12, 0], color: pale() });
    let y = 0.3; for (let i = 0; y < up; i++) { const h = Math.min(r.in(0.34, 0.5), up - y + 0.02), split = i % 2 ? 0 : r.in(-0.12, 0.12); if (i % 2) pile.add('stone', hewn(0.86 + r.in(-0.03, 0.04), h - 0.02, 0.86, i + s * 11 + 40, 0.03), { at: [x, y + h / 2, 0], color: pale() }); else for (const k of [-1, 1]) pile.add('stone', hewn(0.42 - k * split, h - 0.02, 0.88 + r.in(-0.03, 0.04), i + s * 11 + k + 70, 0.03), { at: [x + k * 0.215 + split / 2, y + h / 2, 0], color: pale() }); y += h; }
    pile.add('stone', hewn(1.16, 0.2, 1.14, 90 + s, 0.03), { at: [x, up + 0.1, 0], color: pale() });
    // the lantern on its iron arm
    const lx = s * 2.75; pile.add('plain', tube([[s * 2.72, 2.5, 0.42], [s * 2.74, 2.86, 0.62], [lx, 2.84, 0.78], [lx, 2.76, 0.76]], 0.022), { color: '#2b2622' }).add('plain', lanternHead(), { at: [lx, 2.76, 0.76], scale: 1.55, solid: false });
  }
  const N = 17; for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI, w = (Math.PI * (R + 0.32)) / N - 0.02, key = i === 8, h = key ? 0.86 : 0.64 + r.in(-0.04, 0.05); pile.add('stone', hewn(w, h, 0.84 + (key ? 0.12 : r.in(-0.05, 0.05)), i + 120, 0.03), { at: [Math.cos(a) * (R + 0.32), up + 0.2 + Math.sin(a) * (R + 0.32), 0], turn: [0, 0, a - Math.PI / 2], color: pale() }); }
  const over = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * (R + 0.98), up - 0.4 + Math.sin(a) * (R + 1.42), Math.sin(i * 2.3) * 0.12]; });
  garland(pile, over, r, { count: 900, wide: 0.62, size: 0.56, bloom: 0.46 });
  for (const s of [-1, 1]) garland(pile, [[s * 2.95, 2.6, 0.1], [s * 3.15, 1.5, 0.2], [s * 3.2, 0.3, 0.3]], r, { count: 300, wide: 0.56, size: 0.52, bloom: 0.42 });
  pile.add('gnarl', tube([[-3.5, -0.3, -0.2], [-3.05, 1.2, -0.1], [-3.0, 2.7, 0.1], [-2.3, 4.2, 0], [-0.9, 5.15, 0.1], [0.8, 5.2, -0.1]], [0.17, 0.14, 0.11, 0.09, 0.06, 0.03], { seg: 34, bump: 0.25, uvLen: 3 })).add('gnarl', tube([[3.6, -0.3, 0.1], [3.1, 1, 0.2], [3.05, 2.5, -0.1], [2.5, 4.0, 0.1], [1.4, 4.95, 0]], [0.15, 0.13, 0.1, 0.07, 0.03], { seg: 30, bump: 0.25, uvLen: 3 }));
  wisteria(pile, Array.from({ length: 26 }, (_, i) => { const a = lerp(0.12, Math.PI - 0.12, i / 25) + r.in(-0.04, 0.04), f = i % 2 ? 1 : -1; return [Math.cos(a) * (R + 0.9), up + Math.sin(a) * (R + 0.95), f * r.in(0.4, 0.6)]; }), r, { long: [0.6, 1.35], size: 0.34 });
  heap(pile, r, [[-4, 0.6, 1.0], [-4.6, -0.6, 1.3], [4.1, 0.5, 1.1], [4.9, -0.4, 0.9], [-3.6, 1.5, 0.55], [3.7, 1.6, 0.5]], floor);
  // two worn posts where the steps come up from the water
  for (const [x, z] of [[-2.5, 7.4], [2.5, 7.6]]) { const y = floor(x, z); pile.add('rock', turned([[0.34, -0.3], [0.36, 0.1], [0.31, 0.5], [0.33, 0.95], [0.36, 1.05], [0.3, 1.2], [0, 1.26]], 14, 3), { at: [x, y, z], turn: r() * 6, color: '#f3ebdf' }); garland(pile, [[x - 0.2, y + 1.22, z], [x + 0.25, y + 1.24, z + 0.1]], r, { count: 16, wide: 0.12, size: 0.26, bloom: 0.2 }); }
  return { pile, at: [X, Y, Z] };
}

// ---- the campfire and its four armchairs -------------------------------------------------------------------------------------------------------
export const SEATS = [[-2.15, -1.35], [2.05, -1.45], [-2.2, 1.35], [2.25, 1.2]].map(([x, z]) => ({ at: [x, z], turn: Math.atan2(-x, -z) }));
function armchair(pile, [x, y, z], turn, cloth, back, seed) {
  const r = rng(seed), W = 0.4, put = (kind, g, o = {}) => pile.add(kind, g, { ...o, at: [0, 0, 0] }), bars = [], P = (g) => (bars.push(g), g);
  for (const s of [-1, 1]) {
    P(tube([[s * W, 0, 0.36], [s * W * 1.02, 0.3, 0.37], [s * W * 1.04, 0.6, 0.35]], 0.034)); P(tube([[s * W * 0.98, 0, -0.34], [s * W, 0.42, -0.36], [s * W * 1.0, 0.85, -0.45], [s * W * 0.96, 1.16, -0.54]], 0.034, { seg: 16 }));
    P(tube([[s * W * 1.0, 0.72, -0.43], [s * W * 1.1, 0.69, -0.1], [s * W * 1.12, 0.64, 0.25], [s * W * 1.06, 0.6, 0.42]], [0.034, 0.042, 0.046, 0.036], { seg: 16 }));
    for (let i = 0; i < 4; i++) P(tube([[s * W * 1.02, 0.36, -0.22 + i * 0.16], [s * W * 1.09, 0.66, -0.22 + i * 0.16]], 0.013, { seg: 4, round: 6 }));
    P(tube([[s * W, 0.33, 0.36], [s * W, 0.33, -0.36]], 0.03, { seg: 4 })); P(tube([[s * W, 0.13, 0.36], [s * W, 0.13, -0.35]], 0.018, { seg: 4 }));
  }
  P(tube([[-W, 0.33, 0.37], [W, 0.33, 0.37]], 0.032, { seg: 4 })); P(tube([[-W, 0.33, -0.36], [W, 0.33, -0.36]], 0.03, { seg: 4 })); P(tube([[-W * 0.97, 1.13, -0.53], [0, 1.24, -0.55], [W * 0.97, 1.13, -0.53]], 0.04, { seg: 12 })); P(tube([[-W * 0.98, 0.56, -0.38], [W * 0.98, 0.56, -0.38]], 0.024, { seg: 4 }));
  for (let i = 0; i < 7; i++) { const u = lerp(-W * 0.8, W * 0.8, i / 6); P(tube([[u, 0.56, -0.385], [u * 0.98, 0.86, -0.45], [u * 0.95, 1.16 + 0.06 * (1 - (u / W) ** 2), -0.535]], 0.014, { seg: 6, round: 6 })); }
  const weave = (g, base, stripe) => tinted(g, (p, n, c) => { const k = Math.sin(p.x * 46) * Math.sin(p.y * 46 + p.z * 46); c.set(base).lerp(new THREE.Color(stripe), clamp(k * 1.4) * 0.5); });
  const seat = weave(pillow(0.74, 0.7, 0.2), cloth, '#f2e6a4').rotateX(-Math.PI / 2).translate(0, 0.45, 0.02), rest = weave(pillow(0.56, 0.46, 0.2), back, '#ffe9b4').rotateX(-0.2).translate(0, 0.79, -0.28);
  const turnAll = (g) => g.rotateY(turn).translate(x, y, z);
  for (const g of bars) put('wood', turnAll(g), { color: new THREE.Color('#d9a066').multiplyScalar(r.in(0.9, 1.08)) });
  put('plain', turnAll(seat)); put('plain', turnAll(rest));
}
function campfire(land) {
  const [X, Z] = at(...PLACES.campfire.pin), Y = PLACES.campfire.y, r = rng(9), floor = (x, z) => land.heightAt(X + x, Z + z) - Y, pile = new Pile({ lamps: lampsOf('campfire', [X, Y, Z]), floor }), pale = ['#f3e3cf', '#e4d4c4', '#fff0dc', '#d8cabd'];
  for (let i = 0; i < 13; i++) pile.add('stone', wedge(0.74, 1.12, (i / 13) * TAU, ((i + 1) / 13) * TAU, 0.3 + r.in(-0.03, 0.05), i + 2, 0.02), { color: r.pick(pale) });
  // coals: dark, and lit from under
  pile.add('plain', tinted(new THREE.CircleGeometry(0.8, 40, 0, TAU).rotateX(-Math.PI / 2).toNonIndexed(), (p, n, c) => { const k = clamp(1.2 - Math.hypot(p.x, p.z) * 1.5) * noise(p.x * 9, p.z * 9 + 3); c.setRGB(k > 0.42 ? 6 * k : 0.05 + k * 0.4, k > 0.42 ? 1.5 * k : 0.035 + k * 0.05, k > 0.42 ? 0.25 : 0.03); }), { at: [0, 0.12, 0], solid: false });
  for (let i = 0; i < 40; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.62; pile.add('plain', tinted(boulder(i, 0, 1), (p, n, c) => (n.y > 0.2 || r() < 0.4 ? c.setRGB(0.045, 0.036, 0.034) : c.setRGB(4.4, 1.1, 0.16))), { at: [Math.sin(a) * d, 0.14, Math.cos(a) * d], turn: a, scale: r.in(0.05, 0.1), solid: false }); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, d = r.in(0.46, 0.56); pile.add('bark', tube([[Math.sin(a) * d, 0.1, Math.cos(a) * d], [Math.sin(a) * d * 0.5, 0.42, Math.cos(a) * d * 0.5], [-Math.sin(a) * 0.06, r.in(0.74, 0.9), -Math.cos(a) * 0.06]], [0.085, 0.075, 0.05], { seg: 9, bump: 0.3, seed: i, uvLen: 1.2 }), { color: '#8a6a52', solid: false }); }
  const cloth = ['#c4b83a', '#d2a93a', '#b9b244', '#c8bb3e'], back = ['#cf9a3c', '#a9632f', '#c98d3a', '#b7a83c'];
  SEATS.forEach((s, i) => armchair(pile, [s.at[0], floor(...s.at), s.at[1]], s.turn, cloth[i], back[i], i + 3));
  // a stump for two mugs, and a guitar left leaning
  pile.add('bark', turned([[0.26, -0.05], [0.24, 0.1], [0.23, 0.36], [0.22, 0.4]], 18, 3), { at: [0.1, floor(0.1, -2.2), -2.2], color: '#c0a080' }).add('wood', new THREE.CircleGeometry(0.22, 22).rotateX(-Math.PI / 2), { at: [0.1, floor(0.1, -2.2) + 0.4, -2.2], color: '#f0cfa0' });
  for (const [x, z, c] of [[0.02, -2.26, '#7f9fb0'], [0.19, -2.13, '#c9775a']]) pile.add('shiny', turned([[0.001, 0.005], [0.036, 0.005], [0.043, 0.03], [0.041, 0.095], [0.036, 0.095], [0.034, 0.02], [0.001, 0.018]], 18, 0), { at: [x, floor(0.1, -2.2) + 0.4, z], color: c, solid: false }).add('shiny', tube([[0.04, 0.08, 0], [0.068, 0.07, 0], [0.066, 0.035, 0], [0.04, 0.025, 0]], 0.007, { round: 6 }), { at: [x, floor(0.1, -2.2) + 0.4, z], turn: z * 7, color: c, solid: false });
  { const g = [], s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, q = 0.17 + 0.03 * Math.cos(a * 2) - 0.036 * Math.exp(-60 * (((a / Math.PI) % 1) - 0.5) ** 2) - 0.028 * Math.cos(a); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, -Math.cos(a) * q * 1.28); }
    g.push([new THREE.ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 4 }).translate(0, 0.24, 0), '#e0a45c'], [new THREE.CircleGeometry(0.045, 20).translate(0, 0.3, 0.0955), '#2a1a10'], [new THREE.BoxGeometry(0.05, 0.42, 0.026).translate(0, 0.66, 0.082), '#5b3a22'], [new THREE.BoxGeometry(0.075, 0.13, 0.024).translate(0, 0.92, 0.076), '#7a4d2b'], [new THREE.BoxGeometry(0.12, 0.018, 0.02).translate(0, 0.15, 0.1), '#3a2415']);
    for (const [q, c] of g) pile.add('wood', q, { at: [-2.95, floor(-2.95, -0.75) + 0.02, -0.75], turn: [-0.24, 0.9, 0.06], color: c, solid: false }); }
  heap(pile, r, [[-4.6, -2.6, 0.9], [-4.9, -1.4, 0.6], [4.6, -1.8, 0.7], [4.9, 2.2, 0.6]], floor);
  return { pile, at: [X, Y, Z] };
}
/** The fire: tongues of flame on a few sheets that turn to face you. */
function flames([x, y, z]) {
  const g = new THREE.InstancedBufferGeometry(), n = 5; g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('one', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1, -0.22, 0.14, 1, 0.66, 0.24, 0.1, 2, 0.72, 0.03, -0.24, 3, 0.6, -0.05, 0.27, 4, 0.5]), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, paint({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertex: 'attribute vec4 one; varying vec2 vQ; varying vec3 vP; varying float vS; void main() { vec3 c = (modelMatrix * vec4(one.x, 0.0, one.y, 1.0)).xyz; vec2 d = normalize(cameraPosition.xz - c.xz); vQ = position.xy; vS = one.z; vP = c + vec3(d.y, 0.0, -d.x) * position.x * 1.5 * one.w + vec3(0.0, position.y * 2.05 * one.w, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragment: /* glsl */ `
    varying vec2 vQ; varying vec3 vP; varying float vS;
    void main() { float t = uTime * 1.25 + vS * 7.3; vec2 p = vec2(vQ.x * 2.0, vQ.y); float a = noise2(vec2(p.x * 1.7 + vS * 3.0, p.y * 2.3 - t * 1.5)), b = noise2(vec2(p.x * 4.2 - vS, p.y * 4.4 - t * 2.7));
      float x = p.x + (a - 0.5) * 1.1 * p.y + (b - 0.5) * 0.34 * p.y, w = 0.6 * smoothstep(-0.12, 0.2, p.y) * (1.0 - smoothstep(0.12, 0.94, p.y + (b - 0.5) * 0.34));
      if (w < 0.004) discard; float d = abs(x) / w, body = (1.0 - smoothstep(0.55, 1.0, d)) * smoothstep(0.004, 0.05, w); if (body < 0.01) discard;
      float heat = clamp((1.0 - d) * 1.05 + 0.3 - p.y * 0.85 + (a - 0.5) * 0.6, 0.0, 1.0); vec3 c = mix(vec3(0.5, 0.03, 0.002), vec3(0.8, 0.14, 0.006), smoothstep(0.0, 0.45, heat)); c = mix(c, vec3(0.95, 0.34, 0.025), smoothstep(0.42, 0.85, heat)); c = mix(c, vec3(1.0, 0.62, 0.14), smoothstep(0.84, 1.0, heat));
      float k = body * mix(0.3, 0.8, heat) * smoothstep(0.0, 0.05, p.y); gl_FragColor = vec4(air(c * mix(0.75, 1.0, heat), vP) * k, k * 0.85); }` }));
  m.position.set(x, y, z); m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

// ---- the bridge over the stream -------------------------------------------------------------------------------------------------------------------------
function bridge(land) {
  const A = [50.4, 64.75], B = [58.2, 63.9], long = Math.hypot(B[0] - A[0], B[1] - A[1]), way = Math.atan2(B[0] - A[0], B[1] - A[1]), X = (A[0] + B[0]) / 2, Z = (A[1] + B[1]) / 2, ya = land.heightAt(...A) + 0.03, yb = land.heightAt(...B) + 0.03, Y = 0, r = rng(15);
  const floor = (x, z) => land.heightAt(X + x, Z + z), pile = new Pile({ floor: () => -9 }), W = 1.45, line = (t) => lerp(ya, yb, t) + Math.sin(Math.PI * t) * 0.62, S = Math.sin(way), C = Math.cos(way), put = (g, across, t, y, o = {}) => pile.add(o.kind ?? 'stone', g, { at: [S * (t - 0.5) * long + C * across, y, C * (t - 0.5) * long - S * across], turn: [o.tilt ?? 0, way, 0], color: new THREE.Color('#f3e8d6').multiplyScalar(r.in(0.84, 1.08)), ...o });
  const n = 21; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, tilt = -Math.atan2(line(t + 0.02) - line(t - 0.02), long * 0.04); let x = -W; while (x < W - 0.05) { const w = Math.min(r.in(0.6, 1.25), W - x), q = W - (x + w) < 0.35 ? W - x : w; put(hewn(q - 0.025, 0.2, long / n - 0.02, i * 7 + Math.round(x * 9), 0.02), x + q / 2, t, line(t) - 0.1, { tilt }); x += q; } }
  for (const s of [-1, 1]) {
    // the ring of the arch, the wall over it, and the low rail with moss along it
    for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13) * Math.PI, half = long * 0.27; put(hewn(0.5, 0.42, 0.34, i + 300 + s, 0.03), s * (W + 0.02), 0.5 + (Math.cos(a) * half) / long, 2.9 + Math.sin(a) * 1.3, { turn: [0, way, 0], color: '#e9dcc8' }); }
    pile.add('rock', sheet(26, 5, (u, v, p) => { const t = u, d = (t - 0.5) * long, top = line(t) - 0.1, half = long * 0.27, low = Math.abs(d) < half ? 2.9 + Math.sqrt(1 - (d / half) ** 2) * 1.42 : Math.min(top - 0.1, floor(S * d + C * s * W, C * d - S * s * W) - 0.3), y = lerp(Math.min(low, top), top, v); p.set(S * d + C * s * (W + 0.01), y, C * d - S * s * (W + 0.01)); }, (u, v) => [u * 3.4, v * 1.1]), { color: '#efe6d8' });
    for (let i = 0; i < 15; i++) { const t = (i + 0.5) / 15, tilt = -Math.atan2(line(t + 0.02) - line(t - 0.02), long * 0.04); put(hewn(0.3, 0.42 + r.in(-0.03, 0.05), long / 15 - 0.015, i + 200 + s * 30, 0.03), s * (W + 0.05), t, line(t) + 0.2, { tilt }); }
    for (const e of [0.015, 0.985]) put(hewn(0.46, 0.95, 0.46, 400 + s + e * 9, 0.03), s * (W + 0.1), e, line(e) + 0.38);
    garland(pile, [0.05, 0.25, 0.5, 0.75, 0.95].map((t) => { const d = (t - 0.5) * long; return [S * d + C * s * (W + 0.12), line(t) + 0.36, C * d - S * s * (W + 0.12)]; }), r, { count: 110, wide: 0.17, size: 0.3, bloom: 0.36 });
  }
  pile.add('rock', sheet(16, 8, (u, v, p) => { const a = Math.PI * u, half = long * 0.265, d = Math.cos(a) * half, x = lerp(-W, W, v); p.set(S * d + C * x, 2.9 + Math.sin(a) * 1.36, C * d - S * x); }, (u, v) => [u * 2.4, v * 1.2]), { open: 0.4, color: '#cfc6b8' });
  return { pile, at: [X, Y, Z] };
}

// ---- the great arch in the sea ---------------------------------------------------------------------------------------------------------------------------
function seaArch(land) {
  const X = 104, Z = 72, r = rng(21), pile = new Pile({ floor: () => -9 }), shapes = [5, 9, 14, 21].map((s) => crag(s, 1).wood), tops = [];
  const run = (list, seed) => {
    const pts = list.map(([x, z, y]) => V(x - X, y, z - Z)), rad = (t) => { const k = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)); return lerp(list[i][3], list[i + 1][3], k - i); }, g = taperTube(pts, rad, { seg: 46, round: 26, seed, uvLen: 1 }), P = g.attributes.position, N = g.attributes.normal, a = V(), n = V(), uv = g.attributes.uv, col = new Float32Array(P.count * 3), c = new THREE.Color(), moss = new THREE.Color('#8a9a45');
    // (worn in layers, and broken in blocks)
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); const h = (a.y + 0.2 * a.x + 0.5 * noise(a.x * 0.6, a.z * 0.6 + seed)) / 1.15, f = h - Math.floor(h), k = (fbm(a.x * 0.55 + seed, a.y * 0.55, a.z * 0.55) - 0.5) * 1.9 - 0.26 * Math.exp(-((f - 0.5) ** 2) / 0.012); a.addScaledVector(n, k); P.setXYZ(i, a.x, a.y, a.z); uv.setXY(i, uv.getX(i) * 5, a.y * 0.2 + uv.getY(i) * 5); }
    g.computeVertexNormals();
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); const up = N.getY(i), t = fbm(a.x * 0.7, a.y * 0.7, a.z * 0.7 + seed); c.set('#efe6da').multiplyScalar(0.72 + 0.5 * t).multiplyScalar(a.y < 0.9 ? 0.62 : 1); c.lerp(moss, clamp((up - 0.35) * 1.8 + (t - 0.5) * 2) * clamp((a.y - 2) / 2) * 0.9); col.set([c.r, c.g, c.b], i * 3); if (up > 0.55 && a.y > 4) tops.push([a.x, a.y, a.z]); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); pile.add('rock', g);
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < list.length * 9; i++) { const t = r(), p = curve.getPointAt(t), q = r() * TAU, w = curve.getTangentAt(t), s1 = V().crossVectors(w, V(0, 1, 0.01)).normalize(), s2 = V().crossVectors(s1, w), out = s1.multiplyScalar(Math.cos(q)).addScaledVector(s2, Math.sin(q)), size = r.in(0.7, 1.7) * (p.y < 2 ? 1.35 : 1), o = p.clone().addScaledVector(out, rad(t) * 0.78); if (out.y > 0.55 && p.y > 5) continue; pile.add('rock', r.pick(shapes).clone(), { at: o.toArray(), turn: [r.in(-0.5, 0.5), r() * TAU, r.in(-0.5, 0.5)], scale: size, color: new THREE.Color('#fff4e6').multiplyScalar(r.in(1.15, 1.5) * (o.y < 0.8 ? 0.7 : 1)) }); }
  };
  run([[90.5, 60.5, 0.5, 3.2], [95.5, 66, 4.2, 3.2], [100.4, 71, 8.2, 2.4], [105.6, 74.6, 9.9, 1.8], [110.4, 77.2, 7.9, 2.1], [113.3, 78.8, 3, 3], [114.2, 79.4, -3.5, 4]], 4);
  run([[101.4, 71.8, 7.8, 2.1], [100, 73, 3.8, 2.7], [99.2, 73.8, -3.5, 3.7]], 9);
  for (const [x, z, s] of [[93, 72, 1.5], [95.5, 75.5, 2], [103.4, 77.5, 1.4], [108.5, 81.5, 1.8], [117.5, 77, 2.2], [118.8, 82, 1.5], [96.5, 70.5, 2.4], [112, 84, 1.6]]) pile.add('rock', r.pick(shapes).clone(), { at: [x - X, 0, z - Z], turn: r() * TAU, scale: s, color: '#c9c0b6' });
  // wisteria over both its edges, ferns and golden leaves on its back
  const edge = []; for (const [x, y, z] of tops) if (r() < 0.055) edge.push([x + r.in(-0.4, 0.4), y - 0.1, z + r.in(-0.4, 0.4)]);
  const c = new Cards(), n = V(0, 1, 0), bloom = new Cards();
  for (const [x, y, z] of tops) { const k = r(); if (k < 0.3) { const a = r() * TAU, s = r.in(0.7, 1.25), lift = r.in(0.2, 0.8), u = V(Math.cos(a), lift, Math.sin(a)).normalize(); c.add(V(x, y - 0.1, z), u.clone().multiplyScalar(s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), n, tintOf(r, k < 0.05 ? ['#d6cb45', '#c9bd3e'] : LEAFS)); } else if (k < 0.42) { const a = r() * TAU, s = r.in(0.5, 0.9); bloom.add(V(x, y - 0.1, z), V(Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5).multiplyScalar(s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), n, tintOf(r, VIOLET)); } }
  pile.add('leaves', c.geometry(), { leaf: LEAF.maple, sway: 0.04 }).add('leaves', bloom.geometry(), { leaf: LEAF.blossom, sway: 0.04 });
  garland(pile, [[91, 60.8, 3.2], [95.5, 66, 7.2], [100.4, 71, 10.4], [105.6, 74.6, 11.6], [110.4, 77.2, 9.9], [112.6, 78.4, 6.6]].map(([x, z, y]) => [x - X, y, z - Z]), r, { count: 1500, wide: 1.7, size: 1.15, bloom: 0.36, colours: [VIOLET, VIOLET, WHITE] });
  const rim = []; for (const [x, y, z] of tops) { const a = r() * TAU; if (r() < 0.24 && y > 5) rim.push([x + Math.cos(a) * 1.5, y - 0.55, z + Math.sin(a) * 1.5]); }
  wisteria(pile, [...edge, ...rim], r, { long: [0.9, 2.8], size: 0.52 });
  return { pile, at: [X, 0, Z] };
}

// ---- the Fairy House: a round green door in a hollow oak stump ----------------------------------------------------------------------------------------------
function fairyHouse(land) {
  const [X, Z] = at(...OWN.fairy.pin), Y = land.heightAt(X, Z), r = rng(31), floor = (x, z) => land.heightAt(X + x, Z + z) - Y, R = 0.62, up = 0.86, front = 1.12, pile = new Pile({ lamps: [{ at: [0.05, 1.25, 0.1], color: [1, 0.6, 0.26], power: 4.6, reach: 3 }, { at: [0, up, 1.6], color: [1, 0.6, 0.26], power: 1.1, reach: 4 }, { at: [1.02, 1.5, 0.98], color: [1, 0.6, 0.26], power: 0.8, reach: 3 }], floor });
  for (let i = 0; i < 13; i++) {
    // ropes of bark, parted round the door
    const a0 = (i / 13) * TAU + 0.24, side = Math.atan2(Math.sin(a0), Math.cos(a0)), near = Math.abs(side) < 0.75, a = near ? Math.sign(side) * Math.max(0.8, Math.abs(side)) : side, on = (q, y, b = a, t = 0.3) => [Math.sin(b) * q, y, Math.cos(b) * q, t], l = r.in(1.9, 2.8);
    const L = [on(l, floor(Math.sin(a) * l, Math.cos(a) * l) - 0.2, a + r.in(-0.2, 0.2), 0.04), on(l * 0.7, 0.1, a + r.in(-0.1, 0.1), 0.13), on(1.25, 0.36, a, 0.24), on(1.06, 0.95, a, 0.29), on(0.96, 1.75, near ? a * 0.72 : a + 0.12, 0.28), on(0.86, 2.3, near ? a * 0.45 : a + 0.22, 0.24), on(r.in(0.7, 1.05), r.in(2.6, 3.1), a + 0.35, 0.08)];
    const pts = L.map((p) => V(p[0], p[1], p[2])); pile.add('gnarl', taperTube(pts, L.map((p) => p[3]), { seg: 34, round: 10, bump: 0.2, seed: i, uvLen: 1.6 }), { color: '#cbb9a2' });
  }
  // the hollow: walls, a floor, a shelf, a stool that is a toadstool, and a table laid for one small guest
  pile.add('gnarl', sheet(40, 12, (u, v, p) => { const a = lerp(0.66, TAU - 0.66, u), q = 0.99 - 0.1 * v; p.set(Math.sin(a) * q, v * 2.45, Math.cos(a) * q); }, (u, v) => [u * 5, v * 1.4]), { color: '#d8c0a0', open: 0.25 }).add('gnarl', new THREE.CircleGeometry(0.95, 26).rotateX(-Math.PI / 2).translate(0, 2.42, 0), { color: '#b79f86', open: 0.4 }).add('gnarl', sheet(14, 6, (u, v, p) => { const a = lerp(-0.72, 0.72, u), q = 0.99; p.set(Math.sin(a) * q, lerp(up + R + 0.02, 2.45, v), Math.cos(a) * q); }, (u, v) => [u * 1.4, v * 0.6]), { color: '#b79f86', open: 0.6 });
  pile.add('wood', new THREE.CircleGeometry(0.98, 30).rotateX(-Math.PI / 2).translate(0, 0.26, 0.05), { color: '#e6c79a', open: 0.3 }).add('plain', tinted(new THREE.CircleGeometry(0.5, 30).rotateX(-Math.PI / 2).toNonIndexed(), (p, n, c) => { const q = Math.hypot(p.x, p.z) / 0.5; c.set(q > 0.86 ? '#caa85a' : Math.sin(q * 22) > 0.2 ? '#5f7a48' : '#8a4a52'); }), { at: [0, 0.275, 0.2], open: 0.4 });
  pile.add('wood', new THREE.CylinderGeometry(0.24, 0.24, 0.035, 24), { at: [-0.18, 0.72, -0.34], color: '#e9c08a', open: 0.4 }).add('bark', new THREE.CylinderGeometry(0.05, 0.09, 0.44, 10), { at: [-0.18, 0.49, -0.34], color: '#c9a98a', open: 0.3 }).add('plain', new THREE.CylinderGeometry(0.02, 0.022, 0.1, 10), { at: [-0.22, 0.79, -0.36], color: '#f6ead0' }).add('plain', new THREE.SphereGeometry(0.018, 10, 8).scale(1, 2, 1), { at: [-0.22, 0.87, -0.36], color: new THREE.Color(9, 5, 1.6), solid: false }).add('shiny', turned([[0.001, 0], [0.05, 0.004], [0.07, 0.03], [0.066, 0.03], [0.001, 0.012]], 18, 0), { at: [-0.08, 0.74, -0.28], color: '#9fb6c4', solid: false });
  pile.add('wood', new THREE.BoxGeometry(0.9, 0.03, 0.16), { at: [0.14, 1.36, -0.78], color: '#d9b083', open: 0.4 }); for (const [x, c, h] of [[-0.2, '#8a4a52', 0.17], [-0.15, '#4f6a7a', 0.2], [-0.1, '#c9a24c', 0.16], [-0.05, '#5d7a45', 0.19]]) pile.add('plain', new THREE.BoxGeometry(0.04, h, 0.12), { at: [x, 1.376 + h / 2, -0.77], color: c, open: 0.5, solid: false }); for (const [x, c] of [[0.12, '#c98d4a'], [0.26, '#8fa86a'], [0.42, '#b98fc6']]) pile.add('shiny', turned([[0.001, 0], [0.045, 0], [0.056, 0.06], [0.036, 0.11], [0.04, 0.13], [0.001, 0.13]], 16, 3), { at: [x, 1.376, -0.77], color: c, open: 0.5, solid: false });
  // the doorway, its ring of old wood, the warm room behind it, and the green door thrown back
  pile.add('wood', new THREE.TorusGeometry(R + 0.05, 0.1, 10, 40).translate(0, up, front), { color: '#c79763' }).add('gnarl', sheet(40, 2, (u, v, p) => { const a = u * TAU; p.set(Math.cos(a) * (R + 0.02), up + Math.sin(a) * (R + 0.02), lerp(front, 0.72, v)); }, (u, v) => [u * 4, v * 0.3]), { color: '#c9ac88', open: 0.3 });
  pile.add('wood', new THREE.ExtrudeGeometry(new THREE.Shape().absarc(R, 0, R - 0.01, 0, TAU), { depth: 0.06, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 40 }).translate(0, 0, -0.03), { at: [R + 0.02, up, front + 0.06], turn: -1.12, color: '#a8bd86' });
  for (let i = 1; i < 6; i++) { const x = (i / 6) * R * 2, h = Math.sqrt(R * R - (x - R) ** 2) * 2 - 0.05; pile.add('plain', new THREE.BoxGeometry(0.012, h, 0.082), { at: [R + 0.02 + x * Math.cos(1.12), up, front + 0.06 + x * Math.sin(1.12)], turn: -1.12, color: '#26301f', solid: false }); }
  for (const y of [-0.3, 0.3]) pile.add('shiny', new THREE.BoxGeometry(0.62, 0.05, 0.016).translate(0.36, y, 0.038), { at: [R + 0.02, up, front + 0.06], turn: -1.12, color: '#a8803c', solid: false });
  pile.add('shiny', new THREE.SphereGeometry(0.05, 14, 10).translate(1.08, 0, 0.07), { at: [R + 0.02, up, front + 0.06], turn: -1.12, color: '#d8a94c', solid: false });
  // a round window, a lantern, the step, leaves over the broken top
  pile.add('wood', new THREE.TorusGeometry(0.16, 0.035, 8, 24), { at: [-0.72, 1.62, 0.86], turn: -0.7, color: '#c79763' }).add('plain', new THREE.CircleGeometry(0.155, 24), { at: [-0.72, 1.62, 0.86], turn: -0.7, color: new THREE.Color(5.2, 2.7, 0.9), solid: false }).add('plain', tube([[0.78, 1.72, 0.72], [0.98, 1.86, 0.9], [1.02, 1.8, 0.92]], 0.012), { color: '#2b2622', solid: false }).add('plain', lanternHead(), { at: [1.02, 1.79, 0.92], scale: 0.8, solid: false });
  for (let i = 0; i < 3; i++) pile.add('stone', wedge(0.02 + i * 0.001, 0.62 + i * 0.34, -1.4, 1.4, 0.24 - i * 0.09, i + 9), { at: [0, 0, front + 0.05], color: '#f2e5d2' });
  garland(pile, [[-0.9, 2.5, 0], [-0.3, 2.75, 0.5], [0.5, 2.8, 0.3], [0.9, 2.5, -0.3], [0.1, 2.7, -0.7], [-0.7, 2.5, -0.5]], r, { count: 210, wide: 0.42, size: 0.5, bloom: 0.08 });
  garland(pile, [[-1.05, 0.2, 0.7], [-0.95, 1.1, 0.8], [-0.7, 1.9, 0.75], [0, 2.1, 0.85]], r, { count: 80, wide: 0.12, size: 0.24, bloom: 0.25 });
  // toadstools, large and small, red with white flecks
  const CAP = [[0.05, 0], [0.5, -0.03], [0.62, 0.04], [0.56, 0.24], [0.34, 0.42], [0, 0.5]], rim = new THREE.SplineCurve(CAP.slice(2).map(([a, b]) => new THREE.Vector2(a, b)));
  const cap = (s) => { const q = rng(Math.floor(s * 99)), red = tinted(turned(CAP, 26, 5).toNonIndexed(), (p, n, c) => c.set(n.y < -0.2 ? '#ead9bd' : '#b8372c').multiplyScalar(n.y < -0.2 ? 0.8 : 0.85 + 0.3 * p.y)), out = [red];
    for (let i = 0; i < 17; i++) { const t = 0.08 + Math.sqrt(i / 17) * 0.86, w = rim.getPoint(1 - t), a = i * 2.4 + q.in(-0.3, 0.3), f = rim.getTangent(1 - t), g = new THREE.SphereGeometry(q.in(0.035, 0.075), 9, 5).scale(1, 0.32, 1).toNonIndexed(), tilt = Math.atan2(-f.y, -f.x); g.rotateZ(-Math.PI + tilt + (tilt < 0 ? TAU : 0)); g.translate(w.x + 0.004, w.y + 0.004, 0).rotateY(a); out.push(tinted(g, (p, n, c) => c.set('#fff4e4'))); }
    return mergeGeometries(out); };
  for (const [x, z, s] of [[-1.7, 1.35, 0.95], [1.75, 1.5, 0.6], [-1.25, 1.95, 0.4], [2.15, 0.9, 0.42], [-2.3, 0.7, 0.5], [1.35, 2.15, 0.3], [-2.0, 2.0, 0.28], [2.5, 1.6, 0.26]]) { const y = floor(x, z), lean = r.in(-0.1, 0.1); pile.add('shiny', cap(s), { at: [x + lean * s, y + 0.62 * s, z], turn: [lean, r() * 6, lean], scale: s }).add('plain', tinted(turned([[0.2, -0.1], [0.16, 0.1], [0.12, 0.4], [0.14, 0.66]], 14, 3), (p, n, c) => c.set('#f0e4cc').multiplyScalar(0.7 + p.y * 0.5)), { at: [x, y, z], scale: s }); }
  return { pile, at: [X, Y, Z] };
}

export function create({ scene, land, stacks, sharp = true }) {
  const flick = { value: 1 }, use = stuffs(stacks, { sharp }), root = new THREE.Group(), solids = {}, made = {};
  for (const [id, f] of Object.entries({ arch, campfire, bridge, seaArch, fairy: fairyHouse })) { const { pile, at: p } = f(land), g = pile.build(use); g.position.set(...p); g.name = id; root.add(g); solids[id] = g.userData.solid; made[id] = g; }
  const [fx, fz] = at(...PLACES.campfire.pin), fire = flames([fx, PLACES.campfire.y + 0.14, fz]); root.add(fire);
  const [dx, dz] = at(...OWN.den.pin), den = makeDenDoor(); den.position.set(dx, land.heightAt(dx, dz) - 0.04, dz); den.scale.setScalar(1.18); den.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); root.add(den); made.den = den;
  { const r = rng(44), p = new Pile({ floor: () => -9 }); garland(p, [[-0.75, 2.5, 0], [-0.2, 2.9, 0.4], [0.5, 2.8, 0.2], [0.8, 2.5, -0.1], [0, 3.1, -0.3], [-0.5, 2.6, -0.6], [0.4, 2.6, -0.6]], r, { count: 520, wide: 0.62, size: 0.5, bloom: 0.2, colours: [VIOLET] }); const g = p.build(use); g.position.copy(den.position); g.scale.setScalar(1.18); root.add(g); }
  scene.add(root); void flick; void DEN;
  let t = 0;
  return { root, made, solids, update(camera, dt = 0) { t += dt; den.userData.tick?.(t); } };
}
