import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
// Dress your familiar (world/familiar-look.html): who it is, its colours and marks, what it wears, its trick, its size, its name and
// its nature. Anything can be tried on; what costs coins is brought home with GardenCoins (ui/garden-coins.js) as `fam-<part>-<id>`.
// The choices and prices are familiar-kinds.js's, the creature is familiar.js's, and what is kept goes with the character
// (ui/character-model.js: familiar.kind, name, nature, style, looks), so every page shows the same familiar.
//   familiar-look.html?kind=owl           begin with that one (not kept until pressed)
//   familiar-look.html?tab=wear           open on that part (who, coat, marks, wear, magic, kept)
//   familiar-look.html?try=hat:acorn      try that on;   ?shot  no veil fade, window.__shotReady once the pictures are taken
import * as THREE from '../../vendor/three/three.module.js';
import { makeFamiliar } from './familiar.js';
import * as K from './familiar-kinds.js';
import { calm, motes, noise, time } from './kit.js';

const $ = (id) => document.getElementById(id);
const G = window.GardenCharacter, C = window.GardenCoins;
const q = new URLSearchParams(location.search), shot = q.has('shot');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), pick = (xs) => xs[Math.floor(Math.random() * xs.length)], chance = (p) => Math.random() < p;
const owns = (id) => !C || C.owns(id);

// ---- who is being dressed ------------------------------------------------------------------------------------------------
const clean = (f) => { const kind = K.FAMILIAR_KINDS.includes(f?.kind) ? f.kind : 'fox'; return { kind, name: f?.name || '', nature: K.NATURES.some(([id]) => id === f?.nature) ? f.nature : 'gentle', style: K.fullStyle(kind, f?.style) }; };
let saved = G.read().familiar;
const isKept = () => K.FAMILIAR_KINDS.includes(saved.kind);
let cur = clean(saved);
if (K.FAMILIAR_KINDS.includes(q.get('kind')) && q.get('kind') !== cur.kind) cur = clean({ ...cur, kind: q.get('kind'), style: recoloured(q.get('kind'), cur.style) });
for (const t of (q.get('try') || '').split(',')) { const [part, id] = t.split(':'); if (K.PARTS[part]?.list.some(([x]) => x === id)) cur = { ...cur, style: wearing(cur.style, part, id) }; }
const history = [];
/** Another kind in the same clothes: it comes in its own colours and marks. */
function recoloured(kind, style) { const s = { ...style }; for (const k of ['coat', 'pale', 'deep', 'accent', 'eyes', 'mark', 'markColor']) delete s[k]; return K.fullStyle(kind, s); }
/** A part changed: it comes in its own colours. */
function wearing(style, part, id) {
  const s = { ...style, [part]: id || 'none' };
  if (K.WORN[part]) { const [a, b] = K.WORN[part][id] ?? ['#ffffff']; s[part + 'Color'] = a; s[part + 'Second'] = b ?? a; }
  return s;
}
// (an unchosen part is saved as "none", so that a kind with marks of its own can be plain)
const toKeep = (s) => { const o = { ...s }; for (const part of Object.keys(K.PARTS)) if (!o[part]) o[part] = 'none'; return o; };

function colourName(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  const tone = l > 0.85 ? 'pale' : l > 0.65 ? 'light' : l > 0.4 ? '' : l > 0.2 ? 'deep' : 'dark';
  if (s < 0.14) return l > 0.85 ? 'white' : l > 0.7 ? 'cream' : l < 0.14 ? 'black' : `${tone} grey`.trim();
  return `${tone} ${[[12, 'red'], [40, l < 0.5 ? 'brown' : 'amber'], [52, 'gold'], [70, 'olive'], [150, 'green'], [200, 'teal'], [235, 'blue'], [262, 'indigo'], [290, 'violet'], [330, 'plum'], [350, 'rose'], [361, 'red']].find(([to]) => h < to)[1]}`.trim();
}

