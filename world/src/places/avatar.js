// A person's own figure in 3D, made the way the Garden's creatures are (world/src/garden/critters.js): slim,
// flat-faced limbs lofted from cross-sections under small painted skins, so a neckline, a cuff, an eye or a row of
// stitched moons is paint, not a shape.
// It is built on the starter man's skeleton (world/figure/starter-man.glb: 65 bones, standing in a T, 1.8 m, facing
// +z, left at +x), so every clip he has (walk, run, jump, sit, flight) plays on it unchanged:
//   const man = await loadMan({ base: './figure/' });              (world/src/figure/man.js)
//   const body = makeBody(GardenCharacter.read(), man.meshes[0].skeleton);
//   man.object.add(body.object); for (const m of man.meshes) m.visible = false;
//   each frame: body.update(dt)          (the lantern hangs straight, wings flutter)
//   body.show(false) hides it all (what it carries rides on the bones, outside body.object)
//   when done:  body.dispose()
// The character says which figure walks: model.walker === 'self' for this one, anything else for Lumina.
// The choices it understands are in avatar-kinds.js; the character keeps them as `avatar` (ui/character-model.js).
import * as THREE from '../../vendor/three/three.module.js';
import { loft as loftRings, face, round, box, rng } from '../garden/critters.js';
import { calm, glow, TAU, V } from './kit.js';
import { DEFAULT_AVATAR, normalizeAvatar, OUTFITS, fromLook } from './avatar-kinds.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const clear = (c) => c.slice(0, 7) + '00';
const shade = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? '#1a1210' : '#fff8ec'), Math.abs(k)).getHexString();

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

const lit = (map, more = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0, flatShading: true, side: THREE.DoubleSide, ...more });
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
const textureOf = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.anisotropy = 2; return t; };

/**
 * A painted skin for one part, seen three ways: from the side (z, y), from the front (x, y) and from the back (x, y). A face
 * that looks forward takes the front's paint, one that looks back the back's, the rest the side's. paint({ side, front, back }).
 */
function skin(spec, paint, more) {
  const { side: [z0, z1], across: [x0, x1], y: [y0, y1], res = 420 } = spec;
  const ws = (z1 - z0) * res, wf = (x1 - x0) * res, h = (y1 - y0) * res, c = canvasOf(ws + 2 * wf, h), g = c.getContext('2d');
  const panel = (at, w, a0, a1) => { g.save(); g.beginPath(); g.rect(at, 0, w, c.height); g.clip(); const b = brush(g, at, w, c.height, a0, a1, y0, y1); return { b, done: () => g.restore() }; };
  for (const [name, at, w, a0, a1] of [['side', 0, ws, z0, z1], ['front', ws, wf, x0, x1], ['back', ws + wf, wf, x0, x1]]) { const p = panel(at, w, a0, a1); paint({ [name]: p.b, which: name }); p.done(); }
  const W = c.width, v = (y) => clamp01((y - y0) / (y1 - y0));
  return {
    material: lit(textureOf(c), more),
    uv(p, n) {
      if (p.dab) return [(clamp01((p.dab[0] - z0) / (z1 - z0)) * ws) / W, v(p.dab[1])];
      const q = p.worn ?? p;
      if (n[2] > 0.5) return [(ws + clamp01((q[0] - x0) / (x1 - x0)) * wf) / W, v(q[1])];
      if (n[2] < -0.5) return [(ws + wf + clamp01((q[0] - x0) / (x1 - x0)) * wf) / W, v(q[1])];
      return [(clamp01((q[2] - z0) / (z1 - z0)) * ws) / W, v(q[1])];
    },
  };
}
/** A skin for an arm held out sideways: painted along it (|x|), so sleeves and cuffs are bands. */
function armSkin(paint) {
  const a0 = 0.08, a1 = 0.96, res = 360, c = canvasOf((a1 - a0) * res, 64), g = c.getContext('2d');
  paint(brush(g, 0, c.width, c.height, a0, a1, 0, 1));
  return { material: lit(textureOf(c)), uv: (p) => (p.dab ? [p.dab[0], p.dab[1]] : [clamp01((Math.abs(p[0]) - a0) / (a1 - a0)), clamp01(0.5 + (p[1] - 1.509) * 3 + (p[2] + 0.075) * 2)]) };
}
/** Flat colours for the small things (a hat, a lantern, a flower): every point is pinned to one swatch. */
function swatches(colours, more) {
  const names = Object.keys(colours), cols = 8, rows = Math.ceil(names.length / cols), c = canvasOf(cols * 8, rows * 8), g = c.getContext('2d');
  const at = {};
  names.forEach((k, i) => { const x = i % cols, y = Math.floor(i / cols); g.fillStyle = colours[k]; g.fillRect(x * 8, y * 8, 8, 8); at[k] = [(x * 8 + 4) / c.width, 1 - (y * 8 + 4) / c.height]; });
  const fig = { material: lit(textureOf(c), more), uv: (p) => p.dab ?? [0, 0] };
  /** paint(name)(x, y, z): a point in that colour */
  fig.paint = (k) => (x, y, z) => Object.assign([x, y, z], { dab: at[k] ?? at[names[0]] });
  return fig;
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
/** The same over arcs that don't close (a hood round a face, a coat open in front): no faces from the last point back to the first. */
function loftArc(out, rings) {
  const n = Math.max(...rings.map((r) => r.length)), R = rings.map((r) => (r.length === 1 ? Array(n).fill(r[0]) : r));
  for (let i = 0; i + 1 < R.length; i++) {
    const A = R[i], B = R[i + 1], mid = [0, 1, 2].map((k) => (A.reduce((s, p) => s + p[k], 0) + B.reduce((s, p) => s + p[k], 0)) / (2 * n));
    for (let k = 0; k + 1 < n; k++) { face(out, A[k], A[k + 1], B[k + 1], mid); face(out, A[k], B[k + 1], B[k], mid); }
  }
}
/** A ring of n points round a line running along x (for arms held out), centre (x, y, z), radii up/down and forward/back. */
const ringX = (x, y, z, ry, rz, n = 6, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [x, y + Math.cos(a) * ry, z + Math.sin(a) * rz]; });
/** A ring round a line in any direction. */
function ringAlong(c, dir, r1, r2 = r1, n = 6, turn = 0) {
  const d = V(...dir).normalize(), u = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), w = V().crossVectors(d, u);
  return Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU, p = V(...c).addScaledVector(u, Math.cos(a) * r1).addScaledVector(w, Math.sin(a) * r2); return [p.x, p.y, p.z]; });
}
/** Rings along a path of points: a tube (a tail of hair, a braid, a strap). */
function tube(out, path, rad, n = 5, paint = null) {
  const rings = path.map((p, i) => {
    const a = V(...path[Math.max(0, i - 1)]), b = V(...path[Math.min(path.length - 1, i + 1)]);
    return ringAlong(p, b.sub(a).toArray(), rad(i), rad(i), n).map((q) => (paint ? paint(...q) : q));
  });
  loft(out, rings, 'none');
  return rings;
}
/** A little pyramid from `at` along `dir`. pt makes each point (to pin its colour). */
function spike(out, at, dir, len, r, pt = (x, y, z) => [x, y, z], sides = 3) {
  const d = V(...dir).normalize(), s = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), u = V().crossVectors(d, s);
  const ring = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU, p = V(...at).addScaledVector(s, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r); return pt(p.x, p.y, p.z); });
  const t = V(...at).addScaledVector(d, len), tip = pt(t.x, t.y, t.z);
  for (let i = 0; i < sides; i++) tri(out, ring[i], ring[(i + 1) % sides], tip);
  return [...ring, tip];
}
/** A flat flower facing `dir`: five petals and a heart. */
function flower(out, at, dir, r, petal, heart) {
  const d = V(...dir).normalize(), s = V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), u = V().crossVectors(d, s), c = V(...at), pts = [];
  const P = (k, a, rr, lift = 0) => { const p = c.clone().addScaledVector(s, Math.cos(a) * rr).addScaledVector(u, Math.sin(a) * rr).addScaledVector(d, lift); const q = k(p.x, p.y, p.z); pts.push(q); return q; };
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; tri(out, P(petal, a, r * 0.15), P(petal, a - 0.5, r), P(petal, a + 0.5, r)); }
  const h = [0, 1, 2].map((i) => P(heart, (i / 3) * TAU, r * 0.28, 0.004)); tri(out, ...h);
  return pts;
}
/** A shell over the head (hair, a hood, a scarf): rings from the crown down to a line that runs round the head. */
function shell(out, head, { off = 0.015, line, n = 12, levels = 6, from = 0, to = TAU, top = 0, pt = (x, y, z) => [x, y, z] }) {
  const ys = head.top + (typeof off === 'function' ? off(head.top, 0) : off) * 0.6 + top, rings = [];
  for (let j = 0; j <= levels; j++) {
    const t = j / levels, ring = [];
    for (let i = 0; i <= (to - from < TAU - 0.01 ? n : n - 1); i++) {
      const a = from + ((to - from) * i) / n, base = line(a), y = lerp(ys, base, Math.pow(t, 0.85)), f = head.at(y), o = typeof off === 'function' ? off(y, a) : off;
      ring.push(pt(Math.sin(a) * (f.rx + o), y, f.zc + Math.cos(a) * (f.rz + o)));
    }
    rings.push(ring);
  }
  if (to - from < TAU - 0.01) loftArc(out, rings); else loft(out, rings, 'none');
  return rings;
}

// ---- the body ----------------------------------------------------------------------------------------------------------
const BUILD = {
  slender: { t: 0.87, l: 0.84, b: 0.88, h: 0.92, s: 0.95 }, balanced: { t: 1, l: 1, b: 1, h: 1, s: 1 },
  sturdy: { t: 1.14, l: 1.12, b: 1.06, h: 1.05, s: 1.1 }, soft: { t: 1.1, l: 1.15, b: 1.3, h: 1.17, s: 1.02 },
};
const HEMS = { hip: 0.9, thigh: 0.72, knee: 0.5, calf: 0.27, floor: 0.05 };

