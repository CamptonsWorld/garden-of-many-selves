// A person's own figure in 3D: a small storybook person with a sculpted face and eyes that blink, hair laid in locks,
// hands with fingers, and clothes with folds, edges and stitching. Everything is modelled here from the choices (no
// model or picture files): smooth sheets under painted skins (avatar-form.js), the head and hair in avatar-head.js.
// It is built on the starter man's skeleton (world/figure/starter-man.glb: 65 bones, standing in a T, 1.8 m, facing
// +z, left at +x), so every clip he has (walk, run, jump, sit, flight) plays on it unchanged:
//   const man = await loadMan({ base: './figure/' });              (world/src/figure/man.js)
//   const body = makeBody(GardenCharacter.read(), man.meshes[0].skeleton);
//   man.object.add(body.object); for (const m of man.meshes) m.visible = false;
//   each frame: body.update(dt)          (the lantern hangs straight, wings flutter, eyes blink)
//   body.show(false) hides it all (what it carries rides on the bones, outside body.object)
//   when done:  body.dispose()
//   makeBody(model, skeleton, { fine: 0.5 })   a lighter one, for friends and small pictures
// The character says which figure walks: model.walker === 'self' for this one, anything else for Lumina.
// The choices it understands are in avatar-kinds.js; the character keeps them as `avatar` (ui/character-model.js).
import * as THREE from '../../vendor/three/three.module.js';
import { loft as loftRings, face, round, box, rng } from '../garden/critters.js';
import { calm, glow, V } from './kit.js';
import { DEFAULT_AVATAR, normalizeAvatar, OUTFITS, fromLook } from './avatar-kinds.js';
import { Form, TAU, clamp01, lerp, smooth, bump, shade, blendHex, curve, refine, splineSteps, spacing, mixWeights, tubeGrid, ballGrid, through, wrapSkin, patches, paintOf, canvasOf, textureOf } from './avatar-form.js';
import { EYE, scarfLine, headShape, buildHead, buildHair } from './avatar-head.js';

const clear = (c) => c.slice(0, 7) + '00';

// ---- where the joints are ----------------------------------------------------------------------------------------------
// The starter man's joints in his rest pose, used where a skeleton lacks a bone.
const STARTER = {
  pelvis: [0, 0.9829, -0.0537], spine_01: [0, 1.0955, -0.0258], spine_02: [0, 1.2328, -0.0089], spine_03: [0, 1.3903, -0.0139], neck_01: [0, 1.583, -0.0202], Head: [0, 1.6848, -0.0006],
  clavicle_l: [0.0237, 1.508, 0.0026], upperarm_l: [0.1899, 1.5088, -0.0753], lowerarm_l: [0.4538, 1.5088, -0.0798], hand_l: [0.723, 1.5088, -0.0751],
  thigh_l: [0.113, 0.9994, -0.0038], calf_l: [0.113, 0.5454, -0.007], foot_l: [0.113, 0.0925, -0.0434], ball_l: [0.1159, 0.0262, 0.0893],
};
for (const k of Object.keys(STARTER)) if (k.endsWith('_l')) { const [x, y, z] = STARTER[k]; STARTER[k.slice(0, -1) + 'r'] = [-x, y, z]; }
/** Each bone's place in the pose the body is bound in (from the skeleton's inverse bind matrices). */
function jointsOf(skeleton) {
  const J = {}, m = new THREE.Matrix4();
  for (const [k, p] of Object.entries(STARTER)) J[k] = V(...p);
  skeleton?.bones.forEach((b, i) => { m.copy(skeleton.boneInverses[i]).invert(); J[b.name] = V().setFromMatrixPosition(m); });
  return J;
}


// ---- paint -------------------------------------------------------------------------------------------------------------
/** A brush for one panel of a skin, in the figure's own metres (across, up). */
function brush(g, x0, w, h, a0, a1, y0, y1) {
  const s = w / (a1 - a0), sy = h / (y1 - y0), X = (a) => x0 + (a - a0) * s, Y = (y) => h - (y - y0) * sy;
  const b = {
    X, Y, sx: s, sy,
    fill(c) { g.fillStyle = c; g.fillRect(x0, 0, w, h); },
    rect(aa, ya, ab, yb, c) { g.fillStyle = c; g.fillRect(X(Math.min(aa, ab)), Y(Math.max(ya, yb)), Math.abs(ab - aa) * s, Math.abs(yb - ya) * sy); },
    blob(a, y, ra, ry, c, soft = 0.7) {
      const rx = Math.max(1, ra * s); g.save(); g.translate(X(a), Y(y)); g.scale(1, Math.max(0.05, (ry * sy) / rx));
      const k = g.createRadialGradient(0, 0, rx * (1 - soft), 0, 0, rx); k.addColorStop(0, c); k.addColorStop(1, clear(c));
      g.fillStyle = k; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
    },
    oval(a, y, ra, ry, c, turn = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(X(a), Y(y), Math.max(0.6, ra * s), Math.max(0.6, ry * sy), turn, 0, TAU); g.fill(); },
    dot(a, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(X(a), Y(y), Math.max(0.7, r * s), 0, TAU); g.fill(); },
    /** Colour coming in from one height to another, and solid past it. */
    fade(yFrom, yTo, c) {
      const k = g.createLinearGradient(0, Y(yFrom), 0, Y(yTo)); k.addColorStop(0, clear(c)); k.addColorStop(1, c); g.fillStyle = k;
      g.fillRect(x0, Math.min(Y(yFrom), Y(yTo)), w, Math.abs(Y(yTo) - Y(yFrom)) + 1); g.fillStyle = c;
      if (yTo < yFrom) g.fillRect(x0, Y(yTo), w, h - Y(yTo)); else g.fillRect(x0, 0, w, Y(yTo));
    },
    line(aa, ya, ab, yb, c, wide = 0.006) { g.strokeStyle = c; g.lineWidth = Math.max(1, wide * s); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(aa), Y(ya)); g.lineTo(X(ab), Y(yb)); g.stroke(); },
    curve(pts, c, wide = 0.006) { g.strokeStyle = c; g.lineWidth = Math.max(1, wide * s); g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, y], i) => (i ? g.lineTo(X(a), Y(y)) : g.moveTo(X(a), Y(y)))); g.stroke(); },
    poly(pts, c) { g.fillStyle = c; g.beginPath(); pts.forEach(([a, y], i) => (i ? g.lineTo(X(a), Y(y)) : g.moveTo(X(a), Y(y)))); g.closePath(); g.fill(); },
    strokes(seed, n, light, dark, alpha = 0.14, len = 0.04, lean = 0.2, up = false) {
      const r = rng(seed); g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * w, y = r() * h, a = (up ? Math.PI / 2 : 0) + (r() - 0.5) * 2 * lean * Math.PI, l = len * s * (0.5 + r());
        g.globalAlpha = alpha * (0.5 + r()); g.strokeStyle = r() < 0.5 ? light : dark; g.lineWidth = 1 + r() * 1.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      g.globalAlpha = 1;
    },
    /** One small stitched figure of a pattern (a band of them runs along a hem). */
    glyph(kind, a, y, r, c) {
      const P = (u, v) => [a + u * r, y + v * r];
      if (kind === 'leaves' || kind === 'vines') { b.poly([P(-1, 0), P(0, 0.55), P(1, 0), P(0, -0.55)], c); if (kind === 'vines') b.line(a - r * 1.6, y - r * 0.2, a + r * 1.6, y + r * 0.2, c, r * 0.18); }
      else if (kind === 'moons') { b.dot(a, y, r * 0.9, c); g.globalCompositeOperation = 'destination-out'; b.dot(a + r * 0.45, y + r * 0.15, r * 0.8, '#000'); g.globalCompositeOperation = 'source-over'; }
      else if (kind === 'suns') { b.dot(a, y, r * 0.5, c); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; b.line(a + Math.cos(t) * r * 0.7, y + Math.sin(t) * r * 0.7, a + Math.cos(t) * r * 1.1, y + Math.sin(t) * r * 1.1, c, r * 0.18); } }
      else if (kind === 'stars') { const p = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU + Math.PI / 2, k = i % 2 ? 0.42 : 1; p.push(P(Math.cos(t) * k, Math.sin(t) * k)); } b.poly(p, c); }
      else if (kind === 'waves' || kind === 'ripples') { const p = []; for (let i = 0; i <= 8; i++) p.push(P(-1.2 + i * 0.3, Math.sin(i * 0.8) * 0.35)); b.curve(p, c, r * 0.22); if (kind === 'ripples') b.curve(p.map(([u, v]) => [u, v - r * 0.6]), c, r * 0.14); }
      else if (kind === 'keys') { b.dot(a - r * 0.5, y, r * 0.38, c); b.line(a - r * 0.2, y, a + r, y, c, r * 0.22); b.line(a + r * 0.75, y, a + r * 0.75, y - r * 0.4, c, r * 0.2); }
      else if (kind === 'meander') b.curve([P(-1, -0.6), P(-1, 0.6), P(0.2, 0.6), P(0.2, -0.2), P(-0.4, -0.2)], c, r * 0.2);
      else if (kind === 'petals') { for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU; b.oval(a + Math.cos(t) * r * 0.45, y + Math.sin(t) * r * 0.45, r * 0.35, r * 0.22, c, -t); } }
      else if (kind === 'lines') { b.line(a - r, y + r * 0.3, a + r, y + r * 0.3, c, r * 0.16); b.line(a - r, y - r * 0.3, a + r, y - r * 0.3, c, r * 0.16); }
      else b.dot(a, y, r * 0.35, c);
    },
    band(kind, aFrom, aTo, y, r, c, step = 2.6) { if (!kind) return; for (let a = aFrom + r; a <= aTo - r * 0.5; a += r * step) b.glyph(kind, a, y, r, c); },
  };
  return b;
}


// ---- weights -----------------------------------------------------------------------------------------------------------
/** Points follow bones: p.w = [[bone, weight], ...]. */
const follow = (pts, w) => { for (const p of pts) if (!p.w) p.w = typeof w === 'function' ? w(p) : w; return pts; };
const two = (a, b, t) => (t <= 0.02 ? [[a, 1]] : t >= 0.98 ? [[b, 1]] : [[a, 1 - t], [b, t]]);
/** Up the spine: which bones a point at height y belongs to. */
function spineWeight(J) {
  const levels = [['pelvis', J.pelvis.y], ['spine_01', J.spine_01.y], ['spine_02', J.spine_02.y], ['spine_03', J.spine_03.y], ['neck_01', J.neck_01.y], ['Head', J.Head.y]];
  return (p) => {
    const y = p[1], x = p[0], s = x >= 0 ? 'l' : 'r';
    let w = [['pelvis', 1]];
    if (y >= levels[5][1]) w = [['Head', 1]];
    else for (let i = 0; i < 5; i++) if (y >= levels[i][1] && y < levels[i + 1][1]) w = two(levels[i][0], levels[i + 1][0], smooth(0, 1, (y - levels[i][1]) / (levels[i + 1][1] - levels[i][1])));
    // the shoulders go with the collarbones, the bottom of the hips a little with the thighs
    const sh = y > J.spine_03.y + 0.02 ? clamp01((Math.abs(x) - 0.09) / 0.1) * 0.7 : 0;
    if (sh > 0) w = [...w.map(([b, k]) => [b, k * (1 - sh)]), ['clavicle_' + s, sh]];
    const hip = y < J.thigh_l.y + 0.02 ? clamp01((Math.abs(x) - 0.03) / 0.08) * smooth(J.thigh_l.y + 0.02, J.thigh_l.y - 0.1, y) * 0.6 : 0;
    if (hip > 0) w = [...w.map(([b, k]) => [b, k * (1 - hip)]), ['thigh_' + s, hip]];
    return w;
  };
}


// ---- shapes ------------------------------------------------------------------------------------------------------------
const tri = (out, a, b, c) => out.push(a, b, c);
/** loft() from critters.js, where a ring may also be a single point (a tip). */
const loft = (out, rings, ends) => { const n = Math.max(...rings.map((r) => r.length)); loftRings(out, rings.map((r) => (r.length === 1 ? Array(n).fill(r[0]) : r)), ends); };
/** A little pyramid from `at` along `dir`. pt makes each point (to pin its colour). */
function spike(out, at, dir, len, r, pt = (x, y, z) => [x, y, z], sides = 3) {
  const d = V(...dir).normalize(), s = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), u = V().crossVectors(d, s);
  const ring = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU, p = V(...at).addScaledVector(s, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r); return pt(p.x, p.y, p.z); });
  const t = V(...at).addScaledVector(d, len), tip = pt(t.x, t.y, t.z);
  for (let i = 0; i < sides; i++) tri(out, ring[i], ring[(i + 1) % sides], tip);
  return [...ring, tip];
}

// ---- the body ----------------------------------------------------------------------------------------------------------
const BUILD = {
  slender: { t: 0.87, l: 0.84, b: 0.88, h: 0.92, s: 0.94 }, balanced: { t: 0.97, l: 0.96, b: 0.97, h: 1, s: 0.99 },
  sturdy: { t: 1.13, l: 1.12, b: 1.05, h: 1.05, s: 1.1 }, soft: { t: 1.08, l: 1.14, b: 1.28, h: 1.17, s: 1.01 },
};
const HEMS = { hip: 0.9, thigh: 0.72, knee: 0.5, calf: 0.27, floor: 0.05 };

