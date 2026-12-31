import { roomRenderer } from '../lib/room-renderer.js';
import {graphics} from '../lib/graphics.js';
// The Wardrobe (world/wardrobe.html): a person dresses their own low-poly figure (avatar.js) on the starter man's
// skeleton, so it stands, looks about, walks, runs and jumps with his clips while they choose. Begin with one of the
// ready-made looks (avatar-kinds.js PRESETS), then change anything. Nothing is kept until "Keep this look"; it is kept
// with the character (ui/character-model.js: avatar, looks, walker, and the painted look kept in step).
//   wardrobe.html?preset=moon   begin from that ready-made look (not kept until pressed)
//   wardrobe.html?tab=hair      open on that part;   ?shot  no veil fade, window.__shotReady once the figure stands
import * as THREE from '../../vendor/three/three.module.js';
import { loadMan } from '../figure/man.js';
import { clone as cloneFigure } from '../../vendor/three/addons/utils/SkeletonUtils.js';
import { poser } from '../together/poses.js';
import { makeBody } from './avatar.js';
import * as K from './avatar-kinds.js';
import { calm } from './kit.js';

const $ = (id) => document.getElementById(id);
const G = window.GardenCharacter, P = window.GardenProfile;
const q = new URLSearchParams(location.search), shot = q.has('shot');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const ids = (xs) => xs.map((x) => x.id);

// ---- what is being dressed ---------------------------------------------------------------------------------------
let saved = G.read();
const keptAvatar = () => (saved.avatar ? K.normalizeAvatar(saved.avatar) : null);
const preset = K.PRESETS.find((p) => p.id === q.get('preset'));
let cur = K.normalizeAvatar(preset?.avatar || keptAvatar() || (G.exists() ? K.fromLook(saved.look) : K.PRESETS[0].avatar));
const history = [];
const walkBox = $('walk-self');
walkBox.checked = saved.avatar ? saved.walker === 'self' : true; // (someone dressing a figure for the first time most likely wants to walk as it)

// ---- colour names, for the swatches' labels -------------------------------------------------------------------------
function colourName(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  const tone = l > 0.85 ? 'pale' : l > 0.65 ? 'light' : l > 0.4 ? '' : l > 0.2 ? 'deep' : 'dark';
  if (s < 0.14) return l > 0.85 ? 'white' : l > 0.7 ? 'cream' : l < 0.12 ? 'black' : `${tone} grey`.trim();
  const hues = [[12, 'red'], [25, 'coral'], [40, 'brown-orange'], [52, 'gold'], [70, 'olive'], [150, 'green'], [178, 'sea green'], [200, 'teal'], [235, 'blue'], [262, 'indigo'], [290, 'violet'], [330, 'plum'], [350, 'rose'], [361, 'red']];
  let word = hues.find(([to]) => h < to)[1];
  if (word === 'brown-orange') word = l < 0.5 ? 'brown' : 'amber';
  if (word === 'coral' && l < 0.45) word = 'russet';
  return `${tone} ${word}`.trim();
}

// ---- the stage ---------------------------------------------------------------------------------------------------
const canvas = $('view'), stage = canvas.parentElement;
const renderer = roomRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: shot }, '../character.html', 'Open my painted character');
renderer.setPixelRatio(graphics.sharp());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
scene.add(new THREE.HemisphereLight(0xffe6bf, 0x3a4a2a, 1.15));
const key = new THREE.DirectionalLight(0xfff0d4, 2.0); key.position.set(2.5, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 2.4, bottom: -0.4, near: 1, far: 14 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.014;
scene.add(key);
const rim = new THREE.DirectionalLight(0xffb46a, 0.85); rim.position.set(-4, 3, -3); scene.add(rim);
const fill = new THREE.DirectionalLight(0xbfd8ff, 0.3); fill.position.set(-3, 2, 4); scene.add(fill);
const kind = new THREE.DirectionalLight(0xffeedd, 0.2); kind.position.set(-1.3, 2.1, 4); scene.add(kind); // (a soft light from the front, brighter when you look closely at the face)

// a mossy stone to stand on, a few flowers at its foot and motes drifting up
const props = new THREE.Group(); scene.add(props);
{
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.86, 0.16, 9), new THREE.MeshStandardMaterial({ color: 0x7d7564, roughness: 0.95, flatShading: true }));
  stone.position.y = -0.09; stone.receiveShadow = true; props.add(stone);
  const moss = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.73, 0.03, 9), new THREE.MeshStandardMaterial({ color: 0x5f7a3a, roughness: 1, flatShading: true }));
  moss.position.y = -0.005; moss.receiveShadow = true; props.add(moss);
  const petal = new THREE.MeshStandardMaterial({ color: 0xc9a2e6, roughness: 0.8, flatShading: true }), heart = new THREE.MeshStandardMaterial({ color: 0xf4d36b, emissive: 0x6a4a10, flatShading: true }), leaf = new THREE.MeshStandardMaterial({ color: 0x6b8a3e, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39 + 0.4, r = 0.95 + (i % 3) * 0.12, f = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.16 + (i % 2) * 0.06, 4), leaf); stem.position.y = 0.08; f.add(stem);
    const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), i % 3 ? petal : heart); bloom.position.y = 0.17 + (i % 2) * 0.06; bloom.scale.y = 0.6; f.add(bloom);
    f.position.set(Math.sin(a) * r, -0.17, Math.cos(a) * r - 0.1); props.add(f);
  }
}
const motes = (() => {
  const n = 46, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 3; pos[i * 3 + 1] = Math.random() * 2.4; pos[i * 3 + 2] = (Math.random() - 0.5) * 2 - 0.4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = el('canvas', { width: 32, height: 32 }), x = c.getContext('2d'), grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,240,200,1)'); grad.addColorStop(0.4, 'rgba(255,214,140,.5)'); grad.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = grad; x.fillRect(0, 0, 32, 32);
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(m); return m;
})();