/** Every part of the figure: [{ fig, tris, bone }] to be skinned, and [{ bone, object, upright, flutter }] to ride on bones. */
function design(a, J) {
  const o = OUTFITS.find((x) => x.id === a.outfit) ?? OUTFITS[0], F = BUILD[a.build] ?? BUILD.balanced, full = a.chest === 'full';
  const C = { main: a.main, second: a.second, trim: a.trim }, col = (k, d = a.main) => (k && k.startsWith('#') ? k : C[k] ?? d);
  const parts = [], rides = [], sw = spineWeight(J);
  const top = col(o.top), sleeve = col(o.sleeveColor), legC = col(o.legColor, a.second), feetC = col(o.feetColor, '#4a3020'), motif = o.motif;
  const skinC = a.skin, skinD = shade(a.skin, -0.16), skinL = shade(a.skin, 0.12), hair = a.hairColor;
  const cloakC = col(o.cloak);
  const HY = J.Head.y, hip = J.thigh_l, knee = J.calf_l.y, ankle = J.foot_l.y, waistY = J.spine_01.y + 0.03, sk = o.skirt;
  const hemY = sk ? HEMS[sk.len] ?? 0.5 : null;

  // the trunk, from the hips to the neck
  const torso = [
    [hip.y - 0.1, 0.095 * F.h, 0.075, -0.03], [hip.y + 0.01, 0.165 * F.h, 0.106 * Math.max(1, F.b * 0.92), -0.035], [J.spine_01.y, 0.15 * F.h, 0.1 * F.b, -0.022],
    [(J.spine_01.y + J.spine_02.y) / 2, 0.143 * F.t * Math.max(1, F.b * 0.97), 0.1 * F.b, -0.008], [J.spine_02.y, 0.152 * F.t, (full ? 0.11 : 0.104) * Math.max(F.t, F.b * 0.95), full ? 0.01 : 0],
    [1.32, 0.168 * F.t, (full ? 0.135 : 0.114) * F.t, full ? 0.022 : 0.006], [J.spine_03.y, 0.18 * F.t * F.s, (full ? 0.118 : 0.108) * F.t, full ? 0.004 : -0.006],
    [1.46, 0.176 * F.s, 0.098, -0.022], [J.upperarm_l.y + 0.028, 0.186 * F.s, 0.076, -0.042], [J.neck_01.y - 0.015, 0.064 * F.t, 0.06, -0.032],
    [J.neck_01.y + 0.04, 0.052, 0.054, -0.02], [HY - 0.01, 0.05, 0.052, -0.01],
  ];
  const torsoAt = (y) => { let i = 0; while (i < torso.length - 2 && torso[i + 1][0] < y) i++; const [ya, ...pa] = torso[i], [yb, ...pb] = torso[i + 1], t = clamp01((y - ya) / (yb - ya)); return { rx: lerp(pa[0], pb[0], t), rz: lerp(pa[1], pb[1], t), zc: lerp(pa[2], pb[2], t) }; };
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
  {
    const T = [], fig = skin({ side: [-0.22, 0.2], across: [-0.26, 0.26], y: [0.85, 1.72] }, ({ side, front, back }) => paintTorso(side ?? front ?? back, side ? 'side' : front ? 'front' : 'back'));
    loft(T, torso.map(([y, rx, rz, zc]) => round(0, y, zc, rx, rz, 10, Math.PI / 10)), 'first');
    parts.push({ name: 'torso', fig, tris: follow(T, sw) });
  }
  function paintTorso(b, view) {
    b.fill(skinC);
    const neckTop = { high: 1.64, round: 1.56, v: 1.56, scoop: 1.56, wrap: 1.57 }[o.neck] ?? 1.56;
    b.rect(-0.4, 0.8, 0.4, neckTop, top);
    b.strokes(view.length * 7, 90, shade(top, 0.12), shade(top, -0.18), 0.12, 0.05, 0.12, true);
    if (view === 'front') {
      if (o.neck === 'v') b.poly([[-0.065, 1.6], [0.065, 1.6], [0, 1.45]], skinC);
      if (o.neck === 'scoop') b.oval(0, 1.57, 0.085, 0.07, skinC);
      if (o.neck === 'round') b.oval(0, 1.585, 0.05, 0.035, skinC);
      if (o.neck === 'wrap') { b.poly([[-0.06, 1.6], [0.07, 1.6], [0.0, 1.47]], skinC); b.line(-0.06, 1.56, 0.1, 1.2, col('trim'), 0.012); }
      if (o.neck !== 'high') b.blob(0, 1.5, 0.03, 0.03, skinD + '66', 0.9);   // a shadow at the collarbone
    }
    if (o.neck === 'high') b.rect(-0.4, 1.6, 0.4, 1.64, col('trim'));
    if (sk?.len === 'hip' || !sk) b.rect(-0.4, 0.8, 0.4, J.spine_01.y + 0.01, legC);        // the trousers, up to the waist
    if (o.vest === 'open' && view !== 'back') { b.rect(-0.4, 0.9, view === 'front' ? -0.032 : 0.4, 1.53, a.main); if (view === 'front') { b.rect(0.032, 0.9, 0.4, 1.53, a.main); b.line(-0.032, 0.9, -0.032, 1.53, col('trim'), 0.008); b.line(0.032, 0.9, 0.032, 1.53, col('trim'), 0.008); for (let i = 0; i < 4; i++) b.dot(0.05, 1.42 - i * 0.1, 0.006, col('trim')); } }
    if (o.vest === 'open' && view === 'back') b.rect(-0.4, 0.9, 0.4, 1.53, a.main);
    if (o.vest === 'laced') { b.rect(-0.4, 1.02, 0.4, 1.46, a.main); if (view === 'front') { b.rect(-0.02, 1.02, 0.02, 1.46, top); for (let i = 0; i < 6; i++) { const y = 1.05 + i * 0.07; b.line(-0.02, y, 0.02, y + 0.035, col('trim'), 0.004); b.line(0.02, y, -0.02, y + 0.035, col('trim'), 0.004); } } }
    if (o.vest === 'bib') { if (view === 'front') { b.rect(-0.09, 0.9, 0.09, 1.38, legC); b.dot(-0.07, 1.36, 0.009, col('trim')); b.dot(0.07, 1.36, 0.009, col('trim')); b.rect(-0.04, 1.2, 0.04, 1.27, shade(legC, -0.12)); } b.line(-0.08, 1.38, -0.1, 1.62, legC, 0.025); b.line(0.08, 1.38, 0.1, 1.62, legC, 0.025); if (view === 'side') b.rect(-0.4, 0.8, 0.4, 1.1, legC); if (view === 'back') { b.rect(-0.4, 0.8, 0.4, 1.12, legC); b.line(-0.1, 1.12, 0.08, 1.55, legC, 0.025); b.line(0.1, 1.12, -0.08, 1.55, legC, 0.025); } }
    if (o.apron && view === 'front') { b.rect(-0.12, 0.85, 0.12, 1.36, '#f2ead8'); b.line(-0.12, 1.36, -0.14, 1.6, '#f2ead8', 0.012); b.line(0.12, 1.36, 0.14, 1.6, '#f2ead8', 0.012); b.rect(-0.08, 1.04, 0.08, 1.12, '#e2d6bc'); }
    if (o.belt === 'sash') { b.rect(-0.4, J.spine_01.y + 0.005, 0.4, J.spine_01.y + 0.07, col('trim')); if (view === 'front') b.blob(0.1, J.spine_01.y + 0.035, 0.035, 0.03, shade(col('trim'), -0.15), 0.3); }
    else if (o.belt) { b.rect(-0.4, J.spine_01.y + 0.01, 0.4, J.spine_01.y + 0.05, col(o.belt)); if (view === 'front') { b.rect(-0.022, J.spine_01.y + 0.006, 0.022, J.spine_01.y + 0.054, '#d8b45a'); b.rect(-0.012, J.spine_01.y + 0.017, 0.012, J.spine_01.y + 0.043, col(o.belt)); } }
    if (view !== 'side' && motif && !o.vest) b.band(motif, -0.2, 0.2, J.spine_01.y + 0.1, 0.014, col('trim'));
    if (a.back === 'satchel') { if (view === 'front') b.line(0.12, 1.55, -0.16, 1.05, '#6a4426', 0.02); if (view === 'back') b.line(0.13, 1.55, -0.16, 1.05, '#6a4426', 0.02); }
  }

  // the arms, held out in the T they are bound in
  {
    const T = [], l = F.l, arm = (k) => {
      const s = k > 0 ? 'l' : 'r', U = J['upperarm_' + s], L = J['lowerarm_' + s], W = J['hand_' + s], ax = (x) => k * x, R = (x, y, z, ry, rz) => ringX(ax(x), y, z, ry, rz, 6, Math.PI / 6);
      const zAt = (x) => (x < Math.abs(L.x) ? lerp(U.z, L.z, (x - Math.abs(U.x)) / (Math.abs(L.x) - Math.abs(U.x))) : lerp(L.z, W.z, (x - Math.abs(L.x)) / (Math.abs(W.x) - Math.abs(L.x))));
      const ex = Math.abs(L.x), wx = Math.abs(W.x), ux = Math.abs(U.x);
      const rings = [
        [ux - 0.06, 0.036 * l * F.s, 0.046 * l, -0.045], [ux, 0.062 * l * F.s, 0.058 * l], [ux + 0.1, 0.052 * l, 0.05 * l], [ex - 0.03, 0.044 * l, 0.043 * l], [ex + 0.02, 0.042 * l, 0.042 * l],
        [ex + 0.14, 0.043 * l, 0.042 * l], [wx - 0.005, 0.031 * l, 0.036 * l],
      // (the ring inside the shoulder is small and stays with the collarbone, so the shoulder slopes into the trunk when
      // the arm hangs and does not stand up square above it)
      ].map(([x, ry, rz, z]) => follow(R(x, U.y - (x < ux ? 0.03 : 0), z ?? zAt(x), ry, rz), x < ux - 0.03 ? [['clavicle_' + s, 0.8], ['upperarm_' + s, 0.2]] : x < ux + 0.03 ? [['clavicle_' + s, 0.35], ['upperarm_' + s, 0.65]] : x < ex - 0.04 ? [['upperarm_' + s, 1]] : x < ex + 0.04 ? [['upperarm_' + s, 0.5], ['lowerarm_' + s, 0.5]] : x < wx - 0.02 ? [['lowerarm_' + s, 1]] : [['lowerarm_' + s, 0.5], ['hand_' + s, 0.5]]));
      loft(T, rings, 'none');
      // a mitten of a hand, palm down, and its thumb
      const hz = W.z + 0.003, hy = W.y - 0.006, H = (x, y, z) => follow([[ax(x), y, z]], [['hand_' + s, 1]])[0];
      const handRing = (x, w, t, dz = 0) => [H(x, hy + t, hz + w + dz), H(x, hy + t * 0.5, hz + w * 1.05 + dz), H(x, hy - t, hz + w * 0.9 + dz), H(x, hy - t, hz - w * 0.9 + dz), H(x, hy + t * 0.5, hz - w * 1.05 + dz), H(x, hy + t, hz - w + dz)];
      loft(T, [handRing(wx - 0.005, 0.034 * l, 0.024 * l), handRing(wx + 0.06, 0.044, 0.024), handRing(wx + 0.13, 0.042, 0.018), handRing(wx + 0.175, 0.028, 0.012), handRing(wx + 0.19, 0.008, 0.005)], 'last');
      tube(T, [[ax(wx + 0.02), hy, hz + 0.03], [ax(wx + 0.06), hy - 0.012, hz + 0.06], [ax(wx + 0.09), hy - 0.02, hz + 0.07]], (i) => [0.015, 0.013, 0.004][i], 4, (x, y, z) => H(Math.abs(x), y, z));
      // a wide sleeve opens like a bell from the elbow. Held out like this its under side is the side that lies against
      // the body once the arm hangs, so it is cut close there and wide to the front, the back and the outside
      if (o.sleeve === 'wide') {
        const S = (x, y, z) => follow([[x, y, z]], [['lowerarm_' + s, 1]])[0];
        loft(T, [ringX(ax(ex + 0.02), U.y, zAt(ex), 0.05 * l, 0.05 * l, 8), ringX(ax(ex + 0.13), U.y + 0.012, zAt(ex + 0.13), 0.066, 0.08, 8), ringX(ax(wx - 0.02), U.y + 0.028, zAt(wx), 0.084, 0.11, 8)].map((r) => r.map((p) => S(...p))), 'none');
      }
    };
    arm(1); arm(-1);
    const fig = armSkin((b) => {
      b.fill(skinC);
      const ux = Math.abs(J.upperarm_l.x), ex = Math.abs(J.lowerarm_l.x), wx = Math.abs(J.hand_l.x);
      const end = { long: wx - 0.01, wide: wx - 0.01, short: ux + 0.13, none: ux - 0.05 }[o.sleeve] ?? wx;
      b.rect(0, 0, end, 1, sleeve);
      b.strokes(31, 40, shade(sleeve, 0.12), shade(sleeve, -0.2), 0.12, 0.05, 0.1);
      if (o.sleeve !== 'none') b.rect(end - 0.02, 0, end, 1, col('trim'));
      if (o.sleeve === 'wide') { b.rect(ex, 0, wx, 1, sleeve); b.band(motif, ex + 0.06, wx - 0.03, 0.5, 0.018, col('trim'), 2.4); }
      if (o.vest === 'open' && o.sleeveColor === 'main') b.rect(0, 0, ux + 0.02, 1, a.main);
      b.rect(wx + 0.004, 0, 1, 1, skinC); b.rect(wx + 0.16, 0, 1, 1, skinL);              // the hand, lighter at the fingertips
    });
    parts.push({ name: 'arms', fig, tris: T });
  }

  // the legs and feet. Their rings ([height, how thick, forward, inward]) and the bones each ring hangs on are kept
  // where the clothes can see them: what is worn over the legs is cut to go round them and moves as they do
  const l = F.l, boots = o.feet === 'tall-boots' ? 0.42 : o.feet === 'boots' ? 0.27 : 0, bootR = (y) => (y < boots ? 0.007 + (y > boots - 0.03 ? 0.006 : 0) : 0);
  const LEG = [[hip.y + 0.02, 0.07 * l * F.h, 0, -0.022], [hip.y - 0.07, 0.092 * l * F.h, 0, -0.006], [0.8, 0.086 * l, 0, 0], [0.64, 0.07 * l, 0, 0], [knee, 0.058 * l, 0.012, 0], [knee - 0.06, 0.058 * l, 0, 0], [0.4, 0.066 * l, -0.012, 0], [0.25, 0.05 * l, -0.008, 0], [ankle + 0.03, 0.04 * l * 0.95, -0.02, 0]];
  const legW = (s, y) => (y > hip.y - 0.02 ? [['pelvis', 0.45], ['thigh_' + s, 0.55]] : y > knee + 0.06 ? [['thigh_' + s, 1]] : y > knee - 0.05 ? [['thigh_' + s, 0.5], ['calf_' + s, 0.5]] : y > ankle + 0.04 ? [['calf_' + s, 1]] : [['calf_' + s, 0.5], ['foot_' + s, 0.5]]);
  {
    const T = [];
    for (const k of [1, -1]) {
      const s = k > 0 ? 'l' : 'r', X = J['thigh_' + s].x, R = (y, r, z = 0, dx = 0) => round(X + k * dx, y, J['thigh_' + s].z + z, r + bootR(y), r + bootR(y), 8, Math.PI / 8);
      loft(T, LEG.map(([y, r, z, dx]) => follow(R(y, r, z, dx), legW(s, y))), 'none');
      const B = J['ball_' + s], fx = B.x, Fw = (z) => (z < B.z - 0.03 ? [['foot_' + s, 1]] : [['foot_' + s, 0.4], ['ball_' + s, 0.6]]);
      const shoe = o.feet === 'bare' || o.feet === 'sandals' ? 0 : 0.008;
      const fr = (z, w, up, dn = 0) => follow(box(z, 0, w + shoe, up + shoe, dn), Fw(z)).map((p) => (p.splice(0, 1, p[0] + fx), p));
      loft(T, [fr(-0.085, 0.036, 0.085), fr(-0.04, 0.044, 0.11), fr(0.04, 0.05, 0.075), fr(0.12, 0.046, 0.05), fr(0.17, 0.03, 0.028), fr(0.185, 0.012, 0.014)]);
    }
    const fig = skin({ side: [-0.12, 0.2], across: [-0.25, 0.25], y: [0, 1.06], res: 360 }, ({ side, front, back }) => {
      const b = side ?? front ?? back;
      b.fill(skinC);
      if (o.legs === 'trousers') b.rect(-0.4, ankle + 0.01, 0.4, 1.1, legC);
      if (o.legs === 'leggings') b.rect(-0.4, ankle - 0.01, 0.4, 1.1, legC);
      if (o.legs === 'shorts') b.rect(-0.4, 0.62, 0.4, 1.1, legC);
      if (o.legs !== 'bare') b.strokes(41, 60, shade(legC, 0.1), shade(legC, -0.2), 0.12, 0.05, 0.1, true);
      if (o.legs === 'trousers' && !boots) b.rect(-0.4, ankle + 0.01, 0.4, ankle + 0.03, shade(legC, -0.2));
      if (boots) { b.rect(-0.4, 0, 0.4, boots, feetC); b.rect(-0.4, boots - 0.025, 0.4, boots, shade(feetC, 0.15)); b.strokes(43, 20, shade(feetC, 0.2), shade(feetC, -0.3), 0.15, 0.03, 0.1); }
      if (o.feet === 'shoes') b.rect(-0.4, 0, 0.4, 0.085, feetC);
      if (o.feet === 'slippers') { b.rect(-0.4, 0, 0.4, 0.06, feetC); b.rect(-0.4, 0.055, 0.4, 0.07, shade(feetC, 0.2)); }
      if (o.feet === 'sandals') { b.rect(-0.4, 0, 0.4, 0.012, feetC); b.rect(-0.4, 0.035, 0.4, 0.045, feetC); b.rect(-0.4, ankle + 0.005, 0.4, ankle + 0.018, feetC); }
      if (o.feet !== 'bare') b.rect(-0.4, 0, 0.4, 0.014, '#2a1e18');                      // the sole
      if (front && (o.feet === 'bare' || o.feet === 'sandals')) for (const x of [-0.13, -0.1, 0.1, 0.13]) b.line(x, 0.004, x, 0.02, skinD, 0.004);
    });
    parts.push({ name: 'legs', fig, tris: T });
  }

  // ---- cloth over the legs: a skirt, a robe, a coat's tails, a cloak. From the hips down it is not skinned like the
  // rest of the figure: each ring of it is carried by the legs at its own height, the front by whichever leg leads
  // and the back by whichever trails (cloth(), below), so no stride, seat or flight brings a leg out through it. Each
  // point says where it sits against the legs (p), how far the cloth stands off them (e), which way it faces (n),
  // which leg it belongs to (side: 1 the left, 0 the right) and whether it must stay with that leg (own: an open
  // coat's front edges, each on its own side of the gap).
  // Its rings are at the heights of the legs' own, and one more just under the seat.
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
  let worn = null, wornFrom = 0;   // the skirt's rings by rung, and which of its points is the first that a cloak hangs over
  /** How thick a leg is at each height, for keeping the cloth off a calf folded up behind a thigh. */
  const thick = (y) => { let i = 0; while (i < LEG.length - 2 && LEG[i + 1][0] > y) i++; return lerp(LEG[i][1], LEG[i + 1][1], clamp01((LEG[i][0] - y) / (LEG[i][0] - LEG[i + 1][0]))) + bootR(y); };
  const limbs = [['thigh', 'calf', hip.y, knee], ['calf', 'foot', knee, ankle]].map(([from, to, y0, y1]) => ({ from, to, r: [0, 0.25, 0.5, 0.75, 1].map((t) => thick(lerp(y0, y1, t))) }));

  // a skirt, a robe or a coat's tails, hung from the waist
  if (sk) {
    const T = [], open = sk.open;
    const cols = [...(open ? [['f', 0.75]] : [['f', 0], ['f', 0.5]]), ...[0, 1, 2, 3, 4].map((i) => ['l', (i * Math.PI) / 4]), ['b', 0.5], ['b', 0], ['b', -0.5], ...[4, 3, 2, 1, 0].map((i) => ['r', (i * Math.PI) / 4]), ['f', open ? -0.75 : -0.5]];
    const { levels, down, made } = wrap(cols, skirtOff, open), lower = down(hemY, (j) => (sk.petals ? (j % 2 ? -0.05 : 0.015) : 0));
    worn = made; wornFrom = open ? 3 : 4;
    // the waist and the hips go with the trunk, each point over the one below it
    const first = lower[0], top = [waistY, hip.y + 0.01].map((y) => {
      const base = torsoAt(y);
      return first.map((q) => {
        const a2 = Math.atan2(q[0] / (base.rx + 0.016), (q[2] - base.zc) / (base.rz + 0.014)), pt = [Math.sin(a2) * (base.rx + 0.016), y, base.zc + Math.cos(a2) * (base.rz + 0.014)];
        // (the front of the hips rises to the lap when a thigh lifts: it closes on the ring below it)
        if (y < waistY && q.c?.n?.[2] > 0) pt.c = { w: sw(pt), to: q, lift: q.c.n[2], side: q.c.side, k: q.c.k }; else pt.w = sw(pt);
        return pt;
      });
    });
    const rings = [...top, ...lower];
    if (open) loftArc(T, rings); else loft(T, rings, 'none');
    const sc = col(sk.color), fig = skin({ side: [-0.5, 0.5], across: [-0.5, 0.5], y: [0, 1.2], res: 300 }, ({ side, front, back }) => {
      const b = side ?? front ?? back;
      b.fill(sc);
      b.fade(waistY, hemY, shade(sc, -0.08));
      for (let i = 0; i < 14; i++) { const x = -0.5 + i * 0.075; b.line(x, hemY, x + (i % 2 ? 0.01 : -0.01), hip.y - 0.05, shade(sc, -0.16) + '88', 0.006); }
      b.strokes(51, 120, shade(sc, 0.14), shade(sc, -0.2), 0.1, 0.06, 0.08, true);
      b.rect(-0.6, hemY - 0.06, 0.6, hemY + 0.022, col('trim'));
      b.rect(-0.6, hemY + 0.03, 0.6, hemY + 0.036, col('trim'));
      b.band(motif, -0.6, 0.6, hemY + 0.075, 0.022, col('trim'));
      if (o.apron && front) { b.rect(-0.13, hemY + 0.08, 0.13, waistY, '#f2ead8'); b.rect(-0.1, hip.y - 0.2, 0.1, hip.y - 0.12, '#e2d6bc'); }
      if (o.belt === 'sash' && (front || side)) { b.rect(0.08, hip.y - 0.25, 0.12, waistY, col('trim')); }
    });
    parts.push({ name: 'skirt', fig, tris: T, cloth: { levels, limbs } });
  }

  // a capelet round the shoulders, and a high collar. It is cut for arms that hang, as they do standing and walking:
  // each ring of it goes as far out, every way, as the trunk or the arm under it. Its top ring lies over the round of
  // the shoulders and stays with the collarbones (a shoulder turns in place under it); below that, where it lies over
  // an arm, it hangs on the upper arm in the arm's own share, so it lifts and swings with the arm and stays the same
  // way off it. Then it is laid back into the T the figure is bound in: each point turned up about the shoulder by as
  // much as it goes with the arm, so that it comes to rest exactly as cut when the arm hangs again.
  if (o.mantle) {
    const T = [], n = 20, HANG = 1.2, ch = Math.cos(HANG), sh = Math.sin(HANG), l = F.l, body = rowsAt(MANTLE);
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
    loft(T, [ring(MANTLE[0][0], 0), ring(MANTLE[1][0], 0.2, true), ring(MANTLE[2][0], 0.7), ring(MANTLE[3][0], 1)], 'none');
    if (o.neck === 'high') loftArc(T, [J.neck_01.y - 0.01, J.neck_01.y + 0.06, J.neck_01.y + 0.1].map((y, i) => round(0, y, -0.03, 0.07 + i * 0.02, 0.066 + i * 0.022, n, Math.PI / n).filter((p, j) => j > 1 && j < n - 1).map((p) => ((p.w = [['neck_01', 1]]), p))));
    const fig = skin({ side: [-0.3, 0.3], across: [-0.4, 0.4], y: [1.25, 1.72], res: 300 }, ({ side, front, back }) => {
      const b = side ?? front ?? back; b.fill(o.mantle === true ? a.main : col(o.mantle)); b.strokes(61, 40, shade(a.main, 0.14), shade(a.main, -0.2), 0.12, 0.04, 0.15);
      b.rect(-0.5, J.upperarm_l.y - 0.11, 0.5, J.upperarm_l.y - 0.085, col('trim')); b.band(motif, -0.5, 0.5, J.upperarm_l.y - 0.06, 0.016, col('trim'));
    });
    parts.push({ name: 'mantle', fig, tris: T });
  }

  // a cloak, down the back to the knees, its hood lying at the neck. It hangs from the shoulders; from the hips down it
  // is cloth like a skirt's back, standing further off the legs than anything worn under it, so the leg that trails
  // pushes it out and neither the leg nor the coat's tails come through
  if (a.back === 'cloak') {
    const T = [], n = 8, from = Math.PI * 0.5, to = Math.PI * 1.5, HEM = 0.5;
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
    made.forEach((ring, i) => ring.forEach((q, j) => { const under = worn?.[i]?.[j + wornFrom]; if (under?.c?.p) { under.now ??= [under[0], under[1], under[2]]; q.c.over = under; } }));
    loftArc(T, [...upper, ...lower]);
    // the hood, lying folded at the back of the neck
    const H = [J.neck_01.y - 0.03, J.neck_01.y + 0.03, J.neck_01.y + 0.06].map((y, i) => Array.from({ length: 9 }, (_, j) => { const a2 = Math.PI * 0.6 + (Math.PI * 0.8 * j) / 8; return Object.assign([Math.sin(a2) * (0.1 + i * 0.012), y, -0.04 + Math.cos(a2) * (0.1 + i * 0.02)], { w: [['spine_03', 0.5], ['neck_01', 0.5]] }); }));
    loftArc(T, H);
    const cc = cloakC, fig = skin({ side: [-0.35, 0.1], across: [-0.35, 0.35], y: [0.4, 1.7], res: 260 }, ({ side, front, back }) => {
      const b = side ?? front ?? back; b.fill(cc); b.fade(1.5, 0.5, shade(cc, -0.12));
      for (let i = 0; i < 10; i++) { const x = -0.33 + i * 0.075; b.line(x, 0.5, x + 0.02, 1.4, shade(cc, -0.2) + '99', 0.008); }
      b.strokes(71, 90, shade(cc, 0.14), shade(cc, -0.22), 0.1, 0.06, 0.06, true);
      b.rect(-0.4, 0.45, 0.4, 0.53, col('trim')); b.band(motif, -0.4, 0.4, 0.57, 0.02, shade(col('trim'), -0.1));
    });
    parts.push({ name: 'cloak', fig, tris: T, cloth: { levels, limbs, keep: 0.05 } });
  }

  // ---- the head
  const FACE = { oval: [1, 1, 1, 0], round: [1.35, 1.14, 1.04, -0.004], heart: [0.8, 0.9, 1.03, 0.004], square: [1.5, 1.18, 1.0, -0.008] }[a.face] ?? [1, 1, 1, 0];
  const headRings = [
    [HY - 0.052, 0.036 * FACE[0], 0.03, 0.068 + FACE[3]], [HY - 0.022, 0.075 * FACE[1], 0.085, 0.024], [HY + 0.03, 0.093 * FACE[2], 0.104, 0.008], [HY + 0.07, 0.098, 0.11, 0],
    [HY + 0.11, 0.097, 0.108, -0.006], [HY + 0.15, 0.088, 0.1, -0.014], [HY + 0.185, 0.066, 0.077, -0.022], [HY + 0.207, 0.028, 0.034, -0.026],
  ];
  const head = {
    top: HY + 0.214,
    at(y) { if (y >= headRings.at(-1)[0]) { const t = clamp01((y - headRings.at(-1)[0]) / (this.top - headRings.at(-1)[0])); return { rx: lerp(0.028, 0, t), rz: lerp(0.034, 0, t), zc: -0.026 }; } let i = 0; while (i < headRings.length - 2 && headRings[i + 1][0] < y) i++; const [ya, ...pa] = headRings[i], [yb, ...pb] = headRings[i + 1], t = clamp01((y - ya) / (yb - ya)); return { rx: lerp(pa[0], pb[0], t), rz: lerp(pa[1], pb[1], t), zc: lerp(pa[2], pb[2], t) }; },
  };
  {
    const T = [], ear = a.ears, pt = (x, y, z) => [x, y, z];
    loft(T, [...headRings.map(([y, rx, rz, zc]) => round(0, y, zc, rx, rz, 10, Math.PI / 10)), [[0, head.top, -0.026]]], 'first');
    spike(T, [0, HY + 0.05, 0.1], [0, -0.25, 1], 0.026, 0.013, pt);                                   // the nose
    for (const k of [1, -1]) {
      const x = k * 0.095, y = HY + 0.068, z = -0.006, out = k * 0.012;
      const tip = ear === 'long' ? [k * 0.17, HY + 0.15, -0.075] : ear === 'pointed' ? [k * 0.125, HY + 0.12, -0.05] : [k * 0.11, HY + 0.085, -0.02];
      tri(T, [x, y - 0.03, z + 0.012], [x + out, y + 0.005, z + 0.016], tip); tri(T, [x, y - 0.03, z + 0.012], tip, [x + out * 0.5, y + 0.0, z - 0.03]);
      if (ear === 'round') tri(T, [x, y - 0.03, z + 0.012], [x + out * 0.5, y + 0.0, z - 0.03], [x + out, y - 0.035, z - 0.01]);
    }
    const fig = skin({ side: [-0.15, 0.15], across: [-0.13, 0.13], y: [HY - 0.07, HY + 0.23], res: 900 }, ({ side, front, back }) => paintHead(side ?? front ?? back, side ? 'side' : front ? 'front' : 'back'));
    parts.push({ name: 'head', fig, tris: follow(T, [['Head', 1]]) });
  }
  function paintHead(b, view) {
    b.fill(skinC);
    b.blob(0, HY - 0.06, 0.2, 0.05, skinD + 'aa', 0.9);                                            // the shade under the chin
    b.strokes(9, 30, skinL, skinD, 0.05, 0.02, 0.4);
    const hl = HY + 0.115;
    if (a.hair === 'shaved' && view !== 'front') b.rect(-0.4, HY + 0.06, 0.4, HY + 0.3, hair + '88');
    if (a.hair === 'shaved' && view === 'front') b.rect(-0.4, hl + 0.01, 0.4, HY + 0.3, hair + '88');
    if (view === 'side') { b.blob(-0.005, HY + 0.068, 0.02, 0.025, skinD + '99'); return; }
    if (view !== 'front') return;
    const ey = HY + 0.072, ex = 0.04, ec = a.eyeColor, ink = '#2a1a14';
    if (a.marks === 'blush' || a.marks === 'freckles' || a.mouth === 'grin') for (const k of [-1, 1]) b.blob(k * 0.055, HY + 0.035, 0.024, 0.016, '#e0708066', 0.9);
    if (a.marks === 'freckles') { const r = rng(5); for (let i = 0; i < 22; i++) { const k = i % 2 ? 1 : -1; b.dot(k * (0.03 + r() * 0.045), HY + 0.035 + (r() - 0.5) * 0.03, 0.0018, shade(skinC, -0.32)); } }
    if (a.marks === 'star') b.glyph('stars', 0.06, HY + 0.035, 0.012, '#f6d06a');
    if (a.marks === 'moon') b.glyph('moons', 0, HY + 0.135, 0.012, '#f2f0ff');
    if (a.marks === 'leaves') for (const k of [-1, 1]) { b.glyph('leaves', k * 0.06, HY + 0.04, 0.011, '#5f9a4a'); b.glyph('leaves', k * 0.075, HY + 0.055, 0.008, '#7fb05a'); }
    if (a.marks === 'dots') for (let i = -1; i <= 1; i++) b.dot(i * 0.012, HY + 0.13, 0.0035, '#f6e6b0');
    // the eyes
    for (const k of [-1, 1]) {
      const x = k * ex;
      if (a.eyes === 'peaceful') { b.curve([[x - 0.016, ey + 0.002], [x - 0.008, ey - 0.006], [x + 0.008, ey - 0.006], [x + 0.016, ey + 0.002]], ink, 0.0035); continue; }
      if (a.eyes === 'round') { b.oval(x, ey, 0.009, 0.011, ink); b.dot(x + 0.003, ey + 0.004, 0.0025, '#ffffff'); continue; }
      const big = a.eyes === 'bright' || a.eyes === 'starry', rx = big ? 0.016 : 0.014, ry = big ? 0.014 : 0.01;
      b.oval(x, ey, rx, ry, '#fbf8f2');
      b.oval(x + k * -0.002, ey - 0.001, rx * 0.66, ry * 0.95, ec);
      b.oval(x + k * -0.002, ey - 0.001, rx * 0.34, ry * 0.5, ink);
      if (a.eyes === 'starry') b.glyph('stars', x + 0.004, ey + 0.004, 0.005, '#ffffff'); else b.dot(x + 0.004, ey + 0.004, 0.0028, '#ffffff');
      b.curve([[x - rx * 1.1, ey + ry * 0.2], [x - rx * 0.5, ey + ry * 1.05], [x + rx * 0.5, ey + ry * 1.05], [x + rx * 1.15, ey + ry * 0.5]], ink, a.eyes === 'gentle' ? 0.005 : 0.0035);
      if (a.eyes === 'gentle') b.rect(x - rx * 1.2, ey + ry * 0.5, x + rx * 1.2, ey + ry * 1.4, skinC);
    }
    // the brows
    const bw = { soft: 0.0035, straight: 0.0035, arched: 0.003, bold: 0.006, none: 0 }[a.brows] ?? 0.0035, by = ey + 0.028, bc = shade(hair, -0.2);
    if (bw) for (const k of [-1, 1]) { const x = k * ex, lift = a.brows === 'arched' ? 0.008 : a.brows === 'straight' ? 0 : 0.004; b.curve([[x - k * 0.018, by - 0.002], [x, by + lift], [x + k * 0.018, by - (a.brows === 'straight' ? 0 : 0.003)]].map(([u, v]) => [u, v]), bc, bw); }
    // the nose's shadow and the mouth
    b.blob(0.006, HY + 0.045, 0.01, 0.008, skinD + '88', 0.8);
    const my = HY + 0.012, lip = shade(skinC, -0.32);
    if (a.mouth === 'smile') b.curve([[-0.02, my + 0.004], [-0.008, my - 0.004], [0.008, my - 0.004], [0.02, my + 0.004]], lip, 0.0035);
    if (a.mouth === 'grin') { b.poly([[-0.022, my + 0.004], [0.022, my + 0.004], [0.012, my - 0.01], [-0.012, my - 0.01]], '#5a2a2a'); b.rect(-0.018, my + 0.0, 0.018, my + 0.004, '#fbf8f2'); }
    if (a.mouth === 'calm') b.line(-0.012, my, 0.012, my, lip, 0.0035);
    if (a.mouth === 'wonder') b.oval(0, my - 0.002, 0.006, 0.008, '#5a2a2a');
    if (a.mouth === 'smirk') b.curve([[-0.016, my], [0.004, my - 0.003], [0.02, my + 0.006]], lip, 0.0035);
    if (a.beard === 'stubble' || a.beard === 'short' || a.beard === 'long') b.blob(0, HY - 0.015, 0.08, 0.05, shade(hair, -0.1) + '55', 0.6);
    if (a.beard === 'moustache') b.poly([[-0.03, my + 0.01], [0, my + 0.02], [0.03, my + 0.01], [0.024, my + 0.004], [0, my + 0.012], [-0.024, my + 0.004]], hair);
    if (a.glasses) for (const k of [-1, 1]) b.blob(k * ex, ey, 0.02, 0.018, '#ffffff22', 0.5);
  }

  // ---- the hair
  {
    // Hair goes with the head; what of it hangs below the chin lies on the shoulders and the back (settle) and goes
    // more and more with the chest, wholly so by the shoulders, so a turn of the head does not swing it through them.
    // (and what lies out on a shoulder goes with that shoulder's collarbone, as the shoulder itself does)
    const T = [], hw = (p) => {
      settle(p);
      const t = clamp01((HY - 0.01 - p[1]) / 0.17), on = t * (p[1] > J.spine_03.y + 0.02 ? clamp01((Math.abs(p[0]) - 0.09) / 0.1) * 0.7 : 0);
      p.w = t > 0 ? [['Head', 1 - t], ['spine_03', t - on], ...(on > 0.01 ? [['clavicle_' + (p[0] >= 0 ? 'l' : 'r'), on]] : [])] : [['Head', 1]];
      return p;
    };
    const P = (x, y, z) => hw([x, y, z]), tie = (x, y, z) => hw(Object.assign([x, y, z], { dab: [0.17, HY + 0.24] }));
    /** A tail's or a braid's middle line, moved to lie on the figure with room for its own thickness. */
    const lay = (path, rad) => path.map((q, i) => settle([...q], 0.016 + rad(i)));
    // what is worn on the head: a hood hides what hangs behind, and under any hat a knot or a tail is tied low
    const hooded = a.hat === 'hood', hatted = hooded || a.hat === 'headscarf' || a.hat === 'pointed-hat' || a.hat === 'sun-hat', wrapped = hooded || a.hat === 'headscarf';
    const line = (front, side, back, sideAt = 1) => (an) => { const c = Math.cos(an); return c > 0 ? lerp(side, front, Math.pow(c, sideAt)) : lerp(side, back, Math.pow(-c, 0.9)); };
    const cap = (opts) => shell(T, head, { pt: P, ...opts });
    const style = a.hair, r = rng(77);
    const fringe = (y0, y1, k = 7, spread = 0.07) => { for (let i = 0; i < k; i++) { const x0 = -spread + (i * 2 * spread) / k, x1 = x0 + (2 * spread) / k, f = head.at(y0); tri(T, P(x0, y0, f.zc + f.rz + 0.012), P(x1, y0, f.zc + f.rz + 0.012), P((x0 + x1) / 2 + 0.004, y1 - (i % 2) * 0.012, head.at(y1).zc + head.at(y1).rz + 0.016)); } };
    const tufts = (k, len, seed, low = HY + 0.09) => { if (wrapped) return; const rr = rng(seed); for (let i = 0; i < k; i++) { const an = rr() * TAU, y = lerp(low, hatted ? HY + 0.14 : head.top - 0.01, rr()), f = head.at(y), x = Math.sin(an) * (f.rx + 0.012), z = f.zc + Math.cos(an) * (f.rz + 0.012); if (Math.cos(an) > 0.6 && y < HY + 0.15) continue; spike(T, [x, y, z], [Math.sin(an), 0.9 + rr() * 0.4, Math.cos(an) - 0.5], len * (0.7 + rr() * 0.6), 0.018, P); } };
    const nub = (c, n, r) => { const d = V(...n).normalize(), t1 = V().crossVectors(d, V(0, 1, 0)).normalize(), t2 = V().crossVectors(d, t1), C = V(...c), Q = (v, k) => { const q = C.clone().addScaledVector(v, k); return P(q.x, q.y, q.z); }; const o2 = Q(d, r * 0.8), i2 = Q(d, -r * 0.4), ring = [Q(t1, r), Q(t2, r), Q(t1, -r), Q(t2, -r)]; for (let i = 0; i < 4; i++) { tri(T, ring[i], ring[(i + 1) % 4], o2); tri(T, ring[(i + 1) % 4], ring[i], i2); } };
    const curlsOn = (k, size, seed, low) => { const rr = rng(seed); for (let i = 0; i < k; i++) { const an = rr() * TAU, y = lerp(low, head.top, Math.sqrt(rr())), f = head.at(y), out = typeof size === 'function' ? size(y) * 0.5 : 0.018; if (Math.cos(an) > 0.55 && y < HY + 0.16) continue; const up = clamp01((y - HY) / 0.2); nub([Math.sin(an) * (f.rx + out), y, f.zc + Math.cos(an) * (f.rz + out)], [Math.sin(an) * (1 - up * 0.6), up + 0.2, Math.cos(an) * (1 - up * 0.6)], (typeof size === 'function' ? size(y) : size) * (0.75 + rr() * 0.5)); } };
    const ball = (c, rad) => { const rings = [-1, -0.6, 0, 0.6, 1].map((t) => (Math.abs(t) === 1 ? [[c[0], c[1] + t * rad, c[2]]] : round(c[0], c[1] + t * rad, c[2], rad * Math.sqrt(1 - t * t), rad * Math.sqrt(1 - t * t), 7))); loft(T, rings.map((rg) => rg.map((p) => P(...p))), 'none'); };
    const braid = (path, r0) => { const rad = (i) => (i === path.length - 1 ? 0.004 : (i % 2 ? r0 * 0.72 : r0) * (1 - (i / path.length) * 0.35)); path = lay(path, rad); tube(T, path, rad, 5, P); const e = path.at(-2); for (const d of [[0.4, -1, 0.2], [-0.4, -1, 0.2], [0, -1, -0.4]]) spike(T, e, d, 0.03, 0.012, tie); };
    const hangDown = (bottom, wavy, sides = 0.12) => {
      // hair falling from round the ears: off the back of the head to the shoulders, then lying down the back, a
      // little off it (and off a capelet or a cloak worn there), as far as `bottom`
      const n = 10, from = Math.PI * 0.6, to = Math.PI * 1.4, top = HY - 0.04, lie = 1.47, R = 0.1, ys = [HY + 0.08, HY + 0.02, HY - 0.06, ...[0.25, 0.5, 0.75, 1].map((t) => lerp(HY - 0.1, bottom, t))];
      const rings = ys.map((y, j) => Array.from({ length: n + 1 }, (_, i) => {
        const an = from + ((to - from) * i) / n, wave = wavy ? Math.sin(y * 38 + i) * 0.008 : 0, end = j === ys.length - 1 ? (i % 2 ? 0.03 : 0) * (wavy ? 1.5 : 1) : 0;
        if (y > top) { const f = head.at(y); return P(Math.sin(an) * (f.rx + 0.02 + wave), y + end, f.zc + Math.cos(an) * (f.rz + 0.022 + wave)); }
        const back = y > lie ? lerp(-0.128, backAt(lie) - 0.03, (top - y) / (top - lie)) : backAt(y) - 0.03;
        return P(Math.sin(an) * (lerp(0.112, 0.116 + sides * 0.08, clamp01((top - y) / 0.3)) + wave), y + end, back + R + Math.cos(an) * (R + wave));
      }));
      loftArc(T, rings);
    };
    const low = (k = 0) => [k * 0.06, HY + 0.0, k ? -0.1 : -0.125];      // where a knot sits under a hat: at the nape
    if (style === 'cropped') cap({ off: 0.007, line: line(HY + 0.125, HY + 0.07, HY + 0.012) });
    if (style === 'short') { cap({ off: 0.014, line: line(HY + 0.12, HY + 0.055, HY - 0.0) }); tufts(16, 0.035, 3); fringe(HY + 0.13, HY + 0.105, 5, 0.06); }
    if (style === 'tousled') { cap({ off: 0.02, line: line(HY + 0.118, HY + 0.05, HY - 0.01) }); tufts(26, 0.055, 5); fringe(HY + 0.135, HY + 0.095, 6, 0.07); }
    if (style === 'bob') { cap({ off: (y) => 0.018 + Math.max(0, HY + 0.06 - y) * 0.3, line: line(HY + 0.1, HY - 0.035, HY - 0.035, 3) }); fringe(HY + 0.14, HY + 0.1, 8, 0.075); }
    if (style === 'waves' || style === 'long') { cap({ off: 0.016, line: line(HY + 0.12, HY + 0.04, HY + 0.0) }); if (!hooded) hangDown(style === 'waves' ? 1.32 : 1.22, style === 'waves'); fringe(HY + 0.14, HY + 0.11, 4, 0.05); }
    if (style === 'curls') { cap({ off: 0.02, line: line(HY + 0.12, HY + 0.05, HY - 0.01) }); curlsOn(46, 0.024, 9, HY + 0.0); }
    if (style === 'cloud') { const cl = (y) => 0.03 + 0.07 * smooth(HY - 0.02, HY + 0.16, y); cap({ off: cl, line: line(HY + 0.118, HY + 0.035, HY - 0.03), levels: 7 }); const rr = rng(11); for (let i = 0; i < 60; i++) { const an = rr() * TAU, y = lerp(HY - 0.02, head.top + 0.04, Math.sqrt(rr())), f = head.at(Math.min(y, head.top - 0.005)), o2 = cl(y); if (Math.cos(an) > 0.5 && y < HY + 0.15) continue; nub([Math.sin(an) * (f.rx + o2), Math.min(y, head.top + o2 * 0.6), f.zc + Math.cos(an) * (f.rz + o2)], [Math.sin(an), 0.5 + clamp01((y - HY) / 0.2), Math.cos(an)], 0.03 + rr() * 0.015); } }
    if (style === 'braid') { cap({ off: 0.012, line: line(HY + 0.125, HY + 0.05, HY + 0.0) }); if (!hooded) braid(Array.from({ length: 10 }, (_, i) => [0, HY + 0.01 - i * 0.05, -0.12 - Math.sin(i * 0.4) * 0.03]), 0.032); }
    if (style === 'twin-braids') { cap({ off: 0.012, line: line(HY + 0.125, HY + 0.05, HY + 0.0) }); for (const k of [-1, 1]) braid(Array.from({ length: 8 }, (_, i) => [k * (0.09 + i * 0.006), HY + 0.03 - i * 0.045, -0.04 + i * 0.016]), 0.026); }
    if (style === 'bun') { cap({ off: 0.012, line: line(HY + 0.128, HY + 0.06, HY + 0.02) }); if (!hooded) ball(hatted ? low() : [0, HY + 0.18, -0.1], hatted ? 0.045 : 0.055); }
    if (style === 'space-buns') { cap({ off: 0.012, line: line(HY + 0.128, HY + 0.06, HY + 0.02) }); if (!hooded) for (const k of [-1, 1]) ball(hatted ? low(k) : [k * 0.07, HY + 0.2, -0.03], hatted ? 0.04 : 0.046); fringe(HY + 0.14, HY + 0.11, 5, 0.06); }
    if (style === 'ponytail') {
      cap({ off: 0.012, line: line(HY + 0.128, HY + 0.06, HY + 0.02) });
      const rad = (i) => [0.03, 0.038, 0.034, 0.026, 0.015, 0.003][i], up = hatted ? 0.09 : 0;
      if (!hooded) { tube(T, lay([[0, HY + 0.13 - up, -0.11], [0, HY + 0.11 - up, -0.15], [0, HY + 0.02 - up * 0.6, -0.17], [0, HY - 0.08 - up * 0.3, -0.16], [0, HY - 0.18, -0.14], [0, HY - 0.25, -0.13]], rad), rad, 6, P); spike(T, [0, HY + 0.125 - up, -0.115], [0, 0, -1], 0.025, 0.022, tie, 4); }
    }
    if (style === 'locs') {
      cap({ off: 0.018, line: line(HY + 0.12, HY + 0.05, HY + 0.0) });
      const rad = (j) => [0.016, 0.015, 0.013, 0.01][j];
      for (let i = 0; i < 13; i++) {
        const an = Math.PI * 0.42 + (Math.PI * 1.16 * i) / 12, f = head.at(HY + 0.06), x = Math.sin(an) * (f.rx + 0.02), z = f.zc + Math.cos(an) * (f.rz + 0.02), len = 0.2 + r() * 0.12;
        if (hooded && Math.cos(an) < -0.3) continue;                                           // (a hood covers the ones behind)
        tube(T, lay([[x, HY + 0.08, z], [x * 1.15, HY + 0.0, z * 1.1 - 0.01], [x * 1.25, HY - len * 0.5, z * 1.1 - 0.03], [x * 1.3, HY - len, z * 1.05 - 0.04]], rad), rad, 4, P);
      }
    }
    // a beard: with the chin at the top, with the chest at its tip, lying on whatever is worn there
    if (a.beard === 'short' || a.beard === 'long') {
      const from = -Math.PI * 0.62, to = Math.PI * 0.62, n = 10, ys = a.beard === 'long' ? [HY - 0.004, HY - 0.04, HY - 0.1, HY - 0.2] : [HY - 0.004, HY - 0.035, HY - 0.068];
      const rings = ys.map((y, j) => Array.from({ length: n + 1 }, (_, i) => { const an = from + ((to - from) * i) / n, f = head.at(Math.max(y, HY - 0.05)), o2 = 0.008 + j * 0.006, narrow = y < HY - 0.05 ? lerp(1, 0.25, (HY - 0.05 - y) / 0.16) : 1, t = clamp01((HY - 0.075 - y) / 0.12); return Object.assign(settle([Math.sin(an) * (f.rx + o2) * narrow, y, f.zc + Math.cos(an) * (f.rz + o2) + (y < HY - 0.05 ? 0.02 : 0)], 0.012), { w: t > 0 ? [['Head', 1 - t], ['spine_03', t]] : [['Head', 1]] }); }));
      loftArc(T, rings);
      for (const k of [-1, 1]) tri(T, P(k * 0.002, HY + 0.026, 0.118), P(k * 0.035, HY + 0.02, 0.1), P(k * 0.03, HY + 0.008, 0.106));
    }
    if (a.beard === 'moustache') for (const k of [-1, 1]) tri(T, P(k * 0.002, HY + 0.028, 0.118), P(k * 0.04, HY + 0.012, 0.098), P(k * 0.026, HY + 0.02, 0.108));
    if (T.length) {
      const tips = a.tips, fig = skin({ side: [-0.22, 0.22], across: [-0.24, 0.24], y: [1.0, HY + 0.26], res: 360 }, ({ side, front, back }) => {
        const b = side ?? front ?? back; b.fill(hair);
        if (tips) b.fade(HY - 0.0, HY - 0.25, tips);
        if (tips && (style === 'short' || style === 'tousled' || style === 'curls' || style === 'cloud')) b.fade(HY + 0.16, HY + 0.24, tips);
        b.strokes(81, 160, shade(hair, 0.22), shade(hair, -0.28), 0.22, 0.04, 0.12, true);
        if (style === 'waves' || style === 'long' || style === 'bob' || style === 'ponytail') { const rr = rng(83); for (let i = 0; i < 70; i++) { const x = -0.24 + rr() * 0.48, y = 1.0 + rr() * (HY + 0.2 - 1.0); b.line(x, y, x + (rr() - 0.5) * 0.01, y - 0.05 - rr() * 0.1, (rr() < 0.5 ? shade(hair, -0.3) : shade(hair, 0.25)) + '99', 0.0035); } }
        b.rect(0.14, HY + 0.22, 0.22, HY + 0.26, a.trim);                                         // the tie (taken from here)
      });
      parts.push({ name: 'hair', fig, tris: T });
    }
  }

  // ---- the things worn and carried: flat colours, each pinned to one swatch
  const G = swatches({ gold: '#e2b84a', silver: '#d8dce6', wood: '#8a5a32', dark: '#4a3020', leaf: '#5f9a4a', leaf2: '#8ab85a', pink: '#f0a0b8', violet: '#a77bd0', white: '#fbf6e8', yellow: '#f6d24a',
    straw: '#e2c27a', cloak: cloakC, main: a.main, second: a.second, trim: a.trim, mainD: shade(a.main, -0.25), scarf: a.scarf || a.second, scarfD: shade(a.scarf || a.second, -0.2), paper: '#f2e8d0', leather: '#7a4a2a', iron: '#3a3a40', cup: '#f6f0e6', tea: '#9a5a2a', antler: '#e8dcc4', ink: '#2a1a14' });
  const GL = swatches({ glow: a.glow, gem: shade(a.glow, -0.1), wing: shade(a.glow, 0.35), wing2: '#ffffff' }, { emissiveMap: null, emissive: new THREE.Color(a.glow), emissiveIntensity: 0.55, transparent: true, opacity: 0.92 });
  GL.material.emissiveMap = GL.material.map;
  const gear = [], gearOn = (bone) => (pts) => follow(pts, [[bone, 1]]);
  {
    const T = [], g = G.paint, hb = gearOn('Head');
    const around = (y, off) => { const f = head.at(y); return (an) => [Math.sin(an) * (f.rx + off), y, f.zc + Math.cos(an) * (f.rz + off)]; };
    const hairOff = { cloud: 0.09, curls: 0.04, tousled: 0.035, short: 0.025, locs: 0.025 }[a.hair] ?? 0.022;
    if (a.hat === 'flower-crown' || a.flowers) {
      const ring = around(HY + 0.15, hairOff), cols = ['pink', 'violet', 'white', 'yellow', 'pink', 'white', 'violet', 'yellow', 'pink'], k = a.hat === 'flower-crown' ? 9 : 1;
      for (let i = 0; i < k; i++) { const an = k === 1 ? 0.9 : -Math.PI * 0.75 + (Math.PI * 1.5 * i) / (k - 1), p = ring(an), d = [Math.sin(an), 0.25, Math.cos(an)]; flower(T, p, d, 0.028, g(cols[i % cols.length]), g('yellow')); spike(T, p, [Math.cos(an), -0.1, -Math.sin(an)], 0.035, 0.008, g('leaf'), 3); }
    }
    if (a.hat === 'leaf-wreath') { const ring = around(HY + 0.15, hairOff); for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU, p = ring(an), d = [Math.cos(an), 0.3 * (i % 2 ? 1 : -1), -Math.sin(an)]; spike(T, p, d, 0.05, 0.012, g(i % 3 ? 'leaf' : 'leaf2'), 3); } }
    if (a.hat === 'circlet' || a.hat === 'star-crown') {
      const n = 16, rings = [0, 0.012].map((dy) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU, y = HY + 0.125 + dy + (1 - Math.cos(an)) * 0.02, f = head.at(y); return g('gold')(Math.sin(an) * (f.rx + hairOff * 0.7), y, f.zc + Math.cos(an) * (f.rz + hairOff * 0.7)); }));
      loft(T, [...rings, rings[0]].slice(0, 2), 'none');
      const front = head.at(HY + 0.13), fz = front.zc + front.rz + hairOff * 0.7;
      spike(gear, [0, HY + 0.132, fz], [0, 0, 1], 0.014, 0.012, GL.paint('gem'), 4); spike(gear, [0, HY + 0.132, fz], [0, 0, -1], 0.004, 0.012, GL.paint('gem'), 4);
      if (a.hat === 'star-crown') for (let i = 0; i < 7; i++) { const an = -1.3 + (2.6 * i) / 6, y = HY + 0.137 + (1 - Math.cos(an)) * 0.02, f = head.at(y); spike(T, [Math.sin(an) * (f.rx + hairOff * 0.7), y, f.zc + Math.cos(an) * (f.rz + hairOff * 0.7)], [Math.sin(an) * 0.15, 1, Math.cos(an) * 0.15], i === 3 ? 0.07 : 0.045 - Math.abs(i - 3) * 0.004, 0.01, g('gold'), 3); }
    }
    if (a.hat === 'antlers') for (const k of [-1, 1]) { const b0 = [k * 0.05, HY + 0.19, -0.01]; spike(T, b0, [k * 0.5, 1, -0.2], 0.12, 0.012, g('antler'), 4); spike(T, [k * 0.07, HY + 0.24, -0.02], [k * 0.9, 0.6, 0.3], 0.06, 0.008, g('antler'), 3); spike(T, [k * 0.085, HY + 0.27, -0.03], [k * 0.2, 1, -0.6], 0.06, 0.007, g('antler'), 3); }
    if (a.hat === 'pointed-hat' || a.hat === 'sun-hat') {
      const pointed = a.hat === 'pointed-hat', y0 = HY + (pointed ? 0.17 : 0.16), f = head.at(y0), r0x = f.rx + hairOff + 0.01, r0z = f.rz + hairOff + 0.01, brim = pointed ? 0.11 : 0.15, n = 16, c = pointed ? 'main' : 'straw';
      const ring = (rx, rz, y, zc = f.zc, droop = 0) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU; return g(c)(Math.sin(an) * rx, y - droop * (0.6 + 0.4 * Math.cos(an * 2)), zc + Math.cos(an) * rz); });
      loft(T, [ring(r0x, r0z, y0), ring(r0x + brim * 0.5, r0z + brim * 0.5, y0 - 0.005), ring(r0x + brim, r0z + brim, y0, f.zc, 0.02)], 'none');
      if (pointed) loft(T, [ring(r0x, r0z, y0), ring(r0x * 0.75, r0z * 0.75, y0 + 0.09, f.zc - 0.01), ring(r0x * 0.42, r0z * 0.42, y0 + 0.19, f.zc - 0.04), ring(r0x * 0.16, r0z * 0.16, y0 + 0.27, f.zc - 0.1), [g(c)(0, y0 + 0.31, f.zc - 0.17)]], 'none');
      else loft(T, [ring(r0x, r0z, y0), ring(r0x * 0.92, r0z * 0.92, y0 + 0.06), ring(r0x * 0.6, r0z * 0.6, y0 + 0.1), [g(c)(0, y0 + 0.108, f.zc)]], 'none');
      loft(T, [0, 0.025].map((dy) => Array.from({ length: n }, (_, i) => { const an = (i / n) * TAU; return g(pointed ? 'trim' : 'second')(Math.sin(an) * (r0x + 0.003), y0 + dy + 0.004, f.zc + Math.cos(an) * (r0z + 0.003)); })), 'none');
      if (!pointed) flower(T, [0.07, y0 + 0.03, f.zc + r0z * 0.9], [0.6, 0.2, 0.8], 0.03, g('white'), g('yellow'));
    }
    if (a.hat === 'hood' || a.hat === 'headscarf') {
      const hood = a.hat === 'hood', off = hood ? hairOff + 0.035 : hairOff + 0.008, c = hood ? 'cloak' : 'scarf';
      shell(T, head, { off: (y) => off + (hood ? Math.max(0, HY + 0.04 - y) * 0.25 : 0), line: (an) => { const cc = Math.cos(an); return hood ? (cc > 0.2 ? HY - 0.05 + (cc - 0.2) * 0.02 : HY - 0.07) : cc > 0 ? lerp(HY + 0.07, HY + 0.135, cc) : HY + 0.03; }, from: hood ? 0.62 : 0, to: hood ? TAU - 0.62 : TAU, n: 14, pt: g(c) });
      if (hood) { tube(T, [[0, HY + 0.2, -0.08], [0, HY + 0.16, -0.17], [0, HY + 0.08, -0.22], [0, HY - 0.01, -0.21]], (i) => [0.03, 0.03, 0.018, 0.004][i], 4, g(c)); loftArc(T, [0, 1].map((j) => Array.from({ length: 11 }, (_, i) => { const an = Math.PI * 0.55 + (Math.PI * 0.9 * i) / 10, rr = 0.12 + j * 0.06; return g(c)(Math.sin(an) * rr * 1.15, HY - 0.07 - j * 0.07, -0.03 + Math.cos(an) * rr); }))); }
      else { spike(T, [0, HY + 0.05, -0.13], [0.6, -0.6, -0.5], 0.09, 0.018, g('scarfD'), 3); spike(T, [0, HY + 0.05, -0.13], [-0.5, -0.8, -0.4], 0.08, 0.016, g('scarfD'), 3); }
    }
    if (a.glasses) {
      const fz = 0.114, y = HY + 0.072;
      for (const k of [-1, 1]) { const rim = ringAlong([k * 0.04, y, fz], [0, 0, 1], 0.019, 0.017, 8).map((p) => g('gold')(...p)); const inner = ringAlong([k * 0.04, y, fz + 0.002], [0, 0, 1], 0.016, 0.014, 8).map((p) => g('gold')(...p)); loft(T, [rim, inner], 'none'); tri(T, g('gold')(k * 0.058, y + 0.004, fz), g('gold')(k * 0.098, y + 0.008, 0.0), g('gold')(k * 0.058, y + 0.0, fz)); }
      tri(T, g('gold')(-0.022, y + 0.004, fz + 0.004), g('gold')(0.022, y + 0.004, fz + 0.004), g('gold')(0, y + 0.012, fz + 0.008));
    }
    if (T.length) parts.push({ name: 'gear', fig: G, tris: hb(T) });
    if (gear.length) parts.push({ name: 'glowgear', fig: GL, tris: hb(gear.splice(0)) });
  }
  // a scarf round the neck, its ends hanging
  if (a.scarf) {
    const T = [], g = G.paint, n = 12;
    loft(T, [J.neck_01.y - 0.025, J.neck_01.y + 0.01, J.neck_01.y + 0.045].map((y, i) => Array.from({ length: n }, (_, j) => { const an = (j / n) * TAU, rr = 0.07 + (i === 1 ? 0.018 : 0.006); return g(i === 1 ? 'scarf' : 'scarfD')(Math.sin(an) * rr * 1.1, y, -0.025 + Math.cos(an) * rr); })), 'none');
    tube(T, [[0.05, J.neck_01.y - 0.01, 0.06], [0.07, J.neck_01.y - 0.1, 0.1], [0.075, J.neck_01.y - 0.22, 0.12]], (i) => [0.022, 0.024, 0.02][i], 4, g('scarf'));
    parts.push({ name: 'scarf', fig: G, tris: follow(T, (p) => [['neck_01', 0.5], ['spine_03', 0.5]]) });
  }
  // a satchel at the hip
  if (a.back === 'satchel') {
    const T = [], g = G.paint, bx = -0.2 * F.h, by = J.spine_01.y - 0.1, bz = 0.0;
    loft(T, [box(bz - 0.07, by, 0.035, 0.08, 0.06, bx), box(bz + 0.07, by, 0.035, 0.08, 0.06, bx)].map((r) => r.map((p) => g('leather')(...p))));
    loft(T, [box(bz - 0.072, by + 0.06, 0.04, 0.03, 0.04, bx), box(bz + 0.072, by + 0.06, 0.04, 0.03, 0.04, bx)].map((r) => r.map((p) => g('dark')(...p))), 'both');
    parts.push({ name: 'satchel', fig: G, tris: follow(T, [['pelvis', 1]]) });
  }

  // things that ride on a bone and keep their own way up: held in a hand, or worn on the back
  const held = a.held, grip = (s) => { const W = J['hand_' + s]; return V(W.x + (s === 'l' ? 0.09 : -0.09), W.y - 0.03, W.z + 0.01); };
  if (held !== 'none') {
    const T = [], gl = [], g = G.paint, gg = GL.paint, side = held === 'staff' || held === 'bouquet' ? 'r' : 'l';
    if (held === 'lantern') {
      tube(T, [[0, 0, 0], [0, -0.06, 0]], () => 0.004, 3, g('iron'));
      loft(T, [box(0, -0.07, 0.04, 0.0, 0.012), box(0, -0.085, 0.05, 0.003, 0.0)].map((r) => r.map((p) => g('iron')(...p))), 'first');
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(T, [[x * 0.045, -0.085, z * 0.045], [x * 0.045, -0.2, z * 0.045]], () => 0.005, 3, g('iron'));
      loft(gl, [box(0, -0.09, 0.04, 0.0, 0.0), box(0, -0.195, 0.04, 0.0, 0.0)].map((r) => r.map((p) => gg('glow')(...p))));
      loft(T, [box(0, -0.2, 0.055, 0.0, 0.0), box(0, -0.215, 0.05, 0.0, 0.0)].map((r) => r.map((p) => g('iron')(...p))));
    }
    if (held === 'staff') {
      tube(T, [[0, -0.95, 0], [0, -0.3, 0], [0, 0.3, 0.005], [0, 0.62, 0.0], [0.02, 0.72, -0.01]], (i) => [0.014, 0.017, 0.017, 0.016, 0.012][i], 5, g('wood'));
      for (const d of [[0.5, 1, 0.2], [-0.5, 1, -0.1], [0, 1, 0.5]]) spike(T, [0.02, 0.72, -0.01], d, 0.06, 0.008, g('wood'), 3);
      spike(gl, [0.015, 0.75, -0.005], [0, 1, 0], 0.06, 0.022, gg('gem'), 4); spike(gl, [0.015, 0.75, -0.005], [0, -1, 0], 0.03, 0.022, gg('gem'), 4);
    }
    if (held === 'book') { loft(T, [box(-0.11, -0.02, 0.03, 0.08, 0.08), box(0.11, -0.02, 0.03, 0.08, 0.08)].map((r) => r.map((p) => g('second')(...p)))); loft(T, [box(-0.105, -0.02, 0.033, 0.075, 0.075, 0.003), box(0.105, -0.02, 0.033, 0.075, 0.075, 0.003)].map((r) => r.map((p) => g('paper')(...p)))); }
    if (held === 'bouquet') {
      loft(T, [round(0, -0.08, 0, 0.012, 0.012, 6), round(0, 0.05, 0, 0.05, 0.05, 6)].map((r) => r.map((p) => g('paper')(...p))), 'none');
      const cols = ['pink', 'violet', 'white', 'yellow', 'pink'];
      for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU, c = [Math.sin(an) * 0.035, 0.1 + (i % 2) * 0.02, Math.cos(an) * 0.035]; tube(T, [[0, -0.02, 0], c], () => 0.003, 3, g('leaf')); flower(T, c, [Math.sin(an) * 0.4, 1, Math.cos(an) * 0.4], 0.025, g(cols[i]), g('yellow')); }
      flower(T, [0, 0.13, 0], [0, 1, 0.2], 0.028, g('white'), g('yellow'));
    }
    if (held === 'teacup') {
      loft(T, [round(0, 0.0, 0.04, 0.06, 0.06, 10), round(0, 0.008, 0.04, 0.07, 0.07, 10)].map((r) => r.map((p) => g('cup')(...p))), 'first');
      loft(T, [round(0, 0.008, 0.04, 0.025, 0.025, 8), round(0, 0.03, 0.04, 0.035, 0.035, 8), round(0, 0.06, 0.04, 0.042, 0.042, 8)].map((r) => r.map((p) => g('cup')(...p))), 'first');
      loft(T, [round(0, 0.052, 0.04, 0.038, 0.038, 8), [g('tea')(0, 0.052, 0.04)]].map((r) => r.map((p) => (p.dab ? p : g('tea')(...p)))), 'none');
      tube(T, [[0.04, 0.05, 0.04], [0.06, 0.045, 0.04], [0.058, 0.025, 0.04], [0.035, 0.022, 0.04]], () => 0.005, 3, g('cup'));
    }
    const at = grip(side), hold = new THREE.Group();
    if (held === 'teacup' || held === 'bouquet' || held === 'book') at.y += 0.02;
    rides.push({ bone: 'hand_' + side, at, upright: true, object: hold, parts: [{ fig: G, tris: T }, ...(gl.length ? [{ fig: GL, tris: gl }] : [])], light: held === 'lantern' ? [0, -0.14, 0] : held === 'staff' ? [0.015, 0.78, 0] : null });
  }
  if (a.back === 'wings') {
    const T = [], gg = GL.paint, w = (k, up) => { const s = up ? 1 : 0.7, pts = up ? [[0.05, 0.02], [0.2, 0.18], [0.34, 0.26], [0.42, 0.2], [0.36, 0.06], [0.2, 0.0]] : [[0.05, -0.02], [0.18, -0.08], [0.26, -0.2], [0.2, -0.26], [0.1, -0.16]]; const c = gg('wing2')(0, 0, 0); for (let i = 0; i + 1 < pts.length; i++) tri(T, c, gg(i % 2 ? 'wing' : 'glow')(k * pts[i][0] * s, pts[i][1] * s, -pts[i][0] * 0.15), gg('wing')(k * pts[i + 1][0] * s, pts[i + 1][1] * s, -pts[i + 1][0] * 0.15)); };
    const wings = [1, -1].map((k) => { const g2 = new THREE.Group(); const before = T.length; w(k, true); w(k, false); return { g: g2, k, from: before, to: T.length }; });
    for (const { g: g2, k, from, to } of wings) rides.push({ bone: 'spine_03', at: V(k * 0.04, J.spine_03.y + 0.06, -0.14), object: g2, flutter: k, parts: [{ fig: GL, tris: T.slice(from, to) }] });
  }
  return { parts, rides, glow: a.glow };
}

