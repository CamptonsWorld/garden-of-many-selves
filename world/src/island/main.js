// The whole Garden in one piece: the island of the painted map, to walk and to fly over, with every place standing on it.
// This file is the page. It puts the island together (the files beside it, and what tools/island made in world/island/),
// brings in whoever walks (places/walk.js), and runs the clock. over.js is what lies over the picture; pilot.js flies you
// somewhere; design notes are in world/places/island/design.md.
//
//   ?at=<place>  start on that place's path        &out  facing away from it, as if you had just stepped out
//   ?out         before the great Tree's door, facing the garden        ?tour  the flying tour at once        &film  no buttons
//   ?rehearse    the rehearsal sky of the Night of Lanterns (lanterns.js)
//   ?shot, ?step for the tools: nothing moves until window.__isle.tick(seconds) says so (?shot with ?at or ?out is the
//                view on arriving there, without her in it: the picture a doorway shows; ?shot=x,y,z,tx,ty,tz,fov is the island
//                seen from x,y,z towards tx,ty,tz, and a y below 0 means that far above the ground)
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { gardenControls } from '../lib/controls.js';
import { gardenGuide } from '../lib/guide.js';
import { calm, clamp, createFinish, ease, lerp, time, V } from '../places/kit.js';
import { carryOver, phone } from '../places/page.js';
import { visited } from '../places/keep.js';
import { walkingAs, walkWords } from '../places/self.js';
import { stepThrough, warm } from '../places/step.js';
import { MEADOW } from '../figure/flight/flight.js';
import { createSpeedLines } from '../figure/flight/lines.js';
import { createSounds } from '../valley/sounds.js';
import { fetchCrate } from './crate.js';
import { createLight, U } from './light.js';
import { hangLanterns } from './lanterns.js';
import { createGround, loadGround } from './ground.js';
import { createClouds, createSky } from './sky.js';
import { createSea } from './sea.js';
import { loadStacks } from './stacks.js';
import { createPlaces } from './places.js';
import { createPlants } from './plants.js';
import { create as growGrass } from './grass.js';
import { create as pourWater } from './water.js';
import { create as growTree, DOOR } from './tree.js';
import { create as setBits, SEATS } from './bits.js';
import { create as wake } from './life.js';
import { create as settle } from './folk.js';
import { createCoins } from './coins.js';
import { loadSolids } from './solid.js';
import { createPilot, skyline, tourLine, wayTo } from './pilot.js';
import { createOver, ICON, inWords, sight } from './over.js';
import { LIGHTS, OWN, pinOf, PLACES, WAY_IN } from './plan.js';

const params = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), base = new URL('../../island/', import.meta.url);
const shot = params.has('shot'), still = shot && !params.has('at') && !params.has('out'), stepped = params.has('step') || shot, film = params.has('film');
const detail = graphics.profile, gentle = detail.paint === 0;
const stage = async (k, line) => { $('loading-bar').style.width = `${Math.round(k * 100)}%`; if (line) $('loading-line').textContent = line; await new Promise((r) => setTimeout(r)); };
document.documentElement.classList.toggle('calm', calm);
document.documentElement.classList.toggle('film', film || shot);

// ---- the island ---------------------------------------------------------------------------------------------------------------------------
const canvas = $('view');
const renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: stepped }, '../map.html#room-self');
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 2600);
const files = Promise.all([loadGround(base), fetchCrate(new URL('far.bin', base))]);
await stage(0.06, 'Finding the way');
const [land, far] = await files;
await stage(0.34, 'Raising the land from the sea');
const stacks = await loadStacks(base, far.note.stacks), light = createLight(scene, { phone: gentle });
const ground = createGround(land), sky = createSky(), clouds = createClouds(), sea = createSea(land);
scene.add(ground.mesh, sky, clouds.mesh, sea);
await stage(0.46, 'Setting each place on its path');
const places = createPlaces(stacks, { near: gentle ? 22 : 30, sharp: !gentle });
places.all(far);
scene.add(places.root);
const plants = await createPlants(base, land, stacks, { density: detail.density < 0.6 ? 0.55 : 1, sharp: !gentle });
scene.add(plants.root);
await stage(0.6, 'Growing the great Tree');
const made = { scene, land, stacks, light, base, places, renderer, plants, ground, sharp: !gentle, phone: gentle, dense: detail.density * 1.35 };
const water = await pourWater(made), tree = (made.tree = growTree(made)), bits = setBits(made), life = wake(made), folk = await settle(made);
const moving = [await growGrass(made), water, tree, bits, life, folk].filter((m) => m?.update);
const finish = createFinish(renderer, { warmth: 0.07, saturation: 1.12 }), lines = createSpeedLines(scene, { color: '#fff3dc' });
await stage(0.74, 'Letting the light in');
const top = skyline({ land, places, plants, far, tree });
const coins = createCoins({ scene, land, top, purse: shot || film ? null : window.GardenCoins });
const solids = still ? null : loadSolids(base, { land, places, plants, tree, bits, folk });
solids?.catch(() => {});   // (said again where it is waited for)

