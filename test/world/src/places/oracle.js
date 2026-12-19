// The Oracle Nook's visit: you come up the path, sit, choose one of Dani's three piles, and the recorded reading
// opens. The things themselves are in oracle-scene.js; the readings are the site's own (oracle-readings.js).
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, createFinish, ease, lerp, time, V } from './kit.js';
import { carryOver, gardenPaths, walkControls } from './visit.js';
import { walkingAs, walkWords } from './self.js';
import { gardenGuide } from '../lib/guide.js';
import { BALL, buildOracle, CARD, ground, LAMP, PILES, SUN } from './oracle-scene.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SITE = '../';
const READINGS = [
  { label: 'Pile one', length: '16 min 45 sec', poster: 'media/poster-1.jpg', parts: ['media/pile-1.mp4'] },
  { label: 'Pile two', length: '20 min 25 sec', poster: 'media/poster-2.jpg', parts: ['media/pile-2.mp4'] },
  { label: 'Pile three', length: '28 min 9 sec', poster: 'media/poster-3.jpg', parts: ['media/pile-3-0.mp4', 'media/pile-3-1.mp4'] },
];
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const stage = async (k, line) => {
  $('loading-bar').style.width = `${Math.round(k * 100)}%`;
  if (line) $('loading-line').textContent = line;
  await new Promise((done) => setTimeout(done));
};

const canvas = $('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch {
  $('loading-line').innerHTML = 'This place needs WebGL 2. <a href="../explore.html#reading">Choose a pile on the painted page instead</a>.';
  throw new Error('no WebGL 2');
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Number(params.get('dpr')) || (phone ? 1.4 : 1.6)));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#62754e');
scene.fog = new THREE.FogExp2('#83905f', 0.036);
const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 80);

await stage(0.15, 'Lighting the lamp');
const nook = await buildOracle({ phone });
scene.add(nook.root);
await stage(0.7, 'Asking Lumina in');
let her = null;
const light = { sun: SUN, sunColor: new THREE.Color('#ffc678').multiplyScalar(1.7), sky: new THREE.Color('#8d8f7c'), lamp: LAMP, lampColor: nook.lampColor.clone().multiplyScalar(2.2) };
try {
  const { standIn } = await import('./lumina.js');
  const at = V(1.0, 0.02, -1.5);
  her = await standIn({ at, face: Math.atan2(0.1 - at.x, 2.2 - at.z), ...light });
  scene.add(her.object);
} catch (e) {
  console.warn('Lumina could not come', e);
}
await stage(0.9, 'Laying out the cards');