// ---- the stage ------------------------------------------------------------------------------------------------------------
const canvas = $('view'), stage = canvas.parentElement;
const renderer = roomRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: shot }, '../character.html', 'Open my painted character');
renderer.setPixelRatio(graphics.sharp());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.02, 30);
function lamps(to, shadow) {
  to.add(new THREE.HemisphereLight(0xffeacb, 0x4a5a38, 1.5));
  const key = new THREE.DirectionalLight(0xfff0d4, 2.1); key.position.set(1.4, 2.6, 2.4); to.add(key);
  if (shadow) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.8, bottom: -0.5, near: 0.5, far: 7 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.006; key.shadow.radius = 5; }
  for (const [c, k, x, y, z] of [[0xffb46a, 0.9, -3, 2, -2.4], [0xbfd8ff, 0.45, -2.4, 1.4, 3]]) { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); to.add(l); }
}
lamps(scene, true);
{ // a mossy mound, with a few daisies about it
  const g = new THREE.SphereGeometry(0.5, 72, 36, 0, Math.PI * 2, 0, Math.PI * 0.62), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#62803a'), b = new THREE.Color('#8ca650'), c = new THREE.Color(), e = new THREE.Color('#54462f');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), flat = Math.min(1, Math.hypot(x, z) / 0.5), n = noise(x * 9 + 4, y * 9, z * 9), m = noise(x * 46, y * 46, z * 46);
    p.setXYZ(i, x * 1.06, Math.min(0, -0.13 * Math.pow(flat, 3.2) - (y < 0.22 ? (0.22 - y) * 0.5 : 0)) + (n - 0.5) * 0.02 * flat + (m - 0.5) * 0.004, z * 1.06);
    c.copy(a).lerp(b, n).multiplyScalar(0.8 + 0.4 * m).lerp(e, Math.min(1, Math.max(0, (0.16 - y) * 5))); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const mound = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); mound.position.y = 0.004; mound.receiveShadow = true; scene.add(mound);
  const petal = new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: 0.8, side: THREE.DoubleSide }), heart = new THREE.MeshStandardMaterial({ color: '#f2c043', roughness: 0.7 }), stem = new THREE.MeshStandardMaterial({ color: '#5f8a3c', roughness: 0.9 }), leaf = new THREE.CircleGeometry(0.011, 10).scale(0.62, 1, 1).translate(0, 0.014, 0);
  for (let i = 0; i < 11; i++) {
    const t = i * 2.39 + 0.9, r = 0.36 + (i % 3) * 0.045, f = new THREE.Group(), tall = 0.05 + (i % 4) * 0.012, s = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.003, tall, 6), stem); s.position.y = tall / 2; f.add(s);
    const head = new THREE.Group(); head.position.y = tall; head.rotation.set(-1.1 + (i % 3) * 0.2, 0, 0); for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(leaf, petal); m.rotation.z = (k / 9) * Math.PI * 2; head.add(m); } const h = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 12, 8).scale(1, 1, 0.6), heart); head.add(h); f.add(head);
    f.position.set(Math.sin(t) * r, -0.03 - Math.max(0, r - 0.34) * 0.35, Math.cos(t) * r - 0.02); f.rotation.y = t * 0.3; if (Math.abs(f.position.x) < 0.14 && f.position.z > 0) continue; scene.add(f);
  }
}
const drift = motes(11, 40, new THREE.Box3(new THREE.Vector3(-0.8, 0, -0.7), new THREE.Vector3(0.8, 1, 0.3)), { size: 0.012, drift: 0.1 }); scene.add(drift);

const turntable = new THREE.Group(); scene.add(turntable);
let fam = null, pose = 'stand';
function seat() {
  fam?.dispose();
  fam = makeFamiliar(cur.kind, { style: cur.style }); turntable.add(fam.object);
  const mine = fam; fam.ready.then(() => { if (mine === fam) changedAt = performance.now(); });
  const n = { two: ['owl', 'duckling'].includes(cur.kind), sits: ['fox', 'cat', 'dragon'].includes(cur.kind), flies: ['owl', 'dragon'].includes(cur.kind) };
  document.querySelector('[data-pose=sit]').hidden = !n.sits; document.querySelector('[data-pose=fly]').hidden = !n.flies;
  if ((pose === 'sit' && !n.sits) || (pose === 'fly' && !n.flies)) setPose('stand');
  canvas.setAttribute('aria-label', `Your ${kindName(cur.kind).toLowerCase()}, on a mossy mound. Drag across it to turn it round.`);
}
const kindName = (id) => G.FAMILIARS.find((f) => f.id === id)?.name ?? id;
function setPose(name) { pose = name; for (const b of document.querySelectorAll('[data-pose]')) b.setAttribute('aria-pressed', String(b.dataset.pose === name)); }
for (const b of document.querySelectorAll('[data-pose]')) b.addEventListener('click', () => setPose(b.dataset.pose));
$('call').addEventListener('click', () => { if (pose === 'sit') setPose('stand'); fam.call(); });

