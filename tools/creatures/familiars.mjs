// The nine familiars a person can choose, in metres, feet at 0, facing +z: storybook animals with big heads, big eyes and
// soft bodies, sculpted on the same bench as the Garden's wild creatures (sculpt.mjs). bake.mjs turns them into
// world/creatures/fam-*.bin, and world/src/places/familiar.js gives them their colours, marks, clothes and life.
// A skin is not painted in colours but in zones, so that a person can choose each: 0 the coat, 1 the pale (belly, cheeks),
// 2 the deep (socks, ears, spines), 3 the accent (inner ears, a bill, wing edges, the blush). What is in no zone keeps its colour.
import { add, clamp, Clay as Bench, finish, hex, lerp, mix, noise, rng, step, sub, unit } from './sculpt.mjs';

/** (on the bench a leaf's two sides are wound the other way about, so that a light finds the wrong one: here they are turned) */
class Clay extends Bench { leaf(...a) { super.leaf(...a); const q = this.extra.at(-1).idx; for (let i = 0; i < q.length; i += 3) [q[i + 1], q[i + 2]] = [q[i + 2], q[i + 1]]; return this; } }
const INK = hex('#241814'), sides = (f) => { for (const k of [-1, 1]) f(k, k < 0 ? 'R' : 'L'); };
const near = (p, c, r) => { const q = Array.isArray(r) ? r : [r, r, r]; return Math.hypot((p[0] - c[0]) / q[0], (p[1] - c[1]) / q[1], (p[2] - c[2]) / q[2]); };
/** A place on the skin: starts as coat, then other zones are laid over it. */
class Skin {
  z = [1, 0, 0, 0]; c = [1, 1, 1]; gloss = 0; fur = 1; way = [0, -0.3, -1]; leg = 0; mark = 1;
  lay(zone, k) { k = clamp(k); this.z = this.z.map((v) => v * (1 - k)); this.z[zone] += k; if (zone) this.mark *= 1 - k; return this; }
  ink(colour, k) { k = clamp(k); this.z = this.z.map((v) => v * (1 - k)); this.c = colour; this.mark *= 1 - k; return this; }
  /** The marks keep off the face: fewer and fewer toward its front. */
  face(z, a = -0.015, b = 0.03) { this.mark *= step(b, a, z); return this; }
  done(look) { const w = this.z.reduce((a, b) => a + b, 0), c = [0, 1, 2].map((i) => this.c[i] * (1 - w) + this.z.reduce((s, v, j) => s + v * look[j][i], 0)); return { c: this.c, z: this.z, tip: this.tip, look: c, gloss: this.gloss, fur: this.fur, way: this.way, leg: this.leg, tint: this.mark }; }
}
const flatSkin = (zone, o = {}) => () => { const s = new Skin(); s.lay(zone, 1); Object.assign(s, { fur: 0, mark: 0 }, o); return s; };
const LOOK = ['#d9813a', '#f7ead2', '#4a2c1c', '#e8a08c'].map(hex);
const onto = (c, p) => { for (let i = 0; i < 6; i++) p = add(p, c.normal(p), -c.at(p)); return p; };
const wrap = (f) => (...a) => { const q = f(...a); return q instanceof Skin ? q.done(LOOK) : q; };

/** An eye looking out along `yaw` and `pitch`: its skin says only which way each point looks, and the shader draws the iris, the light in it and the lids. */
function eye(c, bone, at, r, k, yaw, pitch = 0, flat = [1, 1, 1]) {
  const a = k * yaw, cy = Math.cos(a), sy = Math.sin(a), cp = Math.cos(pitch), sp = Math.sin(pitch);
  c.ball(bone, at, r, { fine: 20, flat, paint: (n) => { const x = n[0] * cy - n[2] * sy, z0 = n[0] * sy + n[2] * cy, y = n[1] * cp - z0 * sp, z = n[1] * sp + z0 * cp; return { c: [(x * k + 1) / 2, (y + 1) / 2, (z + 1) / 2], z: [0, 0, 0, 0], look: INK, gloss: 1, fur: 0, tint: 0 }; } });
}
/** A little smile drawn on the face: two curves under the nose. pts: one side's points, which are laid on the skin. */
function smile(c, pts, r = 0.0021) {
  sides((k) => c.tube('head', pts.map(([x, y, z]) => add(onto(c, [x * k, y, z]), [0, 0, 0.0004])), pts.map((_, i) => (i === pts.length - 1 ? r * 0.4 : r)), { sides: 5, paint: wrap(() => new Skin().ink(hex('#4a2a22'), 1)) }));
}
const ear = (c, k, s, base, pts, wide, face, { cup = 0.4, thick = 0.008, tip = 0, inner = 3 } = {}) => c.leaf('ear' + s, [base, ...pts.map(([x, y, z]) => add(base, [k * x, y, z]))], wide, [k * face[0], face[1], face[2]], { cup, thick, across: 8,
  paint: wrap(([t, u, side]) => { const q = new Skin(); q.mark = 0; q.fur = 1; if (side > 0) q.lay(inner, step(0.95, 0.6, Math.abs(u)) * step(0.97, 0.8, t)); q.lay(2, step(tip || 9, (tip || 9) + 0.18, t)); return q; }), tag: { open: 0.95 } });

/** What the four-legged ones have in common: bones, trunk, legs and a tail on four bones. */
function beast(o) {
  const c = new Clay(), { H, y, front, back, leg, x, tail } = o; c.floor = 0;
  c.bone('body', [0, y, -0.02]); c.bone('chest', [0, y, front * 0.5], 'body'); c.bone('neck', o.neck, 'chest'); c.bone('head', add(H, o.nod ?? [0, -0.045, -0.02]), 'neck');
  tail.forEach(([p], i) => { if (i < tail.length - 1) c.bone('tail' + i, p, i ? 'tail' + (i - 1) : 'body'); });
  sides((k, s) => {
    c.bone('ear' + s, add(H, [k * o.ear[0], o.ear[1], o.ear[2]]), 'head');
    c.bone('arm' + s, [k * x, y - 0.01, front], 'chest'); c.bone('fore' + s, [k * x, y * 0.47, front + 0.004], 'arm' + s);
    c.bone('thigh' + s, [k * (x + 0.002), y - 0.01, back], 'body'); c.bone('hock' + s, [k * (x + 0.004), y * 0.47, back - 0.02], 'thigh' + s);
    c.limb('arm' + s, [k * x * 0.9, y * 0.95, front - 0.005], [k * x, y * 0.47, front], leg * 1.5, leg, { k: 0.035 });
    c.limb('fore' + s, [k * x, y * 0.47, front], [k * x, 0.02, front + 0.004], leg, leg * 0.95, { k: 0.015 }).egg('fore' + s, [k * x, o.hoof ? 0.016 : 0.014, front + 0.012], o.hoof ? [leg * 1.05, 0.018, leg * 1.2] : [leg * 1.22, 0.0165, leg * 1.6], { k: 0.01 });
    c.egg('thigh' + s, [k * x * 0.92, y * 0.9, back], [leg * 1.9, y * 0.34, leg * 2.7], { k: 0.035, tip: -0.15 }).limb('thigh' + s, [k * x, y * 0.72, back + 0.01], [k * (x + 0.004), y * 0.45, back - 0.022], leg * 1.45, leg, { k: 0.025 });
    c.limb('hock' + s, [k * (x + 0.004), y * 0.46, back - 0.022], [k * (x + 0.004), 0.02, back - 0.008], leg, leg * 0.95, { k: 0.015 }).egg('hock' + s, [k * (x + 0.004), o.hoof ? 0.016 : 0.014, back + 0.002], o.hoof ? [leg * 1.05, 0.018, leg * 1.2] : [leg * 1.22, 0.0165, leg * 1.6], { k: 0.01 });
  });
  for (let i = 0; i < tail.length - 1; i++) c.limb('tail' + i, tail[i][0], tail[i + 1][0], tail[i][1], tail[i + 1][1], { k: 0.02 });
  return c;
}
/** What clothes need to know: where a hat sits, and how the skin lies round the neck and over the back, felt out on the clay itself. */
const note = (c, o) => {
  const feel = (from, way, most) => { let t = 0.004; for (let i = 0; i < 80 && t < most; i++) { const d = c.at(add(from, way, t)); if (d > -0.0004) break; t += Math.max(0.0008, -d * 0.7); } return +Math.min(t, most).toFixed(4); };
  const [nx, ny, nz, nr, tilt] = o.neck, [bx, by, bz, br] = o.back, TAU = Math.PI * 2;
  const ring = [-1, 0, 1].map((h) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return feel([nx, ny + Math.cos(tilt) * h * 0.012, nz + Math.sin(tilt) * h * 0.012], [Math.sin(a), -Math.cos(a) * Math.sin(tilt), Math.cos(a) * Math.cos(tilt)], nr * 1.9); }));
  const mid = by - br * 0.95, saddle = Array.from({ length: 7 }, (_, j) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.7; return feel([bx, mid, bz + (j / 6 - 0.5) * br * 1.7], [Math.sin(a), Math.cos(a), 0], br * 1.9); }));
  return { familiar: { ...o, ring, saddle, mid } };
};

