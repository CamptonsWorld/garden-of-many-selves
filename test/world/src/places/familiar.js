// A person's familiar in 3D: a fox, an owl, a fawn, a black cat, a hedgehog, a little gold dragon, a teacup duckling, a
// star butterfly or a snail, after the painted medallions in art/sheets/fam-*.webp. They are made the way the Garden's
// other creatures are (world/src/garden/critters.js): a few slim, flat-faced limbs lofted from cross-sections, under a
// small painted skin, so an eye, a pale chest or a white tail tip is paint, not a shape. Each breathes, looks about and
// does a small trick when called. Origin at its feet, facing +z, about 0.2 to 0.55 m tall.
// makeFamiliar(kind) → { object, kind, update(dt, look), call() }. Used by the Mirror Bower (character.js) and by the
// companion who walks beside you (companion.js); the kind is GardenCharacter's familiar.kind.
// tools/shots/familiars.html lines them all up to be looked at.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, glow, TAU, V } from './kit.js';
import { box, css, DARK, dab, loft, makeCritters, mix, pent, rng, round } from '../garden/critters.js';

// the paint: lit and faceted like the wild creatures, and a warm glowing one for the dragon
const lit = makeCritters((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide }));
const gold = makeCritters((map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffcf70', emissiveIntensity: 0.26, roughness: 0.6, metalness: 0.1, flatShading: true, side: THREE.DoubleSide }));
const tri = (out, a, b, c) => out.push(a, b, c);
/** A little pyramid standing out from `at` along `dir` (a spine, a horn). `paint`: the skin's places for [base, tip]. */
function spike(out, at, dir, len, r, paint) {
  const d = V(...dir).normalize(), side = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), up = V().crossVectors(d, side);
  const ring = [0, 1, 2].map((i) => { const a = (i / 3) * TAU, p = V(...at).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); return dab([p.x, p.y, p.z], ...paint[0]); });
  const t = V(...at).addScaledVector(d, len), tip = dab([t.x, t.y, t.z], ...paint[1]);
  for (let i = 0; i < 3; i++) tri(out, ring[i], ring[(i + 1) % 3], tip);
}
const eye = (s, z, y, r, iris = DARK) => { s.dot(z, y, r, iris); if (iris !== DARK) s.dot(z + r * 0.15, y, r * 0.55, DARK); s.dot(z + r * 0.35, y + r * 0.35, r * 0.32, '#ffffff'); };
const wrap = (o) => { const g = new THREE.Group(); g.add(o); return g; };