// turning: drag, the arrow keys or the button; the wheel goes nearer
let yaw = 0.5, spin = 0, dragging = null, turnTo = null, near = 0, nearTo = 0;
canvas.tabIndex = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = { x: e.clientX, id: e.pointerId, t: performance.now() }; canvas.setPointerCapture(e.pointerId); spin = 0; turnTo = null; });
canvas.addEventListener('pointermove', (e) => { if (!dragging || e.pointerId !== dragging.id) return; const dx = e.clientX - dragging.x, now = performance.now(); yaw += dx * 0.012; spin = (dx * 0.012) / (Math.max(1, now - dragging.t) / 1000); dragging.x = e.clientX; dragging.t = now; });
const letGo = () => { if (dragging && performance.now() - dragging.t > 80) spin = 0; dragging = null; };
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); nearTo = Math.min(1, Math.max(0, nearTo - e.deltaY * 0.0015)); }, { passive: false });
canvas.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') yaw -= 0.3; if (e.key === 'ArrowRight') yaw += 0.3; });
$('turn-round').addEventListener('click', () => { turnTo = yaw + Math.PI; });

function frameCamera() {
  const h = stage.clientHeight, top = stage.querySelector('.wd-top').offsetHeight + 4, foot = stage.querySelector('.stage-foot').offsetHeight + 4, n = fam?.note;
  const high = (n?.crown[1] ?? 0.38) + 0.17, tall = THREE.MathUtils.lerp(Math.max(0.5, high + 0.14), 0.34, near), mid = THREE.MathUtils.lerp(high / 2 - 0.03, (n?.crown[1] ?? 0.38) * (fam?.object.userData.size ?? 1) - 0.03, near);
  const free = Math.max(0.35, (h - top - foot) / h), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dist = Math.max(tall / 2 / (tan * free), THREE.MathUtils.lerp(0.68, 0.4, near) / 2 / (tan * camera.aspect)), lift = ((top - foot) / 2 / h) * 2 * dist * tan;
  camera.position.set(0, mid + lift + dist * 0.2, dist); camera.lookAt(0, mid + lift, 0);
}
function size() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setPixelRatio(graphics.sharp(w, h)); renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
new ResizeObserver(size).observe(stage); size();

// ---- every choice, photographed on your own familiar -------------------------------------------------------------------------
const PIC = 176, rt = new THREE.WebGLRenderTarget(PIC, PIC, { colorSpace: THREE.SRGBColorSpace, samples: 4 }), booth = new THREE.Scene(), lens = new THREE.PerspectiveCamera(24, 1, 0.02, 20); lamps(booth);
let model = null, modelKind = '';
/** The second one, whom the pictures are taken of. null until it has come. */
function sitter(kind) {
  if (modelKind !== kind) { model?.dispose(); modelKind = kind; model = makeFamiliar(kind, { still: true, fine: 0.5 }); booth.add(model.object); }
  return model.note ? model : null;
}
const at = new THREE.Vector3();
function snapshot(kind, style, where) {
  const m = sitter(kind); if (!m) return null;
  m.dress({ ...style, size: 'usual' }); m.update(0, 0, { pace: 0, sit: false });
  const n = m.note, [p, turned, wide, up] = where === 'hat' ? [n.crown, 0.5, 0.2 + n.crown[3] * 2, -0.012] : where === 'neck' ? [n.neck, 0.4, 0.2 + n.neck[3] * 2.4, 0.01] : where === 'back' ? [n.back, 2.3, 0.42 + n.back[3], 0] : [[0, (n.crown[1] + 0.05) / 2, 0], 0.55, Math.max(0.46, n.crown[1] + 0.16), 0.02];
  m.object.rotation.y = turned; m.object.updateMatrixWorld(true); at.set(p[0], p[1] + up, p[2]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turned);
  const d = wide / 2 / Math.tan(THREE.MathUtils.degToRad(12)); lens.position.set(at.x, at.y + d * 0.2, at.z + d); lens.lookAt(at); lens.updateMatrixWorld();
  const alpha = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(booth, lens); renderer.setRenderTarget(null); renderer.setClearAlpha(alpha);
  const px = new Uint8Array(PIC * PIC * 4); renderer.readRenderTargetPixels(rt, 0, 0, PIC, PIC, px);
  const img = new ImageData(PIC, PIC); // (it comes upside down, with its colour multiplied through where it is see-through)
  for (let y = 0; y < PIC; y++) for (let i = 0, from = (PIC - 1 - y) * PIC * 4, to = y * PIC * 4; i < PIC * 4; i += 4) { const a = px[from + i + 3], k = a && a < 255 ? 255 / a : 1; for (let c = 0; c < 3; c++) img.data[to + i + c] = Math.min(255, px[from + i + c] * k); img.data[to + i + 3] = a; }
  const out = el('canvas', { width: PIC, height: PIC }); out.getContext('2d').putImageData(img, 0, 0); out.setAttribute('aria-hidden', 'true'); return out;
}
const tiles = [], seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) { const t = tiles.find((x) => x.el === e.target); if (t) t.near = e.isIntersecting; } }, { root: $('panes'), rootMargin: '120px' }) : null;
/** Takes the next picture that is wanted. 1: it took one; -1: the sitter is still on its way; 0: there is none to take. */
function develop() {
  for (const t of tiles) {
    if (!t.near || t.el.offsetParent === null) continue;
    const { kind, style } = t.make(), k = kind + JSON.stringify(style); if (t.key === k) continue;
    const c = snapshot(kind, style, t.where); if (!c) return -1;
    t.key = k; t.pic.replaceChildren(c); return 1;
  }
  return 0;
}