// ---- fox --------------------------------------------------------------------------------------------------------------------------
export function fox() {
  const H = [0, 0.325, 0.15], tail = [[[0, 0.19, -0.14], 0.02], [[0, 0.185, -0.215], 0.046], [[0, 0.225, -0.295], 0.06], [[0, 0.305, -0.335], 0.046], [[0, 0.385, -0.325], 0.006]];
  const c = beast({ H, y: 0.17, front: 0.075, back: -0.1, leg: 0.0165, x: 0.037, neck: [0, 0.215, 0.095], ear: [0.046, 0.05, -0.012], tail });
  c.egg('chest', [0, 0.18, 0.06], [0.06, 0.066, 0.072], { k: 0.05 }).egg('body', [0, 0.175, -0.04], [0.056, 0.056, 0.1], { k: 0.05 }).limb('neck', [0, 0.205, 0.085], [0, 0.29, 0.135], 0.052, 0.046, { k: 0.04 });
  c.egg('head', H, [0.078, 0.067, 0.066], { k: 0.03 }).limb('head', add(H, [0, -0.018, 0.04]), add(H, [0, -0.03, 0.112]), 0.036, 0.0135, { k: 0.03 });
  sides((k) => c.egg('head', add(H, [k * 0.05, -0.022, 0.012]), [0.037, 0.028, 0.034], { k: 0.03 }).egg('head', add(H, [k * 0.034, 0.014, 0.058]), [0.017, 0.019, 0.016], { cut: true, k: 0.012 }));
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), head = p[1] > 0.262 && p[2] > 0.06, tl = p[2] < -0.15;
    if (head) {
      s.face(q[2]); s.way = [q[0] * 4, -0.15, -1]; s.fur = lerp(0.65, 0.12, step(0.03, 0.09, q[2]));
      s.lay(1, step(0.002, -0.012, q[1] - Math.abs(q[0]) * 0.18 + (Math.abs(q[0]) < 0.02 ? 0.02 * step(0.02, 0.0, Math.abs(q[0])) * -1 : 0)) * step(-0.045, -0.01, q[2]));
      s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.058, -0.016, 0.04], [0.018, 0.012, 0.03])) * 0.45);
    } else if (tl) { s.lay(1, step(0.3, 0.335, p[1] + 0.012 * Math.sin(Math.atan2(p[0], p[2] + 0.33) * 5))); s.fur = 1.5; s.way = p[1] > 0.24 ? [0, 1, -0.2] : [0, 0.25, -1]; } else {
      if (p[2] > 0.06 && p[1] > 0.12) { s.way = [0, -1, 0.1]; s.lay(1, step(0.35, 0.75, n[2] - Math.abs(n[0]) * 0.2)); s.fur = 1.2; }
      s.lay(1, step(-0.35, -0.8, n[1]) * step(0.1, 0.13, p[1])); if (p[1] < 0.12) { s.leg = 1; s.way = [0, -1, 0]; s.fur = 0.4; s.lay(2, step(0.095, 0.06, p[1])); } if (p[1] < 0.03) s.fur = 0;
    }
    return s;
  });
  sides((k, s) => { eye(c, 'head', add(H, [k * 0.0325, 0.012, 0.0485]), 0.0185, k, 0.42, 0.05, [1, 1.1, 0.75]); ear(c, k, s, add(H, [k * 0.043, 0.045, -0.008]), [[0.01, 0.035, 0], [0.02, 0.075, -0.003], [0.026, 0.11, -0.006]], [0.03, 0.033, 0.021, 0.002], [0.3, 0.1, 1], { tip: 0.62 }); });
  c.ball('head', add(H, [0, -0.021, 0.124]), 0.0125, { flat: [1.15, 0.85, 0.8], fine: 12, paint: wrap(() => { const s = new Skin().ink(INK, 1); s.gloss = 0.7; return s; }) });
  smile(c, [[0, 0.281, 0.264], [0.011, 0.277, 0.255], [0.023, 0.281, 0.238], [0.03, 0.29, 0.225]]);
  return { ...finish(c, { soft: 0.014, paint, reach: 0.05, seed: 3, tufts: 2600, long: 0.021, broad: 0.0065, lift: 0.22, boxes: [[[[-0.1, -0.005, -0.15], [0.1, 0.27, 0.17]], 0.0088], [[[-0.11, 0.235, 0.05], [0.11, 0.405, 0.29]], 0.0066], [[[-0.075, 0.1, -0.41], [0.075, 0.41, -0.135]], 0.0095]] }),
    note: note(c, { crown: [0, 0.387, 0.14, 0.05, -0.1], neck: [0, 0.248, 0.112, 0.055, 0.5], back: [0, 0.23, -0.035, 0.06], bones: 4, stride: 0.17 }) };
}

