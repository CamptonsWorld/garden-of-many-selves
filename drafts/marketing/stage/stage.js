// The filming stage: a small set (the lantern clearing: a fire, log seats and a lantern tree) built with the same kit as
// the Garden's 3D places, where the low-poly figures from the Wardrobe, the familiars and Lumina play short scenes for
// vertical video. Not part of the live site: it is here so scenes can be watched, changed and filmed.
//
//   stage.html?scene=fireside             play a scene from scenes.js (it loops; ?once holds the last moment)
//   stage.html?scene=...&shot             the picture alone, for tools/film/film.mjs (waits on window.__stageReady)
//   stage.html?scene=...&t=2.5            begin that many seconds in;   &dpr=2  how sharp;   &names  the scene's name
//   stage.html?scene=...&retro            the old-console wobble: every corner snaps to a coarse grid (use with a low dpr)
//   stage.html                            the first scene
// The scenes are data in scenes.js. How to film them: docs/marketing/FILMING.md.
import * as THREE from '../../../world/vendor/three/three.module.js';
import { clone } from '../../../world/vendor/three/addons/utils/SkeletonUtils.js';
import { visit } from '../../../world/src/places/visit.js';
import { clamp, ease, glow, lerp, taperTube, TAU, time, V } from '../../../world/src/places/kit.js';
import { loadMan } from '../../../world/src/figure/man.js';
import { makeBody } from '../../../world/src/places/avatar.js';
import { PRESETS, normalizeAvatar } from '../../../world/src/places/avatar-kinds.js';
import { makeFamiliar } from '../../../world/src/places/familiar.js';
import { standIn } from '../../../world/src/places/lumina.js';
import { SCENES } from './scenes.js';

const q = new URLSearchParams(location.search);
const sceneId = SCENES[q.get('scene')] ? q.get('scene') : Object.keys(SCENES)[0], scene = SCENES[sceneId];
const once = q.has('once') || q.has('shot'), T0 = Number(q.get('t')) || 0;
if (q.has('names')) document.getElementById('slate').textContent = `${scene.title} · ${scene.seconds} s · scene "${sceneId}"`;

const retro = q.has('retro');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SUN = [-6, 4.6, -7.5], SUN_COLOR = '#ffb070', SKY = '#a99bd0', FIRE = V(0, 0.42, 0);
const SEATS = { 'log-left': [-1.75, -0.35], 'log-back': [0.15, -1.85], 'log-right': [1.8, -0.2] };

