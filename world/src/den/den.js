// Your den: a home of your own in the Garden, with a garden round it. This is the place itself: what stands in it, the
// light, the eye, and everything that can be done to it. hands.js is the pointer and the keys, hold.js is how things find
// their place, grip.js the handles on a chosen thing, and panel.js what sits over the picture.
//
// Three ways to be here: looking (the eye turns round the den), decorating (things can be chosen and moved), and walking
// (walk.js, as Lumina or as the visitor's own figure). `#see=...` in the address shows somebody else's den to look at.
//
// The same engine is the visitor's ship (world/ship.html, site.js): there the home is a hull and the land is what is outside
// its windows, and `ship` (../ship/aboard.js) answers for whatever a ship does differently.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { calm, clamp, createFinish, rng, TAU, time, V } from '../places/kit.js';
import { makeFamiliar } from '../places/familiar.js';
import { BY_ID, isLamp, shapes } from './index.js';
import { DECKS, DRIVES, HIGH, HOME, highOf, HOURS, LANDS, makeHome, makeLand, PLOTS, PROWS, ROOMS, SIZES, WEATHERS, wideOf, WINGS } from './place.js';
import { either, LEDGER, SHIP } from './site.js';
import { buildMade, lightFaces, madeStamp, madeThings } from './made.js';
import { Build } from './build.js';
import { dress, setLampGlow } from './stage.js';
import { BIG, clean, cleanItem, KEY, load, MOST, PICTURE, save, SMALL, starter, TALL, unpack } from './state.js';
import { tone } from './tones.js';
import { bed } from './sounds.js';
import { createPour } from './pour.js';
import { createHold } from './hold.js';
import { createHands } from './hands.js';
import { createGrip } from './grip.js';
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
const HOUSE = SHIP ? V(0, 0, 0) : V(0, 0, -3.4);

const renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }, either('../den.html', '../index.html'), either('See your den as a picture', 'Back to the Garden'));
renderer.setPixelRatio(graphics.sharp());
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const finish = createFinish(renderer, { strength: either(0.62, 0.24), vignette: 0.42 });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.12, 260);
const fresh = () => { renderer.shadowMap.needsUpdate = true; still = 0; };
let still = 0; // (seconds since anything last changed)

// ---- the land and the home ---------------------------------------------------------------------------------------------------
let land = null, home = null, homeAt = null, roofOff = SHIP, W = 1, H = 1;   // (W, H: how much wider and higher the home is than it was drawn)
const house = new THREE.Group(); scene.add(house);
/** The home, as a thing that can be chosen and moved like any other. */
const homeThing = { home: true, q: { i: '~home', x: 0, z: HOUSE.z, y: 0, r: 0, s: 1 }, p: { id: '~home', name: 'Your home', a: '', b: '' }, obj: house, box: new THREE.Box3() };
const few = phone || graphics.light;
/** What a ship does in its own way (null in a den). */
const ship = SHIP ? (await import('../ship/aboard.js')).createAboard({ house, camera, scale: () => [W, H], made: () => homeAt, land: () => land, things: () => things, fresh: () => fresh() }) : null;
const stands = () => (SHIP ? { base: homeAt.stands * H, reach: homeAt.reach * W + 0.6, W } : undefined);
let stood = '';
function raiseLand() {
  land?.dispose();
  land = makeLand(den, few, stands()); stood = JSON.stringify(stands());
  scene.add(land.root);
  scene.fog = new THREE.FogExp2(...land.fog);
  setLampGlow(clamp(land.light.lamps * 0.5, 0.1, 0.62));
  lightFaces(new THREE.Color(land.light.sky).lerp(new THREE.Color(land.light.c), 0.5).multiplyScalar(clamp(0.35 + land.light.k * 0.2 + land.light.amb * 0.1, 0.5, 1)));
  fit(); fresh(); ship?.show(ship.open);
}
function standHome() { const { q } = homeThing; q.x = HOUSE.x + den.home.x; q.z = HOUSE.z + den.home.z; q.r = den.home.r; W = wideOf(den.home.size); H = highOf(den.home.size); stand(homeThing); }
function raiseHome() {
  house.clear();
  const old = homeAt; homeAt = makeHome(den.home.id, den.home, { few });
  if (ship) { home = ship.raise(homeAt, old); standHome(); homeThing.box.copy(homeAt.shell.box); lamps = null; if (land && stood !== JSON.stringify(stands())) raiseLand(); else if (land) ship.show(ship.open); fresh(); return; }
  if (old !== homeAt) for (const o of [old?.shell, old?.roof, old?.floor]) for (const p of o?.parts ?? []) p.geo.dispose();
  home = { shell: dress(homeAt.shell), roof: dress(homeAt.roof), floor: dress(homeAt.floor) };
  house.add(home.shell, home.roof, home.floor);
  home.roof.visible = !roofOff; standHome();
  homeThing.box.copy(homeAt.shell.box).union(homeAt.roof.box); homeThing.box.min.multiply(V(W, H, W)); homeThing.box.max.multiply(V(W, H, W)); homeThing.box.max.y = Math.min(homeThing.box.max.y, 3.4 * H);
  lamps = null; fresh();
}
/** A point in the home's own measure, as it was drawn. */
const homeward = (x, z) => { const { q } = homeThing, dx = x - q.x, dz = z - q.z, c = Math.cos(q.r), s = Math.sin(q.r); return [(dx * c - dz * s) / W, (dx * s + dz * c) / W]; };
const inHome = (x, z) => !!homeAt && den.home.id !== 'bare' && homeAt.inside(...homeward(x, z)), wallAt = (x, z) => !!homeAt && homeAt.wall(...homeward(x, z));
/** The floor under a point: the home's, or the ground. */
const floorAt = (x, z) => (inHome(x, z) ? (HIGH + (ship ? homeAt.level(homeward(x, z)[0]) : 0)) * H : land?.ground(x, z) ?? 0);
const reach = () => land?.plot ?? 9.4;