// ---- cat --------------------------------------------------------------------------------------------------------------------------
export function cat() {
  const H = [0, 0.318, 0.145], tail = [[[0, 0.19, -0.13], 0.018], [[0, 0.215, -0.19], 0.0165], [[0, 0.3, -0.225], 0.0155], [[0, 0.385, -0.205], 0.015], [[0, 0.44, -0.245], 0.013]];
  const c = beast({ H, y: 0.168, front: 0.072, back: -0.095, leg: 0.015, x: 0.033, neck: [0, 0.215, 0.09], ear: [0.042, 0.05, -0.008], tail });
  c.egg('chest', [0, 0.178, 0.055], [0.05, 0.06, 0.068], { k: 0.05 }).egg('body', [0, 0.172, -0.04], [0.05, 0.052, 0.1], { k: 0.05 }).limb('neck', [0, 0.2, 0.08], [0, 0.285, 0.13], 0.046, 0.042, { k: 0.04 });
  c.egg('head', H, [0.081, 0.068, 0.067], { k: 0.03 });
  sides((k) => c.egg('head', add(H, [k * 0.015, -0.026, 0.061]), [0.021, 0.0155, 0.017], { k: 0.008 }).egg('head', add(H, [k * 0.045, -0.02, 0.018]), [0.035, 0.03, 0.036], { k: 0.03 }).egg('head', add(H, [k * 0.035, 0.008, 0.062]), [0.021, 0.022, 0.014], { cut: true, k: 0.012 }));
  c.egg('head', add(H, [0, -0.041, 0.052]), [0.014, 0.01, 0.014], { k: 0.01 });
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), head = p[1] > 0.258 && p[2] > 0.05, tl = p[2] < -0.14;
    if (head) { s.face(q[2]); s.way = [q[0] * 4, 0.1, -1]; s.fur = lerp(0.45, 0.1, step(0.02, 0.07, q[2])); s.lay(1, step(1.15, 0.85, near(q, [0, -0.034, 0.065], [0.036, 0.021, 0.04])) * 0.9); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.056, -0.02, 0.045], [0.017, 0.011, 0.03])) * 0.4); }
    else if (tl) { s.way = [0, 1, -0.1]; s.fur = 0.7; s.lay(2, step(0.415, 0.43, p[1] - (p[2] + 0.2) * 0.2)); } else {
      if (p[2] > 0.06 && p[1] > 0.12) { s.way = [0, -1, 0.1]; s.lay(1, step(0.72, 0.95, n[2]) * step(0.13, 0.16, p[1])); s.fur = 0.8; } else s.fur = 0.55;
      if (p[1] < 0.12) { s.leg = 1; s.way = [0, -1, 0]; s.fur = 0.25; s.lay(2, step(0.036, 0.024, p[1])); } if (p[1] < 0.03) s.fur = 0;
    }
    return s;
  });
  sides((k, s) => {
    eye(c, 'head', add(H, [k * 0.0345, 0.006, 0.0475]), 0.0215, k, 0.4, 0.03, [1.02, 1.05, 0.72]);
    ear(c, k, s, add(H, [k * 0.043, 0.045, 0.0]), [[0.006, 0.026, 0], [0.013, 0.053, -0.002], [0.017, 0.078, -0.004]], [0.033, 0.031, 0.018, 0.002], [0.3, 0.1, 1], { cup: 0.34 });
    for (const [dy, l] of [[0.005, 0.06], [-0.003, 0.062], [-0.01, 0.055]]) c.tube('head', [add(H, [k * 0.027, -0.027 + dy * 0.5, 0.071]), add(H, [k * (0.03 + l * 0.5), -0.024 + dy, 0.072]), add(H, [k * (0.03 + l), -0.03 + dy * 2.4, 0.055])], [0.0009, 0.0008, 0.0003], { sides: 4, paint: wrap(() => new Skin().ink(hex('#efe6dc'), 1)) });
  });
  c.ball('head', add(H, [0, -0.0135, 0.0745]), 0.0078, { flat: [1.15, 0.8, 0.8], fine: 10, paint: wrap(() => { const s = new Skin().lay(3, 1); s.gloss = 0.5; return s; }) });
  smile(c, [[0, 0.287, 0.224], [0.009, 0.2805, 0.222], [0.02, 0.282, 0.217], [0.027, 0.288, 0.21]], 0.0018);
  return { ...finish(c, { soft: 0.013, paint, reach: 0.05, seed: 4, tufts: 2100, long: 0.015, broad: 0.0055, lift: 0.16, boxes: [[[[-0.09, -0.005, -0.15], [0.09, 0.265, 0.155]], 0.0085], [[[-0.105, 0.228, 0.05], [0.105, 0.395, 0.235]], 0.0064], [[[-0.04, 0.14, -0.275], [0.04, 0.465, -0.135]], 0.0075]] }),
    note: note(c, { crown: [0, 0.383, 0.14, 0.05, -0.08], neck: [0, 0.243, 0.105, 0.05, 0.5], back: [0, 0.222, -0.035, 0.054], slit: 1, stride: 0.16 }) };
}

// ---- fawn -------------------------------------------------------------------------------------------------------------------------
export function fawn() {
  const H = [0, 0.43, 0.165], tail = [[[0, 0.265, -0.135], 0.014], [[0, 0.262, -0.168], 0.02], [[0, 0.282, -0.198], 0.005]];
  const c = beast({ H, y: 0.235, front: 0.075, back: -0.095, leg: 0.0125, x: 0.034, hoof: true, neck: [0, 0.275, 0.09], ear: [0.055, 0.03, -0.015], nod: [0, -0.05, -0.02], tail });
  c.egg('chest', [0, 0.24, 0.055], [0.05, 0.06, 0.068], { k: 0.05 }).egg('body', [0, 0.24, -0.04], [0.051, 0.053, 0.1], { k: 0.05 }).limb('neck', [0, 0.265, 0.085], [0, 0.39, 0.15], 0.044, 0.032, { k: 0.045 });
  c.egg('head', H, [0.067, 0.062, 0.062], { k: 0.03 }).limb('head', add(H, [0, -0.018, 0.035]), add(H, [0, -0.032, 0.085]), 0.037, 0.0225, { k: 0.03 });
  sides((k) => c.egg('head', add(H, [k * 0.04, -0.016, 0.02]), [0.028, 0.026, 0.032], { k: 0.03 }).egg('head', add(H, [k * 0.041, 0.01, 0.044]), [0.017, 0.021, 0.018], { cut: true, k: 0.012 }));
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), head = p[1] > 0.37 && p[2] > 0.08;
    if (head) { s.face(q[2], 0, 0.045); s.way = [0, 0.1, -1]; s.fur = lerp(0.5, 0.1, step(0.02, 0.07, q[2])); s.lay(1, step(-0.018, -0.036, q[1] + q[2] * 0.06) * step(-0.02, 0.02, q[2])); s.lay(1, step(1.3, 0.9, near(q, [Math.sign(p[0]) * 0.043, 0.011, 0.045], [0.028, 0.03, 0.028])) * 0.6); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.047, -0.018, 0.045], [0.016, 0.011, 0.025])) * 0.4); }
    else {
      if (p[2] < -0.14) { s.fur = 1.2; s.lay(1, step(0.1, -0.4, n[1]) + step(0.0, -0.6, n[2]) * 0.8); } else if (p[2] > 0.05 && p[1] > 0.18) { s.way = [0, -1, 0]; s.lay(1, step(0.55, 0.95, n[2] - n[1] * 0.35)); s.fur = 0.8; } else s.fur = 0.6;
      s.lay(1, step(-0.35, -0.8, n[1]) * step(0.15, 0.19, p[1])); if (p[1] < 0.18) { s.leg = 1; s.way = [0, -1, 0]; s.fur = 0.25; s.mark = 0; } if (p[1] < 0.034) { s.lay(2, 1); s.fur = 0; s.gloss = 0.35; }
    }
    return s;
  });
  sides((k, s) => { eye(c, 'head', add(H, [k * 0.038, 0.01, 0.0385]), 0.0205, k, 0.62, 0.03, [1, 1.12, 0.8]); ear(c, k, s, add(H, [k * 0.048, 0.033, -0.012]), [[0.035, 0.022, 0], [0.075, 0.036, -0.002], [0.108, 0.034, -0.006]], [0.016, 0.03, 0.025, 0.002], [0.15, -0.25, 1], { cup: 0.45, tip: 0.85 }); });
  c.ball('head', add(H, [0, -0.021, 0.106]), 0.0115, { flat: [1.2, 0.85, 0.7], fine: 12, paint: wrap(() => { const s = new Skin().ink(INK, 1); s.gloss = 0.7; return s; }) });
  smile(c, [[0, 0.389, 0.272], [0.01, 0.386, 0.267], [0.02, 0.391, 0.255], [0.026, 0.399, 0.245]], 0.0018);
  return { ...finish(c, { soft: 0.013, paint, reach: 0.05, seed: 6, tufts: 2100, long: 0.015, broad: 0.006, lift: 0.16, boxes: [[[[-0.085, 0.13, -0.215], [0.085, 0.385, 0.18]], 0.0088], [[[-0.09, 0.355, 0.07], [0.09, 0.505, 0.295]], 0.0064], [[[-0.065, -0.005, -0.15], [0.065, 0.15, 0.115]], 0.0066]] }),
    note: note(c, { crown: [0, 0.489, 0.155, 0.044, -0.1], neck: [0, 0.318, 0.117, 0.042, 0.45], back: [0, 0.291, -0.035, 0.055], stride: 0.22 }) };
}

