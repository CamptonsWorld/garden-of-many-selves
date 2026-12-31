// The head of a person's own figure (avatar.js): one sculpted sheet for the face and skull, ears, painted eyes that
// blink, and hair laid in locks. Heights are metres above the head's own joint; the face looks along +z, and an angle
// round the head is 0 in front and grows towards the figure's left.
import * as THREE from '../../vendor/three/three.module.js';
import { Form, TAU, clamp01, lerp, smooth, bump, shade, blendHex, curve, tubeGrid, ballGrid, through, canvasOf, textureOf, paintOf } from './avatar-form.js';

const SHAPE = { // how wide the chin, the jaw and the cheeks are, how far down the chin comes, how full the cheeks
  oval: { chin: 1, jaw: 1, cheek: 1, drop: 0, full: 0.5 }, round: { chin: 1.2, jaw: 1.09, cheek: 1.05, drop: 0.005, full: 1.2 },
  heart: { chin: 0.82, jaw: 0.955, cheek: 1.005, drop: -0.001, full: 0.8 }, square: { chin: 1.4, jaw: 1.095, cheek: 1, drop: -0.001, full: 0.15 },
};
const NOSE = { // where the tip is, how far it stands out, how wide it is there, how high the bridge
  button: [0.037, 0.0112, 0.0088, 0.0016], straight: [0.0345, 0.0142, 0.008, 0.005], broad: [0.035, 0.0122, 0.0116, 0.0024],
  long: [0.0305, 0.0162, 0.0082, 0.0064], upturned: [0.0405, 0.0132, 0.0082, 0.001],
};
const LIPS = { soft: 1, full: 1.7, thin: 0.5 };
export const EYE = { x: 0.0362, y: 0.069 };

/** The shape of someone's head. HY: the height of the head's joint. */
export function headShape(a, HY) {
  const S = SHAPE[a.face] ?? SHAPE.oval, N = NOSE[a.nose] ?? NOSE.button, lip = LIPS[a.lips] ?? 1, G = 1.09, mouthY = 0.0052, smile = { smile: 0.6, grin: 1, smirk: 0.3 }[a.mouth] ?? 0;
  const side = curve([
    [-0.047 + S.drop, 0.019 * S.chin, 0.066, -0.02], [-0.0405 + S.drop * 0.8, 0.0325 * S.chin, 0.0765, -0.035], [-0.028 + S.drop * 0.4, 0.0455 * (S.chin + S.jaw) / 2, 0.082, -0.05], [-0.01, 0.0588 * S.jaw, 0.0842, -0.068],
    [0.012, 0.0695 * (S.jaw * 2 + 1) / 3, 0.0862, -0.086], [0.035, 0.0785 * S.cheek, 0.088, -0.1], [0.06, 0.0855 * (S.cheek + 1) / 2, 0.0893, -0.111], [0.09, 0.0908, 0.092, -0.119], [0.12, 0.0925, 0.0945, -0.119], [0.145, 0.0885, 0.0885, -0.111],
    [0.166, 0.079, 0.0765, -0.098], [0.186, 0.0615, 0.0545, -0.078], [0.2, 0.042, 0.03, -0.056], [0.2085, 0.022, 0.006, -0.036], [0.212, 0.001, -0.0155, -0.0175],
  ]);
  const top = 0.212, foot = -0.047 + S.drop;
  const at = (y) => { const [w, f, b] = side(y); return { w, f, b, zc: (f + b) / 2 }; };
  /** The bare skull round at angle an and height y (no features), `off` out from it. */
  const round = (an, y, off = 0) => {
    const { w, f, b } = at(y), s = Math.sin(an), c = Math.cos(an), mid = lerp(0.004, (f + b) / 2, smooth(0.12, 0.2, y)), d = (c > 0 ? f - mid : mid - b) + off, power = c > 0 ? 2.08 : 2.2, r = Math.pow(Math.pow(Math.abs(s) / (w + off), power) + Math.pow(Math.abs(c) / Math.max(0.001, d), power), -1 / power);
    return [s * r * G, HY + y * G, (mid + c * r) * G];
  };
  /** How far the face stands out (forward) at x across and y up. */
  const feature = (x, y) => {
    const ax = Math.abs(x); let z = 0;
    z -= 0.004 * bump((ax - 0.029) / 0.0185) * bump((y - 0.073) / 0.0155);                          // the eyes lie in a little
    z += 0.0012 * bump((ax - 0.032) / 0.022) * bump((y - 0.0985) / 0.0095);                         // the brow
    z += (0.0018 + 0.0032 * S.full + smile * 0.0024) * bump((ax - 0.042) / 0.0205) * bump((y - 0.035 - smile * 0.003) / 0.019);   // the cheeks
    // the nose: a low bridge that swells to a round tip, and turns in under it
    const [ty0, out, wide, bridge] = N, ty = ty0 + 0.0034 * Math.min(1.4, (ax / wide) ** 2), k = clamp01((0.09 - y) / (0.09 - ty0)), t = (ty - y) / 0.0142, under = t <= 0 ? 1 : t >= 1 ? 0 : Math.pow(1 - t * t, 1.7);
    z += (bridge * smooth(0, 0.3, k) * (1 - k * 0.6) + (out - bridge * 0.4) * Math.pow(k, 2.3)) * under * Math.exp(-Math.pow(ax / lerp(0.0078, wide, k * k), lerp(2, 2.3, k)));
    z += (0.0012 + wide * 0.17) * bump((ax - wide * 0.96) / 0.0044) * bump((y - ty0 + 0.0006) / 0.0056);   // the wings of it
    z += 0.0026 * bump(x / 0.024) * bump((y - mouthY - 0.001) / 0.0145);                             // the mouth's own mound
    const w = 0.0175 + (a.mouth === 'grin' ? 0.004 : 0), my = mouthY + smile * 0.0055 * (ax / w) ** 2;
    if (a.mouth !== 'grin' && a.mouth !== 'wonder') z -= 0.0013 * bump(x / (w * 0.95)) * bump((y - my) / 0.002);
    z += lip * 0.0013 * bump(x / (w * 0.72)) * bump((y - my - 0.0042) / 0.0032) + lip * 0.0022 * bump(x / (w * 0.6)) * bump((y - my + 0.0052) / 0.0038);
    z -= 0.0016 * bump(x / 0.018) * bump((y + 0.0125) / 0.006);                                      // under the lip
    z += 0.004 * bump(x / (0.0175 * S.chin)) * bump((y + 0.03 - S.drop * 0.6) / 0.0115);             // the chin
    return z;
  };
  /** The face's own skin at angle an and height y. */
  const skin = (an, y, off = 0) => { const p = round(an, y, off), c = Math.cos(an); if (c > 0.2) p[2] += feature(p[0] / G, y) * G * smooth(0.2, 0.55, c); return p; };
  return {
    HY, G, S, topY: top, foot, at, round, skin, mouthY, smile, lip, nose: N, top: HY + top * G,
    /** The round the head fills at a (world) height, for what sits on it. */
    ring(y) { const { w, f, b } = at((y - HY) / G); return { rx: w * G, rz: ((f - b) / 2) * G, zc: ((f + b) / 2) * G }; },
    angleOf(x, y) { const to = Math.abs(x) * G; let lo = 0, hi = 1.5; for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; if (round(m, y)[0] < to) lo = m; else hi = m; } return Math.sign(x) * (lo + hi) / 2; },
  };
}

const HEADW = [['Head', 1]], AR = 1.02, FACE_WIDE = 0.72; // (the front of the face, out to AR radians, has most of the paint)
const acrossFace = (an) => { const s = Math.abs(an); return 0.5 + Math.sign(an) * (s < AR ? (s / AR) * FACE_WIDE * 0.5 : FACE_WIDE * 0.5 + ((s - AR) / (Math.PI - AR)) * (1 - FACE_WIDE) * 0.5); };