/** Every part of the figure: [Form, or { form, cloth }] to be skinned, and [{ bone, object, upright, flutter }] to ride on bones. */
function design(a, J, fine = 1) {
  const o = OUTFITS.find((x) => x.id === a.outfit) ?? OUTFITS[0], F = BUILD[a.build] ?? BUILD.balanced, full = a.chest === 'full';
  const C = { main: a.main, second: a.second, trim: a.trim }, col = (k, d = a.main) => (k && k.startsWith('#') ? k : C[k] ?? d);
  const parts = [], rides = [], sw = spineWeight(J);
  const top = col(o.top), sleeve = col(o.sleeveColor), legC = col(o.legColor, a.second), feetC = col(o.feetColor, '#4a3020'), motif = a.pattern && a.pattern !== 'own' ? (a.pattern === 'none' ? '' : a.pattern) : o.motif;
  const skinC = a.skin, skinD = blendHex(shade(a.skin, -0.2), '#8a3020', 0.12), skinL = shade(a.skin, 0.12);
  const cloakC = col(o.cloak);
  const HY = J.Head.y, hip = J.thigh_l, knee = J.calf_l.y, ankle = J.foot_l.y, waistY = J.spine_01.y + 0.03, sk = o.skirt;
  const hemY = sk ? HEMS[sk.len] ?? 0.5 : null, px = (n) => Math.round(n * (fine < 1 ? 0.5 : 1));
  const inked = { roughness: 0.86 }, H = headShape(a, HY);

  // the plain things: straps, belts, collars, shoes, buckles
  const G = patches({ gold: ['#e2b84a', 0.05], silver: '#d8dce6', wood: '#8a5a32', dark: '#4a3020', leaf: '#5f9a4a', leaf2: '#8ab85a', pink: '#f0a0b8', violet: '#a77bd0', white: '#fbf6e8', yellow: '#f6d24a',
    straw: ['#e2c27a', 0.2], cloak: cloakC, main: a.main, second: a.second, trim: a.trim, mainD: shade(a.main, -0.25), scarf: [a.scarf || a.second, 0.16], scarfD: [shade(a.scarf || a.second, -0.14), 0.16], paper: '#f2e8d0', leather: '#7a4a2a', iron: '#3a3a40', cup: ['#f6f0e6', 0], tea: ['#9a5a2a', 0], antler: '#e8dcc4', ink: '#2a1a14',
    top, legs: legC, legsD: shade(legC, -0.14), feet: feetC, feetL: shade(feetC, 0.16), sole: shade(feetC, -0.45), apron: '#f2ead8', apronD: '#e2d6bc', belt: o.belt === 'sash' ? col('trim') : col(o.belt || 'trim'), beltD: shade(o.belt === 'sash' ? col('trim') : col(o.belt || 'trim'), -0.16), skin: [skinC, 0], leafD: '#3f7034' }, brush, inked);
  const worn = new Form('worn', G), patch = (k, su = 1, sv = 1) => (p, r, c, u, v) => G.at(k, u * su, v * sv);

  // ---- the trunk, from the hips to the neck: [height, half width, half depth, middle]
  const torso = [
    [hip.y - 0.1, 0.095 * F.h, 0.075, -0.03], [hip.y + 0.01, 0.165 * F.h, 0.106 * Math.max(1, F.b * 0.92), -0.035], [J.spine_01.y, 0.142 * F.h, 0.098 * F.b, -0.022],
    [(J.spine_01.y + J.spine_02.y) / 2, 0.136 * F.t * Math.max(1, F.b * 0.97), 0.098 * F.b, -0.008], [J.spine_02.y, 0.148 * F.t, (full ? 0.11 : 0.104) * Math.max(F.t, F.b * 0.95), full ? 0.01 : 0],
    [1.32, 0.166 * F.t, (full ? 0.129 : 0.114) * F.t, full ? 0.018 : 0.006], [J.spine_03.y, 0.179 * F.t * F.s, (full ? 0.116 : 0.108) * F.t, full ? 0.004 : -0.006],
    [1.46, 0.178 * F.s, 0.098, -0.022], [J.upperarm_l.y + 0.018, 0.18 * F.s, 0.08, -0.038], [1.547, 0.142 * F.s, 0.071, -0.04], [1.565, 0.101 * F.s, 0.064, -0.038], [J.neck_01.y + 0.004, 0.069 * F.t, 0.059, -0.032],
    [J.neck_01.y + 0.03, 0.054, 0.053, -0.023], [HY - 0.01, 0.0495, 0.051, -0.01],
  ];
  const torsoCurve = curve(torso), torsoAt = (y) => { const [rx, rz, zc] = torsoCurve(y); return { rx, rz, zc }; };
  // What hangs from the head (hair, a beard) lies on the figure and never in it. These are what it lies on: the trunk,
  // the tops of the arms as they hang, and whatever is worn round the neck and shoulders. Each says the round it fills
  // at a height ({ rx, rz, zc }: half its width, half its depth and its middle; rzF where the front is deeper or
  // shallower than the back; back: true where there is only a back to it), or nothing at that height.
  const U0 = J.upperarm_l, UX = Math.abs(U0.x), NY = J.neck_01.y;
  const rowsAt = (rows, more) => (y) => {
    if (y > rows[0][0] || y < rows.at(-1)[0]) return null;
    let i = 0; while (i < rows.length - 2 && rows[i + 1][0] > y) i++;
    const A = rows[i], B = rows[i + 1], t = clamp01((A[0] - y) / (A[0] - B[0]));
    return { rx: lerp(A[1], B[1], t), rz: lerp(A[2], B[2], t), zc: lerp(A[3], B[3], t), rzF: lerp(A[4] ?? A[2], B[4] ?? B[2], t), ...more };
  };
  // a capelet's rounds, as it lies when the arms hang: [height, half width, back, middle, front]
  // (the ring over the tops of the shoulders is as wide as the trunk is just under it, where the shoulders are widest)
  const mantleRow = (y, like = y) => { const t = torsoAt(like), zc = -0.03; return [y, t.rx + 0.03, zc - (t.zc - t.rz) + 0.035, zc, t.zc + t.rz + 0.045 - zc]; };
  const MANTLE = o.mantle ? [[NY - 0.005, 0.072, 0.068, -0.03, 0.068], mantleRow(U0.y + Math.max(0.044, 0.05 * F.l * F.s), U0.y + 0.028), mantleRow(U0.y - 0.015), mantleRow(U0.y - 0.1)] : null;
  const cloakShape = [[NY - 0.02, 0.1, 0.09, -0.03], [U0.y - 0.02, 0.2 * F.s, 0.125 * F.t, -0.035], [1.2, 0.24 * F.s, 0.17, -0.05], [0.85, 0.27 * F.s, 0.21, -0.07], [0.5, 0.3 * F.s, 0.23, -0.09]];
  const solids = [
    (y) => (y > hip.y - 0.1 ? torsoAt(Math.min(y, HY - 0.01)) : null),
    (y) => { const t = (y - U0.y) / (0.068 * F.l); return t < 1 && t > -4 ? { rx: UX + 0.064 * F.l * F.s, rz: 0.07 * F.l * (t > 0 ? Math.sqrt(1 - t * t) : 1), zc: U0.z + 0.022 } : null; },
  ];
  if (MANTLE) solids.push(rowsAt([...MANTLE, [MANTLE[3][0] - 0.04, ...MANTLE[3].slice(1)]].map(([y, rx, rz, zc, rzF], i) => [y, i ? Math.max(rx, UX + 0.05 + Math.min(i, 3) * 0.035) : rx, i > 1 ? Math.max(rz, 0.135) : rz, zc, rzF])));
  if (o.mantle && o.neck === 'high') solids.push(rowsAt([[NY + 0.1, 0.11, 0.11, -0.03], [NY + 0.06, 0.09, 0.088, -0.03], [NY - 0.01, 0.07, 0.066, -0.03]], { back: true }));
  if (a.back === 'cloak') solids.push(rowsAt(cloakShape, { back: true }), rowsAt([[NY + 0.06, 0.124, 0.14, -0.04], [NY + 0.03, 0.112, 0.12, -0.04], [NY - 0.03, 0.1, 0.1, -0.04]], { back: true }));
  if (a.scarf) solids.push(rowsAt([[NY + 0.045, 0.084, 0.076, -0.025], [NY + 0.01, 0.097, 0.088, -0.025], [NY - 0.025, 0.084, 0.076, -0.025]]));
  /** Moves a point that hangs below the chin out of whatever it would lie in: back if it is behind, forward if in front. */
  const settle = (p, m = 0.014) => {
    if (p[1] > HY - 0.035) return p;
    for (const at of solids) {
      const e = at(p[1]); if (!e) continue;
      const front = p[2] > e.zc; if (front && e.back) continue;
      const u = p[0] / (e.rx + m); if (Math.abs(u) >= 1) continue;
      const d = ((front ? e.rzF ?? e.rz : e.rz) + m) * Math.sqrt(1 - u * u);
      if (front ? p[2] < e.zc + d : p[2] > e.zc - d) p[2] = front ? e.zc + d : e.zc - d;
    }
    return p;
  };
  /** How far back the figure goes at a height, down its middle. */
  const backAt = (y) => Math.min(-0.09, ...solids.map((at) => { const e = at(y); return e ? e.zc - e.rz : 0; }));

  /** A point of the trunk: an round from the front, y up, off out from it. It follows what the trunk follows there. */
  const onTorso = (an, y, off = 0) => {
    const { rx, rz, zc } = torsoAt(y), s = Math.sin(an), c = Math.cos(an), pw = lerp(2.3, 2, smooth(1.52, 1.6, y)), r = Math.pow(Math.pow(Math.abs(s) / rx, pw) + Math.pow(Math.abs(c) / rz, pw), -1 / pw), p = [s * r, y, zc + c * r], ax = Math.abs(p[0]);
    let d = off;
    if (c > 0) { d += (full ? 0.013 : 0.0045) * bump((ax - 0.066) / 0.05) * bump((y - (full ? 1.325 : 1.365)) / 0.05) * c; if (y > 1.5) d += 0.0035 * bump((y - 1.545 - ax * 0.12) / 0.009) * smooth(0.012, 0.04, ax) * smooth(0.14, 0.1, ax); }
    else d -= 0.005 * bump(p[0] / 0.022) * smooth(0.98, 1.08, y) * smooth(1.52, 1.42, y);
    p[0] += s * d; p[2] += c * d; p.an = an; p.w = sw(p); return p;
  };
  const fold = (an, y) => 0.0028 * bump((y - waistY - 0.035) / 0.05) * Math.sin(an * 9 + y * 60) + 0.002 * bump((y - 1.42) / 0.05) * Math.sin(an * 14 - y * 44) * smooth(0.6, 1.3, Math.abs(Math.sin(an)) * 1.4);
  const round2 = (n) => Array.from({ length: n }, (_, i) => Math.PI + (i / n) * TAU);          // (a sheet begins at the back, where its seam is)
  const TR = 0.15, tx = (x) => TR * Math.atan2(x, 0.112);
  {
    const ys = []; for (let y = torso[0][0]; y < 1.5; y += 0.024 / Math.sqrt(fine)) ys.push(y); for (let y = 1.5; y < 1.6; y += 0.0085 / fine) ys.push(y); ys.push(1.605, 1.63, HY - 0.012);
    const fig = wrapSkin({ R: TR, y: [0.85, 1.72], size: [px(1024), px(1024)] }, brush, paintTorso, { roughness: 0.8 }), T = new Form('torso', fig);
    T.sheet(ys.map((y) => round2(Math.round(52 * fine)).map((an) => onTorso(an, y, y < 1.52 ? fold(an, y) : 0))), { uv: (p, r, c, u) => [u, fig.up(p[1])] });
    parts.push(T);
  }
  function paintTorso(b, half) {
    b.fill(skinC);
    const L = J.spine_01.y, bare = o.sleeve === 'none', neckTop = { high: 1.64, round: 1.578, v: 1.578, scoop: 1.57, wrap: 1.58 }[o.neck] ?? 1.575, backX = (x) => (x >= 0 ? half - tx(x) : -half - tx(x)), dim = shade(top, -0.3);
    b.blob(0, 1.6, 0.13, 0.05, skinD + '88', 1); for (const s of [-1, 1]) { b.line(s * 0.02, 1.553, s * 0.105, 1.57, skinD + '66', 0.007); b.line(s * 0.02, 1.56, s * 0.1, 1.577, skinL + '88', 0.006); }
    b.rect(-1, 0.8, 1, neckTop, top);
    b.strokes(70, 420, shade(top, 0.16), shade(top, -0.2), 0.13, 0.06, 0.1, true);
    for (let i = 0; i < 26; i++) { const x = -half + ((i + 0.5) / 26) * half * 2, k = (i * 7) % 5; b.line(x, waistY + 0.01, x + (i % 2 ? 0.014 : -0.012), waistY + 0.05 + k * 0.013, dim + '40', 0.006); }
    for (const s of [-1, 1]) { b.blob(s * TR * 1.45, 1.4, 0.05, 0.09, dim + '70', 1); b.blob(s * tx(0.066), full ? 1.27 : 1.31, 0.05, 0.022, dim + (full ? '60' : '30'), 1); b.blob(s * tx(0.05), 1.42, 0.05, 0.05, shade(top, 0.2) + '40', 1); }
    b.blob(half, 1.3, 0.03, 0.16, dim + '45', 1); b.blob(-half, 1.3, 0.03, 0.16, dim + '45', 1);
    const trim = col('trim'), edge = (pts, c = trim, wide = 0.009) => { b.curve(pts.map(([x, y]) => [x, y - 0.004]), dim + '90', wide); b.curve(pts, c, wide); b.curve(pts.map(([x, y]) => [x, y + 0.0018]), shade(c, 0.3) + '90', wide * 0.25); };
    const arc = (x0, y0, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [t * x0, y1 + (y0 - y1) * Math.pow(Math.abs(t), 2.2)]; });
    const nt = neckTop - 0.001, round = (x0, x1 = -x0) => { if (o.neck !== 'high') { edge([[x0, nt], [(x0 + half) / 2, nt], [half, nt]]); edge([[x1, nt], [(x1 - half) / 2, nt], [-half, nt]]); } };   // (its edge goes on round the back of the neck)
    if (o.neck === 'v' || o.neck === 'wrap') { const d = o.neck === 'v' ? 1.452 : 1.468; b.poly([[-0.092, 1.6], [0.092, 1.6], [0, d]], skinC); round(0.08); b.blob(0, 1.53, 0.05, 0.05, skinD + '50', 1); if (o.neck === 'v') edge([[-0.08, nt], [0, d], [0.08, nt]]); else { edge([[0.08, nt], [0.0, d], [-0.13, 1.2], [-0.16, waistY]], trim, 0.013); edge([[-0.08, nt], [0.004, d]], trim, 0.013); } }
    if (o.neck === 'scoop') { b.poly([...arc(0.112, 1.6, 1.492), [0.112, 1.62], [-0.112, 1.62]], skinC); round(0.105); b.blob(0, 1.545, 0.07, 0.03, skinD + '40', 1); edge(arc(0.105, nt, 1.492)); }
    if (o.neck === 'round') { b.poly([...arc(0.095, 1.592, 1.546), [0.095, 1.62], [-0.095, 1.62]], skinC); round(0.09); edge(arc(0.09, nt, 1.546)); }
    if (bare) for (const s of [-1, 1]) { b.oval(s * TR * 1.5, 1.53, 0.085, 0.118, skinC); b.blob(s * TR * 1.5, 1.44, 0.05, 0.03, skinD + '70', 1); const q = Array.from({ length: 21 }, (_, i) => { const t = lerp(-1.62, 1.62, i / 20); return [s * TR * 1.5 + Math.sin(t) * 0.085, 1.53 - Math.cos(t) * 0.118]; }); edge(q); }
    if (!sk || sk.len === 'hip') { b.rect(-1, 0.8, 1, L + 0.012, legC); b.strokes(71, 160, shade(legC, 0.14), shade(legC, -0.2), 0.12, 0.05, 0.1, true); b.line(0, 0.86, 0, L, shade(legC, -0.3), 0.004); for (const s of [-1, 1]) b.curve([[s * 0.09, L], [s * 0.125, 1.03], [s * 0.17, 1.02]], shade(legC, -0.32), 0.004); }
    if (o.vest === 'laced') for (let i = 0; i < 5; i++) b.dot(0, 1.5 + i * 0.013, 0.003, shade(top, -0.35));
    if (motif && !o.vest && !o.apron) b.band(motif, -half, half - 0.02, L + 0.112, 0.0135, trim, 2.9);
    if (o.belt || sk) b.fade(L + 0.095, L + 0.05, dim + '90');
  }

  // ---- the arms, held out in the T they are bound in. They grow out of the trunk: the first ring of each lies on it
  {
    const l = F.l, ux = Math.abs(J.upperarm_l.x), ex = Math.abs(J.lowerarm_l.x), wx = Math.abs(J.hand_l.x), n = Math.max(10, Math.round(16 * fine)), end = { long: wx - 0.008, wide: ex + 0.05, short: ux + 0.135, none: 0 }[o.sleeve] ?? wx;
    const fig = (() => { // (half the picture is what is worn on the arm, the other half the skin)
      const c = canvasOf(px(768), px(512)), g = c.getContext('2d'), h2 = c.height / 2, X0 = 0.08, X1 = 0.96, A = brush(g, 0, c.width, h2, X0, X1, 0, 1), dim = shade(sleeve, -0.3), trim = col('trim');
      g.save(); g.beginPath(); g.rect(0, 0, c.width, h2); g.clip(); A.fill(sleeve); A.strokes(31, 200, shade(sleeve, 0.16), shade(sleeve, -0.22), 0.14, 0.05, 0.06);
      for (const [x, w] of [[ux + 0.05, 0.02], [ex, 0.035], [ex + 0.02, 0.02], [end - 0.05, 0.02]]) for (let i = 0; i < 7; i++) A.line(x + ((i * 37) % 11) * 0.003 - w, i / 7, x + w * 0.4, i / 7 + 0.1, dim + '55', 0.0045);
      if (o.sleeve === 'long' || o.sleeve === 'short') { A.rect(end - 0.03, 0, end + 0.05, 1, trim); A.line(end - 0.031, 0, end - 0.031, 1, dim, 0.003); A.line(end - 0.022, 0, end - 0.022, 1, shade(trim, -0.2), 0.0016); if (o.sleeve === 'long' && motif) for (let i = 0; i < 6; i++) A.glyph(motif, end - 0.05, (i + 0.5) / 6, 0.011, trim); }
      g.restore(); g.save(); g.translate(0, h2); g.beginPath(); g.rect(0, 0, c.width, h2); g.clip(); A.fill(skinC); A.strokes(33, 60, skinL, blendHex(skinC, '#c4513a', 0.25), 0.07, 0.06, 0.1);
      A.blob(ex, 0.75, 0.03, 0.2, blendHex(skinC, '#c4513a', 0.3) + '55', 1); A.fade2?.(); const q = g.createLinearGradient(A.X(wx + 0.06), 0, A.X(wx + 0.19), 0); q.addColorStop(0, clear(blendHex(skinC, '#d8604a', 0.24))); q.addColorStop(1, blendHex(skinC, '#d8604a', 0.24)); g.fillStyle = q; g.fillRect(A.X(wx + 0.06), 0, c.width, h2);
      g.restore();
      return { material: paintOf(textureOf(c), { roughness: 0.78 }), at: (x, v, skin) => [clamp01((Math.abs(x) - X0) / (X1 - X0)), skin ? lerp(0.02, 0.48, v) : lerp(0.52, 0.98, v)] };
    })();
    const T = new Form('arms', fig), fi = Math.max(5, Math.round(8 * fine));
    for (const k of [1, -1]) {
      const s = k > 0 ? 'l' : 'r', U = J['upperarm_' + s], hand = [['hand_' + s, 1]], low = [['lowerarm_' + s, 1]], up = [['upperarm_' + s, 1]], shoulder = [['clavicle_' + s, 0.5], ['upperarm_' + s, 0.5]], zE = J.lowerarm_l.z, zW = J.hand_l.z;
      const rx = (x, y, z, ry, rz, w) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU; return Object.assign([k * x, y + Math.cos(an) * ry, z + Math.sin(an) * rz], { w }); });
      const seat = Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU, p = onTorso(Math.PI / 2 + 0.2 - Math.sin(an) * 0.52, 1.4775 + Math.cos(an) * 0.06, 0.0005); p[0] *= k; p.w = p.w.map(([b, v]) => [k < 0 ? b.replace(/_l$/, '_r') : b, v]); return p; });
      const zAt = (x) => (x < ex ? lerp(U.z, zE, (x - ux) / (ex - ux)) : lerp(zE, zW, (x - ex) / (wx - ex)));
      // [along, half height, half depth, down, what it follows]
      const limb = [
        [ux + 0.004, 0.0485 * l * F.s, 0.0545 * l, -0.0145, shoulder], [ux + 0.045, 0.0505 * l * F.s, 0.0525 * l, -0.0075, mixWeights([[shoulder, 0.35], [up, 0.65]])], [ux + 0.1, 0.0475 * l, 0.0475 * l, 0, up], [ux + 0.17, 0.0445 * l, 0.045 * l, 0, up],
        [ex - 0.045, 0.0395 * l, 0.0405 * l, 0, mixWeights([[up, 0.88], [low, 0.12]])], [ex, 0.0385 * l, 0.0395 * l, 0, mixWeights([[up, 0.5], [low, 0.5]])], [ex + 0.045, 0.0415 * l, 0.041 * l, 0, mixWeights([[up, 0.1], [low, 0.9]])], [ex + 0.1, 0.04 * l, 0.0395 * l, 0, low],
        [wx - 0.09, 0.0325 * l, 0.034 * l, 0, low], [wx - 0.035, 0.0265 * lerp(1, l, 0.6), 0.0305 * lerp(1, l, 0.6), 0, mixWeights([[low, 0.85], [hand, 0.15]])],
      ];
      const palm = [[wx + 0.002, 0.0235, 0.0295, 0, -0.0755, mixWeights([[low, 0.4], [hand, 0.6]])], [wx + 0.03, 0.0215, 0.0345, 0, -0.0755, hand], [wx + 0.062, 0.0195, 0.0405, 0, -0.0765, hand], [wx + 0.09, 0.0165, 0.042, 0, -0.0775, hand], [wx + 0.108, 0.0128, 0.0405, -0.001, -0.0785, hand], [wx + 0.116, 0.006, 0.034, -0.001, -0.0785, hand], [wx + 0.117, 0.0005, 0.02, -0.001, -0.0785, hand]];
      const from = o.sleeve === 'none' ? -1 : limb.findIndex(([x]) => x > end - 0.1);
      const flesh = [...(from < 0 ? [seat] : []), ...limb.slice(Math.max(0, from < 0 ? 0 : Math.min(from, limb.length - 1))).map(([x, ry, rz, dy, w]) => rx(x, U.y + dy, zAt(x), ry, rz, w)), ...palm.map(([x, ry, rz, dy, z, w]) => rx(x, U.y - 0.004 + dy, z, ry, rz, w).map((p, i) => { const an = (i / n) * TAU, q = Math.pow(Math.abs(Math.cos(an)), 1.25) * Math.sign(Math.cos(an)); p[1] = U.y - 0.004 + dy + q * ry; return p; }))];
      const skinned = refine(flesh, { rows: fine < 1 ? 2 : 3, cols: 1 });
      T.sheet(skinned, { uv: (p, r, c, u) => fig.at(p[0], u, true) });
      // fingers, each on its own three bones, and a thumb
      for (const [name, r0, r1] of [['index', 0.0098, 0.0078], ['middle', 0.0102, 0.008], ['ring', 0.0098, 0.0076], ['pinky', 0.0086, 0.0066], ['thumb', 0.0132, 0.0092]]) {
        const j = [1, 2, 3].map((i) => J[`${name}_0${i}_${s}`]), leaf = J[`${name}_04_leaf_${s}`]; if (j.some((q) => !q) || !leaf) continue;
        const B = [1, 2, 3].map((i) => [[`${name}_0${i}_${s}`, 1]]), P0 = [...j, leaf].map((q) => [q.x, q.y - (name === 'thumb' ? 0.002 : 0.004), q.z]), d0 = [0, 1, 2].map((q) => P0[1][q] - P0[0][q]), dl = Math.hypot(...d0), start = P0[0].map((v, q) => v - (d0[q] / dl) * (name === 'thumb' ? 0.026 : 0.02));
        const mid = (p, q, t = 0.5) => p.map((v, i) => lerp(v, q[i], t)), long = Math.hypot(...[0, 1, 2].map((q) => P0[3][q] - P0[2][q])), tip = (t) => mid(P0[2], P0[3], t);
        const line = [[start, hand, name === 'thumb' ? r0 * 1.25 : r0 * 0.95], [P0[0], mixWeights([[hand, 0.5], [B[0], 0.5]]), r0], [mid(P0[0], P0[1]), B[0], r0 * 0.97], [P0[1], mixWeights([[B[0], 0.5], [B[1], 0.5]]), lerp(r0, r1, 0.35)], [mid(P0[1], P0[2]), B[1], lerp(r0, r1, 0.55)], [P0[2], mixWeights([[B[1], 0.5], [B[2], 0.5]]), lerp(r0, r1, 0.7)], [tip(0.5), B[2], r1 * 1.03], [tip(0.82), B[2], r1 * 0.85], [tip(0.96), B[2], r1 * 0.5], [tip(1), B[2], r1 * 0.06]];
        const g2 = tubeGrid(line.map(([p]) => p), (t, i) => [line[i][2], line[i][2] * 0.94], () => (name === 'thumb' ? [0, 0.7, 0.7 * 1] : [0, 1, 0]), fi); g2.forEach((ring, i) => ring.forEach((p) => { p.w = line[i][1]; }));
        T.sheet(g2, { uv: (p, r, c, u, v) => fig.at(lerp(wx + 0.08, wx + 0.2, v), u, true) });
      }
      // the sleeve: over the arm with some room, gathered a little at the elbow, turned in at its hem
      if (o.sleeve !== 'none') {
        const room = (x) => (o.sleeve === 'short' ? 0.004 + 0.015 * smooth(ux + 0.03, end, x) : o.sleeve === 'wide' ? 0.0045 : 0.0055 + 0.0065 * bump((x - ex) / 0.07) + 0.0055 * bump((x - (end - 0.075)) / 0.05) - 0.0008);
        const xs = limb.filter(([x]) => x < end - 0.03), at = curve(limb.map(([x, ry, rz, dy]) => [x, ry, rz, dy])), wAt = (x) => { let i = 0; while (i < limb.length - 2 && limb[i + 1][0] < x) i++; const t = clamp01((x - limb[i][0]) / (limb[i + 1][0] - limb[i][0])); return mixWeights([[limb[i][4], 1 - t], [limb[i + 1][4], t]]); };
        const ring = (x, more = 0) => { const [ry, rz, dy] = at(x), q = room(x) + more; return rx(x, U.y + dy, zAt(x), ry + q, rz + q, wAt(x)); };
        const cuff = o.sleeve === 'long' ? [ring(end - 0.036, -0.002), ring(end - 0.03, 0.0035), ring(end - 0.004, 0.004), ring(end, 0.001), ring(end - 0.004, -0.003), ring(end - 0.03, -0.004)] : [ring(end - 0.03, 0), ring(end - 0.003, 0.001), ring(end, -0.001), ring(end - 0.004, -0.004), ring(end - 0.04, -0.008)];
        const S = refine([seat, ...xs.map(([x]) => ring(x)), ...cuff], { rows: fine < 1 ? 2 : 4, cols: 1 });
        for (const row of S) row.forEach((p, i) => { const x = Math.abs(p[0]), an = (i / n) * TAU, f = (0.0034 * bump((x - ex) / 0.05) + 0.0028 * bump((x - end + 0.08) / 0.035) * (o.sleeve === 'long' ? 1 : 0) + 0.002 * bump((x - ux - 0.06) / 0.04)) * Math.sin(x * 170 + Math.sin(an + k) * 2.4); p[1] += Math.cos(an) * f; p[2] += Math.sin(an) * f; });
        T.sheet(S, { uv: (p, r, c, u) => fig.at(p[0], u, false) });
      }
    }
    parts.push(T);
    // a wide sleeve opens like a bell from the elbow. Held out like this its under side is the side that lies against
    // the body once the arm hangs, so it is cut close there and wide to the front, the back and the outside
    if (o.sleeve === 'wide') {
      const c = canvasOf(px(512), px(256)), g = c.getContext('2d'), b = brush(g, 0, c.width, c.height, 0, 1, 0, 1), trim = col('trim'), B = new Form('bells', { material: paintOf(textureOf(c), inked) });
      b.fill(sleeve); b.strokes(37, 160, shade(sleeve, 0.16), shade(sleeve, -0.22), 0.13, 0.08, 0.06, true); for (let i = 0; i < 14; i++) b.line(i / 14, 0, i / 14 + 0.01, 0.75, shade(sleeve, -0.3) + '50', 0.012);
      b.rect(0, 0, 1, 0.1, trim); b.rect(0, 0.13, 1, 0.145, trim); g.save(); g.scale(1, 1); for (let i = 0; i < 9; i++) if (motif) { g.save(); g.translate(b.X((i + 0.5) / 9), b.Y(0.26)); g.scale(0.55, 1); g.translate(-b.X((i + 0.5) / 9), -b.Y(0.26)); b.glyph(motif, (i + 0.5) / 9, 0.26, 0.042, trim); g.restore(); } g.restore();
      for (const k of [1, -1]) {
        const s = k > 0 ? 'l' : 'r', w = [['lowerarm_' + s, 1]], y = J.upperarm_l.y, zE = J.lowerarm_l.z, zW = J.hand_l.z, m = Math.round(16 * fine) + 4;
        const R = (x, dy, z, ry, rz, wt = w) => Array.from({ length: m }, (_, i) => { const an = (i / m) * TAU + Math.PI; return Object.assign([k * x, y + dy + Math.cos(an) * ry, z + Math.sin(an) * rz], { w: wt }); });
        const S = refine([R(ex - 0.015, 0, zE, 0.049 * l, 0.05 * l, [['upperarm_' + s, 0.5], ['lowerarm_' + s, 0.5]]), R(ex + 0.05, 0.004, zE, 0.055 * l, 0.06 * l), R(ex + 0.13, 0.012, lerp(zE, zW, 0.5), 0.066, 0.08), R(wx - 0.05, 0.026, zW, 0.081, 0.104), R(wx - 0.012, 0.03, zW, 0.086, 0.114), R(wx - 0.008, 0.03, zW, 0.084, 0.111), R(wx - 0.03, 0.027, zW, 0.079, 0.104)], { rows: 3, cols: fine < 1 ? 1 : 2 });
        S.forEach((row, i) => row.forEach((p, j) => { const an = (j / row.length) * TAU, t = clamp01((Math.abs(p[0]) - ex - 0.04) / 0.2), f = 0.0055 * t * Math.sin(an * 7) * (Math.cos(an) > 0.35 ? 0.2 : 1); p[1] += Math.cos(an + Math.PI) * f; p[2] += Math.sin(an + Math.PI) * f; }));
        B.sheet(S, { uv: (p, r, c2, u) => [u, clamp01(0.99 - (Math.abs(p[0]) - ex) / (wx - 0.008 - ex))] });
      }
      parts.push(B);
    }
  }

  // the legs and feet. Their rings ([height, how thick, forward, inward]) and the bones each ring hangs on are kept
  // where the clothes can see them: what is worn over the legs is cut to go round them and moves as they do
  const l = F.l, boots = o.feet === 'tall-boots' ? 0.42 : o.feet === 'boots' ? 0.27 : 0, bootR = (y) => (y < boots ? 0.007 + (y > boots - 0.03 ? 0.006 : 0) : 0);
  const LEG = [[hip.y + 0.02, 0.07 * l * F.h, 0, -0.022], [hip.y - 0.07, 0.092 * l * F.h, 0, -0.006], [0.8, 0.086 * l, 0, 0], [0.64, 0.07 * l, 0, 0], [knee, 0.058 * l, 0.012, 0], [knee - 0.06, 0.056 * l, 0, 0], [0.4, 0.064 * l, -0.012, 0], [0.25, 0.049 * l, -0.008, 0], [ankle + 0.03, 0.038 * l, -0.02, 0]];
  const legW = (s, y) => (y > hip.y - 0.02 ? [['pelvis', 0.45], ['thigh_' + s, 0.55]] : y > knee + 0.06 ? [['thigh_' + s, 1]] : y > knee - 0.05 ? [['thigh_' + s, 0.5], ['calf_' + s, 0.5]] : y > ankle + 0.04 ? [['calf_' + s, 1]] : [['calf_' + s, 0.5], ['foot_' + s, 0.5]]);
  {
    const LR = 0.075, trousers = o.legs === 'trousers', bareFoot = o.feet === 'bare' || o.feet === 'sandals', hose = o.legs !== 'bare', cut = o.legs === 'shorts' ? 0.62 : trousers ? ankle + 0.012 : ankle - 0.02;
    const fig = wrapSkin({ R: LR, y: [0, 1.06], size: [px(512), px(1024)] }, brush, (b, half) => {
      b.fill(skinC); b.strokes(40, 60, skinL, blendHex(skinC, '#c4513a', 0.2), 0.07, 0.05, 0.1, true);
      b.blob(0, knee - 0.01, 0.04, 0.04, blendHex(skinC, '#c4513a', 0.3) + '66', 1); b.fade(0.05, 0, blendHex(skinC, '#c4513a', 0.24) + '88');
      if (hose) { b.rect(-1, cut, 1, 1.1, legC); b.strokes(41, 260, shade(legC, 0.16), shade(legC, -0.24), 0.13, 0.05, 0.08, true); const dim = shade(legC, -0.32); for (const s of [-1, 1]) b.line(s * half * 0.5, cut, s * half * 0.5, 1.06, dim + '80', 0.003); for (let i = 0; i < 9; i++) { const x = -half + ((i + 0.5) / 9) * half * 2; b.line(x, knee + 0.02 - (i % 3) * 0.018, x + 0.03, knee + 0.028 - (i % 2) * 0.02, dim + '60', 0.006); b.line(x, cut + 0.05 + (i % 3) * 0.014, x + 0.03, cut + 0.045, dim + '50', 0.006); } b.blob(0, 0.78, 0.05, 0.14, shade(legC, 0.2) + '38', 1); b.rect(-1, cut, 1, cut + 0.022, shade(legC, -0.16)); b.line(-1, cut + 0.024, 1, cut + 0.024, dim, 0.002); }
    }, { roughness: 0.82 }), T = new Form('legs', fig), n = Math.max(10, Math.round(18 * fine)), at = curve([...LEG].reverse());
    const under = sk ? (y) => 0.0135 * smooth(Math.max(hemY - 0.01, 0.68), Math.max(hemY + 0.05, 0.8), y) : () => 0;   // (what a skirt covers is drawn in a little from it)
    for (const k of [1, -1]) {
      const s = k > 0 ? 'l' : 'r', X = J['thigh_' + s].x, Z = J['thigh_' + s].z, turn = k > 0 ? -Math.PI / 2 : Math.PI / 2;   // (the seam of its paint runs down the inside)
      const ring = (y, more = 0, w = legW(s, y)) => { const [r, z, dx] = at(Math.max(y, ankle + 0.03)); return Array.from({ length: n }, (_, i) => { const an = turn + (i / n) * TAU, q = r + more - under(y); return Object.assign([X + k * dx + Math.sin(an) * q, y, Z + z + Math.cos(an) * q * (1 + 0.05 * Math.cos(an))], { w }); }); };
      const loose = (y) => (!hose ? 0 : trousers ? (boots && y < boots + 0.08 ? 0.002 : 0.005 + (sk ? 0 : 0.002) + (boots || (sk && y > 0.3) ? 0 : 0.012 * smooth(0.46, 0.12, y))) : 0.001);
      const ys = LEG.map(([y]) => y), low = boots ? boots - 0.06 : cut, rows = [...ys.filter((y) => y > low + 0.03).map((y) => ring(y, loose(y)))];
      if (hose && !boots) { rows.push(ring(cut + 0.004, loose(cut)), ring(cut, loose(cut) - 0.002), ring(cut + 0.006, loose(cut) - 0.006), ring(cut + 0.04, -0.001)); if (o.legs === 'shorts') for (const y of [0.545, 0.485, 0.4, 0.25, ankle + 0.03]) rows.push(ring(y)); } else if (boots) rows.push(ring(low, 0.001));
      const L = refine(rows, { rows: fine < 1 ? 2 : 4, cols: 1 });
      if (trousers) for (const row of L) row.forEach((p, i) => { const an = turn + (i / n) * TAU, y = p[1], f = (0.0032 * bump((y - knee) / 0.05) + (boots ? 0.004 * bump((y - boots - 0.03) / 0.035) : 0.0036 * bump((y - cut - 0.07) / 0.04))) * Math.sin(y * 150 + Math.sin(an) * 2); p[0] += Math.sin(an) * f; p[2] += Math.cos(an) * f; });
      T.sheet(L, { uv: (p, r, c, u) => [(u + (k > 0 ? 0.25 : 0.75)) % 1.0001, fig.up(p[1])] });
      // ---- the foot, or what it is in: sections from heel to toe, [along, half width, height, sideways, lifted]
      const Bn = J['ball_' + s], Fw = (z) => { const t = smooth(Bn.z - 0.05, Bn.z + 0.01, z); return t < 0.02 ? [['foot_' + s, 1]] : [['foot_' + s, 1 - t * 0.75], ['ball_' + s, t * 0.75]]; }, slip = o.feet === 'slippers';
      const shoe = bareFoot ? 0 : boots ? 0.009 : 0.006, foot = bareFoot
        ? [[-0.089, 0.008, 0.028, 0, 0.012], [-0.083, 0.026, 0.055, 0, 0.004], [-0.06, 0.034, 0.095, 0, 0.001], [-0.028, 0.0365, 0.112, 0, 0], [0.012, 0.037, 0.093, 0, 0.002], [0.05, 0.041, 0.066, 0, 0.003], [0.09, 0.0455, 0.045, 0, 0], [0.12, 0.0445, 0.033, 0.001, 0], [0.14, 0.039, 0.025, 0.002, 0.001], [0.149, 0.03, 0.016, 0.002, 0.003], [0.152, 0.018, 0.006, 0.002, 0.007]]
        : [[-0.095, 0.01, 0.04, 0, 0.016], [-0.089, 0.03, 0.072, 0, 0.004], [-0.064, 0.0385, 0.108, 0, 0], [-0.03, 0.04, 0.118, 0, 0], [0.01, 0.0405, 0.099, 0, 0], [0.05, 0.0445, 0.074, 0, 0], [0.095, 0.0485, 0.058, 0, 0], [0.135, 0.0455, 0.05, 0.001, 0], [0.165, 0.036, slip ? 0.036 : 0.044, 0.002, slip ? 0.006 : 0.001], [0.183, 0.022, slip ? 0.026 : 0.031, 0.002, slip ? 0.014 : 0.004], ...(slip ? [[0.2, 0.0105, 0.018, 0.002, 0.026], [0.21, 0.005, 0.01, 0.002, 0.041]] : []), [slip ? 0.212 : 0.19, 0.002, 0.004, 0.002, slip ? 0.05 : 0.016]];
      const m = Math.max(10, Math.round(16 * fine)), sect = (rowsF, wide = 0, tall = 0, flat = 2.6) => rowsF.map(([z, w, h, sx, lift]) => Array.from({ length: m }, (_, i) => { const an = (i / m) * TAU + Math.PI, c = Math.cos(an), q = Math.sin(an), pw = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / flat), hh = (h + tall) / 2; return Object.assign([Bn.x + k * sx + pw(q) * (w + wide) * (c > 0 ? 1 - 0.3 * c * c : 1), lift + hh + pw(c) * hh, z], { w: Fw(z) }); }));
      const smoothFoot = (g2) => refine(g2, { rows: fine < 1 ? 1 : 2, cols: 1 });
      if (bareFoot) {
        T.sheet(smoothFoot(sect(foot)), { uv: (p, r, c, u) => [0.3 + u * 0.4, fig.up(p[1] * 0.5)] });
        for (let i = 0; i < 5; i++) { const x = Bn.x - k * (0.0275 - [0, 0.0205, 0.0355, 0.0485, 0.0595][i]), z = 0.153 - [0, 0.003, 0.0085, 0.016, 0.025][i], r = [0.0125, 0.0082, 0.0078, 0.0073, 0.0068][i]; T.sheet(ballGrid([x, r * 0.92, z], r, r * 0.92, r * 1.7, 6, 8).map((q) => q.map((p) => ((p.w = Fw(0.15)), p))), { uv: () => [0.5, 0.004] }); }
        if (o.feet === 'sandals') {
          const strap = (z, w, h) => { const g2 = [-0.009, -0.008, 0.008, 0.009].map((dz, i) => sect([[z + dz, w + (i % 3 ? 0.0035 : 0), h + (i % 3 ? 0.0035 : 0), 0, 0]])[0]); worn.sheet(g2, { uv: patch('feet', 2, 1) }); };
          strap(0.105, 0.0455, 0.041); strap(0.05, 0.0415, 0.068);
          for (const y of [ankle + 0.022, ankle + 0.034]) worn.sheet([-0.0055, -0.0045, 0.0045, 0.0055].map((dy, i) => ring(y + dy, i % 3 ? 0.0035 : 0)), { uv: patch('feet', 2, 1) });
        }
      } else {
        worn.sheet(smoothFoot(sect(foot, shoe * 0.6, shoe * 0.5)), { uv: patch('feet', 3, 2) });
        if (o.feet === 'shoes' || slip) { const y = 0.088; worn.sheet([[y - 0.02, 0.002], [y, 0.0045], [y + 0.006, 0.002], [y, -0.002]].map(([yy, q]) => ring(yy, q + 0.004).map((p) => ((p[2] += 0.004), p))), { uv: patch('feetL', 3, 1) }); const top2 = onFoot(foot, 0.045); worn.sheet(ballGrid([Bn.x, top2 + 0.004, 0.045], 0.0105, 0.008, 0.0105, 6, 10).map((q) => q.map((p) => ((p.w = Fw(0.045)), p))), { uv: patch(slip ? 'gold' : 'dark') }); }
      }
      if (o.feet !== 'bare') { const sole = foot.filter(([z]) => z < (slip ? 0.19 : 0.188) || bareFoot).map(([z, w, , sx]) => [z * 1.02 + 0.0004, w + (bareFoot ? 0.004 : 0.0055), boots ? 0.019 : 0.0125, sx, bareFoot ? -0.006 : -0.001]); worn.sheet(smoothFoot(sect(sole, 0, 0, 5)), { uv: patch('sole', 3, 1) }); if (boots) worn.sheet(sect(sole.filter(([z]) => z < -0.02).map(([z, w, , sx]) => [z, w - 0.002, 0.026, sx, -0.001]), 0, 0, 5), { uv: patch('sole', 2, 1) }); }
      if (boots) {
        const shaft = [[boots - 0.05, -0.003], [boots - 0.01, 0.003], [boots, 0.0065], [boots + 0.003, 0.009], [boots - 0.002, 0.013], [boots - 0.03, 0.0135], [boots - 0.036, 0.0095], ...[0.36, 0.3, 0.24, 0.18].filter((y) => y < boots - 0.045).map((y) => [y, 0.0075]), [0.135, 0.0085], [0.1, 0.0105], [0.075, 0.0095]].map(([y, q]) => ring(y, q));
        const S = refine(shaft, { rows: fine < 1 ? 1 : 3, cols: 1 }); for (const row of S) row.forEach((p, i) => { const an = turn + (i / n) * TAU, f = 0.0042 * bump((p[1] - 0.135) / 0.035) * Math.sin(p[1] * 165 + Math.cos(an) * 1.6); p[0] += Math.sin(an) * f; p[2] += Math.cos(an) * f; });
        worn.sheet(S, { uv: (p, r, c, u) => G.at(p[1] > boots - 0.034 ? 'feetL' : 'feet', u * 4, p[1] * 7) });
        const y = 0.128; worn.sheet([[-0.009, 0.01], [-0.007, 0.0155], [0.007, 0.0155], [0.009, 0.01]].map(([dy, q]) => ring(y + dy, q)), { uv: patch('dark', 3, 1) });
        const p0 = ring(y, 0.019)[Math.round(n * (k > 0 ? 0.5 : 0.5)) % n], d = [k, 0, 0]; worn.sheet(buckle(p0, d, 0.0115, 0.0115).map((q) => q.map((p) => ((p.w = legW(s, y)), p))), { uv: patch('gold') });
      }
    }
    parts.push(T);
  }
  function onFoot(foot, z) { let i = 0; while (i < foot.length - 2 && foot[i + 1][0] < z) i++; const t = (z - foot[i][0]) / (foot[i + 1][0] - foot[i][0]); return lerp(foot[i][2] + foot[i][4], foot[i + 1][2] + foot[i + 1][4], t); }
  /** A rounded square frame facing dir: a buckle. */
  function buckle(c, dir, w, h, r = 0.0022) { const d = V(...dir).normalize(), s = V().crossVectors(V(0, 1, 0), d).normalize(), path = Array.from({ length: 17 }, (_, i) => { const an = (i / 16) * TAU, q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.45), x = q(Math.sin(an)) * w, y = q(Math.cos(an)) * h; return [c[0] + s.x * x, c[1] + y, c[2] + s.z * x]; }); return tubeGrid(path, () => [r, r], () => dir, 5); }

  // ---- cloth over the legs: a skirt, a robe, a coat's tails, a cloak. From the hips down it is not skinned like the
  // rest of the figure: each ring of it is carried by the legs at its own height, the front by whichever leg leads
  // and the back by whichever trails (cloth(), below), so no stride, seat or flight brings a leg out through it. Each
  // point says where it sits against the legs (p), how far the cloth stands off them (e), which way it faces (n),
  // which leg it belongs to (side: 1 the left, 0 the right) and whether it must stay with that leg (own: an open
  // coat's front edges, each on its own side of the gap).
  // Its rings are at the heights of the legs' own, and one more just under the seat. What is drawn is a smooth sheet
  // through those points, falling in folds.
  const X0 = hip.x, GAP = 0.018, under1 = hip.y - 0.13, RUNG = [LEG[0], LEG[1], [under1, lerp(LEG[1][1], LEG[2][1], (LEG[1][0] - under1) / (LEG[1][0] - LEG[2][0])), 0, 0], ...LEG.slice(2)];
  const flare = (y) => (sk ? Math.max(0, hip.y - 0.08 - y) * (0.1 + sk.flare) : 0), skirtOff = (y, n) => { const e = flare(y); return [n[0] * e, 0, n[2] * e * 0.8]; };
  /**
   * Rings of cloth round the legs. cols: the points of a ring, from the front round by the left: ['f' | 'b', across]
   * on the line in front of or behind the legs (across: 1 at the left leg, -1 at the right), ['l' | 'r', angle] round
   * a leg (0 in front of it, PI behind). off(y, n, p, j): how far the cloth stands off the legs there. open: its
   * front edges stay each with their own leg. hung: it hangs from above all the way down (a cloak), where a skirt
   * below the knees lies round the calves wherever they go.
   */
  const wrap = (cols, off, open = false, hung = false) => {
    const levels = [];
    /** One ring at a rung (or below the last of them, for a hem at the floor). */
    const ringAt = (i, y = RUNG[i][0]) => {
      const [ly, r, zo] = RUNG[i], R = r + bootR(y) + GAP, Z = hip.z + zo, near = y > hip.y - 0.1 ? torsoAt(y) : null;
      let k = levels.findIndex((v) => v.i === i);
      if (k < 0) k = levels.push({ i, y: ly, at: [X0, ly, Z], w: i === 1 ? [['thigh_l', 1]] : i === RUNG.length - 1 ? [['calf_l', 1]] : legW('l', ly), hang: hung ? 1 : smooth(knee + 0.02, 0.76, ly) }) - 1;
      return cols.map(([kind, v], j) => {
        const line = kind === 'f' || kind === 'b', nx = line ? 0 : (kind === 'l' ? 1 : -1) * Math.sin(v), nz = line ? (kind === 'f' ? 1 : -1) : Math.cos(v);
        const p = [line ? v * X0 : (kind === 'l' ? X0 : -X0) + nx * R, y, Z + nz * R], e = off(y, [nx, 0, nz], p, j);
        // round the hips it also clears the trunk
        if (near) { const qx = p[0] + e[0], qz = p[2] + e[2] - near.zc, k2 = Math.hypot(qx / (near.rx + 0.016), qz / (near.rz + 0.016)); if (k2 < 1) { p[0] += qx / k2 - qx; p[2] += qz / k2 - qz; } }
        return Object.assign([p[0] + e[0], y, p[2] + e[2]], { c: { k, p, e, n: [nx, 0, nz], side: line ? (1 + v) / 2 : kind === 'l' ? 1 : 0, own: open && nz > 0 } });
      });
    };
    const made = [], ringOf = (i) => (made[i] ??= ringAt(i));
    /** The rings from the hips down to a hem at `to`: the hem lies between the two rungs it falls between (or below the ankle). dip(j): how much lower a point of the hem hangs. */
    const down = (to, dip = () => 0) => {
      let last = 1; while (last < RUNG.length - 1 && RUNG[last][0] > to) last++;
      const body = []; for (let i = 1; i <= last && RUNG[i][0] > to + 0.02; i++) body.push(ringOf(i));
      const under = RUNG[last][0] > to, A = ringOf(last - 1), B = ringOf(last), span = RUNG[last - 1][0] - RUNG[last][0];
      const hem = under ? ringAt(last, to) : cols.map((_, j) => { const y = to - dip(j), t = (RUNG[last - 1][0] - y) / span, q = A[j], r = B[j]; return Object.assign([lerp(q[0], r[0], t), y, lerp(q[2], r[2], t)], { c: { a: q, b: r, t } }); });
      return [...body, hem];
    };
    return { levels, down, made };
  };
  let worn_ = null, wornFrom = 0;   // the skirt's rings by rung, and which of its points is the first that a cloak hangs over
  /** How thick a leg is at each height, for keeping the cloth off a calf folded up behind a thigh. */
  const thick = (y) => { let i = 0; while (i < LEG.length - 2 && LEG[i + 1][0] > y) i++; return lerp(LEG[i][1], LEG[i + 1][1], clamp01((LEG[i][0] - y) / (LEG[i][0] - LEG[i + 1][0]))) + bootR(y); };
  const limbs = [['thigh', 'calf', hip.y, knee], ['calf', 'foot', knee, ankle]].map(([from, to, y0, y1]) => ({ from, to, r: [0, 0.25, 0.5, 0.75, 1].map((t) => thick(lerp(y0, y1, t))) }));


  // a skirt, a robe or a coat's tails, hung from the waist
  if (sk) {
    const open = sk.open;
    const cols = [...(open ? [['f', 0.75]] : [['f', 0], ['f', 0.5]]), ...[0, 1, 2, 3, 4].map((i) => ['l', (i * Math.PI) / 4]), ['b', 0.5], ['b', 0], ['b', -0.5], ...[4, 3, 2, 1, 0].map((i) => ['r', (i * Math.PI) / 4]), ['f', open ? -0.75 : -0.5]];
    const { levels, down, made } = wrap(cols, skirtOff, open), lower = down(hemY, (j) => (sk.petals ? (j % 2 ? -0.05 : 0.015) : 0));

    worn_ = made; wornFrom = open ? 3 : 4;
    // the waist and the hips go with the trunk, each point over the one below it
    const first = lower[0], topRows = [waistY, hip.y + 0.01].map((y) => {
      const base = torsoAt(y);
      return first.map((q) => {
        const a2 = Math.atan2(q[0] / (base.rx + 0.016), (q[2] - base.zc) / (base.rz + 0.014)), pt = [Math.sin(a2) * (base.rx + 0.016), y, base.zc + Math.cos(a2) * (base.rz + 0.014)];
        // (the front of the hips rises to the lap when a thigh lifts: it closes on the ring below it)
        if (y < waistY && q.c?.n?.[2] > 0) pt.c = { w: sw(pt), to: q, lift: q.c.n[2], side: q.c.side, k: q.c.k }; else pt.w = sw(pt);
        return pt;
      });
    });
    const rings = [...topRows, ...lower], sc = col(sk.color), trim = col('trim'), W = open ? 1.35 : 1.6, n = open ? 11 : sk.petals ? 14 : 17, dim = shade(sc, -0.34), size = [px(1024), px(768)], c = canvasOf(...size), g = c.getContext('2d'), y1 = waistY + 0.01, y0 = hemY - (sk.petals ? 0.06 : 0.004), b = brush(g, 0, c.width, c.height, 0, W, y0, y1);
    b.fill(sc); b.fade(waistY, hemY, shade(sc, -0.1)); b.strokes(51, 700, shade(sc, 0.16), shade(sc, -0.22), 0.12, 0.07, 0.05, true);
    const tall = waistY - hemY; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * W; for (let q = 0; q < 6; q++) b.blob(x, lerp(hemY, waistY, (q + 0.3) / 6), 0.028 * (1 - q * 0.07), tall * 0.17, dim + Math.round(58 - q * 5).toString(16), 1); b.line(x, hemY, x + (i % 2 ? 0.006 : -0.006), hip.y - 0.03, dim + '50', 0.004); b.line(x + W / n / 2, hemY, x + W / n / 2, hip.y - 0.06, shade(sc, 0.3) + '38', 0.012); }
    const big = Math.min(1, tall / 0.45), hem = hemY + (sk.petals ? -0.004 : 0);
    if (!sk.petals) { b.rect(0, y0, W, hem + 0.034 * big, trim); b.strokes(57, 0, trim, trim); b.line(0, hem + 0.0355 * big, W, hem + 0.0355 * big, dim, 0.0025); b.line(0, hem + 0.026 * big, W, hem + 0.026 * big, shade(trim, -0.22), 0.0018); b.rect(0, hem + 0.044 * big, W, hem + 0.049 * big, trim); }
    else { b.fade(hem + 0.16, hem - 0.05, shade(blendHex(sc, trim, 0.45), 0.12)); }
    if (motif) { const r = 0.021 * lerp(0.7, 1, big), m = Math.floor(W / (r * 3)); for (let i = 0; i < m; i++) b.glyph(motif, ((i + 0.5) / m) * W, hem + 0.05 * big + r * 1.6 + (sk.petals ? 0.05 : 0), r, trim); if (big > 0.9 && sk.len === 'floor') for (let i = 0; i < 46; i++) { const u = (i * 0.618) % 1, v = ((i * 0.377) % 1) ** 1.6; b.glyph(motif, u * W, hem + 0.15 + v * 0.42, 0.0075 + (i % 3) * 0.002, trim + 'c0'); } }
    if (open) for (const x of [0, W]) { b.rect(x - 0.022, y0, x + 0.022, y1, trim); b.line(x ? x - 0.024 : 0.024, y0, x ? x - 0.024 : 0.024, y1, dim, 0.0025); }
    if (o.apron) for (const x of [0, W]) { b.rect(x - 0.17, hemY + 0.09, x + 0.17, waistY + 0.02, '#f2ead8'); b.strokes(58, 0, '#fff', '#ccc'); for (const s of [-1, 1]) { b.line(x + s * 0.17, hemY + 0.09, x + s * 0.17, waistY, shade('#c9b890', -0.1), 0.004); b.rect(x + s * 0.05, hip.y - 0.23, x + s * 0.135, hip.y - 0.12, '#e6dabf'); b.line(x + s * 0.05, hip.y - 0.12, x + s * 0.135, hip.y - 0.12, '#b8a678', 0.0035); } b.rect(x - 0.17, hemY + 0.09, x + 0.17, hemY + 0.106, '#e2d2a8'); for (let i = -5; i <= 5; i++) b.glyph('leaves', x + i * 0.03, hemY + 0.125, 0.0095, '#8aa06a'); for (let i = -3; i <= 3; i++) b.line(x + i * 0.045, hemY + 0.15, x + i * 0.042, hip.y - 0.02, '#cbbd9a88', 0.006); }
    const form = new Form('skirt', { material: paintOf(textureOf(c), inked) }); form.fig.material.map.wrapS = THREE.RepeatWrapping;
    parts.push({ form, cloth: { levels, limbs, rings, closed: !open, cols: Math.max(2, Math.round((open ? 5 : 6) * fine)), rows: Math.max(2, Math.round(4 * fine)), folds: n, deep: (y) => (sk.petals ? 0.012 : lerp(0.001, 0.0065 + sk.flare * 0.06, smooth(hip.y + 0.02, Math.min(hemY + 0.05, 0.6), y))) * (a.back === 'cloak' ? 0.6 : 1), uv: (p, u) => [open ? lerp(0.004, 0.996, u) : u, clamp01((p[1] - y0) / (y1 - y0))] } });
  }

  // ---- what is worn on the trunk: a waistcoat or a coat's front, dungarees' bib, an apron's, a collar, a belt
  const strapOn = (pts, wide, thick, name, off = 0.004) => { const line = refine(pts.map(([an, y, q = 0]) => [onTorso(an, y, off + q)]), { rows: 4, cols: 1, closed: false }).map((r) => r[0]), g2 = tubeGrid(line, () => [wide, thick], (p) => [Math.sin(p.an2 ?? Math.atan2(p[0], p[2] + 0.03)), p[1] > 1.54 ? 1.6 : 0, Math.cos(Math.atan2(p[0], p[2] + 0.03))], 8, { square: 3.4 }); g2.forEach((ring, i) => ring.forEach((p) => { p.w = line[i].w; })); worn.sheet(g2, { uv: patch(name, 1, 6) }); };
  /** A panel of cloth on the trunk from angle a0 round to a1 and y0 up to y1 (which may be functions), with edges turned under. */
  const panel = (a0, a1, y0, y1, off, uv, { n = 40, m = 16, trimEdge = null } = {}) => {
    const N = Math.round(n * fine) + 4, M = Math.round(m * fine) + 3, L = (f, q) => (typeof f === 'function' ? f(q) : f), rows = Array.from({ length: M + 3 }, (_, i) => clamp01((i - 1) / M)), colsP = Array.from({ length: N + 3 }, (_, j) => clamp01((j - 1) / N));
    const S = rows.map((v, i) => colsP.map((u, j) => { const an0 = lerp(L(a0, 0), L(a1, 0), u), y = lerp(L(y1, an0), L(y0, an0), v), an = lerp(L(a0, y), L(a1, y), u), edge = i === 0 || i === M + 2 || j === 0 || j === N + 2; const p = onTorso(an, y, edge ? 0.0005 : off + fold(an, y) * 0.8); p.u = u; p.v = v; return p; }));
    worn.sheet(S, { closed: false, uv: (p) => uv(p.u, p.v, p), out: (p) => [p[0], 0, p[2] + 0.02] });
    if (trimEdge) for (const e of trimEdge) { const line = S.slice(1, -1).map((r) => (e < 0 ? r[1] : r[N + 1])).filter((_, i) => i % 2 === 0 || fine < 1), g2 = tubeGrid(line, () => [0.0085, 0.0028], (p) => [Math.sin(p.an), 0, Math.cos(p.an)], 6, { square: 3 }); g2.forEach((ring, i) => ring.forEach((p) => { p.w = line[i].w; })); worn.sheet(g2, { uv: patch('trim', 1, 5) }); }
  };
  const L1 = J.spine_01.y;
  if (o.vest === 'open') {
    const gap = (y) => 0.27 + 0.1 * smooth(1.36, 1.52, y) + 0.22 * smooth(1.5, 1.56, y); // (it opens a little more at the collarbones)
    panel(gap, (y) => TAU - gap(y), L1 + 0.012, (an) => 1.568 - 0.01 * Math.max(0, Math.cos(an)), 0.0105, (u, v) => G.at('main', u * 9, v * 5), { n: 60, m: 24, trimEdge: [-1, 1] });
    for (let i = 0; i < 4; i++) { const p = onTorso(-gap(1.42 - i * 0.085) - 0.085, 1.42 - i * 0.085, 0.0135); worn.sheet(ballGrid(p, 0.0066, 0.0066, 0.004, 6, 9).map((q) => q.map((s) => ((s.w = p.w), s))), { uv: patch('gold') }); }
  }
  if (o.vest === 'laced') {
    const gap = (y) => 0.13 + 0.26 * smooth(1.36, 1.5, y), topAt = (an) => 1.545 - 0.055 * smooth(0.4, 1, Math.cos(an));
    panel(gap, (y) => TAU - gap(y), L1 - 0.035, topAt, 0.0095, (u, v) => G.at('main', u * 9, v * 5), { n: 60, m: 24, trimEdge: [-1, 1] });
    for (let i = 0; i < 6; i++) { const y = 1.1 + i * 0.055, q = gap(y) + 0.05; strapOn([[-q, y, 0.009], [0, y + 0.013, 0.009], [q, y + 0.026, 0.009]], 0.0026, 0.002, 'trim'); strapOn([[q, y, 0.0085], [0, y + 0.013, 0.0085], [-q, y + 0.026, 0.0085]], 0.0026, 0.002, 'trim'); }
  }
  if (o.vest === 'bib') {
    panel(-0.82, 0.82, L1 + 0.03, (an) => 1.37 - 0.004 * Math.cos(an * 4), 0.0095, (u, v) => G.at('legs', u * 5, v * 4)); panel(0.7, TAU - 0.7, L1 - 0.01, (an) => L1 + 0.05 + 0.03 * smooth(-0.4, -1, Math.cos(an)), 0.0085, (u, v) => G.at('legs', u * 9, v)); panel(-0.38, 0.38, 1.185, 1.285, 0.0135, (u, v) => G.at(v < 0.18 ? 'trim' : 'legsD', u * 2, v * 2), { n: 12, m: 6 });
    for (const s of [-1, 1]) { strapOn([[s * 0.66, 1.33, 0.009], [s * 0.76, 1.43, 0.006], [s * 0.95, 1.52, 0.005], [s * 1.5, 1.562, 0.005], [s * 2.3, 1.54, 0.005], [s * 2.8, 1.44, 0.006], [s * 3.1, 1.3, 0.006], [s * 3.4, 1.14, 0.007]], 0.0165, 0.003, 'legsD'); const p = onTorso(s * 0.67, 1.342, 0.0165); worn.sheet(ballGrid(p, 0.0085, 0.0085, 0.005, 6, 10).map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch('gold') }); }
  }
  if (o.apron) {
    panel(-0.86, 0.86, L1 + 0.03, (an) => 1.375 + 0.012 * Math.cos(an * 2.4), 0.009, (u, v) => G.at(v < 0.09 ? 'apronD' : 'apron', u * 5, v * 4));
    for (const s of [-1, 1]) strapOn([[s * 0.74, 1.35, 0.006], [s * 0.86, 1.45, 0.004], [s * 1.05, 1.53, 0.004], [s * 1.6, 1.56, 0.004], [s * 2.35, 1.53, 0.004], [s * 2.85, 1.42, 0.004], [s * 3.2, 1.25, 0.004], [s * 3.5, 1.13, 0.006]], 0.0145, 0.0025, 'apron');
    for (const [dx, k] of [[-0.02, 'leaf'], [0, 'leaf2'], [0.02, 'leaf']]) { const p = onTorso(dx * 7, 1.2 + (dx ? 0 : 0.012), 0.0115); worn.sheet(ballGrid(p, 0.0065, 0.0135, 0.002, 6, 8).map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch(k) }); }
    { const c = onTorso(Math.PI, L1 + 0.035, 0.03); for (const s of [-1, 1]) { const loop = tubeGrid([[c[0], c[1], c[2]], [c[0] + s * 0.035, c[1] + 0.024, c[2] - 0.014], [c[0] + s * 0.062, c[1] + 0.008, c[2] - 0.012], [c[0] + s * 0.04, c[1] - 0.012, c[2] - 0.006], [c[0], c[1], c[2]]], () => [0.0105, 0.0028], () => [0, 0, -1], 7), end2 = tubeGrid([[c[0], c[1], c[2]], [c[0] + s * 0.018, c[1] - 0.05, c[2] - 0.004], [c[0] + s * 0.028, c[1] - 0.1, c[2] - 0.01]], () => [0.012, 0.0025], () => [0, 0, -1], 7); for (const g2 of [loop, end2]) worn.sheet(g2.map((q) => q.map((p) => ((p.w = c.w), p))), { uv: patch('apron', 1, 3) }); } }
  }
  if (o.belt) {
    const sash = o.belt === 'sash', y = L1 + (sash ? 0.034 : 0.03), h = sash ? 0.037 : 0.0195, off = o.vest === 'open' ? 0.0125 : 0.0125, n = Math.round(48 * fine), prof = sash ? [[-1, 0.012], [-0.94, 0.021], [-0.5, 0.0255], [-0.12, 0.0215], [0.1, 0.0255], [0.5, 0.0235], [0.94, 0.019], [1, 0.01]] : [[-1, 0.012], [-0.94, 0.0205], [0, 0.0225], [0.94, 0.0205], [1, 0.012]];
    worn.sheet(refine(prof.map(([t, q]) => round2(n).map((an) => onTorso(an, y + t * h + (sash ? 0.003 * Math.sin(an * 3) : 0), q + off * 0.3 + (sash && sk ? 0.007 * clamp01((0.2 - t) * 1.2) : 0)))), { rows: sash ? 3 : 2, cols: 1 }), { uv: (p, r, c, u, v) => G.at(sash ? (v > 0.42 && v < 0.5 ? 'beltD' : 'belt') : 'belt', u * 10, v * (sash ? 2 : 1)) });
    if (!sash) { const p = onTorso(0, y, 0.0295), tag = [['', 0]]; worn.sheet(buckle(p, [0, 0, 1], 0.0235, 0.0235, 0.0038).map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch('gold') }); worn.sheet(tubeGrid([[p[0] - 0.001, y - 0.0005, p[2] + 0.001], [p[0] + 0.021, y - 0.0005, p[2] + 0.0015]], () => [0.0018, 0.0018], () => [0, 0, 1], 5).map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch('gold') }); void tag; }
    else { const p = onTorso(0.62, y, 0.033); worn.sheet(ballGrid(p, 0.021, 0.025, 0.015, 8, 12).map((q, i) => q.map((v, j) => { const k = 1 + 0.08 * Math.sin(j * 2.1 + i); return Object.assign([p[0] + (v[0] - p[0]) * k, v[1], p[2] + (v[2] - p[2]) * k], { w: p.w }); })), { uv: patch('beltD', 2, 2) }); for (const [dx, len] of [[-0.012, 0.13], [0.015, 0.105]]) { const g2 = tubeGrid(through([[p[0], p[1] - 0.01, p[2]], [p[0] + dx, p[1] - len * 0.4, p[2] + 0.018], [p[0] + dx * 1.8, p[1] - len, p[2] + 0.03]], 3), (t) => [lerp(0.011, 0.0205, t), 0.003], () => [Math.sin(0.62), 0, Math.cos(0.62)], 8, { square: 3 }); worn.sheet(g2.map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch('belt', 1, 3) }); } }
  }
  if (o.neck === 'high' || (o.neck === 'v' && o.vest === 'open')) { // a collar: standing, or a shirt's two points
    const high = o.neck === 'high', tall = high ? (o.mantle ? 0.085 : 0.056) : 0.034, gap = high ? 0.34 : 0.5, n = Math.round(36 * fine) + 4, y0 = 1.578, rows = high ? [[0, 0.004], [0.4, 0.008], [0.8, 0.013], [1, 0.018], [1.03, 0.0205], [0.98, 0.0225], [0.7, 0.0175], [0.2, 0.012]] : [[0, 0.004], [0.7, 0.007], [1, 0.01], [1.02, 0.013], [0.7, 0.0175], [0.2, 0.021], [-0.2, 0.023]];
    const S = rows.map(([t, q]) => Array.from({ length: n + 1 }, (_, i) => { const an = lerp(gap, TAU - gap, i / n), f = Math.max(0, Math.cos(an)), e = torsoAt(1.6), y = y0 - f * (high ? 0.012 : 0.02) + t * tall * (high ? 1 - 0.22 * f : 1) - (!high && t < 0.5 && q > 0.012 ? 0.024 * smooth(0.5, 0.95, f) : 0), r = q * (o.mantle && high ? 1.9 : 1) + (high ? 0.012 : 0.014); return Object.assign([Math.sin(an) * (e.rx + r), y, e.zc + Math.cos(an) * (e.rz + r)], { w: [['neck_01', 0.65], ['spine_03', 0.35]] }); }));
    worn.sheet(refine(S, { rows: 2, cols: 1, closed: false }), { closed: false, uv: (p, r, c, u, v) => G.at(high ? (v > 0.36 && v < 0.68 ? 'trim' : o.mantle ? 'main' : o.vest === 'open' && o.sleeveColor === 'main' ? 'main' : 'top') : 'top', u * 6, v * 2), out: (p) => [p[0], 0, p[2] + 0.02] });
  }

  // a capelet round the shoulders. It is cut for arms that hang, as they do standing and walking:
  // each ring of it goes as far out, every way, as the trunk or the arm under it. Its top ring lies over the round of
  // the shoulders and stays with the collarbones (a shoulder turns in place under it); below that, where it lies over
  // an arm, it hangs on the upper arm in the arm's own share, so it lifts and swings with the arm and stays the same
  // way off it. Then it is laid back into the T the figure is bound in: each point turned up about the shoulder by as
  // much as it goes with the arm, so that it comes to rest exactly as cut when the arm hangs again.
  if (o.mantle) {
    const n = 20, HANG = 1.2, ch = Math.cos(HANG), sh = Math.sin(HANG), l = F.l, body = rowsAt(MANTLE);
    const out = (ox, oz, dx, dz, ax, az) => { const A = (dx / ax) ** 2 + (dz / az) ** 2, B = 2 * ((ox * dx) / ax ** 2 + (oz * dz) / az ** 2), C = (ox / ax) ** 2 + (oz / az) ** 2 - 1, D = B * B - 4 * A * C; return D < 0 ? 0 : (-B + Math.sqrt(D)) / (2 * A); };
    const ring = (y, share, yoke = false) => {
      const e = body(y), d = U0.y - y, ball = 0.062 * l * F.s;
      // the arm where this ring crosses it: the round of the shoulder above the joint, the upper arm on its way down below
      const r = d < 0 ? Math.sqrt(Math.max(0, ball * ball - d * d)) : lerp(ball, 0.053 * l, clamp01(d / 0.08)), arm = r > 0.01 && share ? { x: UX + Math.max(0, d) * (ch / sh) - (d < 0 ? 0.012 : 0), z: U0.z, ax: r / sh + 0.032, az: r + 0.034 } : null;
      return Array.from({ length: n }, (_, i) => {
        const an = Math.PI / n + (i / n) * TAU, dx = Math.sin(an), dz = Math.cos(an), trunk = out(0, 0, dx, dz, e.rx, dz > 0 ? e.rzF : e.rz);
        const over = arm ? Math.max(out(-arm.x, e.zc - arm.z, dx, dz, arm.ax, arm.az), out(arm.x, e.zc - arm.z, dx, dz, arm.ax, arm.az)) : 0, far = Math.max(trunk, over);
        const at = [dx * far, y, e.zc + dz * far], side = at[0] >= 0 ? 1 : -1, sd = side > 0 ? 'l' : 'r';
        // how much of this point is the arm's (all of it where the arm holds the cloth out), and the arm's own shares there
        const mine = !arm ? 0 : over >= trunk ? 1 : smooth(UX - 0.1, UX - 0.02, Math.abs(at[0])), up = share ? lerp(0.2, share, clamp01((Math.abs(at[0]) - UX + 0.06) / 0.06)) : 0, k = mine * up;
        // back into the T: undo the turn the upper arm's share will make when the arm hangs
        const X = side * at[0] - UX, Y = y - U0.y, c = 1 - k + k * ch, b = k * sh, det = c * c + b * b;
        const p = Object.assign([side * (UX + (c * X - b * Y) / det), U0.y + (b * X + c * Y) / det, at[2]], { worn: at });
        // (the rest of it is the collarbone's and the spine's: over the top of the shoulders mostly the collarbone's, as the shoulder under it is)
        const base = sw(at), spine = base.filter(([bn]) => !bn.startsWith('clavicle')), all = spine.reduce((t, [, v]) => t + v, 0) || 1;
        const collar = mine * (1 - up) + (1 - mine) * (yoke ? clamp01((Math.abs(at[0]) - 0.05) / 0.07) * 0.85 : 1 - all), rest = 1 - collar - k;
        p.w = [...spine.map(([bn, v]) => [bn, (v / all) * rest]), ['clavicle_' + sd, collar], ['upperarm_' + sd, k]].filter(([, v]) => v > 0.001);
        return p;
      });
    };
    const R = 0.21, trim = col('trim'), mc = o.mantle === true ? a.main : col(o.mantle), S = refine([ring(MANTLE[0][0], 0), ring(MANTLE[1][0], 0.2, true), ring(MANTLE[2][0], 0.7), ring(MANTLE[3][0], 1)], { rows: Math.max(2, Math.round(5 * fine)), cols: fine < 1 ? 1 : 3 }), y0 = MANTLE[3][0], N = S[0].length;
    // (its rings begin in front; the sheet, and its paint, begin at the back)
    const turned = S.map((q) => [...q.slice(N / 2), ...q.slice(0, N / 2)]);
    turned.forEach((q) => q.forEach((p, i) => { const t = clamp01((U0.y - p.worn[1]) / 0.1), f = 0.006 * t * (0.5 - 0.5 * Math.cos((i / N) * TAU * 14)), l2 = Math.hypot(p.worn[0], p.worn[2]) || 1; for (const v of [p, p.worn]) { v[0] += (p.worn[0] / l2) * f; v[2] += (p.worn[2] / l2) * f; } }));
    const fig = wrapSkin({ R, y: [y0 - 0.006, NY + 0.004], size: [px(1024), px(256)] }, brush, (b, half) => {
      b.fill(mc); b.strokes(61, 260, shade(mc, 0.16), shade(mc, -0.24), 0.13, 0.05, 0.08, true); for (let i = 0; i < 14; i++) { const x = -half + (i / 14) * half * 2; b.line(x, y0, x * 0.98, y0 + 0.09, shade(mc, -0.34) + '66', 0.014); b.line(x + half / 14, y0, x + half / 14, y0 + 0.08, shade(mc, 0.24) + '40', 0.016); }
      b.rect(-1, y0 - 0.01, 1, y0 + 0.019, trim); b.line(-1, y0 + 0.0135, 1, y0 + 0.0135, shade(trim, -0.25), 0.0016); b.rect(-1, y0 + 0.025, 1, y0 + 0.028, trim); if (motif) { const k = 30; for (let i = 0; i < k; i++) b.glyph(motif, -half + ((i + 0.5) / k) * half * 2, y0 + 0.05, 0.0135, trim); } b.fade(NY - 0.03, NY, shade(mc, -0.22));
    }, inked), T = new Form('mantle', fig);
    T.sheet(turned, { uv: (p, r, c, u) => [u, fig.up(p.worn[1])] }); parts.push(T);
  }

  // a cloak, down the back to the knees, its hood lying at the neck. It hangs from the shoulders; from the hips down it
  // is cloth like a skirt's back, standing further off the legs than anything worn under it, so the leg that trails
  // pushes it out and neither the leg nor the coat's tails come through
  if (a.back === 'cloak') {
    const n = 8, from = Math.PI * 0.5, to = Math.PI * 1.5, HEM = 0.5;
    const shape = cloakShape;
    const cloakAt = (y) => { let i = 0; while (i < shape.length - 2 && shape[i + 1][0] > y) i++; const t = clamp01((shape[i][0] - y) / (shape[i][0] - shape[i + 1][0])); return [1, 2, 3].map((k) => lerp(shape[i][k], shape[i + 1][k], t)); };
    const upper = shape.slice(0, 3).map(([y, rx, rz, zc], j) => Array.from({ length: n + 1 }, (_, i) => {
      const a2 = from + ((to - from) * i) / n, p = [Math.sin(a2) * rx, y, zc + Math.cos(a2) * rz];
      const s = p[0] >= 0 ? 'l' : 'r', t = clamp01((J.spine_03.y - y) / (J.spine_03.y - 0.5)), k = j === 1 ? clamp01((Math.abs(p[0]) - 0.1) / 0.1) * 0.4 : 0;
      p.w = j < 2 ? [['spine_03', 1 - k], ...(k ? [['clavicle_' + s, k]] : [])] : [['spine_03', 1 - t], ['pelvis', t]];
      return p;
    }));
    const cols = [['l', Math.PI / 2], ['l', Math.PI * 0.75], ['l', Math.PI], ['b', 0.5], ['b', 0], ['b', -0.5], ['r', Math.PI], ['r', Math.PI * 0.75], ['r', Math.PI / 2]];
    const lowerCloak = wrap(cols, (y, nn, p) => {
      // out from the legs, the way each point faces, as far as the cloak's own round: and never nearer the legs than a
      // skirt's cloth, a little beyond it
      const [rx, rz, zc] = cloakAt(y), A = (nn[0] / rx) ** 2 + (nn[2] / rz) ** 2, B = 2 * ((p[0] * nn[0]) / rx ** 2 + ((p[2] - zc) * nn[2]) / rz ** 2), C = (p[0] / rx) ** 2 + ((p[2] - zc) / rz) ** 2 - 1;
      const under = skirtOff(Math.max(y, hemY ?? y), nn), out = Math.max((-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A), under[0] * nn[0] + under[2] * nn[2] + 0.035);
      return [nn[0] * out, 0, nn[2] * out];
    }, false, true);
    const { levels, down, made } = lowerCloak, lower = down(HEM, (j) => Math.sin(j * 1.7) * 0.02);
    // (each of its points is told which point of the skirt it hangs over: cloth() keeps it outside that one)
    made.forEach((ring, i) => ring.forEach((q, j) => { const under = worn_?.[i]?.[j + wornFrom]; if (under?.c?.p) { under.now ??= [under[0], under[1], under[2]]; q.c.over = under; } }));
    const cc = cloakC, W = 1.0, trim = shade(col('trim'), -0.06), c = canvasOf(px(1024), px(1024)), g = c.getContext('2d'), y0 = HEM - 0.03, y1 = shape[0][0] + 0.01, b = brush(g, 0, c.width, c.height, 0, W, y0, y1), dim = shade(cc, -0.36), folds = 7;
    b.fill(cc); b.fade(1.5, HEM, shade(cc, -0.12)); b.strokes(71, 700, shade(cc, 0.16), shade(cc, -0.24), 0.12, 0.07, 0.05, true);
    for (let i = 0; i <= folds; i++) { const x = (i / folds) * W; for (let q = 0; q < 6; q++) b.blob(x, lerp(HEM, 1.45, (q + 0.3) / 6), 0.036, 0.16, dim + '50', 1); b.line(x, HEM, x, 1.5, dim + '55', 0.005); b.line(x + W / folds / 2, HEM, x + W / folds / 2, 1.44, shade(cc, 0.26) + '34', 0.022); }
    b.rect(0, y0, W, HEM + 0.03, trim); b.line(0, HEM + 0.024, W, HEM + 0.024, shade(trim, -0.25), 0.002); b.rect(0, HEM + 0.041, W, HEM + 0.046, trim); for (const x of [0, W]) { b.rect(x - 0.022, y0, x + 0.022, y1, trim); b.line(x ? x - 0.024 : 0.024, y0, x ? x - 0.024 : 0.024, y1, dim, 0.003); }
    if (motif) for (let i = 0; i < 15; i++) b.glyph(motif, ((i + 1) / 16) * W, HEM + 0.085, 0.0185, trim);
    const form = new Form('cloak', { material: paintOf(textureOf(c), inked) });
    parts.push({ form, cloth: { levels, limbs, keep: 0.05, rings: [...upper, ...lower], closed: false, cols: Math.max(2, Math.round(7 * fine)), rows: Math.max(2, Math.round(4 * fine)), folds, deep: (y) => lerp(0.02, 0.003, smooth(0.5, 1.5, y)), uv: (p, u) => [u, clamp01((p[1] - y0) / (y1 - y0))] } });
    // the hood, lying in soft folds round the back of the neck
    if (a.hat !== 'hood') { const w = [['spine_03', 0.55], ['neck_01', 0.45]], m = Math.round(28 * fine), g2 = tubeGrid(Array.from({ length: m + 1 }, (_, i) => { const an = lerp(0.95, TAU - 0.95, i / m), bk = Math.max(0, -Math.cos(an)); return [Math.sin(an) * (0.096 + 0.012 * bk), NY - 0.012 + 0.024 * bk, -0.03 + Math.cos(an) * (0.088 + 0.028 * bk)]; }), (t) => { const q = Math.sin(t * Math.PI); return [0.012 + 0.03 * q * q, 0.012 + 0.0145 * q]; }, (p) => [p[0], 0.75, p[2] + 0.03], 12); g2.forEach((r, i) => r.forEach((p, j) => { p.w = w; const q = 0.0022 * Math.sin(i * 1.3 + j * 2.2); p[1] += q; p[0] += q; })); worn.sheet(g2, { uv: (p, r, c2, u, v) => G.at('cloak', v * 9, u * 3) }); }
  }

  const brooch = (p, r = 0.0165) => { const put = (q) => q.map((v) => ((v.w = p.w), v)); worn.sheet(ballGrid(p, r, r, r * 0.45, 7, 14).map(put), { uv: patch('gold') }); glowing.sheet(ballGrid([p[0], p[1], p[2] + r * 0.32], r * 0.56, r * 0.56, r * 0.42, 6, 10).map(put), { uv: () => GL.at('gem') }); for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; worn.sheet(ballGrid([p[0] + Math.sin(an) * r, p[1] + Math.cos(an) * r, p[2]], r * 0.2, r * 0.2, r * 0.2, 4, 6).map(put), { uv: patch('gold') }); } };
  const GL = patches({ glow: [a.glow, 0], gem: [shade(a.glow, -0.1), 0], wing: [shade(a.glow, 0.35), 0], wing2: ['#ffffff', 0] }, brush, { emissive: new THREE.Color(a.glow), emissiveIntensity: 0.55, transparent: true, opacity: 0.92, roughness: 0.35 });
  GL.material.emissiveMap = GL.material.map;
  const glowing = new Form('glowgear', GL);
  if (o.mantle) brooch(Object.assign([0, U0.y - 0.004, torsoAt(U0.y - 0.004).zc + torsoAt(U0.y - 0.004).rz + 0.043], { w: [['spine_03', 1]] }));
  else if (a.back === 'cloak') { const p = onTorso(0, 1.535, 0.03); for (const s of [-1, 1]) strapOn([[s * 0.12, 1.533, 0.02], [s * 0.6, 1.548, 0.018], [s * 1.0, 1.566, 0.02]], 0.0045, 0.003, 'gold'); brooch(p, 0.015); }

  // ---- the head and the hair
  const made = buildHead(a, H, brush, fine); parts.push(...made.parts);
  const hair = buildHair(a, H, { settle, backAt, J, brushOf: brush, hat: a.hat, fine }); if (hair) parts.push(hair);

  // ---- the things worn on the head: each shape a sheet or a few small pieces, in a plain colour from G
  const HEAD = [['Head', 1]], onHead = (q) => q.map((p) => ((p.w = HEAD), p)), thing = (grid, name, su = 1, sv = 1, more = {}) => worn.sheet(grid.map(onHead), { uv: patch(name, su, sv), ...more });
  const hatted = ['hood', 'headscarf', 'pointed-hat', 'sun-hat'].includes(a.hat), hairOff = { cloud: hatted ? 0.034 : 0.078, curls: hatted ? 0.032 : 0.044, tousled: 0.033, short: 0.024, locs: 0.027, cropped: 0.011, shaved: 0.004, undercut: 0.03, 'side-sweep': 0.034, bob: 0.027, puffs: 0.017, braid: 0.016, 'twin-braids': 0.016, bun: 0.016, 'space-buns': 0.019, ponytail: 0.016 }[a.hair] ?? 0.026;
  const around = (y, off) => (an) => { const f = H.ring(y); return [Math.sin(an) * (f.rx + off), y, f.zc + Math.cos(an) * (f.rz + off)]; };
  /** A flower facing d: five cupped petals, each a small sheet, round a domed heart. */
  const bloom = (form, put, uvOf, at, d, r, petal, heart, turn = 0) => {
    const D = V(...d).normalize(), s = V().crossVectors(D, Math.abs(D.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), u = V().crossVectors(D, s), P = (x, y, z) => { const p = V(...at).addScaledVector(s, x).addScaledVector(u, y).addScaledVector(D, z); return [p.x, p.y, p.z]; };
    for (let i = 0; i < 5; i++) { const an = turn + (i / 5) * TAU, c = Math.cos(an), q = Math.sin(an), g2 = [0.12, 0.45, 0.8, 1.02].map((t, j) => [-1, -0.5, 0, 0.5, 1].map((v) => { const w = [0.12, 0.44, 0.5, 0.2][j] * v * r, x = t * r - Math.abs(v) * 0.06 * r * j, z = r * (0.05 + 0.3 * t * t - 0.12 * (1 - v * v) + (i % 2) * 0.03); return P(c * x - q * w, q * x + c * w, z); })); form.sheet(g2.map(put), { closed: false, uv: (p, a1, b1, x, y) => uvOf(petal, x, y), out: () => d }); }
    form.sheet(ballGrid(P(0, 0, r * 0.12), r * 0.27, r * 0.27, r * 0.27, 5, 8).map(put), { uv: () => uvOf(heart) });
  };
  const leafOf = (form, put, uvOf, at, dir, up, len, wide, name) => { const d = V(...dir).normalize(), n = V(...up).normalize(), s = V().crossVectors(d, n).normalize(); n.crossVectors(s, d); form.sheet([0, 0.3, 0.65, 1].map((t, j) => [-1, 0, 1].map((v) => { const w = [0.12, 0.95, 0.75, 0.02][j] * wide * v, p = V(...at).addScaledVector(d, t * len).addScaledVector(s, w).addScaledVector(n, Math.abs(v) * wide * 0.3 + 0.25 * len * t * (1 - t)); return [p.x, p.y, p.z]; })).map(put), { closed: false, uv: (p, r, c, u, v) => uvOf(name, u, v), out: () => up }); };
  if (a.hat === 'flower-crown' || a.flowers) {
    const ring = around(HY + 0.151, hairOff), cols = ['pink', 'white', 'violet', 'yellow'], crown = a.hat === 'flower-crown', k = crown ? 15 : 3;
    if (crown) thing(tubeGrid(Array.from({ length: 41 }, (_, i) => { const an = (i / 40) * TAU, p = ring(an); p[1] += 0.004 * Math.sin(an * 9); return p; }), () => [0.0055, 0.0055], () => [0, 1, 0], 6), 'leafD', 1, 9);
    for (let i = 0; i < k; i++) {
      const an = crown ? (i / k) * TAU + 0.2 : 0.78 + i * 0.27, p = ring(an), d = [Math.sin(an), crown ? 0.28 : 0.1 + 0.2 * i, Math.cos(an)], big = crown ? [0.029, 0.02, 0.024][i % 3] : [0.021, 0.026, 0.017][i]; if (!crown) p[1] += (i - 1) * 0.013; if (crown) p[1] += (i % 2 ? 0.005 : -0.003);
      bloom(worn, onHead, G.at, [p[0] + d[0] * 0.004, p[1], p[2] + d[2] * 0.004], d, big, cols[(i * 3 + 1) % 4] === 'yellow' ? 'pink' : cols[(i * 3 + 1) % 4], 'yellow', i);
      for (const s of crown ? [-1, 1] : [1]) leafOf(worn, onHead, G.at, p, [s * Math.cos(an) + d[0] * 0.3, 0.45 * (i % 2 ? 1 : -1), -s * Math.sin(an) + d[2] * 0.3], d, 0.038, 0.0095, i % 2 ? 'leaf' : 'leaf2');
    }
  }
  if (a.hat === 'leaf-wreath') { const ring = around(HY + 0.151, hairOff); thing(tubeGrid(Array.from({ length: 41 }, (_, i) => ring((i / 40) * TAU)), () => [0.005, 0.005], () => [0, 1, 0], 6), 'wood', 1, 9); for (let i = 0; i < 40; i++) { const an = (i / 40) * TAU, p = ring(an), s = Math.sin(an) >= 0 ? 1 : -1; leafOf(worn, onHead, G.at, p, [-Math.cos(an) * s * -1 + Math.sin(an) * 0.42, 0.5 * (i % 2 ? 1 : -0.7), Math.sin(an) * s * -1 + Math.cos(an) * 0.42], [Math.sin(an), 0.4, Math.cos(an)], 0.049, 0.0115, ['leaf', 'leaf2', 'leafD'][i % 3]); } for (let i = 0; i < 9; i++) { const an = i * 0.7 + 0.3, p = ring(an); thing(ballGrid([p[0] * 1.09, p[1] + 0.004 * (i % 3), p[2] * 1.09], 0.0055, 0.0055, 0.0055, 6, 8), 'trim'); } }
  if (a.hat === 'circlet' || a.hat === 'star-crown') {
    const star = a.hat === 'star-crown', off = Math.min(hairOff, 0.05) * 0.86, yAt = (an) => HY + 0.126 + (1 - Math.cos(an)) * 0.012, at = (an, more = 0) => { const y = yAt(an), f = H.ring(y); return [Math.sin(an) * (f.rx + off + more), y, f.zc + Math.cos(an) * (f.rz + off + more)]; }, loop = (dy, r) => thing(tubeGrid(Array.from({ length: 49 }, (_, i) => { const p = at((i / 48) * TAU); p[1] += dy; return p; }), () => [r, r], () => [0, 1, 0], 6), 'gold', 1, 9);
    loop(0, 0.0036); loop(star ? 0.0125 : 0.0085, 0.0024);
    const gem = at(0, 0.005); thing(ballGrid([gem[0], gem[1] + 0.003, gem[2] - 0.001], 0.0125, 0.016, 0.005, 7, 12), 'gold'); glowing.sheet(ballGrid([gem[0], gem[1] + 0.003, gem[2] + 0.003], 0.0085, 0.0115, 0.006, 7, 10).map(onHead), { uv: () => GL.at('gem') });
    if (star) for (let i = 0; i < 9; i++) { const an = -1.5 + (3 * i) / 8, p = at(an), mid = i === 4, tall = mid ? 0.062 : 0.044 - Math.abs(i - 4) * 0.004, tip = [p[0] * 1.02, p[1] + 0.012 + tall, p[2] + 0.002]; thing(tubeGrid([[p[0], p[1] + 0.01, p[2]], tip], (t) => [lerp(0.0032, 0.0016, t), 0.0022], () => [Math.sin(an), 0, Math.cos(an)], 6), 'gold'); const r = mid ? 0.0165 : i % 2 ? 0.0105 : 0.0075, T = [], S2 = V(Math.cos(an), 0, -Math.sin(an)), D = V(Math.sin(an), 0.1, Math.cos(an)), Q = (x, y, z) => { const q = V(...tip).addScaledVector(S2, x).addScaledVector(D, z); return Object.assign([q.x, q.y + y, q.z], { w: HEAD, uv: G.at('gold', 0.5, 0.5) }); }; for (let j = 0; j < 10; j++) { const t0 = (j / 10) * TAU + Math.PI / 2, t1 = ((j + 1) / 10) * TAU + Math.PI / 2, R = (t, e) => [Math.cos(t) * r * (e % 2 ? 0.46 : 1), Math.sin(t) * r * (e % 2 ? 0.46 : 1)], [x0, y0] = R(t0, j), [x1, y1] = R(t1, j + 1); tri(T, Q(0, 0, r * 0.3), Q(x0, y0, 0), Q(x1, y1, 0)); tri(T, Q(0, 0, -r * 0.3), Q(x1, y1, 0), Q(x0, y0, 0)); } worn.shapes(T, 10); }
    else for (const s of [-1, 1]) { const c0 = at(s * 0.3, 0.003), T = through([at(s * 0.08, 0.003), [c0[0], c0[1] + 0.013, c0[2]], [at(s * 0.52, 0.003)[0], c0[1] + 0.003, at(s * 0.52, 0.003)[2]]], 5); thing(tubeGrid(T, (t) => [0.0022 * (1 - t * 0.5), 0.0022 * (1 - t * 0.5)], () => [0, 0, 1], 5), 'gold'); }
  }
  if (a.hat === 'antlers') for (const s of [-1, 1]) { const horn = (pts, r) => thing(tubeGrid(through(pts, 4), (t) => { const q = r * Math.max(0.12, 1 - t * 0.85) * (1 + 0.1 * Math.sin(t * 24)); return [q, q]; }, () => [0, 0, 1], 8), 'antler', 2, 5), b0 = [s * 0.052, HY + 0.196 + hairOff * 0.2, 0.008]; horn([b0, [s * 0.075, HY + 0.245, -0.004], [s * 0.118, HY + 0.285, -0.026], [s * 0.128, HY + 0.345, -0.034]], 0.0105); horn([[s * 0.082, HY + 0.253, -0.008], [s * 0.088, HY + 0.285, 0.024], [s * 0.082, HY + 0.312, 0.042]], 0.0072); horn([[s * 0.118, HY + 0.286, -0.026], [s * 0.155, HY + 0.3, -0.016], [s * 0.178, HY + 0.332, -0.012]], 0.0066); thing(ballGrid(b0, 0.0165, 0.009, 0.0165, 6, 12), 'antler'); }
  /** What closes the crown of a hat whose rows begin in a small round at the top of the head. */
  const crownOf = (row, off, up = 0) => { const f = H.round(0, H.topY, off), b = H.round(Math.PI, H.topY, off); return row.map(() => [0, f[1] + off * 0.12 + up, (f[2] + b[2]) / 2]); };
  if (a.hat === 'pointed-hat' || a.hat === 'sun-hat') {
    const pointed = a.hat === 'pointed-hat', y0 = HY + 0.142, f = H.ring(y0), rx = f.rx + Math.min(hairOff, 0.034) + 0.008, rz = f.rz + Math.min(hairOff, 0.034) + 0.008, brim = pointed ? 0.125 : 0.16, n = Math.round(44 * fine), R = (k, dy, back = 0, side = 0, wave = 0) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU + Math.PI, c = Math.cos(an); return [Math.sin(an) * (rx * (k > 1 ? 1 : k) + (k > 1 ? (k - 1) * brim : 0)) + side, y0 + dy + wave * (0.5 * Math.cos(an * 2 + 0.4) - 0.35 + 0.35 * Math.sin(an * 3)) + (k > 1 ? c * 0.014 * (k - 1) : 0), f.zc + back + c * (rz * (k > 1 ? 1 : k) + (k > 1 ? (k - 1) * brim : 0))]; });
    const crown = pointed ? [R(1, -0.002), R(1.0, 0.012), R(0.95, 0.05, -0.002), R(0.79, 0.105, -0.01), R(0.6, 0.155, -0.022, 0.003), R(0.45, 0.2, -0.042, 0.008), R(0.35, 0.238, -0.07, 0.014), R(0.23, 0.262, -0.112, 0.02), R(0.12, 0.258, -0.152, 0.026), R(0.03, 0.24, -0.182, 0.03), R(0.001, 0.238, -0.184, 0.03)] : [R(1, -0.002), R(1.0, 0.014), R(0.97, 0.05), R(0.88, 0.078), R(0.66, 0.097), R(0.3, 0.105), R(0.001, 0.106)];
    const S1 = refine(crown, { rows: fine < 1 ? 2 : 4, cols: 1 }); if (pointed) for (const row of S1) for (const p of row) { const h = p[1] - y0; p[0] += 0.006 * bump((h - 0.11) / 0.012) * (p[0] > 0 ? 1 : -1) * -1; }
    const straw = (p, r, c, u, v) => G.at('straw', u * 30, v * 6), skinOf = pointed ? patch('main', 9, 6) : straw; thing(S1, 'main', 1, 1, { uv: skinOf, out: (p) => [p[0], p[1] - y0, p[2] - f.zc] });
    const drop = pointed ? 0.012 : 0.02; thing(refine([R(1, 0.001), R(1.3, 0.0, 0, 0, drop * 0.2), R(1.65, -0.001, 0, 0, drop * 0.7), R(1.98, 0.002, 0, 0, drop * 1.25), R(2, -0.0015, 0, 0, drop * 1.25), R(1.97, -0.005, 0, 0, drop * 1.25), R(1.5, -0.007, 0, 0, drop * 0.5), R(1, -0.006)], { rows: fine < 1 ? 1 : 3, cols: 1 }), pointed ? 'main' : 'straw', 1, 1, { uv: pointed ? patch('main', 12, 3) : (p, r, c, u, v) => G.at('straw', v * 24, u * 9), out: () => [0, 1, 0] });
    const band = (dy, k) => R(1, dy).map((p) => [p[0] * (1 + k / rx), p[1], f.zc + (p[2] - f.zc) * (1 + k / rz)]); thing([band(0.004, 0.0015), band(0.006, 0.0045), band(0.028, 0.0035), band(0.03, 0.0)], pointed ? 'trim' : 'second', 9, 1);
    if (pointed) { const p = [0, y0 + 0.017, f.zc + rz + 0.006]; thing(buckle(p, [0, 0, 1], 0.0155, 0.0145, 0.003), 'gold'); const q = [S1.at(-1)[0][0], S1.at(-1)[0][1] - 0.012, S1.at(-1)[0][2] - 0.004], T = []; for (const d of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) spike(T, q, d, 0.015, 0.006, (x, y, z) => Object.assign([x, y, z], { w: HEAD, uv: G.at('gold') }), 4); worn.shapes(T, 20); }
    else { const p = [rx * 0.66, y0 + 0.02, f.zc + rz * 0.78]; bloom(worn, onHead, G.at, p, [0.62, 0.15, 0.75], 0.031, 'white', 'yellow'); bloom(worn, onHead, G.at, [p[0] + 0.024, p[1] - 0.004, p[2] - 0.028], [0.85, 0.15, 0.5], 0.022, 'pink', 'yellow', 0.4); for (const s of [-1, 1]) leafOf(worn, onHead, G.at, p, [s * 0.75, s * 0.25, -s * 0.6], [0.6, 0.2, 0.75], 0.05, 0.012, 'leaf'); }
  }
  if (a.hat === 'headscarf') {
    const n = Math.round(72 * fine), off = Math.min(hairOff, 0.026) + 0.005, lineAt = scarfLine;
    // (a cloth: it closes in to the head at its edge, and its folds are drawn back to the knot)
    const lie = (an, y, t) => { const c = Math.cos(an); return lerp(off, 0.0085, smooth(0.35, 0.97, t)) + lerp(0.0007, 0.0032, smooth(0.6, -0.7, c)) * Math.sin((y - 0.03) / 0.0062 + c * 3.4) * smooth(0.1, 0.5, t); };
    const S1 = Array.from({ length: 13 }, (_, i) => Array.from({ length: n }, (_, j) => { const an = (j / n) * TAU + Math.PI, t = i === 12 ? 1 : i / 11, y = lerp(H.topY, lineAt(an), Math.pow(t, 1.35) * 0.62 + t * 0.38); return H.round(an, y, i === 12 ? 0.001 : lie(an, y, t) + (i === 11 ? 0.0012 : 0)); })); S1.unshift(crownOf(S1[0], off)); thing(S1, 'scarf', 1, 1, { uv: (p, r, c, u, v) => G.at(r > 11 ? 'trim' : 'scarf', u * 9, v * 4), out: (p) => [p[0], p[1] - HY - 0.08, p[2] + 0.01] });
    const c0 = [0, HY + 0.03, -0.142 - off * 0.7]; thing(ballGrid(c0, 0.021, 0.017, 0.014, 7, 12), 'scarfD', 2, 1); for (const [x, y, z] of [[0.055, -0.075, -0.026], [-0.045, -0.095, -0.02]]) thing(tubeGrid(through([c0, [c0[0] + x * 0.5, c0[1] + y * 0.3, c0[2] + z], [c0[0] + x, c0[1] + y, c0[2] + z * 0.9]], 4), (t) => [lerp(0.009, 0.0225, t) * (t > 0.97 ? 0.5 : 1), 0.0032], () => [0, 0.3, -1], 8, { square: 3 }), 'scarf', 1, 3);
    for (let i = 0; i < 26; i++) { const an = i * 2.4, y = 0.07 + ((i * 0.37) % 1) * 0.12; const line = lineAt(an), t = (H.topY - y) / (H.topY - line); if (y < line + 0.014) continue; const p = H.round(an, y, lie(an, y, t * 0.92) + 0.0012); thing(ballGrid(p, 0.0042, 0.0042, 0.0042, 4, 6), 'trim'); }
  }
  if (a.hat === 'hood') {
    const n = Math.round(44 * fine), op = 0.66, off = Math.min(hairOff, 0.034) + 0.026, rows = 14;
    // over the head from the back of the neck to an opening round the face, with a rolled edge and its peak drawn back
    const S1 = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: n + 5 }, (_, j) => {
      const u = clamp01((j - 2) / n), t = i / rows, edge = Math.min(j - 2, n - (j - 2)), an = lerp(op, TAU - op, u), low = -0.075, y = lerp(H.topY, low, Math.pow(t, 1.3) * 0.62 + t * 0.38), narrow = smooth(-0.075, 0.01, y), p = H.round(lerp(an, Math.PI, 0), Math.max(y, -0.05), off * lerp(0.7, 1, narrow) + (edge < 0 ? -0.008 * -edge : edge === 0 ? 0.004 : 0));
      if (edge < 0) p[2] -= 0.004 * -edge; const back = Math.max(0, -Math.cos(an)); p[2] -= 0.035 * bump((y - 0.15) / 0.07) * back; p[1] += 0.022 * bump((y - 0.19) / 0.04) * (0.4 + back * 0.6 * (1 - smooth(0.19, H.topY, y))); p[2] += 0.014 * smooth(0.6, 0.1, Math.abs(Math.sin(an / 1)) + Math.max(0, -Math.cos(an)) * 2) * 0; return p;
    }));
    S1.unshift(crownOf(S1[0], off, 0.0085));
    thing(refine(S1, { rows: 1, cols: 1, closed: false }), 'cloak', 1, 1, { closed: false, uv: (p, r, c, u, v) => G.at(c < 4 || c > n ? 'trim' : 'cloak', u * 9, v * 5), out: (p) => [p[0], p[1] - HY - 0.06, p[2] + 0.02] });
    // the front of it over the brow
    const S2 = Array.from({ length: 6 }, (_, i) => Array.from({ length: 13 }, (_, j) => { const an = lerp(-op, op, j / 12), t = i / 5, yL = lerp(0.138, 0.162, bump(an / 0.45)) - 0.09 * Math.pow(Math.abs(an) / op, 4) * 0, y = lerp(H.topY, yL, Math.pow(t, 1.35) * 0.62 + t * 0.38), p = H.round(an, y, off + 0.004 - 0.0065 * smooth(0.86, 0.98, Math.abs(an) / op)); p[1] += 0.022 * bump((y - 0.19) / 0.04) * 0.4; if (i === 5) p[2] += 0.004; return p; })); S2.unshift(crownOf(S2[0], off, 0.0085)); thing(refine(S2, { rows: 2, cols: 2, closed: false }), 'cloak', 1, 1, { closed: false, uv: (p, r, c, u, v) => G.at(v > 0.84 ? 'trim' : 'cloak', u * 3, v * 3), out: (p) => [p[0], p[1] - HY - 0.06, p[2] + 0.02] });
    // and its skirt, lying on the shoulders
    const S3 = [[-0.05, 0.1, 0.105, -0.022], [-0.085, 0.104, 0.104, -0.028], [-0.12, 0.128, 0.118, -0.032], [-0.148, 0.163, 0.132, -0.034]].map(([dy, x, z, zc]) => Array.from({ length: 33 }, (_, j) => { const an = lerp(0.42, TAU - 0.42, j / 32), k = 1 + 0.018 * Math.sin(an * 9) * clamp01((-dy - 0.07) / 0.06); return Object.assign([Math.sin(an) * x * k, HY + dy - 0.02 * Math.pow(Math.abs(Math.sin(an)), 3) * clamp01((-dy - 0.1) / 0.04) * 0, zc + Math.cos(an) * z * k], { w: [['neck_01', lerp(0.5, 0.1, clamp01((-dy - 0.05) / 0.09))], ['Head', 0.5 * (1 - clamp01((-dy - 0.05) / 0.05))], ['spine_03', 0.4 + 0.5 * clamp01((-dy - 0.05) / 0.1)]] }); }));
    worn.sheet(refine(S3, { rows: 3, cols: 1, closed: false }), { closed: false, uv: (p, r, c, u, v) => G.at(v > 0.9 ? 'trim' : 'cloak', u * 9, v * 3), out: (p) => [p[0], 0.05, p[2] + 0.03] });
  }
  if (a.glasses) {
    const y = EYE.y, r = 0.0255, zAt = (x) => { const p = H.skin(H.angleOf(x, y), y); return p[2] + 0.012; };
    for (const s of [-1, 1]) { const cx = s * EYE.x, z = zAt(cx); thing(tubeGrid(Array.from({ length: 25 }, (_, i) => { const an = (i / 24) * TAU, x = cx + Math.sin(an) * r; return [x * H.G, HY + (y + Math.cos(an) * r * 0.95) * H.G, z - Math.abs(x) * 0.12]; }), () => [0.0017, 0.0017], () => [0, 0, 1], 6), 'gold', 1, 6); const e = H.round(s * 1.6, 0.074, 0.004); thing(tubeGrid([[(cx + s * r) * H.G, HY + 0.076 * H.G, z - 0.007], [e[0], e[1], e[2]], [e[0], e[1] - 0.004, e[2] - 0.02]], () => [0.0015, 0.0015], () => [0, 1, 0], 5), 'gold'); }
    const z = zAt(0.016); thing(tubeGrid(through([[-0.0115 * H.G, HY + 0.0735 * H.G, z - 0.002], [0, HY + 0.079 * H.G, z + 0.004], [0.0115 * H.G, HY + 0.0735 * H.G, z - 0.002]], 4), () => [0.0015, 0.0015], () => [0, 0, 1], 5), 'gold');
  }
  if (a.earrings !== 'none' && a.hat !== 'hood') for (const s of [-1, 1]) {
    const e = H.round(1.62, 0.062), c0 = [s * (e[0] + 0.003), e[1] - 0.027, e[2] - 0.004]; thing(ballGrid(c0, 0.0034, 0.0034, 0.0034, 6, 8), 'gold');
    if (a.earrings === 'hoops') thing(tubeGrid(Array.from({ length: 21 }, (_, i) => { const an = (i / 20) * TAU, r = 0.0165; return [c0[0] + s * 0.003, c0[1] - r + Math.cos(an) * r, c0[2] + Math.sin(an) * r]; }), () => [0.0018, 0.0018], () => [1, 0, 0], 6), 'gold', 1, 4);
    if (a.earrings === 'drops') { thing(tubeGrid([c0, [c0[0] + s * 0.002, c0[1] - 0.013, c0[2]]], () => [0.0009, 0.0009], () => [0, 0, 1], 4), 'gold'); glowing.sheet([[-0.012, 0.0005], [-0.017, 0.0028], [-0.024, 0.0054], [-0.029, 0.0046], [-0.0325, 0.0005]].map(([dy, r]) => Array.from({ length: 9 }, (_, i) => { const an = (i / 9) * TAU; return [c0[0] + s * 0.002 + Math.sin(an) * r, c0[1] + dy, c0[2] + Math.cos(an) * r]; })).map(onHead), { uv: () => GL.at('gem') }); }
    if (a.earrings === 'leaves') for (const k of [-1, 0, 1]) leafOf(worn, onHead, G.at, [c0[0] + s * 0.002, c0[1] - 0.002, c0[2]], [s * 0.1, -1, k * 0.5], [s, 0, 0], k ? 0.021 : 0.029, 0.0055, 'gold');
  }
  // ---- a scarf wound round the neck, its ends hanging
  if (a.scarf) {
    const NYs = J.neck_01.y, w = (p) => { p.w = [['neck_01', 0.5], ['spine_03', 0.5]]; return p; }, n = Math.round(40 * fine), wind = (y, r, tilt, thick, name) => { const g2 = tubeGrid(Array.from({ length: n + 1 }, (_, i) => { const an = (i / n) * TAU; return [Math.sin(an) * r * 1.1, NYs + y + Math.cos(an + tilt) * 0.009, -0.025 + Math.cos(an) * r]; }), () => [0.0175, thick], (p) => [p[0], 0.25, p[2] + 0.025], 10); g2.forEach((ring, i) => ring.forEach((p, j) => { const k = 0.0016 * Math.sin(i * 1.7 + j * 2.1); p[0] += k; p[1] += k; })); worn.sheet(g2.map((q) => q.map(w)), { uv: (p, r2, c, u, v) => G.at(name, v * 16, u * 2) }); };
    wind(-0.004, 0.0755, 0.6, 0.012, 'scarf'); wind(0.022, 0.069, 2.6, 0.0115, 'scarfD');
    const k0 = [0.045, NYs - 0.012, 0.062]; worn.sheet(ballGrid(k0, 0.021, 0.019, 0.015, 7, 12).map((q) => q.map(w)), { uv: patch('scarfD', 2, 2) });
    for (const [x, len, z] of [[0.012, 0.235, 0], [0.036, 0.185, 0.008]]) { const pts = through([k0, [k0[0] + x * 0.5, k0[1] - 0.06, 0], [k0[0] + x * 0.85, k0[1] - len * 0.6, 0], [k0[0] + x, k0[1] - len, 0]].map((p, i) => { if (!i) return p; const e = torsoAt(p[1]), u = p[0] / e.rx; return [p[0], p[1], e.zc + e.rz * Math.sqrt(Math.max(0, 1 - u * u)) + (full ? 0.018 : 0.01) + 0.014 + z]; }), 4), g2 = tubeGrid(pts, (t) => [lerp(0.013, 0.0215, smooth(0, 0.4, t)), 0.0048], () => [0.2, 0, 1], 9, { square: 3 }), wt = (t) => [['neck_01', 0.5 * (1 - t)], ['spine_03', 0.5 + 0.5 * t]]; g2.forEach((q, i) => q.forEach((p) => { p.w = wt(clamp01(i / (g2.length - 1) * 2)); })); worn.sheet(g2, { uv: (p, r, c, u, v) => G.at(v > 0.8 && v < 0.86 ? 'trim' : 'scarf', u * 2, v * 6) }); const e = pts.at(-1); for (let i = 0; i < 6; i++) worn.sheet(tubeGrid([[e[0] + (i - 2.5) * 0.007, e[1] + 0.002, e[2]], [e[0] + (i - 2.5) * 0.0076, e[1] - 0.022, e[2] + 0.001]], (t) => [0.0024 * (1 - t * 0.4), 0.0022], () => [0, 0, 1], 5).map((q) => q.map((p) => ((p.w = wt(1)), p))), { uv: patch('scarf') }); }
  }
  // ---- a satchel at the hip, on its strap
  if (a.back === 'satchel') {
    const bx = -0.206 * F.h, by = J.spine_01.y - 0.12, w = (p) => { p.w = [['pelvis', 1]]; return p; }, slab = (cx, cy, cz, tx2, hy, hz, name, su = 2) => worn.sheet([-1.0, -0.97, -0.6, 0.6, 0.97, 1.0].map((t, i) => Array.from({ length: 20 }, (_, j) => { const an = (j / 20) * TAU, q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.42), k = [0.001, 0.93, 1, 1, 0.93, 0.001][i]; return w([cx + t * tx2, cy + q(Math.cos(an)) * hy * k, cz + q(Math.sin(an)) * hz * k]); })), { uv: patch(name, su, 1), out: (p) => [p[0] - cx, p[1] - cy, p[2] - cz] });
    slab(bx, by, 0.0, 0.031, 0.066, 0.083, 'leather', 5); slab(bx - 0.006, by + 0.022, 0.0, 0.0315, 0.047, 0.0865, 'dark', 5); slab(bx - 0.0385, by - 0.02, 0, 0.003, 0.021, 0.009, 'leather'); worn.sheet(buckle([bx - 0.0425, by - 0.022, 0], [-1, 0, 0], 0.0105, 0.0095, 0.0022).map((q) => q.map(w)), { uv: patch('gold') });
    const over2 = o.vest === 'open' || o.vest === 'laced' || o.vest === 'bib' ? 0.0135 : 0.0045, st = [[-1.62, 1.045], [-1.3, 1.1], [-0.72, 1.24], [-0.05, 1.38], [0.42, 1.475], [0.9, 1.538], [1.55, 1.566], [2.2, 1.54], [2.75, 1.45], [3.3, 1.32], [3.9, 1.19], [4.4, 1.09], [4.66, 1.045]].map(([an, y]) => [an, y, over2 + (y < 1.16 && y > 1.06 ? 0.012 : 0)]); strapOn(st, 0.0135, 0.0032, 'leather'); const p = onTorso(-0.05, 1.38, over2 + 0.011); worn.sheet(buckle(p, [0, 0, 1], 0.0165, 0.0165, 0.0026).map((q) => q.map((v) => ((v.w = p.w), v))), { uv: patch('gold') });
  }

  // things that ride on a bone and keep their own way up: held in a hand, or worn on the back
  const held = a.held, grip = (s) => { const W = J['hand_' + s]; return V(W.x + (s === 'l' ? 0.088 : -0.088), W.y - 0.03, W.z + 0.004); };
  if (held !== 'none') {
    const M = new Form('carried', G), GM = new Form('carried', GL), id = (q) => q, side = held === 'staff' || held === 'bouquet' ? 'r' : 'l', put = (g2, name, su = 1, sv = 1, more) => M.sheet(g2, { uv: patch(name, su, sv), ...more }), lit = (g2, name, more) => GM.sheet(g2, { uv: () => GL.at(name), ...more });
    const lathe = (rows, n = 16, c = [0, 0]) => rows.map(([y, r, r2 = r]) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU; return [c[0] + Math.sin(an) * r, y, c[1] + Math.cos(an) * r2]; })), rod = (pts, r, name, n = 6) => put(tubeGrid(pts, (t, i) => { const q = typeof r === 'function' ? r(t, i) : r; return [q, q]; }, () => [0.3, 0.2, 1], n), name, 1, 4);
    if (held === 'lantern') {
      rod(Array.from({ length: 15 }, (_, i) => { const an = lerp(-0.62, 0.62, i / 14) * Math.PI; return [Math.sin(an) * 0.036, -0.036 + Math.cos(an) * 0.036, 0]; }), 0.0034, 'iron'); put(lathe([[-0.055, 0.0006], [-0.057, 0.01], [-0.066, 0.013], [-0.07, 0.0235], [-0.082, 0.045], [-0.09, 0.0525], [-0.095, 0.0525], [-0.096, 0.03], [-0.096, 0.001]], 6), 'iron', 3, 2); put(lathe([[-0.205, 0.001], [-0.205, 0.048], [-0.209, 0.054], [-0.22, 0.054], [-0.226, 0.045], [-0.227, 0.001]], 6), 'iron', 3, 2);
      for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; rod([[Math.sin(an) * 0.044, -0.094, Math.cos(an) * 0.044], [Math.sin(an) * 0.044, -0.207, Math.cos(an) * 0.044]], 0.0033, 'iron', 5); } lit(lathe([[-0.098, 0.0385], [-0.203, 0.0385]], 6), 'glow'); lit(lathe([[-0.125, 0.0005], [-0.14, 0.007], [-0.16, 0.0125], [-0.175, 0.011], [-0.183, 0.003]], 10), 'wing2');
    }
    if (held === 'staff') {
      rod(through([[0.004, -0.95, 0], [-0.005, -0.6, 0.004], [0.004, -0.2, 0], [-0.003, 0.25, 0.004], [0.004, 0.56, 0], [0.026, 0.66, 0], [0.03, 0.74, 0.0], [-0.004, 0.79, 0], [-0.034, 0.755, 0], [-0.026, 0.71, 0]], 5), (t) => (t > 0.82 ? lerp(0.013, 0.005, (t - 0.82) / 0.18) : 0.0145 + 0.0022 * Math.sin(t * 46)), 'wood', 9); for (const [y, s] of [[0.3, 1], [0.34, -1], [0.43, 1]]) leafOf(M, id, G.at, [0, y, 0], [s * 0.8, 0.7, 0.3], [0, 0.5, 1], 0.05, 0.013, s > 0 ? 'leaf' : 'leaf2'); rod(through([[0.012, 0.24, 0.01], [-0.014, 0.29, 0.012], [0.014, 0.35, 0.012], [-0.012, 0.42, 0.012], [0.014, 0.49, 0.01]], 4), 0.0028, 'leafD', 5);
      { const T = [], Q = (x, y, z) => Object.assign([x, y, z], { uv: GL.at('gem') }), c = [-0.001, 0.735, 0], ring = Array.from({ length: 6 }, (_, i) => { const an = (i / 6) * TAU; return Q(c[0] + Math.sin(an) * 0.0165, c[1], c[2] + Math.cos(an) * 0.0165); }); for (let i = 0; i < 6; i++) { tri(T, ring[i], ring[(i + 1) % 6], Q(c[0], c[1] + 0.036, c[2])); tri(T, ring[(i + 1) % 6], ring[i], Q(c[0], c[1] - 0.026, c[2])); } GM.shapes(T, 5); }
    }
    if (held === 'book') {
      const T = [], slab = (x0, x1, y0, y1, z0, z1, name, crease = 20) => { const P = (x, y, z) => Object.assign([x, y, z], { uv: G.at(name, x * 9, z * 9) }), L = [[P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]]; loft(T, L); void crease; };
      slab(-0.092, 0.092, -0.001, 0.0045, -0.064, 0.064, 'second'); slab(-0.092, 0.092, 0.0335, 0.039, -0.064, 0.064, 'second'); slab(-0.086, 0.088, 0.0045, 0.0335, -0.058, 0.06, 'paper'); slab(-0.0945, -0.088, -0.001, 0.039, -0.064, 0.064, 'second'); for (const z of [-0.045, 0.045]) slab(-0.0955, -0.07, -0.002, 0.04, z - 0.005, z + 0.005, 'trim'); slab(-0.05, 0.05, 0.039, 0.0398, -0.038, 0.038, 'trim'); slab(-0.046, 0.046, 0.0398, 0.0402, -0.034, 0.034, 'second'); slab(0.03, 0.036, 0.0, 0.036, 0.058, 0.094, 'scarf'); for (const p of new Set(T)) { const y = p[1]; p[1] = -p[2] - 0.02; p[2] = y + 0.022; } M.shapes(T, 20); put(ballGrid([0, -0.02, 0.063], 0.015, 0.015, 0.003, 6, 12), 'gold');
    }
    if (held === 'bouquet') {
      const cols = ['pink', 'violet', 'white', 'pink', 'violet', 'white', 'pink', 'white', 'violet']; put(lathe([[-0.1, 0.012], [-0.06, 0.0135], [-0.01, 0.022], [0.035, 0.046], [0.052, 0.058]], 18).map((q, j) => q.map((p, i) => [p[0], p[1] + (j === 4 ? 0.008 * Math.sin(i * 2.1) : 0), p[2]])), 'paper', 5, 2); put(lathe([[-0.038, 0.017], [-0.034, 0.021], [-0.018, 0.0225], [-0.014, 0.02]], 14), 'trim', 3, 1);
      for (let i = 0; i < 9; i++) { const an = i * 2.4, r = i ? 0.02 + 0.022 * (i % 2) : 0, c = [Math.sin(an) * r, 0.092 - r * 0.7 + (i % 3) * 0.006, Math.cos(an) * r]; rod([[0, -0.02, 0], c], 0.002, 'leafD', 4); bloom(M, id, G.at, c, [Math.sin(an) * r * 14, 1, Math.cos(an) * r * 14 + 0.15], 0.0245 + (i % 3) * 0.003, cols[i], 'yellow', i); } for (let i = 0; i < 8; i++) { const an = i * 0.785, r = 0.045; leafOf(M, id, G.at, [Math.sin(an) * 0.03, 0.045, Math.cos(an) * 0.03], [Math.sin(an) * r * 14, 0.75, Math.cos(an) * r * 14], [0, 1, 0], 0.052, 0.012, i % 2 ? 'leaf' : 'leaf2'); }
    }
    if (held === 'teacup') {
      const c = [0, 0.04], n = 24; put(lathe([[-0.001, 0.001], [-0.001, 0.028], [0.003, 0.042], [0.009, 0.066], [0.0115, 0.067], [0.0095, 0.058], [0.006, 0.03], [0.006, 0.001]], n, c), 'cup', 1, 1); put(lathe([[0.006, 0.016], [0.01, 0.0185], [0.016, 0.026], [0.03, 0.036], [0.05, 0.041], [0.064, 0.0445], [0.0655, 0.0435], [0.063, 0.042], [0.045, 0.037], [0.02, 0.022]], n, c), 'cup'); put(lathe([[0.0535, 0.0395], [0.0538, 0.02], [0.0539, 0.0005]], n, c), 'tea', 1, 1, { out: () => [0, 1, 0] }); put(lathe([[0.0585, 0.0435], [0.0605, 0.0447], [0.0625, 0.0449]], n, c), 'gold'); rod(through([[0.038, 0.052, 0.04], [0.056, 0.055, 0.04], [0.064, 0.04, 0.04], [0.054, 0.026, 0.04], [0.033, 0.024, 0.04]], 4), 0.0036, 'cup', 7); bloom(M, id, G.at, [0.012, 0.057, 0.05], [0, 1, 0], 0.011, 'pink', 'yellow');
    }
    const at = grip(side), hold = new THREE.Group();
    if (held === 'teacup' || held === 'bouquet' || held === 'book') at.y += 0.012;
    rides.push({ bone: 'hand_' + side, at, upright: true, object: hold, parts: [M, GM], light: held === 'lantern' ? [0, -0.15, 0] : held === 'staff' ? [0, 0.74, 0] : null });
  }
  if (a.back === 'wings') {
    // two pairs of wings, painted thin and bright with their veins, on softly bent sheets
    const px2 = 384, c = canvasOf(px2, px2), g = c.getContext('2d'), wing = (upper) => { g.beginPath(); if (upper) { g.moveTo(4, 176); g.bezierCurveTo(40, 60, 170, -6, 330, 12); g.bezierCurveTo(392, 40, 350, 120, 268, 160); g.bezierCurveTo(180, 200, 70, 196, 4, 176); } else { g.moveTo(4, 206); g.bezierCurveTo(70, 196, 200, 206, 240, 250); g.bezierCurveTo(262, 300, 220, 372, 176, 380); g.bezierCurveTo(130, 350, 40, 290, 4, 206); } g.closePath(); };
    for (const up of [true, false]) { g.save(); wing(up); g.clip(); const y = up ? 176 : 206, k = g.createRadialGradient(4, y, 8, 4, y, up ? 350 : 270); k.addColorStop(0, '#ffffff'); k.addColorStop(0.3, shade(a.glow, 0.62)); k.addColorStop(0.68, shade(a.glow, 0.22)); k.addColorStop(1, a.glow); g.globalAlpha = 0.86; g.fillStyle = k; g.fillRect(0, 0, px2, px2); g.globalAlpha = 0.95; g.strokeStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const t = i / 8, tx2 = up ? lerp(150, 345, Math.sin(t * Math.PI * 0.5)) : lerp(245, 90, t), ty = up ? lerp(20, 176, t) : lerp(236, 380, t); g.lineWidth = 2.6; g.beginPath(); g.moveTo(4, y); g.quadraticCurveTo(tx2 * 0.5, lerp(y, ty, 0.36), tx2, ty); g.stroke(); g.lineWidth = 1.3; for (const q of [0.55, 0.75]) { g.beginPath(); g.moveTo(tx2 * q, lerp(y, ty, q * 0.9)); g.lineTo(tx2 * q + 26, lerp(y, ty, q * 0.9) + (up ? 20 : 24)); g.stroke(); } } g.globalAlpha = 0.8; g.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) { const t = i / 11, x = up ? lerp(200, 330, Math.sin(t * Math.PI)) : lerp(226, 160, t), yy = up ? lerp(24, 158, t) : lerp(254, 368, t); g.beginPath(); g.arc(x, yy, 3 + (i % 3) * 1.6, 0, TAU); g.fill(); } g.restore(); g.save(); wing(up); g.strokeStyle = shade(a.glow, 0.5); g.lineWidth = 5; g.stroke(); g.restore(); }
    const map = textureOf(c), mat = paintOf(map, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.42, transparent: true, alphaTest: 0.12, depthWrite: false, roughness: 0.3 });
    for (const k of [1, -1]) { const W = new Form('wing', { material: mat }), n = 10; W.sheet(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => { const u = j / n, v = i / n, x = u * 0.5; return [k * (x + 0.002), (0.46 - v) * 0.56, -0.1 * u - 0.05 * Math.sin(u * 2.2) * (0.4 + v) + 0.02 * u * u]; })), { closed: false, uv: (p, r, c2, u, v) => [u, 1 - v], out: () => [0, 0, 1] }); rides.push({ bone: 'spine_03', at: V(k * 0.022, J.spine_03.y + 0.045, torsoAt(J.spine_03.y).zc - torsoAt(J.spine_03.y).rz - 0.006), object: new THREE.Group(), flutter: k, parts: [W], thin: true }); }
  }

  for (const f of [worn, glowing]) if (!f.empty) parts.push(f);
  return { parts, rides, glow: a.glow, blink: made.blink };
}

