// The Garden's wild creatures and its fairy, in metres, feet at 0, facing +z. Each is slim and light-boned, after the living animal;
// the designs are the Garden's own. bake.mjs turns them into world/creatures/*.bin.
import { add, clamp, Clay, dot, finish, hex, lerp, mix, mul, noise, rng, step, sub, unit } from './sculpt.mjs';

const DARK = hex('#1b120c'), WHITE = hex('#fff8ea'), sides = (f) => { for (const k of [-1, 1]) f(k, k < 0 ? 'R' : 'L'); };
const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) / r;
/** An eye: dark and wet, a warm brown toward its rim. */
const eye = (iris = '#4a2a14', k = 1) => (n) => { const e = n[0] * k; return { c: mix(DARK, hex(iris), step(0.75, 0.3, e) * 0.8), gloss: 1, tint: 0 }; };

// ---- deer -----------------------------------------------------------------------------------------------------------------------------
export function deer(kind) {
  const c = new Clay(), young = kind === 'fawn', slim = young ? 0.84 : 1, L = [0, young ? 1.36 : 1.52, young ? 0.62 : 0.76], hs = young ? 1.02 : 1;   // L: the skull
  c.floor = 0;
  c.bone('body', [0, 0.95, 0]); c.bone('chest', [0, 0.95, 0.2], 'body'); c.bone('neck', [0, 1.0, 0.42], 'chest'); c.bone('nape', lerp3([0, 1.02, 0.42], L, 0.55), 'neck'); c.bone('head', add(L, [0, -0.02, -0.03]), 'nape'); c.bone('tail', [0, 1.05, -0.58], 'body');
  sides((k, s) => { c.bone('ear' + s, add(L, [k * 0.045, 0.05, -0.035]), 'head'); c.bone('arm' + s, [k * 0.1, 0.92, 0.34], 'chest'); c.bone('fore' + s, [k * 0.1, 0.47, 0.385], 'arm' + s); c.bone('fetF' + s, [k * 0.1, 0.115, 0.375], 'fore' + s); c.bone('thigh' + s, [k * 0.1, 0.92, -0.4], 'body'); c.bone('gaskin' + s, [k * 0.12, 0.67, -0.32], 'thigh' + s); c.bone('hock' + s, [k * 0.11, 0.5, -0.54], 'gaskin' + s); c.bone('fetH' + s, [k * 0.11, 0.13, -0.5], 'hock' + s); });
  // the trunk: deep at the breast, tucked up at the flank, round over the rump
  c.egg('chest', [0, 0.93, 0.28], [0.142 * slim, 0.215 * slim, 0.27], { k: 0.1 }).egg('body', [0, 0.945, 0.0], [0.155 * slim, 0.182 * slim, 0.36], { k: 0.1, tip: -0.05 }).egg('body', [0, 0.995, -0.36], [0.138 * slim, 0.158 * slim, 0.25], { k: 0.1, tip: 0.1 });
  c.limb('body', [0, 1.075, 0.26], [0, 1.085, -0.4], 0.05, 0.055, { k: 0.09 }).egg('chest', [0, 0.9, 0.47], [0.075 * slim, 0.13 * slim, 0.1], { k: 0.09 });
  const n0 = [0, 0.99, 0.42], n1 = lerp3(n0, L, 0.5), n2 = add(L, [0, -0.035, -0.02]); n1[2] += 0.02;
  c.limb('neck', n0, n1, 0.142 * slim, 0.088 * slim, { wide: 0.72, k: 0.1 }).limb('nape', n1, n2, 0.088 * slim, 0.061, { wide: 0.8, k: 0.05 });
  // the head: a fine wedge, cheeks at the back, the muzzle long and square at its end
  const H = (x, y, z) => add(L, [x * hs, y * hs, z * hs * (young ? 0.86 : 1)]);
  c.egg('head', H(0, 0.012, 0.0), [0.057 * hs, 0.062 * hs, 0.082 * hs], { k: 0.04, tip: 0.25 }).limb('head', H(0, -0.005, 0.04), H(0, -0.062, 0.225), 0.05 * hs, 0.029 * hs, { k: 0.03, wide: 0.86 });
  c.limb('head', H(0, -0.045, 0.02), H(0, -0.088, 0.2), 0.036 * hs, 0.019 * hs, { k: 0.03, wide: 0.9 }).egg('head', H(0, -0.058, 0.243), [0.027 * hs, 0.022 * hs, 0.016 * hs], { k: 0.015 });
  sides((k, s) => {
    c.egg('head', H(k * 0.031, -0.03, 0.03), [0.026, 0.036, 0.045], { k: 0.03 }).egg('head', H(k * 0.038, 0.036, 0.05), [0.017, 0.012, 0.03], { k: 0.02, tip: 0.3 });   // cheek and brow
    c.egg('head', H(k * 0.055, 0.017, 0.062), [0.014, 0.014, 0.018], { cut: true, k: 0.012 }).egg('head', H(k * 0.017, -0.056, 0.25), [0.005, 0.005, 0.007], { cut: true, k: 0.006 });
    // fore leg: shoulder, elbow, a flat knee, a straight cannon, fetlock, hoof
    c.egg('arm' + s, [k * 0.088 * slim, 0.92, 0.34], [0.05, 0.165 * slim, 0.09], { k: 0.07, tip: -0.18 }).limb('arm' + s, [k * 0.095, 0.79, 0.335], [k * 0.1, 0.5, 0.385], 0.058 * slim, 0.027, { k: 0.05, wide: 0.8 });
    c.egg('fore' + s, [k * 0.1, 0.465, 0.39], [0.027, 0.045, 0.03], { k: 0.03 }).limb('fore' + s, [k * 0.1, 0.45, 0.386], [k * 0.1, 0.14, 0.372], 0.021, 0.0165, { k: 0.025 });
    c.egg('fetF' + s, [k * 0.1, 0.122, 0.368], [0.022, 0.028, 0.026], { k: 0.02 }).limb('fetF' + s, [k * 0.1, 0.115, 0.372], [k * 0.1, 0.055, 0.402], 0.018, 0.02, { k: 0.015 });
    for (const q of [-1, 1]) c.limb('fetF' + s, [k * 0.1 + q * 0.011, 0.055, 0.4], [k * 0.1 + q * 0.012, 0.012, 0.428], 0.017, 0.019, { k: 0.004 });
    // hind leg: the haunch, stifle, a bent hock with its point behind, cannon, hoof
    c.egg('thigh' + s, [k * 0.085 * slim, 0.91, -0.41], [0.062, 0.19 * slim, 0.14], { k: 0.08, tip: 0.15 }).limb('thigh' + s, [k * 0.1, 0.84, -0.4], [k * 0.115, 0.68, -0.335], 0.09 * slim, 0.058, { k: 0.07, wide: 0.7 });
    c.limb('gaskin' + s, [k * 0.115, 0.7, -0.35], [k * 0.11, 0.51, -0.53], 0.058 * slim, 0.026, { k: 0.05, wide: 0.72 }).limb('hock' + s, [k * 0.11, 0.535, -0.565], [k * 0.11, 0.47, -0.542], 0.017, 0.025, { k: 0.025 });
    c.limb('hock' + s, [k * 0.11, 0.48, -0.54], [k * 0.11, 0.155, -0.505], 0.025, 0.018, { k: 0.025 }).egg('fetH' + s, [k * 0.11, 0.135, -0.505], [0.022, 0.029, 0.027], { k: 0.02 }).limb('fetH' + s, [k * 0.11, 0.12, -0.5], [k * 0.11, 0.055, -0.468], 0.018, 0.02, { k: 0.015 });
    for (const q of [-1, 1]) c.limb('fetH' + s, [k * 0.11 + q * 0.011, 0.055, -0.47], [k * 0.11 + q * 0.012, 0.012, -0.442], 0.017, 0.019, { k: 0.004 });
  });
  c.limb('tail', [0, 1.05, -0.585], [0, 0.93, -0.665], 0.03, 0.022, { k: 0.03, wide: 1.3 });

  const coat = hex(young ? '#b98350' : '#a67a53'), deep = hex(young ? '#85552f' : '#6b462d'), pale = hex('#f3e2c3'), hoof = hex('#2a1d16'), r = rng(17), spots = [];
  if (young) for (let row = 0; row < 5; row++) for (let i = 0; i < 13; i++) for (const k of [-1, 1]) if (r() < 0.86) spots.push([k, 1.075 - row * 0.052 + (r() - 0.5) * 0.022, -0.52 + i * 0.075 + (row % 2) * 0.036 + (r() - 0.5) * 0.03, 0.011 + r() * 0.007]);
  const paint = (p, n) => {
    const q = sub(p, L).map((v) => v / hs), up = p[1], leg = up < 0.78 ? step(0.8, 0.66, up) : 0, onHead = p[1] > L[1] - 0.12 && p[2] > L[2] - 0.09;
    let k = mix(coat, deep, 0.16 * noise(p, 9) + 0.12 * noise(p, 31)), fur = 1, gloss = 0, way = [0, -0.35, -1];
    k = mix(k, deep, step(0.05, 0.0, Math.abs(p[0])) * step(0.4, 0.95, n[1]) * 0.75);                                            // the dark line of the back
    k = mix(k, deep, step(0.75, 1, n[1]) * 0.25);
    k = mix(k, pale, step(-0.25, -0.8, n[1]) * step(0.62, 0.74, up) * (onHead ? 0 : 0.95));                                       // under the belly
    k = mix(k, pale, step(0.15, 0.85, -n[0] * Math.sign(p[0])) * step(0.5, 0.75, up) * step(0.98, 0.85, up) * step(0.16, 0.12, Math.abs(p[0])) * 0.8);   // the insides of the legs
    k = mix(k, WHITE, step(1.25, 0.75, Math.hypot(p[0] / 0.11, (up - 0.94) / 0.15)) * step(-0.52, -0.6, p[2]) * step(0.1, 0.5, -n[2]));   // the rump
    const neckAt = clamp((up - 1.02) / (L[1] - 1.02)); if (p[2] > 0.36 && !onHead) { way = [0, -1, -0.25]; k = mix(k, pale, step(0.35, 0.85, n[2] * 0.8 - n[1] * 0.6) * step(0.0, 0.25, neckAt) * 0.75); }
    if (leg) { way = [0, -1, 0]; k = mix(k, deep, leg * step(0.6, 0.2, up) * 0.55); fur = lerp(1, 0.35, leg); }
    if (up < 0.062) { const h = up / 0.062; k = mix(hoof, hex('#5a4334'), step(0.6, 1, h) * 0.7 + 0.2 * noise(p, 90)); gloss = 0.45; fur = 0; } else if (up < 0.16) fur = 0.45;
    if (p[2] < -0.6 && up > 0.88 && Math.abs(p[0]) < 0.06) { k = mix(k, n[2] < -0.2 || n[1] < -0.1 ? WHITE : deep, 0.85); fur = 1.7; way = [0, -1, -0.4]; }
    if (onHead) {
      way = [0, 0.15, -1]; fur = lerp(0.6, 0.16, step(0.04, 0.2, q[2])); k = mix(k, deep, step(0.02, 0.05, q[1]) * step(0.09, 0.02, q[2]) * 0.45);
      k = mix(k, pale, step(1.3, 0.85, near(q, [Math.sign(p[0]) * 0.05, 0.017, 0.062], 0.026)) * 0.5);                             // a pale ring round the eye
      k = mix(k, pale, step(-0.045, -0.075, q[1] + q[2] * 0.12) * step(-0.03, 0.05, q[2] + n[2] * 0.03) * 0.95);                                                            // chin and throat
      k = mix(k, pale, step(0.165, 0.19, q[2]) * step(0.236, 0.22, q[2]) * 0.7); k = mix(k, deep, step(0.012, 0.0, Math.abs(q[0])) * step(0.05, 0.12, q[2]) * step(0.2, 0.17, q[2]) * step(0, 0.5, n[1]) * 0.5);
      const nose = step(0.225, 0.238, q[2]) * step(-0.083, -0.076, q[1]); if (nose > 0.3) { k = mix(k, hex('#241a18'), nose); gloss = 0.75 * nose; fur = 0; }
      if (near(q, [Math.sign(p[0]) * 0.05, 0.017, 0.062], 0.0165) < 1.05) { k = DARK; fur = 0; }
    }
    for (const [s, y, z, w] of spots) if (s * p[0] > -0.01) { const d = Math.hypot(p[1] - y, p[2] - z) / w; if (d < 1.25) k = mix(k, hex('#fff3da'), step(1.25, 0.8, d)); }
    return { c: k, gloss, fur, way, leg: Math.max(leg, neckAt > 0.05 && p[2] > 0.36 && !onHead ? 0.8 : 0) };
  };
  sides((k, s) => {
    c.ball('head', H(k * 0.0435, 0.017, 0.062), 0.0175 * hs * (young ? 1.12 : 1), { fine: 10, paint: eye('#3f2412', k), flat: [0.8, 0.92, 1.12] });
    const b = add(L, [k * 0.04, 0.045, -0.035]), e = young ? 1.12 : 1; // an ear: a long cupped leaf, pale and downy inside
    c.leaf('ear' + s, [b, add(b, [k * 0.05 * e, 0.035 * e, -0.01]), add(b, [k * 0.115 * e, 0.07 * e, -0.018]), add(b, [k * 0.175 * e, 0.085 * e, -0.03])], [0.02, 0.041 * e, 0.036 * e, 0.003], [k * 0.25, -0.35, 1], { cup: 0.42, thick: 0.004, paint: ([t, u, side]) => ({ c: side > 0 ? mix(mix(hex('#eccdb0'), hex('#d39f86'), step(0.7, 0.1, Math.abs(u)) * 0.7), deep, step(0.75, 1, Math.abs(u)) * 0.6 + step(0.8, 1, t) * 0.5) : mix(coat, deep, 0.25 + 0.5 * step(0.6, 1, t)), fur: 1, tint: 1 }), tag: { open: 0.85 } });
    if (kind === 'stag') {
      const horn = ([t]) => ({ c: mix(mix(hex('#5f4128'), hex('#8b6844'), t), hex('#e9d6b0'), step(0.72, 1, t) * 0.85), gloss: 0.2, tint: 0 }), at = (x, y, z) => H(k * x, y, z), B = [at(0.028, 0.055, -0.01), at(0.06, 0.12, -0.05), at(0.135, 0.22, -0.11), at(0.2, 0.34, -0.1), at(0.205, 0.455, -0.02), at(0.18, 0.53, 0.06)];
      c.tube('head', B, [0.017, 0.0135, 0.0125, 0.011, 0.0085, 0.002], { paint: horn }).ball('head', at(0.03, 0.062, -0.012), 0.02, { paint: () => ({ c: hex('#5a3c26'), tint: 0 }), fine: 8, flat: [1, 0.55, 1] });
      c.tube('head', [at(0.043, 0.09, -0.03), at(0.05, 0.14, 0.03), at(0.052, 0.2, 0.065)], [0.011, 0.0085, 0.0015], { paint: horn, sides: 6 }).tube('head', [at(0.15, 0.24, -0.112), at(0.155, 0.31, -0.03), at(0.145, 0.4, 0.02)], [0.0105, 0.008, 0.0015], { paint: horn, sides: 6 });
      c.tube('head', [at(0.2, 0.35, -0.1), at(0.235, 0.43, -0.12), at(0.25, 0.52, -0.1)], [0.01, 0.0075, 0.0015], { paint: horn, sides: 6 });
    }
  });
  const [hx, hy, hz] = L;
  return finish(c, { soft: 0.03, paint, reach: 0.12, seed: 5, tufts: young ? 3000 : 3600, long: 0.036, broad: 0.0085, lift: 0.12, boxes: [[[[-0.24, 0.6, -0.72], [0.24, hy - 0.1, hz + 0.02]], 0.0185], [[[-0.09, hy - 0.125, hz - 0.13], [0.09, hy + 0.1, hz + 0.29]], 0.0082], [[[-0.17, -0.02, 0.3], [0.17, 0.615, 0.47]], 0.0105], [[[-0.18, -0.02, -0.61], [0.18, 0.615, -0.27]], 0.0112]] });
}
const lerp3 = (a, b, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], t));