// ---- the figure --------------------------------------------------------------------------------------------------
const bar = $('loading-bar');
const man = await loadMan({ base: './figure/', onProgress: (p) => { bar.style.width = `${Math.round(p * 92)}%`; } }).catch((e) => {
  $('loading-line').innerHTML = 'The wardrobe wouldn’t open here. <a href="../character.html" style="color:#fbe7b4">Dress your painted character instead</a>.';
  throw e;
});
for (const m of man.meshes) m.visible = false;
const doll = cloneFigure(man.object), dollBones = doll.getObjectByProperty('isSkinnedMesh', true).skeleton; // (a second one, whom the little pictures are taken of)
scene.add(man.object);
const skeleton = man.meshes[0].skeleton;
const mixer = new THREE.AnimationMixer(man.object);
let body = null, dirtyBody = true;
function rebuild() {
  const next = makeBody(cur, skeleton);
  man.object.add(next.object);
  body?.dispose(); body = next; dirtyBody = false;
}
rebuild();

// what they do: the clips play in place, and Jump runs its three parts then goes back to what was playing
let action = null, pose = 'Idle', jumping = false;
function play(name, fade = 0.35, once = false) {
  const clip = man.clips[name]; if (!clip) return null;
  const next = mixer.clipAction(clip);
  next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = once;
  if (action && action !== next) next.crossFadeFrom(action, fade, false);
  next.play(); action = next; return next;
}
// a wave or a bow is laid over whatever they are doing (together/poses.js, the same ones friends see)
const moves = poser(man.object, Object.fromEntries(skeleton.bones.map((b) => [b.name, b])));
let gesture = null;
function setPose(name) {
  if (name === 'jump') { jump(); return; }
  if (name === 'wave' || name === 'bow') { gesture = { name, t: 0, dur: 2.6 }; return; }
  pose = name; jumping = false; play(name);
  for (const b of document.querySelectorAll('[data-pose]')) b.setAttribute('aria-pressed', String(b.dataset.pose === name));
}
function jump() {
  if (jumping) return; jumping = true;
  const steps = [['Jump_Start', 0.15], ['Jump_Loop', 0.1], ['Jump_Land', 0.1]];
  let i = 0;
  const next = () => {
    if (!jumping) return;
    if (i >= steps.length) { jumping = false; play(pose, 0.3); return; }
    const [n, f] = steps[i++], a = play(n, f, n !== 'Jump_Loop');
    if (!a) { next(); return; }
    if (n === 'Jump_Loop') setTimeout(next, 260); else wait(a, next);
  };
  next();
}
function wait(a, then) { const on = (e) => { if (e.action === a) { mixer.removeEventListener('finished', on); then(); } }; mixer.addEventListener('finished', on); }
play('Idle', 0);

// turning and how near: drag to turn (it keeps turning a little after you let go); the wheel, or the buttons, go nearer
let yaw = 0.42, spin = 0, near = 0, nearTo = 0, nearPicked = false, dragging = null;
canvas.addEventListener('pointerdown', (e) => { dragging = { x: e.clientX, id: e.pointerId, t: performance.now() }; canvas.setPointerCapture(e.pointerId); spin = 0; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== dragging.id) return;
  const dx = e.clientX - dragging.x, now = performance.now(), dt = Math.max(1, now - dragging.t);
  yaw += dx * 0.012; spin = (dx * 0.012) / (dt / 1000); dragging.x = e.clientX; dragging.t = now;
});
const letGo = () => { if (dragging && performance.now() - dragging.t > 80) spin = 0; dragging = null; };
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); nearTo = Math.min(1, Math.max(0, nearTo - e.deltaY * 0.0015)); nearPicked = true; markView(); }, { passive: false });
canvas.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') yaw -= 0.3; if (e.key === 'ArrowRight') yaw += 0.3; });
canvas.tabIndex = 0;
let turnTo = null;
$('turn-round').addEventListener('click', () => { turnTo = yaw + Math.PI; });
function markView() { for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === 'face' ? nearTo > 0.5 : nearTo <= 0.5)); }
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { nearTo = b.dataset.view === 'face' ? 1 : 0; nearPicked = true; markView(); });
for (const b of document.querySelectorAll('[data-pose]')) b.addEventListener('click', () => setPose(b.dataset.pose));