/** The face, skull and ears, and the eyes. Returns { parts, blink(k) }. fine: how closely it is modelled (1, or 0.5 for someone further off). */
export function buildHead(a, H, brushOf, fine = 1) {
  const { HY, G } = H, skinC = a.skin, parts = [], warm = blendHex(skinC, '#c4513a', 0.3), deep = blendHex(shade(skinC, -0.26), '#8a3020', 0.18), pale = shade(skinC, 0.2), hairD = shade(a.hairColor, -0.25);
  const Y0 = -0.075, Y1 = 0.215;
  // ---- its paint
  const size = fine < 1 ? [512, 512] : [1024, 1024], c = canvasOf(...size), g = c.getContext('2d'), R0 = AR / (FACE_WIDE * 0.5); // radians across half the picture, at the face's scale
  const b = brushOf(g, 0, c.width, c.height, -R0 * 0.5, R0 * 0.5, Y0, Y1), A = (x, y) => H.angleOf(x, y);
  const P = (x, y) => [A(x, y), y], K = 10.4; // (a width in metres is about K times as many radians there)
  {
    b.fill(skinC);
    g.globalAlpha = 0.22; b.strokes(9, 90, pale, warm, 0.05, 0.09, 0.4); g.globalAlpha = 1;
    b.fade(-0.034, -0.066, deep + '55');
    for (const s of [-1, 1]) {
      const cheek = a.marks === 'blush' ? 0.72 : a.marks === 'freckles' ? 0.4 : a.mouth === 'grin' ? 0.36 : 0.25;
      b.blob(A(s * 0.0465, 0.031), 0.031, 0.023 * K, 0.018, blendHex(skinC, '#e0555a', 0.55) + Math.round(cheek * 200).toString(16).padStart(2, '0'), 1);
      b.blob(A(s * 0.035, 0.084), 0.0845, 0.022 * K, 0.0085, deep + '26', 1);                      // the shade of the lids
      b.blob(s * 1.12, 0.05, 0.1, 0.035, warm + '40', 1);                                              // warmth by the ears
      b.blob(A(s * H.nose[2] * 0.52, 0.03), H.nose[0] - 0.0052, 0.0024 * K, 0.0013, deep + '90', 0.8); // the nostrils
    }
    b.blob(0, H.nose[0] - 0.009, 0.012 * K, 0.0055, pale + '80', 1);                                // (light comes back up under it)
    b.blob(0, H.nose[0] + 0.001, 0.0105 * K, 0.0075, warm + '55', 1); b.blob(-0.018, H.nose[0] + 0.0045, 0.0032 * K, 0.0042, pale + '66', 1);
    b.blob(0, 0.12, 0.05 * K, 0.026, pale + '40', 1); b.blob(0, -0.03, 0.015 * K, 0.009, pale + '33', 1); b.blob(0, -0.0085, 0.012 * K, 0.0035, deep + '30', 1);
    if (a.marks === 'freckles') { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 0.108, y = 0.044 + (r() - 0.5) * 0.024 - Math.abs(x) * 0.09; b.oval(A(x, y), y, (0.0008 + r() * 0.0009) * K, 0.0008 + r() * 0.0007, shade(blendHex(skinC, '#a0502a', 0.5), -0.12) + 'b0'); } }
    // where the hair grows from: a soft shade of it on the skin along its line
    if (!['shaved', 'undercut', 'none'].includes(a.hair)) for (let i = 0; i <= 120; i++) { const an = (i / 120 - 0.5) * 3.7, u = (acrossFace(an) - 0.5) * R0; const d = Math.abs(an), side = smooth(0.8, 1.05, d); b.blob(u, openLine(an, 0.138) + lerp(0.001, 0.006, side), lerp(0.075, 0.035, side), lerp(0.0095, 0.008, side), shade(a.hairColor, -0.3) + (side > 0.5 ? '2c' : '1e'), 1); }
    // the brows, hair by hair
    const bw = { soft: 1, straight: 1, arched: 0.8, bold: 1.8, none: 0 }[a.brows] ?? 1;
    if (bw) for (const s of [-1, 1]) for (let i = 0; i < 46; i++) {
      const t = i / 45, x = lerp(0.0172, 0.0545, t), up = a.brows === 'arched' ? 0.001 + 0.0088 * Math.sin(Math.min(1, t * 1.22) * Math.PI * 0.66) - t * 0.004 : a.brows === 'straight' ? 0.0018 + 0.0016 * Math.sin(t * Math.PI) : 0.0024 * (1 - t) + 0.0048 * Math.sin(t * Math.PI * 0.88), y = 0.098 + up, w = 0.0034 * bw * Math.pow(Math.sin(lerp(0.13, 1, t) * Math.PI), 0.7) * lerp(1.1, 0.8, t);
      for (const k of [-0.8, 0, 0.8]) { const p = P(s * x, y + k * w * 0.62 - 0.001), q = P(s * (x + 0.006), y + k * w * 0.42 + 0.0016 * (1 - t * 1.4)); b.line(...p, ...q, (k ? hairD : shade(a.hairColor, -0.05)) + 'b8', 0.0017 * K); }
    }
    // the mouth
    const my = H.mouthY, w = 0.0182, lipC = a.lipColor || blendHex(blendHex(skinC, '#b8404a', 0.46), shade(skinC, -0.25), 0.2), line = shade(blendHex(lipC, '#5a1c1c', 0.55), -0.18), bend = H.smile * 0.0074, paints = a.lipColor ? 1 : 0.72, fat = lerp(0.7, 1.25, clamp01((H.lip - 0.5) / 1.3));
    const L = (n, f) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return P(t * w * (a.mouth === 'grin' ? 1.15 : 1), f(t)); });
    const mid = (t) => my + bend * t * t + (a.mouth === 'smirk' ? 0.0028 * t * (t > 0 ? 1.6 : 0.3) : 0);
    const upper = (t) => mid(t) + 0.0052 * fat * Math.pow(Math.max(0, 1 - Math.abs(t) ** 1.6), 0.8) * (1 - 0.26 * bump(t / 0.16)), lower = (t) => mid(t) - 0.0066 * fat * Math.pow(Math.max(0, 1 - t * t), 0.75);
    g.globalAlpha = paints;
    if (a.mouth === 'wonder') { b.oval(0, my, 0.0125 * K, 0.0115 * lerp(0.9, 1.1, fat), lipC); g.globalAlpha = 1; b.oval(0, my, 0.0082 * K, 0.0075, '#4a1a1e'); b.oval(0, my - 0.0042, 0.006 * K, 0.003, '#b8545a'); }
    else {
      b.poly([...L(20, upper), ...L(20, mid).reverse()], blendHex(lipC, line, 0.14)); b.poly([...L(20, lower), ...L(20, mid).reverse()], blendHex(lipC, '#ffffff', 0.08));
      g.globalAlpha = 1; b.blob(-0.02, my - 0.0042, 0.006 * K, 0.0014, blendHex(lipC, '#ffffff', 0.5) + '70', 1);
      if (a.mouth === 'grin') { const D = (d, n) => (t) => mid(t) - d * Math.pow(Math.max(0, 1 - t * t), n), M = (q) => L(20, q).map(([x, y]) => [x * 0.93, y]); b.poly([...L(20, upper), ...L(20, D(0.0122, 0.75)).reverse()], blendHex(lipC, line, 0.08)); b.poly([...M(mid), ...M(D(0.0086, 0.7)).reverse()], '#54202a'); b.poly([...M(D(0.0052, 0.9)), ...M(D(0.0086, 0.7)).reverse()], '#b85a62'); b.poly([...M(mid), ...M(D(0.0038, 0.62)).reverse()], '#fbf4ea'); b.curve(L(20, mid), line, 0.001 * K); }
      else b.curve(L(20, mid), line + 'e0', 0.0012 * K);
      for (const s of [-1, 1]) b.blob(...P(s * w * 1.04, mid(s)), 0.0028 * K, 0.0024, deep + (H.smile ? '80' : '48'), 1);
    }
    if (a.lipColor === '') b.blob(0, my, 0.03 * K, 0.016, warm + '22', 1);
    // what is painted on it
    const glyph = (kind, x, y, r, col) => { const [u, v] = P(x, y); g.save(); const cx = b.X(u), cy = b.Y(v); g.translate(cx, cy); g.scale(b.sx * K, b.sy); marks[kind](g, r, col); g.restore(); };
    if (a.marks === 'star') glyph('star', 0.05, 0.036, 0.0105, '#f6d06a');
    if (a.marks === 'moon') glyph('moon', 0, 0.134, 0.012, '#f6f2ff');
    if (a.marks === 'leaves') for (const s of [-1, 1]) { glyph('leaf', s * 0.048, 0.034, 0.009, '#4f9040'); glyph('leaf', s * 0.06, 0.046, 0.0075, '#7fb85a'); glyph('leaf', s * 0.058, 0.024, 0.006, '#9ac86a'); }
    if (a.marks === 'dots') for (const [x, y, r] of [[-0.013, 0.129, 0.0026], [0, 0.1335, 0.0034], [0.013, 0.129, 0.0026]]) b.oval(A(x, y), y, r * K, r, '#f8ecc0');
    if (a.marks === 'lines') for (const s of [-1, 1]) { b.curve([P(s * 0.0235, 0.034), P(s * 0.0315, 0.022), P(s * 0.032, 0.008)], deep + '80', 0.0013 * K); for (const k of [-1, 0, 1]) b.line(...P(s * 0.061, 0.0705 + k * 0.003), ...P(s * 0.0705, 0.071 + k * 0.0065), deep + '80', 0.0011 * K); b.line(...P(s * 0.028, 0.121), ...P(0, 0.1235), deep + '38', 0.0011 * K); }
    // a beard close to the skin, and hair cut close to the head
    const stubble = (seed, n, f, col, alpha) => { let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.fillStyle = col; for (let i = 0; i < n; i++) { const an = (r() - 0.5) * R0 * 0.98, y = lerp(Y0, Y1, r()), k = f(an, y); if (r() > k) continue; g.globalAlpha = alpha * (0.4 + r() * 0.6); g.fillRect(b.X(an), b.Y(y), c.width / 900, c.width / 620); } g.globalAlpha = 1; };
    const beardAt = (an, y) => { an = unwarp(an); const x = Math.abs(an), up = lerp(0.028, 0.046, smooth(0.25, 1.1, x)), tache = bump((y - 0.0225) / 0.005) * bump(an / 0.24), lips = bump(an / 0.2) * bump((y - my) / 0.0085); return clamp01(smooth(up, up - 0.02, y) * smooth(1.75, 1.3, x) * smooth(-0.075, -0.05, y) * (1 - lips * 1.3) * (x < 0.32 && y > my ? 0.35 : 1) + tache); };
    if (a.beard !== 'none' && a.beard !== 'moustache') { const full = a.beard === 'stubble' ? 0.6 : 1; for (let i = -40; i <= 40; i++) for (let y = -0.07; y < 0.05; y += 0.006) { const an = (i / 40) * R0 * 0.5, k = beardAt(an, y); if (k > 0.05) b.blob(an, y, 0.08, 0.008, hairD + Math.round(k * 34 * full).toString(16).padStart(2, '0'), 1); } stubble(3, 5200 * full, beardAt, hairD, 0.5); }
    if (a.hair === 'shaved' || a.hair === 'undercut') { const cut = (an, y) => smooth(-0.008, 0.012, y - openLine(an, 0.137)); for (let i = -66; i <= 66; i++) for (let y = -0.04; y < Y1; y += 0.008) { const an = (i / 60) * R0 * 0.5, k = cut(unwarp(Math.max(-R0 / 2, Math.min(R0 / 2, an))), y); if (k > 0.02) b.blob(an, y, 0.1, 0.011, a.hairColor + Math.round(k * 70).toString(16).padStart(2, '0'), 1); } stubble(5, 11000, (an, y) => cut(unwarp(an), y), hairD, 0.55); }
  }
  const mat = paintOf(textureOf(c), { roughness: 0.62 }), uvAt = (an, y) => [acrossFace(an), clamp01((y - Y0) / (Y1 - Y0))];
  // ---- the sheet: close where the face is
  const cols = [0], rows = [], near = 0.0235 / Math.max(0.62, fine), wide = 0.052 / fine;
  while (cols.at(-1) < 0.86) { const an = cols.at(-1) + lerp(near, wide, smooth(0.24, 0.5, cols.at(-1))); cols.push(an); cols.unshift(-an); }
  { const n = Math.round(20 * fine), from = cols.at(-1), span = TAU - 2 * from; for (let i = 1; i < n; i++) cols.push(from + (span * i) / n); }
  for (let y = H.foot; y < 0.118; ) { rows.push(y); y += (y < -0.012 ? 0.0036 : y < 0.046 ? 0.0021 / Math.max(0.6, fine) * fine : lerp(0.0032, 0.0056, smooth(0.046, 0.08, y))) / fine; }
  { const n = Math.round(11 * fine), y0 = rows.at(-1) + 0.006; for (let i = 0; i < n; i++) rows.push(lerp(y0, H.topY, Math.sin(((i / (n - 1)) * Math.PI) / 2))); }
  const jaw = (an) => { const d = Math.abs(an > Math.PI ? an - TAU : an); return lerp(0, 0.042, Math.pow(smooth(0.42, 1.62, d), 1.15)) - lerp(0, 0.012, smooth(1.9, 2.8, d)); };
  const grid = rows.map((y0) => cols.map((an) => { const y = Math.min(H.topY, y0 + jaw(an) * (1 - smooth(H.foot, H.foot + 0.085, y0))), p = H.skin(an, y); p.w = HEADW; p.an = an > Math.PI ? an - TAU : an; p.y = y; return p; }));
  // under the jaw it turns in to the throat
  const under = [0.22, 0.5, 0.8].map((t) => cols.map((an, j) => { const q = grid[0][j], s = [Math.sin(an) * 0.046, HY - 0.028 * G, -0.012 + Math.cos(an) * 0.046]; return Object.assign([lerp(q[0], s[0], t), lerp(q[1], s[1], t) - Math.sin(t * Math.PI) * 0.0035, lerp(q[2], s[2], t)], { w: HEADW, an: q.an, y: -0.066 }); })).reverse();
  const F = new Form('head', { material: mat }), whole = [...under, ...grid];
  // (the seam of the paint runs down the back, so the sheet begins there)
  const back = cols.findIndex((an) => an > Math.PI), turned = whole.map((r) => [...r.slice(back), ...r.slice(0, back)]);
  // (the light falls on it as if the nose and lips were half as sharp as they are: kinder, and more like a painting)
  const soft = (p, r, k, N) => {
    const front = Math.cos(p.an); if (front < 0.2 || r < under.length) return N;
    const e = 0.004, a0 = H.round(p.an - 0.03, p.y), a1 = H.round(p.an + 0.03, p.y), y0 = H.round(p.an, Math.max(H.foot, p.y - e)), y1 = H.round(p.an, Math.min(H.topY - 0.001, p.y + e));
    const n = new THREE.Vector3(y1[0] - y0[0], y1[1] - y0[1], y1[2] - y0[2]).cross(new THREE.Vector3(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2])).normalize(); if (n.z * p[2] + n.x * p[0] < 0) n.negate();
    const m = new THREE.Vector3(...N).lerp(n, 0.5 * smooth(0.2, 0.6, front) * smooth(H.foot + 0.004, H.foot + 0.02, p.y)).normalize(); return [m.x, m.y, m.z];
  };
  F.sheet(turned, { normals: soft, uv: (p, r, k, u) => { const [x, y] = uvAt(p.an, p.y); return [k === cols.length ? 1 + acrossFace(turned[r][0].an) : x, y]; } });
  // ---- ears: a rim, the hollow inside it and a lobe, drawn out to a point for the fae
  const kind = a.ears, tall = { round: 0.029, pointed: 0.044, long: 0.074 }[kind] ?? 0.031;
  for (const s of [1, -1]) {
    const n = Math.round(18 * fine) + 2, base = H.round(1.62, 0.06), fae = kind !== 'round', lay = kind === 'long' ? 0.66 : fae ? 0.4 : 0.26, out = kind === 'long' ? 0.95 : fae ? 0.75 : 0.55, thick = fae ? 1.5 : 1.35;
    // the ear's own flat: up (leaning back), and away from the head
    const up = new THREE.Vector3(kind === 'long' ? 0.55 : fae ? 0.24 : 0.12, 1, -lay).normalize(), away = new THREE.Vector3(out, 0, -1).normalize(), nrm = new THREE.Vector3().crossVectors(up, away).normalize(); if (nrm.x < 0) nrm.negate();
    const rim = (t) => { // round the edge, from the top of where it joins, over the top and down to the lobe
      const an = t * TAU, cu = Math.cos(an), sv = Math.sin(an); let u = cu > 0 ? cu * tall : cu * 0.0225, v = 0.0125 + sv * (fae ? 0.0172 : 0.0165);
      if (fae) { const k = Math.pow(Math.max(0, cu), 2.2); v = lerp(v, kind === 'long' ? 0.021 : 0.017, k); if (cu > 0) u = tall * lerp(cu, Math.pow(cu, 0.62), 0.5); }
      return [u, v];
    };
    const put = (u, v, h) => { const p = [base[0] - 0.0025 + up.x * u + away.x * v + nrm.x * h, base[1] + up.y * u + away.y * v + nrm.y * h, base[2] + 0.004 + up.z * u + away.z * v + nrm.z * h]; p[0] *= s; return p; };
    const rings = [[0.72, -0.0055], [0.93, -0.003], [1.02, 0.0002], [0.99, 0.003], [0.88, 0.0038], [0.76, 0.0016], [0.6, -0.0012], [0.36, -0.002], [0.02, -0.001]].map(([k, h]) => Array.from({ length: n }, (_, i) => {
      const [u, v] = rim(i / n), q = put(lerp(0.002, u, k), lerp(0.012, v, k), h * thick + (k > 0.6 ? 0.003 * clamp01(v / 0.02) : 0)); q.w = HEADW;
      q.uv = uvAt(1.22 * s, 0.008 + u * 0.12 * k); return q;
    }));
    F.sheet(rings, { uv: (p) => p.uv, out: (p) => [(p[0] - s * 0.09) * 1, 0, p[2]] });
  }
  parts.push(F);
  // ---- the eyes, on their own small sheets, with a second picture of them closed
  const E = eyePicture(a, brushOf, fine), I = new Form('eyes', { material: paintOf(E.map, { transparent: true, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) });
  for (const s of [-1, 1]) {
    const n = Math.max(6, Math.round(12 * fine)), hw = E.w / 2, hh = E.h / 2;
    const G2 = Array.from({ length: n + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, k) => {
      const u = (k / n) * 2 - 1, v = 1 - (r / n) * 2, x = s * EYE.x + u * hw, y = EYE.y + v * hh, p = H.skin(H.angleOf(x, y), y);
      p[2] += (0.0011 + 0.0042 * bump((u * hw) / 0.0165) * bump((v * hh) / 0.0145)) * G; p[0] += s * 0.0002; p.w = HEADW; p.uv = [(s < 0 ? 0 : 0.5) + ((u + 1) / 2) * 0.5, 0.5 + ((v + 1) / 2) * 0.5]; return p;
    }));
    I.sheet(G2, { closed: false, uv: (p) => p.uv, out: () => [0, 0, 1] });
  }
  parts.push(I);
  return { parts, blink: a.eyes === 'peaceful' ? null : (shut) => { E.map.offset.y = shut ? -0.5 : 0; } };
}
const unwarp = (u) => { const s = Math.abs(u); return s < AR ? u : Math.sign(u) * (AR + ((s - AR) / (AR / FACE_WIDE - AR)) * (Math.PI - AR)); };