// ---- where the eye is ------------------------------------------------------------------------------------------------
// each view: where you are, what you look at, how wide, and how far the middle of the picture moves over for a panel
const VIEWS = {
  far: { at: V(0.5, 1.7, 9.2), to: V(0.05, 1.15, 0), wide: 62 },
  path: { at: V(0.1, 1.74, 5.45), to: V(0.02, 1.16, 0), wide: 73 },
  seat: { at: V(0.06, 1.6, 2.02), to: V(0.04, 0.97, -0.12), wide: 72 },
  reading: { at: V(-0.42, 1.5, 1.85), to: V(0.2, 1.12, -0.3), wide: 62, shift: 1 },
};
{ // (the eye behind her as she steps in: see visit.js)
  const [sx, sz] = [0.2, 7.2], yaw = Math.atan2(0 - sx, 0 - sz), c = Math.cos(0.16), far = 2.8, from = V(sx - Math.cos(yaw) * 0.42, 1.32, sz + Math.sin(yaw) * 0.42);
  VIEWS.walk = { at: from.clone().add(V(-Math.sin(yaw) * c * far, Math.sin(0.16) * far, -Math.cos(yaw) * c * far)), to: V(from.x + Math.sin(yaw) * c * 6, from.y - Math.sin(0.16) * 6 + 0.12, from.z + Math.cos(yaw) * c * 6), wide: 84.4 };
}
const eye = { at: VIEWS.far.at.clone(), to: VIEWS.far.to.clone(), wide: VIEWS.far.wide, shift: 0 };
let glide = null;
function goTo(name, seconds = 2.4) {
  const v = VIEWS[name];
  if (calm) seconds = 0;
  return new Promise((done) => {
    glide?.done();
    glide = { a: { at: eye.at.clone(), to: eye.to.clone(), wide: eye.wide, shift: eye.shift }, b: v, t: 0, seconds, done };
    if (!seconds) stepGlide(1);
  });
}
function stepGlide(dt) {
  if (!glide) return;
  glide.t += dt;
  const k = glide.seconds ? clamp(glide.t / glide.seconds) : 1, e = ease(k), { a, b } = glide;
  eye.at.lerpVectors(a.at, b.at, e);
  eye.to.lerpVectors(a.to, b.to, e);
  eye.wide = lerp(a.wide, b.wide, e);
  eye.shift = lerp(a.shift, b.shift ?? 0, e);
  if (k >= 1) { const { done } = glide; glide = null; done(); }
}
const look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, px: 0, py: 0 };
const dir = V();
function placeCamera(dt) {
  if (state === 'walk') { walk.follow(dt); if (blend?.(dt)) blend = null; return; }
  stepGlide(dt);
  const k = Math.min(1, dt * 5);
  look.yaw += (look.tyaw - look.yaw) * k;
  look.pitch += (look.tpitch - look.pitch) * k;
  camera.position.copy(eye.at);
  if (!calm) {
    // a breath, and a slight lean toward the pointer
    camera.position.x += look.px * 0.05;
    camera.position.y += Math.sin(time.value * 0.9) * 0.004 - look.py * 0.025;
  }
  dir.copy(eye.to).sub(camera.position);
  const far = dir.length(), yaw = Math.atan2(dir.x, dir.z) + look.yaw, pitch = Math.asin(dir.y / far) + look.pitch;
  camera.lookAt(camera.position.x + Math.sin(yaw) * Math.cos(pitch), camera.position.y + Math.sin(pitch), camera.position.z + Math.cos(yaw) * Math.cos(pitch));
  // the views are set by how wide they are on a computer; a tall phone keeps the three piles in and sees more above
  const aspect = innerWidth / innerHeight, half = Math.tan(((eye.wide / 2) * Math.PI) / 180);
  camera.fov = (2 * Math.atan(Math.max(half / Math.max(aspect, 0.01) * (aspect < 1 ? 0.62 : 1), half / 1.78)) * 180) / Math.PI;
  camera.aspect = aspect;
  const s = eye.shift, w = innerWidth, h = innerHeight;
  if (s > 0.001) camera.setViewOffset(w, h, aspect > 1 ? w * 0.22 * s : 0, aspect > 1 ? 0 : h * 0.24 * s, w, h);
  else if (aspect < 1) camera.setViewOffset(w, h, 0, -h * 0.05, w, h); // (a tall phone: less cloth, more woods)
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

// ---- the piles --------------------------------------------------------------------------------------------------------
let state = 'path'; // path | going | seat | rising | reading | walk
let walk = null, blend = null;
let chosen = 0;
let hover = 0;
let rise = 0; // 0 at rest, to 1 when the cards stand over the ball
let riseTo = 0;
const RISE = 3.4;
const labels = READINGS.map((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pile-label';
  b.innerHTML = `<b>${r.label}</b><small>${r.length}</small>`;
  b.setAttribute('aria-label', `Choose ${r.label.toLowerCase()}, a recorded reading of ${r.length}`);
  b.onclick = () => choose(i + 1);
  b.onpointerenter = b.onfocus = () => setHover(i + 1);
  b.onpointerleave = b.onblur = () => setHover(0);
  $('piles').append(b);
  return b;
});
function setHover(n) {
  if (hover === n) return;
  hover = n;
  her?.lookAt(n ? PILES[n - 1] : V(eye.at.x, eye.at.y, eye.at.z));
  canvas.style.cursor = n && state === 'seat' ? 'pointer' : '';
}
const cardFrom = V(), cardTo = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), turnOver = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), tilt = new THREE.Quaternion();
function placeCards() {
  const t = rise * RISE;
  nook.setVeil(clamp((t - 0.5) / 1.5));
  if (chosen) {
    const pile = nook.piles[chosen - 1];
    nook.fan.forEach((c, i) => {
      const order = i % 2 ? (i + 1) / 2 : -i / 2; // out from the middle: 0, 1, -1, 2, -2...
      const k = ease(clamp((t - 0.25 - i * 0.13) / 1.25));
      c.group.visible = rise > 0;
      cardFrom.set(0, CARD.deck + 0.004 + (9 - i) * 0.0022, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, pile.group.rotation.y).add(pile.group.position);
      const a = order * 0.31;
      cardTo.set(BALL.x + Math.sin(a) * 0.62, BALL.y - 0.16 + Math.cos(a) * 0.6, BALL.z + 0.08 - Math.abs(order) * 0.012);
      if (!calm) cardTo.y += Math.sin(time.value * 1.1 + i * 0.8) * 0.006 * k;
      c.group.position.lerpVectors(cardFrom, cardTo, k);
      c.group.position.z += Math.sin(k * Math.PI) * 0.16;
      c.group.position.y += Math.sin(k * Math.PI) * 0.12;
      qa.copy(flat).premultiply(tilt.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pile.group.rotation.y));
      qb.setFromEuler(new THREE.Euler(-0.1, 0, -a));
      // the middle card turns its face to you at the end
      if (i === 0) { const f = ease(clamp((t - 2.3) / 0.9)); if (f > 0) qb.multiply(tilt.identity().slerp(turnOver, f)); }
      c.group.quaternion.slerpQuaternions(qa, qb, k);
      c.group.scale.setScalar(i === 0 ? 1 + 0.22 * ease(clamp((t - 2.3) / 0.9)) : 1);
    });
  }
  const wake = ease(clamp((t - 1.6) / 1.4));
  nook.ballU.uWake.value = wake;
  nook.ballGlow.material.opacity = wake * (0.3 + 0.06 * Math.sin(time.value * 1.6));
  nook.ballLight.intensity = wake * 0.9;
}
let waiting = null;
async function choose(n) {
  if (state !== 'seat') return;
  state = 'rising';
  chosen = n;
  document.body.classList.remove('seated');
  for (const c of nook.fan) c.back.material = nook.backMats[n - 1];
  say('');
  her?.lookAt(BALL);
  her?.act('offer', 3);
  riseTo = 1;
  if (calm) rise = 1;
  goTo('reading', 3.2);
  await new Promise((done) => (waiting = done));
  state = 'reading';
  openReader(n);
}
async function putBack() {
  if (state !== 'reading') return;
  state = 'going';
  closeReader();
  riseTo = 0;
  if (calm) rise = 0;
  goTo('seat', 2.2);
  await new Promise((done) => (waiting = done));
  const was = chosen;
  chosen = 0;
  for (const c of nook.fan) c.group.visible = false;
  seated(was);
}