// ---- building it -------------------------------------------------------------------------------------------------------
/**
 * Cloth worn over the legs (a skirt, a robe, a coat's tails), as a mesh whose points are set here each frame rather
 * than skinned on the graphics card, because which leg a point follows changes as the figure moves.
 *
 * Its points are of four kinds: p.w, hung on bones like any other (the waist); p.c = { k, p, e, n, side, own, over }, a
 * point of the ring that goes round the legs at level k (over: the point of another cloth that it stays outside, and
 * a point with `now` writes where it has come to there for such a one to read); p.c = { a, b, t }, a point between
 * two of those (a hem); and
 * p.c = { w, to, lift, side, k }, a point of the hips that closes on the ring below it as a thigh lifts (a lap).
 * A level ({ at, w, hang }) is the legs at one height: where the left leg's middle is, the bones it hangs on (the
 * right leg's are their mirror) and how much say the hips have there.
 *
 * A ring is a taut band round both legs. Each leg would carry a point of it to a place of its own; the point goes to
 * whichever place is further out the way the cloth faces there, and by degrees between the two when they are close.
 * So the side points stay with their own leg, the front goes with the leg that leads and the back with the one that
 * trails: the band is always drawn round the two legs wherever they are, and neither comes through it. The same
 * choice is then made between that place and where the point would hang if the hips alone held it: the cloth hangs
 * straight from the hips until a leg pushes it out. Sitting, the front rises with the lap and the back stays behind
 * the seat (below the knees the hips have no say: there the cloth lies round the calves wherever they are). How far
 * the cloth stands off the legs (e) is kept square to the hips rather than turned with each leg, so a wide hem hangs
 * and does not whip round a lifted heel. Last, any point a leg has still reached (limbs: the legs as rounded rods)
 * is pushed off it, a cloak a little further than a skirt (keep), so the one stays outside the other.
 *
 * What is drawn is a smooth sheet through those points (splineSteps, avatar-form.js) with soft folds pushed out of it.
 *
 * The mesh works its points out in updateMatrixWorld, which three.js calls on the way to every picture once the
 * bones stand where they will be drawn: nobody has to remember to call anything, and it is never a frame behind.
 */