const marks = {
  star(g, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU - Math.PI / 2, k = i % 2 ? 0.44 * r : r; g.lineTo(Math.cos(t) * k, Math.sin(t) * k); } g.closePath(); g.fill(); },
  moon(g, r, c) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0.6, TAU - 0.6); g.quadraticCurveTo(-r * 0.25, 0, Math.cos(0.6) * r, Math.sin(0.6) * r); g.fill(); },
  leaf(g, r, c) { g.fillStyle = c; g.rotate(-0.6); g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.8, r, 0); g.quadraticCurveTo(0, r * 0.8, -r, 0); g.fill(); g.strokeStyle = 'rgba(255,255,230,.5)'; g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(-r * 0.8, 0); g.lineTo(r * 0.8, 0); g.stroke(); },
};

/** The two eyes, open (the upper half of the picture) and closed. */
function eyePicture(a, brushOf, fine) {
  const w = 0.056, h = 0.042, BIG = 1.13, px = fine < 1 ? 160 : 320, c = canvasOf(px * 2, Math.round(px * 1.5)), g = c.getContext('2d'), H2 = c.height / 2;
  const ink = blendHex('#24130f', shade(a.hairColor, -0.55), 0.25), lid = shade(blendHex(a.skin, '#8a3a2a', 0.25), -0.26), iris = a.eyeColor, dark = blendHex(iris, '#140a0a', 0.72);
  const sc = px / w;
  const draw = (col, row, fn) => { g.save(); g.beginPath(); g.rect(col * px, row * H2, px, H2); g.clip(); g.translate(col * px + px / 2, row * H2 + H2 / 2); g.scale(sc * (col ? 1 : -1), -sc); g.lineCap = g.lineJoin = 'round'; fn(col ? 1 : -1); g.restore(); };   // (x grows away from the nose on both)
  const path = (pts) => { g.moveTo(...pts[0]); g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); };
  const line = (pts, col, wide) => { g.strokeStyle = col; g.lineWidth = wide; g.beginPath(); path(pts); g.stroke(); };
  /** A line that swells from a fine start: from one curve to the other and back. */
  const swell = (up, dn, col) => { g.fillStyle = col; g.beginPath(); path(up); g.lineTo(...dn[3]); g.bezierCurveTo(...dn[2], ...dn[1], ...dn[0]); g.closePath(); g.fill(); };
  const big = a.eyes === 'bright' || a.eyes === 'starry', gentle = a.eyes === 'gentle', rx = 0.0166, up = big ? 0.0118 : gentle ? 0.0086 : 0.0102, dn = big ? 0.0086 : 0.0076;
  const shut = () => {
    swell([[-0.0158, 0.0002], [-0.008, -0.0072], [0.008, -0.0078], [0.019, 0.0016]], [[-0.0158, 0.0002], [-0.008, -0.0094], [0.009, -0.0108], [0.019, 0.0016]], ink);
    line([[-0.012, 0.0062], [-0.005, 0.0088], [0.007, 0.009], [0.0148, 0.0056]], lid + '70', 0.0011);
  };
  for (const col of [0, 1]) {
    draw(col, 1, shut);
    draw(col, 0, (s) => {
      if (a.eyes === 'peaceful') { shut(); return; }
      if (a.eyes === 'round') { g.fillStyle = ink; g.beginPath(); g.ellipse(0, 0, 0.0084, 0.0102, 0, 0, TAU); g.fill(); g.fillStyle = blendHex(iris, '#000000', 0.25); g.beginPath(); g.ellipse(0, -0.0042, 0.0056, 0.0042, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-0.0026 * s, 0.0042, 0.0028, 0, TAU); g.fill(); g.beginPath(); g.arc(0.0032 * s, -0.004, 0.0012, 0, TAU); g.fill(); return; }
      const top = [[-rx, -0.0034], [-rx * 0.66, up * 1.16], [rx * 0.42, up * 1.44], [rx, 0.0016]], low = [[-rx, -0.0034], [-rx * 0.5, -dn * 1.28], [rx * 0.52, -dn * 1.32], [rx, 0.0016]];
      g.save(); g.beginPath(); path(top); g.bezierCurveTo(...low[2], ...low[1], ...low[0]); g.closePath(); g.clip();
      g.fillStyle = '#f8f1e8'; g.fillRect(-0.03, -0.03, 0.06, 0.06);
      const pink = g.createRadialGradient(-rx, -0.003, 0, -rx, -0.003, 0.006); pink.addColorStop(0, '#d98a80aa'); pink.addColorStop(1, '#d98a8000'); g.fillStyle = pink; g.fillRect(-0.03, -0.03, 0.06, 0.06);
      // the iris, a little under the upper lid, and turned a touch towards the nose so they look at you
      const ix = -0.0009, iy = (up - dn) * 0.42 + (gentle ? -0.0003 : 0.0002), rr = big ? 0.0103 : 0.0094;
      g.fillStyle = dark; g.beginPath(); g.arc(ix, iy, rr, 0, TAU); g.fill();
      const k = g.createLinearGradient(0, iy + rr * 0.7, 0, iy - rr); k.addColorStop(0, blendHex(iris, '#140a0a', 0.5)); k.addColorStop(0.5, iris); k.addColorStop(1, blendHex(iris, '#ffeec0', 0.5)); g.fillStyle = k; g.beginPath(); g.arc(ix, iy, rr * 0.87, 0, TAU); g.fill();
      g.fillStyle = '#140a0b'; g.beginPath(); g.arc(ix, iy + 0.0003, rr * 0.47, 0, TAU); g.fill();
      const glow = g.createRadialGradient(ix, iy - rr * 0.62, 0, ix, iy - rr * 0.62, rr * 0.55); glow.addColorStop(0, blendHex(iris, '#fff4d0', 0.72) + 'b0'); glow.addColorStop(1, iris + '00'); g.fillStyle = glow; g.beginPath(); g.arc(ix, iy, rr * 0.85, 0, TAU); g.fill();
      // the upper lid's shade falls on it
      const sh = g.createLinearGradient(0, up, 0, up * 0.25); sh.addColorStop(0, 'rgba(52,26,34,.6)'); sh.addColorStop(1, 'rgba(52,26,34,0)'); g.fillStyle = sh; g.fillRect(-0.03, 0, 0.06, 0.03);
      g.restore();
      g.fillStyle = '#ffffff';
      if (a.eyes === 'starry') { for (const [x, y, q] of [[-0.0034, 0.0038, 0.0044], [0.0044, -0.003, 0.0024], [0.004, 0.0046, 0.0015]]) { g.save(); g.translate(ix + x * s, iy + y); g.beginPath(); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU, d = i % 2 ? q * 0.3 : q; g.lineTo(Math.cos(t) * d, Math.sin(t) * d); } g.closePath(); g.fill(); g.restore(); } }
      else { g.beginPath(); g.ellipse(ix - 0.0034 * s, iy + (gentle ? 0.0024 : 0.0036), 0.0025, 0.0027, 0, 0, TAU); g.fill(); g.globalAlpha = 0.65; g.beginPath(); g.arc(ix + 0.0036 * s, iy - 0.0038, 0.0012, 0, TAU); g.fill(); g.globalAlpha = 1; }
      // the lids: a faint lower edge, one dark line above that thickens outwards to a small lash, and the fold over it
      line([[rx * 0.1, -dn * 0.98], [rx * 0.5, -dn * 0.9], [rx * 0.82, -dn * 0.5], [rx, 0.001]], lid + 'a0', 0.0008);
      swell([[-rx * 1.02, -0.0036], [-rx * 0.68, up * 1.3], [rx * 0.42, up * 1.74], [rx * 1.24, 0.005]], [[-rx * 1.02, -0.0036], [-rx * 0.62, up * 1.12], [rx * 0.4, up * 1.34], [rx * 1.0, 0.0006]], ink);
      line([[-rx * 0.72, up * 0.95 + 0.0018], [-rx * 0.3, up * 1.42 + 0.0022], [rx * 0.5, up * 1.5 + 0.0024], [rx * 1.08, up * 0.72 + 0.0034]], lid + (gentle ? 'b0' : '78'), gentle ? 0.0014 : 0.001);
    });
  }
  const map = textureOf(c);
  return { map, w: w * BIG, h: h * BIG };
}