// ---- what Lumina says ----------------------------------------------------------------------------------------------------
let typing = 0;
function say(text) {
  clearInterval(typing); her?.caption();
  const el = $('line'), p = $('line-text');
  el.classList.toggle('on', !!text);
  if (!text) return;
  $('line-live').textContent = text;
  if (calm) { p.textContent = text; return; }
  let i = 0;
  p.textContent = '';
  her?.act('talk', Math.min(6, 1 + text.length * 0.035));
  typing = setInterval(() => {
    p.textContent = text.slice(0, (i += 1));
    her?.caption(text[i - 1]); if (i >= text.length) { clearInterval(typing); her?.caption(); }
  }, 32);
}
function seated(was = 0) {
  state = 'seat';
  document.body.classList.add('seated');
  setHover(0);
  say(was ? 'The cards are back. Choose again whenever you like.' : 'Three piles, one choice. Trust whichever your eye returns to.');
  if (was) labels[was - 1].focus({ preventScroll: true });
}
async function sit() {
  if (state !== 'path') return;
  state = 'going';
  document.body.classList.add('begun');
  await goTo('seat', 3.4);
  seated();
}
$('sit').onclick = sit;

// ---- walking it as Lumina (see walk.js): a second way to be here; the reading itself is always from the seat ---------------
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });
// (Lumina walks, or the person's own figure if they made one and chose to walk as it: self.js)
let me = null, words = walkWords(false);
const walkIn = el('button', 'gbtn quiet', words.walkIn), change = el('button', 'gbtn quiet', words.walk), modes = el('div', ''), table = el('button', 'pile-label', '');
const who = walkingAs().then((who) => { if (walk || !who) return; me = who; words = walkWords(true); if (!walkIn.disabled) walkIn.textContent = words.walkIn; if (!change.disabled && state !== 'walk' && state !== 'going') change.textContent = words.walk; });
walkIn.type = change.type = table.type = 'button';
modes.id = 'modes';
table.innerHTML = '<b>Three piles</b><small>Sit down to choose one</small>';
const controls = walkControls({ canvas, phone, walk: () => walk, on: () => state === 'walk' });
modes.append(change, controls.how);
$('begin').append(walkIn);
$('piles').append(table);
document.body.append(modes, controls.ring);
const tableSpot = { id: 'table', hitMesh: { position: V(0, 0.8, 0) }, size: [1.9, 1, 1.9], near: 0.75 };
walkIn.onclick = () => setOut('path');
change.onclick = () => (state === 'walk' ? sitDown() : setOut('seat'));
table.onclick = () => sitDown();
async function setOut(from) {
  if (state !== 'path' && state !== 'seat') return;
  const asking = from === 'path' ? walkIn : change;
  state = 'going';
  if (!walk) {
    asking.disabled = true;
    await who;   // (the answer may still be on its way)
    asking.textContent = words.ready;
    try {
      const { createWalk } = await import('./walk.js');
      walk = await createWalk({ w: { root: nook.root, ground }, scene, camera, lit: light, spots: [tableSpot], roam: { from: [0.2, 7.2], face: [0, 0], at: [0, 0.6], reach: 8, eye: 2.8, light: 1.3 }, as: me });
      if (!walk.own && me) { me = null; words = walkWords(false); walkIn.textContent = words.walkIn; }
    } catch (e) {
      console.warn('Walking could not start', e);
      asking.textContent = words.cannot;
      state = from;
      return;
    }
    asking.disabled = false;
    asking.textContent = asking === walkIn ? words.walkIn : words.walk;
  }
  say('');
  document.body.classList.add('begun', 'walking');
  document.body.classList.remove('seated');
  if (from === 'path' || !her) walk.stand(); else walk.stand(her.object.position.x, her.object.position.z, her.object.rotation.y);
  if (her) her.object.visible = false;
  walk.hide(false);
  change.textContent = 'Sit down';
  if (glide) { const g = glide; glide = null; g.done(); }
  blend = calm ? null : carryOver(camera);
  state = 'walk';
  canvas.focus({ preventScroll: true });
  $('line-live').textContent = controls.how.textContent;
}
async function sitDown() {
  if (state !== 'walk') return;
  state = 'going';
  walk.still();
  camera.getWorldDirection(dir);
  eye.at.copy(camera.position);
  eye.to.copy(camera.position).addScaledVector(dir, 3);
  look.yaw = look.pitch = look.tyaw = look.tpitch = 0;
  document.body.classList.remove('walking');
  change.textContent = words.walk;
  walk.hide(true);
  if (her) her.object.visible = true;
  await goTo('seat', 2.4);
  seated();
  labels[0].focus({ preventScroll: true });
}
function walkTick(dt) {
  walk.step(dt, paths.isOpen());
  table.classList.toggle('near', !!walk.near);
  const tall = innerHeight > innerWidth;
  table.style.transform = `translate(-50%,0) translate(${tall ? innerWidth - table.offsetWidth / 2 - 16 : innerWidth / 2}px,${innerHeight - table.offsetHeight - (tall ? 120 : 92)}px)`;
  if (walk.reached()) sitDown();
}
canvas.tabIndex = -1;