// ---- the things ----------------------------------------------------------------------------------------------------------------
/** @type {{ q: object, p: object, obj: THREE.Group, marks?: object[], trying?: boolean }[]} */
let things = [];
const hops = new Map();
const holder = new THREE.Group(), poured = new THREE.Group(); scene.add(holder, poured);
const P = createPour(poured);
const MADE_P = (id, o) => ({ id: `~${id}`, name: madeThings().find((m) => m.id === id)?.name ?? '', made: id, solid: o.solid, pass: !o.solid, flat: o.flat, a: '', b: '' });
function raise(q, trying = false) {
  let t;
  if (q.i[0] === '~') { const m = buildMade(q.i.slice(1)); t = { q, p: MADE_P(q.i.slice(1), m), obj: m.object, marks: m.marks }; }
  else {
    const p = BY_ID[q.i];
    if (p.guest) { const f = makeFamiliar(p.guest), g = new THREE.Group(); f.object.scale.setScalar(1.15); g.add(f.object); t = { q, p, obj: g, fam: f, stroll: { x: 0, z: 0, tx: 0, tz: 0, wait: 2 + (things.length % 5), r: q.r, go: 0 } }; }
    else t = { q, p, obj: dress(shapes(q)) };
  }
  t.trying = trying; t.onWall = !!t.p.wall && !!q.y;
  t.box = new THREE.Box3(); t.obj.updateMatrixWorld(true); t.obj.traverse((o) => { if (o.isMesh) t.box.union(new THREE.Box3().setFromObject(o)); }); if (t.box.isEmpty()) t.box.set(V(-0.2, 0, -0.2), V(0.2, 0.4, 0.2));
  stand(t); holder.add(t.obj); things.push(t); lamps = null;
  t.fam?.ready.then(() => { if (!things.includes(t)) return; t.obj.position.set(0, 0, 0); t.obj.rotation.set(0, 0, 0); t.obj.scale.setScalar(1); t.fam.object.position.set(0, 0, 0); t.obj.updateMatrixWorld(true); t.box = new THREE.Box3().setFromObject(t.obj); stand(t); });   // (its shape comes a moment later)
  return t;
}
function stand(t) {
  const { q, obj } = t; obj.position.set(q.x, q.y, q.z); obj.rotation.set(q.u || 0, q.r, q.v || 0, 'YXZ');
  if (t.home) { obj.scale.set(W, H, W); den.home.x = q.x - HOUSE.x; den.home.z = q.z - HOUSE.z; den.home.r = q.r; } else obj.scale.setScalar(q.s);
  obj.updateMatrixWorld(true);
}
function remove(...list) { P.lift(...list); const gone = new Set(list); for (const t of list) { holder.remove(t.obj); t.fam?.dispose(); team.delete(t); hops.delete(t); } things = things.filter((x) => !gone.has(x)); lamps = null; fresh(); }
/** Makes a thing afresh, after its look has changed. */
function remake(t) { const { q, trying, turned } = t, at = things.indexOf(t), inTeam = team.has(t); remove(t); const n = raise(q, trying); n.turned = turned; things.splice(things.indexOf(n), 1); things.splice(at, 0, n); if (inTeam) team.add(n); if (chosen === t) chosen = n; return n; }
/** Puts the visitor's own things in, wherever they have been moved to. */
function bringMade() {
  if (guest) return;
  for (const m of madeThings()) {
    const here = things.find((t) => t.q.i === `~${m.id}`);
    if (!m.count || den.away.includes(m.id)) { if (here) remove(here); continue; }
    if (here) { const q = here.q; remove(here); raise(q); continue; }
    let q = den.items.find((x) => x.i === `~${m.id}`);
    if (!q) { const at = SHIP ? hold.spotFor({ solid: 1 }, view.at) : m.at; q = { i: `~${m.id}`, x: at[0], z: at[1], y: 0, r: m.at[2], s: either(1, 0.8), a: '', b: '' }; q.y = floorAt(q.x, q.z); den.items.push(q); }
    raise(q);
  }
}
const sameKey = (q) => ['i', 'x', 'z', 'y', 'r', 's', 'a', 'b', 'c', 'm', 'p', 'g', 'u', 'v', 'k', 'w', 'o'].map((k) => q[k] || 0).join('|');
/** Something traded away leaves every den it stood in, also the ones on the shelf and the ones undo brings back. */
const goneAway = (i) => !guest && i[0] !== '~' && !!coins?.gaveAway?.(`den-${i}`);
function letGone() { const n = den.items.length; den.items = den.items.filter((q) => !goneAway(q.i)); return n - den.items.length; }
/** Stands everything the den has in it. What is already standing just so is left as it is. */
function raiseAll() {
  letGone();
  const have = new Map(); for (const t of things) if (!t.trying) { const k = sameKey(t.q); if (!have.has(k)) have.set(k, []); have.get(k).push(t); }
  const next = []; for (const q of den.items) { if (q.i[0] === '~') continue; const t = have.get(sameKey(q))?.pop(); if (t) t.q = q; next.push(t ?? q); }
  const stay = new Set(next.filter((t) => t.obj)); remove(...things.filter((t) => !stay.has(t) && !t.marks));
  for (const t of things) if (t.marks) { const q = den.items.find((x) => x.i === t.q.i); if (q) { t.q = q; stand(t); } }
  const marks = things.filter((t) => t.marks); things = []; const all = next.map((n) => (n.obj ? n : raise(n))); things = [...all, ...marks];
  const want = madeThings().some((m) => m.count && !den.away.includes(m.id) !== marks.some((t) => t.q.i === `~${m.id}`)); if (want) bringMade();
  lamps = null; pourSoon(); fresh();
}
/** Does something that changes the floors, and stands everything as high over them as it was before. */
function resettle(change) {
  const was = things.filter((t) => !t.p.wall).sort((a, b) => a.q.y - b.q.y).map((t) => { const y = hold.surface(t.q.x, t.q.z, t, t.q.y); return [t, y, t.q.y - y]; }), hung = things.filter((t) => t.p.wall && t.onWall).map((t) => [t, ...homeward(t.q.x, t.q.z), t.q.y / H]), k0 = W, h0 = H, inn = new Set(things.filter((t) => inHome(t.q.x, t.q.z)));
  for (const [t] of was) if (inn.has(t)) t.in = homeward(t.q.x, t.q.z);
  P.lift(...things); change();
  const out = (x, z) => { const { q } = homeThing, c = Math.cos(q.r), s = Math.sin(q.r); return [q.x + (x * c + z * s) * W, q.z + (-x * s + z * c) * W]; };
  for (const [t, y, up] of was) { if (t.in && W !== k0) [t.q.x, t.q.z] = out(...t.in); delete t.in; ship?.keepIn(t.q, t.p); t.q.y = hold.surface(t.q.x, t.q.z, t, y + either(0.35, 0.8)) + up; stand(t); }
  for (const [t, x, z, y] of hung) if (W !== k0 || H !== h0) { [t.q.x, t.q.z] = out(x, z); t.q.y = y * H; stand(t); if (ship) hold.rehang(t); } else if (den.home.id !== 'bare' && Math.hypot(x, z) < homeAt.reach + 1.2) hold.rehang(t);
  lamps = null; pourSoon();
}