// the camera keeps the figure in the clear space between the title at the top and the buttons at the bottom
const look = new THREE.Vector3();
function frameCamera() {
  const h = stage.clientHeight, top = stage.querySelector('.wd-top').offsetHeight + 6, foot = stage.querySelector('.stage-foot').offsetHeight + 4;
  const t = near * near * (3 - 2 * near), tall = THREE.MathUtils.lerp(2.3, 0.6, t), mid = THREE.MathUtils.lerp(0.95, 1.7, t), wide = THREE.MathUtils.lerp(1.5, 0.48, t);
  const free = Math.max(0.35, (h - top - foot) / h), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(tall / 2 / (tan * free), wide / 2 / (tan * camera.aspect));
  const lift = ((top - foot) / 2 / h) * 2 * dist * tan;
  camera.position.set(0, mid + lift + THREE.MathUtils.lerp(0.25, 0.04, t), dist);
  look.set(0, mid + lift, 0); camera.lookAt(look); kind.intensity = THREE.MathUtils.lerp(0.25, 1, t); key.shadow.intensity = THREE.MathUtils.lerp(1, 0.4, t);   // (and what is worn on the head throws only a faint shade over it)
}
function size() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setPixelRatio(graphics.sharp(w,h));
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
new ResizeObserver(size).observe(stage); size();

// ---- pictures of a figure: the ready-made cards, every choice as it would look on you, the kept looks, the profile picture
// They are taken of a second figure that stands still somewhere else, so the one on the stand is never disturbed.
const rt = new THREE.WebGLRenderTarget(16, 16, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
const snapCam = new THREE.PerspectiveCamera(26, 1, 0.05, 20), booth = new THREE.Scene();
booth.add(doll, new THREE.HemisphereLight(0xffeacb, 0x4a5236, 1.45));
for (const [c, k, x, y, z] of [[0xfff0d4, 2.1, 2.2, 3.4, 4], [0xffb46a, 0.9, -4, 3, -3], [0xbfd8ff, 0.4, -3, 2, 4]]) { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); booth.add(l); }
{ const still = new THREE.AnimationMixer(doll); still.clipAction(man.clips.Idle).play(); still.update(0.4); }
// [width, height, how it is turned, how wide the view is, the camera's height and distance, the height it looks at, across]
const SHOTS = {
  card: [320, 400, 0.4, 26, 1.5, 3.4, 1.31], portrait: [256, 256, 0.28, 20, 1.68, 1.75, 1.66], face: [168, 168, 0.2, 18, 1.72, 1.18, 1.722], hair: [168, 168, 0.62, 21, 1.74, 1.55, 1.715], hat: [168, 168, 0.4, 22, 1.78, 1.85, 1.77],
  ear: [168, 168, 1.05, 14, 1.72, 1.1, 1.735], whole: [168, 210, 0.4, 25, 1.1, 4.5, 0.93], hand: [168, 168, 0.5, 26, 1.2, 2.9, 1.06], back: [168, 168, 2.55, 26, 1.35, 3.1, 1.15], outfit: [240, 300, 0.4, 25, 1.1, 4.5, 0.93],
};
/** A picture of a figure wearing `avatar`: one of SHOTS. */
function snapshot(avatar, kind = 'card') {
  const [w, h, turned, fov, y, away, at] = SHOTS[kind];
  rt.setSize(w, h);
  const b = makeBody(avatar, dollBones, { fine: kind === 'portrait' || kind === 'card' ? 1 : 0.6 });
  doll.add(b.object); doll.rotation.y = turned; booth.updateMatrixWorld(true); b.update(0); booth.updateMatrixWorld(true);
  snapCam.aspect = w / h; snapCam.fov = fov; snapCam.position.set(0, y, away); snapCam.lookAt(0, at, 0); snapCam.updateProjectionMatrix();
  const was = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(booth, snapCam); renderer.setRenderTarget(null); renderer.setClearAlpha(was);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  b.dispose();
  // upside down and with its colour multiplied through where it is see-through: turn it the right way and undo that
  const img = new ImageData(w, h);
  for (let y = 0; y < h; y++) {
    const from = (h - 1 - y) * w * 4, to = y * w * 4;
    for (let i = 0; i < w * 4; i += 4) {
      const a = px[from + i + 3], k = a && a < 255 ? 255 / a : 1;
      img.data[to + i] = Math.min(255, px[from + i] * k); img.data[to + i + 1] = Math.min(255, px[from + i + 1] * k); img.data[to + i + 2] = Math.min(255, px[from + i + 2] * k); img.data[to + i + 3] = a;
    }
  }
  const raw = el('canvas', { width: w, height: h }); raw.getContext('2d').putImageData(img, 0, 0);
  if (kind !== 'card' && kind !== 'portrait') return raw;   // (a choice's picture lies on the tile's own ground)
  const out = el('canvas', { width: w / 2, height: h / 2 }), x = out.getContext('2d'), W = w / 2, H = h / 2;
  const glow = avatar.glow || '#f4c96b', bg = x.createRadialGradient(W / 2, H * 0.36, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75);
  bg.addColorStop(0, glow); bg.addColorStop(0.38, mixHex(glow, '#1d3a2c', 0.55)); bg.addColorStop(1, '#0b1712');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,246,216,.7)';
  for (const [sx, sy, r] of [[0.12, 0.14, 1.2], [0.86, 0.2, 1.6], [0.2, 0.62, 1], [0.84, 0.58, 1.3], [0.5, 0.06, 1]]) { x.beginPath(); x.arc(sx * W, sy * H, r, 0, 7); x.fill(); }
  x.imageSmoothingQuality = 'high'; x.drawImage(raw, 0, 0, W, H);
  return out;
}
function mixHex(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
/** The profile picture: a small square, small enough for a room to carry (GardenProfile.PHOTO_MAX). */
function portraitURL() {
  const c = snapshot(cur, 'portrait'), small = el('canvas', { width: 112, height: 112 }), x = small.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, 112, 112);
  for (const qy of [0.86, 0.78, 0.7, 0.6]) {
    let url = small.toDataURL('image/webp', qy);
    if (!url.startsWith('data:image/webp')) url = small.toDataURL('image/jpeg', qy);
    if (url.length <= (P?.PHOTO_MAX || 15000)) return url;
  }
  return '';
}
const pics = new Map(); // avatar (as JSON) -> picture URL
function picOf(avatar) {
  const k = JSON.stringify(avatar);
  if (!pics.has(k)) pics.set(k, snapshot(avatar, 'card').toDataURL('image/webp', 0.86));
  return pics.get(k);
}