// ---- dragon -----------------------------------------------------------------------------------------------------------------------
export function dragon() {
  const H = [0, 0.345, 0.14], tail = [[[0, 0.165, -0.11], 0.05], [[0, 0.12, -0.19], 0.034], [[0, 0.085, -0.27], 0.022], [[0, 0.09, -0.345], 0.0135], [[0, 0.13, -0.395], 0.007]];
  const c = beast({ H, y: 0.16, front: 0.065, back: -0.075, leg: 0.019, x: 0.045, neck: [0, 0.22, 0.07], ear: [0.055, 0.02, -0.02], tail });
  c.egg('chest', [0, 0.178, 0.04], [0.065, 0.073, 0.066], { k: 0.05 }).egg('body', [0, 0.158, -0.04], [0.07, 0.068, 0.092], { k: 0.05 }).limb('neck', [0, 0.21, 0.065], [0, 0.305, 0.115], 0.05, 0.041, { k: 0.05 });
  c.egg('head', H, [0.073, 0.063, 0.066], { k: 0.03 }).limb('head', add(H, [0, -0.014, 0.04]), add(H, [0, -0.022, 0.09]), 0.042, 0.032, { k: 0.03 });
  sides((k, s) => {
    c.egg('head', add(H, [k * 0.014, -0.004, 0.108]), [0.011, 0.01, 0.013], { k: 0.01 }).egg('head', add(H, [k * 0.016, 0.0015, 0.117]), [0.0038, 0.0032, 0.006], { cut: true, k: 0.004 }).egg('head', add(H, [k * 0.037, 0.02, 0.05]), [0.02, 0.022, 0.016], { cut: true, k: 0.01 });
    for (const f of ['fore', 'hock']) for (const j of [-1, 0, 1]) c.egg(f + s, [k * (f === 'fore' ? 0.045 : 0.049) + j * 0.0125, 0.01, (f === 'fore' ? 0.065 : -0.073) + 0.04 - Math.abs(j) * 0.005], [0.0068, 0.008, 0.012], { k: 0.006 });
  });
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), head = p[1] > 0.29 && p[2] > 0.05; s.fur = 0; s.gloss = 0.22;
    if (head) { s.face(q[2]); s.lay(1, step(-0.022, -0.034, q[1]) * step(-0.01, 0.03, q[2])); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.055, -0.01, 0.045], [0.017, 0.012, 0.03])) * 0.4); } else {
      const front = p[2] > -0.1 ? step(0.5, 0.72, n[2] * 0.8 - n[1] * 0.75) * step(0.05, 0.038, Math.abs(p[0])) : step(-0.35, -0.7, n[1]); s.lay(1, front * (p[1] > 0.075 || p[2] < -0.12 ? 1 : 0)); if (front > 0.5) { s.z = s.z.map((v) => v * 1); s.lay(2, 0.28 * step(0.3, 0.0, Math.abs(((p[1] - p[2] * 0.6) * 42 + 100) % 1 - 0.5))); }
      if (p[1] < 0.02 && p[2] > -0.09) s.lay(2, step(0.016, 0.006, p[1]) * 0.5);
    }
    return s;
  });
  const horn = wrap(([t]) => { const s = new Skin().lay(1, 1); s.lay(3, step(0.45, 1, t) * 0.8); s.gloss = 0.3; s.fur = 0; return s; });
  sides((k, s) => {
    eye(c, 'head', add(H, [k * 0.0355, 0.019, 0.0385]), 0.0205, k, 0.5, 0.06, [1, 1.1, 0.78]);
    c.tube('head', [add(H, [k * 0.03, 0.05, -0.012]), add(H, [k * 0.041, 0.085, -0.035]), add(H, [k * 0.045, 0.112, -0.07]), add(H, [k * 0.04, 0.142, -0.088])], [0.0125, 0.0105, 0.0072, 0.001], { sides: 9, paint: horn });
    ear(c, k, s, add(H, [k * 0.06, 0.012, -0.012]), [[0.028, 0.012, -0.018], [0.056, 0.026, -0.034], [0.078, 0.044, -0.046]], [0.01, 0.024, 0.016, 0.001], [0.2, -0.2, 1], { cup: 0.3, thick: 0.004 });
    // a wing: an arm and three fingers, and the skin drawn in between them
    c.bone('wing' + s, [k * 0.035, 0.215, -0.005], 'chest'); c.bone('tip' + s, [k * 0.095, 0.31, -0.045], 'wing' + s);
    const A = [k * 0.035, 0.215, -0.005], E = [k * 0.095, 0.31, -0.045], F = [[k * 0.2, 0.385, -0.09], [k * 0.215, 0.27, -0.125], [k * 0.165, 0.19, -0.125], [k * 0.06, 0.165, -0.075]];
    const bone = wrap(() => { const q = new Skin(); q.fur = 0; q.mark = 0; q.gloss = 0.2; return q; });
    c.tube('wing' + s, [A, [k * 0.06, 0.27, -0.03], E], [0.012, 0.0095, 0.008], { sides: 8, paint: bone });
    const fan = [], R = 7, grid = (a, b, o) => { for (let i = 0; i <= R; i++) for (let j = 0; j <= R; j++) { const t = i / R, u = j / R, e = add(add([0, 0, 0], a, 1 - u), b, u), sag = 0.24 * Math.sin(Math.PI * u) * t, g = add(add([0, 0, 0], o, 1 - t * (1 - sag)), e, t * (1 - sag)); fan.push([g, t, u]); } };
    const sheet = (bone, o, a, b) => { fan.length = 0; grid(a, b, o); const q = { pts: [], nrm: [], uv: [], idx: [], bone, tag: { open: 1 }, paint: wrap(([t, u]) => { const z = new Skin().lay(3, 1); z.lay(0, step(0.1, 0, Math.min(u, 1 - u)) * 0.7 + step(0.9, 1, t) * 0.5); z.fur = 0; z.mark = 0; z.gloss = 0.1; return z; }) }, N = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((v, i, l) => { const x = sub(a, o), y = sub(b, o); return [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]][i]; }));
      fan.forEach(([g, t, u]) => { q.pts.push(add(g, N, 0.012 * Math.sin(Math.PI * u) * t)); q.nrm.push(N); q.uv.push([t, u, 1]); }); for (let i = 0; i < R; i++) for (let j = 0; j < R; j++) { const a0 = i * (R + 1) + j; q.idx.push(a0, a0 + R + 1, a0 + 1, a0 + 1, a0 + R + 1, a0 + R + 2); } c.extra.push(q); };
    sheet('tip' + s, E, F[0], F[1]); sheet('tip' + s, E, F[1], F[2]); sheet('wing' + s, E, F[2], F[3]); sheet('wing' + s, A, E, F[3]);
    for (const [b, f] of [['tip', F[0]], ['tip', F[1]], ['wing', F[2]]]) c.tube(b + s, [E, add(lerp3(E, f, 0.5), [0, 0.006, 0]), f], [0.0065, 0.0045, 0.0012], { sides: 6, paint: bone });
  });
  // small soft spines from the crown to the tail, and a leaf at its end
  const back = [[0, 0.405, 0.1, 'head', 0.9], [0, 0.35, 0.07, 'head', 1], [0, 0.285, 0.055, 'neck', 1.05], [0, 0.24, 0.015, 'chest', 1.1], [0, 0.225, -0.035, 'body', 1.15], [0, 0.215, -0.085, 'body', 1.1], [0, 0.185, -0.135, 'tail0', 1], [0, 0.145, -0.19, 'tail1', 0.85], [0, 0.112, -0.25, 'tail1', 0.7], [0, 0.103, -0.31, 'tail2', 0.55]];
  for (const [x, y, z, b, r] of back) { const p = onto(c, [x, y, z]), n = c.normal(p); c.limb(b, add(p, n, -0.008), add(add(p, n, 0.021 * r), [0, 0, -0.012 * r]), 0.0115 * r, 0.0018, { k: 0.006 }); c.spines = [...(c.spines ?? []), p]; }
  const P = wrap((p, n) => { const q = paint(p, n); return q; }), spined = (p, n) => { const q = paint(p, n), s = new Skin(); let k = 0; for (const [i, o] of c.spines.entries()) { const out = Math.hypot(p[0] * 1.2, p[1] - o[1], p[2] - o[2]); if (c.normal(o) && out < 0.03) { const h = (p[1] - o[1]) * 0.8 + 0.2 * (o[2] - p[2]); k = Math.max(k, step(0.002, 0.008, h) * step(0.014, 0.009, Math.abs(p[0]))); } } if (k < 0.05) return q; s.z = q.z.slice(); s.lay(2, k); s.fur = 0; s.gloss = 0.3; return s.done(LOOK); };
  c.leaf('tail3', [[0, 0.12, -0.385], [0, 0.155, -0.41], [0, 0.2, -0.425], [0, 0.235, -0.415]], [0.006, 0.033, 0.024, 0.001], [0, 0.3, 1], { cup: 0.2, thick: 0.008, paint: wrap(([t, u]) => { const s = new Skin().lay(3, 1); s.lay(2, step(0.2, 0, Math.abs(u)) * 0.5); s.fur = 0; s.gloss = 0.2; return s; }) });
  smile(c, [[0, 0.312, 0.262], [0.014, 0.309, 0.257], [0.03, 0.315, 0.236], [0.04, 0.327, 0.215]]);
  return { ...finish(c, { soft: 0.013, paint: spined, reach: 0.05, seed: 7, boxes: [[[[-0.1, -0.005, -0.15], [0.1, 0.3, 0.14]], 0.0082], [[[-0.095, 0.265, 0.045], [0.095, 0.445, 0.27]], 0.0062], [[[-0.06, 0.05, -0.41], [0.06, 0.225, -0.135]], 0.0072]] }),
    note: note(c, { crown: [0, 0.407, 0.15, 0.036, 0.1], neck: [0, 0.248, 0.083, 0.052, 0.42], back: [0, 0.226, -0.055, 0.07], stride: 0.15, slit: 0.6 }) };
}
const lerp3 = (a, b, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t));

