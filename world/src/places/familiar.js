// A person's familiar in 3D: a fox, an owl, a fawn, a cat, a hedgehog, a little dragon, a duckling, a star butterfly or a
// snail, after the painted medallions in art/sheets/fam-*.webp. The shapes are sculpted once (tools/creatures/familiars.mjs) and kept
// in world/creatures/fam-*.bin; only the one that is asked for is fetched. Here it is given its colours, marks, clothes and life:
// it breathes, blinks, looks about, sits down when it has nothing to do, walks when it is carried along, and has a trick.
// Origin at its feet, facing +z, about 0.2 to 0.55 m tall.
//
//   makeFamiliar(kind, { style, flat, fine }) → { object, kind, style, ready, update(dt, look, how), call(trick), dress(style), dispose() }
//     kind     GardenCharacter's familiar.kind; anything unknown is a small kind light
//     style    its look (familiar-kinds.js fullStyle); left out, the kind's own
//     flat     true for a land painted in plain colour with no lamps; or a function (normal) => light 0 to 1
//     fine     1 with every tuft (your own), 0.5 lighter (friends, and small pictures)
//     still    for a picture: it starts eyes open, standing square
//     ready    a promise: it is there at once as a soft light, and becomes itself when its shape has come
//     update   look: turn its head toward something (radians, + to its left). how: { up: is it in the air, pace: m/s }. Left out,
//              the pace is felt from how its place in the world changes, so that it walks wherever it is moved.
// Used by the companion (companion.js), the Mirror Bower, the den, the painted garden and friends' familiars. The choices and their prices
// are in familiar-kinds.js. tools/shots/familiars.html lines them all up to be looked at.
import * as THREE from '../../vendor/three/three.module.js';
import { fetchCrate } from '../island/crate.js';
import { calm, clamp, ease, glow, lerp, TAU, V } from './kit.js';
import { FAMILIAR_KINDS, fullStyle, KINDS, SIZES } from './familiar-kinds.js';
import { makeAura, makeWorn } from './familiar-wear.js';

export { FAMILIAR_KINDS };
const HERE = new URL('../../creatures/', import.meta.url), kept = new Map();
function shapeOf(kind) {
  if (!kept.has(kind)) kept.set(kind, fetchCrate(new URL(`fam-${kind}.bin`, HERE)).then((q) => {
    const A = (v, n, norm = true) => new THREE.BufferAttribute(v, n, norm), geo = (k, idx) => {
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q[k + '.p'], (v) => (v / 32767) * q.note.size), 3));
      for (const [n, a] of [['normal', A(q[k + '.n'], 3)], ['tone', A(q[k + '.c'], 4)], ['zone', A(q[k + '.z'], 4)], ['kind', A(q[k + '.k'], 4)], ['skinIndex', A(q[k + '.b'], 4, false)], ['skinWeight', A(q[k + '.w'], 4)]]) g.setAttribute(n, a);
      g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position); g.boundingSphere = new THREE.Sphere(V(0, q.note.size * 0.5, 0), q.note.size * 1.3); return g;
    };
    return { near: geo('skin', q['skin.i']), far: geo('skin', q['skin.far']), tufts: q['coat.i'] ? geo('coat', q['coat.i']) : null, bones: q.note.bones, note: q.note.familiar, tall: q.note.size };
  }).catch((e) => { kept.delete(kind); throw e; }));
  return kept.get(kind);
}

