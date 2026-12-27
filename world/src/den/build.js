// The den's workbench. Every piece in the den is put together here from a few shared paints, its colours laid on as
// vertex tints. So one chair in twelve colours still uses one paint, and when nobody is decorating a whole den full of
// things is poured into a handful of meshes (den.js, `pour`).
import * as THREE from '../../vendor/three/three.module.js';
import { bloomTexture, boulder, canvasTexture, Cards, clamp, ease, fbm, growTree, hewn, leafMaterial, leafTexture, mergeGeometries, pillow, rng, rounded, sheet, strokes, taperTube, TAU, time, turned, V } from '../places/kit.js';

export { boulder, clamp, ease, fbm, hewn, pillow, rng, rounded, sheet, taperTube, TAU, time, turned, V, THREE };
export const col = (c) => (c?.isColor ? c.clone() : new THREE.Color(c));
/** A colour part of the way to another. */
export const mix = (a, b, k) => col(a).lerp(col(b), k);
export const dark = (c, k = 0.35) => mix(c, '#1d1410', k);
export const pale = (c, k = 0.35) => mix(c, '#fff6e2', k);

// ---- the shared paints, each made once when first asked for -----------------------------------------------------------
const made = new Map();
const once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
const grain = (seed, base, tones, o, extra) => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  strokes(g, w, h, rng(seed), o.n ?? 420, tones, o);
  extra?.(g, w, h, rng(seed + 1));
}, { repeat: [1, 1] });
const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...o });

const WATER = { uTime: time, uSky: { value: new THREE.Color('#bcd6e6') }, uLit: { value: 1 } };
/** The hour's light on water: den.js sets it. */
export const waterLight = (sky, lit) => { WATER.uSky.value.set(sky); WATER.uLit.value = lit; };

