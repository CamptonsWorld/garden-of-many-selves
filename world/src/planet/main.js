// A first planet: one world, one friend, one breath. The page: how you arrive, walk, sit and breathe, and who is with you.
// What the planet is made of is in plan.js (the recipe), ground.js, models.js, sky.js and life.js; walking on a ball in me.js.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { gardenControls } from '../lib/controls.js';
import { button, h, link, phone, quietFocus } from '../places/page.js';
import { calm, clamp, createFinish, ease, lerp, V } from '../places/kit.js';
import { ownFigure, walkingAs } from '../places/self.js';
import { figure } from '../places/lumina.js';
import { poser } from '../together/poses.js';
import { light, planetPaint } from './cubes.js';
import { MODELS, TREE } from './models.js';
import { apart, dayAt, frameAt, HOUSES, LAKE, LAMPS, layLand, litter, R, scatter, SEA, SUN, wayOf } from './plan.js';
import { makeBridge, makeFall, makeGround, makeWater } from './ground.js';
import { makeRing, makeSky } from './sky.js';
import { makeGalaxy, makeLife } from './life.js';
import { createMe, MIDDLE, placing } from './me.js';
import { createTide } from './tide.js';
import { createSounds } from './sounds.js';
import { wearSuit } from './suit.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), shot = params.get('shot'), lean = graphics.profile.density < 0.5;
const NAME = 'Little Blue Hour', KEPT = 'garden-planet-v1', UP = V(0, 1, 0);
const kept = (() => { try { return JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { return {}; } })(), keep = (o) => { Object.assign(kept, o); try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch {} };
const stage = async (k, words) => { $('loading-bar').style.width = `${k * 100}%`; if (words) $('loading-line').textContent = words; await new Promise((d) => setTimeout(d, 20)); };

const canvas = $('view'), renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }, '../observatory.html');
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.08, 420), planet = new THREE.Group();
planet.position.copy(MIDDLE); scene.add(planet);

// ---- the planet --------------------------------------------------------------------------------------------------------------
await stage(0.06, 'Opening the sky');
const sky = makeSky(renderer, lean ? 384 : 640); scene.add(sky.mesh);
await stage(0.12, 'Laying the ground');
const ground = layLand();
await stage(0.24);
const land = makeGround(ground); planet.add(land);
await stage(0.4, 'Letting the water in');
const water = makeWater(ground), fall = makeFall(ground, lean ? 180 : 320), bridge = makeBridge(ground);
planet.add(water.mesh, fall.mesh, bridge.mesh);
await stage(0.46, 'Planting the trees');
const paint = planetPaint(), shapes = new Map(), shape = (name) => { if (!shapes.has(name)) shapes.set(name, MODELS[name]()); return shapes.get(name); };
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion();
const standing = (way, high, yaw, size = 1) => m4.compose(V().copy(way).multiplyScalar(R + high), frameAt(way, q4).multiply(q5.setFromAxisAngle(UP, yaw)), V(size, size, size));
/** Many of one thing. What stands behind the curve is left out of the picture each time the planet has turned a little. */
const crowds = [];
function crowd(name, list, { shade = true } = {}) { if (!list.length) return; const mesh = new THREE.InstancedMesh(shape(name), paint, list.length); mesh.frustumCulled = false; mesh.castShadow = shade; mesh.receiveShadow = true; const all = list.map((o) => ({ way: o.way, tall: o.tall ?? 4, m: standing(o.way, o.h, o.turn ?? 0, o.size).clone() })); all.forEach((o, i) => mesh.setMatrixAt(i, o.m)); planet.add(mesh); crowds.push({ mesh, all }); }
function single(name, way, high, yaw, size = 1) { const m = new THREE.Mesh(shape(name), paint); standing(way, high, yaw, size).decompose(m.position, m.quaternion, m.scale); m.castShadow = m.receiveShadow = true; planet.add(m); return m; }
const plants = scatter(ground), groups = {}; for (const p of plants) (groups[p.kind] ??= []).push({ ...p, h: p.h - 0.12, tall: 6 });
for (const [k, list] of Object.entries(groups)) crowd(k, list);
await stage(0.56);
for (let k = 0; k < 3; k++) crowd(`house${k}`, HOUSES.filter((o) => o.kind === k).map((o) => ({ ...o, h: ground.heightAt(o.way) - 0.1, tall: 7 })));
crowd('lamp', LAMPS.map((l) => ({ ...l, h: ground.heightAt(l.way) - 0.05, tall: 2 })));
const bits = {}; for (const p of litter(ground, Math.round(1500 * clamp(graphics.profile.density * 1.3, 0.5, 1)))) (bits[p.kind === 'bell' ? 'bell1' : p.kind] ??= []).push({ ...p, tall: 0.5 });
for (const [k, list] of Object.entries(bits)) crowd(k, list, { shade: false });
single('greatTree', LAKE.way, 0.5, 0);
const SHIP = wayOf(6.5, 4); single('ship', SHIP, ground.heightAt(SHIP), 2.5);
const SEATS = [1.7, -1.7, 5.1, -5.1, 7.9, -7.9].map((x) => { let z = 9; while (ground.heightAt(wayOf(x, -z)) > SEA + 0.3 && z < 20) z += 0.1; const way = wayOf(x, -(z - 1.15)); return { way, high: ground.heightAt(way) }; });
for (const s of SEATS) single('seat', s.way, s.high, 0);
const bell = single('bell', LAKE.way, 1.55, 0);
await stage(0.66, 'Lighting the lanterns');
const life = makeLife({ ground, shape, paint, lean }); planet.add(life.group);
const galaxy = makeGalaxy(calm); galaxy.points.position.copy(LAKE.way).multiplyScalar(R); galaxy.points.quaternion.copy(frameAt(LAKE.way)); planet.add(galaxy.points);
const ring = makeRing(lean ? 420 : 900); planet.add(ring.group);