// ---- the panel ------------------------------------------------------------------------------------------------------------
const TABS = [['who', 'Who'], ['coat', 'Coat'], ['marks', 'Marks'], ['wear', 'Wear'], ['magic', 'Magic'], ['kept', 'Kept']], panes = {}, tabs = {}, control = [];
const group = (title, ...kids) => el('div', { className: 'group' }, el('h3', { textContent: title }), ...kids);
const coinMark = (n) => { const s = el('span', { className: 'price' }); s.innerHTML = C?.COIN ?? ''; s.append(String(n)); return s; };
function choice({ name, price = 0, id, on, run, where = 'whole', make, img }) {
  const pic = el('span', { className: 'pic' }), b = el('button', { type: 'button', className: 'tile' }, pic, el('span', { className: 'name', textContent: name })), tag = el('span');
  if (img) pic.append(el('img', { src: img, alt: '', loading: 'lazy' })); else { const t = { el: b, pic, where, make, near: !seen, key: '' }; tiles.push(t); seen?.observe(b); }
  b.addEventListener('click', run); if (price) b.append(tag);
  control.push(() => { b.setAttribute('aria-pressed', String(on())); if (!price) return; const mine = owns(id); tag.replaceChildren(mine ? el('span', { className: 'mine', textContent: 'Yours' }) : coinMark(price)); b.setAttribute('aria-label', mine ? `${name}, yours` : `${name}, ${price} coins`); });
  return b;
}
function partTiles(part, where) {
  const P = K.PARTS[part], box = el('div', { className: 'tiles', role: 'group' }); box.setAttribute('aria-label', P.name);
  for (const [id, name, price] of [...(P.none ? [['', P.none, 0]] : []), ...P.list]) box.append(choice({ name, price, id: K.itemId(part, id), where, on: () => cur.style[part] === id, run: () => dress(wearing(cur.style, part, id)), make: () => ({ kind: cur.kind, style: { ...(part === 'mark' ? { ...cur.style, hat: 'none', neck: 'none', back: 'none', aura: 'none' } : { ...cur.style, aura: part === 'aura' ? cur.style.aura : 'none' }), ...(part === 'mark' ? { mark: id || 'none' } : wearingOnly(part, id)) } }) }));
  return box;
}
const wearingOnly = (part, id) => { const s = wearing({}, part, id); if (cur.style[part] === id) { s[part + 'Color'] = cur.style[part + 'Color']; s[part + 'Second'] = cur.style[part + 'Second']; } return s; };
function colours(k, list, label) {
  const box = el('div', { className: 'swatches', role: 'group' }); box.setAttribute('aria-label', label);
  for (const c of list) { const b = el('button', { type: 'button', className: 'swatch', title: colourName(c) }); b.setAttribute('aria-label', `${label}: ${colourName(c)}`); b.style.setProperty('--c', c); b.addEventListener('click', () => dress({ ...cur.style, [k]: c })); control.push(() => b.setAttribute('aria-pressed', String(cur.style[k] === c))); box.append(b); }
  const any = el('label', { className: 'any', title: 'Any colour' }), input = el('input', { type: 'color' }); input.setAttribute('aria-label', `${label}: any colour`);
  input.addEventListener('input', () => dress({ ...cur.style, [k]: input.value }, false)); input.addEventListener('change', () => dress({ ...cur.style, [k]: input.value }));
  any.append(input); box.append(any);
  control.push(() => { const v = cur.style[k], other = !list.includes(v); any.classList.toggle('on', other); if (other) any.style.setProperty('--c', v); input.value = v; });
  return box;
}
/** The colours of what is worn in this place; hidden while nothing is. */
function wornColours(part) {
  const two = part !== 'aura', box = el('div', { className: 'sub' }, el('span', { textContent: two ? 'Colour' : 'Light' }), colours(part + 'Color', CLOTH, `${K.PARTS[part].name}, colour`), ...(two ? [el('span', { textContent: 'And' }), colours(part + 'Second', CLOTH, `${K.PARTS[part].name}, second colour`)] : []));
  control.push(() => { box.hidden = !cur.style[part]; box.style.display = cur.style[part] ? '' : 'none'; }); return box;
}
const CLOTH = ['#b8433c', '#e2a84a', '#f0cc60', '#6f9a48', '#2fa08a', '#4f8fb8', '#4a3a80', '#a67bd6', '#e08ab0', '#8a5c34', '#35303e', '#f6efe2'];
const chipRow = (label, list, on, run) => { const box = el('div', { className: 'chips', role: 'group' }); box.setAttribute('aria-label', label); for (const [id, name] of list) { const b = el('button', { type: 'button', className: 'chip', textContent: name }); b.addEventListener('click', () => run(id)); control.push(() => b.setAttribute('aria-pressed', String(on(id)))); box.append(b); } return box; };
function pane(id, ...kids) { const p = el('div', { className: 'pane', id: 'pane-' + id, role: 'tabpanel', hidden: true }, ...kids); p.setAttribute('aria-labelledby', 'tab-' + id); panes[id] = p; }
const soft = (t) => el('p', { className: 'soft', textContent: t });
const button = (text, run) => { const b = el('button', { type: 'button', className: 'chip', textContent: text }); b.addEventListener('click', run); return b; };