// ---- the reading ---------------------------------------------------------------------------------------------------------
const reader = $('reader'), video = $('video'), status = $('status');
let part = 0;
const setStatus = (t) => (status.textContent = t);
function loadPart(i) {
  const r = READINGS[chosen - 1];
  part = i;
  video.poster = SITE + r.poster;
  video.src = SITE + r.parts[i];
  video.load();
  $('parts').replaceChildren(...(r.parts.length < 2 ? [] : r.parts.map((_, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gbtn quiet';
    b.textContent = `Part ${k + 1}`;
    b.setAttribute('aria-current', String(k === i));
    b.onclick = () => { loadPart(k); play(); };
    return b;
  })));
  setStatus(r.parts.length > 1 ? `Part ${i + 1} of ${r.parts.length} · Full reading ${r.length}` : `Full reading · ${r.length}`);
}
const play = () => video.play()?.catch(() => setStatus('Press play when you’re ready.'));
function openReader(n) {
  $('reading-title').textContent = `${READINGS[n - 1].label} · Your reading`;
  loadPart(0);
  reader.hidden = false;
  requestAnimationFrame(() => reader.classList.add('on'));
  $('reading-title').focus({ preventScroll: true });
}
function closeReader() {
  video.pause();
  video.removeAttribute('src');
  video.load();
  reader.classList.remove('on');
  setTimeout(() => { if (state !== 'reading') reader.hidden = true; }, calm ? 0 : 500);
}
$('play').onclick = play;
$('again').onclick = putBack;
video.addEventListener('play', () => { $('play').hidden = true; setStatus(`Playing · ${READINGS[chosen - 1]?.label ?? ''}`); });
video.addEventListener('pause', () => { $('play').hidden = false; if (!video.ended && video.src) setStatus('Paused. Continue whenever you’re ready.'); });
video.addEventListener('ended', () => {
  const r = READINGS[chosen - 1];
  if (r && part + 1 < r.parts.length) { loadPart(part + 1); play(); }
  else setStatus('Your reading is complete. Take a moment to reflect.');
});
video.addEventListener('error', () => { if (video.getAttribute('src')) setStatus('This video could not load. Please choose the pile again.'); });