// ---- the light ---------------------------------------------------------------------------------------------------------------
const sun = new THREE.DirectionalLight('#ffd6a0', 3.6), sunWay = V(), fill = new THREE.HemisphereLight('#aab4ff', '#5a4a80', 1.2), lampLight = new THREE.PointLight('#ffc27a', 0, 9, 1.6);
sun.castShadow = true; sun.shadow.mapSize.setScalar(lean ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target, fill, lampLight);
const lit = { sun: sunWay, sunColor: new THREE.Color(), sky: new THREE.Color(), lamp: V(0, 3, 0), lampColor: new THREE.Color() };

// ---- you ---------------------------------------------------------------------------------------------------------------------
await stage(0.7, 'Helping you into your suit');
const mine = await walkingAs(), progress = (k) => { $('loading-bar').style.width = `${70 + k * 24}%`; };
const her = () => figure({ ...lit, lampMost: 0.6 }, 'starter-man-clips.glb', progress);
const { man, springs = null, body: own = null } = mine ? await ownFigure(mine, { onProgress: progress }).catch((e) => { console.warn('Your own figure could not come', e); return her(); }) : await her();
scene.add(man.object);
const solids = [...HOUSES.map((o) => ({ way: o.way, r: 2.35, high: ground.heightAt(o.way) + 6 })), ...plants.map((p) => ({ way: p.way, r: (p.kind === 'crystal' ? 0.75 : 0.5) * p.size + 0.2, high: p.h + 3, leafy: true })), ...LAMPS.map((l) => ({ way: l.way, r: 0.3, high: 2.6, leafy: true })), { way: SHIP, r: 2.5, high: 3.4, leafy: true }].map((s) => ({ ...s, cos: Math.cos(s.r / R) }));
const suit = wearSuit(man.object, man.bones);
// (the cushions stand a little above the ground)
const raised = { ...ground, heightAt: (w) => { const g = ground.heightAt(w); for (const s of SEATS) if (w.dot(s.way) > 0.99985) return Math.max(g, s.high + 0.42); return g; } };
const me = createMe({ ground: raised, bridge, solids, man, springs, own, camera, calm });
const pose = poser(man.object, man.bones), place = placing(me);
me.pose = (k, dt, t) => { if (k > 0.002) { const drop = pose.apply('sit', k, t); man.object.position.y -= drop * 0.94; } };
me.stand(wayOf(0, 0.6), Math.PI);
const sounds = createSounds(), tide = createTide({ water, bridge, sounds });

