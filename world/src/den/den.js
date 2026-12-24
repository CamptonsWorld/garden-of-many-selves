// Your den: a home of your own in the Garden, with a garden round it. This is the place itself: what stands in it, the
// light, the eye, and picking things up and putting them down. panel.js is what sits over the picture.
//
// Three ways to be here: looking (the eye turns round the den), decorating (things can be chosen and moved), and walking
// (walk.js, as Lumina or as the visitor's own figure). `#see=...` in the address shows somebody else's den to look at.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { calm, clamp, createFinish, mergeGeometries, rng, TAU, time, V } from '../places/kit.js';
import { makeFamiliar } from '../places/familiar.js';
import { BY_ID, shapes } from './index.js';
import { HIGH, HOME, makeHome } from './homes.js';
import { HOURS, LANDS, makeLand, PLOT, WEATHERS } from './land.js';
import { buildMade, lightFaces, madeStamp, madeThings } from './made.js';
import { Build, casts, paint } from './build.js';
import { dress, setLampGlow } from './stage.js';
import { clean, load, MOST, PICTURE, save, starter, unpack } from './state.js';
import { tone } from './tones.js';
import { createPanel } from './panel.js';

const params = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const canvas = $('view'), bar = $('loading-bar'), coins = window.GardenCoins;
const shot = params.get('shot');
document.documentElement.classList.toggle('calm', calm);
const stage = async (k, line) => { bar.style.width = `${Math.round(k * 100)}%`; if (line) $('loading-line').textContent = line; await new Promise((r) => setTimeout(r)); };

const guest = unpack((location.hash.match(/^#see=([\w-]+)/) ?? [])[1] ?? '');   // somebody else's den, to look at
const kept = guest ? null : load();
let den = guest ?? kept ?? starter();
const HOUSE = V(0, 0, -3.4);

const renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }, '../den.html', 'See your den as a picture');
renderer.setPixelRatio(graphics.sharp());
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const finish = createFinish(renderer, { strength: 0.62, vignette: 0.42 });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.12, 260);
const fresh = () => { renderer.shadowMap.needsUpdate = true; still = 0; };
let still = 0; // (seconds since anything last changed)

// ---- the land and the home ---------------------------------------------------------------------------------------------------
let land = null, home = null, homeAt = null, roofOff = false;
const house = new THREE.Group(); house.position.copy(HOUSE); scene.add(house);
function raiseLand() {
  land?.dispose();
  land = makeLand(den, phone || graphics.light);
  scene.add(land.root);
  scene.fog = new THREE.FogExp2(...land.fog);
  setLampGlow(clamp(land.light.lamps * 0.5, 0.1, 0.62));
  lightFaces(new THREE.Color(land.light.sky).lerp(new THREE.Color(land.light.c), 0.5).multiplyScalar(clamp(0.35 + land.light.k * 0.2 + land.light.amb * 0.1, 0.5, 1)));
  fresh();
}
function raiseHome() {
  house.clear();
  for (const o of [homeAt?.shell, homeAt?.roof, homeAt?.floor]) for (const p of o?.parts ?? []) p.geo.dispose();
  homeAt = makeHome(den.home.id, den.home);
  home = { shell: dress(homeAt.shell), roof: dress(homeAt.roof), floor: dress(homeAt.floor) };
  house.add(home.shell, home.roof, home.floor);
  home.roof.visible = !roofOff;
  lamps = null; fresh();
}
/** The floor under a point: the home's, or the ground. */
const floorAt = (x, z) => (homeAt?.inside(x - HOUSE.x, z - HOUSE.z) ? HIGH : land?.ground(x, z) ?? 0);

// ---- the things ----------------------------------------------------------------------------------------------------------------
/** @type {{ q: object, p: object, obj: THREE.Group, marks?: object[], trying?: boolean }[]} */
let things = [];
const holder = new THREE.Group(), poured = new THREE.Group(); scene.add(holder, poured);
const MADE_P = (id, o) => ({ id: `~${id}`, name: madeThings().find((m) => m.id === id)?.name ?? '', made: id, solid: o.solid, pass: !o.solid, flat: o.flat, a: '', b: '' });
function raise(q, trying = false) {
  let t;
  if (q.i[0] === '~') { const m = buildMade(q.i.slice(1)); t = { q, p: MADE_P(q.i.slice(1), m), obj: m.object, marks: m.marks }; }
  else {
    const p = BY_ID[q.i];
    if (p.guest) { const f = makeFamiliar(p.guest), g = new THREE.Group(); f.object.scale.setScalar(1.15); g.add(f.object); t = { q, p, obj: g, fam: f, stroll: { x: 0, z: 0, tx: 0, tz: 0, wait: 2 + (things.length % 5), r: q.r, go: 0 } }; }
    else t = { q, p, obj: dress(shapes(q.i, q.a, q.b)) };
  }
  t.trying = trying;
  t.box = new THREE.Box3(); t.obj.updateMatrixWorld(true); t.obj.traverse((o) => { if (o.isMesh) t.box.union(new THREE.Box3().setFromObject(o)); }); if (t.box.isEmpty()) t.box.set(V(-0.2, 0, -0.2), V(0.2, 0.4, 0.2));
  stand(t); holder.add(t.obj); things.push(t); lamps = null;
  return t;
}
function stand(t) { const { q, obj } = t; obj.position.set(q.x, q.y, q.z); obj.rotation.y = q.r; obj.scale.setScalar(q.s); obj.updateMatrixWorld(true); }
function remove(t) { holder.remove(t.obj); things = things.filter((x) => x !== t); if (t.fam) t.fam.object.clear(); lamps = null; fresh(); }
/** Puts the visitor's own things in, wherever they have been moved to. */
function bringMade() {
  if (guest) return;
  for (const m of madeThings()) {
    const here = things.find((t) => t.q.i === `~${m.id}`);
    if (!m.count || den.away.includes(m.id)) { if (here) remove(here); continue; }
    if (here) { const q = here.q; remove(here); raise(q); continue; }
    let q = den.items.find((x) => x.i === `~${m.id}`);
    if (!q) { q = { i: `~${m.id}`, x: m.at[0], z: m.at[1], y: 0, r: m.at[2], s: 1, a: '', b: '' }; q.y = floorAt(q.x, q.z); den.items.push(q); }
    raise(q);
  }
}
function raiseAll() { for (const t of [...things]) remove(t); for (const q of den.items) if (q.i[0] !== '~') raise(q); bringMade(); fresh(); }