/** Where the hair begins at an angle round the head: above the brow, before the ears and over them, at the nape. */
export function hairline(H, an, front, side, nape) {
  const d = Math.abs(((an + Math.PI) % TAU + TAU) % TAU - Math.PI);
  if (d < 0.62) return front - 0.004 * (d / 0.62) ** 2 + 0.002 * Math.cos(d * 6);
  if (d < 1.12) return lerp(front - 0.0045, side, smooth(0.62, 1.12, d));
  if (d < 1.42) return side; if (d < 1.95) return lerp(side, side + 0.012, smooth(1.42, 1.55, d)) + (d > 1.7 ? (nape - side - 0.012) * smooth(1.7, 1.95, d) * 0.6 : 0);
  return lerp(lerp(side + 0.012, nape, 0.6), nape, smooth(1.95, 2.6, d));
}

/** The line of hair that is drawn back off the face: round over the brow, a little back at the temples, before the ears, low at the nape. */
export function openLine(an, front = 0.141, nape = -0.026) {
  const d = Math.abs(((an + Math.PI) % TAU + TAU) % TAU - Math.PI);
  return d < 1.6 ? HAIRLINE(d)[0] + (front - 0.141) * smooth(1.0, 0.3, d) : lerp(HAIRLINE(1.6)[0], nape, smooth(1.75, 2.5, d));
}
const HAIRLINE = curve([[-0.01, 0.1515], [0.1, 0.1512], [0.34, 0.1485], [0.6, 0.1405], [0.84, 0.1255], [1.04, 0.102], [1.18, 0.07], [1.3, 0.05], [1.42, 0.053], [1.6, 0.074]]);

/** Where a headscarf ends: over the brow, above the ears, low at the nape. */
export const scarfLine = (an) => { const c = Math.cos(an); return c > 0 ? lerp(0.058, 0.137, Math.pow(c, 0.62)) : lerp(0.058, 0.006, Math.pow(-c, 0.8)); };

/**
 * The hair (and a beard). tools: settle(p, m) keeps what hangs below the chin off the figure; backAt(y); hat: what is worn on the head;
 * HYs: heights are world ones. Returns a Form, or null when there is none.
 */