// ---- the panel -----------------------------------------------------------------------------------------------------
const TABS = [['begin', 'Begin', 0], ['body', 'Body', 0], ['face', 'Face', 1], ['hair', 'Hair', 0.62], ['clothes', 'Clothes', 0], ['extras', 'Extras', 0], ['kept', 'Kept', 0]];
const panes = {}, tabs = {};
const control = []; // every chip, swatch and toggle, to show which choice is on
function group(title, ...kids) { return el('div', { className: 'group' }, el('h3', { textContent: title }), ...kids); }
function chips(k, list, label) {
  const box = el('div', { className: 'chips', role: 'group' }); box.setAttribute('aria-label', label);
  for (const o of list) {
    const b = el('button', { type: 'button', className: 'chip', textContent: o.name });
    b.addEventListener('click', () => set({ [k]: o.id }));
    control.push(() => b.setAttribute('aria-pressed', String(cur[k] === o.id)));
    box.append(b);
  }
  return box;
}
/**
 * One of several, each shown on your own figure as it would look. kind: how it is photographed (SHOTS); more: what else
 * is changed for the picture (a hat off, so the hair can be seen). The pictures are taken a few at a time, only of
 * what is on the screen, and taken again when something else about the figure has changed (develop(), below).
 */
const tiles = [];
const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) { const t = tiles.find((x) => x.el === e.target); if (t) t.near = e.isIntersecting; } }, { root: $('panes'), rootMargin: '120px' }) : null;
function tile(b, pic, kind, make) { const t = { el: b, pic, kind, make, near: !seen, key: '' }; tiles.push(t); seen?.observe(b); }
function pictures(k, list, label, kind, more = {}) {
  const box = el('div', { className: 'tiles' + (kind === 'whole' ? ' tall' : ''), role: 'group' }); box.setAttribute('aria-label', label);
  for (const o of list) {
    const pic = el('span', { className: 'pic' }), b = el('button', { type: 'button', className: 'tile' }, pic, el('span', { className: 'name', textContent: o.name }));
    b.addEventListener('click', () => set({ [k]: o.id }));
    control.push(() => b.setAttribute('aria-pressed', String(cur[k] === o.id)));
    tile(b, pic, kind, () => ({ ...cur, ...more, [k]: o.id }));
    box.append(b);
  }
  return box;
}
/** Takes the next picture that is wanted. True when it took one. */
function develop() {
  for (const t of tiles) {
    if (!t.near || t.el.offsetParent === null) continue;
    const a = K.normalizeAvatar(t.make()), k = JSON.stringify(a);
    if (t.key === k) continue;
    t.key = k;
    const c = snapshot(a, t.kind); c.setAttribute('aria-hidden', 'true'); t.pic.replaceChildren(c);
    return true;
  }
  return false;
}
/** A little button that changes only what is on this tab. */
function shuffle(text, change) { const b = el('button', { type: 'button', className: 'chip', textContent: text }); b.addEventListener('click', () => { const a = surpriseMe(); set(Object.fromEntries(change.map((k) => [k, a[k]]))); }); return el('div', { className: 'begin-row' }, b); }
function colours(k, list, label, { none = '' } = {}) {
  const box = el('div', { className: 'swatches', role: 'group' }); box.setAttribute('aria-label', label);
  const all = none ? ['', ...list] : list;
  for (const c of all) {
    const b = el('button', { type: 'button', className: 'swatch' + (c ? '' : ' none'), title: c ? colourName(c) : none });
    b.setAttribute('aria-label', c ? `${label}: ${colourName(c)}` : `${label}: ${none}`);
    if (c) b.style.setProperty('--c', c);
    b.addEventListener('click', () => set({ [k]: c }));
    control.push(() => b.setAttribute('aria-pressed', String(cur[k] === c)));
    box.append(b);
  }
  // any other colour
  const any = el('label', { className: 'any', title: 'Any colour' }), input = el('input', { type: 'color' });
  input.setAttribute('aria-label', `${label}: any colour`);
  input.addEventListener('input', () => set({ [k]: input.value }, false));
  input.addEventListener('change', () => set({ [k]: input.value }));
  any.append(input); box.append(any);
  control.push(() => { const v = cur[k], other = !!v && !list.includes(v); any.classList.toggle('on', other); if (other) any.style.setProperty('--c', v); if (v) input.value = v; });
  return box;
}
function toggle(k, text) {
  const input = el('input', { type: 'checkbox' });
  input.addEventListener('change', () => set({ [k]: input.checked }));
  control.push(() => { input.checked = !!cur[k]; });
  return el('label', { className: 'toggle' }, input, el('span', { textContent: text }));
}
function pane(id, ...kids) { const p = el('div', { className: 'pane', id: 'pane-' + id, role: 'tabpanel', hidden: true }, ...kids); p.setAttribute('aria-labelledby', 'tab-' + id); return p; }