/** How high something set down at a point would stand: on the floor, or on a table under it. */
function surface(x, z, t) {
  let y = floorAt(x, z);
  if (!t?.p.small) return y;
  for (const o of things) {
    if (o === t || !o.p.top || t.riders?.some((r) => r.t === o)) continue;
    const dx = x - o.q.x, dz = z - o.q.z, c = Math.cos(-o.q.r), s = Math.sin(-o.q.r), lx = (dx * c + dz * s) / o.q.s, lz = (-dx * s + dz * c) / o.q.s, b = o.box;
    if (lx > b.min.x * 0.95 && lx < b.max.x * 0.95 && lz > b.min.z * 0.95 && lz < b.max.z * 0.95) y = Math.max(y, o.q.y + o.p.top * o.q.s);
  }
  return y;
}
/** What stands on a thing, so that it comes along when the thing is moved. */
function ridersOf(t) {
  if (!t.p.top) return [];
  const { q, box: b } = t, y = q.y + t.p.top * q.s;
  return things.filter((o) => o !== t && o.p.small && Math.abs(o.q.y - y) < 0.06).map((o) => { const dx = o.q.x - q.x, dz = o.q.z - q.z, c = Math.cos(-q.r), s = Math.sin(-q.r); return { t: o, x: (dx * c + dz * s) / q.s, z: (-dx * s + dz * c) / q.s, r: o.q.r - q.r, y: (o.q.y - y) }; }).filter((r) => r.x > b.min.x && r.x < b.max.x && r.z > b.min.z && r.z < b.max.z);
}
function carry(t, riders) { const { q } = t, c = Math.cos(q.r), s = Math.sin(q.r); for (const r of riders) { r.t.q.x = q.x + (r.x * c + r.z * s) * q.s; r.t.q.z = q.z + (-r.x * s + r.z * c) * q.s; r.t.q.r = q.r + r.r; r.t.q.y = q.y + t.p.top * q.s + r.y; stand(r.t); } }

// ---- keeping it ----------------------------------------------------------------------------------------------------------------------
const past = [], ahead = [];
let saving = 0;
const copy = () => JSON.stringify({ home: den.home, land: den.land, season: den.season, hour: den.hour, weather: den.weather, items: den.items, away: den.away });
let was = copy();
/** Call after a change: it is kept, and can be taken back. */
function commit() {
  if (guest) return;
  den.items = things.filter((t) => !t.trying).map((t) => t.q).concat(den.items.filter((q) => q.i[0] === '~' && !things.some((t) => t.q === q)));
  const now = copy();
  if (now === was) return;
  past.push(was); if (past.length > 80) past.shift(); ahead.length = 0; was = now;
  keep(); panel?.sync();
}
function keep() { clearTimeout(saving); saving = setTimeout(() => { if (!guest && !save(den)) say('This browser could not keep the change. It may be out of room.'); }, 250); }
function back(from, to) {
  if (!from.length) return;
  to.push(was); was = from.pop();
  const b = JSON.parse(was), landed = [b.land, b.season, b.hour, b.weather].join() !== [den.land, den.season, den.hour, den.weather].join(), homed = JSON.stringify(b.home) !== JSON.stringify(den.home);
  den = clean({ ...den, ...b }); choose(null);
  if (landed) raiseLand();
  if (homed) raiseHome();
  raiseAll(); was = copy(); keep(); panel.sync();
}

// ---- lamps: a few real lights lent to whichever lamps are nearest the eye ---------------------------------------------------------------
const POOL = phone || graphics.light ? 3 : 6;
const pool = Array.from({ length: POOL }, () => { const l = new THREE.PointLight('#ffb870', 0, 5, 1.7); scene.add(l); return { l, lamp: null }; });
let lamps = null;
function gather() {
  lamps = [];
  const add = (list, m) => { for (const x of list ?? []) if (x.strength) lamps.push({ at: V(...x.at).applyMatrix4(m), c: new THREE.Color(x.c), k: x.strength, reach: x.reach }); };
  house.updateMatrixWorld(true);
  add(homeAt.shell.lights, home.shell.matrixWorld); add(homeAt.roof.lights, home.roof.matrixWorld);
  for (const t of things) { const from = t.obj.userData.lights; if (from) add(from, t.obj.matrixWorld); }
}
function lend(dt) {
  if (!lamps) gather();
  const eye = mode === 'walk' && walk ? walk.walker.feet : view.at, want = [...lamps].sort((a, b) => a.at.distanceTo(eye) / a.k - b.at.distanceTo(eye) / b.k).slice(0, POOL);
  for (const p of pool) if (p.lamp && !want.includes(p.lamp)) p.lamp = p.lamp.gone ? null : { ...p.lamp, gone: true };
  for (const w of want) if (!pool.some((p) => p.lamp === w)) { const p = pool.find((x) => !x.lamp || (x.lamp.gone && x.l.intensity < 0.05)); if (p) { p.lamp = w; p.l.position.copy(w.at); p.l.color.copy(w.c); p.l.distance = w.reach * 1.25; } }
  const flick = 1 + 0.05 * Math.sin(time.value * 7.3) + 0.03 * Math.sin(time.value * 13.1);
  for (const p of pool) { const goal = p.lamp && !p.lamp.gone ? p.lamp.k * 3.4 * land.light.lamps * (calm ? 1 : flick) : 0; p.l.intensity += (goal - p.l.intensity) * Math.min(1, dt * 7); }
}

// ---- when nobody is decorating, everything that stands still is poured into a few meshes -------------------------------------------------
let pouring = 0;
function pour() {
  clearTimeout(pouring); unpour(false);
  const by = new Map();
  for (const t of things) {
    if (t.fam || t.marks) continue;
    const s = t.obj.getObjectByName('still'); if (!s) continue;
    for (const m of s.children) { const k = m.userData.key; if (!by.has(k)) by.set(k, []); by.get(k).push(m.geometry.clone().applyMatrix4(m.matrixWorld)); }
    s.visible = false;
  }
  for (const [k, list] of by) { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (list.length > 1) for (const x of list) x.dispose(); if (!g) continue; const m = new THREE.Mesh(g, paint(k)); m.castShadow = casts(k); m.receiveShadow = !['glow', 'veil', 'glass', 'water'].includes(k); poured.add(m); }
  fresh();
}
function unpour(show = true) { for (const m of [...poured.children]) { m.geometry.dispose(); poured.remove(m); } if (show || true) for (const t of things) { const s = t.obj.getObjectByName('still'); if (s) s.visible = true; } }