// ---- keeping it ----------------------------------------------------------------------------------------------------------------------
const past = [], ahead = [];
let saving = 0;
const copy = () => JSON.stringify({ home: den.home, plot: den.plot, grass: den.grass, sound: den.sound, land: den.land, season: den.season, hour: den.hour, weather: den.weather, items: den.items, away: den.away });
let was = copy();
/** Call after a change: it is kept, and can be taken back. */
function commit() {
  if (guest) return;
  den.items = things.filter((t) => !t.trying).map((t) => t.q).concat(den.items.filter((q) => q.i[0] === '~' && !things.some((t) => t.q === q)));
  const now = copy();
  if (now === was) return;
  past.push(was); if (past.length > 80) past.shift(); ahead.length = 0; was = now;
  keep(); pourSoon(); panel?.sync();
}
function keep() { clearTimeout(saving); saving = setTimeout(() => { if (!guest && !save(den)) say('This browser could not keep the change. It may be out of room.'); }, 250); }
const placeKey = (d) => [d.land, d.season, d.hour, d.weather, d.plot, d.grass].join();
/** Becomes another den: one from before, or one that was kept aside. */
function become(b) {
  const landed = placeKey(b) !== placeKey(den), homed = JSON.stringify(b.home) !== JSON.stringify(den.home), sang = b.sound !== den.sound;
  choose(null); den = clean({ ...den, ...b });
  if (landed) raiseLand();
  if (homed) raiseHome();
  if (sang) bed(den.sound);
  raiseAll();
}
function back(from, to) {
  if (!from.length || hands.busy) return;
  to.push(was); was = from.pop(); setBrush(null);
  become(JSON.parse(was)); was = copy(); keep(); panel.sync();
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

// ---- everything that stands still is poured into a few meshes; what is in use stands by itself -----------------------------------------------
let pouring = 0;
function pour() { clearTimeout(pouring); pouring = 0; if (hands?.busy || grip?.busy) return pourSoon(); if (P.loose(ship ? things.filter((t) => !t.p.wall) : things) > 5) { P.settle(things.filter((t) => !(ship && t.p.wall) && t !== chosen && !team.has(t) && !t.trying && !hops.has(t))); fresh(); } }
function pourSoon() { clearTimeout(pouring); pouring = setTimeout(pour, 900); }

// ---- the eye ---------------------------------------------------------------------------------------------------------------------------------
const view = { yaw: 0.32, pitch: 0.2, dist: 15, at: V(0, 1.55, -1.2) }, aim = { yaw: 0.32, pitch: 0.2, dist: 15, at: V(0, 1.55, -1.2) };
const tall = () => innerHeight > innerWidth * 1.05;
const best = () => ship ? ship.best(tall(), W) : (tall() ? { yaw: 0.2, pitch: 0.3, dist: 20, at: V(0, 1.1, 0.2) } : { yaw: 0.3, pitch: 0.24, dist: 16.4, at: V(0, 1.35, -0.2) });
function lookHome(now) { const b = best(); Object.assign(aim, { yaw: b.yaw, pitch: b.pitch, dist: b.dist }); aim.at.copy(b.at); if (now) { Object.assign(view, { yaw: b.yaw, pitch: b.pitch, dist: b.dist }); view.at.copy(b.at); } }
const inset = { x: 0, y: 0, tx: 0, ty: 0 }; // the part of the picture a panel covers, so the den sits in what is left
function placeEye(dt) {
  const k = calm ? 1 : 1 - Math.exp(-dt * 7);
  const PLOT = reach(), wide = (PLOT - 9.4) * 1.5; aim.pitch = clamp(aim.pitch, 0.03, 1.5); aim.dist = clamp(aim.dist, 1.6, ship ? ship.most(tall(), W) : (tall() ? 23 : 18.4) + wide + (mode === 'decorate' ? 5 : 0));
  if (mode === 'look' && !shot) { const a = Math.round(view.yaw / TAU) * TAU; if (a) { view.yaw -= a; aim.yaw -= a; } if (!ship) aim.yaw = clamp(aim.yaw, -2.05, 2.05); }   // (decorating, the eye goes all the way round)
  const far = Math.hypot(aim.at.x, aim.at.z); if (far > PLOT) { aim.at.x *= PLOT / far; aim.at.z *= PLOT / far; } aim.at.y = clamp(aim.at.y, 0.1, 7);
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
let mode = 'veil', chosen = null, panel = null, walk = null, friend = null, walkKey = '', grip = null, hands = null, choosing = false;
const team = new Set();   // (several things, chosen together)
const say = (text) => panel?.say(text);
/** A soft pool of light under what is chosen. */
const mark = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 10, 64, 64, 64); f.addColorStop(0, 'rgba(255,226,150,.9)'); f.addColorStop(0.55, 'rgba(255,214,120,.42)'); f.addColorStop(1, 'rgba(255,205,100,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; m.renderOrder = 3; scene.add(m); return m; })();
const marks2 = []; // (one pool of light for each of several)
function showMark() {
  const list = mode !== 'decorate' ? [] : chosen ? [chosen] : [...team].slice(0, 60);
  while (marks2.length < list.length) { const m = marks2.length ? mark.clone() : mark; if (m !== mark) scene.add(m); marks2.push(m); }
  marks2.forEach((m, i) => { const t = list[i]; m.visible = !!t && !t.p.wall && !t.home; if (!m.visible) return; const b = t.box, s = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, 0.4) * t.q.s * 1.45, y = hold.surface(t.q.x, t.q.z, t, t.q.y + 0.02); m.scale.setScalar(s); m.position.set(t.q.x, y + 0.045, t.q.z); });
}
/** Puts back whatever was only being tried. */
function giveBack(but = null) { const list = things.filter((t) => t.trying && t !== but && !(but && team.has(t) && team.has(but))); if (list.length) { if (list.includes(chosen)) chosen = null; remove(...list); } }
function choose(t, more = false) {
  if (more && t && !t.home) {
    giveBack(); if (chosen && !chosen.home) team.add(chosen); chosen = null; team.has(t) ? team.delete(t) : team.add(t); if (team.size === 1 && !choosing) { chosen = [...team][0]; team.clear(); }
  } else if (!(t && team.has(t))) { giveBack(t); team.clear(); chosen = t; }
  const on = [...(chosen && !chosen.home ? [chosen] : []), ...team]; P.lift(...on); if (!on.length) pourSoon();
  showMark(); fresh(); panel?.showPiece(chosen, team);
}
/** Chooses several at once. */
function chooseAll(list) { giveBack(); chosen = null; team.clear(); for (const t of list) team.add(t); P.lift(...list); showMark(); fresh(); panel?.showPiece(null, team); }
function setMode(next) {
  if (mode === next) return;
  if (mode === 'decorate') { hands.letGo(true); setBrush(null); choosing = false; choose(null); if (ship) D.roof(true); else { roofOff = false; if (home) home.roof.visible = true; } pourSoon(); setTimeout(picture, 900); if (aim.pitch > 1.1) aim.pitch = 0.3; if (!ship && den.home.id !== 'bare' && Math.cos(aim.yaw) < -0.4) lookHome(); }
  if (mode === 'walk') { walk.still(); walk.hide(true); friend?.update(0, false); controls?.enable(false); lookHome(); for (const k of ['yaw', 'pitch', 'dist']) view[k] = aim[k]; view.at.copy(aim.at); }
  if (ship && !tall()) { if (next === 'decorate') aim.dist *= 1.18; else if (mode === 'decorate') aim.dist /= 1.18; }   // (room for the basket beside it)
  mode = next; ship?.show(next !== 'walk' && roofOff);
  document.body.classList.toggle('decorating', next === 'decorate'); document.body.classList.toggle('walking', next === 'walk'); document.body.classList.toggle('looking', next === 'look');
  if (next === 'decorate') for (const t of things) if (t.stroll) { t.stroll.x = t.stroll.z = 0; t.fam.object.position.set(0, 0, 0); }
  fresh(); panel?.sync();
}

// ---- what falls under the pointer ------------------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), hitAt = V();
const pointAt = (x, y) => { mouse.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); };
function under(x, y) {
  pointAt(x, y);
  let found = null, near = Infinity, by = null, least = Infinity;   // (what the pointer is on, and what it is only beside)
  const B = new THREE.Sphere(), mid = V();
  for (const t of things) {
    if (!t.obj.visible) continue;
    // (most of the den is nowhere near the pointer: a round of space about each thing says so at once)
    t.box.getBoundingSphere(B); mid.copy(B.center).applyMatrix4(t.obj.matrixWorld); if (t.stroll) mid.add(V(t.stroll.x, 0, t.stroll.z)); if (ray.ray.distanceToPoint(mid) > B.radius * t.q.s + 0.5) continue;
    let d = Infinity;
    const flat = t.p.flat ? 1.2 : 0;
    for (const h of ray.intersectObject(t.obj, true)) { if (h.object.isSprite && !h.object.userData.flower) continue; d = h.distance + flat; break; }
    // (small and thin things are hard to touch exactly: near enough will do)
    if (d === Infinity) { const c = V((t.box.min.x + t.box.max.x) / 2, (t.box.min.y + t.box.max.y) / 2, (t.box.min.z + t.box.max.z) / 2).applyMatrix4(t.obj.matrixWorld), r = Math.min(0.4, t.box.getSize(V()).length() * 0.32 * t.q.s); if (ray.ray.distanceToPoint(c) < Math.max(r, 0.012 * c.distanceTo(camera.position))) { const k = c.distanceTo(camera.position) + 0.6 + flat; if (k < least) { least = k; by = t; } } }
    if (d < near) { near = d; found = t; }
  }
  // (beside counts when there is nothing under the pointer but the ground or a rug, or when something small stands before something big)
  if (by && least < near) { const big = (t) => t.box.getSize(V()).length() * t.q.s; if (!found || found.p?.flat || (big(by) < 0.8 && big(found) > 1.5)) { found = by; near = least; } }
  if (ship) { if (found) { const w = ray.intersectObjects(home.roof.visible ? [home.shell, home.roof] : [home.shell], true).find((h) => h.object.isMesh && !['glass', 'veil'].includes(h.object.userData.key) && ship.seen(h)); if (w && w.distance < near - 0.5) found = null; } return found; }
  if (found && home.shell.visible) { const w = ray.intersectObject(home.shell, true).find((h) => h.object.isMesh && !['glass', 'veil'].includes(h.object.userData.key)); if (w && w.distance < near - 0.5) found = null; }
  if (!found && mode === 'decorate' && den.home.id !== 'bare' && den.home.id !== 'sky' && ray.intersectObjects(roofOff ? [home.shell] : [home.shell, home.roof], true).some((h) => h.object.isMesh)) return homeThing;
  return found;
}
/** Where the pointer meets a level: the ground, a floor or a table top. */
function meet(x, y, level) { pointAt(x, y); const { origin: o, direction: d } = ray.ray; if (Math.abs(d.y) < 1e-4) return null; const t = (level - o.y) / d.y; return t > 0 && t < 90 ? hitAt.copy(o).addScaledVector(d, t) : null; }