// ---- the page ----------------------------------------------------------------------------------------------------------------
let state = 'space', trip = null, seat = null, near = null, gc = null, spin = 0, together = null, told = -1, frames = 0;
const invited = /^[a-z0-9-]{3,40}$/.test(params.get('circle') || '');
const land$ = button('Land', () => landNow(), 'big');
const title = h('section.pl-title', { 'aria-labelledby': 'pl-name' }, h('p', 'A small world past the telescope'), h('h1', { id: 'pl-name' }, NAME), h('p.pl-lead', invited ? 'A friend is waiting for you down there.' : 'Walk right round it in three minutes, and sit by a lake that breathes with you.'), land$);
const say = h('p.pl-say', { role: 'status', 'aria-live': 'polite' });
let sayFor = 0; const tell = (text, seconds = 7) => { say.textContent = text; say.classList.add('on'); sayFor = seconds; };
const icon = (d) => h('span', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 30 30">${d}</svg>` });
const tab = (text, d, run) => { const b = h('button.pl-tab', { type: 'button', onclick: run }, icon(d), h('b', text)); return b; };
const bar = h('nav.pl-bar', { 'aria-label': 'On this planet' },
  tab('Breathe', '<path d="M4 12c4-5 7-5 11 0s7 5 11 0M4 20c4-5 7-5 11 0s7 5 11 0"/>', () => toWater()),
  tab('Invite', '<circle cx="11" cy="11" r="4.5"/><path d="M3 26c0-10 16-10 16 0M24 8v8M20 12h8"/>', () => invite()),
  tab('Me', '<circle cx="15" cy="13" r="9"/><path d="M10 12c2-4 8-4 10 0M8 25h14"/>', () => showMe(mePanel.hidden)));
const lines = h('canvas', { width: 512, height: 120, 'aria-hidden': 'true' }), lineG = lines.getContext('2d'), hold = h('button.gbtn.pl-hold', { type: 'button' }, 'Hold to breathe in'), cardTitle = h('h2', 'Breath Tide'), cardText = h('p', '');
const auto = button('Breathe it for me', () => { tide.auto = !tide.auto; auto.setAttribute('aria-pressed', String(tide.auto)); paintCard(); }, 'quiet'), card = h('section.pl-card', { hidden: true, 'aria-label': 'Breath Tide' }, cardTitle, cardText, lines, h('div.pl-row', hold, auto, button('Stand up', () => stand(), 'quiet')), h('p.pl-fine', 'Any pace is right. If it feels uncomfortable, breathe the way you usually do, or stop.'));
auto.setAttribute('aria-pressed', 'false');
const suitChoice = [['open', 'Glass folded back'], ['shut', 'Glass over my head'], ['off', 'No suit']], suits = h('div.choices', { role: 'group', 'aria-label': 'Your suit' }, suitChoice.map(([id, t]) => { const b = button(t, () => { keep({ suit: id }); dress(); }, 'quiet'); b.dataset.suit = id; return b; }));
const mePanel = h('section.pl-me', { hidden: true, 'aria-label': 'Me' }, h('h2', 'Your suit'), h('p', 'Garden glass goes over whatever you have on.'), suits, h('div.pl-row', link('Change your figure', './wardrobe.html'), button('See the planet from space', () => { showMe(false); toSpace(); }, 'quiet'), button('Close', () => showMe(false), 'quiet')));
const earth = h('dialog.pl-earth', { 'aria-labelledby': 'pl-earth-t' }, h('h2', { id: 'pl-earth-t', tabindex: '-1', autofocus: '' }, 'Back on Earth'), h('p', 'Everything here has stopped. Look up from the screen and find three things in the room you are in. Feel your feet on the floor.'), h('p', 'If something heavy came up, you don’t have to sit with it alone.'),
  h('ul', h('li', h('a', { href: 'https://findahelpline.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Find support in your country')), h('li', { html: 'In the U.S., call or text <b>988</b> or <a href="https://988lifeline.org/chat/" target="_blank" rel="noopener noreferrer">chat with the 988 Lifeline</a>.' })),
  h('div.pl-row', h('a.gbtn', { href: '../map.html' }, 'Leave for the Garden'), button('Stay a little longer', () => earth.close(), 'quiet')));
earth.addEventListener('close', () => { sounds.back(); });
const home = h('button.gbtn.quiet.pl-home', { type: 'button', onclick: () => { together?.hush?.(); stand(); me.still(); sounds.hush(); earth.showModal(); } }, 'Come back to Earth');
const sound = h('button.gbtn.garden-sound.quiet', { type: 'button', 'aria-label': 'Sound', onclick: () => { sounds.on = !sounds.on; paintSound(); } }); function paintSound() { sound.setAttribute('aria-pressed', String(sounds.on)); sound.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/>${sounds.on ? '<path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>' : '<path d="M16 10l5 5m0-5-5 5"/>'}</svg>`; } paintSound();
$('actions').append(sound, home);
document.body.append(title, say, bar, card, mePanel, earth);

function dress() { const k = kept.suit ?? 'open'; suit.show(k !== 'off'); suit.open = k !== 'shut'; for (const b of suits.children) b.setAttribute('aria-pressed', String(b.dataset.suit === k)); } dress(); suit.now();
function showMe(on) { if (mePanel.hidden === !on) return; mePanel.hidden = !on; me.eye.yaw += on ? 2.7 : -2.7; if (on) { me.still(); mePanel.querySelector('button').focus({ preventScroll: true }); } }
function busy() { return state !== 'walk' || earth.open; }
function look(s) { state = s; document.body.dataset.state = s; card.hidden = s !== 'sit'; gc?.enable(s === 'walk'); if (s !== 'walk') { near = null; gc?.setInteract(null); } }
function landNow() { if (state !== 'space') return; sounds.start(); look('going'); title.inert = true; trip = { t: 0, long: calm ? 0.01 : 6.5, from: 1, to: 0, then: () => { look('walk'); canvas.focus({ preventScroll: true }); tell(phone ? 'Slide your thumb to walk, and drag to look round.' : 'W A S D or the arrow keys walk, and dragging looks round. Or click where you want to go.'); } }; }
function toSpace() { if (state !== 'walk') return; me.still(); look('going'); trip = { t: 0, long: calm ? 0.01 : 5, from: 0, to: 1, then: () => { look('space'); title.inert = false; quietFocus(land$); } }; }

// sitting at the water
const taken = (s) => [...(together?.people?.people.values() ?? [])].some((p) => p.target && apart(V().fromArray(p.target.p).normalize(), s.way) < 0.9);
function sitOn(s) { seat = s; const to = V().copy(LAKE.way).applyQuaternion(me.turn); me.sit({ heading: Math.atan2(to.x, to.z) }); me.eye.yaw = me.eye.yaw + Math.atan2(Math.sin(Math.atan2(to.x, to.z) - me.eye.yaw), Math.cos(Math.atan2(to.x, to.z) - me.eye.yaw)); me.eye.pitch = 0.2; me.eye.want = 5.2; water.U.uFromMe.value.copy(s.way); tide.clear(); look('sit'); told = 4; say.classList.remove('on'); paintCard(); hold.focus({ preventScroll: true }); }
function stand() { if (!me.sitting) return; me.eye.want = 4.6; me.sit(null); tide.hold(false); tide.auto = false; auto.setAttribute('aria-pressed', 'false'); seat = null; if (state === 'sit') look('walk'); canvas.focus({ preventScroll: true }); }
function toWater() {
  if (state === 'sit') return stand();
  if (state !== 'walk') return;
  showMe(false);
  const s = SEATS.find((x) => !taken(x)) ?? SEATS[0], far = apart(me.here(), s.way);
  if (far < 17 && apart(me.here(), LAKE.way) > 10) return me.go(s.way, 0.32, () => sitOn(s));
  veil(() => { me.stand(V().copy(s.way), Math.PI); sitOn(s); });
}
const dark = h('div.pl-veil'); document.body.append(dark);
function veil(then) { dark.classList.add('on'); setTimeout(() => { then(); setTimeout(() => dark.classList.remove('on'), 120); }, calm ? 30 : 480); }
let friendName = '', cardWas = '';
function paintCard() { const text = (friendName ? `${friendName} is breathing too. Your breath goes out in gold and theirs in blue.` : 'The lake breathes with you.') + (bridge.whole ? ' The bridge to the tree is whole.' : ' Each breath you let go lifts a little of the bridge to the tree.'); if (text === cardWas) return; cardWas = text; cardText.textContent = text; cardTitle.textContent = friendName ? 'Two Tides' : 'Breath Tide'; }
const press = (on) => { tide.hold(on); auto.setAttribute('aria-pressed', 'false'); hold.classList.toggle('held', on); };
hold.addEventListener('pointerdown', (e) => { e.preventDefault(); hold.setPointerCapture(e.pointerId); press(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hold.addEventListener(n, () => press(false)); hold.addEventListener('contextmenu', (e) => e.preventDefault());

// inviting someone: one tap makes a private circle and its link
async function invite() { if (!together) return tell('Walking together is still getting ready. Try again in a moment.'); const how = await together.invite({ text: `Come and walk on a small planet with me.` }); if (how === 'copied') tell('The link is copied. Whoever opens it lands here with you.', 9); else if (how === 'no') { together.showPanel(true); tell('Your link is in the Together panel.'); } else if (how === 'shared') tell('Sent. They’ll land here with you.'); }

// ---- things to do nearby -------------------------------------------------------------------------------------------------------
const TELLS = ['This is a small world. Walk straight on and you come back to where you began.', 'One side is always evening and the other always night. The sun never moves here. You do.', phone ? 'Things are light here. Tap Jump to leap.' : 'Things are light here. Press Space to leap.', 'You can bring someone. Invite makes a link, and you can talk while you walk.', 'The lake breathes with whoever sits beside it. Choose a cushion.'];
function ringBell() { sounds.bell(293.66, 1); galaxy.burst(); ringing = 1; tell('The tree lets its lights go. Step out and look up.', 8); }
let ringing = 0;
function nearest() {
  const at = me.here(V()), list = [];
  for (const s of SEATS) { const d = apart(at, s.way); if (d < 1.5 && !taken(s)) list.push([d, 'Sit by the water', () => me.go(s.way, 0.32, () => sitOn(s))]); }
  const b = apart(at, LAKE.way); if (b < 1.9) list.push([b, 'Ring the bell', ringBell]);
  const p = apart(at, SHIP); if (p < 3.9) list.push([p, 'See it from space', toSpace]);
  return list.sort((x, y) => x[0] - y[0])[0] ?? null;
}
gardenControls().then((c) => { if (!c) return; gc = c.mount({ stick: (x, y) => { me.stick.x = x; me.stick.y = y; }, look: false, actions: ['jump'] }); c.on('jump', () => { if (!busy()) me.leap(); }); c.enable(state === 'walk'); });

// ---- hands and keys --------------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), fingers = new Map(); let drag = null, pinch = 0;
canvas.tabIndex = -1;
canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } drag = { x: e.clientX, y: e.clientY, far: 0, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); me.zoom((pinch - d) / 30); pinch = d; drag = null; return; } if (!drag) return; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); const k = 3.5 / Math.max(420, innerHeight); if (state === 'walk' || state === 'sit') me.drag(dx * k, dy * k * 0.7); else if (state === 'space') spin -= dx * k * 0.35; });
const lift = (e) => { fingers.delete(e.pointerId); const tap = drag && drag.far < 8 && e.type === 'pointerup'; drag = null; if (!tap || state !== 'walk') return; mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); const way = me.hit(ray.ray); if (!way) return; const s = SEATS.find((q) => apart(q.way, way) < 0.9 && !taken(q)); if (s) me.go(s.way, 0.32, () => sitOn(s)); else me.go(way); };
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, lift);
canvas.addEventListener('wheel', (e) => { if (state === 'walk' || state === 'sit') { e.preventDefault(); me.zoom(Math.sign(e.deltaY)); } }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || earth.open || e.target.closest?.('input,textarea,select')) return;
  if (e.key === 'Escape') { if (!mePanel.hidden) showMe(false); else if (state === 'sit') stand(); return; }
  const onButton = e.target.closest?.('button,a') && e.target !== hold && (e.code === 'Space' || e.code === 'Enter');
  if (onButton) return;
  if (state === 'sit') { if (e.code === 'Space' || (e.code === 'Enter' && e.target === hold)) { e.preventDefault(); if (!e.repeat) press(true); } else if (/^(Key[WASD]|Arrow)/.test(e.code)) stand(); return; }
  if (state !== 'walk') return;
  if (me.key(e.code, true)) e.preventDefault(); else if (e.code === 'KeyE' && near && !gc) near[2]();
});
addEventListener('keyup', (e) => { me.key(e.code, false); if (state === 'sit' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); press(false); } });
addEventListener('blur', () => { me.still(); if (tide.held && !tide.auto) press(false); });

// ---- who is with you -----------------------------------------------------------------------------------------------------------
const friend = { way: V(), breath: null };
function others() {
  friend.breath = null; let who = '';
  for (const p of together?.people?.people.values() ?? []) {
    const t = p.target; if (!t) continue; const way = V().fromArray(t.p).normalize();
    // (someone already out on the bridge: here it is, for you too)
    if (!bridge.whole && apart(way, LAKE.way) < 11.5) bridge.want = bridge.rows;
    if (t.a === 'sit' && apart(way, LAKE.way) < 20 && friend.breath === null) { friend.breath = clamp((t.v || 0) / 10); water.U.uFromThem.value.copy(way); who = p.card.name || 'Your friend'; }
  }
  if (who !== friendName) { friendName = who; paintCard(); if (who && state !== 'sit') tell(`${who} is sitting by the lake. Watch the water.`); }
}
import('../together/attach.js').then(async ({ attach }) => {
  together = await attach({
    id: 'planet-blue-hour', name: NAME, scene, camera, lit, actions: bar, sight: 34,
    world: place, wear: (p) => { p.suit?.dispose(); p.suit = wearSuit(p.body, p.bones); p.suit.open = true; p.suit.now(); },
    ground: () => 0,
    self: () => ({ ...place.tell(), ...(me.sitting ? { a: 'sit', v: Math.round(tide.full * 100) / 10 } : me.S.air ? { a: 'jump' } : me.S.speed > 2.9 ? { a: 'run', v: me.S.speed } : me.S.speed > 0.25 ? { a: 'walk', v: me.S.speed } : { a: 'idle' }) }),
    figure: () => (me.body.visible && !me.sitting ? me.body : null),
  });
  bar.querySelector('.tg-open')?.prepend(icon('<circle cx="10" cy="11" r="3.6"/><circle cx="20" cy="11" r="3.6"/><path d="M3.5 24c0-8 13-8 13 0M17.5 18.6c4-2.4 9 .2 9 5.4"/>'));
}).catch((e) => console.warn('[together]', e));

// ---- the picture ----------------------------------------------------------------------------------------------------------------
const finish = createFinish(renderer, { strength: 0, bleed: 0, saturation: 1.1, warmth: 0.02, lift: 0, vignette: 0.22, mid: 1 });
function fit() { renderer.setPixelRatio(graphics.sharp()); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; sky.U.uDot.value = Math.max(2, Math.round(renderer.getPixelRatio() * 2.4)); }
addEventListener('resize', fit); fit();
const spaceAt = V(), spaceTurn = new THREE.Quaternion(), dirA = V(), dirB = V(), look4 = new THREE.Matrix4();
const VIEW = V(-0.5, 0.75, 0.35).normalize();
/** From space: the whole planet, turning slowly, with room beside it (or under it, on a phone) for its name. */
function fromSpace() { const wide = innerWidth > innerHeight; dirA.copy(VIEW).applyAxisAngle(UP, spin); spaceAt.copy(dirA).multiplyScalar(wide ? 128 * Math.max(1, 1.78 / (innerWidth / innerHeight)) : 238).add(MIDDLE); spaceTurn.setFromRotationMatrix(look4.lookAt(spaceAt, MIDDLE, UP)); return { fov: wide ? 50 : 52, dx: wide ? -0.15 : 0, dy: wide ? 0 : 0.14 }; }
let away = 1;
function placeCamera(dt) {
  me.look(dt);
  if (trip) { trip.t += dt; const k = clamp(trip.t / trip.long); away = lerp(trip.from, trip.to, ease(k)); if (k >= 1) { const t = trip; trip = null; away = t.to; t.then(); } }
  // (sitting, the view moves over so the card covers none of you)
  let dx = innerWidth > innerHeight && innerWidth > 760 ? me.sitK * 0.13 : 0, dy = dx || innerWidth > innerHeight ? 0 : me.sitK * 0.2;
  if (away > 0) {
    const s = fromSpace(), k = away; dirB.copy(camera.position).sub(MIDDLE); const rb = dirB.length(), ra = spaceAt.distanceTo(MIDDLE);
    dirB.normalize(); const q = q4.setFromUnitVectors(dirB, dirA), r = Math.exp(lerp(Math.log(rb), Math.log(ra), k)); q5.identity().slerp(q, k); dirB.applyQuaternion(q5);
    camera.position.copy(dirB).multiplyScalar(r).add(MIDDLE); camera.quaternion.slerp(spaceTurn, ease(k)); camera.fov = lerp(camera.fov, s.fov, k); dx = lerp(dx, s.dx, k); dy = lerp(dy, s.dy, k); me.body.visible = true;
  }
  if (dx || dy) camera.setViewOffset(innerWidth, innerHeight, dx * innerWidth, dy * innerHeight, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
const seenFrom = V(), turned = new THREE.Quaternion(0, 0, 0, 0); let culledFrom = 1e9;
/** Leaves out whatever lies behind the curve. */
function cull() {
  const c = seenFrom.copy(camera.position).sub(MIDDLE), r = c.length(); c.applyQuaternion(me.back).divideScalar(r);
  const dip = Math.acos(Math.min(1, (R - 1) / r));
  for (const m of land.children) { const s = m.geometry.boundingSphere; m.visible = Math.acos(clamp(dirA.copy(s.center).normalize().dot(c), -1, 1)) < dip + 0.42; }
  for (const { mesh, all } of crowds) { let n = 0; for (const o of all) { const a = Math.acos(clamp(o.way.dot(c), -1, 1)); if (a < dip + Math.acos(R / (R + o.tall + 1)) + 0.05) mesh.setMatrixAt(n++, o.m); } mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; }
}
function shine() {
  sunWay.copy(SUN).applyQuaternion(me.turn); const day = dayAt(me.here(dirB)), up = clamp((day + 0.05) / 0.22);
  sun.position.copy(sunWay).multiplyScalar(62); const all = away > 0.3 ? 70 : 26; if (sun.shadow.camera.right !== all) { Object.assign(sun.shadow.camera, { left: -all, right: all, top: all, bottom: -all, far: all > 30 ? 200 : 130 }); sun.shadow.camera.updateProjectionMatrix(); } if (all > 30) { sun.position.addScaledVector(sunWay, 30).add(MIDDLE); sun.target.position.copy(MIDDLE); } else sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
  light.uMiddle.value.copy(MIDDLE); light.uSunWay.value.copy(sunWay); light.uHaze.value = (1 - away) * 0.75; light.uAir.value.set('#2a2f78').lerp(dirty.set('#5d86a8'), clamp(day * 1.6 + 0.5));
  fill.intensity = 1.15 + up * 0.55; fill.color.set('#8f96ff').lerp(dirty.set('#c8d4ff'), up);
  lit.sunColor.set('#ffca8c').multiplyScalar(1.9 * up); lit.sky.set('#8a90e0').lerp(dirty.set('#b6c2f4'), up).multiplyScalar(0.95);
  // (the nearest lamp lights whoever stands by it)
  let best = 7, lampAt = null; for (const l of LAMPS) { const d = apart(l.way, dirB); if (d < best) { best = d; lampAt = l.way; } } const bd = apart(LAKE.way, dirB); if (bd < 6) { best = bd; lampAt = LAKE.way; }
  if (lampAt) { lampLight.position.copy(lampAt).multiplyScalar(R + 2.1).applyQuaternion(me.turn).add(MIDDLE); lit.lamp.copy(lampLight.position); } const glow = lampAt ? clamp(1.25 - best / 7) : 0; lampLight.intensity = glow * 9; lit.lampColor.set('#ffb869').multiplyScalar(glow * 1.4);
  sky.U.uSunWay.value.copy(sunWay); sky.U.uMiddle.value.copy(MIDDLE); sky.U.uTurn.value.setFromMatrix4(look4.makeRotationFromQuaternion(me.back)); sky.U.uLow.value = 1 - ease(clamp(away * 1.4));
}
const dirty = new THREE.Color();
function tick(dt, draw = true) {
  if (!calm) light.uTime.value += dt;
  water.U.uStill.value = calm ? 0 : 1;
  if (state === 'space' && !calm && !drag) spin += dt * 0.012;
  others();
  me.update(dt, busy());
  tide.update(dt, state === 'sit', friend.breath);
  planet.quaternion.copy(me.turn); planet.updateMatrixWorld();
  const at = me.here(dirA);
  life.update(calm ? 0 : dt, state === 'walk' ? at.clone() : null); if (!calm) { fall.update(dt); ring.turn(dt); } galaxy.update(dt); bridge.update(dt);
  ringing = Math.max(0, ringing - dt * 0.3); bell.rotation.z += (0.3 * ringing * Math.sin(light.uTime.value * 7) - bell.rotation.z) * 0.3;
  if ((kept.suit ?? 'open') === 'open') suit.open = !(me.S.air && me.S.feet > 1.6) && away < 0.5; suit.update(dt);
  const lakeNear = clamp(1.2 - Math.max(0, apart(at, LAKE.way) - 12) / 14); sounds.water((1 - away) * lakeNear, tide.full, tide.theirs);
  if (state === 'walk') {
    const n = mePanel.hidden ? nearest() : null; if (n?.[1] !== near?.[1]) gc?.setInteract(n ? { label: n[1], run: () => near?.[2]() } : null); near = n;
    LAMPS.slice(0, 5).forEach((l, i) => { if (i > told && apart(l.way, at) < 2.3) { told = i; tell(TELLS[i], 9); } });
  }
  if (state === 'sit') { tide.draw(lineG, 512, 120); const t = tide.held ? (tide.auto ? 'Breathing in' : 'Breathing in…') : tide.full > 0.06 ? 'Breathing out' : 'Hold to breathe in'; if (hold.textContent !== t) hold.textContent = t; paintCard(); }
  if (!draw) { if (trip) placeCamera(dt); else me.look(dt); return void frames++; }
  if (sayFor > 0 && (sayFor -= dt) <= 0) say.classList.remove('on');
  placeCamera(dt); shine();
  if (away > 0 || turned.angleTo(me.turn) > 0.012 || Math.abs(culledFrom - camera.position.y) > 0.4) { turned.copy(me.turn); culledFrom = camera.position.y; cull(); }
  if (frames < 3 || frames % (lean ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true;
  finish.render(scene, camera); frames++;
}
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); if (document.hidden) return void (last = now); const ms = now - last; last = now; graphics.tick(now); if (graphics.paused) return; tick(Math.min(0.1, ms / 1000)); }

look('space');
placeCamera(0); await stage(0.96, 'Coming out of the dark'); await finish.ready(scene, camera);
tick(0.016); tick(0.016); await stage(1);
$('loading').classList.add('gone'); document.body.classList.add('ready');
window.__planet = { me, tide, bridge, water, tick, renderer, scene, camera, galaxy, land: landNow, sitOn, stand, toWater, SEATS, ringBell, wayOf, life, get state() { return state; }, get together() { return together; }, set away(k) { away = k; }, look, kept, suit };
if (shot === null) { graphics.begin(renderer, fit); requestAnimationFrame(loop); quietFocus(land$); } else window.__shotReady = true;