// ---- pointer and keys ----------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
const pileAt = (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  return ray.intersectObjects(nook.piles.map((p) => p.hit))[0]?.object.userData.pile ?? 0;
};
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { lx: e.clientX, ly: e.clientY, x: e.clientX, y: e.clientY, yaw: look.tyaw, pitch: look.tpitch, far: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  look.px = (e.clientX / innerWidth) * 2 - 1;
  look.py = (e.clientY / innerHeight) * 2 - 1;
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 2.2 / innerHeight;
    drag.far = Math.max(drag.far, Math.hypot(dx, dy));
    if (state === 'walk') { walk.look((e.clientX - drag.lx) * k * 1.6, (e.clientY - drag.ly) * k * 1.1); drag.lx = e.clientX; drag.ly = e.clientY; return; }
    look.tyaw = clamp(drag.yaw + dx * k * 0.5, -0.75, 0.75);
    look.tpitch = clamp(drag.pitch + dy * k * 0.4, -0.35, 0.5);
  } else if (state === 'seat') setHover(pileAt(e));
});
canvas.addEventListener('pointerup', (e) => {
  const tap = drag && drag.far < 8;
  drag = null;
  if (!tap) return;
  if (state === 'path') sit();
  else if (state === 'walk') { const n = pileAt(e), at = walk.hit(ray.ray); if (n) walk.go(tableSpot.hitMesh.position, tableSpot); else if (at) walk.go(at); }
  else if (state === 'seat') { const n = pileAt(e); if (n) choose(n); }
});
canvas.addEventListener('pointercancel', () => (drag = null));
const paths = gardenPaths('oracle');
document.querySelector('.hud-actions').prepend(paths.button);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && paths.isOpen()) { paths.show(false); return; }
  if (state === 'walk' && !paths.isOpen() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const pressing = e.target.closest?.('button,a') && (e.code === 'Space' || e.code === 'Enter');
    if (!pressing && walk.key(e.code, true)) return e.preventDefault();
    if (!pressing && (e.code === 'KeyE' || e.code === 'Enter') && walk.near) { e.preventDefault(); sitDown(); }
    return;
  }
  if (e.target.closest?.('button,a,video,input')) { if (e.key !== 'Escape') return; }
  if (state === 'path' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sit(); }
  else if (state === 'seat' && /^[1-3]$/.test(e.key)) choose(Number(e.key));
  else if (state === 'reading' && e.key === 'Escape') putBack();
});