const nameBox = el('input', { type: 'text', maxLength: 38, autocomplete: 'off' }), natureLine = el('p', { className: 'nature-line' }); nameBox.setAttribute('aria-label', 'Its name');
nameBox.addEventListener('input', () => { cur = { ...cur, name: nameBox.value }; refresh(); });
control.push(() => { if (document.activeElement !== nameBox) nameBox.value = cur.name; nameBox.placeholder = `Name your ${kindName(cur.kind).toLowerCase()}`; const n = K.NATURES.find(([id]) => id === cur.nature); natureLine.textContent = `${n[1]}: ${n[2]}.`; });
const kinds = el('div', { className: 'tiles kinds', role: 'group' }); kinds.setAttribute('aria-label', 'Who it is');
for (const f of G.FAMILIARS) kinds.append(choice({ name: f.name, img: G.familiarArt(f.id, '../'), on: () => cur.kind === f.id, run: () => { if (cur.kind !== f.id) change({ kind: f.id, style: recoloured(f.id, cur.style) }); } }));
const kindLine = el('p', { className: 'nature-line' }); control.push(() => { kindLine.textContent = G.FAMILIARS.find((f) => f.id === cur.kind)?.line ?? ''; });
pane('who', group('Who keeps you company', kinds, kindLine), group('Its name', el('label', { className: 'field' }, nameBox)), group('Its nature', chipRow('Its nature', K.NATURES, (id) => cur.nature === id, (id) => change({ nature: id })), natureLine), group('Its size', chipRow('Its size', K.SIZES, (id) => cur.style.size === id, (id) => dress({ ...cur.style, size: id }))), el('div', { className: 'begin-row' }, button('Surprise me', surprise)));