// ---- hare -----------------------------------------------------------------------------------------------------------------------------
export function rabbit() {
  const c = new Clay(); c.floor = 0;
  c.bone('body', [0, 0.17, -0.1]); c.bone('chest', [0, 0.2, 0.03], 'body'); c.bone('neck', [0, 0.26, 0.11], 'chest'); c.bone('head', [0, 0.335, 0.165], 'neck'); c.bone('tail', [0, 0.2, -0.24], 'body');
  sides((k, s) => { c.bone('ear' + s, [k * 0.02, 0.412, 0.175], 'head'); c.bone('arm' + s, [k * 0.038, 0.17, 0.1], 'chest'); c.bone('fore' + s, [k * 0.041, 0.075, 0.13], 'arm' + s); c.bone('thigh' + s, [k * 0.06, 0.16, -0.12], 'body'); c.bone('foot' + s, [k * 0.078, 0.03, -0.14], 'thigh' + s); });
  c.egg('body', [0, 0.178, -0.115], [0.078, 0.122, 0.135], { k: 0.06, tip: -0.25 }).egg('body', [0, 0.215, -0.02], [0.066, 0.092, 0.13], { k: 0.06, tip: -0.1 }).egg('chest', [0, 0.205, 0.075], [0.058, 0.09, 0.085], { k: 0.05, tip: -0.3 }).egg('chest', [0, 0.17, 0.12], [0.036, 0.06, 0.04], { k: 0.04 });
  c.limb('neck', [0, 0.25, 0.1], [0, 0.35, 0.165], 0.052, 0.04, { k: 0.05, wide: 0.86 }).egg('head', [0, 0.372, 0.19], [0.042, 0.046, 0.06], { k: 0.03, tip: 0.3 }).limb('head', [0, 0.365, 0.21], [0, 0.337, 0.276], 0.036, 0.021, { k: 0.025 }).egg('head', [0, 0.32, 0.245], [0.018, 0.016, 0.03], { k: 0.02 });
  c.egg('tail', [0, 0.215, -0.262], [0.034, 0.042, 0.032], { k: 0.02 });
  sides((k, s) => {
    c.egg('head', [k * 0.018, 0.34, 0.258], [0.018, 0.017, 0.024], { k: 0.012 }).egg('head', [k * 0.026, 0.4, 0.225], [0.013, 0.01, 0.022], { k: 0.015, tip: 0.3 }).egg('head', [k * 0.046, 0.379, 0.219], [0.011, 0.012, 0.013], { cut: true, k: 0.009 });
    c.egg('arm' + s, [k * 0.04, 0.18, 0.088], [0.026, 0.06, 0.04], { k: 0.035 }).limb('arm' + s, [k * 0.04, 0.15, 0.1], [k * 0.041, 0.08, 0.13], 0.023, 0.0155, { k: 0.025 }).limb('fore' + s, [k * 0.041, 0.08, 0.13], [k * 0.043, 0.02, 0.142], 0.0145, 0.013, { k: 0.015 }).egg('fore' + s, [k * 0.043, 0.013, 0.158], [0.0155, 0.013, 0.025], { k: 0.012 });
    c.egg('thigh' + s, [k * 0.062, 0.135, -0.095], [0.038, 0.095, 0.088], { k: 0.04, tip: -0.35 }).limb('thigh' + s, [k * 0.074, 0.08, -0.07], [k * 0.078, 0.035, -0.15], 0.04, 0.022, { k: 0.03 });
    c.limb('foot' + s, [k * 0.078, 0.025, -0.155], [k * 0.082, 0.017, 0.03], 0.02, 0.0165, { k: 0.02 }).egg('foot' + s, [k * 0.083, 0.014, 0.045], [0.019, 0.013, 0.024], { k: 0.012 });
  });
  const coat = hex('#b99a78'), deep = hex('#7f6349'), pale = hex('#f8ecd8');
  const paint = (p, n) => {
    let k = mix(coat, deep, 0.35 * noise(p, 26) + step(0.3, 0.95, n[1]) * 0.45), fur = 1, gloss = 0, way = [0, -0.4, -1], leg = 0, tint = 1; const head = p[1] > 0.3 && p[2] > 0.12;
    k = mix(k, pale, step(-0.05, -0.75, n[1]) * 0.95); k = mix(k, hex('#c98f5c'), step(0.03, 0.08, p[2]) * step(0.2, 0.26, p[1]) * step(0.36, 0.3, p[1]) * 0.35);
    if (p[2] > 0.08 && p[1] < 0.3) { way = [0, -1, 0.1]; k = mix(k, pale, step(0.3, 0.9, n[2]) * 0.5); }
    if (p[1] < 0.12 && p[2] > 0.06 && Math.abs(p[0]) > 0.02) { leg = 1; fur = 0.35; way = [0, -1, 0]; }
    if (p[1] < 0.05) { fur = p[1] < 0.02 ? 0 : 0.3; way = [0, 0, 1]; k = mix(k, pale, 0.35); }
    if (p[2] < -0.225 && p[1] > 0.15) { k = mix(k, n[1] > 0.55 ? deep : WHITE, step(-0.225, -0.24, p[2])); fur = 1.3; way = [0, 0.2, -1]; tint = 0.3; }
    if (head) {
      const s = Math.sign(p[0]); way = [0, 0.1, -1]; fur = lerp(0.6, 0.18, step(0.2, 0.27, p[2]));
      k = mix(k, pale, step(1.25, 0.85, near(p, [s * 0.043, 0.379, 0.219], 0.023)) * 0.75); k = mix(k, pale, step(0.345, 0.325, p[1]) * step(0.17, 0.205, p[2]) * 0.95); k = mix(k, pale, step(0.262, 0.28, p[2]) * 0.55);
      const nose = near(p, [0, 0.352, 0.293], 0.0105); if (nose < 1.2) { k = mix(k, hex('#d18f85'), step(1.2, 0.8, nose)); gloss = 0.35; fur = 0; tint = 0; }
      if (Math.abs(p[0]) < 0.0022 && p[2] > 0.275 && p[1] < 0.345) k = mix(k, deep, 0.7); if (near(p, [s * 0.043, 0.379, 0.219], 0.0135) < 1.05) { k = DARK; fur = 0; }
    }
    return { c: k, gloss, fur, way, leg, tint };
  };
  sides((k, s) => {
    c.ball('head', [k * 0.036, 0.379, 0.2185], 0.0132, { paint: eye('#5b3216', k), fine: 10, flat: [0.85, 1, 1.05] });
    const b = [k * 0.018, 0.402, 0.172];
    c.leaf('ear' + s, [b, add(b, [k * 0.012, 0.075, -0.008]), add(b, [k * 0.028, 0.155, -0.03]), add(b, [k * 0.04, 0.215, -0.062])], [0.013, 0.024, 0.0235, 0.003], [k * 0.75, 0.1, 0.65], { cup: 0.45, thick: 0.004, paint: ([t, u, side]) => ({ c: side > 0 ? mix(mix(hex('#f6d3bb'), hex('#eba88c'), step(0.6, 0, Math.abs(u)) * 0.7), coat, step(0.7, 1, Math.abs(u))) : mix(mix(coat, deep, 0.25), DARK, step(0.86, 1, t) * 0.7), tint: side > 0 ? 0 : 1, fur: 1 }), tag: { open: 0.9 } });
    for (let i = 0; i < 5; i++) c.tube('head', [[k * 0.022, 0.345 - i * 0.004, 0.272], [k * (0.052 + i * 0.002), 0.35 - i * 0.011, 0.272 - i * 0.002], [k * (0.082 - i * 0.003), 0.345 - i * 0.017, 0.252 - i * 0.004]], [0.0006, 0.0005, 0.0002], { sides: 3, paint: () => ({ c: WHITE, tint: 0 }) });
  });
  return finish(c, { soft: 0.014, paint, reach: 0.05, seed: 9, tufts: 2600, long: 0.026, broad: 0.0052, lift: 0.3, boxes: [[[[-0.13, -0.01, -0.33], [0.13, 0.36, 0.2]], 0.0088], [[[-0.07, 0.29, 0.12], [0.07, 0.44, 0.32]], 0.0052]] });
}