// Begin: the ready-made people
const presetCards = el('div', { className: 'cards' });
const presetPics = [];
for (const p of K.PRESETS) {
  const pic = el('span', { className: 'pic' }), b = el('button', { type: 'button', className: 'card' }, pic, el('span', { textContent: p.name }));
  b.addEventListener('click', () => set({ ...p.avatar }));
  control.push(() => b.setAttribute('aria-pressed', String(same(cur, p.avatar))));
  presetCards.append(b); presetPics.push([pic, p.avatar]);
}
const surprise = el('button', { type: 'button', className: 'chip', textContent: 'Surprise me' });
surprise.addEventListener('click', () => set(surpriseMe()));
const fromPortrait = el('button', { type: 'button', className: 'chip', textContent: 'From my painted portrait', hidden: !G.exists() });
fromPortrait.addEventListener('click', () => set(K.fromLook(G.read().look)));
panes.begin = pane('begin',
  el('p', { className: 'soft', textContent: 'Each is dressed for a place in the Garden. Choose one, then make it yours.' }),
  presetCards, el('div', { className: 'begin-row' }, surprise, fromPortrait));

const bare = { hat: 'none', held: 'none', back: 'none', scarf: '' }, brow = { ...bare, glasses: false };
panes.body = pane('body',
  group('Build', pictures('build', K.BUILDS, 'Build', 'whole', { held: 'none', back: 'none' })),
  group('Chest', chips('chest', K.CHESTS, 'Chest')),
  group('Skin', colours('skin', K.SKINS, 'Skin')),
  group('Ears', pictures('ears', K.EARS, 'Ears', 'ear', { ...bare, hair: 'cropped' })));

panes.face = pane('face',
  shuffle('Surprise me with a face', ['face', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'lips', 'marks']),
  group('Face', pictures('face', K.FACES, 'Face shape', 'face', bare)),
  group('Eyes', pictures('eyes', K.EYES, 'Eyes', 'face', brow)),
  group('Eye colour', colours('eyeColor', K.EYE_COLORS, 'Eye colour')),
  group('Brows', pictures('brows', K.BROWS, 'Brows', 'face', brow)),
  group('Nose', pictures('nose', K.NOSES, 'Nose', 'face', brow)),
  group('Mouth', pictures('mouth', K.MOUTHS, 'Mouth', 'face', brow)),
  group('Lips', pictures('lips', K.LIPS, 'Lips', 'face', brow)),
  group('Lip colour', colours('lipColor', K.LIP_COLORS, 'Lip colour', { none: 'Their own' })),
  group('Marks', pictures('marks', K.MARKS, 'Marks on the face', 'face', brow)),
  group('Beard', pictures('beard', K.BEARDS, 'Beard', 'face', brow)),
  group('Glasses', toggle('glasses', 'Round glasses')));

panes.hair = pane('hair',
  shuffle('Surprise me with hair', ['hair', 'hairColor', 'tips', 'flowers']),
  group('Style', pictures('hair', K.HAIR, 'Hair style', 'hair', bare)),
  group('Colour', colours('hairColor', K.HAIR_COLORS, 'Hair colour')),
  group('Tips', colours('tips', [...K.HAIR_COLORS.slice(0, 4), '#e8c35a', '#ffb3c8', '#9fd0e8', '#b6e0a0', '#c3a3e8'], 'Coloured tips', { none: 'No tips' })),
  group('Flowers', toggle('flowers', 'Little flowers tucked in')));

