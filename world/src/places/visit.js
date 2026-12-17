// A visit to one of the Garden's places: the veil, the way in, the seat, the things you can touch and the panels they
// open, the same in every place. A place gives its build, its views and its spots (see grove.js for the shape).
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, createFinish, ease, glow, lerp, time, V } from './kit.js';
import { workshop } from './props.js';
import { visited } from './keep.js';

const params = new URLSearchParams(location.search);
export const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;

/** Makes an element: h('p.note', { id: 'x', onclick }, 'text', child) */
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
export const button = (label, onclick, kind = '') => h(`button.gbtn${kind ? `.${kind}` : ''}`, { type: 'button', onclick }, label);
export const link = (label, href, kind = 'quiet') => h(`a.gbtn.${kind}`, { href, ...(/^https?:/.test(href) ? { target: '_blank', rel: 'noopener' } : {}) }, label);
export const row = (...kids) => h('div.reader-row', ...kids);
/** Buttons where one is chosen at a time. */
export function choices(label, items, onpick, chosen) {
  const g = h('div.choices', { role: 'group', 'aria-label': label });
  for (const [value, text] of items) {
    const b = button(text, () => { for (const x of g.children) x.setAttribute('aria-pressed', String(x === b)); onpick(value); }, 'quiet');
    b.setAttribute('aria-pressed', String(value === chosen));
    g.append(b);
  }
  return g;
}

/** The other places, for "Garden paths". */
export const PLACES = [
  ['self', 'Tree of Self', './index.html'], ['oracle', 'Oracle Nook', './oracle.html'], ['grove', 'Quiet Grove', './grove.html'], ['pool', 'Reflection Pool', './pool.html'],
  ['moon', 'Moon Garden', './moon.html'], ['intuition', 'Star Observatory', './observatory.html'], ['water', 'Healing Waters', './water.html'], ['sun', 'Sun Terrace', './sun.html'],
  ['library', 'Wisdom Library', './library.html'], ['atlas', 'Personal Atlas', './atlas.html'], ['crypt', 'The Shadow Crypt', './crypt.html'], ['labyrinth', 'The Labyrinth', './labyrinth.html'],
];
export const BUILT = new Set(['self', 'oracle', 'grove', 'pool', 'moon', 'intuition', 'water', 'sun', 'library', 'atlas', 'crypt', 'labyrinth']);