// ---- what can be done to a thing --------------------------------------------------------------------------------------------------------------------------
const picked = () => (chosen ? [chosen] : [...team]), clampHigh = (t) => { t.q.y = clamp(t.q.y, (t.p.wall ? 0.05 : floorAt(t.q.x, t.q.z) - 0.5), ship ? Math.max(1, ship.under(t.q.x, t.q.z) - 0.1) : TALL); };
/** Changes what is chosen, and brings along what stands on it. `live`: still being changed, so not kept yet. */
function change(list, how, live) {
  if (!list.length) return;
  const all = new Set(list), riders = list.map((t) => (t.q.s ? hold.ridersOf(t).filter((r) => !all.has(r.t)) : []));
  for (const r of riders) P.lift(...r.map((x) => x.t));
  list.forEach((t, i) => { how(t, i); hold.fence(t.q, 0, t.p); if (t.q.y !== undefined && !t.home) clampHigh(t); stand(t); hold.carry(t, riders[i]); });
  moved(); if (!live) settle();
}
function moved() { lamps = null; showMark(); fresh(); }
function settle() { if (!picked().some((t) => t.trying)) commit(); else pourSoon(); panel.syncPiece(); }
const act = {
  settle,
  nudge(dx, dz) { const y = view.yaw; change(picked(), (t) => { const { q } = t; if (t.p.wall && t.onWall) { q.x += Math.cos(q.r) * dx; q.z -= Math.sin(q.r) * dx; q.y -= dz; return; } const up = q.y - hold.surface(q.x, q.z, t, q.y); q.x += Math.cos(y) * dx + Math.sin(y) * dz; q.z += -Math.sin(y) * dx + Math.cos(y) * dz; if (!t.home) q.y = hold.surface(q.x, q.z, t, q.y + 0.1) + up; }); },
  turn(a, live) {
    const list = picked(); if (!list.length) return;
    let cx = 0, cz = 0; for (const t of list) { cx += t.q.x / list.length; cz += t.q.z / list.length; }
    change(list, (t) => { const { q } = t; t.turned = true; if (t.p.wall && list.length === 1) { q.v = near0((q.v || 0) - a); return; } q.r = (q.r + a) % TAU; if (list.length > 1) { const dx = q.x - cx, dz = q.z - cz, c = Math.cos(a), s = Math.sin(a); q.x = cx + dx * c + dz * s; q.z = cz - dx * s + dz * c; } }, live);
  },
  lean(axis, d, live) { change(picked(), (t) => { if (!t.home) t.q[axis] = near0((t.q[axis] || 0) + d); }, live); },
  size(k, live) { change(picked().filter((t) => !t.home), (t) => { const was = t.q.s; t.q.s = clamp(live ? was * k : Math.round(was * k * 100) / 100, SMALL, BIG); }, live); },
  lift(d, live) { change(picked().filter((t) => !t.home), (t) => { t.q.y += d; }, live); },
  /** Back to how it came: upright, its own size, on whatever is under it. */
  straighten() { change(picked(), (t) => { const { q } = t; delete q.u; delete q.v; if (t.home) { q.r = 0; return; } q.s = 1; if (!t.p.wall) { q.r = 0; q.y = hold.surface(q.x, q.z, t, q.y) + (t.p.hang ?? 0); } }); },
  /** Two fingers on what is held. */
  twist(t, a, k) { if (!t) return; t.turned = true; if (t.p.wall) t.q.v = near0((t.q.v || 0) - a); else t.q.r = (t.q.r + a) % TAU; if (!t.home) t.q.s = clamp(t.q.s * k, SMALL, BIG); stand(t); if (hold.held?.t === t) hold.carry(t, hold.held.riders); moved(); },
  /** Changes how it looks: a colour, a material, a pattern, its light, its words, its picture. */
  set(o) { const list = picked().filter((t) => !t.home && !t.marks && !t.fam); if (!list.length) return; for (const t of list) { const q = cleanItem({ ...t.q, ...o }); for (const k of Object.keys(t.q)) if (!(k in q)) delete t.q[k]; Object.assign(t.q, q); P.lift(remake(t)); } moved(); settle(); },
  /** Each of several in a look of its own. */
  each(how) { [...picked()].filter((t) => !t.home && !t.marks && !t.fam).forEach((t, i) => { Object.assign(t.q, how(t, i)); P.lift(remake(t)); }); moved(); settle(); },
  hold(on) { for (const t of picked()) if (on) t.q.k = 1; else delete t.q.k; settle(); },
  copy() {
    const list = picked().filter((t) => !t.marks && !t.trying && !t.home); if (!list.length || full(list.length)) return;
    const y = view.yaw, made = list.map((t) => {
      const q = { ...t.q }, run = t.p.run, w = list.length > 1 ? 0 : t.p.wall ? (t.box.max.x - t.box.min.x) * q.s + 0.08 : run ? run[1] * q.s : 0, along = run?.[0] === 'z' ? 1 : 0;
      if (w) { const a = q.r + (along ? 0 : Math.PI / 2); q.x += Math.sin(a) * w; q.z += Math.cos(a) * w; } else { q.x += Math.cos(y) * 0.6 + Math.sin(y) * 0.35; q.z += -Math.sin(y) * 0.6 + Math.cos(y) * 0.35; }
      hold.fence(q, 0, t.p); const n = raise(q); n.turned = true; n.onWall = t.onWall; if (!t.p.wall) { const up = t.q.y - hold.surface(t.q.x, t.q.z, t, t.q.y); q.y = hold.surface(q.x, q.z, n, t.q.y + 0.1) + up; } stand(n); return n;
    });
    commit(); if (made.length === 1) { choose(made[0]); hop(made[0]); } else chooseAll(made); tone('set');
  },
  away() {
    const list = picked().filter((t) => !t.home); if (!list.length) return; const trying = list.some((t) => t.trying);
    for (const t of list) if (t.marks) { den.away.push(t.p.made); den.items = den.items.filter((x) => x !== t.q); }
    chosen = null; team.clear(); remove(...list); showMark(); if (!trying) commit(); panel.showPiece(null, team); say(list.length > 1 ? `${list.length} things are put away.` : `${list[0].p.name} is put away.`);
  },
};
const near0 = (a) => { const r = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(r) < 0.004 ? 0 : r; };
const full = (n = 1) => { if (things.length + n <= MOST) return false; say(things.length >= MOST ? `Your den holds ${MOST} things, and it is full. Put something away to make room.` : `There is room for ${MOST - things.length} more things, and this needs ${n}.`); return true; };
const ownsPiece = (id) => !BY_ID[id].price || !coins || coins.owns(`den-${id}`);
/** A new piece. If it is not the visitor's yet, it is only being tried. `drag`: it goes straight into the hand. */
function bring(id, drag = false, look = null) {
  if (full()) return null;
  const p = BY_ID[id], own = ownsPiece(id);
  choose(null); setBrush(null);
  const [x, z] = drag ? [view.at.x, view.at.z] : hold.spotFor(p, view.at), q = { i: id, x, z, y: 0, r: 0, s: 1, a: '', b: '', ...look }, t = raise(q, !own);
  if (p.wall) { const hit = hold.findWall(t); if (hit) hold.hang(t, hit); else q.y = 1.35; } else q.y = floorAt(q.x, q.z) + (p.hang ?? 0);
  stand(t); panel.used(id);
  if (drag) { chosen = t; return t; }
  if (ship && !p.wall) { hold.fence(q, 0, p); q.y = floorAt(q.x, q.z) + (p.hang ?? 0); stand(t); }
  if (!p.wall && p.ends === undefined) { const r = Math.round(view.yaw / (Math.PI / 4)) * (Math.PI / 4); if (mode === 'decorate' && (ship || !inHome(q.x, q.z))) { q.r = r; stand(t); } }   // (it faces whoever put it there)
  if (own) { commit(); tone('set'); }
  choose(t); hop(t);
  return t;
}
/** What was dragged out of the basket has been set down. */
function setDown(t) { if (!things.includes(t)) return; chosen = null; if (!t.trying) commit(); choose(t); }
function takeBack(t) { if (chosen === t) chosen = null; remove(t); showMark(); panel.showPiece(null, team); }
/** A whole corner at once: [{ i, x, z, y, r, s, ... }] round its own middle. */
function bringSet(set) {
  if (full(set.items.length)) return;
  choose(null); setBrush(null);
  const R = Math.max(...set.items.map((q) => Math.hypot(q.x, q.z))), [x, z] = hold.spotFor({ solid: R + 0.3 }, view.at), missing = set.items.some((q) => !ownsPiece(q.i));
  const made = set.items.map((o) => { const q = { ...cleanItem(o) }; q.x += x; q.z += z; ship?.keepIn(q, BY_ID[q.i]); const t = raise(q, missing); t.turned = true; q.y += floorAt(q.x, q.z); stand(t); return t; });
  if (!missing) { commit(); tone('set'); }
  chooseAll2(made, set); for (const t of made.slice(0, 12)) hop(t);
}
let setName = ''; const chooseAll2 = (list, set) => { chosen = null; team.clear(); for (const t of list) team.add(t); setName = set.name; showMark(); fresh(); panel.showPiece(null, team); };
/** What bringing home everything that is being tried would ask for. */
function asking() {
  const list = things.filter((t) => t.trying), ids = [...new Set(list.map((t) => t.p.id))].filter((id) => !ownsPiece(id)), one = list.length === 1, cost = ids.map((id) => [id, one ? BY_ID[id].price : Math.max(1, Math.round(BY_ID[id].price * 0.75))]);
  return { list, cost, total: cost.reduce((a, [, n]) => a + n, 0), name: one ? list[0].p.name : setName || 'This corner', one };
}
/** Pays for what is being tried. */
function takeHome() {
  const { list, cost, total, name, one } = asking(); if (!list.length || (total && coins.balance() < total)) return false;
  for (const [id, n] of cost) if (!coins.buy(`den-${id}`, n, BY_ID[id].name)) return false;
  for (const t of list) t.trying = false; tone('coin'); if (one) hop(list[0]); commit(); panel.showPiece(chosen, team); say(one ? `${name} is yours, as many as you like.` : `${name} is yours, and everything in it.`);
  return true;
}
// ---- drawing a row of something ------------------------------------------------------------------------------------------------------------------------
let brush = null;
/** What the finger draws with: a thing already in the den, or nothing. */
function setBrush(t) { if (brush === t) return; brush = t ? { q: { ...t.q, w0: (t.box.max.x - t.box.min.x) * 1.02, u: 0, v: 0 }, p: t.p, id: t.p.id } : null; if (t) choose(null); document.body.classList.toggle('drawing', !!brush); panel?.sync(); }
const brushBegin = (x, y) => hold.begin(brush.q, brush.p, x, y, (o) => { if (things.length >= MOST) return null; const { w0, ...q } = o; for (const k of ['u', 'v']) if (!q[k]) delete q[k]; const t = raise(q); t.turned = true; o.y = 0; t.q = q; hop(t); Object.defineProperty(o, 'y', { set(v) { q.y = v; }, get() { return q.y; } }); return t; });
function brushEnd(cancel) { const s = hold.end(); if (!s) return; if (cancel) { remove(...s.made); return; } if (s.made.length) { tone('set'); commit(); } else if (things.length >= MOST) full(); }