// ---- hedgehog ---------------------------------------------------------------------------------------------------------------------
export function hedgehog() {
  const c = new Clay(), H = [0, 0.112, 0.085]; c.floor = 0;
  c.bone('body', [0, 0.1, -0.02]); c.bone('head', [0, 0.1, 0.05], 'body');
  sides((k, s) => { c.bone('ear' + s, add(H, [k * 0.045, 0.045, -0.01]), 'head'); c.bone('arm' + s, [k * 0.045, 0.06, 0.055], 'body'); c.bone('thigh' + s, [k * 0.05, 0.06, -0.065], 'body'); });
  c.egg('body', [0, 0.105, -0.025], [0.1, 0.1, 0.115], { k: 0.04 }).egg('head', H, [0.066, 0.06, 0.055], { k: 0.035 }).limb('head', add(H, [0, -0.014, 0.035]), add(H, [0, -0.008, 0.088]), 0.032, 0.0105, { k: 0.03 });
  sides((k, s) => { c.limb('arm' + s, [k * 0.045, 0.055, 0.05], [k * 0.047, 0.018, 0.06], 0.02, 0.0165, { k: 0.02 }).egg('arm' + s, [k * 0.047, 0.012, 0.072], [0.018, 0.0135, 0.024], { k: 0.01 }); c.limb('thigh' + s, [k * 0.05, 0.055, -0.065], [k * 0.053, 0.018, -0.055], 0.022, 0.017, { k: 0.02 }).egg('thigh' + s, [k * 0.053, 0.012, -0.042], [0.0185, 0.0135, 0.025], { k: 0.01 }); c.egg('head', add(H, [k * 0.032, 0.012, 0.047]), [0.014, 0.016, 0.014], { cut: true, k: 0.01 }); });
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), edge = p[2] - 0.055 + (p[1] - 0.15) * 0.35 - 0.006 * Math.sin(Math.atan2(p[0], p[1] - 0.1) * 9), low = 0.058 + 0.01 * Math.sin(p[2] * 60);
    const spiny = step(0.008, -0.006, edge) * step(low, low + 0.012, p[1]); s.way = [n[0] * 0.5, 0.25, -1]; s.fur = 0;
    if (spiny > 0.5) { s.fur = 1.25 * (0.75 + 0.25 * step(-0.14, -0.06, p[2])); s.lay(2, 1); s.tip = [0.25, 0.55, 0.2, 0]; s.mark = 0; s.way = add(n, [0, 0.15, -0.9]); } else {
      s.face(q[2], 0, 0.04); s.lay(1, step(0.0, -0.02, q[1] - 0.004) * step(0.02, 0.06, p[2]) * 0.9); s.lay(1, step(-0.2, -0.6, n[1]) * 0.8); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.047, -0.01, 0.038], [0.018, 0.013, 0.025])) * 0.6); s.fur = p[1] > 0.03 ? 0.22 : 0; s.way = p[2] > 0.06 ? [q[0] * 4, 0, -1] : [0, -0.6, -1]; s.lay(3, step(0.02, 0.01, p[1]) * 0.4);
    }
    return s;
  });
  sides((k, s) => { eye(c, 'head', add(H, [k * 0.0305, 0.011, 0.0375]), 0.0165, k, 0.48, 0.05, [1, 1.08, 0.75]); ear(c, k, s, add(H, [k * 0.043, 0.04, 0.0]), [[0.01, 0.014, 0], [0.018, 0.027, 0], [0.02, 0.037, 0]], [0.016, 0.0195, 0.015, 0.003], [0.3, 0, 1], { cup: 0.4 }); });
  c.ball('head', add(H, [0, -0.004, 0.1]), 0.0125, { fine: 12, flat: [1.1, 0.95, 0.9], paint: wrap(() => { const s = new Skin().ink(INK, 1); s.gloss = 0.7; return s; }) });
  smile(c, [[0, 0.087, 0.155], [0.009, 0.083, 0.15], [0.02, 0.087, 0.138], [0.026, 0.094, 0.13]], 0.0018);
  return { ...finish(c, { soft: 0.015, paint, reach: 0.05, seed: 8, tufts: 3000, long: 0.04, broad: 0.0085, lift: 0.55, boxes: [[[[-0.115, -0.005, -0.15], [0.115, 0.215, 0.07]], 0.0092], [[[-0.085, -0.005, 0.055], [0.085, 0.19, 0.2]], 0.0062]] }),
    note: note(c, { crown: [0, 0.178, 0.075, 0.042, 0.12], neck: [0, 0.085, 0.066, 0.064, 1.15], back: [0, 0.216, -0.035, 0.09], stride: 0.09 }) };
}