// ---- the eye ---------------------------------------------------------------------------------------------------------------------------------
const view = { yaw: 0.32, pitch: 0.2, dist: 15, at: V(0, 1.55, -1.2) }, aim = { yaw: 0.32, pitch: 0.2, dist: 15, at: V(0, 1.55, -1.2) };
const tall = () => innerHeight > innerWidth * 1.05;
const best = () => (tall() ? { yaw: 0.2, pitch: 0.3, dist: 20, at: V(0, 1.1, 0.2) } : { yaw: 0.3, pitch: 0.24, dist: 16.4, at: V(0, 1.35, -0.2) });
function lookHome(now) { const b = best(); Object.assign(aim, { yaw: b.yaw, pitch: b.pitch, dist: b.dist }); aim.at.copy(b.at); if (now) { Object.assign(view, { yaw: b.yaw, pitch: b.pitch, dist: b.dist }); view.at.copy(b.at); } }
const inset = { x: 0, y: 0, tx: 0, ty: 0 }; // the part of the picture a panel covers, so the den sits in what is left
function placeEye(dt) {
  const k = calm ? 1 : 1 - Math.exp(-dt * 7);
  aim.pitch = clamp(aim.pitch, 0.03, 1.42); aim.dist = clamp(aim.dist, 2.6, tall() ? 22 : 18.4); aim.yaw = clamp(aim.yaw, -2.05, 2.05);
  const far = Math.hypot(aim.at.x, aim.at.z); if (far > PLOT) { aim.at.x *= PLOT / far; aim.at.z *= PLOT / far; } aim.at.y = clamp(aim.at.y, 0.1, 4.5);
  view.yaw += (aim.yaw - view.yaw) * k; view.pitch += (aim.pitch - view.pitch) * k; view.dist += (aim.dist - view.dist) * k; view.at.lerp(aim.at, k);
  inset.x += (inset.tx - inset.x) * k; inset.y += (inset.ty - inset.y) * k;
  const idle = mode === 'look' && !calm && !shot ? 0.05 * Math.sin(time.value * 0.13) : 0, y = view.yaw + idle + film.turn, c = Math.cos(view.pitch);
  camera.position.set(view.at.x + Math.sin(y) * c * view.dist, view.at.y + Math.sin(view.pitch) * view.dist, view.at.z + Math.cos(y) * c * view.dist);
  const ground = (land?.ground(camera.position.x, camera.position.z) ?? 0) + 0.35; if (camera.position.y < ground) camera.position.y = ground;
  camera.up.set(0, 1, 0); camera.lookAt(view.at);
  camera.aspect = innerWidth / innerHeight; camera.fov = tall() ? 46 : 37;
  if (inset.x > 1 || inset.y > 1) camera.setViewOffset(innerWidth, innerHeight, -inset.x / 2, inset.y / 2, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
const film = { on: false, turn: 0, t: 0 };

// ---- ways to be here --------------------------------------------------------------------------------------------------------------------------
let mode = 'veil', chosen = null, panel = null, walk = null, friend = null, walkKey = '';
const say = (text) => panel?.say(text);
/** A soft pool of light under what is chosen. */
const mark = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 10, 64, 64, 64); f.addColorStop(0, 'rgba(255,226,150,.9)'); f.addColorStop(0.55, 'rgba(255,214,120,.42)'); f.addColorStop(1, 'rgba(255,205,100,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; m.renderOrder = 3; scene.add(m); return m; })();
const showMark = () => { mark.visible = !!chosen && mode === 'decorate'; if (!chosen) return; const b = chosen.box, s = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.4) * chosen.q.s * 1.45; mark.scale.setScalar(s); mark.position.set(chosen.q.x, Math.max(chosen.p.small ? chosen.q.y : 0, floorAt(chosen.q.x, chosen.q.z)) + 0.045, chosen.q.z); };
function choose(t) {
  if (chosen?.trying && chosen !== t) { const x = chosen; chosen = null; remove(x); }
  chosen = t; showMark(); fresh(); panel?.showPiece(t);
}
function setMode(next) {
  if (mode === next) return;
  if (mode === 'decorate') { choose(null); drop(); roofOff = false; if (home) home.roof.visible = true; pour(); setTimeout(picture, 350); }
  if (mode === 'walk') { walk.still(); walk.hide(true); friend?.update(0, false); controls?.enable(false); lookHome(); for (const k of ['yaw', 'pitch', 'dist']) view[k] = aim[k]; view.at.copy(aim.at); }
  mode = next;
  document.body.classList.toggle('decorating', next === 'decorate'); document.body.classList.toggle('walking', next === 'walk'); document.body.classList.toggle('looking', next === 'look');
  if (next === 'decorate') { clearTimeout(pouring); unpour(); for (const t of things) if (t.stroll) { t.stroll.x = t.stroll.z = 0; t.fam.object.position.set(0, 0, 0); } }
  fresh(); panel?.sync();
}

// ---- what falls under the pointer ------------------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), hitAt = V();
const pointAt = (x, y) => { mouse.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); };
function under(x, y) {
  pointAt(x, y);
  let found = null, near = Infinity;
  for (const t of things) {
    let d = Infinity;
    const flat = t.p.flat ? 1.2 : 0;
    for (const h of ray.intersectObject(t.obj, true)) { if (h.object.isSprite && !h.object.userData.flower) continue; d = h.distance + flat; break; }
    // (small and thin things are hard to touch exactly: near enough will do)
    if (d === Infinity) { const c = V((t.box.min.x + t.box.max.x) / 2, (t.box.min.y + t.box.max.y) / 2, (t.box.min.z + t.box.max.z) / 2).applyMatrix4(t.obj.matrixWorld), r = Math.min(0.4, t.box.getSize(V()).length() * 0.32 * t.q.s); if (ray.ray.distanceToPoint(c) < Math.max(r, 0.012 * c.distanceTo(camera.position))) d = c.distanceTo(camera.position) + 0.6 + flat; }
    if (d < near) { near = d; found = t; }
  }
  if (found && home.shell.visible) { const w = ray.intersectObject(home.shell, true).find((h) => h.object.isMesh && !['glass', 'veil'].includes(h.object.userData.key)); if (w && w.distance < near - 0.5) return null; }
  return found;
}
/** Where the pointer meets a level: the ground, a floor or a table top. */
function meet(x, y, level) { pointAt(x, y); const { origin: o, direction: d } = ray.ray; if (Math.abs(d.y) < 1e-4) return null; const t = (level - o.y) / d.y; return t > 0 && t < 60 ? hitAt.copy(o).addScaledVector(d, t) : null; }