// ---- the set ---------------------------------------------------------------------------------------------------------
let cast = null, director = null;
async function build(w) {
  const { root, add, std, mats, leaf } = w, sun = V(...SUN);
  w.land({ paths: [[[0.8, 14], [0.2, 10.5], [0.9, 7.6], [0.3, 5], [0.2, 3.3]]], width: 0.8, clear: [[0, 0, 3.1]], soil: '#6b5240', moss: '#63752f', deep: '#3d4a2b', litter: '#8a6a44', pathColor: '#806c52' });
  w.flags([-1.4, 3.4, 2.4, 13.5], (x, z, j) => w.pathDistance(x, z) < 0.6 + j * 0.3, { step: 0.56, size: [0.24, 0.32], tone: '#e2cdbd' });
  w.rocks([[-3.2, 2.3, 0.7, 12], [3.3, 2.6, 0.6, 14], [3.9, -1.4, 0.8, 17], [-4.2, -0.2, 0.55, 21], [2.6, -3.4, 0.6, 25], [-2.2, 5.6, 0.45, 31], [2.4, 6.8, 0.5, 33], [-1.6, -3.6, 0.5, 35]]);

  // the fire: a ring of stones, crossed logs, flames that lean and lick, and a light that breathes
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; w.rocks([[Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0.15 + (i % 3) * 0.02, 40 + i, w.ground(0, 0) - 0.02]], { moss: 0.2, tone: '#b8a898' }); }
  const logGeo = (len, r, seed) => taperTube([V(-len / 2, 0, 0), V(-len / 6, r * 0.08, 0.02), V(len / 6, -r * 0.05, -0.02), V(len / 2, 0, 0)], [r, r * 0.96, r * 0.98, r * 0.92], { seg: 14, round: 10, bump: 0.25, seed, uvLen: 1.2 });
  for (let i = 0; i < 4; i++) add(logGeo(0.7, 0.055, 60 + i), mats.bark, { at: [0, 0.1 + i * 0.012, 0], turn: [0, (i / 4) * Math.PI + 0.3, 0.22] });
  add(new THREE.CircleGeometry(0.46, 14).rotateX(-Math.PI / 2), std({ color: '#2a201a', roughness: 1 }), { at: [0, 0.012, 0], cast: false });
  const flameMat = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: 0.92, depthWrite: false });
  const tongues = [[0.2, 0.62, '#ff8a2a', 2.2], [0.14, 0.5, '#ffb347', 2.8], [0.085, 0.36, '#ffe6a0', 3.4], [0.11, 0.44, '#ff9a3a', 2.4], [0.1, 0.4, '#ffa64a', 2.4]].map(([r, h, c, k], i) => {
    const m = add(new THREE.ConeGeometry(r, h, 6, 3).translate(0, h / 2, 0), flameMat(c, k), { at: [i > 2 ? (i === 3 ? -0.13 : 0.12) : 0, 0.1, i > 2 ? (i === 3 ? 0.06 : -0.08) : 0], cast: false, get: false });
    m.renderOrder = 3;
    return m;
  });
  const fire = w.flame(FIRE.clone(), { color: '#ff9a48', strength: 5.5, reach: 8.5, size: 2.3, halo: 0.42 });
  w.dust([[-0.25, 0.4, -0.25], [0.25, 2.3, 0.25]], { count: 26, color: '#ffb060', size: 0.03, seed: 5, drift: 0.5 });

  // somewhere to sit: three logs round it, open toward the path
  const seat = (x, z, len, seed) => { const yaw = Math.atan2(x, z) + Math.PI / 2; add(logGeo(len, 0.2, seed), mats.bark, { at: [x, w.ground(x, z) + 0.17, z], turn: [0, yaw, 0] }); };
  seat(-1.75, -0.35, 1.5, 71); seat(0.15, -1.85, 1.55, 72); seat(1.8, -0.2, 1.5, 73);

  // the lantern tree leans in over the back of the clearing, its lights among the leaves
  const green = leaf('spray', '#86a03e', { glow: 2 }), young = leaf('spray', '#a6b250', { glow: 2.2 }), cool = leaf('spray', '#667a4e', { glow: 1.6 });
  w.oldTree(11, [[-3.6, -0.2, -2.2], [-3.3, 1.2, -2.15], [-2.5, 2.5, -2.2], [-0.9, 3.35, -2.4], [1.1, 3.5, -2.6], [2.9, 2.9, -2.9]], [0.46, 0.37, 0.27, 0.18, 0.11, 0.03], { leaves: green, size: 0.52, roots: 7, moss: 0.72,
    limbs: [[0.3, [-1.2, 1.6, 0.6], 0.15], [0.46, [0.3, 1.2, 1.2], 0.1], [0.62, [0.7, 0.9, 0.9], 0.08], [0.76, [1, 0.6, 0.4], 0.06]],
    clumps: [[-3.6, 4.1, -1.7, 1.15, 130], [-2.1, 3.8, -1.2, 1, 120], [-0.6, 4.2, -1.9, 1.05, 130], [0.9, 4.1, -1.8, 1, 120], [2.3, 3.6, -2.5, 0.85, 90], [3.1, 3, -2.9, 0.55, 46]] });
  const lamps = [w.lantern([-1.55, 2.25, -1.75], { scale: 1.35, hang: 0.62, strength: 1.7, reach: 5, gold: true }), w.lantern([0.35, 2.55, -2.05], { scale: 1.5, hang: 0.7, strength: 2, reach: 5.5, gold: true }), w.lantern([1.95, 2.3, -2.4], { scale: 1.25, hang: 0.55, strength: 1.5, reach: 4.5, gold: true })];
  // and lanterns on crooks show the way up the path
  w.crook(-0.75, 5.9, 1.25, { side: 1, strength: 1.3, reach: 4 }); w.crook(1.85, 8.7, 1.2, { side: -1, strength: 1.2, reach: 4 }); w.crook(-0.85, 11.6, 1.25, { side: 1, strength: 1.1, reach: 4 });
  w.wisteria([[-2.9, 3.7, -1.5, 0.7], [-2.2, 3.5, -1.2, 0.5], [-1.0, 3.75, -1.6, 0.65], [0.9, 3.8, -1.7, 0.6], [2.2, 3.4, -2.2, 0.5], [-3.5, 3.6, -1.4, 0.6]]);

  // the woods round it, the far woods at dusk, mist between
  const keep = (x, z) => Math.hypot(x, z) < 5.2 || (z > 2 && Math.abs(x - 0.5) < 2.6);
  for (const [x, z, s, n] of [[-5.2, 1.6, 1, 1], [5.4, 0.9, 1.05, 2], [4.6, -3.6, 0.95, 3], [-4.9, -3.4, 1, 4], [0.9, -5.6, 1, 5], [-1.9, -5.3, 1.05, 7], [3.6, 5.4, 1, 8], [-3.7, 6.3, 1.1, 9]]) w.tree('birch', x, z, { leaves: young, scale: s, seed: n });
  w.woods({ seed: 29, count: 44, from: 7, to: 23, apart: 2.1, avoid: keep, mix: [['birch', young, 4], ['oak', cool, 2], ['young', green, 2]] });
  w.farWoods({ sky: ['#4c4478', '#9a7fa8', '#b58fa6', '#665a84'], layers: [['#a08ca8', '#b6a08e', '#84729a'], ['#726a88', '#878460', '#5f547c'], ['#505266', '#687446', '#403a5a']], mist: '#8f7dab', sun, sunColor: ['rgba(255,190,104,1)', 'rgba(220,130,80,.55)', 'rgba(120,80,90,0)'], birch: 0.4 });
  w.mist([[-5, 0.9, -5, 7], [2, 0.8, -7, 9], [6, 1, -4, 7], [-6.5, 1, 1, 6], [6, 0.9, 5, 5], [-5, 0.8, 10, 5], [0, 1.4, -11, 13]], '#b39cd0', 0.28);
  w.rays([[-2.6, 2.7, -3.4, 0.9, 0.3, 0.5, 8], [-1.4, 2.8, -3.8, 0.5, 0.26, 0.46, 8], [0.2, 2.9, -4.2, 0.8, 0.2, 0.42, 8]], '#ffc98a');

  // what grows
  w.ferns([[-2.9, 1.1, 0.7], [3.0, 1.4, 0.6], [-3.3, -1.6, 0.75], [3.4, -2.4, 0.7], [-1.9, 4.6, 0.6], [2.2, 4.9, 0.6], [-2.1, 8.2, 0.7], [2.6, 10.2, 0.8], [1.3, -3.4, 0.55], [-0.7, -3.3, 0.55], [-3.9, 3.6, 0.8], [3.9, 3.9, 0.75]], '#93a544');
  w.spires([[-2.5, 3.3, 0.65, 'lupin', 6], [2.7, 3.2, 0.7, 'lupin', 7], [-1.9, 7.0, 0.75, 'lupin', 6], [2.3, 7.7, 0.6, 'lupin', 6], [3.4, -0.4, 0.7, 'lupin', 8], [-3.4, -0.9, 0.7, 'lupin', 8], [1.9, 11.6, 0.6, 'white', 5], [-2.4, 10.4, 0.55, 'white', 5]], '#7d8a44');
  w.beds([[-2.4, 2.2, 'violet'], [2.5, 2.1, 'lilac'], [-1.6, 5.4, 'violet'], [1.9, 5.9, 'lilac'], [-1.5, 9.2, 'violet'], [2.0, 9.6, 'violet'], [3.1, 0.6, 'gold'], [-3.2, 0.4, 'pink'], [2.3, -2.6, 'lilac'], [-2.3, -2.7, 'violet'], [0.9, -3.0, 'white']], '#8a9448');
  w.grass({ count: w.phone ? 3600 : 6400, reach: 11, color: '#7f9440', gap: 0.5, size: [0.08, 0.2], avoid: (x, z) => Math.hypot(x, z) < 2.7 });
  w.fallen(62, 110, (r) => [r.in(-2, 3), undefined, r.in(3, 13)], leaf('spray', '#c09a58', { glow: 0.2 }), [0.08, 0.15]);
  const bright = [];
  for (let i = 0; i < 16; i++) { const s = glow(V(-2.8 + i * 0.36 + Math.sin(i * 5.1) * 0.2, 3.05 + Math.cos(i * 3.3) * 0.3, -1.75 - i * 0.05), 0.12, '#ffd27a', 0.8); root.add(s); bright.push(s); }

  // light: the low sun behind and to the left (it rims whoever stands here), the sky's soft violet, the fire in front
  w.sunlight({ from: SUN, color: SUN_COLOR, strength: 4.6, reach: 9.5, at: [0, 0, 2.5] });
  w.soft({ sky: '#c3b2dc', earth: '#5c4636', strength: 1.3, fill: '#ffdcc0', fillStrength: 1.9, from: [3, 4, 9] });
  w.dust([[-5, 0.2, -4], [5, 3, 12]], { count: 170, color: '#ffdc9a', size: 0.022 });

  cast = await gather(w);
  director = direct(w, cast);
  const sign = scene.sign ? signboard(w, scene.sign) : null;
  if (retro) wobble(root);
  return {
    update(dt, ctx) {
      const t = time.value;
      sign?.update(director.T);
      tongues.forEach((m, i) => { const k = 0.82 + 0.3 * Math.sin(t * (7 + i * 1.7) + i * 2.1) * Math.sin(t * 3.3 + i); m.scale.set(1 + 0.12 * Math.sin(t * 5 + i), k, 1 + 0.12 * Math.cos(t * 6 + i)); m.rotation.z = 0.07 * Math.sin(t * 4.1 + i * 1.3); m.rotation.x = 0.06 * Math.cos(t * 3.7 + i); });
      fire.bright = 0.9 + 0.16 * Math.sin(t * 9.1) * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 23);
      bright.forEach((s, i) => (s.material.opacity = 0.5 + 0.4 * Math.sin(t * 0.9 + i * 1.7)));
      lamps.forEach((l, i) => (l.group.rotation.z = 0.035 * Math.sin(t * 0.8 + i * 2)));
      director.update(dt, ctx);
      ctx.renderer.shadowMap.needsUpdate = true; // (the cast moves, so their shadows are drawn afresh every frame)
    },
  };
}