// ---- building it -------------------------------------------------------------------------------------------------------
/** A geometry from triangles of points, with each point's place on its skin and the bones it follows. */
function geometryOf(tris, fig, index, fallback = 0) {
  const n = tris.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const ab = V(), ac = V();
  for (let i = 0; i < n; i += 3) {
    // (a point that is bound somewhere other than where it is worn says so with `worn`: it is painted as worn)
    const a = tris[i].worn ?? tris[i], b = tris[i + 1].worn ?? tris[i + 1], c = tris[i + 2].worn ?? tris[i + 2];
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const nrm = ab.clone().cross(ac).normalize().toArray();
    for (let k = 0; k < 3; k++) {
      const p = tris[i + k], j = i + k, t = fig.uv(p, nrm);
      pos[j * 3] = p[0]; pos[j * 3 + 1] = p[1]; pos[j * 3 + 2] = p[2]; uv[j * 2] = t[0]; uv[j * 2 + 1] = t[1];
      const w = (p.w ?? [[null, 1]]).filter(([bn]) => bn === null || index.has(bn)).slice(0, 4), sum = w.reduce((s, [, x]) => s + x, 0) || 1;
      if (!w.length) { si[j * 4] = fallback; sw[j * 4] = 1; continue; }
      w.forEach(([bn, x], q) => { si[j * 4 + q] = bn === null ? fallback : index.get(bn); sw[j * 4 + q] = x / sum; });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.computeVertexNormals();
  return geo;
}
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
 * The mesh works its points out in updateMatrixWorld, which three.js calls on the way to every picture once the
 * bones stand where they will be drawn: nobody has to remember to call anything, and it is never a frame behind.
 */
function cloth(part, skeleton, index) {
  const tris = part.tris, levels = part.cloth.levels, SWING = 0.12, SEAT = 0.05;
  // every point once, the ones that others lean on first
  const nodes = [], at = new Map(), add = (q) => { if (at.has(q)) return at.get(q); if (q.c?.a) { add(q.c.a); add(q.c.b); } if (q.c?.to) add(q.c.to); at.set(q, nodes.length); nodes.push(q); return nodes.length - 1; };
  const corner = tris.map(add), geo = plainOf(tris, part.fig, true), pos = geo.attributes.position, out = new Float32Array(nodes.length * 3);
  geo.userData.bind = pos.array.slice();
  // the bones it needs, each with the matrix that carries a point from where the body was bound to where the bone is
  const used = [], slot = new Map(), bone = (name) => { if (!index.has(name)) name = 'pelvis'; if (!slot.has(name)) { slot.set(name, used.length); used.push({ bone: skeleton.bones[index.get(name)], inverse: skeleton.boneInverses[index.get(name)], m: new THREE.Matrix4() }); } return slot.get(name); };
  const mirror = (n) => (n.endsWith('_l') ? n.slice(0, -1) + 'r' : n), hips = bone('pelvis');
  const L = levels.map((v) => ({ ...v, l: v.w.map(([n, k]) => [bone(n), k]), r: v.w.map(([n, k]) => [bone(mirror(n)), k]), ml: new Float64Array(16), mr: new Float64Array(16), liftL: 0, liftR: 0 }));
  // the legs as rounded rods, from joint to joint: [from bone, to bone, how thick along the way], and where they are now
  const rods = ['l', 'r'].flatMap((s) => part.cloth.limbs.map((b) => ({ a: bone(`${b.from}_${s}`), b: bone(`${b.to}_${s}`), r: b.r, p: [0, 0, 0], d: [0, 0, 0], len: 1 }))), KEEP = 0.01 + (part.cloth.keep ?? 0);
  const hung = nodes.map((q) => (q.c && !q.c.to ? null : (q.c?.w ?? q.w ?? [['pelvis', 1]]).map(([n, k]) => [bone(n), k])));
  const mesh = new THREE.Mesh(geo, part.fig.material), inv = new THREE.Matrix4(), mix = new Float64Array(16);
  const v = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], na = [0, 0, 0], nb = [0, 0, 0], nh = [0, 0, 0];
  const blend = (to, ws) => { to.fill(0); let sum = 0; for (const [i, k] of ws) { const e = used[i].m.elements; for (let j = 0; j < 16; j++) to[j] += e[j] * k; sum += k; } if (sum && sum !== 1) for (let j = 0; j < 16; j++) to[j] /= sum; return to; };
  const carry = (m, p, to) => { const x = p[0], y = p[1], z = p[2]; to[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; to[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; to[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; return to; };
  const turn = (m, p, to) => { const x = p[0], y = p[1], z = p[2]; to[0] = m[0] * x + m[4] * y + m[8] * z; to[1] = m[1] * x + m[5] * y + m[9] * z; to[2] = m[2] * x + m[6] * y + m[10] * z; return to; };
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
      for (let pass = 0; pass < 2; pass++) for (const rod of rods) {
        const t = clamp01(((x - rod.p[0]) * rod.d[0] + (y - rod.p[1]) * rod.d[1] + (z - rod.p[2]) * rod.d[2]) / rod.len), rx = x - rod.p[0] - rod.d[0] * t, ry = y - rod.p[1] - rod.d[1] * t, rz = z - rod.p[2] - rod.d[2] * t;
        const far = Math.hypot(rx, ry, rz), f = t * 4, i0 = Math.min(3, Math.floor(f)), room = rod.r[i0] + (rod.r[i0 + 1] - rod.r[i0]) * (f - i0) + KEEP;
        if (far >= room) continue;
        // straight out from the rod, unless that is back the way the cloth came: then on through, the way it faces
        // (as far as that is across the rod: along it there is no way out)
        const along = (mx * rod.d[0] + my * rod.d[1] + mz * rod.d[2]) / rod.len, ux = mx - rod.d[0] * along, uy = my - rod.d[1] * along, uz = mz - rod.d[2] * along, ul = Math.hypot(ux, uy, uz);
        const dot = ul > 0.3 ? (rx * ux + ry * uy + rz * uz) / ul : 0;
        if (far < 1e-5 || (ul > 0.3 && dot < -0.2 * far)) { const go = -dot + Math.sqrt(Math.max(0, dot * dot - far * far + room * room)); x += (ux / ul) * go; y += (uy / ul) * go; z += (uz / ul) * go; }
        else { const go = (room - far) / far; x += rx * go; y += ry * go; z += rz * go; }
      }
      // (a cloak stays outside what is worn under it, wherever that has been pushed to)
      if (c.over?.now) { const u = c.over.now, short = 0.03 - ((x - u[0]) * mx + (y - u[1]) * my + (z - u[2]) * mz); if (short > 0) { x += mx * short; y += my * short; z += mz * short; } }
      if (q.now) { q.now[0] = x; q.now[1] = y; q.now[2] = z; }
      out[o] = x; out[o + 1] = y; out[o + 2] = z;
    });
    const arr = pos.array;
    for (let i = 0; i < corner.length; i++) { const o = corner[i] * 3; arr[i * 3] = out[o]; arr[i * 3 + 1] = out[o + 1]; arr[i * 3 + 2] = out[o + 2]; }
    pos.needsUpdate = true;
  };
  // (a figure that is hidden is not worked out: makeBody's show(false) hides the group the cloth is in)
  mesh.updateMatrixWorld = function (force) { THREE.Mesh.prototype.updateMatrixWorld.call(this, force); if (this.visible && this.parent?.visible !== false) set(); };
  return mesh;
}
/** Plain geometry (no bones), moved so `at` is its origin. */
function plainOf(tris, fig, faced = false) {
  const n = tris.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ab = V(), ac = V();
  let nrm = [0, 1, 0];
  tris.forEach((p, j) => {
    // (a painted skin asks which way the point's face looks; flat swatches do not)
    if (faced && j % 3 === 0) { const [q, r] = [tris[j + 1], tris[j + 2]]; nrm = ab.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(ac.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize().toArray(); }
    pos.set(p, j * 3); const t = fig.uv(p, nrm); uv[j * 2] = t[0]; uv[j * 2 + 1] = t[1];
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.computeVertexNormals(); return geo;
}

/** The figure kept for this character, made whole: its own `avatar`, or one begun from its painted look. */
export function avatarOf(model) { return model?.avatar && typeof model.avatar === 'object' && Object.keys(model.avatar).length ? normalizeAvatar(model.avatar) : model?.look ? fromLook(model.look) : { ...DEFAULT_AVATAR }; }

/**
 * The figure as skinned meshes on `skeleton` (the starter man's, from loadMan). model: GardenCharacter.read(), or an
 * avatar ({ outfit, hair, ... }) by itself. Returns { object, update(dt), dispose() }.
 */
export function makeBody(model, skeleton) {
  const a = model && ('outfit' in model || 'hair' in model) && !('look' in model) ? normalizeAvatar(model) : avatarOf(model);
  const J = jointsOf(skeleton), index = new Map(skeleton.bones.map((b, i) => [b.name, i])), byName = Object.fromEntries(skeleton.bones.map((b) => [b.name, b]));
  const { parts, rides, glow: glowColour } = design(a, J), object = new THREE.Group(), made = [];
  object.name = 'garden-body';
  for (const p of parts) {
    if (!p.tris.length) continue;
    const mesh = p.cloth ? cloth(p, skeleton, index) : new THREE.SkinnedMesh(geometryOf(p.tris, p.fig, index, index.get('pelvis') ?? 0), p.fig.material);
    mesh.name = p.name ?? '';
    if (!p.cloth) mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    object.add(mesh); made.push(mesh);
  }
  // the carried things, each on its bone, kept upright (or fluttering) as the bone turns
  const riders = [], inv = new THREE.Matrix4(), q = new THREE.Quaternion(), qp = new THREE.Quaternion(), up = new THREE.Quaternion();
  for (const r of rides) {
    const bone = byName[r.bone]; if (!bone) continue;
    for (const p of r.parts) { if (!p.tris.length) continue; const m = new THREE.Mesh(plainOf(p.tris, p.fig), p.fig.material); m.castShadow = true; m.name = r.name ?? 'carried'; r.object.add(m); made.push(m); }
    if (r.light) { const l = glow(V(...r.light), 0.5, glowColour, 0.55); r.object.add(l); }
    // its place on the bone, from where the bone stood when the body was bound
    const i = skeleton.bones.indexOf(bone); inv.copy(skeleton.boneInverses[i]);
    const local = r.at.clone().applyMatrix4(inv), bindRot = new THREE.Quaternion().setFromRotationMatrix(inv);
    r.object.position.copy(local); r.object.quaternion.copy(bindRot);
    bone.add(r.object); riders.push({ ...r, bone, bindRot, t: Math.random() * 10 });
  }
  let disposed = false;
  return {
    object, avatar: a,
    /** Hides or shows the whole figure, the things it carries included (they ride on its bones). */
    show(on = true) { object.visible = on; for (const r of riders) r.object.visible = on; },
    update(dt = 0) {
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