const PAINTS = {
  wood: () => std({ map: grain(1, '#d8d0c6', ['#a99f94', '#f1ebe2', '#bdb3a7', '#8f857b', '#fffaf2'], { len: [50, 190], wide: [1, 6], angle: Math.PI / 2, spread: 0.05, alpha: [0.1, 0.42] }, (g, w, h, r) => strokes(g, w, h, r, 60, ['#6f655c'], { len: [40, 140], wide: [0.6, 1.5], angle: Math.PI / 2, spread: 0.04, alpha: [0.3, 0.6] })), roughness: 0.78, side: THREE.DoubleSide }),
  stone: () => std({ map: grain(3, '#d6d1cb', ['#fbf7f1', '#aaa49e', '#c4beb7', '#948e89', '#e8e3dc'], { len: [8, 46], wide: [4, 18], angle: 0.4, spread: 3, alpha: [0.08, 0.3] }), roughness: 0.94 }),
  cloth: () => std({ map: grain(5, '#e2dcd5', ['#fffaf4', '#bdb6ae', '#d1cac2'], { n: 260, len: [20, 90], wide: [4, 15], spread: 3, alpha: [0.05, 0.16] }, (g, w, h) => { g.globalAlpha = 0.16; for (let i = 0; i < w; i += 4) { g.fillStyle = i % 8 ? '#fff' : '#8d857d'; g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); } g.globalAlpha = 1; }), roughness: 1, side: THREE.DoubleSide }),
  plain: () => std({ map: grain(7, '#ebe6e0', ['#ffffff', '#cbc5be', '#ddd7cf'], { n: 240, len: [20, 90], wide: [6, 22], spread: 3, alpha: [0.06, 0.2] }), roughness: 0.82, side: THREE.DoubleSide }),
  glaze: () => std({ roughness: 0.28, side: THREE.DoubleSide }),
  metal: () => std({ metalness: 0.6, roughness: 0.38, emissive: '#2a1a08', emissiveIntensity: 0.4, side: THREE.DoubleSide }),
  thatch: () => std({ map: grain(9, '#d9cfb8', ['#fff6dc', '#9c8f72', '#c4b792', '#786c52'], { n: 900, len: [30, 110], wide: [1, 4], angle: Math.PI / 2, spread: 0.16, alpha: [0.2, 0.6] }), roughness: 1, side: THREE.DoubleSide }),
  glow: () => new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vC, vN, vE; void main() { vC = color; vec4 e = modelViewMatrix * vec4(position, 1.0); vE = -e.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * e; }',
    // a lit thing is brightest where it faces you and deepens to its own colour at the edge
    fragmentShader: 'varying vec3 vC, vN, vE; void main() { float k = abs(dot(normalize(vN + 1e-5), normalize(vE))); vec3 c = mix(vC * vC, vC, 0.35); gl_FragColor = vec4(mix(c * 0.8, vC * 1.25 + 0.04, k * k), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }),
  glass: () => std({ transparent: true, opacity: 0.3, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false }),
  gem: () => std({ roughness: 0.16, metalness: 0.1, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.05 }),
  veil: () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  water: () => new THREE.ShaderMaterial({ transparent: true, uniforms: WATER, vertexColors: true,
    vertexShader: 'varying vec3 vW, vC; varying vec2 vUv; void main() { vC = color; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `uniform float uTime, uLit; uniform vec3 uSky; varying vec3 vW, vC; varying vec2 vUv;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vW.xz * 2.2; float t = uTime;
        float a = n(p * 1.6 + vec2(t * 0.22, t * 0.13)), b = n(p * 3.1 - vec2(t * 0.17, t * 0.26)), k = a * 0.6 + b * 0.4;
        vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
        float line = smoothstep(0.035, 0.0, abs(k - 0.52)) * 0.32, spark = smoothstep(0.75, 0.86, k) * 0.35;
        float e = smoothstep(0.86, 1.0, vUv.x);
        vec3 c = mix(vC * (0.55 + 0.55 * k), uSky, 0.18 + 0.5 * f) + line * uSky + spark; c = mix(c, uSky * 1.15, e * 0.45);
        gl_FragColor = vec4(c * uLit, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }),
};
const LEAVES = { spray: ['spray', 5, { sway: 0.03, all: true, glow: 1.4 }], ivy: ['ivy', 3, { sway: 0.006, all: true, glow: 1.2 }], fern: ['fern', 7, { sway: 0.03, glow: 1.2 }], grass: ['grass', 8, { sway: 0.03, glow: 1.2 }] };
const PETALS = { bloom4: [4, 0.8], bloom5: [5, 0.62], bloom6: [6, 0.5], bloom8: [8, 0.4], daisy: [13, 0.24], full: [9, 0.75] };
/** One of the shared paints, by name. */
export const paint = (key) => once(key, () => {
  if (LEAVES[key]) { const [kind, seed, o] = LEAVES[key]; return leafMaterial(leafTexture(kind, seed), o); }
  if (PETALS[key]) { const [n, round] = PETALS[key]; return leafMaterial(bloomTexture(n, '#ffffff', '#dcd4dc', '#ffd23c', round), { sway: 0.012, all: true, glow: 1 }); }
  return PAINTS[key]();
});
const NO_SHADOW = new Set(['glow', 'glass', 'veil', 'water']), CARDS = new Set([...Object.keys(LEAVES), ...Object.keys(PETALS)]);
export const casts = (key) => !NO_SHADOW.has(key) && !PETALS[key] && key !== 'grass';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V(), P = V(), N = V();
const place = (at, rot, scale) => M.compose(P.set(...(at ?? [0, 0, 0])), Q.setFromEuler(E.set(...(rot ?? [0, 0, 0]))), S.set(...(Array.isArray(scale) ? scale : [scale ?? 1, scale ?? 1, scale ?? 1])));