// ---- picking up and putting down ------------------------------------------------------------------------------------------------------------------------
let held = null;
function pickUp(t, x, y) {
  const p = meet(x, y, t.q.y) ?? V(t.q.x, 0, t.q.z);
  held = { t, dx: t.q.x - p.x, dz: t.q.z - p.z, lift: t.q.y - surface(t.q.x, t.q.z, t), riders: ridersOf(t), moved: false };
  t.riders = held.riders;
}
function moveHeld(x, y) {
  if (!held) return;
  const { t } = held;
  let p = null, sy = 0;
  if (t.p.small) for (const o of [...things].sort((a, b) => (b.q.y + (b.p.top ?? 0) * b.q.s) - (a.q.y + (a.p.top ?? 0) * a.q.s))) {
    if (!o.p.top || o === t) continue;
    const top = o.q.y + o.p.top * o.q.s, m = meet(x, y, top); if (!m) continue;
    if (surface(m.x + held.dx, m.z + held.dz, t) >= top - 0.01) { p = m.clone(); sy = top; break; }
  }
  if (!p) for (const level of [HIGH, 0]) { const m = meet(x, y, level); if (!m) continue; const f = floorAt(m.x + held.dx, m.z + held.dz); if (level === HIGH ? f >= HIGH - 0.001 : true) { p = m.clone(); sy = null; break; } }
  if (!p) return;
  let nx = p.x + held.dx, nz = p.z + held.dz; const far = Math.hypot(nx, nz); if (far > PLOT) { nx *= PLOT / far; nz *= PLOT / far; }
  t.q.x = nx; t.q.z = nz; t.q.y = (sy ?? surface(nx, nz, t)) + held.lift; held.moved = true;
  stand(t); carry(t, held.riders); lamps = null; showMark(); fresh();
}
function drop() { if (!held) return; const { t, moved } = held; t.riders = null; held = null; if (moved) { tone('set'); if (!t.trying) commit(); panel.syncPiece(); } }
const act = {
  nudge(dx, dz) { const t = chosen; if (!t) return; const y = view.yaw, r = ridersOf(t), lift = t.q.y - surface(t.q.x, t.q.z, t); t.q.x += Math.cos(y) * dx + Math.sin(y) * dz; t.q.z += -Math.sin(y) * dx + Math.cos(y) * dz; const f = Math.hypot(t.q.x, t.q.z); if (f > PLOT) { t.q.x *= PLOT / f; t.q.z *= PLOT / f; } t.q.y = surface(t.q.x, t.q.z, t) + lift; done(t, r); },
  turn(a) { const t = chosen; if (!t) return; const r = ridersOf(t); t.q.r = (t.q.r + a) % TAU; done(t, r); },
  size(k) { const t = chosen; if (!t) return; const r = ridersOf(t); t.q.s = clamp(Math.round(t.q.s * k * 100) / 100, 0.4, 2.6); done(t, r); },
  lift(d) { const t = chosen; if (!t) return; const r = ridersOf(t); t.q.y = clamp(t.q.y + d, floorAt(t.q.x, t.q.z) - 0.5, 6.5); done(t, r); },
  dye(which, c) { const t = chosen; if (!t || t.marks || t.fam) return; t.q[which] = c; const { q, trying } = t; remove(t); chosen = raise(q, trying); done(chosen, []); panel.syncPiece(); },
  copy() { const t = chosen; if (!t || t.marks || t.trying) return; if (full()) return; const q = { ...t.q, x: t.q.x + 0.55, z: t.q.z + 0.35 }; const f = Math.hypot(q.x, q.z); if (f > PLOT) { q.x *= (PLOT - 0.6) / f; q.z *= (PLOT - 0.6) / f; } const n = raise(q), lift = t.q.y - surface(t.q.x, t.q.z, t); q.y = surface(q.x, q.z, n) + lift; stand(n); commit(); choose(n); tone('set'); },
  away() { const t = chosen; if (!t) return; chosen = null; if (t.marks) { den.away.push(t.p.made); den.items = den.items.filter((x) => x !== t.q); } remove(t); showMark(); if (!t.trying) commit(); panel.showPiece(null); say(`${t.p.name} is put away.`); },
};
function done(t, riders) { stand(t); carry(t, riders); lamps = null; showMark(); fresh(); if (!t.trying) commit(); }
const full = () => { if (things.length < MOST) return false; say(`Your den holds ${MOST} things, and it is full. Put something away to make room.`); return true; };
/** A new piece, set down in front of the eye. If it is not the visitor's yet, it is only being tried. */
function bring(id) {
  if (full()) return;
  const p = BY_ID[id], own = !p.price || coins?.owns(`den-${id}`) || !coins;
  choose(null);
  // (somewhere clear, near the middle of what is being looked at)
  const r = Math.max(0.35, p.solid ?? 0.4), at = view.at, spot = [0, 0];
  let least = Infinity;
  for (let i = 0; i < 60; i++) { const a = i * 2.4, d = 0.42 * Math.sqrt(i), x = at.x + Math.cos(a) * d, z = at.z + 1.4 + Math.sin(a) * d; if (Math.hypot(x, z) > PLOT - 0.4) continue; let crowd = d * 0.12; if (!p.flat && !p.pass) for (const t of things) if (!t.p.flat) crowd += Math.max(0, r + (t.p.solid ?? 0.25) * t.q.s - Math.hypot(t.q.x - x, t.q.z - z)); if (homeAt.wall(x - HOUSE.x, z - HOUSE.z) && !p.small) crowd += 1; if (crowd < least) { least = crowd; [spot[0], spot[1]] = [x, z]; } }
  const q = { i: id, x: spot[0], z: spot[1], y: 0, r: 0, s: 1, a: '', b: '' }, t = raise(q, !own);
  q.y = floorAt(q.x, q.z) + (p.hang ?? 0); stand(t);
  if (own) { commit(); tone('set'); }
  choose(t); hop(t);
}
/** Pays for what is being tried. */
function takeHome() {
  const t = chosen; if (!t?.trying) return false;
  if (!coins.buy(`den-${t.p.id}`, t.p.price, t.p.name)) return false;
  t.trying = false; tone('coin'); hop(t); commit(); panel.showPiece(t); say(`${t.p.name} is yours, as many as you like.`);
  return true;
}