// ---- duckling ---------------------------------------------------------------------------------------------------------------------
export function duckling() {
  const c = new Clay(), H = [0, 0.235, 0.05]; c.floor = 0;
  c.bone('body', [0, 0.1, -0.01]); c.bone('neck', [0, 0.16, 0.03], 'body'); c.bone('head', [0, 0.19, 0.04], 'neck'); c.bone('tail0', [0, 0.13, -0.09], 'body');
  sides((k, s) => { c.bone('wing' + s, [k * 0.07, 0.135, 0.015], 'body'); c.bone('thigh' + s, [k * 0.033, 0.055, 0], 'body'); });
  c.egg('body', [0, 0.108, -0.01], [0.082, 0.074, 0.095], { k: 0.04, tip: 0.12 }).egg('body', [0, 0.12, 0.035], [0.064, 0.064, 0.056], { k: 0.04 }).limb('neck', [0, 0.155, 0.035], [0, 0.205, 0.045], 0.046, 0.046, { k: 0.03 });
  c.egg('head', H, [0.07, 0.065, 0.065], { k: 0.03 }).limb('tail0', [0, 0.13, -0.085], [0, 0.168, -0.125], 0.03, 0.006, { k: 0.03, wide: 1.3 });
  sides((k, s) => {
    c.egg('head', add(H, [k * 0.036, -0.016, 0.022]), [0.032, 0.028, 0.032], { k: 0.03 }).egg('head', add(H, [k * 0.032, 0.012, 0.056]), [0.016, 0.019, 0.014], { cut: true, k: 0.01 });
    c.egg('wing' + s, [k * 0.079, 0.115, -0.012], [0.015, 0.037, 0.055], { k: 0.008, tip: 0.3 }).limb('wing' + s, [k * 0.083, 0.115, -0.04], [k * 0.088, 0.125, -0.078], 0.016, 0.005, { k: 0.015 });
  });
  const paint = wrap((p, n) => { const s = new Skin(), q = sub(p, H); s.way = p[1] > 0.19 ? [0, -0.1, -1] : [0, -0.45, -1]; if (p[1] > 0.17) s.face(q[2]); s.fur = p[1] > 0.19 ? lerp(0.8, 0.25, step(0.02, 0.06, q[2])) : 1; s.lay(1, step(0.1, 0.75, n[2] - n[1] * 0.5) * step(0.19, 0.14, p[1]) * 0.9); s.lay(1, step(-0.4, -0.9, n[1]) * 0.6); if (Math.abs(p[0]) > 0.078 && p[1] < 0.17) s.lay(2, step(-0.03, -0.065, p[2]) * 0.8); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.05, -0.016, 0.04], [0.017, 0.012, 0.026])) * 0.3); return s; });
  const bill = wrap(() => { const s = new Skin().lay(3, 1); s.fur = 0; s.gloss = 0.25; s.mark = 0; return s; });
  sides((k, s) => {
    eye(c, 'head', add(H, [k * 0.0325, 0.011, 0.0465]), 0.0185, k, 0.5, 0.03, [1, 1.1, 0.74]);
    c.tube('thigh' + s, [[k * 0.033, 0.06, 0], [k * 0.034, 0.03, 0.002], [k * 0.034, 0.008, 0.002]], [0.0105, 0.0085, 0.008], { sides: 8, paint: bill });
    c.leaf('thigh' + s, [[k * 0.034, 0.007, -0.008], [k * 0.036, 0.011, 0.018], [k * 0.039, 0.0055, 0.046], [k * 0.04, 0.0045, 0.055]], [0.008, 0.019, 0.027, 0.02], [0, 1, 0.1], { cup: -0.12, thick: 0.0045, paint: bill });
  });
  for (const [dy, l, w, lift] of [[0.0015, 0.05, 0.0215, 0.006], [-0.0085, 0.039, 0.0175, -0.005]]) c.leaf('head', [add(H, [0, -0.01 + dy, 0.052]), add(H, [0, -0.007 + dy, 0.052 + l * 0.45]), add(H, [0, -0.012 + dy, 0.052 + l * 0.85]), add(H, [0, -0.009 + dy + lift * 0.3, 0.052 + l])], [w * 0.95, w, w * 0.92, w * 0.35], [0, lift > 0 ? 1 : -1, 0.1], { cup: -0.34, thick: 0.007, across: 8, paint: bill });
  for (const [a, h] of [[-0.35, 0.03], [0.1, 0.042], [0.45, 0.028]]) c.leaf('head', [add(H, [0, 0.06, -0.006]), add(H, [a * 0.012, 0.06 + h * 0.6, -0.012]), add(H, [a * 0.034, 0.06 + h, -0.004 + a * 0.004])], [0.006, 0.006, 0.001], [0, 0, 1], { cup: 0.2, thick: 0.003, paint: wrap(() => new Skin()) });
  return { ...finish(c, { soft: 0.014, paint, reach: 0.05, seed: 9, tufts: 2400, long: 0.021, broad: 0.0068, lift: 0.3, boxes: [[[[-0.11, 0.02, -0.14], [0.11, 0.2, 0.1]], 0.0086], [[[-0.085, 0.17, -0.03], [0.085, 0.31, 0.13]], 0.0064]] }),
    note: note(c, { crown: [0, 0.295, 0.045, 0.046, -0.05], neck: [0, 0.177, 0.04, 0.052, 0.12], back: [0, 0.178, -0.04, 0.075], two: 1, stride: 0.09 }) };
}