// ---- squirrel --------------------------------------------------------------------------------------------------------------------------
export function squirrel() {
  const c = new Clay(); c.floor = 0;
  c.bone('body', [0, 0.075, -0.06]); c.bone('chest', [0, 0.11, 0.0], 'body'); c.bone('neck', [0, 0.17, 0.045], 'chest'); c.bone('head', [0, 0.2, 0.068], 'neck');
  const T = [[0, 0.075, -0.105], [0, 0.125, -0.17], [0, 0.22, -0.195], [0, 0.315, -0.175], [0, 0.375, -0.2], [0, 0.375, -0.255]], R = [0.017, 0.036, 0.046, 0.046, 0.035, 0.01];
  T.slice(0, 4).forEach((p, i) => c.bone('tail' + i, p, i ? 'tail' + (i - 1) : 'body'));
  sides((k, s) => { c.bone('arm' + s, [k * 0.026, 0.125, 0.035], 'chest'); c.bone('fore' + s, [k * 0.032, 0.065, 0.052], 'arm' + s); c.bone('thigh' + s, [k * 0.032, 0.085, -0.05], 'body'); c.bone('foot' + s, [k * 0.044, 0.015, -0.07], 'thigh' + s); });
  c.egg('body', [0, 0.082, -0.055], [0.045, 0.062, 0.062], { k: 0.03, tip: -0.35 }).egg('body', [0, 0.108, -0.015], [0.038, 0.05, 0.058], { k: 0.03, tip: -0.4 }).egg('chest', [0, 0.13, 0.025], [0.032, 0.05, 0.036], { k: 0.03, tip: -0.3 });
  c.limb('neck', [0, 0.16, 0.035], [0, 0.198, 0.065], 0.028, 0.024, { k: 0.025 }).egg('head', [0, 0.216, 0.078], [0.0265, 0.027, 0.034], { k: 0.015, tip: 0.25 }).limb('head', [0, 0.21, 0.092], [0, 0.198, 0.122], 0.02, 0.0105, { k: 0.014 }).egg('head', [0, 0.192, 0.1], [0.012, 0.01, 0.016], { k: 0.01 });
  for (let i = 0; i < 5; i++) c.limb('tail' + Math.min(3, i), T[i], T[i + 1], R[i], R[i + 1], { k: 0.02, wide: 1.12 });
  sides((k, s) => {
    c.egg('head', [k * 0.013, 0.203, 0.1], [0.012, 0.011, 0.014], { k: 0.01 }).egg('head', [k * 0.0275, 0.222, 0.092], [0.007, 0.0075, 0.008], { cut: true, k: 0.006 });
    c.egg('arm' + s, [k * 0.026, 0.12, 0.034], [0.014, 0.03, 0.018], { k: 0.015 }).limb('arm' + s, [k * 0.028, 0.105, 0.036], [k * 0.032, 0.066, 0.052], 0.0125, 0.009, { k: 0.012 }).limb('fore' + s, [k * 0.032, 0.066, 0.052], [k * 0.031, 0.013, 0.066], 0.0085, 0.0065, { k: 0.008 }).egg('fore' + s, [k * 0.031, 0.007, 0.074], [0.0075, 0.006, 0.012], { k: 0.006 });
    c.egg('thigh' + s, [k * 0.036, 0.064, -0.04], [0.02, 0.044, 0.044], { k: 0.02, tip: -0.4 }).limb('foot' + s, [k * 0.043, 0.012, -0.075], [k * 0.047, 0.009, 0.004], 0.0105, 0.0085, { k: 0.012 }).egg('foot' + s, [k * 0.048, 0.007, 0.012], [0.0105, 0.0065, 0.013], { k: 0.007 });
  });
  const coat = hex('#c25d28'), deep = hex('#7c3514'), pale = hex('#fff2dc'), light = hex('#e8904a');
  const paint = (p, n) => {
    const tail = p[2] < -0.112 || (p[2] < -0.1 && p[1] > 0.2), s = Math.sign(p[0]);
    let k = mix(coat, deep, 0.3 * noise(p, 60) + step(0.3, 0.95, n[1]) * 0.3), fur = 1, gloss = 0, way = [0, -0.6, -1], leg = 0;
    if (tail) { const u = p[1]; way = u > 0.36 ? [0, -0.1, -1] : u > 0.12 ? [p[0] * 9, 1, (p[2] + 0.18) * 7] : [0, 0.6, -1]; k = mix(mix(coat, light, 0.4 * noise(p, 45) + 0.25), deep, step(0.022, 0, Math.abs(p[0])) * 0.55); return { c: k, fur: 2.6, way, leg: 1, gloss: 0 }; }
    k = mix(k, pale, step(0.35, 0.8, n[2] * 0.8 - n[1] * 0.55) * step(0.19, 0.17, p[1]) * step(0.034, 0.024, Math.abs(p[0])));
    if (p[1] < 0.09 && (p[2] > 0.03 || p[1] < 0.02)) { leg = 1; fur = 0.3; way = [0, -1, 0]; k = mix(k, deep, step(0.05, 0.01, p[1]) * 0.45); }
    if (p[1] > 0.175 && p[2] > 0.045) { way = [0, 0.1, -1]; fur = lerp(0.55, 0.15, step(0.08, 0.115, p[2])); k = mix(k, pale, step(1.35, 0.9, near(p, [s * 0.026, 0.222, 0.092], 0.013)) * 0.85); k = mix(k, pale, step(0.205, 0.197, p[1]) * step(0.065, 0.085, p[2]) * 0.95);
      const nose = near(p, [0, 0.204, 0.131], 0.0052); if (nose < 1.2) { k = hex('#4a2a22'); gloss = 0.5; fur = 0; } if (near(p, [s * 0.026, 0.222, 0.092], 0.008) < 1.02) { k = DARK; fur = 0; } }
    return { c: k, gloss, fur, way, leg };
  };
  sides((k, s) => {
    c.ball('head', [k * 0.0215, 0.222, 0.0915], 0.0078, { paint: eye('#3a1d0e', k), fine: 10 });
    const b = [k * 0.0155, 0.233, 0.068];
    c.leaf('head', [b, add(b, [k * 0.007, 0.017, -0.002]), add(b, [k * 0.011, 0.034, -0.006])], [0.008, 0.0105, 0.002], [k * 0.4, 0.05, 1], { cup: 0.4, thick: 0.002, across: 4, paint: ([t, u, side]) => ({ c: side > 0 ? mix(hex('#e9b394'), coat, step(0.5, 1, Math.abs(u))) : deep, fur: 1 }) });
    for (let i = 0; i < 6; i++) c.leaf('head', [add(b, [k * (0.008 + i * 0.0008), 0.022 + (i % 3) * 0.003, -0.004]), add(b, [k * (0.011 + i * 0.001), 0.043 + (i % 2) * 0.006, -0.008 - i * 0.001]), add(b, [k * (0.014 + i * 0.0015), 0.058 + (i % 3) * 0.006, -0.014 - i * 0.002])], [0.0022, 0.0018, 0.0003], [k * 0.3, 0, 1], { cup: 0, thick: 0.0005, across: 1, paint: () => ({ c: mix(deep, DARK, 0.3), fur: 1 }) });
  });
  return finish(c, { soft: 0.008, paint, reach: 0.03, seed: 13, tufts: 3600, long: 0.0155, broad: 0.0033, lift: 0.42, boxes: [[[[-0.075, -0.006, -0.32], [0.075, 0.43, 0.1]], 0.0062], [[[-0.04, 0.17, 0.035], [0.04, 0.255, 0.145]], 0.0032]] });
}