const outfitLine = el('p', { className: 'outfit-line' });
const outfitCards = el('div', { className: 'cards outfits' });
for (const o of K.OUTFITS) {
  const pic = el('span', { className: 'pic' });
  const b = el('button', { type: 'button', className: 'card outfit' }, pic, el('b', { textContent: o.name }), el('small', { textContent: placeName(o.place) }));
  b.addEventListener('click', () => set({ outfit: o.id, ...K.outfitDefaults(o) }));
  control.push(() => b.setAttribute('aria-pressed', String(cur.outfit === o.id)));
  tile(b, pic, 'outfit', () => ({ ...cur, scarf: '', hat: 'none', held: 'none', back: 'none', outfit: o.id, ...K.outfitDefaults(o) }));
  outfitCards.append(b);
}
const setChips = el('div', { className: 'chips', role: 'group' }); setChips.setAttribute('aria-label', 'Colours that go together');
for (const c of K.COLOUR_SETS) {
  const [main, second, trim] = c.colors, b = el('button', { type: 'button', className: 'chip set' }, el('span', { className: 'dots' }, ...c.colors.map((x) => { const i = el('i'); i.style.background = x; return i; })), c.name);
  b.addEventListener('click', () => set({ main, second, trim }));
  control.push(() => b.setAttribute('aria-pressed', String(cur.main === main && cur.second === second && cur.trim === trim)));
  setChips.append(b);
}
control.push(() => { outfitLine.textContent = K.OUTFITS.find((o) => o.id === cur.outfit)?.line || ''; });
panes.clothes = pane('clothes',
  group('Outfit', outfitCards, outfitLine),
  group('Colours that go together', setChips),
  group('Main colour', colours('main', K.CLOTH, 'Main colour')),
  group('Second colour', colours('second', K.CLOTH, 'Second colour')),
  group('Trim', colours('trim', K.CLOTH, 'Trim colour')),
  group('Stitched along the edges', chips('pattern', K.PATTERNS, 'Stitched pattern')));

panes.extras = pane('extras',
  group('On the head', pictures('hat', K.HATS, 'On the head', 'hat', { back: 'none' })),
  group('Earrings', pictures('earrings', K.EARRINGS, 'Earrings', 'ear', { ...bare, hair: 'bun' })),
  group('In hand', pictures('held', K.HELD, 'In hand', 'hand', { back: 'none' })),
  group('On the back', pictures('back', K.BACKS, 'On the back', 'back', { held: 'none' })),
  group('Scarf', colours('scarf', K.CLOTH, 'Scarf', { none: 'No scarf' })),
  group('Glow', el('p', { className: 'soft', textContent: 'The light of a lantern, a crystal or a crown.' }), colours('glow', K.GLOWS, 'Glow')));

// Kept looks: up to eight, for different days
const keptList = el('ul', { className: 'kept' }), keptName = el('input', { type: 'text', maxLength: 30, placeholder: 'A name for this look' });
keptName.setAttribute('aria-label', 'A name for this look');
const keepCopy = el('button', { type: 'button', className: 'chip', textContent: 'Keep a copy here' });
const keptNote = el('p', { className: 'soft' });
keepCopy.addEventListener('click', () => {
  const looks = G.read().looks;
  if (looks.length >= G.MAX_LOOKS) return;
  const name = keptName.value.trim() || K.OUTFITS.find((o) => o.id === cur.outfit)?.name || 'My look';
  const done = G.write({ looks: [...looks, { name, avatar: cur }] });
  if (!done) { say('This browser couldn’t keep it. It may be out of room, or in a private window.'); return; }
  saved = done; keptName.value = ''; showKept(); say(`Kept “${name}” among your looks.`);
});
panes.kept = pane('kept',
  el('p', { className: 'soft', textContent: 'Keep up to eight looks here, for different days. Wearing one puts it on the stand; press Keep this look to walk in it.' }),
  el('div', { className: 'name-row' }, keptName, keepCopy), keptNote, keptList);