// ---- owl --------------------------------------------------------------------------------------------------------------------------
export function owl() {
  const c = new Clay(), H = [0, 0.255, 0.015]; c.floor = 0;
  c.bone('body', [0, 0.12, 0]); c.bone('head', [0, 0.215, 0.01], 'body'); c.bone('tail0', [0, 0.08, -0.06], 'body');
  sides((k, s) => { c.bone('wing' + s, [k * 0.072, 0.185, 0.0], 'body'); c.bone('ear' + s, add(H, [k * 0.055, 0.05, 0.01]), 'head'); c.bone('thigh' + s, [k * 0.032, 0.05, 0.015], 'body'); });
  c.egg('body', [0, 0.13, 0], [0.084, 0.105, 0.078], { k: 0.04 }).egg('head', H, [0.088, 0.072, 0.07], { k: 0.035 }).limb('tail0', [0, 0.085, -0.055], [0, 0.03, -0.095], 0.033, 0.018, { k: 0.03, wide: 1.5 });
  sides((k, s) => { c.egg('head', add(H, [k * 0.039, -0.002, 0.036]), [0.046, 0.05, 0.034], { k: 0.018 }).egg('head', add(H, [k * 0.037, 0.004, 0.071]), [0.03, 0.032, 0.014], { cut: true, k: 0.012 }); });
  const paint = wrap((p, n) => {
    const s = new Skin(), q = sub(p, H), head = p[1] > 0.205; s.way = [0, -1, -0.25]; s.fur = 0.95;
    if (head) { s.face(q[2], 0, 0.04); const d = Math.hypot(Math.abs(q[0]) - 0.038, q[1] + 0.002) / 0.045; if (n[2] > 0.1) { s.lay(1, step(1.08, 0.95, d)); s.lay(2, step(0.16, 0.0, Math.abs(d - 1.06)) * 0.75); s.fur = 0.3; s.way = [q[0] * 3, q[1] * 3, -0.1]; } else s.way = [0, -0.5, -1]; s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.066, -0.026, 0.05], [0.015, 0.011, 0.03])) * 0.35); }
    else { const f = step(0.25, 0.6, n[2]); s.lay(1, f * 0.95); const r = Math.round((0.205 - p[1]) / 0.024), a = p[0] / 0.026 + (r % 2) * 0.5; s.lay(2, f * step(1, 0.55, Math.hypot((((a % 1) + 1.5) % 1 - 0.5) * 2.6, ((0.205 - p[1]) / 0.024 - r) * 2.3)) * 0.75); }
    return s;
  });
  const horn = wrap(() => { const s = new Skin().lay(3, 1); s.fur = 0; s.gloss = 0.4; s.mark = 0; return s; });
  sides((k, s) => {
    eye(c, 'head', add(H, [k * 0.037, 0.003, 0.049]), 0.0285, k, 0.2, 0.0, [1, 1.04, 0.62]);
    // ear tufts, and folded wings of three rows of feathers
    for (const [a, h] of [[0, 1], [0.5, 0.72]]) c.leaf('ear' + s, [add(H, [k * (0.05 + a * 0.016), 0.048 - a * 0.008, 0.012]), add(H, [k * (0.066 + a * 0.03), 0.075 * h + 0.012, 0.008]), add(H, [k * (0.08 + a * 0.034), 0.102 * h + 0.008, -0.002])], [0.015, 0.0145, 0.001], [k * 0.2, 0.1, 1], { cup: 0.25, thick: 0.006, paint: wrap(([t]) => new Skin().lay(2, step(0.4, 0.9, t))) });
    c.egg('wing' + s, [k * 0.083, 0.145, -0.004], [0.018, 0.058, 0.05], { k: 0.012, tip: 0.1 });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 + row; i++) { const u = i / (3 + row) - 0.5, y0 = 0.185 - row * 0.03 - Math.abs(u) * 0.01, z0 = u * (0.072 + row * 0.006) - 0.004, x0 = k * (0.094 + row * 0.003 - Math.abs(u) * 0.015), l = 0.046 + row * 0.014; c.leaf('wing' + s, [[x0, y0, z0], [x0 + k * 0.004, y0 - l * 0.55, z0 - 0.008 - row * 0.004], [x0 + k * 0.001, y0 - l, z0 - 0.016 - row * 0.008]], [0.008, 0.0135, 0.004], [k, 0, 0.05 + u * 0.4], { cup: 0.2, thick: 0.003, paint: wrap(([t, v]) => { const q = new Skin(); q.lay(2, row * 0.22 + step(0.7, 0.9, t) * 0.5); q.lay(1, step(0.97, 1, t) * 0.4 + (row === 0 ? step(0.82, 0.95, t) * 0.6 : 0)); q.fur = 0.6; q.leg = 1; return q; }) }); }
    for (const j of [-1, 0, 1]) c.tube('thigh' + s, [[k * 0.032, 0.035, 0.03], [k * 0.032 + j * 0.008, 0.017, 0.05], [k * 0.032 + j * 0.013, 0.006, 0.068]], [0.0095, 0.0085, 0.003], { sides: 7, paint: horn });
    c.tube('thigh' + s, [[k * 0.032, 0.05, 0.02], [k * 0.032, 0.02, 0.03]], [0.014, 0.01], { sides: 7, paint: horn });
  });
  c.leaf('head', [add(H, [0, 0.008, 0.066]), add(H, [0, -0.008, 0.083]), add(H, [0, -0.024, 0.08]), add(H, [0, -0.032, 0.071])], [0.008, 0.0125, 0.0085, 0.001], [0, 0.1, 1], { cup: -0.55, thick: 0.006, across: 8, paint: horn });
  return { ...finish(c, { soft: 0.016, paint, reach: 0.05, seed: 10, tufts: 2600, long: 0.02, broad: 0.0085, lift: 0.14, boxes: [[[[-0.115, 0.0, -0.13], [0.115, 0.225, 0.1]], 0.009], [[[-0.105, 0.195, -0.08], [0.105, 0.345, 0.1]], 0.007]] }),
    note: note(c, { crown: [0, 0.322, 0.012, 0.05, 0], neck: [0, 0.205, 0.008, 0.079, 0.08], back: [0, 0.165, -0.078, 0.07, 1.45], two: 1, stride: 0.08 }) };
}

// ---- snail ------------------------------------------------------------------------------------------------------------------------
export function snail() {
  const c = new Clay(), H = [0, 0.135, 0.145]; c.floor = 0;
  c.bone('body', [0, 0.03, 0]); c.bone('neck', [0, 0.045, 0.085], 'body'); c.bone('head', [0, 0.105, 0.135], 'neck'); c.bone('tail0', [0, 0.02, -0.08], 'body'); c.bone('shell', [0, 0.05, -0.015], 'body');
  sides((k, s) => c.bone('stalk' + s, add(H, [k * 0.02, 0.035, 0]), 'head'));
  c.limb('body', [0, 0.024, 0.09], [0, 0.022, -0.07], 0.036, 0.03, { k: 0.03, wide: 1.35 }).limb('tail0', [0, 0.02, -0.07], [0, 0.008, -0.155], 0.026, 0.006, { k: 0.02, wide: 1.3 }).limb('neck', [0, 0.04, 0.085], [0, 0.115, 0.135], 0.038, 0.034, { k: 0.04 }).egg('head', H, [0.047, 0.044, 0.045], { k: 0.025 });
  sides((k) => c.egg('head', add(H, [k * 0.014, -0.014, 0.033]), [0.022, 0.018, 0.018], { k: 0.015 }));
  // the shell: one tube wound in on itself, each turn smaller and a little further out to both sides
  const C = [0, 0.13, -0.025], turns = 2.6, n = 44, at = (t) => { const a = t * turns * Math.PI * 2, r = 0.066 * Math.exp(-a * 0.135); return { p: [0, C[1] - Math.cos(a) * r, C[2] + Math.sin(a) * r], r: 0.046 * Math.exp(-a * 0.115) + 0.004, a }; };
  for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n); c.limb('shell', a.p, b.p, a.r, b.r, { k: 0.0035, wide: 1.18 }); }
  const skin = wrap((p, nn) => {
    const s = new Skin(), d = Math.hypot(p[1] - C[1], p[2] - C[2]), shell = p[1] > 0.05 && d < 0.122 && p[2] < 0.088 && !(p[2] > 0.06 && p[1] < 0.07); s.fur = 0; s.gloss = 0.3;
    if (shell) { s.lay(2, 1); let best = 9, w = 0; for (let i = 0; i <= n; i++) { const o = at(i / n), e = Math.hypot(p[1] - o.p[1], p[2] - o.p[2], p[0] * 0.4) / o.r; if (e < best) { best = e; w = o.a; } } s.lay(3, step(0.75, 1.02, best) * 0.8); s.lay(1, step(0.5, 0.9, Math.sin(w * 7)) * 0.28); s.mark = 0.9; s.gloss = 0.45; }
    else { const q = sub(p, H); if (p[1] > 0.09) s.face(q[2]); s.lay(1, step(0.018, 0.006, p[1]) * 0.8); s.lay(1, step(0.3, 0.9, nn[2]) * 0.35); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.031, -0.012, 0.036], [0.013, 0.009, 0.02])) * 0.55); }
    return s;
  });
  const soft = wrap(() => { const s = new Skin(); s.fur = 0; s.gloss = 0.25; s.mark = 0; return s; });
  sides((k, s) => { const a = add(H, [k * 0.019, 0.032, 0.002]), b = add(H, [k * 0.036, 0.098, 0.014]); c.tube('stalk' + s, [a, add(H, [k * 0.024, 0.066, 0.004]), b], [0.012, 0.0085, 0.009], { sides: 9, paint: soft }); c.ball('stalk' + s, b, 0.021, { fine: 14, paint: soft }); eye(c, 'stalk' + s, add(b, [k * 0.001, 0, 0.0062]), 0.0178, k, 0.12, 0.05, [1, 1, 0.95]); });
  smile(c, [[0, 0.114, 0.19], [0.01, 0.1135, 0.19], [0.02, 0.12, 0.185], [0.026, 0.128, 0.178]], 0.0019);
  return { ...finish(c, { soft: 0.012, paint: skin, reach: 0.04, seed: 11, boxes: [[[[-0.07, -0.005, -0.17], [0.07, 0.25, 0.085]], 0.0066], [[[-0.06, -0.005, 0.08], [0.06, 0.19, 0.2]], 0.006]] }),
    note: note(c, { crown: [0, 0.178, 0.138, 0.028, -0.12], neck: [0, 0.088, 0.115, 0.041, 0.5], back: [0, 0.243, -0.028, 0.055], slide: 1, stride: 0.05 }) };
}

