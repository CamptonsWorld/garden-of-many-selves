import { roomRenderer } from '../lib/room-renderer.js';
import {graphics} from '../lib/graphics.js';
// A visit to one of the Garden's places: the veil, the way in, the seat, the things you can touch and the panels they
// open, the same in every place. A place gives its build, its views and its spots (see grove.js for the shape).
import * as THREE from '../../vendor/three/three.module.js';
import { gardenControls } from '../lib/controls.js';
import { gardenGuide } from '../lib/guide.js';
import { calm, clamp, createFinish, ease, glow, lerp, time, V } from './kit.js';
import { BUILT, PLACES } from './list.js';
import { workshop } from './props.js';
import { visited } from './keep.js';
import { walkingAs, walkWords } from './self.js';
import { roomSound } from '../../../ui/woodland.js';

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
/** Puts the focus on something without a ring round it; the ring comes back with the first key somebody presses. */
export function quietFocus(el) {
  el.classList.add('arrived');
  el.focus({ preventScroll: true });
  addEventListener('keydown', () => el.classList.remove('arrived'), { once: true });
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

export { BUILT, PLACES };

/** Eases the camera over from where it is now to wherever it is put each frame. Call it after placing; true when it is there. */
export function carryOver(camera, seconds = 1.3) {
  const at = camera.position.clone(), turn = camera.quaternion.clone(), fov = camera.fov;
  let t = 0;
  return (dt) => {
    const k = ease(clamp((t += dt / seconds)));
    camera.position.lerpVectors(at, camera.position, k);
    camera.quaternion.slerpQuaternions(turn, camera.quaternion, k);
    camera.fov = lerp(fov, camera.fov, k);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return k >= 1;
  };
}
/** The hint and the thumb's ring for walking; the wheel brings the eye nearer. (The keys are the page's own.) */
export function walkControls({ canvas, phone, walk, on }) {
  const how = h('p.how', phone ? 'Slide your thumb to walk, drag to look round, or tap where you want to go. The buttons open things, jump, fly and sit.' : 'W A S D or arrow keys to walk, Shift to hurry, drag to look round, or click where you want to go. E opens what you are beside. G to fly: Space rises, C sinks.');
  const knob = h('i'), ring = h('div.stick', { 'aria-hidden': 'true' }, knob);
  let hold = null;
  const slide = (e) => {
    const b = ring.getBoundingClientRect(), half = b.width / 2;
    let x = (e.clientX - b.left - half) / (half * 0.72), y = (e.clientY - b.top - half) / (half * 0.72);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    walk().stick.x = x;
    walk().stick.y = -y;
    knob.style.transform = `translate(${x * half * 0.6}px,${y * half * 0.6}px)`;
  };
  const rest = () => { hold = null; if (walk()) walk().stick.x = walk().stick.y = 0; knob.style.transform = ''; };
  ring.addEventListener('pointerdown', (e) => { if (!walk()) return; hold = e.pointerId; ring.setPointerCapture(hold); slide(e); });
  ring.addEventListener('pointermove', (e) => { if (hold === e.pointerId) slide(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ring.addEventListener(n, rest);
  addEventListener('blur', () => walk()?.still());
  addEventListener('keyup', (e) => walk()?.key(e.code, false));
  canvas.addEventListener('wheel', (e) => { if (on()) { e.preventDefault(); walk().zoom(Math.sign(e.deltaY)); } }, { passive: false });
  return { how, ring, rest };
}

/** "Garden paths": the way to every other place. Returns { button, isOpen(), show(on) }. */
export function gardenPaths(mine) {
  roomSound(mine, document.querySelector('.hud-actions'));
  const host = ['water','oracle'].includes(mine);
  if (host) {
    const url = mine==='water' ? '../services.html?from=water' : '../explore.html?from=oracle#reading';
    const label = mine==='water' ? 'Sessions with Dani' : 'Readings with Dani';
    const invite = h('a.dani-visit',{href:url},h('img',{src:'../art/dani.webp',alt:''}),h('span',label));
    document.getElementById('begin')?.append(invite);
  }
  const paths = h('div.paths', { hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Garden paths' });
  const open = button('Garden paths', () => showPaths(true), 'quiet');
  const pathsClose = button('Close', () => showPaths(false), 'quiet');
  const trail = window.GardenTrail;
  const byId = new Map(PLACES.map(p => [p[0],p]));
  const from = mine === 'intuition' ? 'observatory' : mine === 'self' || mine === 'fairy' ? 'index' : mine;
  byId.set('campfire',['campfire','The Campfire','../campfire.html?from=world-'+from]);
  const destinations = trail ? trail.loop.map(id => byId.get(id)) : PLACES;
  const next = trail && trail.loop.includes(mine) && byId.get(trail.adjacent(mine,1));
  paths.append(h('div.plaque.paths-in', h('p.eyebrow', 'Garden of Many Selves'), h('h2', 'Where next?'),
    h('div.reader-row', next && link('Walk on to '+next[1],next[2],'primary'), mine !== 'heart' && link('Heart of the Tree','./heart.html'), mine !== 'fairy' && link('Fairy House','./fairy.html'), link('My garden plot','../intentions.html#plots'),link('Daily Tending','../tending.html')),
    h('ul', ...destinations.filter(([id]) => id==="campfire" || BUILT.has(id)).map(([id, name, href]) => h('li', h('a', { href, 'aria-current': id === mine ? 'page' : null, style: `background-image:url(../ui/thumbs/${id}-path.webp)` }, h('span', name))))),
    h('div.reader-row', link('The painted map', '../map.html'),
      mine !== 'atlas' && link('Personal Atlas in 3D', byId.get('atlas')[2]),
      link('Painted Atlas', '../atlas.html?from=map'), pathsClose)));
  document.body.append(paths);
  function showPaths(on) { paths.hidden = !on; for (const x of document.body.children) if (x !== paths) x.inert = on; (on ? paths.querySelector('a') : open).focus({ preventScroll: true }); }
  paths.onclick = (e) => { if (e.target === paths) showPaths(false); };
  return { button: open, isOpen: () => !paths.hidden, show: showPaths };
}

export async function visit(def) {
  // (tools/island takes a place's build to stand it on the island: it wants the definition, not the visit)
  if (globalThis.GARDEN_TAKE) return globalThis.GARDEN_TAKE(def);
  // ---- what sits over the picture ------------------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  document.documentElement.classList.toggle('calm', calm);
  const canvas = $('view'), bar = $('loading-bar'), veilLine = $('loading-line');
  const stage = async (k, line) => { bar.style.width = `${Math.round(k * 100)}%`; if (line) veilLine.textContent = line; await new Promise((r) => setTimeout(r)); };
  const sitButton = h('button.gbtn.big', { type: 'button', id: 'sit' }, def.sit);
  const lineText = h('p'), line = h('div.plaque.line', { 'aria-hidden': 'true' }, h('p.eyebrow', 'Lumina'), lineText), live = h('p.sr', { role: 'status' });
  const labelBox = h('div', { id: 'piles', role: 'group', 'aria-label': `Things to touch in ${def.name}` });
  const reader = h('section.plaque.reader', { 'aria-label': 'Open panel', hidden: true });
  // (walking is a second way to be here, where the place has room for it: `roam`, see walk.js)
  // (it is Lumina who walks, or the person's own figure if they made one and chose to walk as it: self.js)
  let me = null, words = walkWords(false);
  const walkIn = def.roam && button(words.walkIn, () => setOut('path'), 'quiet'), change = def.roam && button(words.walk, () => (state === 'walk' ? sitDown() : setOut('seat')), 'quiet');
  const controls = def.roam && walkControls({ canvas, phone, walk: () => walk, on: () => state === 'walk' }), how = controls?.how;
  document.body.append(h('div', { id: 'begin' }, sitButton, walkIn || null), line, live, labelBox, reader);
  if (def.roam) document.body.append(h('div', { id: 'modes' }, change, how), controls.ring);

  const renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }, def.id === 'cove' ? '../cove.html#quiet' : def.painted, def.id === 'cove' ? 'Sit by the water' : undefined);
  let sharp = graphics.sharp();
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
  await stage(0.7, def.lumina?.stand === false ? 'Letting the light settle' : 'Asking Lumina in');
  let her = null, light = null;
  if (def.lumina) {
    try {
      const lit = def.lumina, at = V(lit.at[0], lit.at[1] ?? w.ground(lit.at[0], lit.at[2]) + 0.015, lit.at[2]);
      light = { sun: V(...lit.sun).normalize(), sunColor: new THREE.Color(lit.sunColor).multiplyScalar(lit.sunStrength ?? 1.6),
        sky: new THREE.Color(lit.sky), lamp: V(...lit.lamp), lampColor: new THREE.Color(lit.lampColor ?? '#ffa550').multiplyScalar(lit.lampStrength ?? 2) };
      if (lit.stand !== false) {
        const { standIn } = await import('./lumina.js');
        her = await standIn({ at, face: lit.face ?? Math.atan2(lit.toward[0] - at.x, lit.toward[1] - at.z), ...light });
        scene.add(her.object);
      }
    } catch (e) {
      console.warn('Lumina could not come', e);
    }
  }
  await stage(0.9, def.lines?.[1] ?? 'Letting the light in');

  // ---- where the eye is ------------------------------------------------------------------------------------------------
  const VIEWS = Object.fromEntries(Object.entries(def.views).map(([k, v]) => [k, { at: V(...v.at), to: V(...v.to), wide: v.wide ?? 68, tall: v.tall ?? 0.62, shift: v.shift ?? 0 }]));
  if (def.roam) {
    // (the eye behind her as she steps in: the picture tools/shots takes of a place, and what a doorway shows of it)
    const roam = { ...def.roam, ...world.roam }, [sx, sz] = roam.from, f = roam.face ?? [0, 0], yaw = Math.atan2(f[0] - sx, f[1] - sz), c = Math.cos(0.16), far = roam.eye ?? 3.3;
    const from = V(sx - Math.cos(yaw) * 0.42, (roam.y ?? w.ground(sx, sz)) + 1.32, sz + Math.sin(yaw) * 0.42);
    VIEWS.walk = { at: from.clone().add(V(-Math.sin(yaw) * c * far, Math.sin(0.16) * far, -Math.cos(yaw) * c * far)), to: V(from.x + Math.sin(yaw) * c * 6, from.y - Math.sin(0.16) * 6 + 0.12, from.z + Math.cos(yaw) * c * 6), wide: 84.4, tall: 0.62, shift: 0 };
  }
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
    if (state === 'walk') {
      walk.follow(dt);
      if (blend?.(dt)) blend = null;
      return;
    }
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
    clearInterval(typing); her?.caption();
    line.classList.toggle('on', !!text);
    live.textContent = text || '';
    // (how far down her words reach, so that on a phone the corner lantern sits below them: ui/garden-guide.css)
    if (text) lineText.textContent = text;
    document.body.style.setProperty('--line-foot', text ? `${line.offsetTop + line.offsetHeight}px` : '0px');
    if (!text) return;
    if (calm) { lineText.textContent = text; return; }
    let i = 0;
    lineText.textContent = '';
    her?.act('talk', Math.min(6, 1 + text.length * 0.035));
    typing = setInterval(() => {
      lineText.textContent = text.slice(0, ++i);
      her?.caption(text[i - 1]);
      if (i >= text.length) { clearInterval(typing); her?.caption(); }
    }, 30);
  }

  // ---- the things to touch -----------------------------------------------------------------------------------------------
  let state = 'path'; // path | going | here | walk | panel
  let walk = null, blend = null, home = 'seat', told = null; // (home: where a panel closes to, the seat or her feet)
  // who walks here: asked once the page is up, and again if the character is changed (in another tab, say)
  async function whoWalks() {
    if (walk) return;   // (whoever set out keeps walking until the page is left)
    const next = await walkingAs();
    if (walk) return;
    me = next; words = walkWords(!!me);
    if (!walkIn.disabled) walkIn.textContent = words.walkIn;
    if (!change.disabled && state !== 'walk' && state !== 'going') change.textContent = words.walk;
  }
  let who = Promise.resolve();
  if (def.roam) { who = whoWalks(); addEventListener('garden-character', whoWalks); addEventListener('storage', (e) => { if (!e.key || e.key === 'garden-character-v1') whoWalks(); }); }
  let hover = null, closing = null, opened = null;
  const ctx = { world, w, scene, renderer, camera, THREE, say, goTo, her, h, button, link, row, choices, close, open: openSpot, get state() { return state; }, get walking() { return home === 'walk'; }, get feet() { return walk?.walker.feet; }, get facing() { return walk?.walker.yaw ?? 0; }, get going() { return !!walk?.asked; }, walkTo: (x, z) => walk?.go(V(x, 0, z)), step: (x, z, yaw) => { walk.still(); walk.stand(x, z, yaw); walking(); }, refresh: () => (renderer.shadowMap.needsUpdate = true) };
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
    if (!s || (state !== 'here' && state !== 'panel' && state !== 'walk')) return;
    if (state === 'panel') { closing?.(); closing = null; }
    if (s.href) { if (s.enter) s.enter(ctx); else location.href = s.href; return; }
    if (state === 'walk') { walk.still(); eyeFromCamera(); document.body.classList.remove('walking'); }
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
    const end = (await s.open?.(body, { ...ctx, spot: s, foot: back.parentElement, title })) ?? null;
    if (state !== 'panel' || opened !== s) { end?.(); return; } // closed, or another opened, while this one was loading
    closing = end;
    reader.hidden = false;
    reader.scrollTop = 0;
    goTo(s.view ?? 'seat', 2, s.bare ? 0 : 1);
    requestAnimationFrame(() => { if (state !== 'panel' || opened !== s) return; reader.classList.add('on'); title.focus({ preventScroll: true }); });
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
    if (home === 'walk') { if (glide) { const g = glide; glide = null; g.done(); } walking(); return; }
    await goTo('seat', 1.8);
    if (state === 'going') here(s);
  }

  // ---- walking it as Lumina ------------------------------------------------------------------------------------------------
  /** The glide's eye, put where the camera is now. */
  function eyeFromCamera() {
    camera.getWorldDirection(dir);
    eye.at.copy(camera.position);
    eye.to.copy(camera.position).addScaledVector(dir, 4);
    eye.wide = (2 * Math.atan((Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.aspect, 0.01)) / (camera.aspect < 1 ? eye.tall : 1)) * 180) / Math.PI;
    eye.shift = 0;
    look.yaw = look.pitch = look.tyaw = look.tpitch = 0;
  }
  function walking() {
    blend = calm ? null : carryOver(camera);
    state = 'walk';
    document.body.classList.add('walking');
    setHover(null);
    canvas.focus({ preventScroll: true });
  }
  /** Out of the seat, or in from the path, on her own feet. */
  async function setOut(from) {
    if (!def.roam || (state !== 'path' && state !== 'here')) return;
    const asking = from === 'path' ? walkIn : change;
    state = 'going';
    if (!walk) {
      asking.disabled = true;
      await who;   // (the answer may still be on its way)
      asking.textContent = words.ready;
      live.textContent = words.readyLive;
      try {
        const { createWalk } = await import('./walk.js');
        walk = await createWalk({ w, scene, camera, lit: light, roam: { ...def.roam, ...world.roam }, spots, as: me });
        if (!walk.own && me) { me = null; words = walkWords(false); walkIn.textContent = words.walkIn; }   // (their figure could not come: Lumina walks)
        // her familiar, if one has been chosen, keeps her company (the character page is where it is chosen)
        import('./companion.js').then(({ createCompanion }) => { friend = createCompanion({ scene, feet: () => walk.walker.feet, yaw: () => walk.walker.yaw, floorAt: walk.floorAt, flying: () => walk.flying }); }).catch(() => {});
      } catch (e) {
        console.warn('Walking could not start', e);
        asking.textContent = words.cannot;
        state = from === 'path' ? 'path' : 'here';
        return;
      }
      asking.disabled = false;
      asking.textContent = asking === walkIn ? words.walkIn : words.walk;
    }
    visited(def.id);
    say('');
    document.body.classList.add('begun');
    document.body.classList.remove('seated');
    if (from === 'path' || !her) walk.stand();
    else walk.stand(...(def.roam.rise ?? [her.object.position.x, her.object.position.z]), her.object.rotation.y);
    if (her) her.object.visible = false;
    walk.hide(false);
    home = 'walk';
    change.textContent = 'Sit down';
    if (glide) { const g = glide; glide = null; g.done(); }
    walking();
    live.textContent = how.textContent;
  }
  async function sitDown() {
    if (state !== 'walk') return;
    state = 'going';
    home = 'seat';
    // There will be no more walking frames to hide the stick or clear a nearby action.
    syncWalkControls();
    walk.still();
    eyeFromCamera();
    document.body.classList.remove('walking');
    change.textContent = words.walk;
    walk.hide(true);
    if (her) her.object.visible = true;
    await goTo('seat', 2.4);
    if (state === 'going') { here(); change.focus({ preventScroll: true }); }
  }
  const mark = glow(V(0, -9, 0), 0.5, '#ffd27a', 0);
  if (def.roam) scene.add(mark);
  /** Sends her where you tapped. */
  function send(e) {
    let s = spotAt(e);
    const at = walk.hit(ray.ray);
    // (not through a wall)
    if (s && s !== walk.near && at && camera.position.distanceTo(at) < camera.position.distanceTo(s.hitMesh.position) - Math.max(1, ...(s.size ?? []))) s = null;
    if (s && s === walk.near) return openSpot(s.id);
    const to = s ? s.hitMesh.position : at;
    if (!to) return;
    walk.go(to, s);
    mark.position.copy(s ? to : at).y += 0.06;
    mark.userData.life = 1;
  }
  function syncWalkControls() {
    if (gc) {
      const want = state === 'walk' && !paths.isOpen();
      if (want !== gcOn) { gcOn = want; gc.enable(want); }
      const n = want ? walk.near : null;
      if (n !== gcNear) { gcNear = n; gc.setInteract(n ? { label: n.label, run: () => openSpot(n.id), key: false } : null); }
    }
  }
  function walkTick(dt) {
    syncWalkControls();
    walk.step(dt, state !== 'walk' || paths.isOpen());
    friend?.update(dt, !walk.hidden && (state === 'walk' || state === 'panel'));
    mark.material.opacity = 0.75 * (mark.userData.life = Math.max(0, (mark.userData.life ?? 0) - dt * 0.9));
    if (state === 'panel') {
      // she steps out of the picture if she is between the eye and the thing
      const b = walk.body.position, ax = eye.at.x, az = eye.at.z, dx = eye.to.x - ax, dz = eye.to.z - az, k = clamp(((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz || 1));
      walk.hide(Math.hypot(b.x - ax - dx * k, b.z - az - dz * k) < 0.75);
      return;
    }
    if (state !== 'walk') return;
    walk.hide(false);
    const s = walk.near;
    if (s !== told) { told = s; setHover(s); if (s) live.textContent = `${s.label}. ${s.hint}. Press E to open.`; }
    const there = walk.reached();
    if (there) openSpot(there.id);
  }

  // the Garden's shared controls (ui/garden-controls.js): a thumb stick that comes to the thumb, Jump and Sit buttons,
  // and one big button for whatever she is beside. This page keeps its own drag to look and its own keys.
  let gc = null, gcOn = false, gcNear = null, friend = null;
  if (def.roam) gardenControls().then((c) => {
    if (!c) return;
    gc = c.mount({ stick: (x, y) => { if (walk && state === 'walk') { walk.stick.x = x; walk.stick.y = y; } }, look: false, actions: def.roam.fly === false ? ['jump', 'sit'] : ['jump', 'fly', 'sit'] });
    document.body.classList.add('gc-on');
    c.on('jump', () => { if (state === 'walk') walk?.hop(); });
    // G, Space twice quickly, or the Fly button: she takes off, or stops flying (figure/flight/)
    if (def.roam.fly !== false) c.on('fly', () => { if (state === 'walk' && walk && !walk.fly()) live.textContent = words.water; });
    c.setAction('sit', { label: 'Sit', run: () => sitDown() });
    c.enable(false);
  });

  // ---- garden paths: the other places -------------------------------------------------------------------------------------
  const paths = gardenPaths(def.id);
  $('actions').prepend(paths.button);

  // ---- pointer and keys ----------------------------------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const spotAt = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(spots.map((s) => s.hitMesh))[0]?.object.userData.spot ?? null;
  };
  let drag = null;
  canvas.tabIndex = -1;
  canvas.addEventListener('pointerdown', (e) => { drag = { lx: e.clientX, ly: e.clientY,  x: e.clientX, y: e.clientY, yaw: look.tyaw, pitch: look.tpitch, far: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    look.px = (e.clientX / innerWidth) * 2 - 1;
    look.py = (e.clientY / innerHeight) * 2 - 1;
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 2.2 / innerHeight, reach = def.reach ?? [0.9, 0.5];
      drag.far = Math.max(drag.far, Math.hypot(dx, dy));
      if (state === 'walk') { walk.look((e.clientX - drag.lx) * k * 1.6, (e.clientY - drag.ly) * k * 1.1); drag.lx = e.clientX; drag.ly = e.clientY; return; }
      look.tyaw = clamp(drag.yaw + dx * k * 0.55, -reach[0], reach[0]);
      look.tpitch = clamp(drag.pitch + dy * k * 0.4, -0.35, reach[1]);
    } else if (state === 'here') setHover(spotAt(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    const tap = drag && drag.far < 8;
    drag = null;
    if (!tap) return;
    if (state === 'path') sit();
    else if (state === 'walk') send(e);
    else if (state === 'here') { const s = spotAt(e); if (world.flowerTap?.(ray)) return; if (s) openSpot(s.id); else world.tap?.(ray, ctx); }
    else if (state === 'panel') { ray.setFromCamera(mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera); world.tap?.(ray, ctx); }
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (paths.isOpen()) paths.show(false); else if (state === 'panel') close(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (state === 'walk' && !paths.isOpen()) {
      const pressing = e.target.closest?.('button,a') && (e.code === 'Space' || e.code === 'Enter');
      if (!pressing && walk.key(e.code, true)) return e.preventDefault();
      if (!pressing && (e.code === 'KeyE' || e.code === 'Enter') && walk.near) { e.preventDefault(); openSpot(walk.near.id); }
      return;
    }
    if (e.target.closest?.('button,a,video,audio,input,textarea,select')) return;
    if (state === 'path' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sit(); }
    else if (state === 'here' && spots[Number(e.key) - 1]) openSpot(spots[Number(e.key) - 1].id);
  });

  // ---- the loop ------------------------------------------------------------------------------------------------------------
  const finish = createFinish(renderer, def.finish);
  function fit() {
    sharp = graphics.sharp();
    renderer.setPixelRatio(sharp);
    renderer.setSize(innerWidth, innerHeight, false);
    w.setView(renderer.domElement.height);
  }
  addEventListener('resize', fit);
  fit();
  const spotPos = V();
  // The lantern in the corner (ui/garden-guide.js) is not to be covered. Where it is, looked up twice a second.
  let lamp = null, lampSeen = -1;
  function lampBox() {
    const now = performance.now();
    if (now - lampSeen > 500) { lampSeen = now; const r = document.querySelector('#garden-guide .gg-chip')?.getBoundingClientRect(); lamp = r && r.width ? r : null; }
    return lamp;
  }
  function placeLabels() {
    const placed = [], L = state === 'walk' ? null : lampBox();
    for (const s of spots) {
      s.el.classList.toggle('near', state === 'walk' && walk.near === s);
      if (state === 'walk') {
        // (on her feet there is one label, for what she is beside, always in the same spot: clear of her and of the thumb)
        if (walk.near !== s) continue;
        const tall = innerHeight > innerWidth, w2 = s.el.offsetWidth / 2, x = tall ? innerWidth - w2 - 16 : innerWidth / 2, y = innerHeight - s.el.offsetHeight - (tall ? 120 : 92);
        s.el.style.transform = `translate(-50%,0) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        s.el.classList.add('lit');
        s.el.classList.remove('off');
        continue;
      }
      spotPos.copy(s.at).project(camera);
      const wide = s.el.offsetWidth, high = s.el.offsetHeight, off = spotPos.z > 1;
      let x = clamp(((spotPos.x + 1) / 2) * innerWidth, wide / 2 + 10, innerWidth - wide / 2 - 10), y = clamp(((1 - spotPos.y) / 2) * innerHeight, innerHeight * 0.2, innerHeight - high - (def.roam ? 84 : 16));
      // one that would sit on the lantern steps to the lantern's open side, or failing that above it
      if (L && !off && x + wide / 2 + 8 > L.left && x - wide / 2 - 8 < L.right && y + high + 8 > L.top && y - 8 < L.bottom) {
        const beside = L.left + L.width / 2 < innerWidth / 2 ? L.right + 10 + wide / 2 : L.left - 10 - wide / 2;
        if (beside - wide / 2 >= 10 && beside + wide / 2 <= innerWidth - 10) x = beside; else y = Math.max(innerHeight * 0.12, L.top - high - 10);
      }
      // two that would touch: the later one steps down out of the way
      for (let n = 0; n < 4; n++) for (const p of placed) if (Math.abs(p.x - x) < (p.wide + wide) / 2 + 8 && Math.abs(p.y - y) < high + 8) y = p.y + high + 10;
      if (y > innerHeight - high - 10) y = placed.reduce((m, p) => Math.min(m, p.y), y) - high - 10;
      placed.push({ x, y, wide });
      s.el.style.transform = `translate(-50%,0) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      s.el.classList.toggle('lit', hover === s);
      s.el.classList.toggle('off', off);
    }
  }
  let frames = 0;
  function tick(dt) {
    if (!calm) time.value += dt;
    for (const s of spots) {
      s.lit += (((state === 'here' || state === 'walk') && hover === s ? 1 : 0) - s.lit) * Math.min(1, dt * 7);
      s.auraSprite.material.opacity = s.lit * 0.42 + (state === 'here' || state === 'walk' ? 0.06 + 0.04 * Math.sin(time.value * 1.5 + s.at.x * 3) : 0);
    }
    w.update(dt);
    world.update?.(dt, ctx);
    if (her?.object.visible && (!calm || frames < 3)) her.update(dt);
    if (walk && home === 'walk') walkTick(dt);
    placeCamera(dt);
    if (frames === 0 || (home === 'walk' && frames % (graphics.light ? 6 : phone ? 4 : 2) === 0) || (!calm && frames % (graphics.light ? 18 : phone ? 14 : 6) === 0)) renderer.shadowMap.needsUpdate = true;
    world.before?.(renderer, scene, camera);
    w.before(renderer, scene, camera);
    finish.render(scene, camera);
    if (state === 'here' || state === 'walk') placeLabels();
    frames++;
  }
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (document.hidden) return void (last = now);
    const ms = now - last;
    last = now;
    graphics.tick(now);
    if (graphics.paused) return;
    tick(Math.min(0.1, ms / 1000));
  };
  placeCamera(0);
  await finish.ready(scene, camera);
  const shot = params.get('shot');
  // (come in through a doorway: she is on her feet before the veil lifts, so the picture you walked into is the one you are in)
  const arriving = !!def.roam && shot === null && params.has('walk') && params.has('via');
  if (arriving) { await setOut('path'); blend = null; }
  tick(0.016);
  tick(0.016);
  await stage(1);
  $('loading').classList.add('gone');
  document.body.classList.add('ready');
  // the lantern in the corner: today, the satchel, the character, everything kept (and, once the character can be
  // read, her familiar is looked for again)
  gardenGuide(def.id).then((g) => g?.needs().then(() => friend?.choose()));
  setTimeout(() => document.documentElement.classList.remove('arriving'), 1200);
  if (arriving && state === 'walk') {
    // ...and she carries on in, a few steps, as she was walking
    const [sx, sz] = def.roam.from, f = def.roam.face ?? [0, 0], l = Math.hypot(f[0] - sx, f[1] - sz) || 1, far = Math.min(2.6, l * 0.5);
    walk.go(V(sx + ((f[0] - sx) / l) * far, 0, sz + ((f[1] - sz) / l) * far));
  }
  // (?shot or ?shot=<view>: the place alone, held still at one of its views, for tools/shots)
  if (shot !== null) {
    document.documentElement.classList.add('shot');
    if (her) her.object.visible = false;
    goTo(VIEWS[shot] ?? first, 0);
    for (let i = 0; i < 3; i++) tick(0.016);
    window.__place = { VIEWS, eye, world, w, renderer, scene, camera, tick, goTo };
    requestAnimationFrame(loop);
    setTimeout(() => (window.__shotReady = true), 600);
    return ctx;
  }
  goTo('path', 4);
  her?.lookAt(VIEWS.path.at);
  her?.act('welcome', 4);
  // (for checking the place by eye: step it by hand)
  window.__place = { VIEWS, eye, world, w, renderer, scene, camera, finish, spots, sit, open: openSpot, close, tick, goTo, look, setOut, sitDown, get walk() { return walk; }, get state() { return state; }, get lit() { return light; }, def, frames: () => frames, sharp: () => sharp };
  graphics.begin(renderer,fit);
  requestAnimationFrame(loop);
  if (!arriving) quietFocus(sitButton);
  if (params.has('seat')) sit();
  else if (params.has('walk')) setOut('path');
  return ctx;
}