let letGoOf = null;
function showKept() {
  const looks = saved.looks;
  keepCopy.disabled = looks.length >= G.MAX_LOOKS;
  keptNote.textContent = looks.length >= G.MAX_LOOKS ? 'All eight places are full. Let one go to keep another.' : looks.length ? '' : 'Nothing kept here yet.';
  keptList.replaceChildren(...looks.map((l, i) => {
    const a = K.normalizeAvatar(l.avatar), pic = el('span', { className: 'pic' });
    const wear = el('button', { type: 'button', className: 'chip', textContent: 'Wear' }), go = el('button', { type: 'button', className: 'chip', textContent: 'Let go' });
    wear.setAttribute('aria-label', `Wear ${l.name}`); go.setAttribute('aria-label', `Let go of ${l.name}`);
    wear.addEventListener('click', () => set(a));
    go.addEventListener('click', () => {
      const rest = saved.looks.filter((_, j) => j !== i), done = G.write({ looks: rest });
      if (!done) return; saved = done; letGoOf = { at: i, look: l }; showKept();
      const back = el('button', { type: 'button', className: 'chip', textContent: 'Bring it back' });
      back.addEventListener('click', () => { if (!letGoOf) return; const ls = [...saved.looks]; ls.splice(letGoOf.at, 0, letGoOf.look); const d = G.write({ looks: ls.slice(0, G.MAX_LOOKS) }); if (d) saved = d; letGoOf = null; showKept(); say(''); });
      say(`Let go of “${l.name}”. `, back);
    });
    requestAnimationFrame(() => { pic.style.backgroundImage = `url(${picOf(a)})`; });
    return el('li', {}, pic, el('b', { textContent: l.name }), el('span', { className: 'row' }, wear, go));
  }));
}

function placeName(id) {
  return { grove: 'The grove', tending: 'Daily Tending', moon: 'The moon garden', sun: 'The sun garden', water: 'The water garden', intuition: 'The observatory', crypt: 'The crypt', library: 'The library', oracle: 'The oracle', atlas: 'The Atlas', labyrinth: 'The labyrinth', pool: 'The pool', self: 'Your own plot', fairy: 'The fairy house' }[id] || '';
}

// the tabs
const tabBar = $('tabs'), paneBox = $('panes');
for (const [id, name] of TABS) {
  const t = el('button', { type: 'button', className: 'tab', id: 'tab-' + id, role: 'tab', textContent: name });
  t.setAttribute('aria-controls', 'pane-' + id); t.addEventListener('click', () => openTab(id));
  t.addEventListener('keydown', (e) => {
    const i = TABS.findIndex(([x]) => x === id), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return; e.preventDefault(); const n = TABS[(i + d + TABS.length) % TABS.length][0]; openTab(n); tabs[n].focus();
  });
  tabs[id] = t; tabBar.append(t); paneBox.append(panes[id]);
}
function openTab(id) {
  for (const [x, , view] of TABS) {
    const on = x === id; tabs[x].setAttribute('aria-selected', String(on)); tabs[x].tabIndex = on ? 0 : -1; panes[x].hidden = !on;
    if (on && !nearPicked) { nearTo = view; markView(); }
  }
  nearPicked = false; paneBox.scrollTop = 0;
  if (id === 'kept') showKept();
}