// ---- butterfly --------------------------------------------------------------------------------------------------------------------
export function butterfly() {
  const Y = 0.32, c = new Clay(), H = [0, Y + 0.018, 0.062];
  c.bone('body', [0, Y, 0]); c.bone('head', [0, Y + 0.008, 0.035], 'body'); c.bone('tail0', [0, Y, -0.03], 'body'); sides((k, s) => { c.bone('wing' + s, [k * 0.014, Y + 0.018, 0.012], 'body'); c.bone('tip' + s, [k * 0.014, Y + 0.014, -0.008], 'body'); c.bone('ear' + s, add(H, [k * 0.014, 0.034, 0.01]), 'head'); });
  c.egg('body', [0, Y, 0.008], [0.03, 0.03, 0.036], { k: 0.02 }).limb('tail0', [0, Y - 0.002, -0.02], [0, Y - 0.022, -0.1], 0.021, 0.0095, { k: 0.02 }).egg('head', H, [0.041, 0.037, 0.036], { k: 0.016 });
  sides((k) => c.egg('head', add(H, [k * 0.02, 0.004, 0.03]), [0.0125, 0.014, 0.01], { cut: true, k: 0.008 }));
  const paint = wrap((p, n) => { const s = new Skin(), q = sub(p, H), head = p[2] > 0.032; s.lay(2, 1); if (head) { s.lay(1, step(0.1, 0.6, n[2]) * 0.9); s.lay(3, step(1.2, 0.3, near(q, [Math.sign(p[0]) * 0.029, -0.01, 0.026], [0.011, 0.008, 0.016])) * 0.45); s.fur = n[2] > 0.3 ? 0.12 : 0.7; } else if (p[2] < -0.025) { s.lay(1, step(0.2, 0.7, Math.sin(p[2] * 260)) * 0.75); s.fur = 0.4; } else { s.lay(1, step(0.0, 0.03, p[2]) * 0.8); s.fur = 1.3; } s.mark = 0; return s; });
  const dark = wrap(() => { const s = new Skin().lay(2, 1); s.fur = 0; return s; });
  sides((k, s) => {
    eye(c, 'head', add(H, [k * 0.0195, 0.004, 0.0235]), 0.0145, k, 0.4, 0.03, [1, 1.1, 0.75]);
    c.tube('ear' + s, [add(H, [k * 0.012, 0.032, 0.008]), add(H, [k * 0.022, 0.06, 0.018]), add(H, [k * 0.036, 0.079, 0.02]), add(H, [k * 0.045, 0.076, 0.014])], [0.0022, 0.0018, 0.0016, 0.0016], { sides: 6, paint: dark }).ball('ear' + s, add(H, [k * 0.046, 0.074, 0.012]), 0.0055, { fine: 8, paint: wrap(() => new Skin().lay(3, 1)) });
    // the wings: two to a side, scalloped, with veins, a dark rim and a row of small moons along it
    const wing = (bone, root, shape, ring) => {
      const R = 16, M = (shape.length - 1) * 6, o = { pts: [], nrm: [], uv: [], idx: [], bone, tag: { open: 1 }, paint: wrap(([t, u]) => { const q = new Skin(); q.fur = 0; q.gloss = 0.12; const v = Math.abs(((u * ring + 0.5) % 1) - 0.5); q.lay(1, step(0.55, 0.0, t) * 0.75); q.lay(3, step(0.42, 0.66, t) * step(0.86, 0.72, t) * 0.75); q.lay(2, step(0.1, 0.02, v) * step(0.12, 0.3, t) * 0.55 + step(0.84, 0.9, t)); q.lay(1, step(1, 0.5, Math.hypot((t - 0.93) / 0.045, (v - 0.5) / 0.2)) * 0.95); q.mark = t < 0.8 ? 1 : 0; return q; }) };
      const P = (u) => { const x = u * (shape.length - 1), i = Math.min(shape.length - 2, Math.floor(x)), f = x - i, a = shape[Math.max(0, i - 1)], b = shape[i], d = shape[i + 1], e = shape[Math.min(shape.length - 1, i + 2)]; return [0, 1].map((q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * f * f + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * f ** 3)); };
      for (let i = 0; i <= M; i++) for (let j = 0; j <= R; j++) { const u = i / M, t = j / R, [x, z] = P(u), sc = 1 - 0.035 * (0.5 + 0.5 * Math.cos(u * ring * Math.PI * 2)) * t * t; o.pts.push(add(root, [k * x * t * sc, 0.028 * Math.sin(t * 2) * (x / 0.2), z * t * sc])); o.nrm.push(unit([-k * 0.15, 1, 0])); o.uv.push([t, u, 1]); }
      for (let i = 0; i < M; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; k > 0 ? o.idx.push(a, a + 1, b, a + 1, b + 1, b) : o.idx.push(a, b, a + 1, a + 1, b, b + 1); } c.extra.push(o);
    };
    wing('wing' + s, [k * 0.014, Y + 0.018, 0.012], [[0.03, 0.05], [0.11, 0.135], [0.19, 0.165], [0.24, 0.13], [0.235, 0.06], [0.19, 0.005], [0.12, -0.02], [0.03, -0.012]], 6);
    wing('tip' + s, [k * 0.014, Y + 0.012, -0.008], [[0.05, 0.01], [0.13, -0.005], [0.175, -0.045], [0.17, -0.105], [0.13, -0.145], [0.105, -0.2], [0.075, -0.15], [0.03, -0.08], [0.01, -0.03]], 6);
  });
  smile(c, [[0, 0.3235, 0.097], [0.007, 0.321, 0.096], [0.014, 0.325, 0.092]], 0.0014);
  return { ...finish(c, { soft: 0.008, paint, reach: 0.03, seed: 12, tufts: 900, long: 0.014, broad: 0.0038, lift: 0.4, boxes: [[[[-0.05, Y - 0.045, -0.12], [0.05, Y + 0.065, 0.11]], 0.0046]] }),
    note: note(c, { crown: [0, Y + 0.052, 0.06, 0.026, -0.05], neck: [0, Y + 0.004, 0.036, 0.029, 1.2], back: [0, Y + 0.03, -0.005, 0.028], flies: 1, high: Y, stride: 0.2 }) };
}

export const FAMILIARS = Object.fromEntries(Object.entries({ fox, owl, fawn, cat, hedgehog, dragon, duckling, butterfly, snail }).map(([k, f]) => ['fam-' + k, f]));