export async function visit(def) {
  // ---- what sits over the picture ------------------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  document.documentElement.classList.toggle('calm', calm);
  const canvas = $('view'), bar = $('loading-bar'), veilLine = $('loading-line');
  const stage = async (k, line) => { bar.style.width = `${Math.round(k * 100)}%`; if (line) veilLine.textContent = line; await new Promise((r) => setTimeout(r)); };
  const sitButton = h('button.gbtn.big', { type: 'button', id: 'sit' }, def.sit);
  const lineText = h('p'), line = h('div.plaque.line', { 'aria-hidden': 'true' }, h('p.eyebrow', 'Lumina'), lineText), live = h('p.sr', { role: 'status' });
  const labelBox = h('div', { id: 'piles', role: 'group', 'aria-label': `Things to touch in ${def.name}` });
  const reader = h('section.plaque.reader', { 'aria-label': 'Open panel', hidden: true });
  document.body.append(h('div', { id: 'begin' }, sitButton), line, live, labelBox, reader);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    veilLine.replaceChildren('This place needs WebGL 2. ', h('a', { href: def.painted }, 'Open the painted page instead'), '.');
    throw new Error('no WebGL 2');
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    veilLine.replaceChildren('The picture was lost. ', h('a', { href: location.href }, 'Come back in'), '.');
    $('loading').classList.remove('gone');
  });
  const full = Math.min(devicePixelRatio || 1, Number(params.get('dpr')) || (phone ? 1.4 : 1.6));
  let sharp = full;
  renderer.setPixelRatio(sharp);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = def.exposure ?? 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(def.background ?? '#62754e');
  if (def.fog) scene.fog = new THREE.FogExp2(def.fog[0], def.fog[1]);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 160);

  // ---- the place --------------------------------------------------------------------------------------------------------
  await stage(0.12, def.lines?.[0] ?? 'Finding the path');
  const w = workshop({ phone });
  const world = (await def.build(w)) ?? {};
  w.finish();
  scene.add(w.root);
  await stage(0.7, 'Asking Lumina in');
  let her = null;
  if (def.lumina) {
    try {
      const { standIn } = await import('./lumina.js');
      const lit = def.lumina, at = V(lit.at[0], lit.at[1] ?? w.ground(lit.at[0], lit.at[2]) + 0.015, lit.at[2]);
      her = await standIn({ at, face: lit.face ?? Math.atan2(lit.toward[0] - at.x, lit.toward[1] - at.z), sun: V(...lit.sun).normalize(), sunColor: new THREE.Color(lit.sunColor).multiplyScalar(lit.sunStrength ?? 1.6),
        sky: new THREE.Color(lit.sky), lamp: V(...lit.lamp), lampColor: new THREE.Color(lit.lampColor ?? '#ffa550').multiplyScalar(lit.lampStrength ?? 2) });
      scene.add(her.object);
    } catch (e) {
      console.warn('Lumina could not come', e);
    }
  }
  await stage(0.9, def.lines?.[1] ?? 'Letting the light in');

  // ---- where the eye is ------------------------------------------------------------------------------------------------
  const VIEWS = Object.fromEntries(Object.entries(def.views).map(([k, v]) => [k, { at: V(...v.at), to: V(...v.to), wide: v.wide ?? 68, tall: v.tall ?? 0.62, shift: v.shift ?? 0 }]));
  const first = VIEWS.far ?? VIEWS.path;
  const eye = { at: first.at.clone(), to: first.to.clone(), wide: first.wide, tall: first.tall, shift: 0 };
  let glide = null, place = 'path';
  function goTo(name, seconds = 2.4, shift) {
    const v = typeof name === 'string' ? VIEWS[name] : name;
    if (calm) seconds = 0;
    if (glide) { const g = glide; glide = null; g.done(); }
    look.tyaw = look.tpitch = 0;
    return new Promise((done) => {
      glide = { a: { at: eye.at.clone(), to: eye.to.clone(), wide: eye.wide, tall: eye.tall, shift: eye.shift }, b: v, shift: shift ?? v.shift, t: 0, seconds, done };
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
    eye.tall = lerp(a.tall, b.tall, e);
    eye.shift = lerp(a.shift, glide.shift, e);
    if (k >= 1) { const { done } = glide; glide = null; done(); }
  }
  const look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, px: 0, py: 0 };
  const dir = V();
  function placeCamera(dt) {
    stepGlide(dt);
    const k = Math.min(1, dt * 5);
    look.yaw += (look.tyaw - look.yaw) * k;
    look.pitch += (look.tpitch - look.pitch) * k;
    camera.position.copy(eye.at);
    if (!calm) { camera.position.x += look.px * 0.05; camera.position.y += Math.sin(time.value * 0.9) * 0.004 - look.py * 0.025; }
    dir.copy(eye.to).sub(camera.position);
    const yaw = Math.atan2(dir.x, dir.z) + look.yaw, pitch = clamp(Math.asin(dir.y / dir.length()) + look.pitch, -1.4, 1.4);
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.x + Math.sin(yaw) * Math.cos(pitch), camera.position.y + Math.sin(pitch), camera.position.z + Math.cos(yaw) * Math.cos(pitch));
    const wide = innerWidth, high = innerHeight, aspect = wide / high, half = Math.tan(((eye.wide / 2) * Math.PI) / 180);
    camera.fov = Math.min(100, (2 * Math.atan(Math.max((half / Math.max(aspect, 0.01)) * (aspect < 1 ? eye.tall : 1), half / 1.78)) * 180) / Math.PI);
    camera.aspect = aspect;
    const s = eye.shift;
    if (s > 0.001) camera.setViewOffset(wide, high, aspect > 1 ? wide * 0.22 * s : 0, aspect > 1 ? 0 : high * 0.24 * s, wide, high);
    else if (aspect < 1) camera.setViewOffset(wide, high, 0, -high * 0.05, wide, high);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ---- what Lumina says --------------------------------------------------------------------------------------------------
  let typing = 0;
  function say(text) {
    clearInterval(typing);
    line.classList.toggle('on', !!text);
    live.textContent = text || '';
    if (!text) return;
    if (calm) { lineText.textContent = text; return; }
    let i = 0;
    lineText.textContent = '';
    her?.act('talk', Math.min(6, 1 + text.length * 0.035));
    typing = setInterval(() => { lineText.textContent = text.slice(0, (i += 1)); if (i >= text.length) clearInterval(typing); }, 30);
  }

  // ---- the things to touch -----------------------------------------------------------------------------------------------
  let state = 'path'; // path | going | here | panel
  let hover = null, closing = null, opened = null;
  const ctx = { world, w, scene, renderer, camera, THREE, say, goTo, her, h, button, link, row, choices, close, open: openSpot, get state() { return state; }, refresh: () => (renderer.shadowMap.needsUpdate = true) };
  const spots = def.spots(ctx).map((s) => {
    const at = V(...s.at), el = h('button.pile-label', { type: 'button', 'aria-label': `${s.label}. ${s.hint}` }, h('b', s.label), h('small', s.hint));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...(s.size ?? [0.6, 0.6, 0.6])), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(s.hit ? V(...s.hit) : at);
    const aura = glow(hit.position.clone(), s.aura ?? 1.1, s.color ?? '#ffc873', 0);
    scene.add(hit, aura);
    const spot = { ...s, at, el, hitMesh: hit, auraSprite: aura, lit: 0 };
    hit.userData.spot = spot;
    el.onclick = () => openSpot(spot.id);
    el.onpointerenter = el.onfocus = () => setHover(spot);
    el.onpointerleave = el.onblur = () => setHover(null);
    labelBox.append(el);
    return spot;
  });
  function setHover(s) {
    if (hover === s) return;
    hover = s;
    her?.lookAt(s ? s.hitMesh.position : V(eye.at.x, eye.at.y, eye.at.z));
    canvas.style.cursor = s && state === 'here' ? 'pointer' : '';
  }
  function here(from) {
    state = 'here';
    place = 'seat';
    document.body.classList.add('seated');
    setHover(null);
    if (from) from.el.focus({ preventScroll: true });
  }
  async function sit() {
    if (state !== 'path') return;
    state = 'going';
    document.body.classList.add('begun');
    visited(def.id);
    await goTo('seat', def.walk ?? 3.6);
    here();
    say(def.hello);
  }
  sitButton.onclick = sit;

  async function openSpot(id) {
    const s = spots.find((x) => x.id === id);
    if (!s || (state !== 'here' && state !== 'panel')) return;
    if (state === 'panel') { closing?.(); closing = null; }
    if (s.href) { location.href = s.href; return; }
    state = 'panel';
    opened = s;
    document.body.classList.remove('seated');
    say('');
    her?.lookAt(s.hitMesh.position);
    her?.act('offer', 2.6);
    const title = h('h2', { tabindex: '-1' }, s.title ?? s.label), body = h('div.reader-body');
    const back = button(s.back ?? `Back to ${def.short ?? def.name}`, close, 'quiet');
    reader.replaceChildren(h('p.eyebrow', s.eyebrow ?? def.name), title, body, h('div.reader-row.reader-foot', back));
    reader.classList.toggle('bare', !!s.bare);
    closing = s.open?.(body, { ...ctx, spot: s, foot: back.parentElement, title }) ?? null;
    if (closing && typeof closing.then === 'function') closing = await closing;
    reader.hidden = false;
    reader.scrollTop = 0;
    goTo(s.view ?? 'seat', 2, s.bare ? 0 : 1);
    requestAnimationFrame(() => { reader.classList.add('on'); title.focus({ preventScroll: true }); });
    if (calm) reader.classList.add('on');
  }
  async function close() {
    if (state !== 'panel') return;
    state = 'going';
    closing?.();
    closing = null;
    reader.classList.remove('on');
    setTimeout(() => { if (state !== 'panel') { reader.hidden = true; reader.replaceChildren(); } }, calm ? 0 : 450);
    const s = opened;
    opened = null;
    await goTo('seat', 1.8);
    if (state === 'going') here(s);
  }

  // ---- garden paths: the other places -------------------------------------------------------------------------------------
  const paths = h('div.paths', { hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Garden paths' });
  const pathsButton = button('Garden paths', () => showPaths(true), 'quiet');
  const pathsClose = button('Close', () => showPaths(false), 'quiet');
  paths.append(h('div.plaque.paths-in', h('p.eyebrow', 'Garden of Many Selves'), h('h2', 'Where next?'),
    h('ul', ...PLACES.filter(([id]) => BUILT.has(id)).map(([id, name, href]) => h('li', h('a', { href, 'aria-current': id === def.id ? 'page' : null, style: `background-image:url(../ui/thumbs/${id}-path.webp)` }, h('span', name))))),
    h('div.reader-row', link('The painted map', '../map.html'), pathsClose)));
  document.body.append(paths);
  function showPaths(on) { paths.hidden = !on; (on ? paths.querySelector('a') : pathsButton).focus({ preventScroll: true }); }
  paths.onclick = (e) => { if (e.target === paths) showPaths(false); };
  $('actions').prepend(pathsButton);

  // ---- pointer and keys ----------------------------------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const spotAt = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(spots.map((s) => s.hitMesh))[0]?.object.userData.spot ?? null;
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: look.tyaw, pitch: look.tpitch, far: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    look.px = (e.clientX / innerWidth) * 2 - 1;
    look.py = (e.clientY / innerHeight) * 2 - 1;
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 2.2 / innerHeight, reach = def.reach ?? [0.9, 0.5];
      drag.far = Math.max(drag.far, Math.hypot(dx, dy));
      look.tyaw = clamp(drag.yaw + dx * k * 0.55, -reach[0], reach[0]);
      look.tpitch = clamp(drag.pitch + dy * k * 0.4, -0.35, reach[1]);
    } else if (state === 'here') setHover(spotAt(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    const tap = drag && drag.far < 8;
    drag = null;
    if (!tap) return;
    if (state === 'path') sit();
    else if (state === 'here') { const s = spotAt(e); if (s) openSpot(s.id); else world.tap?.(ray, ctx); }
    else if (state === 'panel') { ray.setFromCamera(mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera); world.tap?.(ray, ctx); }
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!paths.hidden) showPaths(false); else if (state === 'panel') close(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,a,video,audio,input,textarea,select')) return;
    if (state === 'path' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sit(); }
    else if (state === 'here' && spots[Number(e.key) - 1]) openSpot(spots[Number(e.key) - 1].id);
  });

  // ---- the loop ------------------------------------------------------------------------------------------------------------
  const finish = createFinish(renderer, def.finish);
  function fit() {
    renderer.setPixelRatio(sharp);
    renderer.setSize(innerWidth, innerHeight, false);
    w.setView(renderer.domElement.height);
  }
  addEventListener('resize', fit);
  fit();
  const spotPos = V();
  function placeLabels() {
    const placed = [];
    for (const s of spots) {
      spotPos.copy(s.at).project(camera);
      const wide = s.el.offsetWidth, high = s.el.offsetHeight, off = spotPos.z > 1;
      let x = clamp(((spotPos.x + 1) / 2) * innerWidth, wide / 2 + 10, innerWidth - wide / 2 - 10), y = clamp(((1 - spotPos.y) / 2) * innerHeight, innerHeight * 0.2, innerHeight - high - 16);
      // two that would touch: the later one steps down out of the way
      for (let n = 0; n < 4; n++) for (const p of placed) if (Math.abs(p.x - x) < (p.wide + wide) / 2 + 8 && Math.abs(p.y - y) < high + 8) y = p.y + high + 10;
      if (y > innerHeight - high - 10) y = placed.reduce((m, p) => Math.min(m, p.y), y) - high - 10;
      placed.push({ x, y, wide });
      s.el.style.transform = `translate(-50%,0) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      s.el.classList.toggle('lit', hover === s);
      s.el.classList.toggle('off', off);
    }
  }
  let frames = 0, slow = 0, fast = 0;
  function tick(dt) {
    if (!calm) time.value += dt;
    for (const s of spots) {
      s.lit += ((state === 'here' && hover === s ? 1 : 0) - s.lit) * Math.min(1, dt * 7);
      s.auraSprite.material.opacity = s.lit * 0.42 + (state === 'here' ? 0.06 + 0.04 * Math.sin(time.value * 1.5 + s.at.x * 3) : 0);
    }
    w.update(dt);
    world.update?.(dt, ctx);
    if (her && (!calm || frames < 3)) her.update(dt);
    placeCamera(dt);
    if (frames === 0 || (!calm && frames % (phone ? 14 : 6) === 0)) renderer.shadowMap.needsUpdate = true;
    world.before?.(renderer, scene, camera);
    w.before(renderer, scene, camera);
    finish.render(scene, camera);
    if (state === 'here') placeLabels();
    frames++;
  }
  // a slow device gets a softer picture rather than a slow one
  function pace(ms) {
    if (frames < 40 || params.has('dpr')) return;
    slow = ms > 42 ? slow + 1 : Math.max(0, slow - 1);
    fast = ms < 12 ? fast + 1 : 0;
    if (slow > 45 && sharp > 0.65) { sharp = Math.max(0.65, sharp * 0.82); slow = 0; fit(); }
  }
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (document.hidden) return void (last = now);
    const ms = now - last;
    last = now;
    if (ms < 250) pace(ms);
    tick(Math.min(0.1, ms / 1000));
  };
  placeCamera(0);
  await finish.ready(scene, camera);
  tick(0.016);
  tick(0.016);
  await stage(1);
  $('loading').classList.add('gone');
  document.body.classList.add('ready');
  goTo('path', 4);
  her?.lookAt(VIEWS.path.at);
  her?.act('welcome', 4);
  // (for checking the place by eye: step it by hand)
  window.__place = { VIEWS, eye, world, w, renderer, scene, camera, finish, spots, sit, open: openSpot, close, tick, goTo, look, get state() { return state; }, frames: () => frames, sharp: () => sharp };
  requestAnimationFrame(loop);
  sitButton.focus({ preventScroll: true });
  if (params.has('seat')) sit();
  return ctx;
}