function fit() {
  renderer.setPixelRatio(graphics.sharp());
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', fit);
fit();

// ---- who walks ------------------------------------------------------------------------------------------------------------------------------
// Her paint takes the light of the hour she stands in (light.js), a lamp if one is near, and the shade of the trees.
const lit = { sun: U.uSunDir.value, sunColor: new THREE.Color(), sky: new THREE.Color(), lamp: V(0, -50, 0), lampColor: new THREE.Color() };
const lamps = [
  ...LIGHTS.map((l) => ({ at: l.at, color: l.color, reach: l.reach })),
  ...Object.values(places.list).flatMap((p) => p.note.lamps.map((l) => ({ at: [p.x + l.at[0], p.y + l.at[1], p.z + l.at[2]], color: l.color, reach: l.reach }))),
  ...plants.groups.filter((g) => g.name === 'lamp').flatMap((g) => Array.from({ length: g.n }, (_, i) => ({ at: [g.at[i * 4], g.at[i * 4 + 1] + 1.65, g.at[i * 4 + 2]], color: [1, 0.55, 0.22], reach: 6 }))),
];
let open = 1, glow = 0;
const lampAt = V(0, -50, 0), lampTone = new THREE.Color();
function dress(p, dt) {
  const high = p.y - Math.max(0, land.heightAt(p.x, p.z)), want = high > 7 ? 1 : land.matterOf(p.x, p.z, 3), k = 1 - Math.exp(-dt * 3);
  open = lerp(open, want, k);
  let best = null, most = 0;
  for (const l of lamps) { const d = Math.hypot(l.at[0] - p.x, l.at[1] - p.y - 1.2, l.at[2] - p.z), s = d < l.reach ? 1 - d / l.reach : 0; if (s > most) { most = s; best = l; } }
  // (in the air she has a little gold light at her back, so that she stands out against the trees)
  const air = !best && walk.flying;
  if (best) { lampAt.set(...best.at); lampTone.setRGB(...best.color); } else if (air) { lampAt.copy(camera.position).sub(p).setY(0).setLength(1.7).add(p); lampAt.y += 2.1; lampTone.setRGB(1, 0.74, 0.44); }
  glow = lerp(glow, best ? U.uLamps.value : air ? 1.7 : 0, k);
  lit.sunColor.copy(U.uSunC.value).multiplyScalar(1.9 * (0.2 + 0.8 * open));
  lit.sky.copy(U.uUpC.value).lerp(U.uEarthC.value, 0.25).add(U.uFillC.value).multiplyScalar(0.62 + 0.3 * open);
  lit.lamp.copy(lampAt); lit.lampColor.copy(lampTone).multiplyScalar(1.5 * glow);
  walk.relight();
}

const wanted = params.get('at'), known = (id) => id && (PLACES[id] || OWN[id]) && WAY_IN[id];
/** Where someone comes in: on a place's path, or before the great Tree. */
function doorstep(id, out) {
  const [x, z] = WAY_IN[id], [px, pz] = pinOf(id), l = Math.hypot(px - x, pz - z) || 1, away = out ? 1 : -1;
  return { from: [x, z], face: [x - ((px - x) / l) * away * 4, z - ((pz - z) / l) * away * 4] };
}
const entry = known(wanted) ? doorstep(wanted, params.has('out'))
  : params.has('out') ? { from: [WAY_IN.self[0], WAY_IN.self[1] + 1.2], face: [WAY_IN.self[0] + 0.6, WAY_IN.self[1] + 12] }
    : { from: [WAY_IN.self[0] + 0.5, WAY_IN.self[1] + 8.5], face: pinOf('self') };

// (what is hidden shows as a gold point on the corner map when it is near)
const purse = () => over.coins(coins.got, coins.a, coins.list.filter((c) => c.gone === undefined).map((c) => c.at));
let walk = null, pilot = null, friend = null, words = walkWords(false), state = 'rails', blend = null, entering = false;
// What she may stand beside: every place (she is in it), the Tree's door and its trunk, the fire, the den's door, the Fairy House.
const beside = (id, label, near, foot, high = 1.3, run = () => enter(id)) => ({ id, label, near: Math.max(near, id === 'self' || !WAY_IN[id] ? 0 : Math.hypot(WAY_IN[id][0] - foot[0], WAY_IN[id][1] - foot[1]) + 1.3), foot, run, hitMesh: { position: V(foot[0], Math.max(0, land.heightAt(...foot)) + high, foot[1]) } });
const spots = [
  ...Object.keys(PLACES).filter((id) => PLACES[id].page !== null).map((id) => beside(id, sight(id).into, Math.max(...PLACES[id].core.slice(0, 2)) + 1.5, pinOf(id))),
  beside('self', sight('self').into, 3.6, [pinOf('self')[0], pinOf('self')[1] + DOOR.front + 1.6]),
  beside('talk', 'Speak with the Tree', 9.5, pinOf('self'), 5, () => over.openTalk()),
  beside('campfire', 'Sit by the fire', 5.5, pinOf('campfire'), 0.8, () => sit()),
  beside('den', sight('den').into, 3.4, pinOf('den')), beside('fairy', sight('fairy').into, 2.8, pinOf('fairy'), 1),
];
const roam = {
  ...entry, at: [0, 0], reach: 186, eye: 4.4, most: 9, chase: 1.5, rise: 0.24, sight: 120, light: 1, level: -0.5, ceiling: 130, flight: { ...MEADOW, camPull: 1.5 }, surface: () => 0.06,
  solid: (physics, RAPIER) => shapes.first(physics, RAPIER, ...entry.from),
};
let shapes = null, whole = false;
async function comeIn() {
  const [me, got, { createWalk }] = await Promise.all([walkingAs(), solids, import('../places/walk.js')]);
  shapes = got;
  const w = await createWalk({ w: { root: new THREE.Group(), ground: (x, z) => land.heightAt(x, z) }, scene, camera, lit, roam, spots, as: me });
  walk = w; words = walkWords(w.own); w.hide(true);
  pilot = createPilot({ walk: w, land, onEnd: landed });
  if (!shot) import('../places/companion.js').then(({ createCompanion }) => { friend = createCompanion({ scene, feet: () => w.walker.feet, yaw: () => w.walker.yaw, floorAt: w.floorAt, flying: () => w.flying }); }).catch(() => {});
}
const coming = still ? Promise.resolve() : comeIn().catch((e) => { console.warn('Walking could not start', e); over.note(words.cannot); });

// ---- coming in from the sea --------------------------------------------------------------------------------------------------------------------
// While she is on her way, the eye comes in over the water, under the flowered arch and up over the garden to the Tree.
const RAILS = [
  [-30, 5.5, 168, -8, 9, 60], [-13, 3.4, 124, -6, 7, 70], [-5.6, 5.3, 92, -6, 9, 40], [-3, 11, 62, -14, 12, 0], [8, 20, 34, -24, 17, -24], [2, 19, 12, -26, 17, -24], [-14, 11, 6.5, -25, 11.5, -23],
].map((r) => [V(...r.slice(0, 3)), V(...r.slice(3))]);
const path = new THREE.CatmullRomCurve3(RAILS.map((r) => r[0]), false, 'centripetal'), gazes = new THREE.CatmullRomCurve3(RAILS.map((r) => r[1]), false, 'centripetal'), gaze = V(), RAIL = 15;
// (a slow drift over the water first, while the whale leaps; then away, and slowing as the Tree fills the picture)
const speedAt = (t) => (0.13 + 0.87 * ease((t - 2.4) / 2.4)) * (1 - 0.93 * ease((t - RAIL + 5) / 5)), going = [0];
for (let i = 1; i <= 150; i++) going.push(going[i - 1] + speedAt((i / 150) * RAIL));
let rail = 0;
function rails(dt) {
  rail = Math.min(RAIL, rail + dt);
  const k = Math.min(149.999, (rail / RAIL) * 150), i = Math.floor(k), u = lerp(going[i], going[i + 1], k - i) / going[150], sway = Math.sin(time.value * 0.5) * 0.25;
  path.getPoint(u, camera.position); gazes.getPoint(u, gaze);
  camera.position.y = Math.max(camera.position.y, Math.max(0, land.heightAt(camera.position.x, camera.position.z)) + 1.2) + sway * 0.4;
  camera.fov = innerHeight > innerWidth ? 66 : 54;
  camera.up.set(0, 1, 0); camera.lookAt(gaze); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return rail >= RAIL;
}

// ---- going about -----------------------------------------------------------------------------------------------------------------------------------
/** Something put over the picture for a moment, while everything under it moves. */
const cover = $('cover');
async function behind(what) {
  cover.classList.add('on');
  await new Promise((r) => setTimeout(r, calm ? 60 : 420));
  what();
  await new Promise((r) => setTimeout(r, 120));
  cover.classList.remove('on');
}
/** She has the reins. */
function setOut({ quick = false } = {}) {
  if (!walk || state === 'walk') return;
  blend = quick || calm ? null : carryOver(camera, state === 'rails' ? 2.6 : 1.3);
  if (state === 'sit') over.card(null);
  state = 'walk';
  walk.hide(false);
  document.body.classList.add('begun');
  $('title').classList.remove('on');
}
let trip = null; // { id } while she is flown somewhere, { tour } on the tour
async function go(id) {
  await coming;
  if (!walk || !known(id)) return;
  over.begin(false); over.tour(null);
  pilot.stop();
  setOut();
  const [x, z] = WAY_IN[id], f = walk.walker.feet;
  if (calm) return behind(() => { const d = doorstep(id); walk.stand(...d.from, Math.atan2(d.face[0] - x, d.face[1] - z)); over.here(id); });
  if (!walk.flying && Math.hypot(f.x - x, f.z - z) < 5) return over.here(id);
  trip = { id };
  over.note(`Flying to ${inWords(sight(id).name)}`);
  pilot.start(wayTo(f, id, { land, top }));
}
// ---- friends: whoever walks here with you is on both maps, and you can fly to them ------------------------------------------------------------------
const others = () => window.GardenTogether?.current?.people?.people ?? new Map(), called = (p) => p.card.name || p.card.id;
const company = () => [...others().values()].map((p) => {
  const photo = window.GardenTogether.current.line?.pics.get(p.pub) ?? '';
  return { key: p.s, name: called(p), color: p.card.color, x: p.pos.x, z: p.pos.z, look: `${called(p)}|${p.card.color}|${photo.length}`, face: (size) => window.GardenProfile?.avatar?.({ card: p.card, pub: p.pub, photo, size }) };
});
function meet(key) {
  const p = others().get(key);
  if (!p || !walk) return;
  const { x, z } = p.pos, f = walk.walker.feet, l = Math.hypot(f.x - x, f.z - z) || 1, end = [x + ((f.x - x) / l) * 1.8, z + ((f.z - z) / l) * 1.8];
  if (land.heightAt(...end) < 0.4) return over.note(`${called(p)} is out over the sea just now`);
  over.begin(false); over.tour(null);
  pilot.stop();
  setOut();
  if (calm) return behind(() => walk.stand(...end, Math.atan2(x - end[0], z - end[1])));
  if (!walk.flying && l < 6) return;
  trip = { at: [x, z] };
  over.note(`Flying to ${called(p)}`);
  pilot.start(wayTo(f, { end, pin: [x, z] }, { land, top }));
}
let tourWay = null;
async function tour({ from = 'self' } = {}) {
  await coming;
  if (!walk) return;
  over.begin(false);
  pilot.stop();
  tourWay ??= tourLine({ land, top });
  const first = from === 'sea' ? 0 : tourWay.marks[0].i, f = walk.walker.feet, [x, z] = WAY_IN.self, off = () => {
    trip = { tour: true, id: null };
    pilot.start(tourWay, { from: first, speed: 0.92 });
    document.body.classList.add('touring');
  };
  if (from === 'sea') { const p = tourWay.p; setOut({ quick: true }); walk.aloft(p[0], p[1], p[2], Math.atan2(p[9] - p[0], p[11] - p[2]), 9); return off(); }
  if (Math.hypot(f.x - x, f.z - z) > 26) return behind(() => { setOut({ quick: true }); walk.stand(x + 0.5, z + 7, Math.PI); off(); });
  setOut();
  off();
}
/** Which place the tour is at, and which is next. */
const passing = () => { const i = pilot.at; let now = null; for (const m of tourWay.marks) if (i > m.i - 26) now = m; return now; };
function landed(how) {
  const was = trip; trip = null;
  document.body.classList.remove('touring');
  over.tour(null);
  if (how === 'landed' && was?.id) over.here(was.id);
  if (how === 'done' && was?.tour) { trip = { id: 'self' }; pilot.start(wayTo(walk.walker.feet, 'self', { land, top })); }
}
/** Through the door of a place, into the place itself. */
function leave(href) { if (entering) return; entering = true; document.body.classList.add('leaving'); setTimeout(() => (location.href = href), calm ? 60 : 420); }
function enter(id) {
  const s = sight(id);
  if (!s || entering) return;
  entering = true;
  pilot?.stop(); walk?.still();
  stepThrough(s.href, s.pictures);
}
/** In one of the armchairs, looking into the fire. */
const seat = { at: V(), yaw: 0, pitch: 0, base: 0 };
function sit() {
  const [fx, fz] = pinOf('campfire'), f = walk.walker.feet, near = SEATS.map((s) => ({ ...s, d: Math.hypot(fx + s.at[0] - f.x, fz + s.at[1] - f.z) })).sort((a, b) => a.d - b.d)[0];
  const x = fx + near.at[0], z = fz + near.at[1];
  seat.at.set(x, Math.max(land.heightAt(x, z), 0) + 1.16, z); seat.yaw = 0; seat.pitch = 0; seat.base = Math.atan2(fx - x, fz - z);
  blend = calm ? null : carryOver(camera, 1.6);
  walk.still(); walk.hide(true);
  state = 'sit';
  over.card([over.choice(ICON.go, 'Open the Campfire', () => enter('campfire'), true), over.choice(ICON.walk, 'Stand up', () => setOut())]);
}

// ---- what lies over it ------------------------------------------------------------------------------------------------------------------------------------
const over = createOver({ calm, base, ask: {
  meet,
  go, enter, tour, leave,
  wander() { over.begin(false); setOut(); canvas.focus({ preventScroll: true }); },
  hold() { pilot.hold(); over.tour(trip?.id, pilot.held); },
  next() { const now = passing(), at = tourWay.marks.indexOf(now); if (at + 1 < tourWay.marks.length) { pilot.hold(false); hurry = tourWay.marks[at + 1].i - 24; } else { pilot.stop('done'); } },
  landHere() { const id = trip?.id ?? 'self'; pilot.stop(); go(id); },
  endTour() { pilot.stop('taken'); canvas.focus({ preventScroll: true }); },
  nearest() { const p = walk?.walker.feet ?? camera.position; let best = 'self', d = 1e9; for (const id of Object.keys(PLACES)) { const [x, z] = pinOf(id), e = Math.hypot(x - p.x, z - p.z); if (e < d) { d = e; best = id; } } return best; },
  panel(on) { if (on) walk?.still(); gc?.enable(!on && state === 'walk'); },
} });
purse();
let hurry = 0;
const heights = Object.fromEntries([...Object.keys(PLACES), ...Object.keys(OWN)].map((id) => { const [x, z] = pinOf(id); let y = 0; for (let a = -8; a <= 8; a += 2) for (let b = -8; b <= 8; b += 2) y = Math.max(y, top(x + a, z + b)); return [id, y + 2.2]; }));

// ---- keys, pointer, thumbs -------------------------------------------------------------------------------------------------------------------------------------
let gc = null, gcNear, first = false;
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), mark = life.mark;
gardenControls().then((c) => {
  if (!c) return;
  gc = c;
  c.mount({ stick: (x, y) => { if (walk && !over.open) { if (state === 'sit' && Math.hypot(x, y) > 0.3) setOut(); if (state === 'walk') { walk.stick.x = x; walk.stick.y = y; began(); } } }, look: false, actions: ['jump', 'fly', 'view'] });
  document.body.classList.add('gc-on');
  c.on('jump', () => { if (state === 'walk') walk.hop(); });
  c.on('fly', wings);
  c.on('view', view);
  c.on('map', () => (over.open === 'map' ? over.closeMap() : over.open || over.openMap()));
  c.enable(state === 'walk' && !over.open);
});
/** Off the ground, or down again. */
function wings() {
  if (state !== 'walk' || over.open) return;
  began();
  if (trip) return pilot.stop('taken');
  if (!walk.fly()) over.note(words.water);
}
function view() { if (state === 'walk') { first = !first; walk.first = first; over.note(first ? 'Through your own eyes' : 'From behind'); } }
/** They have begun by themselves: the card that asks how is not needed. */
function began() { if (over.beginning) over.begin(false); }
const hush = (e) => { e.preventDefault(); e.stopPropagation(); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select,dialog')) return;
  if (over.open) { if (over.key(e)) { hush(e); e.stopImmediatePropagation(); } return; }
  if (state === 'rails') { if (!/^(Tab|Shift|F\d)/.test(e.key)) skip(); return; }
  const pressing = e.target.closest?.('button,a') && (e.code === 'Space' || e.code === 'Enter');
  if (pressing) return;
  if (e.code === 'Escape') { if (state === 'sit') setOut(); else if (trip) pilot.stop('taken'); else began(); return; }
  if (e.code === 'KeyM') { e.stopImmediatePropagation(); return over.openMap(); }
  if (e.code === 'KeyT' && !e.repeat) return tour();
  if (e.code === 'KeyV' && !e.repeat) return view();
  if (e.code === 'KeyN' && !e.repeat) return turnMusic();
  if (e.code === 'KeyH' && !e.repeat) return document.body.classList.toggle('bare');
  if (state === 'sit') { if (/^(Key[WASDE]|Arrow|Space)/.test(e.code)) { hush(e); setOut(); } return; }
  if (state !== 'walk') return;
  if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat && offer) { hush(e); return offer.run(); }
  if (walk.key(e.code, true)) { e.preventDefault(); if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') began(); }
}, true);
addEventListener('keyup', (e) => walk?.key(e.code, false));
addEventListener('blur', () => walk?.still());