// ---- mouse ------------------------------------------------------------------------------------------------------------------------------
export function mouse() {
  const c = new Clay(); c.floor = 0;
  c.bone('body', [0, 0.035, -0.03]); c.bone('head', [0, 0.05, 0.045], 'body'); c.bone('tail0', [0, 0.03, -0.08], 'body'); c.bone('tail1', [0, 0.018, -0.15], 'tail0');
  c.egg('body', [0, 0.044, -0.035], [0.034, 0.038, 0.05], { k: 0.02, tip: -0.15 }).egg('body', [0, 0.044, 0.01], [0.027, 0.03, 0.045], { k: 0.02 }).egg('head', [0, 0.053, 0.06], [0.02, 0.021, 0.032], { k: 0.018, tip: 0.25 }).limb('head', [0, 0.05, 0.075], [0, 0.043, 0.108], 0.014, 0.005, { k: 0.01 });
  sides((k) => { c.limb('body', [k * 0.018, 0.028, 0.028], [k * 0.02, 0.006, 0.04], 0.007, 0.005, { k: 0.008 }).limb('body', [k * 0.028, 0.01, -0.055], [k * 0.031, 0.005, -0.018], 0.0075, 0.005, { k: 0.01 }); });
  const coat = hex('#a48c74'), deep = hex('#6b5644'), pale = hex('#f7ead6'), pink = hex('#dca79a');
  const paint = (p, n) => { let k = mix(coat, deep, 0.3 * noise(p, 80) + step(0.4, 1, n[1]) * 0.35), fur = 1, gloss = 0; k = mix(k, pale, step(-0.1, -0.7, n[1])); if (p[1] < 0.011) { k = pink; fur = 0; } if (p[2] > 0.105) { k = pink; gloss = 0.4; fur = 0; } return { c: k, gloss, fur: p[2] > 0.06 ? fur * 0.4 : fur, way: [0, -0.3, -1] }; };
  sides((k) => {
    c.ball('head', [k * 0.0148, 0.0585, 0.076], 0.0052, { paint: () => ({ c: DARK, gloss: 1, tint: 0 }), fine: 6 });
    c.leaf('head', [[k * 0.011, 0.064, 0.05], [k * 0.021, 0.082, 0.045], [k * 0.028, 0.096, 0.04]], [0.009, 0.0165, 0.005], [k * 0.35, 0.1, 1], { cup: 0.35, thick: 0.0012, across: 5, paint: ([, u, side]) => ({ c: side > 0 ? mix(pink, coat, step(0.7, 1, Math.abs(u)) * 0.6) : coat, fur: 1 }) });
  });
  c.tube('tail0', [[0, 0.036, -0.078], [0.006, 0.026, -0.115], [0, 0.018, -0.152]], [0.0055, 0.0042, 0.0034], { sides: 6, paint: () => ({ c: pink, tint: 0 }) }).tube('tail1', [[0, 0.018, -0.152], [-0.014, 0.011, -0.19], [-0.006, 0.008, -0.235]], [0.0034, 0.0026, 0.0006], { sides: 6, paint: () => ({ c: pink, tint: 0 }) });
  return finish(c, { soft: 0.008, paint, reach: 0.02, seed: 21, tufts: 900, long: 0.009, broad: 0.0022, lift: 0.3, boxes: [[[[-0.05, -0.004, -0.095], [0.05, 0.1, 0.125]], 0.0036]] });
}