// ---- small lives ------------------------------------------------------------------------------------------------------------------------------------------
const hops = new Map();
const hop = (t) => { if (!calm) hops.set(t, 0); };
function touch(t) {
  hop(t); still = 0;
  if (t.fam) t.fam.call();
  tone(t.p.id);
  if (t.p.wish) panel.well();
}
const blocked = (x, z, y = 0) => { if (homeAt.wall(x - HOUSE.x, z - HOUSE.z) && y < 2.6) return true; for (const t of things) if (t.p.solid && !t.p.pass && !t.p.flat && Math.hypot(t.q.x - x, t.q.z - z) < t.p.solid * t.q.s + 0.14 && y < t.q.y + Math.min(t.box.max.y * t.q.s, 9) && y + 1.6 > t.q.y) return true; return false; };
/** Creatures wander a little, look about, and settle again. */
function wander(t, dt, reach) {
  const s = t.stroll, o = t.fam.object, X = t.q.x + s.x, Z = t.q.z + s.z;
  if (mode === 'decorate') { s.go = 0; }
  else if (s.go <= 0) { s.wait -= dt; if (s.wait < 0) { for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, d = reach * (0.3 + 0.7 * Math.random()), tx = Math.cos(a) * d, tz = Math.sin(a) * d; if (Math.hypot(t.q.x + tx, t.q.z + tz) < PLOT - 0.3 && !blocked(t.q.x + tx, t.q.z + tz)) { s.tx = tx; s.tz = tz; s.go = 1; break; } } s.wait = 3 + Math.random() * 6; } }
  else {
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz), v = 0.5 * dt;
    if (d < 0.05) s.go = 0;
    else { const a = Math.atan2(dx, dz); s.r += Math.atan2(Math.sin(a - s.r), Math.cos(a - s.r)) * Math.min(1, dt * 5); const nx = s.x + (dx / d) * v, nz = s.z + (dz / d) * v; if (blocked(t.q.x + nx, t.q.z + nz)) s.go = 0; else { s.x = nx; s.z = nz; } }
  }
  const c = Math.cos(-t.q.r), q = Math.sin(-t.q.r); // (its place, in the turned holder it stands in)
  o.position.set((s.x * c + s.z * q) / t.q.s, (floorAt(X, Z) - t.q.y + (s.go ? Math.abs(Math.sin(time.value * 10)) * 0.03 : 0)) / t.q.s, (-s.x * q + s.z * c) / t.q.s);
  o.rotation.y = 0; t.fam.update(dt); o.rotation.y += mode === 'decorate' ? 0 : s.r - t.q.r;
}
// the visitor's own familiar keeps the den while they are looking at it
let mine = null;
function ownFamiliar() {
  if (guest) return;
  let k = ''; try { k = window.GardenCharacter?.exists() ? window.GardenCharacter.read().familiar?.kind || '' : ''; } catch { /* none */ }
  if (mine) { scene.remove(mine.obj); mine = null; }
  if (!k || k === 'other') return;
  const f = makeFamiliar(k), obj = new THREE.Group(); f.object.scale.setScalar(1.2); obj.add(f.object); scene.add(obj);
  mine = { q: { x: 0.9, z: -0.6, y: 0, r: 0, s: 1 }, obj, fam: f, stroll: { x: 0, z: 0, wait: 3, r: 0.3, go: 0 } }; obj.position.set(0.9, 0, -0.6);
}
// one lost coin a day, somewhere in the garden
let coin = null;
function hideCoin() {
  if (guest || !coins || shot) return;
  const day = new Date(), id = `den-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  if (coin) { scene.remove(coin.obj); coin = null; }
  if (coins.found(id)) return;
  const r = rng(day.getFullYear() * 400 + day.getMonth() * 31 + day.getDate()), b = new Build('#f0c24a');
  b.move('spin', [0, 0.3, 0], { speed: 1.4 }, (k) => { k.add('metal', new THREE.CylinderGeometry(0.12, 0.12, 0.026, 26).rotateX(Math.PI / 2), '#f4c64e'); k.ring('metal', 0.115, 0.014, '#ffe08a'); for (const s of [-1, 1]) k.star('metal', 0.06, '#fff0b0', [0, 0, s * 0.015], null, 0.006, 4); });
  b.light([0, 0.3, 0], '#ffe08a', 0, 0, 0.55);
  const obj = dress(b.done());
  for (let i = 0; i < 80; i++) { const a = r() * TAU, d = 3 + r() * 5.6, x = Math.sin(a) * d, z = Math.cos(a) * d; if (blocked(x, z) || homeAt.inside(x - HOUSE.x, z - HOUSE.z) || z < -4) continue; obj.position.set(x, floorAt(x, z), z); break; }
  scene.add(obj); coin = { id, obj };
}
function takeCoin() { if (!coin) return; const { id, obj } = coin; coin = null; scene.remove(obj); if (coins.give(id, 5, 'the coin hiding in your den')) tone('coin'); }

// ---- walking about ---------------------------------------------------------------------------------------------------------------------------------------------
let controls = null, gcNear = null;
const madeSpots = () => things.filter((t) => t.marks?.length).map((t) => ({ t, id: t.q.i, label: t.p.name, stand: V(t.q.x, 0, t.q.z), reachX: 0.8 * t.q.s, reachZ: 0.8 * t.q.s, hitMesh: { position: V(t.q.x, t.q.y + 1, t.q.z) }, near: 1.5 }));
async function goWalk() {
  if (mode === 'walk') return;
  const key = [den.home.id, den.land].join();
  if (!walk || walkKey !== key) {
    panel.busy(true);
    try {
      const [{ createWalk }, { walkingAs }, { createCompanion }] = await Promise.all([import('../places/walk.js'), import('../places/self.js'), import('../places/companion.js')]);
      if (walk) { scene.remove(walk.body); walk.body.visible = false; }
      const solid = new THREE.Group(); solid.add(new THREE.Mesh(new THREE.CircleGeometry(14, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial()));
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()); solid.add(floor);
      const root = new THREE.Group(); root.add(solid); const h = new THREE.Group(); h.position.copy(HOUSE); for (const part of [homeAt.shell, homeAt.floor]) for (const p of part.parts) if (['wood', 'stone', 'cloth', 'plain', 'glaze', 'metal', 'thatch'].includes(p.key)) h.add(new THREE.Mesh(p.geo, floor.material)); root.add(h);
      const L = land.lit();
      walk = await createWalk({ w: { root, ground: (x, z) => floorAt(x, z) }, scene, camera, lit: L, spots: [], as: await walkingAs(), roam: { from: [0.3, 5.6], face: [0, -2], at: [0, 0], reach: PLOT + 0.4, eye: 3.7, ceiling: 9, block: (x, z, y) => blocked(x, z, y ?? 0) } });
      walkKey = key;
      friend = createCompanion({ scene, feet: () => walk.walker.feet, yaw: () => walk.walker.yaw, floorAt: (x, z) => floorAt(x, z), flying: () => walk.flying });
      if (!controls) { const { gardenControls } = await import('../lib/controls.js'), c = await gardenControls(); if (c) { controls = c.mount({ stick: (x, y) => { if (mode === 'walk') { walk.stick.x = x; walk.stick.y = y; } }, look: false, actions: ['jump', 'fly'] }); document.body.classList.add('gc-on'); c.on('jump', () => { if (mode === 'walk') walk.hop(); }); c.on('fly', () => { if (mode === 'walk') walk.fly(); }); controls.enable(false); } }
    } catch (e) { console.warn('Walking could not start', e); panel.busy(false); say('Walking could not start just now. You can still look around and decorate.'); return; }
    panel.busy(false);
  }
  walk.stand(); walk.hide(false); setMode('walk'); controls?.enable(true); canvas.focus({ preventScroll: true });
}
function walkTick(dt) {
  walk.step(dt, panel.open()); friend?.update(dt, !walk.hidden); walk.follow(dt);
  const f = walk.walker.feet;
  if (coin && Math.hypot(coin.obj.position.x - f.x, coin.obj.position.z - f.z) < 0.7 && f.y < 1.5) takeCoin();
  let near = null, bestD = 1.7; for (const t of things) if (t.marks?.length || t.p.wish || t.fam) { const d = Math.hypot(t.q.x + (t.stroll?.x ?? 0) - f.x, t.q.z + (t.stroll?.z ?? 0) - f.z) - (t.p.solid ?? 0.5) * t.q.s; if (d < bestD && f.y < 2) { bestD = d; near = t; } }
  if (near !== gcNear) { gcNear = near; const label = near ? (near.fam ? 'Say hello' : near.p.wish ? 'Make a wish' : near.p.name) : ''; controls?.setInteract(near ? { label, run: () => openThing(near) } : null); panel.near(near ? label : ''); }
}
function openThing(t) { if (!t) return; if (t.marks) panel.marks(t, 0); else touch(t); }

// ---- the pointer --------------------------------------------------------------------------------------------------------------------------------------------------
const fingers = new Map();
let gesture = null, pinch = null;
canvas.tabIndex = -1; canvas.style.touchAction = 'none';
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); still = 0;
  if (fingers.size === 2 && mode !== 'walk') { if (held && !held.moved) held = null; drop(); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; gesture = null; return; }
  gesture = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, far: 0, pan: e.button === 2 || e.shiftKey };
  if (mode === 'decorate' && chosen && !gesture.pan && under(e.clientX, e.clientY) === chosen) pickUp(chosen, e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) { if (e.pointerType === 'mouse' && mode !== 'walk' && mode !== 'veil' && !(moves++ % 3)) canvas.style.cursor = hover(e) ? 'pointer' : ''; return; }
  f.x = e.clientX; f.y = e.clientY;
  if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; aim.dist *= pinch.d / Math.max(20, d); pan(x - pinch.x, y - pinch.y); pinch = { d, x, y }; return; }
  if (!gesture) return;
  const dx = e.clientX - gesture.lx, dy = e.clientY - gesture.ly; gesture.lx = e.clientX; gesture.ly = e.clientY;
  gesture.far = Math.max(gesture.far, Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y));
  if (mode === 'walk') { const k = 2.2 / innerHeight; walk.look(dx * k * 1.6, dy * k * 1.1); return; }
  if (held) { if (gesture.far > 5) moveHeld(e.clientX, e.clientY); return; }
  if (gesture.pan) pan(dx, dy); else { aim.yaw -= dx * 3.4 / Math.max(700, innerWidth); aim.pitch += dy * 2.6 / Math.max(600, innerHeight); }
});
let moves = 0;
const hover = (e) => { const t = under(e.clientX, e.clientY); return mode === 'decorate' ? !!t : !!(t && (t.marks || t.fam || t.p.wish)) || overCoin(e); };
const overCoin = (e) => { if (!coin) return false; pointAt(e.clientX, e.clientY); const c = coin.obj.position.clone(); c.y += 0.3; return ray.ray.distanceToPoint(c) < 0.32; };
function pan(dx, dy) { const k = view.dist * 1.25 / innerHeight, y = view.yaw; aim.at.x -= Math.cos(y) * dx * k + Math.sin(y) * dy * k; aim.at.z -= -Math.sin(y) * dx * k + Math.cos(y) * dy * k; }
const lift = (e) => {
  fingers.delete(e.pointerId);
  if (fingers.size < 2) pinch = null;
  const g = gesture; gesture = null;
  if (held) { const moved = held.moved; drop(); if (moved) return; }
  if (!g || g.far > 7 || e.type !== 'pointerup') return;
  if (film.on) { panel.film(false); return; }
  if (mode === 'decorate') { const t = under(e.clientX, e.clientY); choose(t); if (t) hop(t); }
  else if (mode === 'look') {
    if (overCoin(e)) return takeCoin();
    const t = under(e.clientX, e.clientY); if (!t) return;
    if (t.marks?.length) { let k = 0, d = Infinity; t.marks.forEach((m, i) => { const q = m.at.clone().applyMatrix4(t.obj.matrixWorld), n = ray.ray.distanceToPoint(q); if (n < d) { d = n; k = i; } }); panel.marks(t, k); hop(t); } else touch(t);
  } else if (mode === 'walk') { const t = under(e.clientX, e.clientY); if (overCoin(e)) { walk.go(coin.obj.position); return; } if (t && (t === gcNear)) return openThing(t); const p = meet(e.clientX, e.clientY, 0); if (p && Math.hypot(p.x, p.z) < PLOT) walk.go(p); }
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); still = 0; if (mode === 'walk') walk.zoom(Math.sign(e.deltaY)); else aim.dist *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0011); }, { passive: false });
addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { if (film.on) panel.film(false); else if (!panel.shut()) { if (chosen) choose(null); else if (mode !== 'look' && mode !== 'veil') setMode('look'); } return; }
  if (mode === 'decorate') {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) back(ahead, past); else back(past, ahead); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); back(ahead, past); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || !chosen || e.target.closest?.('.den-panel [role=tablist]')) return;
    const s = e.shiftKey ? 0.4 : 0.1, K = { ArrowLeft: () => act.nudge(-s, 0), ArrowRight: () => act.nudge(s, 0), ArrowUp: () => act.nudge(0, -s), ArrowDown: () => act.nudge(0, s), r: () => act.turn(e.shiftKey ? -Math.PI / 12 : Math.PI / 12), R: () => act.turn(-Math.PI / 12), '+': () => act.size(1.08), '=': () => act.size(1.08), '-': () => act.size(1 / 1.08), PageUp: () => act.lift(0.05), PageDown: () => act.lift(-0.05), Delete: () => act.away(), Backspace: () => act.away(), d: () => act.copy() }[e.key];
    if (K) { e.preventDefault(); K(); }
  } else if (mode === 'walk' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.code === 'KeyE' && gcNear && !controls) openThing(gcNear); if (walk.key(e.code, true)) e.preventDefault(); }
});
addEventListener('keyup', (e) => walk?.key(e.code, false));
addEventListener('blur', () => walk?.still());

// ---- pictures -----------------------------------------------------------------------------------------------------------------------------------------------------------
/** Draws the den at a size, from where the eye is, and hands back a canvas. */
function develop(w, h, from) {
  const keepView = { ...view, at: view.at.clone() }, keepAim = { ...aim, at: aim.at.clone() }, size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), hidden = [mark, coin?.obj].filter((o) => o?.visible), ins = { ...inset };
  for (const o of hidden) o.visible = false;
  inset.x = inset.y = inset.tx = inset.ty = 0;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  if (from) { Object.assign(view, from); view.at.copy(from.at); }
  const y = view.yaw + film.turn, c = Math.cos(view.pitch);
  camera.clearViewOffset(); camera.aspect = w / h; camera.fov = h > w ? 46 : 37;
  if (mode !== 'walk' || from) { camera.position.set(view.at.x + Math.sin(y) * c * view.dist, Math.max(0.3, view.at.y + Math.sin(view.pitch) * view.dist), view.at.z + Math.cos(y) * c * view.dist); camera.up.set(0, 1, 0); camera.lookAt(view.at); }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (land.falling) land.falling.userData.view.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
  renderer.shadowMap.needsUpdate = true;
  finish.render(scene, camera);
  const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(canvas, 0, 0);
  renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false);
  Object.assign(view, keepView); view.at = keepView.at; Object.assign(aim, keepAim); aim.at = keepAim.at; Object.assign(inset, ins);
  for (const o of hidden) o.visible = true;
  fit(); if (mode !== 'walk') placeEye(0); fresh(); finish.render(scene, camera);
  return out;
}
/** The small picture of the den for the painted page (den.html) and the menu. */
function picture() {
  if (guest || mode === 'decorate' || shot) return;
  try { const c = develop(1120, 700, { yaw: 0.32, pitch: 0.17, dist: 12.5, at: V(0, 1.75, -1.2) }); let url = c.toDataURL('image/webp', 0.7); if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.72); if (url.length < 260000) localStorage.setItem(PICTURE, url); } catch { /* no room for a picture: the page draws its own */ }
}

// ---- each frame --------------------------------------------------------------------------------------------------------------------------------------------------------------
function fit() { renderer.setPixelRatio(graphics.sharp()); renderer.setSize(innerWidth, innerHeight, false); if (land?.falling) land.falling.userData.view.value = (innerHeight * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)); }
let last = 0, lifeAt = 0;
function live(dt) {
  if (!calm) time.value += dt;
  still += dt;
  const t = time.value;
  // (filming: a slow swing from one side of the den to the other, and back)
  if (film.on) { film.t += dt; film.turn = clamp(1.15 * Math.sin(film.t * 0.11), -2.05 - view.yaw, 2.05 - view.yaw); }
  if (mode === 'walk') walkTick(dt); else placeEye(dt);
  for (const x of things) { if (!calm) x.obj.userData.tick?.(t + x.q.x); if (x.fam) wander(x, dt, 1.1); }
  if (mine) { mine.obj.visible = mode !== 'walk'; if (mine.obj.visible) wander(mine, dt, 2.6); }
  if (!calm) { home.shell.userData.tick?.(t); coin?.obj.userData.tick?.(t); }
  for (const [x, k] of hops) { const n = k + dt * 2.6; if (n >= 1) { hops.delete(x); stand(x); continue; } hops.set(x, n); const s = Math.sin(n * Math.PI), w = 1 + 0.09 * Math.sin(n * Math.PI * 2) * (1 - n); x.obj.position.y = x.q.y + 0.09 * s; x.obj.scale.set(x.q.s / w, x.q.s * w, x.q.s / w); const st = x.obj.getObjectByName('still'); if (st && !st.visible) hops.delete(x), stand(x); }
  if (mark.visible) mark.material.opacity = 0.55 + 0.2 * Math.sin(t * 2.4);
  lend(dt);
  if ((lifeAt += dt) > 0.34) { lifeAt = 0; if (still < 3 || (!phone && !calm)) renderer.shadowMap.needsUpdate = true; }
}
function frame(now) {
  requestAnimationFrame(frame);
  graphics.tick(now);
  if (graphics.paused || panel.covers()) { last = now; return; }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  live(dt); finish.render(scene, camera);
}

// ---- opening the door ----------------------------------------------------------------------------------------------------------------------------------------------------------
const api = {
  guest, coins, phone, act, view, aim, film, land: () => land, get den() { return den; }, get mode() { return mode; }, get things() { return things; }, get chosen() { return chosen; }, get roofOff() { return roofOff; }, get canUndo() { return past.length > 0; }, get canRedo() { return ahead.length > 0; },
  setMode, goWalk, bring, choose, takeHome, commit, lookHome, develop, fresh, say, inset, tone,
  undo: () => back(past, ahead), cam: () => camera, redo: () => back(ahead, past),
  roof(off) { roofOff = off; home.roof.visible = !off; fresh(); },
  home(change) { den.home = clean({ home: { ...den.home, ...change } }).home; raiseHome(); for (const t of things) if (Math.abs(t.q.y) < 0.001 || Math.abs(t.q.y - HIGH) < 0.001) { t.q.y = floorAt(t.q.x, t.q.z); stand(t); } },
  place(change) { Object.assign(den, change); raiseLand(); },
  owns: (kind, id) => !coins || coins.owns(`den-${kind}-${id}`) || !{ home: HOME[id]?.price, land: LANDS.find(([x]) => x === id)?.[2], hour: HOURS.find(([x]) => x === id)?.[2], weather: WEATHERS.find(([x]) => x === id)?.[2] }[kind],
  rename(name) { den.name = clean({ name }).name; keep(); },
  back(id) { den.away = den.away.filter((x) => x !== id); bringMade(); commit(); const t = things.find((x) => x.q.i === `~${id}`); if (t) { choose(t); hop(t); } },
  lookAt(t) { aim.at.set(t.q.x, Math.min(2.4, t.q.y + 0.5), t.q.z); aim.dist = Math.min(aim.dist, 8); },
  startAgain() { den = clean({ ...starter(), name: den.name, seen: den.seen, started: den.started }); raiseLand(); raiseHome(); raiseAll(); commit(); lookHome(); },
  clear() { choose(null); for (const t of [...things]) if (!t.marks) remove(t); commit(); },
};
(async () => {
  fit(); lookHome(true);
  await stage(0.15, guest ? 'Finding their den' : 'Finding your den');
  if (params.get('via') === 'world') { const a = $('leave'); a.href = './index.html?at=den&out&via=den'; a.lastElementChild.textContent = 'Back to the 3D Garden'; }
  if (!den.started && !guest) den.started = new Date().toISOString().slice(0, 10);
  raiseLand(); await stage(0.45, 'Raising the roof');
  raiseHome(); await stage(0.6, 'Setting things out');
  for (const q of den.items) if (q.i[0] !== '~') { if (Math.abs(q.y) < 0.001) q.y = floorAt(q.x, q.z); raise(q); }
  bringMade(); ownFamiliar(); hideCoin(); await stage(0.85, 'Lighting the lamps');
  pour();
  panel = createPanel(api);
  placeEye(1); live(0.016); for (let i = 0; i < 30; i++) lend(0.2);
  await finish.ready(scene, camera);
  await stage(1);
  $('loading').classList.add('gone'); document.body.classList.add('ready');
  addEventListener('resize', () => { fit(); if (mode === 'look') lookHome(); });
  if (shot) { time.value = 20; const at = shot.split(',').map(Number); if (at.length > 2) { Object.assign(view, { yaw: at[0], pitch: at[1], dist: at[2] }); Object.assign(aim, view, { at: view.at }); if (at.length > 5) { view.at.set(at[3], at[4], at[5]); } aim.at = view.at.clone(); } mode = 'look'; live(0.016); for (let i = 0; i < 40; i++) lend(0.2); renderer.shadowMap.needsUpdate = true; finish.render(scene, camera); window.__den = api; window.__shotReady = true; return; }
  if (new URLSearchParams(location.search).has('step')) { window.__den = Object.assign(api, { step(dt = 0.05, n = 1) { for (let i = 0; i < n; i++) live(dt); finish.render(scene, camera); }, takeCoin, coin: () => coin, walker: () => walk, floorAt, inside: (x, z) => homeAt.inside(x - HOUSE.x, z - HOUSE.z),
    load(d) { unpour(); den = clean(d); if (den.items.length !== d.items.length) console.error('some pieces were left out'); den.items.forEach((q, k) => { q.on = d.items[k].on; q.up = d.items[k].up; }); raiseLand(); raiseHome(); for (const t of [...things]) remove(t); for (const q of den.items) { const t = raise(q); q.y = (q.on ? surface(q.x, q.z, t) : floorAt(q.x, q.z)) + (t.p.hang ?? 0) + (q.up ?? 0); stand(t); } was = copy(); mine && (scene.remove(mine.obj), mine = null); fresh(); return den; }, info: () => ({ ...(() => { const r = renderer.info; r.autoReset = false; r.reset(); finish.render(scene, camera); const o = { calls: r.render.calls, tris: r.render.triangles }; r.autoReset = true; return o; })(), geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }) }); mode = 'look'; panel.begin(); api.step(0.05, 20); window.__shotReady = true; return; }
  mode = 'look'; document.body.classList.add('looking');
  graphics.begin(renderer, fit);
  panel.begin();
  requestAnimationFrame(frame);
  // what is kept elsewhere can change while the den is open, in another tab
  let stamp = madeStamp();
  const look = () => { const s = madeStamp(); if (s !== stamp && mode !== 'decorate') { stamp = s; bringMade(); pour(); } };
  addEventListener('storage', (e) => { if (!e.key || /^(garden|atlas)-/.test(e.key)) setTimeout(look, 200); });
  addEventListener('garden-character', ownFamiliar);
  addEventListener('hashchange', () => { if (/^#see=/.test(location.hash)) location.reload(); });
  if (!guest) { save(den); setTimeout(picture, 2600); setTimeout(() => { coins?.welcome(); panel.arrivals(); }, 1200); }
  if (params.has('walk')) goWalk();
})().catch((e) => { console.error(e); $('loading-line').textContent = 'The den could not open just now.'; document.querySelector('.veil-bar')?.replaceWith(Object.assign(document.createElement('a'), { href: '../den.html', className: 'gbtn', textContent: 'See your den as a picture' })); });