// ---- a wooden sign that fills in, a line at a time (scene.sign: { at, face, title, lines: [[seconds, 'text'], ...] }) ------
function signboard(w, def) {
  const [x, z] = def.at, y = w.ground(x, z), g = new THREE.Group(), high = def.high ?? 1.45, wide = def.wide ?? 1.2;
  const wood = w.std({ color: '#7a5230', roughness: 0.95 });
  for (const sx of [-wide * 0.36, wide * 0.36]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.0, 0.07), wood); post.position.set(sx, 0.5, -0.03); post.castShadow = true; g.add(post); }
  const cv = document.createElement('canvas'); cv.width = 240; cv.height = Math.round((240 * high) / wide);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const board = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.05), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), wood]);
  board.position.set(0, 0.62 + high / 2, 0); board.castShadow = true; g.add(board);
  g.position.set(x, y, z); g.rotation.y = def.face ? Math.atan2(def.face[0] - x, def.face[1] - z) : 0; g.scale.setScalar(def.scale ?? 1);
  w.root.add(g);
  let shown = -1;
  const draw = (n) => {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.fillStyle = '#b07a45'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? 'rgba(60,34,14,.10)' : 'rgba(255,220,160,.07)'; c.fillRect(0, (i * H) / 6, W, H / 6); c.fillStyle = 'rgba(50,28,12,.35)'; c.fillRect(0, (i * H) / 6, W, 1); }
    c.strokeStyle = '#5a391c'; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
    for (const [nx, ny] of [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]]) { c.fillStyle = '#3c2512'; c.fillRect(nx - 2, ny - 2, 4, 4); }
    let yy = 16; c.textBaseline = 'top';
    if (def.title) { c.font = '600 21px Cinzel, Georgia, serif'; c.fillStyle = '#3a220f'; c.textAlign = 'center'; c.fillText(def.title, W / 2, yy); yy += 34; }
    const step = (H - yy - 12) / def.lines.length;
    def.lines.slice(0, n).forEach(([, text], i) => {
      c.textAlign = 'left'; c.font = '600 22px Cinzel, Georgia, serif'; c.fillStyle = '#a3261d'; c.fillText(String(i + 1), 16, yy + i * step);
      c.fillStyle = '#2c1a0c'; c.font = '600 19px Cinzel, Georgia, serif'; c.fillText(text, 40, yy + i * step + 2);
    });
    tex.needsUpdate = true;
  };
  document.fonts?.load('600 20px Cinzel').then(() => { shown = -1; });
  return { update(t) { const n = def.lines.filter(([at]) => t >= at).length; if (n !== shown) { shown = n; draw(n); } } };
}