// ---- owl --------------------------------------------------------------------------------------------------------------------------------
export function owl() {
  const c = new Clay(); c.floor = 0;
  c.bone('body', [0, 0.2, 0]); c.bone('head', [0, 0.46, 0.0], 'body'); sides((k, s) => { c.bone('wing' + s, [k * 0.115, 0.4, 0], 'body'); c.bone('lid' + s, [k * 0.052, 0.548, 0.07], 'head'); });
  c.egg('body', [0, 0.25, 0.0], [0.122, 0.205, 0.108], { k: 0.06, tip: -0.12 }).egg('body', [0, 0.36, 0.015], [0.115, 0.125, 0.1], { k: 0.06 }).limb('body', [0, 0.4, 0.0], [0, 0.5, 0.0], 0.1, 0.09, { k: 0.05, wide: 1.12 }).limb('body', [0, 0.14, -0.05], [0, 0.045, -0.12], 0.075, 0.035, { k: 0.06, wide: 1.2 });
  c.egg('head', [0, 0.548, 0.0], [0.122, 0.104, 0.098], { k: 0.05 }).egg('head', [0, 0.6, 0.0], [0.09, 0.055, 0.075], { k: 0.04 });
  sides((k, s) => { c.egg('head', [k * 0.052, 0.545, 0.122], [0.05, 0.052, 0.05], { cut: true, k: 0.03 }).limb('head', [k * 0.008, 0.575, 0.094], [k * 0.09, 0.622, 0.062], 0.011, 0.012, { k: 0.02 }).limb('body', [k * 0.05, 0.1, 0.03], [k * 0.052, 0.035, 0.04], 0.04, 0.024, { k: 0.03 }); });
  const coat = hex('#94785a'), deep = hex('#4e3828'), pale = hex('#f4e6ca'), gold = hex('#c99a5c');
  const paint = (p, n) => {
    const s = Math.sign(p[0]), head = p[1] > 0.455; let k = mix(coat, deep, 0.5 * noise(p, 34)), fur = 1.1, way = [0, -1, 0];
    if (!head) { const front = step(0.1, 0.7, n[2]); k = mix(k, pale, front * 0.85); const row = Math.sin(p[1] * 175 + Math.sin(p[0] * 60) * 1.1); k = mix(k, deep, front * step(0.45, 0.95, row) * 0.6); if (p[1] < 0.1) k = mix(k, pale, 0.4); }
    else { const f = near([p[0], p[1], 0], [s * 0.052, 0.545, 0], 0.056), face = step(0.3, 0.6, n[2]) * step(0.0, 0.05, p[2]); if (face > 0.3) { way = [(p[0] - s * 0.052) * 10, (p[1] - 0.545) * 10, -0.2]; fur = 0.55; k = mix(k, mix(pale, gold, step(0.9, 0.35, f) * 0.45), step(1.12, 0.98, f) * face); k = mix(k, deep, step(0.12, 0, Math.abs(f - 1.08)) * face * 0.85); } else { way = [0, -0.6, -1]; k = mix(k, deep, step(0.5, 0.9, noise(p, 48)) * 0.4); } if (p[1] > 0.585 && Math.abs(p[0]) < 0.1 && n[2] > 0.2) k = mix(k, deep, step(0.012, 0, Math.abs(p[1] - 0.575 - Math.abs(p[0]) * 0.56)) * 0.6); }
    return { c: k, fur, way, leg: 1 };
  };
  const vane = (a, b) => ([t, u, side], p) => { const bar = step(0.2, 0.8, Math.sin(t * 17 + Math.abs(u) * 1.5)); return { c: side < 0 && false ? deep : mix(mix(mix(a, b, bar * 0.6), pale, step(0.86, 1, t) * 0.75), deep, step(0.16, 0, Math.abs(u)) * 0.6 + step(0.88, 1, Math.abs(u)) * 0.35), leg: 1, fur: 1 }; };
  sides((k, s) => {
    // a folded wing: three rows of feathers, laid from the shoulder back
    const W = 'wing' + s, feather = (x, y, z, l, w, out, back, a, b) => c.leaf(W, [[k * x, y, z], [k * (x + out), y - l * 0.5, z - back * 0.5], [k * (x + out * 0.4), y - l, z - back]], [w * 0.6, w, w * 0.25], [k, 0.15, -0.12], { cup: 0.22, thick: 0.002, across: 4, paint: vane(a, b) });
    for (let i = 0; i < 6; i++) feather(0.108 - i * 0.004, 0.3 - i * 0.012, 0.03 - i * 0.022, 0.235, 0.024, 0.02 - i * 0.002, 0.075 + i * 0.003, deep, coat);
    for (let i = 0; i < 6; i++) feather(0.12 - i * 0.003, 0.355 - i * 0.008, 0.052 - i * 0.024, 0.15, 0.026, 0.018, 0.045, coat, deep);
    for (let i = 0; i < 6; i++) feather(0.116 - i * 0.002, 0.412 - i * 0.006, 0.055 - i * 0.022, 0.1, 0.026, 0.026, 0.02, mix(coat, gold, 0.5), deep);
    // the eye, gold with a wide dark middle, and the lid that closes over it
    c.ball('head', [k * 0.05, 0.548, 0.064], 0.0245, { fine: 16, paint: (n) => { const e = Math.acos(clamp(dot(n, unit([k * 0.18, 0, 1])))), q = e / 1.0; return { c: q < 0.5 ? DARK : mix(hex('#ffc34a'), hex('#a35a14'), step(0.6, 1, q)), gloss: 1, tint: 0 }; } });
    c.leaf('lid' + s, [[k * 0.05, 0.581, 0.068], [k * 0.052, 0.575, 0.088], [k * 0.053, 0.562, 0.0965]], [0.02, 0.027, 0.024], [0, 0.6, 1], { cup: -0.4, thick: 0.001, across: 6, paint: () => ({ c: mix(pale, coat, 0.5), fur: 1 }) });
    for (let i = 0; i < 3; i++) c.leaf('head', [[k * (0.068 + i * 0.007), 0.612 - i * 0.003, 0.045 - i * 0.01], [k * (0.085 + i * 0.007), 0.65 - i * 0.004, 0.036 - i * 0.01], [k * (0.1 + i * 0.005), 0.7 - i * 0.013, 0.016 - i * 0.01]], [0.011, 0.0135, 0.002], [k * 0.3, 0.1, 1], { cup: 0.2, thick: 0.0015, across: 4, paint: vane(coat, deep) });
    for (let i = -1; i <= 1; i++) c.tube('body', [[k * 0.052 + i * 0.012, 0.03, 0.045], [k * 0.052 + i * 0.02, 0.025, 0.075], [k * 0.052 + i * 0.024, 0.006, 0.097]], [0.011, 0.009, 0.0015], { sides: 6, paint: ([t]) => ({ c: t > 0.7 ? DARK : hex('#d6b070'), gloss: 0.3, tint: 0 }) });
  });
  for (let i = -2; i <= 2; i++) c.leaf('body', [[i * 0.018, 0.13, -0.095], [i * 0.024, 0.04, -0.14], [i * 0.028, -0.05, -0.168]], [0.018, 0.022, 0.008], [0, 0.3, -1], { cup: 0.12, thick: 0.002, across: 4, paint: vane(deep, coat) });
  c.tube('head', [[0, 0.553, 0.082], [0, 0.543, 0.108], [0, 0.515, 0.112]], [0.013, 0.0115, 0.001], { sides: 8, paint: ([t]) => ({ c: mix(hex('#e8b14c'), hex('#6a4520'), step(0.6, 1, t)), gloss: 0.5, tint: 0 }) });
  return finish(c, { soft: 0.03, paint, reach: 0.06, seed: 31, tufts: 3000, long: 0.028, broad: 0.0125, lift: 0.1, boxes: [[[[-0.17, -0.005, -0.18], [0.17, 0.48, 0.14]], 0.0125], [[[-0.15, 0.455, -0.12], [0.15, 0.68, 0.13]], 0.0085]] });
}