// ---- the bodies ---------------------------------------------------------------------------------------------------------------
const BUILD = {
  fox() {
    const { figure, limb, body } = lit.kit, g = body(), coat = 0xd9762e, pale = '#f6ecdc', deep = mix(coat, 0x3a1a08, 0.45), sock = '#33200f';
    const fig = figure('fam-fox', [-0.56, 0.38, 0, 0.47], null, (s) => {
      s.fill(css(coat));
      s.blob(-0.02, 0.25, 0.22, 0.04, deep);                    // the darker saddle
      s.blob(0.02, 0.1, 0.2, 0.045, pale);                      // pale belly
      s.blob(0.2, 0.2, 0.045, 0.09, pale);                      // chest and throat
      s.blob(0.31, 0.27, 0.06, 0.03, pale);                     // muzzle and cheek
      s.fade(0.1, 0.03, sock);                                  // black socks
      s.rect(0.15, 0.37, 0.25, 0.47, '#3a2014');                // the backs of the ears
      s.blob(-0.5, 0.15, 0.07, 0.06, '#fbf6ea', 0.35);          // the white tail tip
      s.strokes(51, 170, '#f3a35a', deep, 0.2, 0.05, 0.3);
      eye(s, 0.27, 0.315, 0.012);
      s.dot(0.372, 0.279, 0.011, DARK);                         // nose
    });
    const T = [];
    loft(T, [pent(-0.18, 0.17, 0.045, 0.05, 0.055), pent(-0.1, 0.18, 0.072, 0.065, 0.07), pent(0.04, 0.18, 0.064, 0.06, 0.07), pent(0.13, 0.205, 0.056, 0.06, 0.07), pent(0.19, 0.25, 0.036, 0.045, 0.05)], 'first');
    for (const k of [-1, 1]) {
      loft(T, [round(k * 0.04, 0.15, 0.12, 0.024), round(k * 0.042, 0.06, 0.135, 0.015), round(k * 0.042, 0, 0.14, 0.014)], 'last');                       // a fore leg
      loft(T, [round(k * 0.046, 0.17, -0.12, 0.032, 0.045), round(k * 0.05, 0.075, -0.17, 0.017), round(k * 0.05, 0, -0.12, 0.014)], 'last');               // a hind leg, bent
    }
    limb(g, fig, T);
    const H = [];
    loft(H, [box(0.13, 0.3, 0.042, 0.04, 0.04), box(0.22, 0.305, 0.054, 0.045, 0.045), box(0.3, 0.29, 0.024, 0.022, 0.026), box(0.375, 0.28, 0.007, 0.009, 0.01)]);
    for (const k of [-1, 1]) tri(H, [k * 0.018, 0.345, 0.215], [k * 0.058, 0.335, 0.175], [k * 0.058, 0.455, 0.195]);                                   // the ears
    const head = limb(g, fig, H, [0, 0.27, 0.17]);
    const B = [];
    loft(B, [round(0, 0.2, -0.17, 0.022, 0.022, 5), round(0, 0.17, -0.27, 0.052, 0.05, 5), round(0, 0.13, -0.38, 0.058, 0.055, 5), round(0, 0.13, -0.47, 0.042, 0.04, 5), round(0, 0.15, -0.53, 0.003, 0.003, 5)], 'none');
    const tail = limb(g, fig, B, [0, 0.19, -0.17]);
    return { g, head, tail };
  },
  cat() {
    const { figure, limb, body } = lit.kit, g = body(), coat = 0x2a2530, sheen = '#55496a', deep = '#141117', ribbon = '#2fa08a';
    const fig = figure('fam-cat', [-0.4, 0.34, 0, 0.62], null, (s) => {
      s.fill(css(coat));
      s.blob(-0.02, 0.22, 0.2, 0.03, sheen, 0.8);               // moonlight along the back
      s.blob(0.05, 0.07, 0.2, 0.04, deep);
      s.strokes(61, 140, sheen, deep, 0.25, 0.045, 0.3);
      s.rect(0.28, 0.5, 0.34, 0.62, ribbon);                    // the ribbon (taken from here)
      s.rect(0.28, 0.44, 0.34, 0.5, '#7fe0c8');                 // and its sheen
      s.blob(0.2, 0.34, 0.012, 0.03, '#d08aa0', 0.4);           // the inside of the ear
      eye(s, 0.235, 0.279, 0.014, '#e8c840');
      s.dot(0.282, 0.258, 0.008, '#c87a8a');                    // nose
    });
    const T = [];
    loft(T, [pent(-0.16, 0.16, 0.04, 0.045, 0.05), pent(-0.08, 0.17, 0.06, 0.055, 0.06), pent(0.05, 0.17, 0.056, 0.055, 0.065), pent(0.13, 0.195, 0.045, 0.05, 0.06), pent(0.17, 0.235, 0.03, 0.04, 0.045)], 'first');
    for (const k of [-1, 1]) {
      loft(T, [round(k * 0.035, 0.14, 0.11, 0.02), round(k * 0.036, 0, 0.13, 0.012)], 'last');
      loft(T, [round(k * 0.04, 0.16, -0.11, 0.028, 0.04), round(k * 0.044, 0.07, -0.16, 0.014), round(k * 0.044, 0, -0.11, 0.012)], 'last');
    }
    // the ribbon round the neck, with its bow
    const R = (x, y, z) => dab([x, y, z], 0.31, 0.56), Rs = (x, y, z) => dab([x, y, z], 0.31, 0.47);
    const collar = (z, y, r) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return R(Math.sin(a) * r, y + Math.cos(a) * r * 0.9, z); });
    loft(T, [collar(0.15, 0.245, 0.05), collar(0.175, 0.255, 0.05)], 'none');
    for (const k of [-1, 1]) { tri(T, R(0, 0.22, 0.2), Rs(k * 0.05, 0.25, 0.21), R(k * 0.05, 0.19, 0.205)); tri(T, R(0, 0.22, 0.2), R(k * 0.025, 0.15, 0.2), Rs(k * 0.012, 0.15, 0.205)); }
    limb(g, fig, T);
    const H = [];
    loft(H, [box(0.13, 0.275, 0.044, 0.04, 0.038), box(0.21, 0.28, 0.054, 0.045, 0.045), box(0.265, 0.262, 0.026, 0.024, 0.026), box(0.29, 0.258, 0.008, 0.01, 0.012)]);
    for (const k of [-1, 1]) tri(H, [k * 0.016, 0.318, 0.2], [k * 0.054, 0.31, 0.165], [k * 0.052, 0.385, 0.18]);
    const head = limb(g, fig, H, [0, 0.25, 0.16]);
    const B = [];
    loft(B, [round(0, 0.2, -0.16, 0.018, 0.018, 4), round(0, 0.28, -0.23, 0.017, 0.017, 4), round(0, 0.38, -0.25, 0.016, 0.016, 4), round(0, 0.45, -0.21, 0.012, 0.012, 4), round(0, 0.47, -0.17, 0.002, 0.002, 4)], 'none');
    const tail = limb(g, fig, B, [0, 0.2, -0.16]);
    return { g, head, tail, tailSway: 'z' };
  },
  dragon() {
    // after its medallion: a small dragon sitting up like a cat, chest out, wings raised behind, its tail curled round on the ground
    const { figure, limb, body } = gold.kit, g = body(), coat = 0xdca23e, belly = '#ffe6a2', deep = mix(coat, 0x6a3a08, 0.5);
    const fig = figure('fam-dragon', [-0.3, 0.22, 0, 0.6], [-0.1, 0.1], (s, f) => {
      if (s) {
        s.fill(css(coat));
        s.blob(0.05, 0.16, 0.035, 0.1, belly, 0.6);              // the pale chest, seen from the side
        s.blob(-0.07, 0.2, 0.05, 0.14, deep, 0.8);               // the ridge of the back
        s.strokes(71, 150, '#fff0b8', deep, 0.2, 0.03, 0.4);
        const r = rng(7);
        for (let i = 0; i < 46; i++) s.dot(-0.3 + r() * 0.52, r() * 0.5, 0.0035, '#fff8d8');   // the sparkle in its scales
        s.rect(-0.3, 0.52, -0.27, 0.6, '#f8da86');               // wing skin (taken from here)
        s.rect(-0.27, 0.52, -0.24, 0.6, mix(coat, 0x6a3a08, 0.3)); // wing bones
        s.rect(-0.24, 0.52, -0.21, 0.6, '#fff2c4');              // horns and spines
        s.rect(-0.21, 0.52, -0.18, 0.6, '#ff9a3c');              // their flame-red tips
        eye(s, 0.1, 0.381, 0.013, '#ffcf40');
        s.line(0.115, 0.357, 0.18, 0.361, deep, 1);               // the mouth
      }
      if (f) {
        f.fill(css(coat));
        for (let i = 0; i < 7; i++) f.rect(-0.028, 0.07 + i * 0.027, 0.028, 0.091 + i * 0.027, i % 2 ? belly : mix(belly, coat, 0.25));   // the plates of the chest
        for (const k of [-1, 1]) f.dot(k * 0.006, 0.365, 0.0035, deep);                                                                  // nostrils
      }
    });
    const W = (x, y, z) => dab([x, y, z], -0.285, 0.56), Wb = (x, y, z) => dab([x, y, z], -0.255, 0.56), Hn = (x, y, z) => dab([x, y, z], -0.225, 0.56), Tip = (x, y, z) => dab([x, y, z], -0.195, 0.56);
    const T = [];
    // the body, upright: a ring at each height, the haunches at the bottom
    const ring = [[0.03, -0.05, 0.075, 0.09], [0.09, -0.035, 0.08, 0.085], [0.16, -0.005, 0.066, 0.068], [0.22, 0.025, 0.05, 0.05], [0.28, 0.05, 0.034, 0.034], [0.33, 0.065, 0.028, 0.028]];
    loft(T, ring.map(([y, z, rx, rz]) => round(0, y, z, rx, rz, 6)), 'first');
    for (const k of [-1, 1]) {
      loft(T, [round(k * 0.07, 0.11, -0.06, 0.03, 0.055, 5), round(k * 0.082, 0.05, -0.035, 0.04, 0.065, 5), round(k * 0.076, 0.004, -0.01, 0.03, 0.05, 5)]);   // a haunch
      loft(T, [round(k * 0.078, 0.014, 0.02, 0.022, 0.02, 4), round(k * 0.082, 0.006, 0.085, 0.018, 0.012, 4)]);                                              // its long hind foot
      loft(T, [round(k * 0.05, 0.21, 0.025, 0.02), round(k * 0.052, 0.1, 0.06, 0.016), round(k * 0.052, 0.012, 0.07, 0.014), round(k * 0.052, 0.006, 0.1, 0.012, 0.008)], 'last'); // a fore leg
    }
    // spines down the back of the neck and body
    for (const [y, z, rz] of ring.slice(1)) spike(T, [0, y, z - rz + 0.006], [0, 0.35, -1], 0.03 + (y > 0.2 ? 0.006 : 0), 0.01, [[-0.225, 0.56], [-0.195, 0.56]]);
    limb(g, fig, T);
    const H = [];
    loft(H, [box(0.015, 0.37, 0.036, 0.035, 0.032), box(0.075, 0.378, 0.042, 0.035, 0.035), box(0.135, 0.366, 0.026, 0.022, 0.026), box(0.183, 0.36, 0.012, 0.012, 0.014)]);
    for (const k of [-1, 1]) {
      spike(H, [k * 0.022, 0.4, 0.035], [k * 0.25, 0.55, -1], 0.1, 0.012, [[-0.225, 0.56], [-0.195, 0.56]]);            // a horn swept back
      spike(H, [k * 0.04, 0.365, 0.035], [k * 0.7, 0.05, -1], 0.06, 0.01, [[-0.225, 0.56], [-0.195, 0.56]]);              // a frill at the cheek
    }
    const head = limb(g, fig, H, [0, 0.33, 0.065]); head.rotation.x = -0.22;                                               // looking up, as in its picture
    // the tail, curled round on the ground to its right
    const path = [[0, 0.05, -0.08], [0.02, 0.035, -0.16], [0.08, 0.026, -0.22], [0.16, 0.02, -0.22], [0.21, 0.018, -0.16], [0.21, 0.015, -0.09], [0.17, 0.012, -0.05], [0.13, 0.01, -0.07]];
    const rad = [0.042, 0.032, 0.025, 0.02, 0.016, 0.012, 0.008, 0.002];
    const B = [];
    loft(B, path.map((p, i) => {
      const a = V(...path[Math.max(0, i - 1)]), b = V(...path[Math.min(path.length - 1, i + 1)]), t = b.sub(a).normalize(), side = V().crossVectors(t, V(0, 1, 0)).normalize(), up = V().crossVectors(side, t);
      return Array.from({ length: 5 }, (_, j) => { const q = (j / 5) * TAU, c = V(...p).addScaledVector(side, Math.cos(q) * rad[i]).addScaledVector(up, Math.sin(q) * rad[i]); const pt = [c.x, Math.max(0.001, c.y), c.z]; return i === path.length - 1 ? Tip(...pt) : pt; });
    }), 'none');
    const tail = limb(g, fig, B, [0, 0.05, -0.08]);
    // the wings, raised behind it: a bone along the leading edge, two fingers, and the skin between
    const wings = [-1, 1].map((k) => {
      const Wg = [], P = (x, y, z) => [k * x, y, z], s0 = P(0.035, 0.23, -0.02), elbow = P(0.09, 0.33, -0.08), hand = P(0.12, 0.42, -0.13);
      const f1 = P(0.16, 0.35, -0.19), f2 = P(0.14, 0.27, -0.17), f3 = P(0.1, 0.2, -0.12), root = P(0.04, 0.16, -0.06);
      const dip = (a, b, c, t) => a.map((v, i) => v + ((b[i] + c[i]) / 2 - v) * t);                                       // the skin's edge drawn in between two fingers
      const m12 = dip(elbow, f1, f2, 0.72), m23 = dip(s0, f2, f3, 0.75);
      tri(Wg, Wb(...elbow), Wb(...hand), W(...f1));                                                                         // the bone along its leading edge
      tri(Wg, Wb(...s0), Wb(...elbow), W(...f2));
      tri(Wg, Wb(...elbow), W(...f1), W(...m12)); tri(Wg, Wb(...elbow), W(...m12), W(...f2));
      tri(Wg, Wb(...s0), W(...f2), W(...m23)); tri(Wg, Wb(...s0), W(...m23), W(...f3)); tri(Wg, Wb(...s0), W(...f3), W(...root));
      tri(Wg, Wb(...hand), Tip(...P(0.13, 0.46, -0.15)), Wb(...P(0.11, 0.41, -0.11)));                                     // the claw at the wrist
      return limb(g, fig, Wg, s0);
    });
    return { g, head, tail, wings };
  },
  hedgehog() {
    const { figure, limb, body } = lit.kit, g = body(), spine = '#6e5236';
    const fig = figure('fam-hedgehog', [-0.2, 0.22, 0, 0.24], null, (s) => {
      s.fill('#dcc4a2');
      s.blob(-0.05, 0.1, 0.16, 0.1, '#a68562', 0.5);            // the brown of the coat under the spines
      s.rect(-0.2, 0.2, -0.16, 0.24, spine);                    // spines (taken from here)
      s.rect(-0.16, 0.2, -0.12, 0.24, '#f2e6cc');               // their pale tips
      s.rect(-0.12, 0.2, -0.08, 0.24, '#3a2a1c');               // feet
      s.strokes(81, 60, '#f4e4c8', '#8a6a4c', 0.18, 0.02, 0.4);
      eye(s, 0.13, 0.08, 0.011);
      s.dot(0.196, 0.05, 0.01, DARK);
      s.blob(0.11, 0.05, 0.016, 0.01, '#e8a8a0', 0.4);          // a blush
    });
    const T = [];
    loft(T, [pent(-0.14, 0.06, 0.04, 0.04, 0.035), pent(-0.07, 0.07, 0.08, 0.07, 0.06), pent(0.03, 0.07, 0.075, 0.065, 0.06), pent(0.09, 0.065, 0.05, 0.045, 0.05)], 'first');
    const F = (x, y, z) => dab([x, y, z], -0.1, 0.22);
    for (const [x, z] of [[-0.05, 0.06], [0.05, 0.06], [-0.055, -0.07], [0.055, -0.07]]) loft(T, [round(x, 0.03, z, 0.014).map((p) => F(...p)), round(x, 0, z + 0.01, 0.012).map((p) => F(...p))], 'last');
    // the spines over its back, in rows
    const r = rng(17);
    for (let i = 0; i < 9; i++) for (let j = -3; j <= 3; j++) {
      const z = -0.13 + i * 0.026 + (j % 2) * 0.012, a = j * 0.42 + (r() - 0.5) * 0.15, t = (z + 0.14) / 0.24, w = 0.08 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.12)), up = 0.07 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.15));
      if (z > 0.085) continue;
      spike(T, [Math.sin(a) * w * 0.95, 0.07 + Math.cos(a) * up * 0.95, z], [Math.sin(a) * 0.9, Math.cos(a) + 0.2, -0.55], 0.055 + r() * 0.015, 0.011, [[-0.18, 0.22], [-0.14, 0.22]]);
    }
    limb(g, fig, T);
    const H = [];
    loft(H, [box(0.07, 0.07, 0.045, 0.045, 0.04), box(0.13, 0.065, 0.04, 0.035, 0.04), box(0.19, 0.05, 0.012, 0.012, 0.013), box(0.205, 0.05, 0.004, 0.005, 0.005)]);
    for (const k of [-1, 1]) tri(H, [k * 0.026, 0.105, 0.11], [k * 0.046, 0.1, 0.095], [k * 0.05, 0.13, 0.11]);
    const head = limb(g, fig, H, [0, 0.065, 0.08]);
    return { g, head };
  },
  duckling() {
    const { figure, limb, body } = lit.kit, g = body(), down = 0xf6d24c;
    const fig = figure('fam-duckling', [-0.14, 0.16, 0, 0.26], null, (s) => {
      s.fill(css(down));
      s.blob(-0.02, 0.1, 0.1, 0.04, mix(down, 0xc08a10, 0.35));    // a warmer back
      s.blob(0.03, 0.03, 0.08, 0.03, '#fff0a8');
      s.rect(0.13, 0.23, 0.16, 0.26, '#f39a3a');                // bill and feet (taken from here)
      s.strokes(91, 70, '#fff2b0', '#d8a020', 0.2, 0.02, 0.5);
      eye(s, 0.085, 0.18, 0.011);
      s.blob(0.075, 0.16, 0.012, 0.008, '#f7a7a0', 0.4);        // a blush
    });
    const O = (x, y, z) => dab([x, y, z], 0.145, 0.245);
    const T = [];
    loft(T, [pent(-0.1, 0.07, 0.03, 0.03, 0.03), pent(-0.04, 0.07, 0.06, 0.05, 0.055), pent(0.04, 0.07, 0.055, 0.045, 0.055), pent(0.08, 0.09, 0.03, 0.03, 0.04)], 'first');
    loft(T, [box(-0.09, 0.09, 0.022, 0.02, 0.02), box(-0.135, 0.125, 0.003, 0.003, 0.003)], 'none');                                                   // the little tail, up
    for (const k of [-1, 1]) { tri(T, O(k * 0.03, 0.0, 0.0), O(k * 0.012, 0.0, 0.055), O(k * 0.05, 0.0, 0.05)); loft(T, [round(k * 0.028, 0.03, 0.0, 0.008).map((p) => O(...p)), round(k * 0.028, 0.0, 0.01, 0.007).map((p) => O(...p))], 'none'); }
    limb(g, fig, T);
    const wings = [-1, 1].map((k) => { const Wg = []; tri(Wg, [k * 0.055, 0.1, 0.04], [k * 0.058, 0.11, -0.04], [k * 0.07, 0.05, -0.06]); return limb(g, fig, Wg, [k * 0.055, 0.105, 0.0]); });
    const H = [];
    loft(H, [round(0, 0.12, 0.06, 0.03, 0.03, 6), round(0, 0.155, 0.065, 0.05, 0.046, 6), round(0, 0.2, 0.06, 0.042, 0.038, 6), round(0, 0.222, 0.055, 0.012, 0.012, 6)]);
    loft(H, [box(0.1, 0.16, 0.022, 0.008, 0.007).map((p) => O(...p)), box(0.14, 0.157, 0.017, 0.006, 0.005).map((p) => O(...p))]);
    tri(H, [0, 0.215, 0.05], [0.006, 0.25, 0.04], [-0.004, 0.24, 0.07]);                                                                                // one tuft
    const head = limb(g, fig, H, [0, 0.13, 0.06]);
    return { g, head, wings };
  },
  snail() {
    const { figure, limb, body } = lit.kit, g = body(), skin = '#d8b890', shell = '#a8622f', CY = 0.115, CZ = -0.02;
    const fig = figure('fam-snail', [-0.16, 0.2, 0, 0.24], null, (s) => {
      s.fill(skin);
      s.blob(CZ, CY, 0.11, 0.11, shell, 0.25);                  // the shell
      for (let i = 0; i < 80; i++) { const a = i * 0.17, r = 0.09 * Math.exp(-a * 0.12), b = a + 0.17, r2 = 0.09 * Math.exp(-b * 0.12); s.line(CZ + Math.sin(a) * r, CY - Math.cos(a) * r, CZ + Math.sin(b) * r2, CY - Math.cos(b) * r2, '#5e2f12', 2); }
      s.blob(CZ - 0.01, CY + 0.045, 0.05, 0.03, '#e0a066', 0.6); // the light on it
      s.rect(-0.16, 0, 0.2, 0.03, skin);                        // the foot stays skin
      s.blob(0.02, 0.012, 0.14, 0.015, '#b8946a');
      s.rect(0.16, 0.215, 0.2, 0.24, '#9a7ad0');                // the violet (taken from here)
      s.dot(0.174, 0.182, 0.011, DARK);                         // the eyes on their stalks
    });
    const T = [];
    loft(T, [pent(-0.13, 0.012, 0.01, 0.008, 0.012), pent(-0.06, 0.016, 0.03, 0.016, 0.016), pent(0.04, 0.022, 0.034, 0.02, 0.022), pent(0.1, 0.05, 0.028, 0.03, 0.03), pent(0.14, 0.09, 0.022, 0.022, 0.022), pent(0.16, 0.1, 0.006, 0.006, 0.006)]);
    // the shell: a tube wound in on itself, each turn smaller, its mouth at the bottom over the foot
    const c = (a) => { const r = 0.068 * Math.exp(-a * 0.13); return V(0.003 * a, CY - Math.cos(a) * r, CZ + Math.sin(a) * r); };
    const rings = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * TAU * 2.3, p = c(a), t = c(a + 0.05).sub(p).normalize(), side = V(1, 0, 0), n = V().crossVectors(t, side).normalize(), rad = 0.05 * Math.exp(-a * 0.14) + 0.004;
      rings.push(Array.from({ length: 6 }, (_, k) => { const b = (k / 6) * TAU, q = p.clone().addScaledVector(side, Math.cos(b) * rad).addScaledVector(n, Math.sin(b) * rad); return [q.x, q.y, q.z]; }));
    }
    loft(T, rings, 'last');
    const Vi = (x, y, z) => dab([x, y, z], 0.18, 0.228), top = CY + 0.078;                     // (the top of the shell)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; tri(T, Vi(0.01, top, CZ), Vi(0.01 + Math.cos(a) * 0.035, top + 0.006, CZ + Math.sin(a) * 0.035), Vi(0.01 + Math.cos(a + 0.6) * 0.028, top + 0.008, CZ + Math.sin(a + 0.6) * 0.028)); }
    limb(g, fig, T);
    const stalks = [-1, 1].map((k) => { const S = []; loft(S, [round(k * 0.012, 0.1, 0.15, 0.006), round(k * 0.03, 0.165, 0.17, 0.004), round(k * 0.032, 0.175, 0.172, 0.009), round(k * 0.033, 0.19, 0.174, 0.002)], 'none'); return limb(g, fig, S, [k * 0.012, 0.1, 0.15]); });
    return { g, stalks };
  },
  butterfly() {
    const g = new THREE.Group(), flier = new THREE.Group(); flier.position.y = 0.32; g.add(flier);
    const paint = canvasTexture(256, 256, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      const f = c.createRadialGradient(12, H * 0.5, 4, 12, H * 0.5, W); f.addColorStop(0, 'rgba(255,240,190,1)'); f.addColorStop(0.45, 'rgba(126,150,232,.95)'); f.addColorStop(1, 'rgba(40,56,140,.9)');
      c.fillStyle = f; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,226,140,.95)'; c.lineWidth = 3;
      for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(8, H * 0.5); c.lineTo(W * (0.55 + (i % 2) * 0.1), H * (0.08 + i * 0.14)); c.stroke(); }
      c.fillStyle = '#fff6d8'; for (let i = 0; i < 36; i++) { c.globalAlpha = 0.55 + (i % 3) * 0.15; c.beginPath(); c.arc((i * 53) % W, (i * 97) % H, 1.5 + (i % 4), 0, TAU); c.fill(); }
    });
    const wingMat = new THREE.MeshStandardMaterial({ map: paint, emissiveMap: paint, emissive: '#ffe6a0', emissiveIntensity: 0.9, roughness: 0.6, flatShading: true, side: THREE.DoubleSide });
    // each wing a fan of flat facets, an upper and a lower, its outer edge lifted a little
    const fan = (pts, lift) => {
      const pos = [], uv = [], o = [0, 0, 0];
      for (let i = 0; i + 1 < pts.length; i++) for (const p of [o, pts[i], pts[i + 1]]) { pos.push(p[0], lift * p[0], p[2]); uv.push(p[0] / 0.26, 0.5 + p[2] / 0.4); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); return geo;
    };
    const upper = fan([[0.01, 0, 0.02], [0.08, 0, 0.12], [0.18, 0, 0.16], [0.25, 0, 0.1], [0.24, 0, 0.02], [0.14, 0, -0.01], [0.02, 0, -0.01]], 0.08);
    const lower = fan([[0.02, 0, -0.01], [0.12, 0, -0.03], [0.17, 0, -0.1], [0.12, 0, -0.17], [0.05, 0, -0.14], [0.01, 0, -0.04]], 0.06);
    const wings = [-1, 1].map((k) => { const h = new THREE.Group(); for (const geo of [upper, lower]) { const m = new THREE.Mesh(geo, wingMat); m.scale.x = k; h.add(m); } flier.add(h); return h; });
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#3a3050', emissive: '#fff0b0', emissiveIntensity: 0.6, flatShading: true });
    flier.add(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.13, 5).rotateX(Math.PI / 2), bodyMat));
    const headM = new THREE.Mesh(new THREE.IcosahedronGeometry(0.016, 0), bodyMat); headM.position.z = 0.07; flier.add(headM);
    for (const k of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.06, 3).translate(0, 0.03, 0), bodyMat); a.position.set(k * 0.008, 0.005, 0.075); a.rotation.set(0.6, 0, -k * 0.4); flier.add(a); }
    flier.add(glow(V(0, 0, 0), 0.6, '#ffe6a0', 0.45));
    return { g, flier, wings, flies: true, high: 0.32 };
  },
  owl() { const c = lit.owl(); c.g.scale.setScalar(0.56); return { g: wrap(c.g), head: c.head }; },
  fawn() { const c = lit.deer(true), s = new THREE.Group(); s.scale.setScalar(0.4); s.add(c.g); return { g: wrap(s), neck: c.neck }; },
  wisp() {
    const g = new THREE.Group(), core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffd98a', emissiveIntensity: 1.4, flatShading: true }));
    core.position.y = 0.22; g.add(core); core.add(glow(V(0, 0, 0), 0.7, '#ffd98a', 0.6));
    return { g, flier: core, flies: true, high: 0.22 };
  },
};