// ---- changing, keeping ------------------------------------------------------------------------------------------
let changedAt = 0; // (when the figure last changed: the little pictures wait until it has been still a moment)
let dragFrom = null; // (the figure as it was when a colour began to be dragged)
/** Changes the figure. record: false while a colour is still being dragged (one step back undoes the whole drag). */
function set(change, record = true) {
  const next = K.normalizeAvatar({ ...cur, ...change });
  if (!record) dragFrom ??= cur;
  if (same(next, cur) && !(record && dragFrom)) return;
  if (record) { const from = dragFrom ?? cur; dragFrom = null; if (!same(from, next)) { history.push(from); if (history.length > 40) history.shift(); } }
  cur = next; dirtyBody = true; changedAt = performance.now(); refresh();
}
$('step-back').addEventListener('click', () => { if (!history.length) return; cur = history.pop(); dragFrom = null; dirtyBody = true; changedAt = performance.now(); refresh(); });
function refresh() {
  for (const f of control) f();
  $('step-back').disabled = !history.length;
  const kept = keptAvatar(), changed = !kept || !same(cur, kept) || walkBox.checked !== (saved.walker === 'self');
  const keep = $('keep'); keep.disabled = !changed; keep.textContent = changed ? 'Keep this look' : 'Kept';
  $('go-back').hidden = !kept || same(cur, kept);
  $('as-picture').hidden = !P?.joined?.();
}
walkBox.addEventListener('change', refresh);
function say(text, ...more) { $('status').replaceChildren(text, ...more); }
$('keep').addEventListener('click', () => {
  const done = G.write({ avatar: cur, look: { ...G.read().look, ...K.toLook(cur) }, walker: walkBox.checked ? 'self' : 'lumina' });
  if (!done) { say('This browser couldn’t keep it. It may be out of room, or in a private window.'); return; }
  saved = done; refresh();
  say(walkBox.checked ? 'Kept, in this browser. You’ll walk the 3D Garden as this figure.' : 'Kept, in this browser. You’ll walk the 3D Garden with Lumina; your figure waits here.');
});
$('go-back').addEventListener('click', () => { const k = keptAvatar(); if (k) set(k); });
$('as-picture').addEventListener('click', () => {
  if (dirtyBody) rebuild();
  const photo = portraitURL();
  if (!photo) { say('That picture couldn’t be made small enough here.'); return; }
  try { P.update({ pic: 'photo', photo }); } catch (e) { say(e?.message || 'Your profile couldn’t be changed here.'); return; }
  const img = el('img', { src: photo, alt: '', width: 40, height: 40 }); img.style.cssText = 'border-radius:50%;vertical-align:middle;margin-right:8px;border:1px solid #e9c983';
  say(img, 'This face is now your picture in Garden Chat and when you walk together.');
});
addEventListener('beforeunload', (e) => { const k = keptAvatar(); if (k ? !same(cur, k) : history.length) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('garden-character', () => { saved = G.read(); refresh(); });

function surpriseMe() {
  const o = pick(K.OUTFITS), not = (xs, ...no) => ids(xs).filter((x) => !no.includes(x)), chance = (p) => Math.random() < p;
  const a = { ...K.DEFAULT_AVATAR, hat: 'none', held: 'none', back: 'none', ...K.outfitDefaults(o), outfit: o.id };
  Object.assign(a, {
    build: pick(ids(K.BUILDS)), chest: pick(ids(K.CHESTS)), skin: chance(0.85) ? pick(K.SKINS.slice(0, 8)) : pick(K.SKINS.slice(8)),
    ears: chance(0.7) ? 'round' : pick(ids(K.EARS)), face: pick(ids(K.FACES)), eyes: pick(ids(K.EYES)), eyeColor: pick(K.EYE_COLORS), brows: pick(not(K.BROWS, 'none')),
    nose: pick(ids(K.NOSES)), lips: pick(ids(K.LIPS)), lipColor: chance(0.25) ? pick(K.LIP_COLORS) : '', earrings: chance(0.6) ? 'none' : pick(not(K.EARRINGS, 'none')), pattern: chance(0.75) ? 'own' : pick(not(K.PATTERNS, 'own')),
    mouth: pick(ids(K.MOUTHS)), marks: chance(0.5) ? 'none' : pick(not(K.MARKS, 'none')), beard: chance(0.65) ? 'none' : pick(not(K.BEARDS, 'none')),
    hair: pick(ids(K.HAIR)), hairColor: pick(K.HAIR_COLORS), tips: chance(0.2) ? pick(K.HAIR_COLORS) : '', glasses: chance(0.18), flowers: chance(0.2), glow: pick(K.GLOWS),
  });
  if (chance(0.45)) [a.main, a.second, a.trim] = pick(K.COLOUR_SETS).colors;
  if (!o.hat && chance(0.35)) a.hat = pick(not(K.HATS, 'none'));
  if (!o.held && chance(0.4)) a.held = pick(not(K.HELD, 'none'));
  if (!o.back && chance(0.3)) a.back = pick(not(K.BACKS, 'none'));
  if (chance(0.25)) a.scarf = pick(K.CLOTH);
  return a;
}

openTab(TABS.some(([x]) => x === q.get('tab')) ? q.get('tab') : 'begin');
refresh(); markView();

// ---- every frame ---------------------------------------------------------------------------------------------------
const clock = new THREE.Clock();
let first = true, cardsMade = 0, lastTaken = 0;
function frame(now=performance.now()) {
  graphics.tick(now);
  if (graphics.paused) {clock.getDelta();requestAnimationFrame(frame);return}
  const dt = Math.min(0.05, clock.getDelta());
  if (dirtyBody) rebuild();
  mixer.update(dt);
  if (!dragging) { yaw += spin * dt; spin *= Math.pow(0.04, dt); if (Math.abs(spin) < 0.02) spin = 0; }
  if (turnTo !== null) { const d = turnTo - yaw; yaw += d * Math.min(1, dt * 5); if (Math.abs(d) < 0.005) { yaw = turnTo; turnTo = null; } }
  man.object.rotation.y = yaw;
  near += (nearTo - near) * Math.min(1, dt * (calm ? 30 : 4));
  if (gesture) { gesture.t += dt; const e = Math.min(1, gesture.t / 0.35, (gesture.dur - gesture.t) / 0.4); if (gesture.t >= gesture.dur) gesture = null; else moves.apply(gesture.name, e * e * (3 - 2 * e), gesture.t); }
  body.update(dt);
  if (!calm) { const p = motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.08; if (y > 2.4) y = 0; p.setY(i, y); } p.needsUpdate = true; }
  frameCamera();
  renderer.render(scene, camera);
  if (first) {
    graphics.begin(renderer,size);
    first = false; bar.style.width = '100%';
    setTimeout(() => $('loading').classList.add('gone'), shot ? 0 : 300);
  } else if (cardsMade < presetPics.length && !panes.begin.hidden) {
    // one ready-made card's picture each frame, once the figure is standing
    const [pic, a] = presetPics[cardsMade++];
    pic.replaceChildren(el('img', { src: picOf(a), alt: '' }));
  } else if (now - changedAt > 280 && !dragging && now - lastTaken > 24) {
    // and then the choices on the open tab, once the figure has been still for a moment
    if (develop()) lastTaken = performance.now(); else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
frame();