// ---- the old-console wobble (?retro): every corner is snapped to a coarse grid on the screen, so edges shimmer as things move
function wobble(root) {
  const SNAP = '\n{ vec4 sp = gl_Position; sp.xyz /= sp.w; sp.xy = floor(sp.xy * vec2(135.0, 240.0) + 0.5) / vec2(135.0, 240.0); sp.xyz *= sp.w; gl_Position = sp; }\n';
  const done = new Set();
  root.traverse((o) => {
    for (const m of [].concat(o.material ?? [])) {
      if (done.has(m) || !m.isMeshStandardMaterial && !m.isMeshBasicMaterial && !m.isMeshLambertMaterial && !m.isMeshPhysicalMaterial) continue;
      done.add(m);
      const before = m.onBeforeCompile, key = m.customProgramCacheKey;
      m.onBeforeCompile = function (shader, renderer) { before?.call(this, shader, renderer); if (shader.vertexShader.includes('#include <project_vertex>')) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + SNAP); };
      m.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|wobble'; };
      m.needsUpdate = true;
    }
  });
}

// ---- the cast: figures, familiars and Lumina -----------------------------------------------------------------------------
async function gather(w) {
  const need = scene.cast.some((c) => c.look || c.avatar), man = need ? await loadMan({ base: './figure/' }) : null, out = new Map();
  const point = (p) => (typeof p === 'string' ? SEATS[p] ?? p : p);
  for (const c of scene.cast) {
    const at = point(c.at) ?? [0, 0];
    if (c.look || c.avatar) {
      const copy = clone(man.object), skeleton = copy.getObjectByProperty('isSkinnedMesh', true).skeleton, bones = {};
      copy.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; if (o.isBone && !bones[o.name]) bones[o.name] = o; });
      const avatar = c.avatar ? normalizeAvatar(c.avatar) : (PRESETS.find((p) => p.id === c.look) ?? PRESETS[0]).avatar;
      const body = makeBody(avatar, skeleton);
      copy.add(body.object);
      copy.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      w.root.add(copy);
      out.set(c.id, person(c, copy, bones, body, man, at));
    } else if (c.familiar) {
      const fam = makeFamiliar(c.familiar), holder = new THREE.Group();
      fam.object.scale.setScalar(c.scale ?? 1.25);
      holder.add(fam.object);
      w.root.add(holder);
      out.set(c.id, creature(c, holder, fam, at));
    } else if (c.lumina) {
      const y = w.ground(at[0], at[1]) + 0.015, face = c.face ? Math.atan2(c.face[0] - at[0], c.face[1] - at[1]) : 0;
      const her = await standIn({ at: V(at[0], y, at[1]), face, sun: V(...SUN).normalize(), sunColor: new THREE.Color(SUN_COLOR).multiplyScalar(1.7), sky: new THREE.Color(SKY).multiplyScalar(1.25), lamp: FIRE.clone().add(V(0, 0.5, 0)), lampColor: new THREE.Color('#ffa550').multiplyScalar(2.2) });
      w.root.add(her.object);
      out.set(c.id, { id: c.id, kind: 'lumina', pos: her.object.position, get yaw() { return her.object.rotation.y; }, speed: 0, high: 1.5, acts: (c.acts ?? []).map((a) => ({ ...a })), her,
        update(dt, t) {
          for (const a of this.acts) if (!a.done && t >= a.t) { a.done = true; her.act(a.do, a.for ?? 3); }
          // she speaks: `says` is [[from, to, 'word'], ...] in scene seconds, and her lips follow the letters
          const word = (c.says ?? []).find(([from, to]) => t >= from && t < to);
          her.caption(word ? word[2].replace(/[^a-z]/gi, '')[Math.floor(((t - word[0]) / (word[1] - word[0])) * word[2].replace(/[^a-z]/gi, '').length)] ?? '' : '');
          const eye = window.__place?.eye;
          if (eye && c.eyes !== 'away') her.lookAt(eye.at);
          her.update(dt);
        } });
    }
  }
  for (const a of out.values()) a.ground = (x, z) => w.ground(x, z);
  return out;

  /** One of the low-poly people, on the starter man's skeleton with his clips. */
  function person(c, copy, bones, body, man, at) {
    const mixer = new THREE.AnimationMixer(copy), speeds = { walk: ['Walk', man.motion.Walk?.speed || 1.4], jog: ['Jog', man.motion.Jog?.speed || 3], run: ['Run', man.motion.Run?.speed || 4.5] };
    const me = { id: c.id, kind: 'person', pos: V(at[0], w.ground(at[0], at[1]), at[1]), yaw: 0, speed: 0, high: 1.72, acts: (c.acts ?? []).map((a) => ({ ...a })), copy };
    const faceTo = (p) => { const [x, z] = Array.isArray(p) ? p : [out.get(p)?.pos.x ?? 0, out.get(p)?.pos.z ?? 0]; return Math.atan2(x - me.pos.x, z - me.pos.z); };
    me.yaw = c.face ? faceTo(point(c.face)) : 0;
    let action = null, playing = '', goal = null, wantYaw = me.yaw, sit = 0, sitTo = 0, wave = null, hop = null, cheer = null;
    const play = (name, fade = 0.3) => {
      if (playing === name || !man.clips[name]) return;
      const next = mixer.clipAction(man.clips[name]);
      next.reset().setLoop(THREE.LoopRepeat, Infinity).play();
      if (action) next.crossFadeFrom(action, fade, false);
      action = next; playing = name;
    };
    play('Idle', 0);
    mixer.update(((c.id.charCodeAt(0) * 37) % 100) / 40); // (so they don't all breathe in step)
    const qa = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), X = V(), a = V(), b = V();
    const bend = (bone, angle) => { X.set(1, 0, 0).applyQuaternion(copy.getWorldQuaternion(pq)).normalize(); qa.setFromAxisAngle(X, angle); bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq).invert(); bone.quaternion.copy(pq).multiply(qa).multiply(wq); bone.updateMatrixWorld(true); };
    const own = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), me.yaw);
    const aim = (n, child, dir, k) => { bones[n].getWorldPosition(a); bones[child].getWorldPosition(b); qa.setFromUnitVectors(b.sub(a).normalize(), dir.normalize()); bones[n].getWorldQuaternion(wq).premultiply(new THREE.Quaternion().slerp(qa, k)); bones[n].parent.getWorldQuaternion(pq).invert(); bones[n].quaternion.copy(pq.multiply(wq)); bones[n].updateMatrixWorld(true); };
    me.update = (dt, t) => {
      for (const act of me.acts) {
        if (act.done || t < act.t) continue;
        act.done = true;
        if (speeds[act.do]) { goal = { to: point(act.to), pace: act.do }; sitTo = 0; }
        else if (act.do === 'idle') { goal = null; play('Idle'); }
        else if (act.do === 'look') { goal = null; play('Idle_LookAround', 0.5); }
        else if (act.do === 'sit') { goal = null; sitTo = 1; if (act.t <= 0) sit = 1; play('Idle'); }
        else if (act.do === 'stand') sitTo = 0;
        else if (act.do === 'face') wantYaw = faceTo(point(act.to));
        else if (act.do === 'wave') wave = { t: 0, seconds: act.for ?? 2 };
        else if (act.do === 'jump') hop = { t: 0 };
        else if (act.do === 'cheer') cheer = { t: 0, seconds: act.for ?? 1.6 };
      }
      if (goal) {
        const dx = goal.to[0] - me.pos.x, dz = goal.to[1] - me.pos.z, far = Math.hypot(dx, dz), [clip, top] = speeds[goal.pace];
        // (she slows over the last steps, and the clip slows with her, so her feet keep to the ground)
        const want = far < 0.05 ? 0 : top * clamp(far / 0.7, 0.35, 1);
        me.speed += (want - me.speed) * Math.min(1, dt * 6);
        if (far < 0.05) { goal = null; play('Idle', 0.45); }
        else {
          wantYaw = Math.atan2(dx, dz);
          const step = Math.min(far, me.speed * dt);
          me.pos.x += (dx / far) * step; me.pos.z += (dz / far) * step;
          play(clip, 0.35);
          if (action) action.timeScale = clamp(me.speed / top, 0.4, 1.1);
        }
      } else me.speed += (0 - me.speed) * Math.min(1, dt * 6);
      me.yaw = wrap(me.yaw + wrap(wantYaw - me.yaw) * Math.min(1, dt * 5));
      sit += (sitTo - sit) * Math.min(1, dt * 3.5);
      let lift = 0;
      if (hop) { hop.t += dt; lift = Math.max(0, Math.sin((hop.t / 0.62) * Math.PI)) * 0.38; if (hop.t > 0.62) hop = null; }
      copy.position.set(me.pos.x, w.ground(me.pos.x, me.pos.z) - sit * 0.44 + lift, me.pos.z);
      copy.rotation.y = me.yaw;
      mixer.update(dt);
      copy.updateMatrixWorld(true);
      if (sit > 0.001) for (const s of ['l', 'r']) { bend(bones['thigh_' + s], -1.5 * sit); bend(bones['calf_' + s], 1.5 * sit); }
      if (wave) {
        wave.t += dt;
        const k = Math.min(ease(wave.t / 0.4), ease((wave.seconds - wave.t) / 0.5));
        aim('upperarm_r', 'lowerarm_r', own(-0.62, 0.62, 0.3), k);
        aim('lowerarm_r', 'hand_r', own(-0.12 + 0.34 * Math.sin(wave.t * 8.5), 1, 0.22), k);
        if (wave.t >= wave.seconds) wave = null;
      }
      if (cheer) {
        // both arms up and open, with a little bounce in the hands
        cheer.t += dt;
        const k = Math.min(ease(cheer.t / 0.3), ease((cheer.seconds - cheer.t) / 0.4)), up = 0.08 * Math.sin(cheer.t * 10);
        for (const [s, x] of [['r', -1], ['l', 1]]) { aim('upperarm_' + s, 'lowerarm_' + s, own(x * 0.7, 0.75, 0.15), k); aim('lowerarm_' + s, 'hand_' + s, own(x * (0.35 + up), 1, 0.1), k); }
        if (cheer.t >= cheer.seconds) cheer = null;
      }
      copy.updateMatrixWorld(true);
      body.update(dt);
    };
    return me;
  }

  /** A familiar: it stands where it is put, or keeps beside someone (`with`), trotting after them. */
  function creature(c, holder, fam, at) {
    const me = { id: c.id, kind: 'familiar', pos: V(at[0], 0, at[1]), yaw: 0, speed: 0, high: 0.4, calls: (c.calls ?? []).map((t) => ({ t })), holder };
    let placed = false, trot = 0;
    if (c.face) me.yaw = Math.atan2(c.face[0] - at[0], c.face[1] - at[1]);
    me.update = (dt, t) => {
      for (const k of me.calls) if (!k.done && t >= k.t) { k.done = true; fam.call(); }
      const who = c.with && out.get(c.with);
      let look = 0;
      if (who) {
        const y = who.yaw, side = c.side ?? 0.6, behind = c.behind ?? 0.25;
        const wx = who.pos.x - Math.sin(y) * behind - Math.cos(y) * side, wz = who.pos.z - Math.cos(y) * behind + Math.sin(y) * side;
        if (!placed) { me.pos.x = wx; me.pos.z = wz; me.yaw = y; placed = true; }
        const dx = wx - me.pos.x, dz = wz - me.pos.z, far = Math.hypot(dx, dz), go = far > (me.speed > 0.05 ? 0.1 : 0.4) ? Math.min(far * 2.8, 6) : 0;
        me.speed += (go - me.speed) * Math.min(1, dt * 6);
        if (far > 1e-3 && me.speed > 0.02) { const step = Math.min(far, me.speed * dt); me.pos.x += (dx / far) * step; me.pos.z += (dz / far) * step; me.yaw = wrap(me.yaw + wrap(Math.atan2(dx, dz) - me.yaw) * Math.min(1, dt * 9)); }
        else me.yaw = wrap(me.yaw + wrap(Math.atan2(who.pos.x - me.pos.x, who.pos.z - me.pos.z) - me.yaw) * Math.min(1, dt * 2));
        look = clamp(wrap(Math.atan2(who.pos.x - me.pos.x, who.pos.z - me.pos.z) - me.yaw), -0.9, 0.9);
      }
      trot += dt * 11;
      holder.position.set(me.pos.x, w.ground(me.pos.x, me.pos.z) + Math.abs(Math.sin(trot)) * 0.035 * Math.min(1, me.speed / 2), me.pos.z);
      holder.rotation.y = me.yaw;
      fam.update(dt, look);
    };
    return me;
  }
}