// ---- a fairy, one hand high: leaf skirt, a crown of buds, four wings. She leans into her flight ------------------------------------------
export function fairy() {
  const c = new Clay();
  c.bone('body', [0, 0, 0]);
  const S = 1; // (about 0.3 m from crown to toe)
  const skin = hex('#f2c7a2'), hair = hex('#8a4a2a'), petal = hex('#ffffff');
  c.egg('body', [0, 0.0, 0], [0.0155, 0.013, 0.012], { k: 0.012 }).limb('body', [0, 0.005, 0], [0, 0.036, 0.006], 0.0098, 0.0125, { k: 0.012, wide: 1.15 }).egg('body', [0, 0.041, 0.007], [0.0165, 0.012, 0.0115], { k: 0.01 });   // hips, waist, breast
  c.limb('body', [0, 0.05, 0.007], [0, 0.066, 0.01], 0.0055, 0.0048, { k: 0.006 }).egg('body', [0, 0.086, 0.0135], [0.0185, 0.0215, 0.019], { k: 0.008 }).egg('body', [0, 0.0765, 0.02], [0.0115, 0.0105, 0.0105], { k: 0.009 });   // neck and head
  sides((k) => {
    c.limb('body', [k * 0.0165, 0.046, 0.005], [k * 0.034, 0.028, -0.008], 0.0052, 0.0038, { k: 0.007 }).limb('body', [k * 0.034, 0.028, -0.008], [k * 0.049, 0.021, 0.013], 0.0038, 0.0028, { k: 0.003 }).egg('body', [k * 0.053, 0.02, 0.0185], [0.0032, 0.0026, 0.0055], { k: 0.003 });
    const b = k > 0 ? [[0.0085, -0.006, 0.002], [0.0105, -0.045, 0.012], [0.0095, -0.082, -0.012], [0.0095, -0.099, -0.012]] : [[-0.0085, -0.006, 0], [-0.01, -0.05, -0.008], [-0.0085, -0.098, -0.022], [-0.008, -0.118, -0.024]];
    c.limb('body', b[0], b[1], 0.0098, 0.0064, { k: 0.007 }).limb('body', b[1], b[2], 0.0064, 0.0036, { k: 0.004 }).limb('body', b[2], b[3], 0.0038, 0.0022, { k: 0.004 });
    c.egg('body', [k * 0.0195, 0.084, 0.012], [0.003, 0.008, 0.004], { k: 0.003, tip: -0.3 });
  });
  c.egg('body', [0, 0.0825, 0.0335], [0.002, 0.0026, 0.0026], { k: 0.003 });
  const paint = (p, n) => { let k = skin, tint = 0; const y = p[1], face = p[2] > 0.02 && y > 0.066;
    if (y > -0.012 && y < 0.047 && Math.abs(p[0]) < 0.0165 + (0.047 - y) * 0.05) { k = petal; tint = 1; }
    if (face) { const x = Math.abs(p[0]); k = mix(k, hex('#ee8f86'), step(1.2, 0.3, Math.hypot((x - 0.0105) / 0.005, (y - 0.0775) / 0.004)) * 0.6); k = mix(k, hex('#c9525a'), step(1.1, 0.8, Math.hypot(p[0] / 0.0036, (y - 0.0732) / 0.0013))); }
    return { c: k, tint, fur: 0, way: [0, -1, 0], gloss: 0 }; };
  sides((k) => c.ball('body', [k * 0.0078, 0.0855, 0.0302], 0.0033, { fine: 9, flat: [0.85, 1.25, 0.6], paint: (n) => ({ c: n[1] > 0.35 && n[0] * k < 0.3 ? WHITE : hex('#2b1c30'), tint: 0, gloss: 1 }) }));
  // hair: locks swept back by the flight
  const r = rng(77); for (let i = 0; i < 34; i++) { const a = lerp(-1.75, 1.75, (i % 17) / 16), up = i < 17 ? 1 : 0.55, root = [Math.sin(a) * 0.0188, 0.088 + Math.cos(a) * 0.02 * up + (i < 17 ? 0.001 : 0.004), i < 17 ? 0.018 - Math.abs(a) * 0.004 : 0.002], l = 0.045 + r() * 0.035; c.leaf('body', [root, [root[0] * 1.18, root[1] + 0.003 * up - 0.004, -0.008], [root[0] * 1.1 + (r() - 0.5) * 0.012, 0.075 - Math.abs(a) * 0.01, -0.02 - l * 0.35], [root[0] * 0.9 + (r() - 0.5) * 0.03, 0.055 - r() * 0.02, -0.022 - l]], [0.006, 0.0078, 0.0055, 0.0008], [root[0] * 30, 1, 0.1], { cup: 0.25, thick: 0.0008, across: 3, paint: ([t, u]) => ({ c: mix(mix(hair, hex('#5c2c18'), step(0.4, 1, Math.abs(u)) * 0.5), hex('#e3a062'), t * 0.55), tint: 0.0, leg: 1 }) }); }
  for (let i = 0; i < 9; i++) { const a = lerp(-1.3, 1.3, i / 8); c.ball('body', [Math.sin(a) * 0.0195, 0.0895 + Math.cos(a) * 0.0195, 0.0165 - Math.abs(a) * 0.003], 0.0031, { fine: 6, paint: () => ({ c: i % 2 ? petal : hex('#ffe08a'), tint: i % 2 ? 1 : 0, gloss: 0 }) }); }
  // the skirt: two rows of petals
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const a = ((i + row * 0.5) / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), l = row ? 0.04 : 0.03, y = row ? 0.004 : 0.009; c.leaf('body', [[x * 0.0115, y, z * 0.0095], [x * 0.0225, y - l * 0.42, z * 0.02 - 0.003], [x * 0.029, y - l, z * 0.025 - 0.011]], [0.0045, 0.0105, 0.0012], [x, 0.35, z], { cup: 0.35, thick: 0.0006, across: 4, paint: ([t, u]) => ({ c: mix(mix(petal, hex('#b8c878'), step(0.35, 0, t) * 0.7), hex('#ffffff'), 0.2 * (1 - Math.abs(u))), tint: 1 - step(0.35, 0, t) * 0.6 }) }); }
  const f = finish(c, { soft: 0.01, paint, reach: 0.02, boxes: [[[[-0.062, -0.125, -0.034], [0.062, 0.062, 0.028]], 0.0036], [[[-0.026, 0.058, -0.01], [0.026, 0.112, 0.04]], 0.0027]] });
  // the wings, apart: u, v across each, and which wing it is
  const w = { p: [], uv: [], i: [] };
  sides((k) => [[0.115, 0.046, 0.55, 0.043], [0.078, 0.034, -0.5, 0.036]].forEach(([l, wide, rise, y], pair) => { const base = w.p.length, N = 8, M = 4; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, u = (j / M) * 2 - 1, e = Math.pow(Math.sin(Math.PI * Math.pow(t * 0.97 + 0.01, 0.72)), 0.75) * wide * 0.5, d = [Math.cos(rise), Math.sin(rise)]; w.p.push([k * (0.004 + d[0] * l * t - d[1] * u * e), y + d[1] * l * t + d[0] * u * e, -0.009 - 0.012 * t * t - pair * 0.002]); w.uv.push([t, u, pair, k]); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = base + i * (M + 1) + j, b = a + M + 1; w.i.push(a, a + 1, b, a + 1, b + 1, b); } }));
  f.wings = w;
  return f;
}
export const FIGURES = { stag: () => deer('stag'), doe: () => deer('doe'), fawn: () => deer('fawn'), rabbit, squirrel, mouse, owl, fairy };