const sets = el('div', { className: 'chips', role: 'group' }); sets.setAttribute('aria-label', 'Colours that go together');
const ROLES = ['coat', 'pale', 'deep', 'accent', 'eyes'], ROLE_NAMES = { coat: 'Coat', pale: 'Pale parts', deep: 'Dark parts', accent: 'Ears, nose and the like', eyes: 'Eyes' };
let setsFor = '', setMarks = [];
control.push(() => {
  if (setsFor !== cur.kind) { setsFor = cur.kind; setMarks = []; sets.replaceChildren(...K.KINDS[cur.kind].sets.map(([name, ...five]) => { const b = el('button', { type: 'button', className: 'chip set' }, el('span', { className: 'dots' }, ...five.slice(0, 4).map((x) => { const i = el('i'); i.style.background = x; return i; })), name); b.addEventListener('click', () => dress({ ...cur.style, ...Object.fromEntries(ROLES.map((r, i) => [r, five[i]])) })); setMarks.push(() => b.setAttribute('aria-pressed', String(ROLES.every((r, i) => cur.style[r] === five[i])))); return b; })); }
  for (const f of setMarks) f();
});
const COATS = { coat: ['#dc7c33', '#c48a54', '#7c5138', '#35303e', '#8b93a3', '#f1ece6', '#f8d552', '#e8749a', '#a892c0', '#5f78d8', '#4f9e7c', '#7d8f4c'], pale: ['#ffffff', '#fbf0dc', '#fff6c8', '#ffe6e0', '#ecdcf8', '#dfe0e6', '#dcf2f4', '#8d8499'], deep: ['#1f1b26', '#45281a', '#6b4b34', '#a8622f', '#8a68b8', '#262850', '#1e5646', '#8d8a98'], accent: ['#e79c84', '#d98fa0', '#e0a848', '#f0873c', '#5e2f1a', '#9fb4ff', '#6fd0c0', '#b9d65a'], eyes: ['#8a4f1c', '#3c2412', '#e8a021', '#b9cf3e', '#4f9ac4', '#5fc0a8', '#8a5ac8', '#c2461c'] };
pane('coat', group('Colours that go together', sets), ...ROLES.map((r) => group(ROLE_NAMES[r], colours(r, COATS[r], ROLE_NAMES[r]))));
const markColour = group('Their colour', colours('markColor', ['#fff4dc', '#ffffff', '#ffe08a', '#f0a8c8', '#c3a3e8', '#9fd0e8', '#a9d46a', '#45281a', '#1f1b26', '#e0823a'], 'Colour of the marks')); control.push(() => { markColour.hidden = !cur.style.mark; });
const shinePrice = K.PARTS.shine.list[0][2], shine = el('button', { type: 'button', className: 'chip' }); shine.addEventListener('click', () => dress({ ...cur.style, shine: cur.style.shine ? '' : 'soft' }));
control.push(() => { shine.setAttribute('aria-pressed', String(!!cur.style.shine)); shine.textContent = owns('fam-shine-soft') ? 'Glow in the dark' : `Glow in the dark · ${shinePrice} coins`; });
pane('marks', group('Markings', partTiles('mark')), markColour, group('Light', shine));
pane('wear', ...['hat', 'neck', 'back'].map((p) => group(K.PARTS[p].name, partTiles(p, p), wornColours(p))));
const tricks = el('div', { className: 'chips', role: 'group' }); tricks.setAttribute('aria-label', 'Its trick');
for (const [id, name, price] of K.PARTS.trick.list) { const b = el('button', { type: 'button', className: 'chip' }); b.addEventListener('click', () => { dress({ ...cur.style, trick: id }); if (pose === 'sit') setPose('stand'); fam.call(id); }); control.push(() => { b.setAttribute('aria-pressed', String(cur.style.trick === id)); b.textContent = name + (price && !owns(K.itemId('trick', id)) ? ` · ${price} coins` : ''); }); tricks.append(b); }
pane('magic', group('Its trick, when you call it', tricks), group('Around it', partTiles('aura'), wornColours('aura')));
const keptList = el('ul', { className: 'kept' }), keptName = el('input', { type: 'text', maxLength: 30, placeholder: 'A name for this look' }), keptNote = el('p', { className: 'soft' }), MOST = G.MAX_LOOKS ?? 8; keptName.setAttribute('aria-label', 'A name for this look');
const keepCopy = button('Keep a copy here', () => { const looks = saved.looks ?? [], name = keptName.value.trim() || cur.name || kindName(cur.kind); if (looks.length >= MOST || !write({ looks: [...looks, { name, kind: cur.kind, style: toKeep(cur.style) }] })) return; keptName.value = ''; showKept(); say(`Kept “${name}” among its looks.`); });
pane('kept', soft('Keep up to eight looks here, for different days. Wearing one puts it on; press Keep this look to take it out into the Garden.'), el('div', { className: 'name-row' }, keptName, keepCopy), keptNote, keptList);
let gone = null;
function showKept() {
  const looks = saved.looks ?? []; keepCopy.disabled = looks.length >= MOST; keptNote.textContent = looks.length >= MOST ? 'All eight places are full. Let one go to keep another.' : looks.length ? '' : 'Nothing kept here yet.';
  for (let i = tiles.length - 1; i >= 0; i--) if (tiles[i].kept) { seen?.unobserve(tiles[i].el); tiles.splice(i, 1); }
  keptList.replaceChildren(...looks.map((l, i) => {
    const pic = el('span', { className: 'pic' }), wear = button('Wear', () => change({ kind: l.kind, style: K.fullStyle(l.kind, l.style) })), go = button('Let go', () => { if (!write({ looks: looks.filter((_, j) => j !== i) })) return; gone = { at: i, look: l }; showKept(); say(`Let go of “${l.name}”. `, button('Bring it back', () => { const ls = [...(saved.looks ?? [])]; ls.splice(gone.at, 0, gone.look); write({ looks: ls.slice(0, MOST) }); showKept(); say(''); })); });
    wear.setAttribute('aria-label', `Wear ${l.name}`); go.setAttribute('aria-label', `Let go of ${l.name}`);
    const li = el('li', {}, pic, el('b', { textContent: l.name }), el('span', { className: 'row' }, wear, go)); tiles.push({ el: li, pic, where: 'whole', kept: true, near: true, key: '', make: () => ({ kind: l.kind, style: K.fullStyle(l.kind, l.style) }) }); return li;
  }));
}