const fingers = new Map();
let pinch = 0;
canvas.tabIndex = -1;
canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 }); canvas.setPointerCapture(e.pointerId); pinch = 0; });
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y, k = 2.2 / innerHeight;
  f.x = e.clientX; f.y = e.clientY; f.far += Math.hypot(dx, dy);
  if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && Math.abs(d - pinch) > 14) { walk?.zoom(d > pinch ? -1 : 1); pinch = d; } else if (!pinch) pinch = d; return; }
  if (state === 'sit') { seat.yaw = clamp(seat.yaw - dx * k * 1.2, -1.9, 1.9); seat.pitch = clamp(seat.pitch - dy * k * 0.8, -0.7, 0.8); }
  if (state === 'walk') { walk.look(dx * k * 1.6, dy * k * 1.1); pilot.looked(); }
});
const up = (e) => {
  const f = fingers.get(e.pointerId); fingers.delete(e.pointerId);
  if (!f || f.far > 8 || e.type === 'pointercancel') return;
  if (state === 'rails') return skip();
  if (state !== 'walk' || trip) return;
  // where you tapped is where she goes
  ray.setFromCamera(mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const at = walk.hit(ray.ray);
  if (!at) return;
  began(); walk.go(at); mark?.(at);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { if (state === 'walk') { e.preventDefault(); walk.zoom(Math.sign(e.deltaY)); } }, { passive: false });
/** Straight to the Tree, for someone who does not want to watch. */
let skipped = false;
function skip() { if (skipped || rail >= RAIL) return; skipped = true; behind(() => { rail = RAIL; if (walk && state === 'rails') arrive(true); }); }

// ---- sound -----------------------------------------------------------------------------------------------------------------------------------------------------
const sounds = createSounds(), music = $('btn-music');
if (!params.has('nosound') && !shot) sounds.load().then(() => { music.hidden = !sounds.hasMusic; showMusic(); });
function showMusic() { music.setAttribute('aria-pressed', String(sounds.music)); music.classList.toggle('quiet', !sounds.music); }
function turnMusic() { if (!sounds.hasMusic) return; sounds.setMusic(!sounds.music); sounds.start(); showMusic(); over.note(sounds.music ? 'Music on' : 'Music off'); }
music.onclick = () => { turnMusic(); music.blur(); };
$('btn-tour').onclick = () => tour();
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => sounds.start(), { passive: true });
const feet = { l: false, r: false }, ankle = V();
let since = 0;
/** A step is heard when a foot comes down, louder the faster she goes. */
function footfalls(dt) {
  const w = walk.walker; since += dt;
  if (!w.grounded || w.speed < 0.5 || walk.flying) return;
  for (const side of ['l', 'r']) {
    const bone = walk.animator.bones?.[`foot_${side}`];
    if (!bone) return;
    bone.getWorldPosition(ankle);
    const lift = ankle.y - w.feet.y;
    if (lift > 0.2) feet[side] = true;
    else if (lift < 0.125 && feet[side]) { feet[side] = false; if (since > 0.15) { sounds.step(w.speed > 3 ? 0.32 : 0.2); since = 0; } }
  }
}