/** Things being built: shapes and leaves in, a few merged geometries out. */
export class Build {
  constructor(a = '#8a5a34', b = '#e8c35a', seed = 1) { this.a = a; this.b = b; this.r = rng(seed); this.parts = new Map(); this.decks = new Map(); this.lights = []; this.halos = []; this.moves = []; this.flat = false; }
  /** Adds a shape in one of the paints. `vary`: how uneven the colour is; `foot`: darker toward the ground. */
  add(key, geo, color = '#ffffff', at, rot, scale, { vary = 0.16, foot = true, moss = 0 } = {}) {
    const g = geo.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3), base = col(color), t = new THREE.Color(), green = col('#7f9a3c');
    const own = g.attributes.color && moss !== null ? g.attributes.color : null;
    g.applyMatrix4(place(at, rot, scale));
    const p = g.attributes.position, m = g.attributes.normal, bright = key === 'glow' || key === 'veil' || key === 'water';
    for (let i = 0; i < n; i++) {
      t.copy(base);
      if (own) { t.r *= own.getX(i); t.g *= own.getY(i); t.b *= own.getZ(i); }
      if (!bright) {
        P.fromBufferAttribute(p, i); N.fromBufferAttribute(m, i);
        const f = fbm(P.x * 2.6 + 5, P.y * 2.6, P.z * 2.6 + 3);
        t.multiplyScalar((1 - vary + 2 * vary * f) * (0.94 + 0.1 * N.y) * (foot ? 0.74 + 0.26 * ease(P.y / 0.3 + 0.1) : 1));
        if (moss) t.lerp(green, ease((N.y * 0.7 + (f - 0.5) * 1.6 + moss - 0.8) * 3) * 0.85);
      }
      t.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (!g.attributes.uv) { const u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = p.getX(i) + p.getY(i) * 0.4; u[i * 2 + 1] = p.getZ(i) + p.getY(i) * 0.7; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    if (!g.index) g.setIndex([...Array(n).keys()]);
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    return this;
  }
  // ---- shapes, by what they are made of -------------------------------------------------------------------------------
  /** A board or beam. */
  board(w, h, d, c, at, rot, key = 'wood') { return this.add(key, hewn(w, h, d, 1 + ((w * 91 + h * 37 + d * 13) | 0) % 40, Math.min(0.02, Math.min(w, h, d) * 0.25)), c, at, rot); }
  /** A box with soft corners, lying flat: w across, h high, d deep. */
  soft(w, h, d, c, at, rot, key = 'cloth', r) { const k = Math.min(h * 0.45, 0.05), g = new THREE.ExtrudeGeometry(rounded(w - k * 2, d - k * 2, r ?? Math.min(w, d) * 0.18), { depth: Math.max(0.001, h - k * 2), bevelEnabled: true, bevelSize: k, bevelThickness: k, bevelSegments: 3, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, k, 0); return this.add(key, g, c, at, rot); }
  lathe(key, profile, c, at, rot, scale, sides = 24, smooth = 3) { return this.add(key, turned(profile, sides, smooth), c, at, rot, scale); }
  tube(key, pts, rad, c, { seg = 14, round = 7, bump = 0, at, rot, scale, moss } = {}) { return this.add(key, taperTube(pts.map((p) => V(...p)), Array.isArray(rad) ? rad : [rad, rad], { seg, round, bump }), c, at, rot, scale, { moss }); }
  ball(key, r, c, at, scale, detail = 12) { return this.add(key, new THREE.SphereGeometry(r, detail + 4, detail), c, at, null, scale); }
  rod(key, r, h, c, at, rot, r2 = r, sides = 10) { return this.add(key, new THREE.CylinderGeometry(r2, r, h, sides).translate(0, h / 2, 0), c, at, rot); }
  cone(key, r, h, c, at, rot, sides = 16) { return this.add(key, new THREE.ConeGeometry(r, h, sides, 3).translate(0, h / 2, 0), c, at, rot); }
  ring(key, r, t, c, at, rot, arc = TAU) { return this.add(key, new THREE.TorusGeometry(r, t, 8, 28, arc), c, at, rot); }
  rock(seed, s, c, at, moss = 0.35, squash = 0.75) { return this.add('stone', boulder(seed, 0, 5), c, [at[0], at[1] + s * squash * 0.35, at[2]], [0, seed, 0], [s, s * squash, s], { moss: moss || undefined }); }
  /** A flat shape on the ground: a disc or a ring of it, at height y. */
  disc(key, r0, r1, c, y = 0.02, at = [0, 0], sides = 40) { return this.add(key, new THREE.RingGeometry(r0, r1, sides, 1).rotateX(-Math.PI / 2), c, [at[0], y, at[1]], null, 1, { foot: false }); }
  /** Water: a round pool. Its rim is lighter. */
  pool(r, c, y, at = [0, 0], scale = [1, 1, 1]) { const g = new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, Math.hypot(p.getX(i), p.getZ(i)) / r, 0); return this.add('water', g, c, [at[0], y, at[1]], null, scale); }
  /** A star or a leaf cut from board: points as [x, y]. */
  cut(key, pts, deep, c, at, rot, scale) { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return this.add(key, new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), c, at, rot, scale); }
  star(key, r, c, at, rot, deep = 0.03, n = 5) { return this.cut(key, Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU + Math.PI / 2, k = i % 2 ? r * 0.45 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }), deep, c, at, rot); }
  cushion(w, h, d, c, at, rot) { return this.add('cloth', pillow(w, h, d), c, at, rot); }

  // ---- what grows --------------------------------------------------------------------------------------------------------
  deck(key) { if (!this.decks.has(key)) this.decks.set(key, new Cards()); return this.decks.get(key); }
  /** One flower's face, looking along `out`. */
  bloom(key, at, size, c, out = [0, 0.7, 0.6], turn = this.r() * TAU) {
    const n = V(...out).normalize(), s = V().crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(n, turn), u = V().crossVectors(n, s);
    this.deck(key).add(V(...at).addScaledVector(u, -size / 2), u.multiplyScalar(size), s.multiplyScalar(size), n, col(c).multiplyScalar(this.r.in(0.86, 1.12)));
    return this;
  }
  /** A tuft of grass or leaves standing up. */
  tuft(at, h, c, { key = 'grass', n = 2, wide = 1 } = {}) { for (let i = 0; i < n; i++) { const a = this.r() * Math.PI; this.deck(key).add(V(...at), V(this.r.in(-0.05, 0.05), h, this.r.in(-0.05, 0.05)), V(Math.cos(a) * h * wide, 0, Math.sin(a) * h * wide), V(0, 1, 0.25).normalize(), col(c).multiplyScalar(this.r.in(0.75, 1.1))); } return this; }
  /** A puff of leaves: a ball of cards lit as one soft mass. */
  puff(at, rad, n, c, { size = 0.22, key = 'spray', squash = 1, hang = 0 } = {}) {
    const r = this.r, k = this.deck(key), base = col(c), t = new THREE.Color(), d = V(), m = V();
    // a shaded heart behind the leaves, so a bush is never see-through
    if (key === 'spray' && n > 24 && squash > 0.4) this.add('plain', new THREE.IcosahedronGeometry(rad * (rad > 0.8 ? 0.5 : 0.64), 2), dark(c, 0.6), at, null, [1, squash, 1], { vary: 0.4, foot: false });
    for (let i = 0; i < n; i++) {
      d.set(r() - 0.5, r() - 0.45, r() - 0.5).normalize();
      const q = V(...at).add(V(d.x, d.y * squash, d.z).multiplyScalar(rad * (0.35 + 0.65 * Math.sqrt(r()))));
      m.copy(d).lerp(V(0, 1, 0), 0.25).normalize();
      const u = V(r() - 0.5, r() * 0.5 - 0.3 - hang, r() - 0.5).addScaledVector(d, 0.5).normalize(), s = V().crossVectors(u, Math.abs(u.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(u, r() * TAU), z = size * r.in(0.7, 1.25);
      k.add(q.addScaledVector(u, -z / 2), u.multiplyScalar(z), s.multiplyScalar(z), m, t.copy(base).multiplyScalar(r.in(0.78, 1.12) * (0.78 + 0.3 * (d.y * 0.5 + 0.5))));
    }
    return this;
  }
  /** Fronds curving out and down from one foot. */
  fronds(at, size, n, c, { key = 'fern', wide = 0.34, up = 0.6 } = {}) {
    const r = this.r, k = this.deck(key);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.in(-0.25, 0.25), l = size * r.in(0.8, 1.15), h = l * up * r.in(0.8, 1.2), pts = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5; pts.push(V(at[0] + Math.cos(a) * l * t, at[1] + h * Math.sin(t * 2.1), at[2] + Math.sin(a) * l * t)); }
      k.strip(pts, V(-Math.sin(a), 0, Math.cos(a)), l * wide, V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(), col(c).multiplyScalar(r.in(0.75, 1.1)));
    }
    return this;
  }
  /** Standing flowers in a round: `head(b, tip, i)` puts on the flower. */
  stand(n, spread, [lo, hi], leafy, head) {
    for (let i = 0; i < n; i++) {
      const a = this.r() * TAU, d = spread * Math.sqrt((i + 0.4) / n), x = Math.cos(a + i * 2.4) * d, z = Math.sin(a + i * 2.4) * d, h = this.r.in(lo, hi), tip = [x + this.r.in(-0.04, 0.04), h, z + this.r.in(-0.04, 0.04)];
      this.tube('plain', [[x, -0.02, z], [(x + tip[0]) / 2, h * 0.5, (z + tip[2]) / 2 + 0.01], tip], [0.008, 0.005], dark(leafy, 0.15), { seg: 4, round: 4 });
      this.tuft([x, -0.02, z], h * 0.55, leafy, { n: 1, wide: 0.7 });
      head(this, tip, i);
    }
    return this;
  }
  /** A whole tree from the Garden's own (kit.js growTree). */
  tree(seed, o, bark, leaves, { at, scale = 1, key = 'wood' } = {}) {
    const t = growTree(seed, { ...o, cards: Math.round((o.cards ?? 300) * 2.3), size: (o.size ?? 0.5) * 1.12 });
    this.add(key, t.wood, bark, at, null, scale, { moss: 0.25 });
    if (leaves) this.add('spray', t.leaves, leaves, at, null, scale, { vary: 0.05, foot: false });
    return this;
  }
  // ---- light and movement ------------------------------------------------------------------------------------------------
  /** A light: a soft halo always, and one of the den's few real lamps when it is near the eye. */
  light(at, c = '#ffb45c', strength = 1.4, reach = 4.5, halo = 0.9) { this.lights.push({ at, c, strength, reach, halo }); return this; }
  /** Something that moves: `kind` is spin, bob, swing, orbit or flap; build it round its own middle, `at` is where it hangs. */
  move(kind, at, o, make) { const b = new Build(this.a, this.b, 7 + this.moves.length); b.r = this.r; make(b); this.moves.push({ kind, at, o, built: b.done() }); return this; }

  done() {
    for (const [key, cards] of this.decks) { if (!cards.p.length) continue; if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(cards.geometry()); }
    this.decks.clear();
    const parts = [];
    for (const [key, list] of this.parts) { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (g) { g.computeBoundingBox(); parts.push({ key, geo: g }); } }
    const box = new THREE.Box3();
    for (const p of parts) box.union(p.geo.boundingBox);
    for (const m of this.moves) box.union(m.built.box.clone().translate(V(...m.at)));
    if (box.isEmpty()) box.set(V(-0.2, 0, -0.2), V(0.2, 0.4, 0.2));
    return { parts, lights: this.lights, moves: this.moves, box };
  }
}
export { CARDS };