const tabBar = $('tabs'), paneBox = $('panes');
for (const [id, name] of TABS) {
  const t = el('button', { type: 'button', className: 'tab', id: 'tab-' + id, role: 'tab', textContent: name }); t.setAttribute('aria-controls', 'pane-' + id); t.addEventListener('click', () => openTab(id));
  t.addEventListener('keydown', (e) => { const i = TABS.findIndex(([x]) => x === id), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = TABS[(i + d + TABS.length) % TABS.length][0]; openTab(n); tabs[n].focus(); });
  tabs[id] = t; tabBar.append(t); paneBox.append(panes[id]);
}
function openTab(id) { for (const [x] of TABS) { const on = x === id; tabs[x].setAttribute('aria-selected', String(on)); tabs[x].tabIndex = on ? 0 : -1; panes[x].hidden = !on; } paneBox.scrollTop = 0; if (id === 'kept') showKept(); }

// ---- changing, bringing home, keeping ------------------------------------------------------------------------------------------
let changedAt = 0, dragFrom = null;
const snap = (c) => ({ kind: c.kind, nature: c.nature, style: c.style });
function change(next, record = true) {
  const was = cur; cur = { ...cur, ...next }; if (!record) dragFrom ??= was;
  if (same(snap(was), snap(cur)) && !(record && dragFrom)) return;
  if (record) { const from = dragFrom ?? was; dragFrom = null; if (!same(snap(from), snap(cur))) { history.push(snap(from)); if (history.length > 40) history.shift(); } }
  show(was.kind);
}
const dress = (style, record) => change({ style: K.fullStyle(cur.kind, toKeep(style)) }, record);
function show(was) { if (was !== cur.kind) seat(); else fam.dress(cur.style); changedAt = performance.now(); say(''); refresh(); }
$('step-back').addEventListener('click', () => { if (!history.length) return; const was = cur.kind; cur = { ...cur, ...history.pop() }; dragFrom = null; show(was); });
const trying = () => K.ITEMS.filter((x) => cur.style[x.part] === x.piece && !owns(x.id));
const isSame = () => isKept() && same(snap(clean(saved)), snap(cur)) && (saved.name || '') === cur.name.trim();
let waysOpen = false;
function refresh() {
  for (const f of control) f();
  $('step-back').disabled = !history.length;
  const list = trying(), cost = list.reduce((a, x) => a + x.price, 0), have = C?.balance() ?? 0, bar = $('try'), purse = $('purse');
  purse.hidden = !C; if (C) { purse.innerHTML = C.COIN; purse.append(String(have)); purse.setAttribute('aria-label', `${have} gold coins. Ways to gather more`); purse.setAttribute('aria-expanded', String(waysOpen)); }
  const ways = waysOpen && C ? el('ul', { className: 'fl-ways' }, ...C.ways({ base: '../' }).map((w) => el('li', {}, el('a', { href: w.href }, el('span', {}, w.name, el('small', { textContent: w.done ? 'Done today' : w.line })), el('em', { textContent: `${w.coins} coins` }))))) : null;
  bar.hidden = !list.length && !ways;
  if (list.length) {
    const names = list.map((x) => x.name), said = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
    bar.replaceChildren(el('p', {}, 'Trying on ', el('b', { textContent: said }), have >= cost ? `. ${cost} coins, and then ${list.length > 1 ? 'they are' : 'it is'} yours for good.` : `. That is ${cost} coins, and you have ${have}.`), el('span', { className: 'row' }, have >= cost ? button('Bring it home', () => { for (const x of list) C.buy(x.id, x.price, `${x.name}, for your familiar`); fam.call(); say(`${said} ${list.length > 1 ? 'are' : 'is'} yours.`); refresh(); }) : button('Ways to gather coins', () => { waysOpen = !waysOpen; refresh(); }), button('Put it back', () => { const s = { ...cur.style }; for (const x of list) { const own = clean(saved).style[x.part]; s[x.part] = own !== x.piece && own && (!K.ITEMS.some((y) => y.part === x.part && y.piece === own) || owns(K.itemId(x.part, own))) ? own : x.part === 'trick' ? 'hop' : 'none'; } dress(s); })));
  } else bar.replaceChildren(el('p', {}, 'Coins come from the small things you do here. They are never sold and never run out.'), el('span', { className: 'row' }, button('Close', () => { waysOpen = false; refresh(); })));
  if (ways) bar.append(ways);
  const keep = $('keep'), done = isSame(); keep.disabled = done || list.length > 0; keep.textContent = done ? 'Kept' : 'Keep this look';
  $('go-back').hidden = !isKept() || done;
}
$('purse').addEventListener('click', () => { waysOpen = !waysOpen; refresh(); });
C?.on(refresh);
function say(text, ...more) { $('status').replaceChildren(text, ...more); }
function write(part) { const done = G.write({ familiar: part }); if (!done) { say('This browser couldn’t keep it. It may be out of room, or in a private window.'); return null; } saved = done.familiar; return done; }
$('keep').addEventListener('click', () => { if (trying().length || !write({ kind: cur.kind, name: cur.name.trim(), nature: cur.nature, style: toKeep(cur.style) })) return; cur = { ...cur, name: saved.name }; refresh(); fam.call(); say(`Kept, in this browser. ${cur.name || `Your ${kindName(cur.kind).toLowerCase()}`} will come along like this.`); });
$('go-back').addEventListener('click', () => { const k = clean(saved); change({ kind: k.kind, nature: k.nature, style: k.style }); cur = { ...cur, name: k.name }; refresh(); });
addEventListener('beforeunload', (e) => { if (history.length && !isSame()) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('garden-character', () => { saved = G.read().familiar; refresh(); });
function surprise() {
  const s = { size: cur.style.size }, [, ...five] = pick(K.KINDS[cur.kind].sets); ROLES.forEach((r, i) => (s[r] = five[i]));
  // (from what is theirs already, and now and then one thing that is not)
  let wish = chance(0.5) ? 1 : 0;
  for (const [part, odds] of [['mark', 0.5], ['hat', 0.65], ['neck', 0.5], ['back', 0.35], ['aura', 0.25]]) { if (!chance(odds)) { s[part] = 'none'; continue; } const mine = K.PARTS[part].list.filter(([id, , n]) => !n || owns(K.itemId(part, id))), other = K.PARTS[part].list.filter((x) => !mine.includes(x)), [id] = wish && other.length ? (wish--, pick(other)) : mine.length ? pick(mine) : ['']; Object.assign(s, wearing({}, part, id)); }
  s.markColor = pick([five[1], five[2], '#ffe08a']); s.trick = cur.style.trick; dress(s); fam.call();
}

openTab(TABS.some(([x]) => x === q.get('tab')) ? q.get('tab') : q.get('try') ? 'wear' : 'who');
seat(); refresh();
$('loading-bar').style.width = '60%';
const opened = () => { $('loading-bar').style.width = '100%'; setTimeout(() => $('loading').classList.add('gone'), shot ? 0 : 250); };
fam.ready.then(opened);

// ---- every frame ------------------------------------------------------------------------------------------------------------------
const clock = new THREE.Clock(); let first = true, lastTaken = 0;
function frame(now = performance.now()) {
  requestAnimationFrame(frame); graphics.tick(now); const dt = Math.min(0.05, clock.getDelta()); if (graphics.paused) return;
  if (!calm) time.value += dt;
  if (!dragging) { yaw += spin * dt; spin *= Math.pow(0.04, dt); if (Math.abs(spin) < 0.02) spin = 0; }
  if (turnTo !== null) { const d = turnTo - yaw; yaw += d * Math.min(1, dt * 5); if (Math.abs(d) < 0.005) { yaw = turnTo; turnTo = null; } }
  turntable.rotation.y = yaw; near += (nearTo - near) * Math.min(1, dt * (calm ? 30 : 5));
  fam.update(dt, THREE.MathUtils.clamp(Math.atan2(Math.sin(-yaw), Math.cos(-yaw)), -0.7, 0.7) * (pose === 'walk' ? 0.3 : 0.8), { pace: pose === 'walk' ? 0.62 : 0, sit: pose === 'sit', up: pose === 'fly' });
  turntable.position.y += ((pose === 'fly' ? 0.1 : 0) - turntable.position.y) * Math.min(1, dt * 4);
  frameCamera(); renderer.render(scene, camera);
  if (first) { first = false; graphics.begin(renderer, size); }
  else if (now - changedAt > 240 && !dragging && now - lastTaken > 20) { const did = develop(); if (did > 0) lastTaken = performance.now(); else if (!did && fam.note) window.__shotReady = true; }
}
frame();