// ---- the loop ------------------------------------------------------------------------------------------------------------
const finish = createFinish(renderer);
function fit() {
  renderer.setSize(innerWidth, innerHeight, false);
  nook.air.material.uniforms.uView.value = renderer.domElement.height;
}
addEventListener('resize', fit);
fit();
const spot = V();
let frames = 0;
function tick(dt) {
  if (!calm) time.value += dt;
  if (rise !== riseTo) {
    rise = riseTo > rise ? Math.min(1, rise + dt / RISE) : Math.max(0, rise - dt / 2);
    renderer.shadowMap.needsUpdate = true;
  }
  if (waiting && rise === riseTo) { const d = waiting; waiting = null; d(); }
  placeCards();
  nook.piles.forEach((p, i) => {
    const on = state === 'seat' && hover === i + 1 ? 1 : 0;
    p.lift += (on - p.lift) * Math.min(1, dt * 7);
    p.group.position.y = PILES[i].y + p.lift * 0.022;
    p.aura.material.opacity = p.lift * 0.5 + (state === 'seat' ? 0.07 + 0.04 * Math.sin(time.value * 1.5 + i * 1.4) : 0);
  });
  for (const l of nook.lights) {
    const f = 1 + (calm ? 0 : 0.05 * Math.sin(time.value * 7 + l.seed) * Math.sin(time.value * 3.1 + l.seed * 2));
    l.light.intensity = l.base * f;
    l.halo.material.opacity = l.halo.userData.base * f;
  }
  nook.rays.forEach((r, i) => (r.material.opacity = r.userData.base * (0.75 + 0.25 * Math.sin(time.value * 0.3 + i))));
  if (her?.object.visible && (!calm || frames < 3)) her.update(dt);
  if (state === 'walk') walkTick(dt);
  placeCamera(dt);
  // the leaves' shadows drift, slowly enough to draw only now and then
  if ((state === 'walk' && frames % (phone ? 4 : 2) === 0) || (!calm && frames % (phone ? 12 : 5) === 0)) renderer.shadowMap.needsUpdate = true;
  if (frames === 0) renderer.shadowMap.needsUpdate = true;
  if (frames === 1) nook.look(renderer, scene);
  finish.render(scene, camera);
  if (state === 'seat') nook.piles.forEach((p, i) => {
    spot.set(0, 0, CARD.h / 2 + 0.11).applyMatrix4(p.group.matrixWorld).project(camera);
    labels[i].style.transform = `translate(-50%,0) translate(${((spot.x + 1) / 2) * innerWidth}px,${((1 - spot.y) / 2) * innerHeight}px)`;
    labels[i].classList.toggle('lit', hover === i + 1);
  });
  frames++;
}
let last = performance.now();
const loop = (now) => {
  requestAnimationFrame(loop);
  if (document.hidden) return void (last = now);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tick(dt);
};
placeCamera(0);
performance.mark('paints');
await finish.ready(scene, camera);
performance.mark('first');
const shot = params.get('shot'), arriving = shot === null && params.has('walk') && params.has('via');
if (arriving) { await setOut('path'); blend = null; }
tick(0.016);
tick(0.016);
performance.mark('ready');
await stage(1);
$('loading').classList.add('gone');
document.body.classList.add('ready');
gardenGuide('oracle');
setTimeout(() => document.documentElement.classList.remove('arriving'), 1200);
if (shot !== null) {
  // (?shot or ?shot=<view>: the nook alone, held still, for tools/shots)
  document.documentElement.classList.add('shot');
  if (her) her.object.visible = false;
  goTo(VIEWS[shot] ? shot : 'far', 0);
  for (let i = 0; i < 3; i++) tick(0.016);
  setTimeout(() => (window.__shotReady = true), 600);
} else {
  goTo('path', 4);
  her?.act('welcome', 4);
}
// (for checking the place by eye: go to a view, step it by hand)
window.__place = { VIEWS, eye, nook, renderer, scene, camera, finish, choose, putBack, sit, setOut, sitDown, get walk() { return walk; }, spots: [tableSpot], tick, get state() { return state; }, frames: () => frames };
requestAnimationFrame(loop);
if (!arriving) $('sit').focus({ preventScroll: true });
if (params.has('seat')) sit();
else if (params.has('walk')) setOut('path');