// ---- the coat ---------------------------------------------------------------------------------------------------------------------------------
// The skin is kept in zones (coat, pale, deep, accent), so each can be any colour; the marks are drawn on the coat as it is seen, crisp at
// any size; and the eyes are drawn where the skin says it is an eye, with lids that close.
const VERTEX = /* glsl */ `attribute vec4 tone, zone, kind; varying vec4 vTone, vZone, vKind; varying vec3 vRest, vRestN;`;
const MARKS = ['', 'spots', 'stripes', 'patches', 'freckles', 'dapples', 'swirls', 'stars', 'blossoms', 'moons', 'night'];
const PAINT = /* glsl */ `varying vec4 vTone, vZone, vKind; varying vec3 vRest, vRestN;
uniform vec3 uCoat, uPale, uDeep, uAccent, uEyes, uMarks; uniform float uMark, uLid, uSmile, uSlit, uFine, uShine, uSelf;
vec2 famHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float famNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(famHash(i).x, famHash(i + vec2(1, 0)).x, f.x), mix(famHash(i + vec2(0, 1)).x, famHash(i + vec2(1, 1)).x, f.x), f.y); }
float famHair(vec2 p) { vec2 q = p * vec2(uFine * 0.11, uFine); float near = 1.0 - smoothstep(0.35, 1.1, max(fwidth(q.x), fwidth(q.y))); return near <= 0.0 ? 0.0 : ((famNoise(q) - 0.5) * 0.62 + (famNoise(q * 2.1 + 7.0) - 0.5) * 0.38) * near; }
float famStar(vec2 p, float r, float n, float deep) { float a = atan(p.x, p.y), k = abs(fract(a / 6.28318 * n + 0.5) - 0.5) * 2.0; return length(p) - r * mix(1.0, deep, k); }
/** How much of the mark is here, 0 to 1. p: the skin laid flat, seen from its side, its top or its front. */
float famMark(vec2 p, vec3 rest) {
  float d = 9.0, edge = 0.06;
  if (uMark < 0.5) return 0.0;
  if (uMark < 1.5 || (uMark > 3.5 && uMark < 5.5) || uMark > 6.5) { // things strewn about, one to a small square
    float fine = uMark < 1.5 ? 26.0 : uMark < 4.5 ? 58.0 : uMark < 5.5 ? 20.0 : uMark > 9.5 ? 34.0 : 21.0; vec2 q = p * fine, c = floor(q);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 o = c + vec2(i, j), h = famHash(o + 3.7), r = q - o - 0.5 - (h - 0.5) * 0.5; float big = 0.7 + 0.5 * h.x, a = h.y * 6.28; if (fract(h.x * 7.0 + h.y * 3.0) < (uMark > 6.5 ? 0.25 : 0.12)) continue; vec2 t = mat2(cos(a), -sin(a), sin(a), cos(a)) * r;
      if (uMark < 1.5) d = min(d, length(r) - 0.25 * big); else if (uMark < 4.5) d = min(d, length(r) - 0.2 * big); else if (uMark < 5.5) d = min(d, abs(length(r) - 0.27 * big) - 0.085);
      else if (uMark < 7.5) d = min(d, famStar(t * mat2(0.95, 0.31, -0.31, 0.95), 0.34 * big, 5.0, 0.45)); else if (uMark < 8.5) d = min(d, max(famStar(t, 0.34 * big, 5.0, 0.55), 0.075 - length(r))); else if (uMark < 9.5) d = min(d, max(length(t) - 0.31 * big, 0.25 * big - length(t - vec2(0.14, 0.05) * big))); else d = min(d, h.x > 0.7 ? famStar(t, 0.26, 4.0, 0.25) : length(r) - 0.09 * big);
    }
  } else if (uMark < 2.5) { float w = (famNoise(p * 16.0) - 0.5) * 0.9; d = 0.34 - abs(fract(rest.z * 19.0 + w + p.y * 2.0) - 0.5) * 1.0 - 0.02 - 0.2 * smoothstep(0.1, 0.9, abs(vRestN.y) * step(vRestN.y, 0.0)); d = abs(fract(rest.z * 19.0 + w + p.y * 2.0) - 0.5) - 0.17; }
  else if (uMark < 3.5) { d = 0.56 - famNoise(p * 13.0 + vec2(rest.x > 0.0 ? 40.0 : 9.0, 3.0)) ; d *= 2.2; edge = 0.05; }
  else { vec2 q = p * 15.0, c = floor(q); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = c + vec2(i, j), h = famHash(o + 1.3), r = q - o - 0.5 - (h - 0.5) * 0.3; float l = length(r), a = atan(r.y, r.x) * (h.x > 0.5 ? 1.0 : -1.0) + h.y * 6.28, s = fract(a / 6.28318 - l * 4.4); if (l < 0.43) d = min(d, abs(s - 0.5) * l * 1.5 + l * 0.05 - 0.055); } }
  float w = max(edge, fwidth(d) * 1.2); return 1.0 - smoothstep(-w * 0.5, w * 0.5, d);
}
vec3 famLit = vec3(0.0); float famWet = 0.0;
vec3 famPaint() {
  if (vTone.a > 0.9) { // an eye: vTone is the way this point looks
    vec3 n = normalize(vTone.rgb * 2.0 - 1.0); float a = length(n.xy), w = fwidth(a) * 1.2 + 0.01; famWet = 1.0;
    float pupil = length(n.xy * vec2(1.0 + uSlit * 1.15, 1.0 - uSlit * 0.1)); vec3 iris = uEyes * (0.62 + 0.75 * smoothstep(0.25, -0.8, n.y)) * (0.9 + 0.2 * sin(atan(n.y, n.x) * 26.0) * smoothstep(0.35, 0.7, a));
    vec3 c = mix(iris, vec3(0.018, 0.012, 0.014), 1.0 - smoothstep(0.58 - w, 0.58 + w, pupil)); c = mix(c, vec3(0.02, 0.012, 0.012), smoothstep(0.86 - w, 0.9 + w, a));
    float l1 = 1.0 - smoothstep(0.2, 0.25 + w, length(n.xy - vec2(-0.3, 0.38))), l2 = 1.0 - smoothstep(0.09, 0.12 + w, length(n.xy - vec2(0.3, -0.28))); famLit = vec3(1.0, 0.98, 0.94) * max(l1 * 0.95, l2 * 0.55);
    float top = mix(1.15, -0.16, uLid) - 0.12 * n.x * n.x, low = mix(-1.3, -0.12, max(uSmile * 0.92, uLid)) + (0.3 * uSmile) * (1.0 - n.x * n.x), lid = max(smoothstep(top - 0.03, top + 0.03, n.y), smoothstep(low + 0.03, low - 0.03, n.y)), line = max(smoothstep(0.1, 0.02, abs(n.y - top)) * step(0.02, uLid), smoothstep(0.1, 0.02, abs(n.y - low)) * step(0.02, max(uSmile, uLid)));
    vec3 skin = mix(uCoat, uDeep, 0.12); c = mix(mix(c, skin, lid), vec3(0.03, 0.015, 0.015), line * 0.85); famLit *= (1.0 - lid) * (1.0 - line); famWet *= 1.0 - lid; return c;
  }
  vec3 n = normalize(vRestN), a = abs(n), p = vRest; float fixedPaint = max(0.0, 1.0 - dot(vZone, vec4(1.0)));
  vec2 flatP = a.y > 0.72 ? vec2(p.x * 1.0, p.z) + 5.0 : a.z > 0.72 ? p.xy + 9.0 : vec2(p.z, p.y) + (p.x > 0.0 ? 0.0 : 17.0);
  float m = famMark(flatP, p) * smoothstep(0.35, 0.8, vKind.y); vec3 coat = uCoat; if (uMark > 9.5) coat = mix(coat, uCoat * vec3(0.45, 0.45, 0.75) + vec3(0.01, 0.0, 0.05), vKind.y * smoothstep(0.3, 0.7, famNoise(flatP * 11.0)) * 0.9);
  coat = mix(coat, uMarks, m); coat *= 0.9 + 0.2 * famNoise(p.zy * 24.0 + p.x * 9.0);
  vec3 c = coat * vZone.x + uPale * vZone.y + uDeep * vZone.z + uAccent * vZone.w + pow(vTone.rgb, vec3(2.2)) * fixedPaint; c = min(c, vec3(0.92));
  vec3 w = a * a * a; w /= w.x + w.y + w.z; float along = w.x * famHair(p.zy) + w.y * famHair(p.zx) + w.z * famHair(p.yx), down = w.x * famHair(p.yz) + w.y * famHair(p.zx) + w.z * famHair(p.yx);
  c *= 1.0 + 0.5 * vKind.w * mix(along, down, vKind.x); famWet = vTone.a; famLit = uMarks * m * vZone.x * uShine * 0.85 + c * uSelf;
  return c * mix(vec3(0.55, 0.45, 0.47), vec3(1.0), smoothstep(0.0, 0.85, vKind.z));
}`;
function coatFor(flat) {
  const own = Object.fromEntries(['uCoat', 'uPale', 'uDeep', 'uAccent', 'uEyes', 'uMarks'].map((k) => [k, { value: new THREE.Color() }]));
  for (const [k, v] of Object.entries({ uMark: 0, uLid: 0, uSmile: 0, uSlit: 0, uFine: 260, uShine: 0, uSelf: 0 })) own[k] = { value: v };
  const m = flat ? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERTEX).replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone; vZone = zone; vKind = kind; vRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PAINT);
    s.fragmentShader = flat
      ? s.fragmentShader.replace('#include <color_fragment>', 'vec3 famC = famPaint(), famN = normalize(vRestN); diffuseColor.rgb = famC * (min(1.0, 0.66 + 0.4 * max(0.0, dot(famN, vec3(0.3215, 0.8038, 0.5024)))) - 0.12 * smoothstep(-0.2, -0.7, famN.y)) + famLit;')
      : s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = famPaint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.18, famWet);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += famLit;');
  };
  m.customProgramCacheKey = () => (flat ? 'familiar flat' : 'familiar lit');
  m.userData.own = own;
  return m;
}
/** The flattening of a whole land (companion.js flatten) leaves these alone: they were made for it. */
const mine = (root, flat) => root.traverse((o) => {
  o.userData.familiar = true;
  // (the painted lands draw their lines from the picture's alpha: a light laid over it must leave that as it is)
  if (flat && o.material?.blending === THREE.AdditiveBlending) Object.assign(o.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
});

// ---- how they move ---------------------------------------------------------------------------------------------------------------------------------
const both = (f) => { f('L', 1, 0); f('R', -1, 1); }, wave = (t, p = 0) => Math.sin(t + p);
const quick = (t, every, p, wide = 0.05) => { const f = (((t / every + p) % 1) + 1) % 1; return f < wide ? Math.sin((f / wide) * Math.PI) : 0; };
const TRICK = { hop: 1.9, spin: 1.5, bow: 2.1, roll: 1.9, dance: 3.4, flip: 1.3, sparkle: 2.4 };

/** Sets the bones for this moment. s: { t, step (how far it has walked, in strides), go (0 standing to 1 running), sit, look, up, joy, p }. */
function pose(B, n, s) {
  const { t, step, go, sit, look, up, joy, p } = s, a = step * TAU, set = (name, x = 0, y = 0, z = 0) => B[name]?.rotation.set(x, y, z), Y = (name, dy) => { const b = B[name]; if (b) b.position.y = b.userData.rest.y + dy; };
  const breath = wave(t * 2.0, p), idle = 1 - go, about = clamp(look * 0.62 + idle * (0.3 * wave(t * 0.37, p * 3) * Math.abs(wave(t * 0.21, p)) + 0.07 * wave(t * 0.9, p)), -1, 1), tilt = idle * 0.16 * clamp(wave(t * 0.43, p) * 2.2 - 1.1, -0.2, 1) + joy * 0.16 * wave(t * 8);
  if (n.flies) { // the butterfly
    const beat = wave(t * (8 + 9 * go + 8 * joy)), open = 0.42 + beat * (0.62 + 0.15 * go);
    both((S, k) => { set('wing' + S, 0, -k * 0.06 * beat, k * open); set('tip' + S, 0, 0, k * (open * 0.82 - 0.05)); set('ear' + S, 0.1 * wave(t * 1.7, k), 0, k * 0.08 * wave(t * 1.3, k)); });
    set('body', 0.1 * beat * 0.3 + 0.22 * go, 0, 0.06 * wave(t * 1.1)); set('head', -0.15 * go, look * 0.5, tilt); set('tail0', 0.12 * wave(t * 1.9)); return;
  }
  if (n.slide) { // the snail
    const pull = wave(a) * go; set('neck', 0.05 * wave(t * 0.8, p) - 0.16 * go + 0.1 * pull, about * 0.5); set('head', 0.06 * breath * 0.4, about * 0.5, tilt); B.body.scale.set(1, 1 - 0.05 * pull, 1 + 0.05 * pull); set('tail0', 0.05 * pull);
    set('shell', 0.03 * wave(t * 0.9, p) + 0.05 * pull, 0, 0.03 * wave(t * 0.7, p) + 0.12 * joy * wave(t * 7)); both((S, k) => set('stalk' + S, 0.14 * wave(t * 1.1, k + p) - 0.5 * quick(t, 5.1, k * 0.2 + p, 0.12) + 0.2 * joy, 0, k * 0.14 * wave(t * 0.8, k * 2 + p))); return;
  }
  if (n.two) { // the owl and the duckling: a waddle, and wings
    const sway = wave(a) * go; set('body', 0.06 * go + 0.5 * up, 0, 0.13 * sway + 0.07 * joy * wave(t * 9)); B.body.scale.set(1 + 0.014 * breath, 1, 1 + 0.014 * breath); Y('body', 0.012 * Math.abs(wave(a)) * go);
    set('neck', 0.05 * breath * 0.4 - 0.3 * up, about * 0.4); set('head', -0.05 * go - (n.kind === 'owl' ? 0.35 * up : 0.1 * up) + 0.05 * wave(t * 0.8, p), about * (n.kind === 'owl' ? 1.25 : 0.7), -0.1 * sway + tilt * 1.3);
    both((S, k, i) => { const lift = up ? 1.15 + 0.75 * wave(t * 11) : joy * (0.5 + 0.45 * wave(t * 21)) + 0.05 * Math.abs(wave(a)) * go + 0.22 * quick(t, 9, p, 0.05); set('wing' + S, 0, 0, k * lift); set('thigh' + S, up ? 0.9 : Math.sin(a + i * Math.PI) * 0.62 * go); Y('thigh' + S, up ? 0 : Math.max(0, Math.cos(a + i * Math.PI)) * 0.016 * go); set('ear' + S, 0, 0, k * 0.1 * wave(t * 1.3, p)); });
    set('tail0', 0.2 * up, 0.5 * (quick(t, 4.3, p, 0.14) + joy * 0.6) * wave(t * 20)); return;
  }
  // on four legs: a walk that opens into a trot; sitting, the hind legs fold and the breast comes up
  const S_ = ease(sit), run = clamp((go - 0.55) / 0.45), h = B.body.userData.rest.y, lean = -0.66 * S_ + 0.05 * run * wave(a * 2), low = -h * 0.2 * S_;
  set('body', lean, 0.05 * wave(a) * go, 0.03 * wave(a) * go); Y('body', low + (0.008 * go + 0.012 * run) * Math.abs(wave(a, 0.6)) * (h / 0.17) + 0.0015 * breath + (up ? 0 : 0)); (B.chest ?? B.body).scale.set(1 + 0.014 * breath, 1 + 0.01 * breath, 1);
  set('chest', 0.16 * S_ - 0.03 * run, 0, 0); set('neck', 0.3 * S_ + 0.06 * wave(a * 2, 1) * go + 0.1 * run + 0.02 * breath, about * 0.38); set('head', 0.2 * S_ - 0.1 * go * wave(a * 2, 1) * 0.5 - 0.06 * run + 0.05 * wave(t * 0.7, p) - 0.1 * joy, about * 0.62, tilt);
  both((S, k, i) => {
    const f = a + i * Math.PI, b = f + Math.PI * lerp(0.55, 1, run), swing = lerp(0.42, 0.66, run) * go, F = Math.sin(f) * swing, H = Math.sin(b) * swing, liftF = Math.max(0, Math.cos(f)) * go, liftH = Math.max(0, Math.cos(b)) * go;
    set('arm' + S, F - 0.3 * liftF + 0.5 * S_ + (up ? 0.5 + 0.1 * wave(t * 3, k) : 0), 0, k * 0.03 * S_); set('fore' + S, 0.85 * liftF * (0.7 + 0.5 * run) + (up ? 0.5 : 0));
    set('thigh' + S, H - 0.2 * liftH - 0.62 * S_ + (up ? 0.5 + 0.1 * wave(t * 3, k + 1) : 0), k * 0.2 * S_, k * 0.1 * S_); set('hock' + S, 0.7 * liftH + 1.28 * S_ + (up ? 0.3 : 0)); Y('thigh' + S, 0);
    set('ear' + S, -0.1 * go - 0.35 * run * (n.kind === 'fawn' ? 0 : 1) + 0.1 * joy, k * (0.45 * quick(t, 4.3, p + k * 0.21, 0.07) + 0.07 * wave(t * 0.8, k + p)), k * (0.06 * wave(t * 0.9, p) - (n.kind === 'fawn' ? 0.22 * run : 0)));
    if (B['wing' + S]) { const beat = wave(t * (up ? 9 : 1.3)), w = up ? 0.55 * beat - 0.5 : joy ? 0.35 * wave(t * 16) - 0.1 : 0.05 * beat + 0.38 * (1 - 0.3 * go); set('wing' + S, 0, k * (up ? 0 : 0.25), k * w * (up ? -1 : 1)); set('tip' + S, 0, k * (up ? 0 : 0.35), k * (up ? 0.35 * wave(t * 9, -0.9) : 0.3)); }
  });
  for (let i = 0; i < 4; i++) { const q = B['tail' + i]; if (!q) break; const lag = i * 0.75; set('tail' + i, (i === 0 ? 0.62 * S_ + (up ? 0.3 : 0) : -0.02 * S_) + idle * 0.06 * wave(t * 1.0, p - lag) - 0.1 * run * (i === 0 ? 1 : 0.4), (i ? 0.7 : 0.9) * (idle * 0.16 * wave(t * 1.2, p - lag) + joy * 0.35 * wave(t * 13, -lag) + 0.13 * wave(a, -lag) * go) + (n.kind === 'dragon' ? 0.28 * S_ : n.kind === 'fox' ? 0.24 * S_ : 0), 0); }
}

export function makeFamiliar(kind, { style = null, flat = false, fine = 1, still = false } = {}) {
  const known = FAMILIAR_KINDS.includes(kind), object = new THREE.Group(), stage = new THREE.Group(), coat = known ? coatFor(!!flat) : null, own = coat?.userData.own;
  object.add(stage);
  // a pool of soft light on the ground under it
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow(V(), 1, '#ffffff', 1).material.map, color: '#ffe2a0', transparent: true, opacity: flat ? 0.22 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); halo.position.y = 0.012; mine(halo, flat); object.add(halo);
  let look = fullStyle(kind, style), shape = null, B = null, worn = [], aura = null, sparks = null, gone = false, meshes = [];
  const wisp = new THREE.Group(), spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshBasicMaterial({ color: '#fff0c0', toneMapped: false })); wisp.add(spark); spark.add(glow(V(0, 0, 0), 0.6, '#ffd98a', 0.55)); wisp.position.y = 0.22; stage.add(wisp); mine(wisp, flat);

  function paint() {
    if (!own) return;
    for (const [u, k] of [['uCoat', 'coat'], ['uPale', 'pale'], ['uDeep', 'deep'], ['uAccent', 'accent'], ['uEyes', 'eyes'], ['uMarks', 'markColor']]) own[u].value.set(look[k]);
    own.uMark.value = Math.max(0, MARKS.indexOf(look.mark)); own.uShine.value = look.shine ? 1 : 0; own.uSelf.value = KINDS[kind].glow ? 0.16 : 0; own.uFine.value = kind === 'snail' || kind === 'dragon' ? 90 : 300;
    halo.material.color.set(KINDS[kind].glow ?? '#ffe2a0'); object.userData.size = (SIZES.find(([id]) => id === look.size) ?? SIZES[1])[2]; stage.scale.setScalar(object.userData.size);
  }
  const drop = (o) => o.traverse((m) => { m.geometry?.dispose?.(); if (m.material && m.material !== coat) m.material.dispose?.(); });
  let wore = '';
  function wear() {
    if (!shape) return;
    const now = JSON.stringify(['hat', 'hatColor', 'hatSecond', 'neck', 'neckColor', 'neckSecond', 'back', 'backColor', 'backSecond', 'aura', 'auraColor'].map((k) => look[k]));
    if (now === wore) return; wore = now;
    for (const w of worn) { w.holder.removeFromParent(); drop(w.holder); } worn = [];
    for (const part of ['neck', 'back', 'hat']) {
      if (!look[part]) continue;
      const w = makeWorn(part, look[part], shape.note, [look[part + 'Color'], look[part + 'Second']], !!flat); if (!w) continue;
      const bone = B[w.bone] ?? B.body, at = shape.bones.find(([n]) => n === (B[w.bone] ? w.bone : 'body'))[2], holder = new THREE.Group(); holder.position.set(-at[0], -at[1], -at[2]); holder.add(w.object); mine(holder, flat); bone.add(holder); worn.push({ ...w, holder });
    }
    // (a big hat goes over the ears: they are tucked down a little)
    if (aura) { aura.object.removeFromParent(); drop(aura.object); aura = null; }
    if (look.aura) { aura = makeAura(look.aura, look.auraColor, shape.note.high ? 0.5 : shape.note.crown[1] + 0.05); mine(aura.object, flat); stage.add(aura.object); aura.update(t); }
  }
  function build(s) {
    if (gone) return;
    shape = s; B = {};
    const list = s.bones.map(([n, parent, at]) => { const b = new THREE.Bone(), up = parent < 0 ? [0, 0, 0] : s.bones[parent][2]; b.position.set(at[0] - up[0], at[1] - up[1], at[2] - up[2]); b.name = n; b.userData.rest = b.position.clone(); B[n] = b; return b; });
    s.bones.forEach(([, parent], i) => (parent < 0 ? body : list[parent]).add(list[i])); body.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list, s.bones.map(([, , at]) => new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2])));
    for (const g of fine >= 1 && s.tufts ? [s.near, s.tufts] : [fine >= 1 ? s.near : s.far]) { const m = new THREE.SkinnedMesh(g, coat); m.bind(skeleton, new THREE.Matrix4()); m.boundingBox = g.boundingBox; m.boundingSphere = g.boundingSphere; m.frustumCulled = false; m.castShadow = !flat && g !== s.tufts; m.receiveShadow = !flat; body.add(m); meshes.push(m); }
    own.uSlit.value = s.note.slit ?? 0; s.note.kind = kind;
    wisp.removeFromParent(); stage.add(body); mine(body, flat); wear(); rest.sit = 0; life(0, 0, {});
  }
  const body = new THREE.Group(), rest = { sit: 0, go: 0, look: 0, up: 0, joy: 0, step: 0, still: 0 }, p = (kind.charCodeAt(0) || 1) * 0.37 + (kind.length || 1);
  const was = V(NaN, 0, 0), now = V(0, 0, 0);
  let t = calm || still ? 1.3 : Math.random() * 20, trick = '', called = 0, first = true;
  paint();

  function life(dt, turn, how) {
    // how fast it is being carried along, felt from its place in the world
    let pace = how.pace;
    if (pace === undefined) { object.getWorldPosition(now); const d = Number.isNaN(was.x) ? 0 : Math.hypot(now.x - was.x, now.z - was.z); was.copy(now); object.getWorldScale(size); pace = dt > 0 && d / dt < 20 ? d / dt / Math.max(0.05, size.x) : 0; } else pace /= Math.max(0.05, object.scale.x);
    pace /= object.userData.size || 1;
    const n = shape?.note, slow = Math.min(1, dt * 7), stride = n?.stride ?? 0.15, go = clamp(pace < 0.03 ? 0 : 0.35 + (pace / (stride * 9)) * 0.65);
    rest.go += (go - rest.go) * slow; if (rest.go < 0.004) rest.go = 0;
    rest.step += Math.min(3.4 * dt, (pace * dt) / (stride * lerp(1, 1.9, clamp(rest.go * 1.4 - 0.6)))) || 0;
    rest.look += (turn - rest.look) * Math.min(1, dt * 3); rest.up += ((how.up ? 1 : 0) - rest.up) * Math.min(1, dt * 5);
    called = Math.max(0, called - dt); const T = TRICK[trick] ?? 1.9, f = called > 0 ? 1 - called / T : 0, happy = called > 0 ? Math.min(1, f * 7, called * 4) : 0; rest.joy += (happy - rest.joy) * Math.min(1, dt * 12);
    rest.still = go > 0 || called > 0 || how.up ? 0 : rest.still + dt;
    const sits = n && !n.two && !n.flies && !n.slide && kind !== 'fawn' && kind !== 'hedgehog' && (how.sit ?? (rest.still > 5 && Math.sin(t * 0.13 + p) > -0.55)); rest.sit += ((sits ? 1 : 0) - rest.sit) * Math.min(1, dt * (sits ? 2.6 : 6));
    if (!shape) { wisp.position.set(Math.sin(t * 0.5) * 0.06, 0.24 + Math.sin(t * 1.3) * 0.04 + (called > 0 ? Math.abs(Math.sin(t * 6)) * 0.1 : 0), Math.cos(t * 0.4) * 0.05); return; }
    pose(B, n, { t, p, step: rest.step, go: rest.go, sit: rest.sit, look: rest.look, up: rest.up > 0.5 ? rest.up : 0, joy: rest.joy });
    // a blink, now and then two; eyes that smile when it is called
    own.uLid.value = Math.max(quick(t, 4.1, p, 0.045), quick(t, 9.7, p * 2, 0.03)); own.uSmile.value = clamp(rest.joy * 1.2 - 0.1);
    // the trick
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); const arc = Math.sin(Math.PI * f), h = (n.crown[1] + (n.high ?? 0) * 0) * 0.5;
    if (n.flies) body.position.set(Math.sin(t * 0.5) * 0.04, Math.sin(t * 1.3) * 0.035 + 0.012 * Math.sin(t * 8), Math.cos(t * 0.4) * 0.04);
    if (called > 0 && !calm) {
      if (trick === 'hop' || trick === 'sparkle') { body.position.y += Math.abs(Math.sin(f * Math.PI * (trick === 'hop' ? 4 : 2))) * (trick === 'hop' ? 0.1 : 0.15) * (1 - f * 0.4); body.rotation.y = Math.sin(f * TAU) * 0.35; }
      else if (trick === 'spin') { body.rotation.y = ease(f) * TAU * 2; body.position.y += arc * 0.07; }
      else if (trick === 'bow') { const k = ease(Math.min(1, f * 3.2)) * ease(Math.min(1, (1 - f) * 3.2)); if (n.two || n.slide || n.flies) body.rotation.x = 0.42 * k; else { B.body.rotation.x += 0.42 * k; B.body.position.y -= 0.035 * k; both((S) => { B['arm' + S].rotation.x -= 1.2 * k; B['fore' + S].rotation.x += 0.35 * k; B['thigh' + S].rotation.x -= 0.42 * k; }); B.neck.rotation.x -= 0.4 * k; } }
      else if (trick === 'roll') { const q = ease(f) * TAU; body.rotation.z = q; body.position.set(-Math.sin(q) * h * 0.9 - 0, h * (1 - Math.cos(q)) * 0.62, 0); }
      else if (trick === 'flip') { const q = ease(clamp(f * 1.15 - 0.08)) * -TAU; body.rotation.x = q; const y = h + arc * 0.42; body.position.set(0, y - h * Math.cos(q), -h * Math.sin(q)); }
      else if (trick === 'dance') { const q = f * TAU * 4; body.position.set(Math.sin(q * 0.5) * 0.06, Math.abs(Math.sin(q)) * 0.045, 0); body.rotation.set(0, Math.sin(q * 0.5) * 0.5, Math.sin(q) * 0.13); }
    }
    if (trick === 'sparkle' || sparks) { if (!sparks) { sparks = makeAura('sparkle', look.auraColor === '#ffffff' ? '#ffe9a8' : look.auraColor, n.crown[1]); mine(sparks.object, flat); stage.add(sparks.object); } sparks.update(t, called > 0 && trick === 'sparkle' ? f : null); }
    aura?.update(t);
    for (const w of worn) if (w.flutter) { const [k, fast] = w.flutter; w.object.children[0].rotation.set(0, 0, 0); w.object.children[0].scale.x = 1 - k * (0.5 + 0.5 * Math.sin(t * (rest.up > 0.5 || rest.joy > 0.3 ? fast * 2.4 : fast * 0.35))); }
  }
  const size = V(1, 1, 1);
  const api = {
    object, kind: known ? kind : 'wisp', get style() { return look; },
    ready: known ? shapeOf(kind).then(build).catch((e) => { console.warn('familiar', e); }).then(() => api) : Promise.resolve(null),
    update(dt, turn = 0, how = {}) {
      if (gone) return;
      if (calm) { rest.look = turn; life(0, turn, { ...how, pace: 0, sit: how.sit ?? false }); return; } // (held still for those who ask for calm)
      if (first) { first = false; rest.look = turn; }
      t += dt; life(dt, turn, how);
    },
    /** A small trick, its own or the one named. */
    call(which) { if (calm) return; trick = TRICK[which] ? which : look.trick || 'hop'; called = TRICK[trick]; },
    /** Puts on another look (its kind stays). */
    dress(next) { look = fullStyle(kind, next); paint(); wear(); if (sparks) { sparks.object.removeFromParent(); drop(sparks.object); sparks = null; } },
    /** Where its head, neck and back are, for taking its picture. */
    get note() { return shape?.note; },
    get tall() { return (shape ? shape.note.crown[1] + 0.08 : 0.4) * (object.userData.size || 1); },
    dispose() { gone = true; object.removeFromParent(); for (const w of worn) drop(w.holder); if (aura) drop(aura.object); if (sparks) drop(sparks.object); coat?.dispose(); halo.geometry.dispose(); halo.material.dispose(); },
  };
  return api;
}