export function buildHair(a, H, { settle, backAt, J, brushOf, hat, fine = 1 }) {
  const { HY, G } = H, col = a.hairColor, style = a.hair;
  const hooded = hat === 'hood', hatted = hooded || hat === 'headscarf' || hat === 'pointed-hat' || hat === 'sun-hat', wrapped = hooded || hat === 'headscarf';
  // its paint: strands that run down the picture; the tips' colour comes in by height, a soft band of light lies round the crown
  const Y0 = 1.0, Y1 = H.top + 0.09, c = canvasOf(fine < 1 ? 256 : 512, fine < 1 ? 256 : 512), g = c.getContext('2d'), b = brushOf(g, 0, c.width, c.height, 0, 1, Y0, Y1);
  {
    b.fill(shade(col, -0.05));
    let s = 81; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const top = [shade(col, 0.2), shade(col, 0.1), shade(col, -0.2), shade(col, -0.34), blendHex(col, '#c98a4b', 0.22)];
    for (let i = 0; i < 300; i++) { const x = r(), w = 1 + r() * (c.width / 90); g.globalAlpha = 0.12 + r() * 0.26; g.fillStyle = top[Math.floor(r() * top.length)]; g.fillRect(x * c.width, 0, w, c.height); }
    g.globalAlpha = 1;
    if (a.tips) { const tipsFrom = ['short', 'tousled', 'curls', 'cloud', 'cropped', 'undercut', 'puffs', 'side-sweep'].includes(style) ? [HY + 0.13, HY + 0.25] : [HY + 0.0, HY - 0.2]; g.globalAlpha = 0.9; b.fade(...tipsFrom, a.tips); g.globalAlpha = 1; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.18; g.fillStyle = r() < 0.5 ? shade(a.tips, 0.2) : shade(a.tips, -0.2); const y0 = b.Y(tipsFrom[1]), up = tipsFrom[1] > tipsFrom[0]; g.fillRect(r() * c.width, up ? 0 : y0, 2, up ? y0 : c.height - y0); } g.globalAlpha = 1; }
    const lightAt = (y, h, k) => { const q = g.createLinearGradient(0, b.Y(y + h), 0, b.Y(y - h)), l = shade(col, 0.42); q.addColorStop(0, l + '00'); q.addColorStop(0.5, l + k); q.addColorStop(1, l + '00'); g.fillStyle = q; g.fillRect(0, b.Y(y + h), c.width, b.Y(y - h) - b.Y(y + h)); };
    lightAt(HY + 0.168, 0.03, '66'); lightAt(HY - 0.03, 0.05, '30');
    g.fillStyle = a.trim; g.fillRect(0, 0, c.width, c.height * 0.045);                               // (what ties it is taken from up here)
  }
  const F = new Form('hair', { material: paintOf(textureOf(c), { roughness: 0.5 }) }), V01 = (y) => clamp01(Math.min(0.94, (y - Y0) / (Y1 - Y0)));
  /** Hair under a headscarf, or in the crown of a hat, is pressed flat to the head. */
  const pressed = (p) => {
    const y = (p[1] - HY) / G, zc = H.ring(p[1]).zc, an = Math.atan2(p[0], p[2] - zc), line = hat === 'headscarf' ? scarfLine(an) : 0.13; if (y < line - 0.016) return;
    const q = H.round(an, Math.min(y, H.topY - 0.001), hat === 'headscarf' ? 0.003 : 0.009), d = Math.hypot(p[0], p[2] - zc), to = Math.hypot(q[0], q[2] - zc); if (y > H.topY) p[1] = HY + H.topY * G;
    if (d > to) { const k = lerp(1, to / d, smooth(line - 0.016, line + 0.006, y)); p[0] *= k; p[2] = zc + (p[2] - zc) * k; }
  };
  let free = false; const loose = (fn) => (...o) => { const was = free; free = true; fn(...o); free = was; };   // (but not a knot or a plait that hangs out from under it)
  const w = (p) => {
    settle(p); if (['headscarf', 'sun-hat', 'pointed-hat'].includes(hat) && !free) pressed(p); const t = clamp01((HY - 0.01 - p[1]) / 0.17), on = t * (p[1] > J.spine_03.y + 0.02 ? clamp01((Math.abs(p[0]) - 0.09) / 0.1) * 0.7 : 0);
    p.w = t > 0 ? [['Head', 1 - t], ['spine_03', t - on], ...(on > 0.01 ? [['clavicle_' + (p[0] >= 0 ? 'l' : 'r'), on]] : [])] : HEADW; return p;
  };
  const middle = [0, HY + 0.08 * G, -0.012], outOf = (p) => (p[1] < HY - 0.03 ? [p[0] * 0.6, 0, p[2] + 0.03 < 0 ? -1 : 1] : [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]]);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (lo, hi) => lo + (hi - lo) * r();
  /** One lock: a flat, soft-edged strand laid along a path, narrowing to its tip. */
  const lock = (path, wide, thick, { k = 3, blunt = 0, n = 8, root = 0.6, curl = 0, hold = 2.4 } = {}) => {
    const line = through(path, k), u0 = r(), T = line.length - 1;
    const grid = tubeGrid(line, (t) => { const s = Math.min(1, lerp(root, 1, clamp01(t * 3))) * Math.pow(Math.max(0, 1 - Math.pow(t, hold) * (1 - blunt)), 0.7); return [Math.max(0.0004, wide * s), Math.max(0.0004, thick * Math.min(1, s * 1.25))]; }, outOf, n, { square: 2.2 });
    if (curl) grid.forEach((ring, i) => { const o = outOf(line[i]), l = Math.hypot(...o) || 1; ring.forEach((p) => { for (let q = 0; q < 3; q++) p[q] += (o[q] / l) * curl * Math.sin((i / T) * Math.PI * 2.5); }); });
    F.sheet(grid.map((ring) => ring.map(w)), { uv: (p, q, k2, u) => [u0 + Math.abs(u - 0.5) * wide * 9, V01(p[1])] });
  };
  const tie = loose((c0, dir, rad, wide = 0.007) => { const d = new THREE.Vector3(...dir).normalize(), G2 = tubeGrid(Array.from({ length: 5 }, (_, i) => { const t = (i / 4 - 0.5) * 2 * wide; return [c0[0] + d.x * t, c0[1] + d.y * t, c0[2] + d.z * t]; }), (t) => { const q = rad * (0.86 + 0.3 * Math.sin(t * Math.PI)); return [q, q]; }, () => (Math.abs(d.y) > 0.8 ? [0, 0, 1] : [0, 1, 0]), 12); F.sheet(G2.map((ring) => ring.map(w)), { uv: () => [0.5, 0.985] }); });
  const P = (an, y, off) => H.round(an, y, off);
  /** The hair on the skull itself, combed from the crown (or from a parting) to its line, in soft waves of strands. */
  const cap = (off, line, { comb = 24, deep = 0.0035, twist = 0.6, levels = 14, end = 0.3, part = 0, lift = 0, all = 0 } = {}) => {
    const n = Math.round(96 * fine), L = Math.round(levels * (fine < 1 ? 0.7 : 1)), o = typeof off === 'function' ? off : () => off;
    const grid = Array.from({ length: L + 1 }, (_, i) => {
      const t = i / L;
      return Array.from({ length: n }, (_, j) => {
        const an = (j / n) * TAU, to = line(an), y = lerp(H.topY, to, Math.pow(t, 1.35) * 0.62 + t * 0.38), front = Math.cos(an), edge = lerp(1, end, smooth(0.62, 1, t) * Math.max(all, smooth(-0.35, 0.5, front)));
        const ear = 1 - 0.85 * bump((Math.abs(an > Math.PI ? an - TAU : an) - 1.62) / 0.34) * bump((y - 0.07) / 0.05), wave = Math.sin(an * comb + t * twist * 6 + Math.sin(an * 5) * 0.8), groove = part ? deep * 1.6 * bump(((Math.sin(an) * (H.at(y).w + 0.01) - part * 0.03) / 0.006)) * smooth(-0.2, 0.3, front) * smooth(1, 0.8, t) : 0;
        const p = P(an, y, (o(y, an) + lift * smooth(0, 0.3, t) * smooth(1, 0.6, t)) * edge * ear + 0.0011 * smooth(0.6, 1, t) + deep * wave * smooth(0, 0.25, t) * lerp(1, edge, 0.8) * ear - groove); p.an = an; return w(p);
      });
    });
    { const y = grid[0].reduce((q, p) => q + p[1], 0) / n + o(H.topY, 0) * 0.22, z = grid[0].reduce((q, p) => q + p[2], 0) / n; grid.unshift(grid[0].map(() => w([0, y, z]))); }   // (closed over the crown)
    F.sheet(grid, { uv: (p, i, k, u) => [u * 5 + (i / L) * 0.06, V01(p[1])], out: (p) => [p[0], p[1] - middle[1], p[2] - middle[2]] });
  };
  const line = (front, side, nape) => (an) => hairline(H, an, front, side, nape);
  /** Locks that lie on the head from (an0, y0) to (an1, y1), lifting off at the tip. */
  const lay = (an0, y0, an1, y1, wide, thick, { off = 0.012, from = off, lift = 0.012, sag = 0, ...o } = {}) => lock([0, 0.33, 0.67, 1].map((t) => P(lerp(an0, an1, t), lerp(y0, y1, Math.pow(t, 1.25)), (t ? off : from) + sag * Math.sin(t * Math.PI) + lift * t * t)), wide, thick, o);
  const fringe = (dir = 1, y1 = 0.093, n = 6, wide = 0.0155) => { if (wrapped) return; for (let i = 0; i < n; i++) { const t = i / (n - 1), from = -dir * 0.42 + dir * t * 0.12, to = lerp(-dir * 0.58, dir * 0.66, t); lay(from, 0.178 - t * 0.004, to, y1 + 0.004 + 0.016 * (t - 0.35) ** 2 + (i % 2) * 0.0025, wide * 1.35, 0.0046, { off: 0.0115 + i * 0.0014, lift: 0.0005, sag: 0.0085, k: 6, blunt: 0.03, hold: 3.6, n: 10 }); } };
  const crop = (rows, wide, lift, seed0, { front = true, ruffle = 0.25, reach = 0.05 } = {}) => {
    if (wrapped) return; seed = seed0;
    rows.forEach(([y0, y1, n, off], q) => { if (hatted && y0 > 0.14) return; for (let i = 0; i < n; i++) { const an = ((i + (q % 2) * 0.5) / n) * TAU + rr(-0.08, 0.08), fr = Math.cos(an); if ((!front && fr > 0.7) || (y0 < 0.12 && fr > 0.12)) continue; if (y0 < hairline(H, an, 0.12, 0.05, -0.03) + 0.03) continue; const lo = Math.max(y1 + rr(-0.01, 0.008), hairline(H, an, 0.104, 0.045, -0.034) - reach * 0.1), y = Math.min(y0 - 0.02, lo); lay(an, y0, an + rr(-ruffle, ruffle) + 0.12, y, wide * rr(0.85, 1.2), 0.0062, { off, from: off * 0.35, lift: lift * rr(0.6, 1.3), sag: 0.004 }); } });
  };
  /** A line that hangs over the shoulders without a kink where it meets them. */
  const eased = (path, k, m) => { let q = through(path, k).map((p) => settle(p, m)); for (let n = 0; n < 5; n++) q = q.map((p, i) => (i < 2 || i === q.length - 1 ? p : [0, 1, 2].map((c) => p[c] * 0.5 + (q[i - 1][c] + q[i + 1][c]) * 0.25))); const e = q.length - 1, z = [0, 1, 2].map((c) => q[e - 1][c] * 2 - q[e - 2][c]); q[e] = z; return q.map((p) => settle(p, m * 0.7)); };
  /** Hair that falls behind the shoulders: broad locks side by side, the outer ones over the inner. */
  const fall = (bottom, { wave = 0, n = 9, wide = 0.024, reach = 0.88, front = 0 } = {}) => {
    const neck = HY - 0.05, drop = (an, len, k, layer) => {
      const to = (k2) => lerp(an, Math.PI, k2), low = P(to(0.36), -0.004, 0.0185), sx = Math.sin(to(0.36)), path = [P(an, 0.2045, 0.0055 - layer * 0.003), P(an, 0.183, 0.0122 - layer * 0.0035), P(an, 0.145, 0.0142 - layer * 0.0035), P(an, 0.1, 0.0155 - layer * 0.003), P(to(0.09), 0.065, 0.0165 - layer * 0.002), P(to(0.21), 0.03, 0.0175), low];
      for (let i = 1; i <= 5; i++) { const y = lerp(HY - 0.03, len, i / 5), out = 0.082 + 0.024 * smooth(neck, neck - 0.1, y), back = backAt(y) - 0.012 - layer * 0.009; const fz = Math.cos(an) > -0.25 ? lerp(low[2], -0.062, smooth(neck + 0.03, neck - 0.09, y)) : lerp(low[2], back, smooth(neck + 0.05, neck - 0.07, y)); path.push([sx * out * (1 + 0.04 * i) + wave * 0.75 * Math.sin(i * 2.1 + k * 1.7), y, fz + wave * 0.35 * Math.cos(i * 2.1 + k)]); }
      lock(eased(path, fine < 1 ? 2 : 4, 0.013), wide * rr(0.92, 1.12), 0.0085, { k: 1, blunt: 0.12, root: 0.3 });
    };
    for (const layer of [0, 1]) for (let i = 0; i < n - layer; i++) { const t = (i + layer * 0.5) / (n - 1), an = Math.PI + (t * 2 - 1) * Math.PI * 0.6 * reach; drop(an, bottom + rr(-0.02, 0.025) + 0.05 * Math.pow(Math.abs(t * 2 - 1), 2) - layer * 0.012, i + layer * 5, layer); }
    if (front) for (const s of [-1, 1]) for (const i of [0, 1]) lock(eased([P(s * (0.8 + i * 0.2), 0.196, 0.005), P(s * (0.92 + i * 0.18), 0.165, 0.0135), P(s * (1.04 + i * 0.16), 0.125, 0.0155), P(s * (1.17 + i * 0.1), 0.078, 0.017), P(s * (1.24 + i * 0.12), 0.02, 0.018), [s * (0.089 + i * 0.007), HY - 0.05, 0.03 - i * 0.02], [s * (0.092 + i * 0.013), HY - 0.11, 0.05 - i * 0.012], [s * (0.09 + i * 0.016 + wave * 0.6), HY - 0.17, 0.066 - i * 0.006], [s * (0.08 + i * 0.014), HY - front + i * 0.04, 0.07]], 4, 0.012), 0.0165, 0.0075, { k: 1, root: 0.4 });
  };
  const curlBall = (p, d, rad) => { const o = new THREE.Vector3(...d).normalize(), turn = r() * TAU, grid = ballGrid([0, 0, 0], rad, rad * 0.86, rad, fine < 1 ? 5 : 7, fine < 1 ? 7 : 9), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), o), v = new THREE.Vector3(); F.sheet(grid.map((ring, i) => ring.map((s, j) => { const k = 1 + 0.16 * Math.sin((j / ring.length) * TAU * 1 + i * 1.5 + turn); v.set(s[0] * k, s[1], s[2] * k).applyQuaternion(q); return w([p[0] + v.x, p[1] + v.y, p[2] + v.z]); })), { uv: (s, i, k, u, v2) => [u * 0.6 + v2 * 0.5, V01(s[1])] }); };
  /** A loose corkscrew that lies on the head from (an, y0) and falls for len. */
  const ringlet = (an, y0, len, rad, { off = 0.007, turns = len / 0.03, tube = 0.0088 } = {}) => {
    const n = Math.max(6, Math.round(turns * (fine < 1 ? 5 : 8))), ph = r() * TAU, way = r() < 0.5 ? 1 : -1, u0 = r();
    const path = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, turn = ph + way * t * turns * TAU, y = y0 - len * t, k = rad * smooth(0, 0.14, t) * lerp(1, 0.6, t), q = P(an, Math.max(y, -0.02), off * smooth(-0.05, 0.12, t) + k * (0.9 + 0.8 * Math.sin(turn)) + 0.006 * t), s = Math.cos(turn) * k * 1.15; return [q[0] + Math.cos(an) * s, y < -0.02 ? q[1] + (y + 0.02) * G : q[1], q[2] - Math.sin(an) * s]; });
    F.sheet(tubeGrid(path, (t) => { const s = tube * Math.sqrt(Math.max(0.002, 1 - t ** 5)) * lerp(0.55, 1, clamp01(t * 5)); return [s, s * 0.8]; }, () => [Math.sin(an), 0.15, Math.cos(an)], fine < 1 ? 5 : 7).map((ring) => ring.map(w)), { uv: (p, i, k, u) => [u0 + Math.abs(u - 0.5) * 0.24, V01(p[1])] });
  };
  /** n places spread evenly over the head down to `lowest`, off the face: fn(point on the skull, the way out from it). */
  const over = (n, lowest, fn, seed0, front = 0.13) => {
    seed = seed0; const ys = Array.from({ length: 64 }, (_, i) => lerp(lowest, H.topY, i / 63));
    for (let i = 0; i < n; i++) {
      const up = lerp(1, -0.72, (i + 0.5) / n), an = i * 2.39996, across = Math.sqrt(1 - up * up); let p = null, best = 9;
      for (const y of ys) { const q = P(an, y, 0), dx = Math.hypot(q[0], q[2] - middle[2]), dy = q[1] - middle[1], e = Math.abs(Math.atan2(dy, dx) - Math.atan2(up, across)); if (e < best) { best = e; p = q; p.y = y; } }
      const d = Math.abs(((an + Math.PI) % TAU + TAU) % TAU - Math.PI); if (best > 0.09 && up < 0.5) continue;
      if (p.y < (d < 0.95 ? front : d < 1.35 ? lerp(front, 0.03, (d - 0.95) / 0.4) : -1) || (hatted && p.y > 0.12)) continue;
      fn(p, [Math.sin(an) * across, up, Math.cos(an) * across]);
    }
  };
  /** A plait: soft lobes that cross, left over right, getting smaller to a tied end. */
  const plait = loose((path, r0) => {
    const line = through(path.map((p) => settle([...p], 0.016 + r0)), 3), N = line.length, step = Math.max(1, Math.round(N / Math.max(8, Math.round((HY - path.at(-1)[1]) / 0.026))));
    for (let i = 0; i + step < N; i += step) { const t = i / N, k = r0 * lerp(1, 0.55, t), p = line[i], q = line[Math.min(N - 1, i + step)], s = (i / step) % 2 ? 1 : -1, d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), o = new THREE.Vector3(...outOf(p)).normalize(), x = new THREE.Vector3().crossVectors(d, o).normalize(), long = k * 1.55;
      const A = [-1, -0.4, 0.4, 1].map((e) => { const cross = s * k * 0.55 * (-e * 0.9 + 0.35), up = k * 0.34 * (1 - e * e); return [p[0] + d.x * e * long + x.x * cross + o.x * up, p[1] + d.y * e * long + x.y * cross + o.y * up, p[2] + d.z * e * long + x.z * cross + o.z * up]; });
      const u0 = r(); F.sheet(tubeGrid(through(A, 2), (e) => { const m = Math.pow(Math.sin(lerp(0.1, 0.93, e) * Math.PI), 0.7); return [k * 0.74 * m, k * 0.62 * m]; }, outOf, 8).map((ring) => ring.map(w)), { uv: (s2, i2, k2, u) => [u0 + Math.abs(u - 0.5) * 0.3, V01(s2[1])] }); }
    const e = line.at(-1), b4 = line.at(-4) ?? line[0], d = [e[0] - b4[0], e[1] - b4[1], e[2] - b4[2]]; tie(e, d, r0 * 0.5);
    const l = Math.hypot(...d) || 1; for (let i = 0; i < 4; i++) lock([e, [e[0] + (d[0] / l) * 0.02 + rr(-0.006, 0.006), e[1] + (d[1] / l) * 0.02, e[2] + (d[2] / l) * 0.02 + rr(-0.005, 0.005)], [e[0] + (d[0] / l) * 0.045 + rr(-0.013, 0.013), e[1] + (d[1] / l) * 0.045, e[2] + (d[2] / l) * 0.045 + rr(-0.008, 0.008)]].map((p) => settle(p, 0.008)), r0 * 0.34, r0 * 0.26, { k: 2, n: 6 });
  });
  /** A knot of hair, wound round itself. */
  const knot = loose((c0, rad, dir = [0, 1, 0]) => { const o = new THREE.Vector3(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), o), v = new THREE.Vector3(), grid = ballGrid([0, 0, 0], rad, rad * 0.8, rad, Math.round(16 * fine) + 2, Math.round(26 * fine)); F.sheet(grid.map((ring, i) => ring.map((s, j) => { const t = i / (grid.length - 1), k = 1 + 0.075 * Math.sin((j / ring.length) * TAU * 2 + t * 17) * Math.sin(t * Math.PI); v.set(s[0] * k, s[1], s[2] * k).applyQuaternion(q); return w([c0[0] + v.x, c0[1] + v.y, c0[2] + v.z]); })), { uv: (s, i, k, u) => [u * 1.4 + (i / grid.length) * 0.8, V01(s[1])] }); tie([c0[0] - o.x * rad * 0.62, c0[1] - o.y * rad * 0.62, c0[2] - o.z * rad * 0.62], dir, rad * 0.74, 0.006); });
  const nape = (s = 0) => [s * 0.06, HY + 0.012, s ? -0.105 : -0.135];                                  // where a knot sits under a hat
  const swept = (o = {}) => cap(0.0125, (an) => openLine(an), { comb: 26, deep: 0.0019, twist: 0.35, end: 0.12, all: 0.6, ...o });
  const wisps = () => { if (wrapped) return; for (const s of [-1, 1]) lock([P(s * 0.7, 0.158, -0.001), P(s * 0.92, 0.126, 0.009), P(s * 1.04, 0.096, 0.013), P(s * 1.12, 0.06, 0.015), P(s * 1.13, 0.008, 0.012)], 0.0062, 0.0036, { k: 3, n: 6, root: 0.08 }); };

  if (style === 'cropped') cap(0.0085, (an) => openLine(an, 0.137), { comb: 44, deep: 0.0012, end: 0.1, all: 0.8, twist: 0.2 });
  if (style === 'short') { cap(0.012, line(0.121, 0.052, -0.026), { comb: 22, deep: 0.003, all: 0.6 }); crop([[0.09, -0.012, 15, 0.0085], [0.16, 0.07, 14, 0.011], [0.2, 0.12, 9, 0.012]], 0.0165, 0.007, 3, { front: false }); fringe(1, 0.1, 5, 0.0165); }
  if (style === 'tousled') { cap(0.016, line(0.12, 0.05, -0.028), { comb: 18, deep: 0.004, all: 0.6 }); crop([[0.09, -0.016, 16, 0.011], [0.155, 0.065, 15, 0.016], [0.198, 0.125, 11, 0.018]], 0.0165, 0.026, 5, { ruffle: 0.55 }); if (!hatted) for (let i = 0; i < 9; i++) { const an = i * 2.4, o = P(an, 0.196, 0.012), d = [Math.sin(an), 1.5, Math.cos(an)]; lock([o, [o[0] + d[0] * 0.016, o[1] + 0.018, o[2] + d[2] * 0.016], [o[0] + d[0] * 0.042 + 0.008, o[1] + 0.026 + rr(0, 0.012), o[2] + d[2] * 0.042]], 0.0125, 0.006); } fringe(-1, 0.09, 6, 0.0165); }
  if (style === 'side-sweep' || style === 'undercut') {
    const close = style === 'undercut'; seed = 21;
    cap(close ? (y) => 0.0015 + 0.0145 * smooth(0.122, 0.172, y) : 0.0135, close ? (an) => Math.max(0.125, openLine(an, 0.139)) : (an) => (Math.sin(an) < 0 ? openLine(an, 0.138) : line(0.128, 0.045, -0.026)(an)), { comb: 16, deep: 0.0024, lift: 0.006, end: 0.15, all: close ? 1 : 0.6 });
    // broad locks from a parting on the right, over the brow and down behind the other ear, each lying a little over the last
    const N = close ? 7 : 8; if (!hatted) for (let i = 0; i < N; i++) {
      const t = i / (N - 1), an0 = -0.5 - t * 0.9, an1 = (close ? 1.2 : 1.3) + t * 0.62, y0 = lerp(0.16, 0.2, Math.sqrt(t)), y1 = close ? 0.124 + t * 0.008 : lerp(0.066, 0.02, t);
      lock(Array.from({ length: 7 }, (_, q) => { const k = q / 6; return P(lerp(an0, an1, k), lerp(y0, y1, Math.pow(k, 1.7)) + 0.012 * t * Math.sin(k * Math.PI), lerp(0.004, close ? 0.013 : 0.0125, smooth(0, 0.22, k)) + 0.0055 * Math.sin(k * Math.PI) + t * 0.0016); }), 0.0225, 0.0056, { k: fine < 1 ? 2 : 5, n: 10, root: 0.3, hold: 4.5, blunt: 0.1 });
    }
    if (!wrapped) for (let i = 0; i < 2; i++) lock(Array.from({ length: 6 }, (_, q) => { const k = q / 5; return P(lerp(-0.42, 0.72 + i * 0.2, k), lerp(0.163, (close ? 0.12 : 0.104) + i * 0.006, Math.pow(k, 1.5)), 0.004 + 0.013 * smooth(0, 0.3, k)); }), 0.0115, 0.0046, { k: fine < 1 ? 2 : 5, root: 0.3, hold: 3.4 });
    if (!close) crop([[0.09, -0.012, 14, 0.01]], 0.0165, 0.006, 8, { front: false });
  }
  if (style === 'bob') { cap((y) => 0.0155 + Math.max(0, 0.05 - y) * 0.16, (an) => { const d = Math.abs(((an + Math.PI) % TAU + TAU) % TAU - Math.PI); return d < 0.7 ? 0.118 : lerp(0.118, -0.028, smooth(0.7, 1.0, d)); }, { comb: 18, deep: 0.0028, end: 0.75, twist: 0.1 }); seed = 13; for (let i = 0; i < 22; i++) { const an = 0.92 + (i / 21) * (TAU - 1.84); if (hooded) break; lock([[0.198, 0.006], [0.172, 0.0165], [0.12, 0.0205], [0.06, 0.0245], [0.01, 0.026], [-0.036 + rr(-0.006, 0.006), 0.0215]].map(([y, off]) => P(an + rr(-0.02, 0.02), y, off)), 0.0175, 0.0072, { k: 3, root: 0.3, blunt: 0.3, hold: 4 }); } if (!wrapped) for (let i = 0; i < 9; i++) { const t = i / 8; lay((t - 0.5) * 0.7, 0.172, (t - 0.5) * 1.42, 0.093 + (i % 2) * 0.003, 0.0135, 0.005, { off: 0.0165, lift: 0.001, sag: 0.005, blunt: 0.4 }); } }
  if (style === 'waves' || style === 'long' || style === 'half-up') {
    const wavy = style !== 'long', half = style === 'half-up'; cap(0.0145, (an) => openLine(an, 0.137), { comb: 18, end: 0.2, deep: wavy ? 0.0036 : 0.002, part: half ? 0 : 0.35, twist: wavy ? 0.7 : 0.25 }); seed = 31;
    if (!hooded) fall(style === 'long' ? 1.2 : 1.29, { wave: wavy ? 0.0125 : 0.0015, wide: wavy ? 0.0255 : 0.025, front: wavy ? 0.235 : 0.27 });
    if (!wrapped && !half) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lay(0.12 + s * (0.06 + i * 0.05), 0.186 - i * 0.004, s * (0.98 + i * 0.14), 0.062 - i * 0.02, 0.0165, 0.0062, { off: 0.0165, sag: wavy ? 0.009 : 0.006, lift: -0.006, k: 5, hold: 3.4 });
    // (or it is drawn back from the brow, over the ears, to where it is tied behind)
    if (!wrapped && half) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lock([[0.1 + i * 0.06, 0.196 - i * 0.006, 0.003], [0.42, 0.177 - i * 0.01, 0.0125], [0.86, 0.156 - i * 0.0135, 0.0155], [1.35, 0.14 - i * 0.0135, 0.0175], [1.85, 0.132 - i * 0.011, 0.019], [2.35, 0.13 - i * 0.006, 0.022], [2.98, 0.13, 0.021]].map(([an, y, off]) => P(s * an, y, off + 0.0012 * (3 - i))), 0.0135, 0.0062, { k: 4, n: 8, root: 0.25, hold: 5 });
    if (half && !hatted) { const c0 = P(Math.PI, 0.128, 0.018); tie(c0, [0, 0.3, -1], 0.016); seed = 5; for (let i = 0; i < 5; i++) lock([c0, [c0[0] + (i - 2) * 0.008, c0[1] - 0.012, c0[2] - 0.03], [c0[0] + (i - 2) * 0.016, c0[1] - 0.09, c0[2] - 0.034], [c0[0] + (i - 2) * 0.02, c0[1] - 0.19, c0[2] - 0.028]].map((p) => settle(p, 0.03)), 0.0155, 0.009, { k: 4 }); }
  }
  if (style === 'curls') {
    cap(0.013, line(0.124, 0.045, -0.026), { comb: 26, deep: 0.004, twist: 2, all: 0.6 }); seed = 9;
    for (const [y0, len, n, off] of [[0.035, 0.085, 18, 0.007], [0.07, 0.085, 19, 0.0095], [0.105, 0.085, 20, 0.0115], [0.142, 0.08, 20, 0.013], [0.175, 0.074, 17, 0.0135], [0.198, 0.062, 11, 0.012]]) for (let i = 0; i < n; i++) {
      const an = ((i + (y0 * 100 % 2) * 0.4) / n) * TAU + rr(-0.09, 0.09), d = Math.abs(an > Math.PI ? an - TAU : an), stop = hairline(H, an, 0.106, 0.03, -0.075); if ((hatted && y0 > 0.12) || (hooded && d > 2) || y0 - stop < 0.022) continue;
      ringlet(an, y0 + rr(-0.006, 0.006), Math.min(len * rr(0.9, 1.15), y0 - stop), rr(0.0085, 0.0112), { off });
    }
    if (!wrapped) for (let i = 0; i < 9; i++) ringlet((i / 8 - 0.5) * 1.7, 0.158 + rr(-0.004, 0.006), rr(0.044, 0.058), 0.0088, { off: 0.013, tube: 0.0076 });
  }
  if (style === 'cloud') { const big = (y) => (hatted ? 0.012 : 0.02 + 0.042 * smooth(-0.03, 0.15, y)); cap((y) => big(y), (an) => openLine(an, 0.135, -0.03), { comb: 9, deep: 0.004, twist: 2, end: 0.2, all: 0.5 }); over(hatted ? 110 : 190, -0.034, (p, d) => { const o = big(p.y) + 0.002; curlBall([p[0] + d[0] * o, p[1] + d[1] * o, p[2] + d[2] * o], d, rr(0.0225, 0.031) * (hatted ? 0.7 : 1)); }, 11, 0.137); if (!hatted) for (const row of [0, 1]) for (let i = 0; i < 15; i++) { const an = ((i + row * 0.5) / 14 - 0.5) * 2.4, y = openLine(an, 0.137) + 0.003 + row * 0.017 + rr(-0.002, 0.004), p = P(an, y, 0.0085 + row * 0.012), q = P(an, y, 0); curlBall(p, [p[0] - q[0], 0.004 + row * 0.008, p[2] - q[2]], rr(0.0165, 0.021) + row * 0.004); } }
  if (style === 'puffs') { swept({ part: 0.01 }); seed = 17; free = true; if (!hooded) for (const s of [-1, 1]) { const c0 = hatted ? [s * 0.1, HY + 0.02, -0.075] : [s * 0.098, HY + 0.178, -0.045], rad = hatted ? 0.036 : 0.052; tie([c0[0] - s * rad * 0.45, c0[1] - rad * 0.5, c0[2] + 0.012], [s, 1, -0.3], rad * 0.5); F.sheet(ballGrid(c0, rad * 0.82, rad * 0.82, rad * 0.82, 8, 12).map((q) => q.map(w)), { uv: (p, i, k, u) => [u, V01(p[1])] }); for (let i = 0; i < 46; i++) { const y = 1 - (2 * (i + 0.5)) / 46, q = Math.sqrt(1 - y * y), an = i * 2.4, d = [Math.cos(an) * q, y, Math.sin(an) * q]; curlBall([c0[0] + d[0] * rad * 0.82, c0[1] + d[1] * rad * 0.82, c0[2] + d[2] * rad * 0.82], d, rad * rr(0.26, 0.36)); } } }
  if (style === 'braid') { swept(); wisps(); if (!hooded) plait([[0, HY + 0.02, -0.128], [0, HY - 0.05, -0.148], [0, HY - 0.15, -0.15], [0.004, HY - 0.27, -0.14], [0.01, HY - 0.4, -0.13]], 0.027); }
  if (style === 'twin-braids') { swept({ part: 0.01 }); wisps(); for (const s of [-1, 1]) plait([[s * 0.083, HY + 0.016, -0.055], [s * 0.1, HY - 0.04, -0.028], [s * 0.112, HY - 0.12, 0.03], [s * 0.112, HY - 0.2, 0.07], [s * 0.106, HY - 0.3, 0.09]], 0.0215); }
  if (style === 'bun') { swept(); wisps(); if (!hooded) { if (hatted) knot(nape(), 0.042, [0, 0.1, -1]); else knot([0, HY + 0.205, -0.088], 0.052, [0, 0.8, -0.6]); } }
  if (style === 'space-buns') { swept({ part: 0.01 }); if (!hooded) for (const s of [-1, 1]) hatted ? knot(nape(s), 0.034, [s * 0.4, 0, -1]) : knot([s * 0.08, HY + 0.213, -0.025], 0.041, [s * 0.55, 0.85, -0.1]); fringe(1, 0.098, 5, 0.0135); }
  if (style === 'ponytail') { swept(); wisps(); free = true; if (!hooded) { const up = hat === 'headscarf' ? 0.132 : hatted ? 0.085 : 0, c0 = [0, HY + 0.145 - up, hat === 'headscarf' ? -0.112 : -0.128]; tie(c0, [0, 0.35, -1], 0.0205); seed = 3; for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU, q = i ? 1 : 0, x = Math.cos(an) * 0.018 * q, z = Math.sin(an) * 0.014 * q; lock([c0, [x * 0.8, c0[1] + 0.012 + z * 0.5, -0.158 + z * 0.3], [x * 1.3, c0[1] - 0.05, -0.182 + z], [x * 1.6, c0[1] - 0.14, -0.176 + z], [x * 1.7 + 0.006, c0[1] - 0.24, -0.158 + z], [x * 1.2 + 0.012, c0[1] - 0.31 + rr(-0.02, 0.02), -0.142 + z * 0.5]].map((p) => settle(p, 0.018)), 0.018, 0.012, { k: 4 }); } } }
  if (style === 'locs') {
    cap(0.013, (an) => openLine(an, 0.136), { comb: 30, deep: 0.0032, twist: 0, end: 0.2, all: 0.5 }); seed = 19;
    const N = 24; for (let i = 0; i < N; i++) for (const layer of [0, 1]) {
      const an = Math.PI * 0.4 + (Math.PI * 1.2 * (i + layer * 0.5)) / (N - 1); if (an > Math.PI * 1.6 || (hooded && Math.cos(an) < -0.3) || (hooded && layer)) continue;
      const len = rr(0.19, 0.31) + (Math.cos(an) < -0.5 ? 0.05 : 0), a0 = P(an, 0.2035 - layer * 0.012, 0.004), a05 = P(an, 0.168, 0.0125 - layer * 0.004), a1 = P(an, 0.1, 0.0145 - layer * 0.004), a2 = P(an, 0.02, 0.02 + layer * 0.004), sx = Math.sin(an), cz = Math.cos(an), end = [sx * 0.125, HY - len, cz > -0.2 ? 0.045 * (cz + 0.6) : backAt(HY - len) - 0.02];
      const path = [a0, a05, a1, a2, [lerp(a2[0], end[0], 0.45) * 1.06, lerp(a2[1], end[1], 0.4), lerp(a2[2], end[2], 0.4)], [end[0], lerp(a2[1], end[1], 0.75), lerp(a2[2], end[2], 0.85)], end].map((p) => settle(p, 0.017)), line2 = through(path, fine < 1 ? 2 : 3), u0 = r(), T = line2.length - 1;
      F.sheet(tubeGrid(line2, (t, j) => { const q = 0.0083 * (1 + 0.1 * Math.sin(j * 2.3 + i) * smooth(0.2, 0.45, t)) * (t > 0.93 ? 0.7 : 1) * lerp(0.5, 1, smooth(0, 0.25, t)); return [q, q]; }, outOf, fine < 1 ? 5 : 7).map((ring) => ring.map(w)), { uv: (p, j, k, u) => [u0 + u * 0.12 + j * 0.05, V01(p[1])] });
      const tip = line2[T]; F.sheet(ballGrid(tip, 0.006, 0.006, 0.006, 4, 6).map((q) => q.map(w)), { uv: (p) => [u0, V01(p[1])] });
      if (i % 5 === 2 && !layer) { const at = line2[Math.round(T * 0.72)], b4 = line2[Math.round(T * 0.72) - 1]; tie(at, [at[0] - b4[0], at[1] - b4[1], at[2] - b4[2]], 0.0105, 0.006); }
    }
  }
  // ---- a beard: with the chin at the top and the chest at its tip, lying on whatever is worn there
  if (a.beard === 'short' || a.beard === 'long') {
    const long = a.beard === 'long', n = Math.round(40 * fine), span = 1.44, L = Math.round((long ? 16 : 10) * (fine < 1 ? 0.7 : 1)), my = H.mouthY;
    const grid = Array.from({ length: L + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => {
      const an = -span + (2 * span * j) / n, x = Math.abs(an), t = i / L, y0 = x < 0.3 ? my - 0.0105 : lerp(my - 0.0105, 0.056, smooth(0.3, 1.36, x)), chin = H.foot - 0.001, y1 = long ? lerp(-0.215, -0.03, Math.pow(clamp01(x / span), 0.7)) : lerp(-0.058, -0.004, Math.pow(clamp01(x / span), 1.8)), y = lerp(y0, y1, t);
      const wave = 0.0016 * Math.sin(an * 24 + t * 5), q = H.skin(an, Math.max(y, chin + 0.017), 0), o = lerp(0.001, long ? 0.016 : 0.011, smooth(0, 0.35, t)) * lerp(0.15, 1, smooth(span, span - 0.42, x)) + wave, narrow = y < chin ? lerp(1, 0.16, clamp01((chin - y) / 0.155)) : 1;
      const l = Math.hypot(q[0], q[2]) || 1, p = [(q[0] + (q[0] / l) * o) * narrow, HY + y * G, q[2] + (q[2] / l) * o + (y < chin ? -0.012 * clamp01((chin - y) / 0.05) : 0)], tt = clamp01((HY - 0.075 - p[1]) / 0.12);
      settle(p, 0.012); p.w = tt > 0 ? [['Head', 1 - tt], ['spine_03', tt]] : HEADW; return p;
    }));
    F.sheet(grid, { closed: false, uv: (p, i, k, u) => [u * 2, V01(p[1])], out: (p) => [p[0], 0, p[2] + 0.01] });
  }
  if (a.beard !== 'none' && a.beard !== 'stubble') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const my = H.mouthY, y = my + 0.0135 + i * 0.0022, big = a.beard === 'moustache' ? 1 : 0.75, S = (x, yy, o) => { const p = H.skin(H.angleOf(x, yy), yy); p[2] += o; return p; }; lock([S(s * 0.0015, y, 0.002), S(s * 0.012, y - 0.0008, 0.0045), S(s * 0.023, y - 0.006 - i * 0.0012, 0.0042), S(s * (0.031 + i * 0.001) * lerp(0.94, 1.05, big), y - 0.0105 + i * 0.003, 0.0055)], 0.0043 * big, 0.0036 * big, { k: 3, n: 6, root: 0.8 }); }
  return F.empty ? null : F;
}