// ---- the clock ------------------------------------------------------------------------------------------------------------------------------------------------------
let offer = null, homeId = null, homeFor = 0, told = null, frames = 0, quietFor = 0;
const focus = V(), ahead = V(), here = V();
/** What the big button (and E) does just now. */
function offering() {
  if (state !== 'walk' || trip || over.open) return null;
  if (walk.near) return walk.near;
  if (!walk.flying) return null;
  // from the air: come down to what lies below
  const f = walk.walker.feet;
  let best = null, d = 1e9;
  for (const id of Object.keys(heights)) { if (!WAY_IN[id]) continue; const [x, z] = pinOf(id), r = PLACES[id] ? Math.max(...PLACES[id].core.slice(0, 2)) + 9 : 7, e = Math.hypot(x - f.x, z - f.z); if (e < r && e / r < d) { d = e / r; best = id; } }
  if (!best) return null;
  return (LANDS[best] ??= { id: best, label: `Land at ${inWords(sight(best).name)}`, run: () => go(best) });
}
const LANDS = {};
const posed = still ? (params.get('shot') || '').split(',').map(Number) : [];
function place(dt) {
  if (posed.length > 5 && posed.every(Number.isFinite)) { const spot = (x, y, z) => [x, y < 0 ? Math.max(0, land.heightAt(x, z)) - y : y, z]; camera.position.set(...spot(...posed)); camera.fov = posed[6] ?? 50; camera.up.set(0, 1, 0); camera.lookAt(...spot(...posed.slice(3))); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return; }
  if (state === 'rails') { if (rails(dt) && walk) arrive(); return; }
  if (state === 'sit') {
    const a = seat.base + seat.yaw, p = seat.pitch - 0.12;
    camera.position.copy(seat.at); camera.fov = innerHeight > innerWidth ? 72 : 58; camera.up.set(0, 1, 0);
    camera.lookAt(seat.at.x + Math.sin(a) * Math.cos(p), seat.at.y + Math.sin(p), seat.at.z + Math.cos(a) * Math.cos(p)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  } else walk.follow(dt);
  if (blend?.(dt)) blend = null;
}
function arrive(quick = false) {
  setOut({ quick });
  if (!film) over.begin(true);
}
/** One moment: everybody moves, then the picture is drawn (`draw` false: the tools only want time to pass). */
function tick(dt, draw = true) {
  if (!calm) time.value += dt;
  if (walk) {
    if (!whole) whole = shapes.more(frames < 4 ? 1 : 5);
    if (pilot.on) {
      let look = null;
      if (trip?.tour) {
        const now = passing();
        if (now && trip.id !== now.id) { trip.id = now.id; over.tour(now.id, pilot.held); }
        const next = tourWay.marks.find((m) => m.i > pilot.at - 9);
        if (next) { const [x, z] = pinOf(next.id); if (Math.hypot(x - walk.walker.feet.x, z - walk.walker.feet.z) < 52) look = [x, Math.max(0, land.heightAt(x, z)) + (next.id === 'self' ? 9 : 1.6), z]; }
        if (!trip.leapt && pilot.at > tourWay.sea) { trip.leapt = true; if (pilot.at < tourWay.sea + 20) life.leap(136, 82, -0.5, 1.2, -1); }
        look = life.leaping() ?? look;
        // (on to the next place: she hurries there rather than jumping)
        if (hurry) { if (pilot.at >= hurry) hurry = 0; pilot.pace(hurry ? 1.85 : 0.92); }
      } else if (trip?.id || trip?.at) { const [x, z] = trip.at ?? pinOf(trip.id); look = [x, Math.max(0, land.heightAt(x, z)) + 2, z]; }
      pilot.update(dt, look);
    }
    walk.step(dt, state !== 'walk' || !!over.open);
    if (walk.flying) life.pass(walk.walker.feet, walk.walker.speed);
    footfalls(dt);
    if (state === 'walk' && coins.update(walk.walker.feet, dt)) { purse(); if (coins.got === coins.a) setTimeout(() => over.note('All seven for today. More tomorrow.'), 2600); }
    friend?.update(dt, state === 'walk' && !first);
  }
  place(dt);
  light.mood(camera.position, Math.max(0, camera.position.y - Math.max(0, land.heightAt(camera.position.x, camera.position.z))), dt, frames < 2);
  if (!draw) { camera.getWorldDirection(ahead); if (!film) about(dt, Math.max(0, camera.position.y - Math.max(0, land.heightAt(camera.position.x, camera.position.z)))); return; }
  const eye = camera.position, floor = Math.max(0, land.heightAt(eye.x, eye.z)), high = Math.max(0, eye.y - floor), near = high > 14 ? 0.5 : 0.1;
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  U.uEye.value.copy(eye);
  renderer.toneMappingExposure = light.bright;
  if (walk) { const f = walk.walker.feet; dress(f, frames < 2 ? 9 : dt); U.uWalker.value.set(f.x, walk.flying || state !== 'walk' ? -99 : f.y, f.z, walk.walker.speed); }
  const scale = graphics.scale * (gentle ? 0.72 : 1);
  places.update(eye, dt, base, frames < 2);
  ground.update(camera, scale); plants.update(camera, scale);
  clouds.update(camera, dt); for (const m of moving) m.update(camera, dt, focus);
  const air = walk?.flying ? walk.wing.view(0) : null;
  lines.update(dt, camera, air?.velocity ?? here.set(0, 0, 0), air && !calm && state === 'walk' ? air.lines * 0.7 : 0);
  // the shadows' middle: a little ahead of the eye, on the ground
  camera.getWorldDirection(ahead);
  focus.copy(eye).addScaledVector(ahead, Math.min(high > 8 ? high * 0.9 : 7, 40)); focus.y = Math.max(0, land.heightAt(focus.x, focus.z)) + 1;
  scene.updateMatrixWorld();
  light.follow(focus, 11 + high * 0.6);
  finish.render(scene, camera);
  if (!film) about(dt, high);
  frames++;
}
/** The things that follow where you are: the maps, the signs, the button, the place's name, sound. */
function about(dt, high) {
  const p = walk && state !== 'rails' ? walk.walker.feet : camera.position, yaw = walk && state !== 'rails' ? walk.walker.yaw : Math.atan2(ahead.x, ahead.z);
  over.follow(p.x, p.z, yaw);
  const show = state === 'walk' && !over.open && !trip?.tour && walk.flying ? clamp((p.y - Math.max(0, land.heightAt(p.x, p.z)) - 5) / 6) : 0;
  if (show > 0 || frames % 6 === 0) over.signs(camera, show, (id) => heights[id], innerWidth, innerHeight);
  const next = offering();
  if (next !== offer) { offer = next; gc?.setInteract(offer ? { label: offer.label, run: offer.run, key: false } : null); if (offer && offer.id !== 'talk' && !walk.flying) warmed(offer.id); }
  if (gc && gcNear !== (state === 'walk' && !over.open)) { gcNear = state === 'walk' && !over.open; gc.enable(gcNear); }
  // standing in a place a moment is finding it: its name comes up, and it is among the places you have been
  if (state === 'walk' && !walk.flying && !trip) {
    let id = null;
    for (const [q, o] of Object.entries(PLACES)) { const [x, z] = pinOf(q); if (Math.hypot(p.x - x, p.z - z) < Math.max(o.core[0], o.core[1]) + 1) id = q; }
    if (id !== homeId) { homeId = id; homeFor = 0; }
    if (id && (homeFor += dt) > 0.8 && told !== id) { told = id; over.here(id); visited(id); }
  }
  quietFor += dt;
  if (quietFor > 0.25) {
    over.friends(company());
    const h = land.heightAt(p.x, p.z), wet = Math.max(clamp(1 - (h - 0.2) / 3.4) * clamp(1 - high / 26), 1 - clamp((water.near?.(p.x, p.y, p.z) ?? 99) / 16));
    sounds.update(quietFor, { wind: 4 + high * 0.12, gust: 0.5 + 0.5 * Math.sin(time.value * 0.23), tree: 1 - open, tarn: wet, dusk: clamp(U.uStars.value * 1.2 + 0.1) });
    quietFor = 0;
  }
  // walking in at the Tree's door is walking into the hall
  if (state === 'walk' && !entering && !trip) { const [tx, tz] = pinOf('self'); if (Math.abs(p.x - tx) < DOOR.half && p.z - tz < DOOR.front - 0.35 && p.z - tz > 0 && p.y - PLACES.self.y < 3) enter('self'); }
}
const warmed = (id) => { const s = sight(id); if (s && !navigator.connection?.saveData) warm(s.href, s.pictures[0]); };

// ---- ready -----------------------------------------------------------------------------------------------------------------------------------------------------------
const straight = calm || params.has('via') || known(wanted) || params.has('out') || params.has('walk') || params.has('tour');
if (straight && !still) {
  // (through a door, or straight to a place: she is on her feet before the veil lifts)
  await stage(0.84, 'Asking Lumina in');
  await coming;
  if (walk) { setOut({ quick: true }); if (shot) walk.hide(true); else if (params.has('tour')) tour({ from: 'sea' }); }
}
// (coming in over the water: the whale leaps beside her way, nearer the middle where the picture is narrow)
if (state === 'rails') { rails(0); if (!shot) life.leap(...(innerHeight > innerWidth ? [-17, 121] : [-4, 124]), -2.2, 1.1); } else walk.follow(0.016);
// (on a Night of Lanterns, or with ?rehearse: everyone's lanterns)
const lanterns = shot ? null : hangLanterns({ scene, land, light, phone: gentle, film, where: () => (walk && state === 'walk' ? walk.walker : null) });
camera.updateMatrixWorld();
await stage(0.92, 'Mixing the paint');
// (whoever arrives beside a place finds it whole)
if (state !== 'rails') await places.ready(camera.position, base);
await finish.ready(scene, camera);
tick(0.016); tick(0.016);
await stage(1);
window.__isle = { THREE, tick, coins, over, camera, renderer, scene, finish, light, land, places, plants, water, tree, bits, life, folk, lanterns, U, top, get walk() { return walk; }, get pilot() { return pilot; }, get state() { return state; }, get trip() { return trip; }, get tourWay() { return (tourWay ??= tourLine({ land, top })); }, get whole() { return whole; }, coming, go, tour, sit, setOut, skip, enter, wayTo: (id) => wayTo(walk.walker.feet, id, { land, top }), offering, words };
$('loading').classList.add('gone');
setTimeout(() => $('loading').remove(), 1100);
document.body.classList.add('ready');
setTimeout(() => document.documentElement.classList.remove('arriving'), 1200);
if (state === 'rails' && !shot) { $('title').classList.add('on'); setTimeout(() => $('title').classList.remove('on'), 5600); }
if (straight && !params.has('via') && !known(wanted) && !params.has('tour') && !shot && !film) over.begin(true);
if (!shot && !film) {
  gardenGuide('self').then((g) => g?.needs().then(() => friend?.choose()));
  coming.then(async () => {
    if (!walk) return;
    // walking together: friends are lit by the island's own lights, and meet you anywhere on it
    const { attach } = await import('../together/attach.js'), [cx, cz] = pinOf('self');
    attach({ id: 'garden', name: 'The 3D Garden', scene, camera, lit, sight: 90, flight: MEADOW, ground: (x, z) => Math.max(0, land.heightAt(x, z)), circle: { centre: [cx + 17, cz + 9], radius: 3.2, mats: 10 },
      self() { const w = walk.walker, f = w.feet, v = w.speed ?? 0; return { p: [f.x, f.y, f.z], r: w.yaw, a: state === 'sit' ? 'sit' : walk.flying ? 'fly' : v > 2.4 ? 'run' : v > 0.25 ? 'walk' : 'idle', v: Math.min(v, 19) }; },
      figure: () => (state === 'walk' && !first && walk.body.visible ? walk.body : null), async walk() { setOut(); }, stand: (x, z, yaw) => walk.stand(x, z, yaw) });
  }).catch((e) => console.warn('[together]', e));
}
if (shot) setTimeout(() => (window.__shotReady = true), 600);
addEventListener('pageshow', (e) => { if (e.persisted) { entering = false; document.body.classList.remove('leaving'); } });

let last = performance.now();
const loop = (now) => {
  requestAnimationFrame(loop);
  if (document.hidden) return void (last = now);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  graphics.tick(now);
  if (!graphics.paused && !entering) tick(dt);
};
if (!stepped) { graphics.begin(renderer, fit); requestAnimationFrame(loop); }