const KINDS = ['fox', 'owl', 'fawn', 'cat', 'hedgehog', 'dragon', 'duckling', 'butterfly', 'snail'];

export function makeFamiliar(kind) {
  const known = KINDS.includes(kind), it = BUILD[known ? kind : 'wisp'](), object = new THREE.Group();
  object.add(it.g);
  object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  object.add(glow(V(0, 0.03, 0), 0.8, '#ffe2a0', 0.25));
  const turn = it.head ?? it.neck, rest = { turn: turn?.rotation.clone(), tail: it.tail?.rotation.clone() };
  const k = { look: 0, excite: 0 };
  let t = Math.random() * 10, called = 0;
  function pose() {
    const e = k.excite;
    it.g.scale.y = 1 + Math.sin(t * 2.1) * 0.012;                                                                     // a breath
    it.g.position.y = it.flies ? 0 : e * Math.abs(Math.sin(t * 9)) * 0.05;                                            // a hop when called
    if (turn) { turn.rotation.y = rest.turn.y + k.look + Math.sin(t * 0.35) * 0.22; turn.rotation.z = rest.turn.z + Math.sin(t * 0.5) * 0.06 + e * Math.sin(t * 7) * 0.18; turn.rotation.x = rest.turn.x + Math.sin(t * 0.8) * 0.04; }
    if (it.tail) { if (it.tailSway === 'z') it.tail.rotation.z = rest.tail.z + Math.sin(t * 1.1) * (0.12 + e * 0.2); else it.tail.rotation.y = rest.tail.y + Math.sin(t * (1.3 + e * 6)) * (0.14 + e * 0.25); }
    it.stalks?.forEach((s, i) => { s.rotation.z = Math.sin(t * 1.2 + i) * 0.15; s.rotation.x = -e * 0.3; });
    if (it.wings) {
      const beat = Math.sin(t * (it.flies ? (e ? 18 : 7) : e ? 16 : 1.4)), open = it.flies ? 0.7 + beat * 0.5 : 0.08 + beat * (e ? 0.6 : 0.05);
      it.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * open));                                               // (both lift as open grows)
    }
    if (it.flies) { it.flier.position.set(Math.sin(t * 0.5) * 0.06 + (e ? Math.cos(t * 3) * 0.22 : 0), it.high + Math.sin(t * 1.3) * 0.04 + (e ? Math.sin(t * 3) * 0.1 + 0.1 : 0), Math.cos(t * 0.4) * 0.05); it.flier.rotation.y = Math.sin(t * 0.3) * 0.5 + (e ? t * 3 : 0); }
    object.rotation.y = e > 0 && !it.flies ? Math.sin(called * 3) * 0.3 : 0;                                         // a little happy wiggle
  }
  return {
    object, kind: known ? kind : 'wisp',
    /** look: turn its head toward something (radians, + to its left); dt in seconds. */
    update(dt, look = 0) {
      if (calm) { if (!object.userData.still) { k.look = look; pose(); object.userData.still = true; } return; }
      t += dt; called = Math.max(0, called - dt);
      k.look += (look - k.look) * Math.min(1, dt * 2);
      k.excite = called > 0 ? Math.min(1, called) : 0;
      pose();
    },
    /** A small trick when called by name. */
    call() { called = 2.2; },
  };
}
export const FAMILIAR_KINDS = KINDS;