// ---- small lives ------------------------------------------------------------------------------------------------------------------------------------------
const hop = (t) => { if (calm || t.home) return; P.lift(t); hops.set(t, 0); pourSoon(); };
const dimmed = new WeakMap();
function touch(t) {
  hop(t); still = 0;
  if (ship && t.p.helm) { panel.course(); return; }
  if (t.fam) t.fam.call();
  if (t.p.door) t.ajar = !t.ajar;
  if (!tone(t.p.id) && isLamp(t.p)) { const on = t.q.g !== 'off'; if (on) { dimmed.set(t.q, t.q.g || ''); t.q.g = 'off'; } else { const c = dimmed.get(t.q); if (c) t.q.g = c; else delete t.q.g; } P.lift(t); remake(t); tone('set'); commit(); fresh(); pourSoon(); }   // (a lamp is turned down and up by a touch)
  if (t.p.wish) panel.well();
}
const blocked = (x, z, y = 0) => { if (wallAt(x, z) && y < 2.6 * H) return true; for (const t of things) if (t.p.solid && !t.p.pass && !t.p.kit && t.p.deck === undefined && !t.p.flat && Math.hypot(t.q.x - x, t.q.z - z) < t.p.solid * t.q.s + 0.14 && y < t.q.y + Math.min(t.box.max.y * t.q.s, 9) && y + 1.6 > t.q.y) return true; return false; };
/** Creatures wander a little, look about, and settle again. */
function wander(t, dt, far) {
  const s = t.stroll, o = t.fam.object, X = t.q.x + s.x, Z = t.q.z + s.z;
  if (mode === 'decorate') { s.go = 0; }
  else if (s.go <= 0) { s.wait -= dt; if (s.wait < 0) { for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, d = far * (0.3 + 0.7 * Math.random()), tx = Math.cos(a) * d, tz = Math.sin(a) * d; if (Math.hypot(t.q.x + tx, t.q.z + tz) < reach() - 0.3 && !blocked(t.q.x + tx, t.q.z + tz)) { s.tx = tx; s.tz = tz; s.go = 1; break; } } s.wait = 3 + Math.random() * 6; } }
  else {
    const dx = s.tx - s.x, dz = s.tz - s.z, d = Math.hypot(dx, dz), v = 0.5 * dt;
    if (d < 0.05) s.go = 0;
    else { const a = Math.atan2(dx, dz); s.r += Math.atan2(Math.sin(a - s.r), Math.cos(a - s.r)) * Math.min(1, dt * 5); const nx = s.x + (dx / d) * v, nz = s.z + (dz / d) * v; if (blocked(t.q.x + nx, t.q.z + nz)) s.go = 0; else { s.x = nx; s.z = nz; } }
  }
  const c = Math.cos(-t.q.r), q = Math.sin(-t.q.r); // (its place, in the turned holder it stands in)
  o.position.set((s.x * c + s.z * q) / t.q.s, (floorAt(X, Z) - t.q.y) / t.q.s, (-s.x * q + s.z * c) / t.q.s);
  o.rotation.y = 0; t.fam.update(dt, 0, { pace: s.go ? 0.5 : 0 }); o.rotation.y += mode === 'decorate' ? 0 : s.r - t.q.r;
}
// the visitor's own familiar keeps the den while they are looking at it
let mine = null;
function ownFamiliar() {
  if (guest) return;
  let own = null; try { own = window.GardenCharacter?.exists() ? window.GardenCharacter.read().familiar : null; } catch { /* none */ }
  const k = own?.kind;
  if (mine) { mine.fam.dispose(); scene.remove(mine.obj); mine = null; }
  if (!k || k === 'other') return;
  const f = makeFamiliar(k, { style: own.style }), obj = new THREE.Group(); f.object.scale.setScalar(1.2); obj.add(f.object); scene.add(obj);
  mine = { q: { x: 0.9, z: -0.6, y: 0, r: 0, s: 1 }, obj, fam: f, stroll: { x: 0, z: 0, wait: 3, r: 0.3, go: 0 } }; obj.position.set(0.9, 0, -0.6);
}
// one lost coin a day, somewhere in the garden
let coin = null;
function hideCoin() {
  if (guest || !coins || shot) return;
  const day = new Date(), id = `den-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  if (coin) { scene.remove(coin.obj); coin = null; }
  if (coins.found(id)) return;
  const r = rng(either(0, 7) + day.getFullYear() * 400 + day.getMonth() * 31 + day.getDate()), b = new Build('#f0c24a');
  b.move('spin', [0, 0.3, 0], { speed: 1.4 }, (k) => { k.add('metal', new THREE.CylinderGeometry(0.12, 0.12, 0.026, 26).rotateX(Math.PI / 2), '#f4c64e'); k.ring('metal', 0.115, 0.014, '#ffe08a'); for (const s of [-1, 1]) k.star('metal', 0.06, '#fff0b0', [0, 0, s * 0.015], null, 0.006, 4); });
  b.light([0, 0.3, 0], '#ffe08a', 0, 0, 0.55);
  const obj = dress(b.done());
  if (ship) for (let i = 0; i < 80; i++) { const x = (r() * 2 - 1) * homeAt.reach * 0.9 * W, z = (r() * 2 - 1) * 5 * W; if (!inHome(x, z) || blocked(x, z)) continue; obj.position.set(x, floorAt(x, z), z); break; }
  else for (let i = 0; i < 80; i++) { const a = r() * TAU, d = 3 + r() * 5.6, x = Math.sin(a) * d, z = Math.cos(a) * d; if (blocked(x, z) || inHome(x, z) || z < -4) continue; obj.position.set(x, floorAt(x, z), z); break; }
  scene.add(obj); coin = { id, obj };
}
function takeCoin() { if (!coin) return; const { id, obj } = coin; coin = null; scene.remove(obj); if (coins.give(id, 5, either('the coin hiding in your den', 'the coin hiding in your ship'))) tone('coin'); }

// ---- walking about ---------------------------------------------------------------------------------------------------------------------------------------------
let controls = null, gcNear = null;
const madeSpots = () => things.filter((t) => t.marks?.length).map((t) => ({ t, id: t.q.i, label: t.p.name, stand: V(t.q.x, 0, t.q.z), reachX: 0.8 * t.q.s, reachZ: 0.8 * t.q.s, hitMesh: { position: V(t.q.x, t.q.y + 1, t.q.z) }, near: 1.5 }));
async function goWalk() {
  if (mode === 'walk') return;
  const kit = things.filter((t) => t.p.kit || t.p.deck !== undefined || t.p.rise), key = [JSON.stringify(den.home), den.land, den.plot, ...kit.map((t) => sameKey(t.q))].join();
  if (!walk || walkKey !== key) {
    panel.busy(true);
    try {
      const [{ createWalk }, { walkingAs }, { createCompanion }] = await Promise.all([import('../places/walk.js'), import('../places/self.js'), import('../places/companion.js')]);
      if (walk) { scene.remove(walk.body); walk.body.visible = false; }
      const solid = new THREE.Group(); if (!ship) solid.add(new THREE.Mesh(new THREE.CircleGeometry(reach() + 4.6, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial()));
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial()); solid.add(floor);
      const root = new THREE.Group(); root.add(solid); const h = new THREE.Group(); h.position.copy(house.position); h.rotation.copy(house.rotation); h.scale.copy(house.scale); if (ship) h.add(ship.solid(floor.material)); else for (const part of [homeAt.shell, homeAt.floor]) for (const p of part.parts) if (['wood', 'stone', 'cloth', 'plain', 'glaze', 'metal', 'thatch'].includes(p.key)) h.add(new THREE.Mesh(p.geo, floor.material)); root.add(h);
      for (const t of kit) { const g = new THREE.Group(); g.position.copy(t.obj.position); g.rotation.copy(t.obj.rotation); g.scale.copy(t.obj.scale); for (const m of t.obj.getObjectByName('still')?.children ?? []) if (!/^(glow|veil|glass|water|ivy|spray|fern|grass|bloom|daisy)/.test(m.userData.key) && !m.userData.key.includes(':')) g.add(new THREE.Mesh(m.geometry, floor.material)); root.add(g); }   // (what has been built can be stood on and bumped into)
      const L = land.lit();
      walk = await createWalk({ w: { root, ground: (x, z) => floorAt(x, z) }, scene, camera, lit: L, spots: [], as: await walkingAs(), roam: { ...(ship ? (() => { const a = ship.hatch(); return { from: [a.x - a.nx * 2.3, a.z - a.nz * 2.3], face: [8 * W, 0], eye: 3.1, ceiling: 2.6 * H }; })() : { from: [0.3, Math.min(5.6, reach() - 2)], face: [0, -2], eye: 3.7, ceiling: 9 }), at: [0, 0], reach: reach() + 0.4, block: (x, z, y) => blocked(x, z, y ?? 0) } });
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
  if (ship) { const a = ship.hatch(), d = Math.hypot(a.x - f.x, a.z - f.z) - 0.5; for (const t of things) if (t.p.helm) { const k = Math.hypot(t.q.x - f.x, t.q.z - f.z) - 0.5; if (k < bestD && Math.abs(f.y - t.q.y) < 1.5) { bestD = k; near = t; } } if (d < bestD && f.y < 1.6) near = hatchWay; }
  if (near !== gcNear) { gcNear = near; const label = near ? (near.fam ? 'Say hello' : near.p.wish ? 'Make a wish' : near.p.helm ? 'Set a course' : near.p.name) : ''; controls?.setInteract(near ? { label, run: () => openThing(near) } : null); panel.near(near ? label : ''); }
}
const hatchWay = { q: {}, p: { name: 'Open the hatch' }, hatch: true };
function openThing(t) { if (!t) return; if (t.hatch) return panel.hatch(); if (t.marks) panel.marks(t, 0); else touch(t); }

const useNear = () => { if (gcNear && !controls) openThing(gcNear); };

// ---- a tap ----------------------------------------------------------------------------------------------------------------------------------------------------------------
const overCoin = (x, y) => { if (!coin) return false; pointAt(x, y); const c = coin.obj.position.clone(); c.y += 0.3; return ray.ray.distanceToPoint(c) < 0.32; };
const hover = (x, y) => { const t = under(x, y); return mode === 'decorate' ? !!t && !t.home : !!(t && (t.marks || t.fam || t.p.wish || t.p.helm || isLamp(t.p))) || overCoin(x, y); };
/** Whether a place on the picture is close about a thing. */
function nearTo(t, x, y) { const c = t.box.getCenter(V()).applyMatrix4(t.obj.matrixWorld).project(camera); return Math.hypot((c.x + 1) / 2 * innerWidth - x, (1 - c.y) / 2 * innerHeight - y) < 76; }
function tap(x, y, add) {
  if (film.on) { panel.film(false); return; }
  if (!sounding && den.sound) { sounding = true; bed(den.sound); }
  if (mode === 'decorate') {
    let t = under(x, y); if (t?.home && (chosen || team.size || add || choosing)) t = null;
    if ((add || choosing) && !t) { if (!choosing) choose(null); return; }
    choose(t, (add || choosing) && !!t); if (t) hop(t);
  } else if (mode === 'look') {
    if (overCoin(x, y)) return takeCoin();
    const t = under(x, y); if (!t) return;
    if (t.marks?.length) { let k = 0, d = Infinity; t.marks.forEach((m, i) => { const q = m.at.clone().applyMatrix4(t.obj.matrixWorld), n = ray.ray.distanceToPoint(q); if (n < d) { d = n; k = i; } }); panel.marks(t, k); hop(t); } else touch(t);
  } else if (mode === 'walk') { const t = under(x, y); if (overCoin(x, y)) { walk.go(coin.obj.position); return; } if (t && t === gcNear) return openThing(t); const p = ship ? walk.hit((pointAt(x, y), ray.ray)) : meet(x, y, 0); if (p && Math.hypot(p.x, p.z) < reach()) walk.go(p); }
}
let sounding = false;

// ---- pictures -----------------------------------------------------------------------------------------------------------------------------------------------------------
/** Draws the den at a size, from where the eye is, and hands back a canvas. */
function develop(w, h, from) {
  const keepView = { ...view, at: view.at.clone() }, keepAim = { ...aim, at: aim.at.clone() }, size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), hidden = [...marks2, coin?.obj].filter((o) => o?.visible), ins = { ...inset };
  for (const o of hidden) o.visible = false;
  inset.x = inset.y = inset.tx = inset.ty = 0;
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  if (from) { Object.assign(view, from); view.at.copy(from.at); }
  const y = view.yaw + film.turn, c = Math.cos(view.pitch);
  camera.clearViewOffset(); camera.aspect = w / h; camera.fov = h > w ? 46 : 37;
  if (mode !== 'walk' || from) { camera.position.set(view.at.x + Math.sin(y) * c * view.dist, Math.max(ship ? land.ground(0, 0) + 1 : 0.3, view.at.y + Math.sin(view.pitch) * view.dist), view.at.z + Math.cos(y) * c * view.dist); camera.up.set(0, 1, 0); camera.lookAt(view.at); }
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
  try { const c = develop(1120, 700, ship ? { ...ship.best(false, W), pitch: 0.5 } : { yaw: 0.32, pitch: 0.17, dist: 12.5, at: V(0, 1.75, -1.2) }); let url = c.toDataURL('image/webp', 0.7); if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.72); if (url.length < 260000) localStorage.setItem(PICTURE, url); } catch { /* no room for a picture: the page draws its own */ }
}

// ---- each frame --------------------------------------------------------------------------------------------------------------------------------------------------------------
function fit() { renderer.setPixelRatio(graphics.sharp()); renderer.setSize(innerWidth, innerHeight, false); if (land?.falling) land.falling.userData.view.value = (innerHeight * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360)); }
let last = 0, lifeAt = 0;
function live(dt) {
  if (!calm) time.value += dt;
  still += dt;
  const t = time.value;
  // (filming: a slow swing from one side of the den to the other, and back)
  if (film.on) { film.t += dt; film.turn = ship ? film.t * 0.11 : clamp(1.15 * Math.sin(film.t * 0.11), -2.05 - view.yaw, 2.05 - view.yaw); }
  if (mode === 'walk') walkTick(dt); else placeEye(dt);
  const foot = mode === 'walk' && walk?.walker.feet;
  for (const x of things) { if (x.p.door) { const u = x.obj.userData, want = x.ajar || (foot && Math.hypot(x.q.x - foot.x, x.q.z - foot.z) < 1.7 * x.q.s && Math.abs(x.q.y - foot.y) < 2) ? 1 : 0; u.open = calm ? want : (u.open ?? 0) + (want - (u.open ?? 0)) * Math.min(1, dt * 5); if (calm) u.tick?.(t); }   // (a door opens to whoever walks up to it)
    if (!calm && !x.q.k) x.obj.userData.tick?.(t + x.q.x); if (x.fam) wander(x, dt, 1.1); }
  if (mine) { mine.obj.visible = mode !== 'walk'; if (mine.obj.visible) wander(mine, dt, 2.6); }
  if (ship) { ship.turn(); if (!calm) { ship.tick(t); land.tick(t); } }
  if (!calm) { if (!ship) home.shell.userData.tick?.(t); coin?.obj.userData.tick?.(t); }
  for (const [x, k] of hops) { const n = k + dt * 2.6; if (n >= 1) { hops.delete(x); stand(x); continue; } hops.set(x, n); const s = Math.sin(n * Math.PI), w = 1 + 0.09 * Math.sin(n * Math.PI * 2) * (1 - n); x.obj.position.y = x.q.y + 0.09 * s; x.obj.scale.set(x.q.s / w, x.q.s * w, x.q.s / w); const st = x.obj.getObjectByName('still'); if (st && !st.visible) hops.delete(x), stand(x); }
  mark.material.opacity = 0.55 + 0.2 * Math.sin(t * 2.4);
  lend(dt); hands?.tick(dt); grip?.update();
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
let lines = (() => { try { return localStorage.getItem('garden-den-neat-v1') !== 'off'; } catch { return true; } })();
const priced = (list) => (id) => list.find(([x]) => x === id)?.[2];
const table = { wing: priced(WINGS), drive: priced(DRIVES), prow: priced(PROWS), deck: priced(DECKS), rooms: priced(ROOMS), home: (id) => HOME[id]?.price, size: (id) => SIZES.find(([x]) => x === id)?.[2], plot: (id) => PLOTS.find(([x]) => x === id)?.[2], land: (id) => LANDS.find(([x]) => x === id)?.[2], hour: (id) => HOURS.find(([x]) => x === id)?.[2], weather: (id) => WEATHERS.find(([x]) => x === id)?.[2] };
/** The way out onto Lull, with the private circle somebody came in with. */
const lullHref = () => `./lull.html?at=ship${params.get('circle') ? `&circle=${encodeURIComponent(params.get('circle'))}` : ''}`;
const D = {
  lullHref, params, get few() { return few; },
  guest, coins, phone, calm, canvas, scene, camera, renderer, act, view, aim, film, ray, inset, get team() { return team; },
  land: () => land, cam: () => camera, get den() { return den; }, get mode() { return mode; }, get things() { return things; }, get chosen() { return chosen; }, get roofOff() { return roofOff; }, get canUndo() { return past.length > 0; }, get canRedo() { return ahead.length > 0; },
  get walk() { return walk; }, get brush() { return brush; }, get choosing() { return choosing; }, get lines() { return lines; }, get holding() { return !!hold.held; }, get drawing() { return hold.drawing; }, get panel() { return panel; },
  floorAt, inHome, wallAt, reach, meet, pointAt, under, nearTo, hover, tap, stand, moved, fresh, say, tone, setBrush, brushBegin, brushEnd, setDown, takeBack, useNear, bringSet, asking, ownsPiece,
  ship, ...(ship ? { keepIn: ship.keepIn, seen: ship.seen, floors: ship.floors, along: () => ship.along(view.at) } : {}),
  walls: () => (den.home.id === 'bare' || den.home.id === 'sky' ? [] : [home.shell]), homeFloor: () => (den.home.id === 'bare' ? 0 : HIGH * H), homeHigh: () => H, homeCentre: () => ({ x: homeThing.q.x, z: homeThing.q.z, r: homeThing.q.r, on: den.home.id !== 'bare' }), get homeThing() { return homeThing; },
  get hands() { return hands; }, get hold() { return hold; }, lift: (...l) => P.lift(...l), wake() { still = 0; },
  /** The part of the picture nothing lies over. */
  room() { const hide = document.body.classList.contains('from-basket') || document.body.classList.contains('carrying'); return { l: hide ? 0 : inset.tx, t: 0, r: innerWidth, b: innerHeight - (hide ? 0 : inset.ty) }; },
  setLines(on) { lines = hold.opts.lines = on; try { localStorage.setItem('garden-den-neat-v1', on ? 'on' : 'off'); } catch { /* for now only */ } panel.sync(); say(on ? 'Things will join and line up.' : 'Things will go exactly where you put them.'); },
  setChoosing(on) { choosing = on; setBrush(null); if (on && chosen && !chosen.home && !chosen.trying) chooseAll([chosen]); else if (!on) choose(null); panel.sync(); },
  chooseAll,
  /** Everything close round what is chosen, chosen with it. */
  around() { const c = chosen ?? [...team][0]; if (!c) return; const R = Math.max(1.3, (c.p.solid ?? 0.5) * c.q.s + 1); chooseAll(things.filter((t) => !t.trying && !t.home && (team.has(t) || Math.hypot(t.q.x - c.q.x, t.q.z - c.q.z) < R))); },
  /** What is chosen, as a corner to keep: set round its own middle, heights from the floor under it. */
  asCorner() { const list = (team.size ? [...team] : chosen ? [chosen] : []).filter((t) => !t.marks && !t.home); if (!list.length) return null; const x = list.reduce((a, t) => a + t.q.x, 0) / list.length, z = list.reduce((a, t) => a + t.q.z, 0) / list.length; return list.map((t) => ({ ...t.q, x: t.q.x - x, z: t.q.z - z, y: t.q.y - floorAt(t.q.x, t.q.z) })); },
  setMode, goWalk, bring, choose, takeHome, commit, lookHome, develop,
  undo: () => back(past, ahead), redo: () => back(ahead, past),
  roof(off) { roofOff = off; if (ship) { ship.show(off && mode !== 'walk'); return; } home.roof.visible = !off; fresh(); },
  /** Straight down from above, with the roof off; and back. */
  above(on) { if (on) { D.before = { yaw: aim.yaw, pitch: aim.pitch, dist: aim.dist, roof: roofOff }; aim.pitch = 1.5; aim.yaw = Math.round(aim.yaw / (Math.PI / 2)) * (Math.PI / 2); aim.dist = ship ? 30 * W : Math.max(aim.dist, tall() ? 21 : 13); if (ship) aim.at.set(0, 0.5, 0); D.roof(true); } else { const b = D.before ?? { pitch: 0.4, dist: 14, roof: SHIP }; aim.pitch = Math.min(b.pitch, 1); aim.dist = b.dist; D.roof(b.roof); } panel.sync(); },
  get fromAbove() { return aim.pitch > 1.35; },
  swing(a) { aim.yaw += a; },
  home(to) { const was = den.home; resettle(() => { den.home = clean({ home: { ...was, ...to } }).home; raiseHome(); }); },
  place(to) { if (to.plot) { const far = PLOTS.find(([x]) => x === to.plot)?.[3] ?? 9.4; if (things.some((t) => Math.hypot(t.q.x, t.q.z) > far + 0.01) || Math.hypot(homeThing.q.x, homeThing.q.z) > far) { say('Some things stand outside that garden. Bring them nearer first.'); return false; } } Object.assign(den, clean({ ...den, ...to })); raiseLand(); return true; },
  sound(id) { den.sound = id; sounding = true; bed(id); },
  owns: (kind, id) => !coins || coins.owns(`${LEDGER}-${kind}-${id}`) || !table[kind]?.(id),
  rename(name) { den.name = clean({ name }).name; keep(); },
  back(id) { den.away = den.away.filter((x) => x !== id); bringMade(); commit(); const t = things.find((x) => x.q.i === `~${id}`); if (t) { choose(t); hop(t); } },
  lookAt(t) { aim.at.set(t.q.x, Math.min(3, t.q.y + 0.5), t.q.z); aim.dist = Math.min(aim.dist, 8); },
  /** Changes to a den kept aside (state.js), or the first one again. Undo brings this one back. */
  turnTo(d) { const { home: h, plot, grass, sound, land: l, season, hour, weather, items, away = [] } = clean(d); become({ home: h, plot, grass, sound, land: l, season, hour, weather, items, away: [...new Set([...away, ...den.away])] }); commit(); lookHome(); },
  startAgain() { D.turnTo(starter()); },
  clear() { choose(null); remove(...things.filter((t) => !t.marks)); commit(); },
};
const api = D, hold = createHold(D);
hold.opts.lines = lines;
(async () => {
  fit(); lookHome(true);
  await stage(0.15, guest ? either('Finding their den', 'Finding their ship') : either('Finding your den', 'Finding your ship'));
  if (ship) { const way = params.get('via') === 'lull' ? lullHref() : params.get('via') === 'world' ? './index.html' : ''; if (way) { const a = $('leave'); a.href = way; a.lastElementChild.textContent = params.get('via') === 'lull' ? 'Step out onto Lull' : 'Back to the 3D Garden'; } }
  else if (params.get('via') === 'world') { const a = $('leave'); a.href = './index.html?at=den&out&via=den'; a.lastElementChild.textContent = 'Back to the 3D Garden'; }
  if (!den.started && !guest) den.started = new Date().toISOString().slice(0, 10);
  if (ship) raiseHome(); raiseLand(); await stage(0.45, either('Raising the roof', 'Opening the hatch'));
  if (!ship) raiseHome(); await stage(0.6, 'Setting things out');
  const left = letGone();
  for (const q of den.items) if (q.i[0] !== '~') { if (Math.abs(q.y) < 0.001) q.y = floorAt(q.x, q.z); raise(q); }
  bringMade(); ownFamiliar(); hideCoin(); if (shot) await Promise.all([mine, ...things].map((t) => t?.fam?.ready)); await stage(0.85, 'Lighting the lamps');
  P.settle(ship ? things.filter((t) => !t.p.wall) : things);
  panel = createPanel(api); hands = createHands(D); grip = createGrip(D);
  placeEye(1); live(0.016); for (let i = 0; i < 30; i++) lend(0.2);
  await finish.ready(scene, camera);
  await stage(1);
  $('loading').classList.add('gone'); document.body.classList.add('ready');
  addEventListener('resize', () => { fit(); if (mode === 'look') lookHome(); });
  if (left) { commit(); say(either('What you gave a friend has left your den.', 'What you gave a friend has left your ship.')); }
  coins?.on(() => { if (!things.some((t) => !t.trying && goneAway(t.q.i))) return; choose(null); raiseAll(); was = copy(); keep(); panel.sync(); say(either('What you gave a friend has left your den.', 'What you gave a friend has left your ship.')); });
  addEventListener('den-draw', fresh);
  if (shot) { time.value = 20; const at = shot.split(',').map(Number); if (at.length > 2) { Object.assign(view, { yaw: at[0], pitch: at[1], dist: at[2] }); Object.assign(aim, view, { at: view.at }); if (at.length > 5) { view.at.set(at[3], at[4], at[5]); } aim.at = view.at.clone(); } mode = 'look'; live(0.016); for (let i = 0; i < 40; i++) lend(0.2); renderer.shadowMap.needsUpdate = true; finish.render(scene, camera); window.__den = api; window.__shotReady = true; return; }
  if (new URLSearchParams(location.search).has('step')) { window.__den = Object.assign(api, { step(dt = 0.05, n = 1) { for (let i = 0; i < n; i++) live(dt); finish.render(scene, camera); }, takeCoin, coin: () => coin, walker: () => walk, inside: inHome, grip, surface: hold.surface, pour, fingers: () => hands.busy,
    load(d) { P.clear(); den = clean(d); if (den.items.length !== d.items.length) console.error('some pieces were left out'); den.items.forEach((q, k) => { q.on = d.items[k].on; q.up = d.items[k].up; }); if (ship) raiseHome(); raiseLand(); if (!ship) raiseHome(); for (const t of [...things]) remove(t); for (const q of den.items) { const t = raise(q); q.y = (q.on ? hold.surface(q.x, q.z, t) : floorAt(q.x, q.z)) + (t.p.hang ?? 0) + (q.up ?? 0); if (d.items[q.k = den.items.indexOf(q)].y) q.y = d.items[q.k].y; delete q.k; stand(t); } was = copy(); mine && (scene.remove(mine.obj), mine = null); fresh(); return den; }, info: () => ({ ...(() => { const r = renderer.info; r.autoReset = false; r.reset(); finish.render(scene, camera); const o = { calls: r.render.calls, tris: r.render.triangles }; r.autoReset = true; return o; })(), geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }) }); mode = 'look'; panel.begin(); api.step(0.05, 20); window.__shotReady = true; return; }
  mode = 'look'; document.body.classList.add('looking');
  graphics.begin(renderer, fit);
  panel.begin();
  requestAnimationFrame(frame);
  // what is kept elsewhere can change while the den is open, in another tab
  let stamp = madeStamp();
  const look = () => { const s = madeStamp(); if (s !== stamp && mode !== 'decorate') { stamp = s; bringMade(); pourSoon(); } };
  addEventListener('storage', (e) => { if (!e.key || /^(garden|atlas)-/.test(e.key)) setTimeout(look, 200); });
  addEventListener('garden-character', ownFamiliar);
  addEventListener('hashchange', () => { if (/^#see=/.test(location.hash)) location.reload(); });
  if (!guest) { save(den); setTimeout(picture, 2600); setTimeout(() => { coins?.welcome(); panel.arrivals(); }, 1200); }
  if (params.has('walk')) goWalk();
})().catch((e) => { console.error(e); $('loading-line').textContent = either('The den could not open just now.', 'The ship could not open just now.'); document.querySelector('.veil-bar')?.replaceWith(Object.assign(document.createElement('a'), { href: either('../den.html', '../index.html'), className: 'gbtn', textContent: either('See your den as a picture', 'Back to the Garden') })); });