function cloth(part, skeleton, index) {
  const { levels, rings, closed, cols, rows, folds, deep, uv } = part.cloth, SWING = 0.12, SEAT = 0.05, C = rings[0].length;
  // every guiding point once, the ones that others lean on first
  const nodes = [], at = new Map(), add = (q) => { if (at.has(q)) return at.get(q); if (q.c?.a) { add(q.c.a); add(q.c.b); } if (q.c?.to) add(q.c.to); at.set(q, nodes.length); nodes.push(q); return nodes.length - 1; };
  const guide = rings.map((ring) => ring.map(add)), out = new Float32Array(nodes.length * 3);
  // the smooth sheet drawn through them: what each of its points is made of, and how far a fold carries it out there
  const A = splineSteps(spacing(rings, 'rows'), rows), B = splineSteps(spacing(rings, 'cols', closed), cols, closed), R2 = A.length, C2 = B.length, W2 = closed ? C2 + 1 : C2, flat = new Float32Array(R2 * C2 * 3), done = new Float32Array(R2 * C2 * 3), face3 = new Float32Array(R2 * C2 * 3);
  const mixOf = [], from = [0]; for (const u of A) for (const v of B) { for (const [i, x] of u.mix) for (const [j, y] of v.mix) mixOf.push(guide[i][j] * 3, x * y); from.push(mixOf.length); }
  const shareOf = new Float32Array(mixOf), out2 = new Float32Array(R2 * C2);
  const geo = new THREE.BufferGeometry(), uvs = new Float32Array(R2 * W2 * 2), idx = [];
  const pos = new THREE.BufferAttribute(new Float32Array(R2 * W2 * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(R2 * W2 * 3), 3);
  // the bones it needs, each with the matrix that carries a point from where the body was bound to where the bone is
  const used = [], slot = new Map(), bone = (name) => { if (!index.has(name)) name = 'pelvis'; if (!slot.has(name)) { slot.set(name, used.length); used.push({ bone: skeleton.bones[index.get(name)], inverse: skeleton.boneInverses[index.get(name)], m: new THREE.Matrix4() }); } return slot.get(name); };
  const mirror = (n) => (n.endsWith('_l') ? n.slice(0, -1) + 'r' : n), hips = bone('pelvis');
  const L = levels.map((v) => ({ ...v, l: v.w.map(([n, k]) => [bone(n), k]), r: v.w.map(([n, k]) => [bone(mirror(n)), k]), ml: new Float64Array(16), mr: new Float64Array(16), liftL: 0, liftR: 0 }));
  // the legs as rounded rods, from joint to joint: [from bone, to bone, how thick along the way], and where they are now
  const rods = ['l', 'r'].flatMap((s) => part.cloth.limbs.map((b) => ({ a: bone(`${b.from}_${s}`), b: bone(`${b.to}_${s}`), r: b.r, p: [0, 0, 0], d: [0, 0, 0], len: 1 }))), KEEP = 0.01 + (part.cloth.keep ?? 0), LIE = 0.0075 + (part.cloth.keep ?? 0) * 0.5;
  const hung = nodes.map((q) => (q.c && !q.c.to ? null : (q.c?.w ?? q.w ?? [['pelvis', 1]]).map(([n, k]) => [bone(n), k])));
  const mesh = new THREE.Mesh(geo, part.form.fig.material), inv = new THREE.Matrix4(), mix = new Float64Array(16);
  const v = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], na = [0, 0, 0], nb = [0, 0, 0], nh = [0, 0, 0];
  const blend = (to, ws) => { to.fill(0); let sum = 0; for (const [i, k] of ws) { const e = used[i].m.elements; for (let j = 0; j < 16; j++) to[j] += e[j] * k; sum += k; } if (sum && sum !== 1) for (let j = 0; j < 16; j++) to[j] /= sum; return to; };
  const carry = (m, p, to) => { const x = p[0], y = p[1], z = p[2]; to[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; to[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; to[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; return to; };
  const turn = (m, p, to) => { const x = p[0], y = p[1], z = p[2]; to[0] = m[0] * x + m[4] * y + m[8] * z; to[1] = m[1] * x + m[5] * y + m[9] * z; to[2] = m[2] * x + m[6] * y + m[10] * z; return to; };
  /** The sheet through the guiding points as they stand, its folds, and the way it faces. */
  const facing = (P) => {
    for (let r = 0; r < R2; r++) for (let k = 0; k < C2; k++) {
      const up = Math.max(0, r - 1) * C2 + k, dn = Math.min(R2 - 1, r + 1) * C2 + k, l = r * C2 + (closed ? (k + C2 - 1) % C2 : Math.max(0, k - 1)), g = r * C2 + (closed ? (k + 1) % C2 : Math.min(C2 - 1, k + 1)), o = (r * C2 + k) * 3;
      const dx = P[dn * 3] - P[up * 3], dy = P[dn * 3 + 1] - P[up * 3 + 1], dz = P[dn * 3 + 2] - P[up * 3 + 2], ex = P[g * 3] - P[l * 3], ey = P[g * 3 + 1] - P[l * 3 + 1], ez = P[g * 3 + 2] - P[l * 3 + 2];
      const x = dy * ez - dz * ey, y = dz * ex - dx * ez, z = dx * ey - dy * ex, q = way / (Math.hypot(x, y, z) || 1); face3[o] = x * q; face3[o + 1] = y * q; face3[o + 2] = z * q;
    }
  };
  let way = 1, standing = false;
  const SOFT = Math.round(R2 / 9);
  const put = [0, 0, 0];
  /** Moves a point of the cloth, facing m, off any leg it is nearer than `keep` to. True when it had to (put: where to). */
  const off = (x, y, z, mx, my, mz, keep, passes) => {
    let moved = false;
    for (let pass = 0; pass < passes; pass++) for (const rod of rods) {
      const d = rod.d, t = clamp01(((x - rod.p[0]) * d[0] + (y - rod.p[1]) * d[1] + (z - rod.p[2]) * d[2]) / rod.len), rx = x - rod.p[0] - d[0] * t, ry = y - rod.p[1] - d[1] * t, rz = z - rod.p[2] - d[2] * t;
      const far = Math.hypot(rx, ry, rz), f = t * 4, i0 = Math.min(3, Math.floor(f)), room = rod.r[i0] + (rod.r[i0 + 1] - rod.r[i0]) * (f - i0) + keep;
      if (far >= room) continue;
      // straight out from the rod, unless that is back the way the cloth came: then on through, the way it faces
      // (as far as that is across the rod: along it there is no way out)
      const along = (mx * d[0] + my * d[1] + mz * d[2]) / rod.len, ux = mx - d[0] * along, uy = my - d[1] * along, uz = mz - d[2] * along, ul = Math.hypot(ux, uy, uz), dot = ul > 0.3 ? (rx * ux + ry * uy + rz * uz) / ul : 0;
      if (far < 1e-5 || (ul > 0.3 && dot < -0.2 * far)) { const go = -dot + Math.sqrt(Math.max(0, dot * dot - far * far + room * room)); x += (ux / ul) * go; y += (uy / ul) * go; z += (uz / ul) * go; }
      else { const go = (room - far) / far; x += rx * go; y += ry * go; z += rz * go; }
      moved = true;
    }
    put[0] = x; put[1] = y; put[2] = z; return moved;
  };
  // Cloth doesn't stretch: a stride draws it from one side to the other. So what is painted and stitched on it, and its
  // folds, are shared out evenly along the hem as it lies now (and at the waist stay where they were sewn).
  const made = new Float32Array(W2), lies = new Float32Array(W2), depth = new Float32Array(R2 * C2), uvNow = new THREE.BufferAttribute(uvs, 2);
  let left = 0, wide = 1;
  const measure = (to) => {
    to[0] = 0;
    for (let k = 1; k < W2; k++) { let d = 0; for (const r of [R2 >> 1, R2 - 1]) { const i = (r * C2 + (k % C2)) * 3, j = (r * C2 + k - 1) * 3; d += Math.hypot(flat[i] - flat[j], flat[i + 1] - flat[j + 1], flat[i + 2] - flat[j + 2]); } to[k] = to[k - 1] + d; }
    for (let k = 1, all = to[W2 - 1] || 1; k < W2; k++) to[k] /= all;
  };
  const spread = (now) => {
    for (let r = 0; r < R2; r++) {
      const h = clamp01((r / (R2 - 1) - 0.12) / 0.6), k0 = h * h * (3 - 2 * h) * 0.9;
      for (let k = 0; k < W2; k++) { const u = made[k] + (now[k] - made[k]) * k0; uvs[(r * W2 + k) * 2] = left + wide * u; if (k < C2) { const f = 0.5 - 0.5 * Math.cos(folds * TAU * u); out2[r * C2 + k] = depth[r * C2 + k] * f * f; } }
    }
    uvNow.needsUpdate = true;
  };
  const drape = () => {
    for (let i = 0, n = R2 * C2; i < n; i++) { let x = 0, y = 0, z = 0; for (let q = from[i]; q < from[i + 1]; q += 2) { const g = mixOf[q], k = shareOf[q + 1]; x += out[g] * k; y += out[g + 1] * k; z += out[g + 2] * k; } flat[i * 3] = x; flat[i * 3 + 1] = y; flat[i * 3 + 2] = z; }
    facing(flat);
    // (cloth has no sharp bends across it: where a knee or a calf pushes it out, that is spread up and down a little)
    if (standing) for (let pass = 0; pass < SOFT; pass++) for (let r = 3; r < R2 - 1; r++) for (let o = r * C2 * 3, n = o + C2 * 3, w = C2 * 3; o < n; o++) flat[o] += ((flat[o - w] + flat[o + w]) * 0.5 - flat[o]) * 0.7;
    // (between the guiding points too, the lap most of all, the sheet lies on the legs and not in them)
    if (standing) for (let i = C2 * 2, n = R2 * C2; i < n; i++) { const o = i * 3; if (off(flat[o], flat[o + 1], flat[o + 2], face3[o], face3[o + 1], face3[o + 2], LIE, 1)) { flat[o] = put[0]; flat[o + 1] = put[1]; flat[o + 2] = put[2]; } }
    if (standing) { measure(lies); spread(lies); }
    for (let i = 0, n = R2 * C2; i < n; i++) for (let q = 0; q < 3; q++) done[i * 3 + q] = flat[i * 3 + q] + face3[i * 3 + q] * out2[i];
    facing(done);
    const P = pos.array, N = nor.array;
    for (let r = 0; r < R2; r++) for (let k = 0; k < W2; k++) { const f = (r * C2 + (k % C2)) * 3, o = (r * W2 + k) * 3; P[o] = done[f]; P[o + 1] = done[f + 1]; P[o + 2] = done[f + 2]; N[o] = face3[f]; N[o + 1] = face3[f + 1]; N[o + 2] = face3[f + 2]; }
    pos.needsUpdate = nor.needsUpdate = true;
  };
  // as it was made: which way is out, where each point is painted, where the folds fall
  {
    nodes.forEach((q, i) => { out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2]; });
    drape(); let sum = 0; for (let i = 0; i < R2 * C2; i++) sum += face3[i * 3] * flat[i * 3] + face3[i * 3 + 2] * (flat[i * 3 + 2] + 0.03); if (sum < 0) way = -1;
    measure(made);
    for (let r = 0; r < R2; r++) for (let k = 0; k < W2; k++) { const i = r * C2 + (k % C2), o = r * W2 + k, p = [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]], t = uv(p, 0); uvs[o * 2 + 1] = t[1]; left = t[0]; wide = uv(p, 1)[0] - left; if (k < C2) depth[i] = deep(p[1]) * 1.35; if (r + 1 < R2 && k + 1 < W2) idx.push(o, o + 1, o + W2 + 1, o, o + W2 + 1, o + W2); }
    if (way > 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    spread(made); drape(); geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('uv', uvNow); geo.setIndex(idx); geo.userData.bind = pos.array.slice(); standing = true;
  }
  const set = () => {
    inv.copy(mesh.matrixWorld).invert();
    for (const u of used) { u.bone.updateWorldMatrix(true, false); u.m.multiplyMatrices(inv, u.bone.matrixWorld).multiply(u.inverse); }
    const H = used[hips].m.elements, fl = Math.hypot(H[8], H[9], H[10]) || 1, fx = H[8] / fl, fy = H[9] / fl, fz = H[10] / fl;   // the way the hips face
    for (const rod of rods) {
      const A = used[rod.a], B = used[rod.b], ea = A.bone.matrixWorld.elements, eb = B.bone.matrixWorld.elements, e = inv.elements;
      // (a joint is where its bone's own matrix puts the origin)
      for (const [m, to] of [[ea, rod.p], [eb, rod.d]]) { const x = m[12], y = m[13], z = m[14]; to[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; to[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; to[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      for (let j = 0; j < 3; j++) rod.d[j] -= rod.p[j];
      rod.len = rod.d[0] * rod.d[0] + rod.d[1] * rod.d[1] + rod.d[2] * rod.d[2] || 1;
    }
    for (const lv of L) {
      blend(lv.ml, lv.l); blend(lv.mr, lv.r);
      // how far each leg has carried its ring ahead of where the hips alone would hold it
      const c = lv.at, cr = [-c[0], c[1], c[2]];
      carry(lv.ml, c, a); carry(H, c, v); lv.liftL = (a[0] - v[0]) * fx + (a[1] - v[1]) * fy + (a[2] - v[2]) * fz;
      carry(lv.mr, cr, b); carry(H, cr, v); lv.liftR = (b[0] - v[0]) * fx + (b[1] - v[1]) * fy + (b[2] - v[2]) * fz;
    }
    nodes.forEach((q, i) => {
      const c = q.c, o = i * 3;
      if (!c || c.to) {
        carry(blend(mix, hung[i]), q, v);
        if (c) { const lv = L[c.k], k = c.lift * clamp01(((lv.liftR + (lv.liftL - lv.liftR) * c.side) / 0.1 - 0.15) / 0.3), t = at.get(c.to) * 3; for (let j = 0; j < 3; j++) v[j] += (out[t + j] - v[j]) * k; }
        out[o] = v[0]; out[o + 1] = v[1]; out[o + 2] = v[2]; return;
      }
      if (c.a) { const ia = at.get(c.a) * 3, ib = at.get(c.b) * 3; for (let j = 0; j < 3; j++) out[o + j] = out[ia + j] + (out[ib + j] - out[ia + j]) * c.t; return; }
      // where each leg would carry it, and which way it would face there
      const lv = L[c.k];
      carry(lv.ml, c.p, a); carry(lv.mr, c.p, b); turn(lv.ml, c.n, na); turn(lv.mr, c.n, nb);
      let mx = na[0] + nb[0], my = na[1] + nb[1], mz = na[2] + nb[2], ml = Math.hypot(mx, my, mz) || 1;
      const wl = c.own ? c.side : clamp01(c.side + ((a[0] - b[0]) * mx + (a[1] - b[1]) * my + (a[2] - b[2]) * mz) / ml / SWING);
      let x = b[0] + (a[0] - b[0]) * wl, y = b[1] + (a[1] - b[1]) * wl, z = b[2] + (a[2] - b[2]) * wl;
      // and where it would hang if the hips alone held it
      carry(H, c.p, v); turn(H, c.n, nh);
      mx = nb[0] + (na[0] - nb[0]) * wl + nh[0]; my = nb[1] + (na[1] - nb[1]) * wl + nh[1]; mz = nb[2] + (na[2] - nb[2]) * wl + nh[2]; ml = Math.hypot(mx, my, mz) || 1;
      const wh = lv.hang * clamp01(-((x - v[0]) * mx + (y - v[1]) * my + (z - v[2]) * mz) / ml / SEAT);
      x += (v[0] - x) * wh; y += (v[1] - y) * wh; z += (v[2] - z) * wh;
      const e = c.e;
      x += H[0] * e[0] + H[4] * e[1] + H[8] * e[2]; y += H[1] * e[0] + H[5] * e[1] + H[9] * e[2]; z += H[2] * e[0] + H[6] * e[1] + H[10] * e[2];
      // and no leg is left inside it: a calf folded up behind a thigh, a knee lifted into the lap, push the cloth off
      // themselves
      mx /= ml; my /= ml; mz /= ml;
      if (off(x, y, z, mx, my, mz, KEEP, 2)) { x = put[0]; y = put[1]; z = put[2]; }
      // (a cloak stays outside what is worn under it, wherever that has been pushed to)
      if (c.over?.now) { const u = c.over.now, short = 0.03 - ((x - u[0]) * mx + (y - u[1]) * my + (z - u[2]) * mz); if (short > 0) { x += mx * short; y += my * short; z += mz * short; } }
      if (q.now) { q.now[0] = x; q.now[1] = y; q.now[2] = z; }
      out[o] = x; out[o + 1] = y; out[o + 2] = z;
    });
    drape();
  };
  // (a figure that is hidden is not worked out: makeBody's show(false) hides the group the cloth is in)
  mesh.updateMatrixWorld = function (force) { THREE.Mesh.prototype.updateMatrixWorld.call(this, force); if (this.visible && this.parent?.visible !== false) set(); };
  return mesh;
}


/** The figure kept for this character, made whole: its own `avatar`, or one begun from its painted look. */
export function avatarOf(model) { return model?.avatar && typeof model.avatar === 'object' && Object.keys(model.avatar).length ? normalizeAvatar(model.avatar) : model?.look ? fromLook(model.look) : { ...DEFAULT_AVATAR }; }

/**
 * The figure as skinned meshes on `skeleton` (the starter man's, from loadMan). model: GardenCharacter.read(), or an
 * avatar ({ outfit, hair, ... }) by itself. Returns { object, update(dt), dispose() }.
 */
export function makeBody(model, skeleton, { fine = 1 } = {}) {
  const a = model && ('outfit' in model || 'hair' in model) && !('look' in model) ? normalizeAvatar(model) : avatarOf(model);
  const J = jointsOf(skeleton), index = new Map(skeleton.bones.map((b, i) => [b.name, i])), byName = Object.fromEntries(skeleton.bones.map((b) => [b.name, b]));
  const { parts, rides, glow: glowColour, blink } = design(a, J, fine), object = new THREE.Group(), made = [];
  object.name = 'garden-body';
  for (const p of parts) {
    const form = p.form ?? p; if (!p.cloth && form.empty) continue;
    const mesh = p.cloth ? cloth(p, skeleton, index) : new THREE.SkinnedMesh(form.geometry(index, index.get('pelvis') ?? 0), form.fig.material);
    mesh.name = form.name;
    if (!p.cloth) mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = form.name !== 'eyes'; mesh.receiveShadow = true; mesh.frustumCulled = false;
    object.add(mesh); made.push(mesh);
  }
  // the carried things, each on its bone, kept upright (or fluttering) as the bone turns
  const riders = [], inv = new THREE.Matrix4(), q = new THREE.Quaternion(), qp = new THREE.Quaternion(), up = new THREE.Quaternion();
  for (const r of rides) {
    const bone = byName[r.bone]; if (!bone) continue;
    for (const p of r.parts) { if (p.empty) continue; const m = new THREE.Mesh(p.geometry(), p.fig.material); m.castShadow = !r.thin; m.name = r.name ?? 'carried'; r.object.add(m); made.push(m); }
    if (r.light) { const l = glow(V(...r.light), 0.5, glowColour, 0.55); r.object.add(l); }
    // its place on the bone, from where the bone stood when the body was bound
    const i = skeleton.bones.indexOf(bone); inv.copy(skeleton.boneInverses[i]);
    const local = r.at.clone().applyMatrix4(inv), bindRot = new THREE.Quaternion().setFromRotationMatrix(inv);
    r.object.position.copy(local); r.object.quaternion.copy(bindRot);
    bone.add(r.object); riders.push({ ...r, bone, bindRot, t: Math.random() * 10 });
  }
  // An empty hand hangs easy: the clips he moves by were made for closed fists, so the fingers of a hand that holds
  // nothing are opened part of the way back to how they were modelled. (raw: what the clip last asked for, set: what was made of it)
  const easy = skeleton.bones.flatMap((b, i) => {
    const m = /^(?:index|middle|ring|pinky|thumb)_0[123]_([lr])$/.exec(b.name), j = skeleton.bones.indexOf(b.parent); if (!m || j < 0 || riders.some((r) => r.bone.name === 'hand_' + m[1])) return [];
    return [{ b, flat: new THREE.Quaternion().setFromRotationMatrix(inv.copy(skeleton.boneInverses[j]).multiply(new THREE.Matrix4().copy(skeleton.boneInverses[i]).invert())), raw: new THREE.Quaternion(), set: null }];
  });
  let disposed = false, wink = 1.5 + Math.random() * 3;
  return {
    object, avatar: a,
    /** Hides or shows the whole figure, the things it carries included (they ride on its bones). */
    show(on = true) { object.visible = on; for (const r of riders) r.object.visible = on; },
    update(dt = 0) {
      for (const f of easy) { if (!f.set || f.b.quaternion.angleTo(f.set) > 1e-4) f.raw.copy(f.b.quaternion); (f.set ??= new THREE.Quaternion()).copy(f.raw).slerp(f.flat, 0.62); f.b.quaternion.copy(f.set); }
      // (now and then the eyes close for a moment)
      if (blink && !calm && dt) { const was = wink > 0.13; wink -= dt; if (wink <= 0.13 && was) blink(true); if (wink <= 0) { blink(false); wink = Math.random() < 0.15 ? 0.3 : 2.2 + Math.random() * 3.6; } }
      for (const r of riders) {
        r.t += calm ? 0 : dt;
        if (r.upright) {
          // the hand turns; what it carries stays upright, facing the way the figure faces
          object.getWorldQuaternion(up); r.bone.getWorldQuaternion(qp);
          q.copy(qp).invert().multiply(up); r.object.quaternion.copy(q);
        } else if (r.flutter) {
          const open = 0.35 + Math.sin(r.t * 3.2) * 0.18;
          r.object.quaternion.copy(r.bindRot).multiply(q.setFromAxisAngle(V(0, 1, 0), r.flutter * open));
        }
      }
    },
    dispose() {
      if (disposed) return; disposed = true;
      for (const r of riders) r.object.removeFromParent();
      object.removeFromParent();
      const mats = new Set();
      for (const m of made) { m.geometry.dispose(); mats.add(m.material); }
      for (const m of mats) { m.map?.dispose(); m.dispose(); }
    },
  };
}