// ---- the director: the scene's clock, and where the camera is ----------------------------------------------------------------
function direct(w, people) {
  let T = T0, held = false;
  const list = [...people.values()];
  // (everyone settles into where they begin before the first frame is seen)
  for (const p of list) p.update(0, 0);
  const spot = (p, out) => {
    if (Array.isArray(p)) return out.set(p[0], p[1], p[2]);
    const who = people.get(p.actor), off = p.off ?? [0, 1.3, 0];
    return out.set((who?.pos.x ?? 0) + off[0], w.ground(who?.pos.x ?? 0, who?.pos.z ?? 0) + off[1], (who?.pos.z ?? 0) + off[2]);
  };
  const a = V(), b = V(), c = V(), d = V();
  function camera(t, eye, aspect) {
    const cam = scene.camera;
    let fov = 48;
    if (cam.orbit) {
      const o = cam.orbit, k = ease(clamp(t / scene.seconds)), ang = (lerp(o.from, o.to, k) * Math.PI) / 180;
      eye.to.set(...o.round);
      eye.at.set(o.round[0] + Math.sin(ang) * o.far, o.high + (o.lift ?? 0) * k, o.round[2] + Math.cos(ang) * o.far);
      fov = o.fov ?? 48;
    } else {
      const keys = cam.keys;
      let i = 0;
      while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
      const k0 = keys[i], k1 = keys[i + 1] ?? k0, u = k1 === k0 ? 0 : clamp((t - k0.t) / (k1.t - k0.t)), e = k1.ease === 'linear' ? u : ease(u);
      eye.at.lerpVectors(spot(k0.at, a), spot(k1.at, b), e);
      eye.to.lerpVectors(spot(k0.to, c), spot(k1.to, d), e);
      fov = lerp(k0.fov ?? 48, k1.fov ?? k0.fov ?? 48, e);
    }
    // a hand-held breath, so a still frame is never dead
    eye.at.x += Math.sin(t * 0.9) * 0.012; eye.at.y += Math.sin(t * 1.3 + 1) * 0.008;
    // (visit.js frames by `wide` and `tall`: this is the same picture given as top-to-bottom degrees)
    eye.tall = 1; eye.shift = 0;
    eye.wide = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(aspect, 1.78)) * 180) / Math.PI;
  }
  return {
    get T() { return T; },
    seek(t) { T = t; },
    update(dt) {
      // (when a film is being made, the scene waits at its first moment until the film's clock takes over, so its
      // seconds are the film's seconds: words and steps land where the film file says)
      if (window.__film && q.has('shot') && !window.__film.on) dt = 0;
      if (!held) T += dt;
      if (T >= scene.seconds) { if (once) { T = scene.seconds; held = true; } else { location.reload(); return; } }
      for (const p of list) p.update(held ? 0 : dt, T);
      const eye = window.__place?.eye;
      if (eye) camera(T, eye, innerWidth / innerHeight);
    },
  };
}

await visit({
  id: 'stage', name: 'The filming stage', short: 'the stage', painted: '../index.html', sit: 'Begin',
  hello: '', lines: ['Setting the scene', 'Lighting the lanterns'], background: '#8f7dab', fog: ['#8f7dab', 0.03], exposure: 1.1, finish: { warmth: 0.1, saturation: 1.12 }, build,
  views: { far: { at: [0.6, 1.6, 9], to: [0, 1.1, 0], wide: 60 }, path: { at: [0.6, 1.6, 9], to: [0, 1.1, 0], wide: 60 }, seat: { at: [0.6, 1.5, 6], to: [0, 1.0, 0], wide: 62 } },
  spots: () => [],
});
// (a scene is watched without the page's own buttons; ?shot also takes the veil and the corner lantern away)
document.body.classList.add('begun');
window.__place?.goTo('far', 0); // (the page's own glide in is not wanted: the scene has the camera)
window.__stage = { scene: sceneId, seconds: scene.seconds, scenes: Object.keys(SCENES), get T() { return director.T; }, seek: (t) => director.seek(t), cast };
setTimeout(() => (window.__stageReady = true), 700);
