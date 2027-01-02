// Lull: a small world you can walk right round, as your own Garden character, alone or with friends. What each place is for is in
// places.js and doings.js; the ground in land.js, the picture in picture.js, the people in it in figures.js, walking in me.js.
import * as THREE from '../../vendor/three/three.module.js';
import { graphics } from '../lib/graphics.js';
import { gardenControls } from '../lib/controls.js';
import { button, h, link, phone, quietFocus } from '../places/page.js';
import { calm, clamp, ease, lerp, V } from '../places/kit.js';
import { ownFigure, walkingAs } from '../places/self.js';
import { figure } from '../places/lumina.js';
import { createCompanion } from '../places/companion.js';
import { poser } from '../together/poses.js';
import { Picture } from './picture.js';
import { page, R, readLand, rules } from './land.js';
import { createFigures, inLull } from './figures.js';
import { apart, createMe, frameAt, MIDDLE, placing } from './me.js';
import { createHappenings } from './happenings.js';
import { createMap } from './map.js';
import { createSounds } from './sounds.js';
import { DOINGS } from './doings.js';
import { BY, LANDING, PLACES } from './places.js';
import { lightFire, makeStarFire } from './starfire.js';
import * as journal from './journal.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), shot = params.get('shot'), lean = graphics.profile.density < 0.5, UP = V(0, 1, 0), KEPT = 'garden-lull-v1';
const kept = (() => { try { return JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { return {}; } })(), keep = (o) => { Object.assign(kept, o); try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch {} };
const stage = async (k, words) => { $('loading-bar').style.width = `${k * 100}%`; if (words) $('loading-line').textContent = words; await new Promise((d) => setTimeout(d, 10)); };
const stuck = (words) => { $('loading').classList.add('painted-way'); $('loading-line').textContent = words; document.querySelector('.veil-bar').replaceWith(link('Open the map', '../map.html', 'big')); };

// ---- the planet --------------------------------------------------------------------------------------------------------------------
const canvas = $('view'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) { stuck('This browser couldn’t start 3D here. The painted Garden is open.'); throw new Error('no WebGL 2'); }
const figures = createFigures({ canvas, gl }), { renderer, scene, camera, planet, lit } = figures;
await stage(0.05, 'Looking for Lull');
const land = await readLand().catch((e) => { stuck('Lull didn’t load. Check your connection and open this page again.'); throw e; });
const picture = new Picture(gl, lean ? 0 : phone ? 1 : 2); picture.still = calm;
const fit = () => { const s = graphics.sharp(), w = Math.round(innerWidth * s), d = Math.round(innerHeight * s); if (canvas.width !== w || canvas.height !== d) { canvas.width = w; canvas.height = d; } picture.size(w, d); }; fit(); addEventListener('resize', fit);
const mine = await walkingAs(); let much = [0, 0]; const bar$ = () => void ($('loading-bar').style.width = `${10 + much[0] * 62 + much[1] * 22}%`);
const her = () => figure({ ...lit, lampMost: 0.6 }, 'starter-man-clips.glb', (k) => { much[1] = k; bar$(); });
await stage(0.1, 'Growing the grass');
const [{ man, springs = null, body: own = null }] = await Promise.all([
  mine ? ownFigure(mine, { onProgress: (k) => { much[1] = k; bar$(); } }).catch((e) => { console.warn('Your own figure could not come', e); return her(); }) : her(),
  lightFire(land) && picture.load(land, (k) => { much[0] = k; bar$(); }).catch((e) => { stuck('Lull didn’t load. Check your connection and open this page again.'); throw e; }),
]);
const star = makeStarFire(); figures.begin(picture); scene.add(man.object); inLull(man.object);

// ---- what stands on it besides Lull's own things --------------------------------------------------------------------------------------
/** Sets a three.js thing down at a way, facing a heading of the landing place's axes carried there. */
function set(o, way, high, yaw = 0) { o.position.copy(way).multiplyScalar(R + high); frameAt(way, o.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)); planet.add(o); return o; }
const ways = new Map(PLACES.map((p) => [p.id, land.way(...p.at)])), faces = new Map(PLACES.map((p) => [p.id, land.way(...p.face)])), field = land.way(...LANDING.at), solids = [], ship = { tick() {} };
{ const w = faces.get('fire'); set(star.object, w, land.heightAt(w) - 0.03); inLull(star.object); solids.push({ way: w, cos: Math.cos(1.15 / R), hits: () => true }); }
// (your own ship, painted as you have it, when it is built: world/src/ship/parked.js)
import('../ship/parked.js').then(async ({ makeParkedShip }) => {
  const s = await makeParkedShip({ few: phone || lean, scale: 1 }); set(s.object, field, land.heightAt(field), Math.PI); inLull(s.object); ship.here = s; ship.tick = (t) => s.tick?.(t);
  const inv = s.object.quaternion.clone().invert(), at = V(), [long, , wide] = Array.isArray(s.size) ? s.size : [s.size?.x ?? 26, 0, s.size?.z ?? 11], ramp = (s.ramp?.x !== undefined ? V(s.ramp.x, 0, s.ramp.z) : Array.isArray(s.ramp) ? V(s.ramp[0], 0, s.ramp.at(-1)) : V(0, 0, wide / 2));
  solids.push({ way: field, cos: Math.cos((long / 2 + 1) / R), hits: (w) => { at.copy(w).multiplyScalar(R).sub(s.object.position).applyQuaternion(inv); return Math.abs(at.x) < long / 2 && Math.abs(at.z) < wide / 2 && !(Math.abs(at.x - ramp.x) < 1.4 && at.z > wide / 2 - 2.5); } });
  ship.door = V().copy(ramp).setZ(Math.max(ramp.z, wide / 2) + 0.6).applyQuaternion(s.object.quaternion).add(s.object.position).normalize();
}).catch(() => {});

// ---- you ------------------------------------------------------------------------------------------------------------------------------
const me = createMe({ land, solids, man, springs, own, camera, calm }), pose = poser(man.object, man.bones), place = placing(me), happen = createHappenings({ picture, land, me }), sounds = createSounds();
// (your familiar comes along, and stands on the ball beside you)
const pal = createCompanion({ scene, feet: () => me.body.position, yaw: () => me.S.yaw, floorAt: (x, z) => me.floor(me.wayAt(V(x, me.S.feet, z))) - (x * x + z * z) / (2 * R), flying: () => me.S.air > 0.5, world: place, wear: inLull });
let held = null, heldK = 0;
me.pose = (k, dt, t) => { if (k > 0.002) man.object.position.y -= pose.apply('sit', k, t) * 0.94; heldK += ((held ? 1 : 0) - heldK) * Math.min(1, dt * 4); if (held) me.was = held; if (heldK > 0.01 && me.was) pose.apply(me.was, heldK, t); };
const headingTo = (way) => { const v = V().copy(way).applyQuaternion(me.turn); return Math.atan2(v.x, v.z); };
function stand(way, face) { me.stand(way, 0); const y = headingTo(face); me.S.yaw = y; me.stand(way, y); me.aim(y); }
stand(ways.get('lake'), faces.get('lake')); for (const w of ways.values()) happen.beacon(w);

// hidden coins: five a day, somewhere new each day
const day = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })(), coins = [];
{ let s = [...day].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 7); const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, gold = new THREE.MeshStandardMaterial({ color: '#ffc93c', metalness: 0.4, roughness: 0.35, emissive: '#c67a08', emissiveIntensity: 0.9 }), disc = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 28).rotateX(Math.PI / 2);
  for (let i = 0; i < 5; i++) { let w = null; for (let n = 0; n < 60 && !w; n++) { const p = [...ways.values()][Math.floor(r() * PLACES.length)], [a, b] = [r() * 6.283, 9 + r() * 24], q = V(Math.cos(a) * b, R, Math.sin(a) * b).normalize().applyQuaternion(frameAt(p)); if (!land.isWater(q) && !land.isShut(q)) w = q; } if (w) { const m = set(new THREE.Mesh(disc, gold), w, land.heightAt(w) + 0.75); inLull(m); coins.push({ id: `lull-${day}-${i}`, way: w, m, base: m.quaternion.clone() }); } } }

// ---- the page ---------------------------------------------------------------------------------------------------------------------------
let state = 'space', trip = null, near = null, gc = null, spin = 0, together = null, frames = 0, doing = null, clock = 0, awe = null, sayFor = 0;
const circle = () => { const c = new URLSearchParams(location.search).get('circle') || ''; return /^[a-z0-9-]{3,40}$/.test(c) ? c : ''; }, at = params.get('at') || '', straight = at === 'ship' || BY[at] || params.get('via') === 'crossing';
const say = h('p.ll-say', { role: 'status', 'aria-live': 'polite' }), tell = (text, seconds = 7) => { say.textContent = text; say.classList.add('on'); sayFor = seconds; };
const icon = (d) => h('span', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 30 30">${d}</svg>` }), tab = (text, d, run) => h('button.ll-tab', { type: 'button', onclick: run }, icon(d), h('b', text));
const landBtn = button('Land', () => landNow(), 'big'), title = h('section.ll-title', { 'aria-labelledby': 'll-name' }, h('h1', { id: 'll-name' }, 'Lull'), h('p.ll-lead', circle() ? 'A friend is waiting for you down there.' : 'A small world, always the same hour in each place. Walk right round it, and see what it asks you.'), landBtn);
const bar = h('nav.ll-bar', { 'aria-label': 'On Lull' },
  tab('Map', '<path d="M4 8l7-3 8 3 7-3v17l-7 3-8-3-7 3zM11 5v17M19 8v17"/>', () => show('map')), tab('Journal', '<path d="M7 4h15a2 2 0 0 1 2 2v20H9a3 3 0 0 1-3-3V5M6 23a3 3 0 0 1 3-3h15M12 10h7"/>', () => show('journal')),
  tab('Invite', '<circle cx="11" cy="11" r="4.5"/><path d="M3 26c0-10 16-10 16 0M24 8v8M20 12h8"/>', () => invite()));
const head = h('h2', { tabindex: '-1' }), line = h('p'), body = h('div.ll-doing'), know = h('details.ll-know'), task = h('div.ll-task'), card = h('section.ll-card', { hidden: true }, h('button.ll-x', { type: 'button', 'aria-label': 'Close', onclick: () => close() }, '×'), head, line, body, task, know);
const purse = h('span.ll-purse'), sheetHead = h('h2', { tabindex: '-1' }), sheetBody = h('div'), sheet = h('section.ll-panel', { hidden: true }, h('button.ll-x', { type: 'button', 'aria-label': 'Close', onclick: () => show('') }, '×'), sheetHead, sheetBody);
const earth = h('dialog.ll-earth', { 'aria-labelledby': 'll-earth-t' }, h('h2', { id: 'll-earth-t', tabindex: '-1', autofocus: '' }, 'Back on Earth'), h('p', 'Everything here has stopped. Look up from the screen and find three things in the room you are in. Feel your feet on the floor.'), h('p', 'If something heavy came up, you don’t have to sit with it alone.'),
  h('ul', h('li', h('a', { href: 'https://findahelpline.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Find support in your country')), h('li', { html: 'In the U.S., call or text <b>988</b> or <a href="https://988lifeline.org/chat/" target="_blank" rel="noopener noreferrer">chat with the 988 Lifeline</a>.' })), h('div.ll-row', h('a.gbtn', { href: '../map.html' }, 'Leave for the Garden'), button('Stay a little longer', () => earth.close(), 'quiet')));
earth.addEventListener('close', () => sounds.back());
const home = h('button.gbtn.quiet.ll-home', { type: 'button', onclick: () => { together?.hush?.(); close(); me.still(); sounds.hush(); earth.showModal(); } }, 'Come back to Earth'), sound = h('button.gbtn.garden-sound.quiet', { type: 'button', 'aria-label': 'Sound', onclick: () => { sounds.on = !sounds.on; paintSound(); } });
function paintSound() { sound.setAttribute('aria-pressed', String(sounds.on)); sound.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/>${sounds.on ? '<path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>' : '<path d="M16 10l5 5m0-5-5 5"/>'}</svg>`; } paintSound();
const names = h('div.ll-names', { 'aria-hidden': 'true' }), signs = [...PLACES.map((p) => ({ way: ways.get(p.id), text: p.name })), { way: field, text: LANDING.name }].map((s) => { const el = h('span', s.text); names.append(el); return { ...s, el, high: Math.max(land.heightAt(s.way), land.waterAt(s.way)) + 3.3 }; }), words = h('span.ll-words', { 'aria-hidden': 'true' }), dark = h('div.ll-veil'); names.append(words);
$('actions').append(purse, sound, home); document.body.append(names, title, say, bar, card, sheet, earth, dark);
const paintPurse = () => { const C = window.GardenCoins; if (C) purse.innerHTML = `${C.COIN}<b>${C.balance()}</b>`; purse.title = 'Your gold coins'; }; window.GardenCoins?.on(paintPurse); paintPurse();

const busy = () => state !== 'walk' || earth.open || !!doing?.sits;
function look(s) { state = s; document.body.dataset.state = s; gc?.enable(s === 'walk' && !doing); if (s !== 'walk') { near = null; gc?.setInteract(null); } }
const hello = () => tell(phone ? 'Slide your thumb to walk, and drag to look round. The small lights stand over places with something to do.' : 'W A S D or the arrow keys walk, and dragging looks round. The small lights stand over places with something to do.', 10);
function landNow() { if (state !== 'space') return; sounds.start(); look('going'); title.inert = true; trip = { t: 0, long: calm ? 0.01 : 6.5, from: 1, to: 0, then: () => { look('walk'); canvas.focus({ preventScroll: true }); hello(); } }; }
function toSpace() { if (state !== 'walk') return; close(); show(''); me.still(); look('going'); trip = { t: 0, long: calm ? 0.01 : 5, from: 0, to: 1, then: () => { look('space'); title.inert = false; quietFocus(landBtn); } }; }
function veil(then) { dark.classList.add('on'); setTimeout(() => { then(); setTimeout(() => dark.classList.remove('on'), 350); }, calm ? 30 : 480); }

// ---- at a place ----------------------------------------------------------------------------------------------------------------------
const L = {
  picture, sounds, breath: null, blow: 0, get awe() { return awe; }, circle, invite: () => invite(), close: () => close(),
  sit(on) { if (doing) doing.sits = on; if (on) { me.sit({ heading: headingTo(faces.get(doing.p.id)) }); me.aim(me.S.yaw + (innerWidth > 760 ? 0.25 : 0)); } else me.sit(null); gc?.enable(state === 'walk' && !doing); },
  quiet(on) { document.body.classList.toggle('ll-quiet', on); if (on) tell(phone ? 'Tap anywhere to get up.' : 'Press any key to get up.', 4); },
  pose(name) { held = name; }, setAwe(on) { awe = on ? { far: 0, next: 40, n: 0, last: me.here(V()) } : null; if (!on) tell('That was a walk. Look back at the way you came.'); else sounds.chime(); },
  seeds: (n) => happen.seeds(n), petals: () => happen.petals(), lantern: (s) => happen.lantern(s), swing: (b, k) => happen.swing(b, k),
  ripple(far, loud) { const f = faces.get('lake'), w = V().copy(f).sub(ways.get('lake')).normalize(), q = V().copy(ways.get('lake')).addScaledVector(w, far / R).normalize(); picture.ripple(rules(q.multiplyScalar(R + land.waterAt(q))), loud); },
  leaf(text) { words.textContent = text; happen.leaf(faces.get('steps'), (p, k) => { wordAt = p; wordK = k; }); }, stone(n) { const s = land.place.marks.stands[`stone_${n}`], w = page(s).normalize(); happen.seeds(7, w, land.heightAt(w) + 2.4); },
  blowClock() { const ok = happen.blow(); if (ok) sounds.chime(); return ok; },
  friendBreath() { for (const p of together?.people?.people.values() ?? []) { const t = p.target; if (t?.a === 'sit' && apart(V().fromArray(t.p).normalize(), ways.get('lake')) < 16) return { name: p.card.name || 'Your friend', full: clamp((t.v || 0) / 10) }; } return null; },
  toFire() { const c = circle(), code = c ? `${c.slice(0, 34)}-stars` : (kept.fire ??= `star-fire-${crypto.randomUUID().slice(0, 12)}`); keep({ fire: kept.fire }); location.href = `../gather.html?circle=${code}&name=Star+Fire&sky=lull${c ? `&walk=${c}` : ''}`; },
};
let wordAt = null, wordK = 0;
function open(p) {
  close(); show(''); me.still(); const first = window.GardenCoins?.give(`visit-lull-${p.id}`, 10, 'a place you found'); void first; doing = { p, sits: false }; me.S.yaw = headingTo(faces.get(p.id)); me.aim(me.S.yaw + (innerWidth > 760 ? 0.25 : 0));
  head.textContent = p.name; line.textContent = p.line; body.replaceChildren(); doing.run = DOINGS[p.id](body, L) ?? {}; paintTask(p);
  know.open = false; know.replaceChildren(h('summary', 'What’s known, and what isn’t'), ...(p.known ? [h('h3', 'Measured'), h('p', p.known[0], ...(p.known[1] ? [' ', h('a', { href: p.known[1], target: '_blank', rel: 'noopener' }, p.known[2])] : []))] : []), ...(p.open ? [h('h3', 'Still open'), h('p', p.open)] : []), h('h3', 'A question to carry'), h('p', p.ask));
  card.hidden = false; card.setAttribute('aria-label', p.name); document.body.classList.add('ll-at'); gc?.enable(false); gc?.setInteract(null); near = null; if (!doing.sits) quietFocus(head);
}
function paintTask(p) {
  const s = journal.state(p.id), done = () => { const w = i.value.trim(); if (!journal.finish(p.id, w)) return; window.GardenCoins?.buy(`den-${p.gift[0]}`, 0, p.gift[1]); sounds.chime(); happen.seeds(16); paintTask(p); tell(`${p.gift[1]} is waiting in your den.`, 8); }, i = h('input', { type: 'text', maxlength: 400, placeholder: 'A line about how it went, if you like', 'aria-label': 'How it went', autocomplete: 'off' }); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') done(); });
  task.hidden = s === 'shut'; task.replaceChildren(h('h3', p.task[0]), ...(s === 'done' ? [h('p', 'Done, and kept in your journal.')] : s === 'open' ? [h('p', p.task[2]), i, h('div.ll-row', button('I did it', done, 'quiet'))] : [h('p', p.task[2]), h('div.ll-row', button('Put it in my journal', () => { const r = journal.add(p.id); if (r === 'full') tell('Your journal is full. Clear a few pages in it first.'); paintTask(p); }, 'quiet'))]));
}
function close() { if (!doing) return; const d = doing; d.run.end?.(); doing = null; held = null; L.breath = null; card.hidden = true; document.body.classList.remove('ll-at'); if (me.sitting) me.sit(null); look(state); if (card.contains(document.activeElement) || document.activeElement === document.body) canvas.focus({ preventScroll: true }); }
function goTo(p) { show(''); close(); const w = ways.get(p.id); if (apart(me.here(V()), w) < 9) return me.go(w, 0.8, () => open(p)); veil(() => { stand(w, faces.get(p.id)); picture.tide = 0; tell(p.name, 3); setTimeout(() => state === 'walk' && !doing && open(p), calm ? 50 : 900); }); }

// ---- the map, the journal, and inviting someone ------------------------------------------------------------------------------------------
let map = null, shown = '';
function show(what) {
  if (state !== 'walk') return; if (what === shown) what = ''; shown = what; sheet.hidden = !what; for (const t of bar.querySelectorAll('.ll-tab')) t.setAttribute('aria-pressed', String(t.textContent.toLowerCase() === what)); if (!what) return; close(); me.still(); together?.showPanel(false);
  if (what === 'map') {
    map ??= createMap({ land, places: PLACES, onGo: goTo }); sheetHead.textContent = 'All of Lull'; const C = window.GardenCoins, found = PLACES.filter((p) => C?.found(`visit-lull-${p.id}`)); for (const p of PLACES) map.pins.get(p.id).classList.toggle('been', found.includes(p));
    sheetBody.replaceChildren(h('p', found.length === PLACES.length ? 'You’ve been everywhere on Lull. Choose a place to go back to.' : 'You arrived in the middle. The rim is the far side of the world, and the lights are places to go.'), map.sheet, h('div.ll-places', PLACES.map((p) => button(p.name, () => goTo(p), found.includes(p) ? 'quiet.been' : 'quiet'))), h('div.ll-row', button('To the landing field', () => { show(''); veil(() => stand(land.way(...LANDING.stand), land.way(...LANDING.look))); }, 'quiet'), button('See Lull from space', () => toSpace(), 'quiet'), link('Change my figure', './wardrobe.html')));
  } else {
    sheetHead.textContent = 'Your journal on Lull'; const order = { open: 0, none: 1, done: 2, shut: 1 }, list = PLACES.map((p) => [p, journal.state(p.id)]).sort((a, b) => order[a[1]] - order[b[1]]);
    sheetBody.replaceChildren(h('p', 'Each place has one thing to try away from the screen. They’re kept in your Garden journal, in this browser only. Each one you finish brings gold coins and something for your den.'), h('ul.ll-tasks', list.map(([p, s]) => h('li', { class: s }, h('b', p.task[0]), h('span', s === 'done' ? 'Done' : s === 'open' ? 'In your journal' : p.name), button(s === 'done' ? 'Visit' : s === 'open' ? 'Finish it' : 'Look', () => goTo(p), 'quiet')))), h('div.ll-row', link('My quests and notes', '../quests.html#my-quests'), link('My den', './den.html')));
  }
  quietFocus(sheetHead);
}
async function invite() { if (!together) return tell('Walking together is still getting ready. Try again in a moment.'); const how = await together.invite({ text: 'Come and walk on a small world with me.' }); if (how === 'copied') tell('The link is copied. Whoever opens it lands here with you.', 9); else if (how === 'shared') tell('Sent. They’ll land here with you.'); else if (how === 'no') { show(''); together.showPanel(true); tell('Your link is in the Together panel.'); } }

function nearest() {
  const w = me.here(V()), list = []; for (const p of PLACES) { const d = apart(w, ways.get(p.id)); if (d < 3.4) list.push([d, p.does, () => open(p)]); }
  if (ship.door) { const d = apart(w, ship.door); if (d < 3.2) list.push([d, 'Go aboard', () => { location.href = `./ship.html?via=lull&walk${circle() ? `&circle=${circle()}` : ''}`; }]); } return list.sort((a, b) => a[0] - b[0])[0] ?? null;
}
gardenControls().then((c) => { if (!c) return; gc = c.mount({ stick: (x, y) => { me.stick.x = x; me.stick.y = y; }, look: false, actions: ['jump'] }); c.on('jump', () => { if (!busy() && !doing) me.leap(); }); c.enable(state === 'walk' && !doing); });

// ---- hands and keys -----------------------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), fingers = new Map(), quiet = () => document.body.classList.contains('ll-quiet'); let drag = null, pinch = 0; canvas.tabIndex = -1;
canvas.addEventListener('pointerdown', (e) => { if (quiet()) return close(); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } drag = { x: e.clientX, y: e.clientY, far: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); me.zoom((pinch - d) / 30); pinch = d; drag = null; return; } if (!drag) return; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); const k = 3.5 / Math.max(420, innerHeight); if (state === 'walk') me.drag(dx * k, dy * k * 0.7); else if (state === 'space') spin -= dx * k * 0.35; });
const lift = (e) => { fingers.delete(e.pointerId); const tap = drag && drag.far < 8 && e.type === 'pointerup'; drag = null; if (!tap || state !== 'walk' || doing?.sits) return; if (shown) return show(''); mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera); const way = me.hit(ray.ray); if (!way) return; close(); const p = PLACES.find((x) => apart(ways.get(x.id), way) < 1.6); if (p) me.go(ways.get(p.id), 0.8, () => open(p)); else me.go(way); };
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, lift); canvas.addEventListener('wheel', (e) => { if (state === 'walk') { e.preventDefault(); me.zoom(Math.sign(e.deltaY)); } }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || earth.open || e.target.closest?.('input,textarea,select')) return; if (quiet()) { e.preventDefault(); return close(); } if (e.key === 'Escape') { if (shown) show(''); else close(); return; }
  const hold = e.target.closest?.('.ll-hold'); if (hold && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (!e.repeat) doing?.run.press?.(true); return; } if (e.target.closest?.('button,a,summary') && (e.code === 'Space' || e.code === 'Enter')) return; if (state !== 'walk') return;
  if (doing && /^(Key[WASD]|Arrow)/.test(e.code)) close(); if (me.key(e.code, true)) e.preventDefault(); else if (e.code === 'KeyE' && near && !gc) near[2](); else if (e.code === 'KeyM') show('map');
});
addEventListener('keyup', (e) => { me.key(e.code, false); if (e.target.closest?.('.ll-hold') && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); doing?.run.press?.(false); } }); addEventListener('blur', () => { me.still(); doing?.run.press?.(false); });

// ---- who is with you ------------------------------------------------------------------------------------------------------------------------
import('../together/attach.js').then(async ({ attach }) => {
  together = await attach({
    id: 'lull', name: 'Lull', scene, camera, lit, actions: bar, sight: 40, world: place, wear: (p) => inLull(p.body), ground: () => 0,
    self: () => ({ ...place.tell(), ...(me.sitting ? { a: 'sit', v: Math.round((L.breath ?? 0) * 100) / 10 } : me.S.air ? { a: 'jump' } : me.S.speed > 2.9 ? { a: 'run', v: me.S.speed } : me.S.speed > 0.25 ? { a: 'walk', v: me.S.speed } : { a: 'idle' }) }), figure: () => (me.body.visible && !me.sitting ? me.body : null),
  }); bar.querySelector('.tg-open')?.prepend(icon('<circle cx="10" cy="11" r="3.6"/><circle cx="20" cy="11" r="3.6"/><path d="M3.5 24c0-8 13-8 13 0M17.5 18.6c4-2.4 9 .2 9 5.4"/>'));
}).catch((e) => console.warn('[together]', e));

// ---- the picture ------------------------------------------------------------------------------------------------------------------------------
const spaceAt = V(), spaceTurn = new THREE.Quaternion(), dirA = V(), dirB = V(), look4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), VIEW = V(-0.62, 0.62, 0.48).normalize(), shift = [0, 0]; let away = straight || circle() ? 0 : 1, aside = 0, outside = null;
/** From space: the whole of Lull, turning slowly, with room beside it (or under it, on a phone) for its name. */
function fromSpace() { const wide = innerWidth > innerHeight; dirA.copy(VIEW).applyAxisAngle(UP, spin); spaceAt.copy(dirA).multiplyScalar(wide ? 520 * Math.max(1, 1.78 / (innerWidth / innerHeight)) : 900).add(MIDDLE); spaceTurn.setFromRotationMatrix(look4.lookAt(spaceAt, MIDDLE, UP)); return { fov: wide ? 50 : 52, dx: wide ? -0.34 : 0, dy: wide ? 0 : -0.3 }; }
function placeCamera(dt) {
  me.look(dt); if (trip) { trip.t += dt; const k = clamp(trip.t / trip.long); away = lerp(trip.from, trip.to, ease(k)); if (k >= 1) { const t = trip; trip = null; away = t.to; t.then(); } }
  const wide = innerWidth > innerHeight && innerWidth > 760; document.body.classList.toggle('ll-side', !!(doing || shown)); aside += (((doing && !quiet()) || shown ? 1 : 0) - aside) * (calm ? 1 : Math.min(1, dt * 4)); shift[0] = wide ? aside * 0.3 : 0; shift[1] = wide ? 0 : aside * -0.42;
  if (away > 0) { const s = fromSpace(), k = away; dirB.copy(camera.position).sub(MIDDLE); const rb = dirB.length(), ra = spaceAt.distanceTo(MIDDLE); dirB.normalize(); const q = q4.setFromUnitVectors(dirB, dirA), r = Math.exp(lerp(Math.log(rb), Math.log(ra), k)); q5.identity().slerp(q, k); dirB.applyQuaternion(q5); camera.position.copy(dirB).multiplyScalar(r).add(MIDDLE); camera.quaternion.slerp(spaceTurn, ease(k)); camera.fov = lerp(camera.fov, s.fov, k); shift[0] = lerp(shift[0], s.dx, k); shift[1] = lerp(shift[1], s.dy, k); me.body.visible = k < 0.2; }
}
const AWE = ['Look at something far away, as if it had only just appeared.', 'How many greens are there?', 'Find something smaller than your fingernail.', 'Listen for the quietest thing.', 'What has been here longest?', 'Look up. Keep looking up.', 'Everything you see is in reach of everything else.', 'Who else would love this?'], fw = V(), now_ = V();
function tick(dt, draw = true) {
  clock += dt; if (state === 'space' && !calm && !drag) spin += dt * 0.01; me.update(dt, busy() || !!shown); happen.tick(dt, calm ? 0 : clock); doing?.run.tick?.(dt); ship.tick(clock); star.tick(clock);
  const w = me.here(now_); sounds.place((1 - away) * clamp(1.2 - Math.max(0, apart(w, faces.get('lake')) - 30) / 30), L.breath ?? 0, L.blow);
  for (const c of coins) { if (c.got) continue; c.got = !!window.GardenCoins?.found(c.id); if (!c.got && state === 'walk' && apart(w, c.way) < 1.2) { c.got = true; window.GardenCoins?.find(c.id); sounds.chime(); } c.m.visible = !c.got; c.m.quaternion.copy(c.base).multiply(q4.setFromAxisAngle(UP, calm ? 0.6 : clock * 1.6)); }
  if (awe) { const d = apart(awe.last, w); if (d > 0.5) { if (d < 8) awe.far += d; awe.last.copy(w); } if (awe.far > awe.next) { tell(awe.far > 1000 && !awe.round ? ((awe.round = true), 'That’s the length of the whole world.') : AWE[awe.n++ % AWE.length], 9); awe.next += 70; } }
  if (state === 'walk') { const n = doing || shown ? null : nearest(); if (n?.[1] !== near?.[1]) gc?.setInteract(n ? { label: n[1], run: () => near?.[2]() } : null); near = n; if (shown === 'map') map.me(w, Math.atan2(...(() => { fw.set(Math.sin(me.S.yaw), 0, Math.cos(me.S.yaw)).applyQuaternion(me.back).applyQuaternion(frameAt(w, q5).invert()); return [fw.x, -fw.z]; })())); }
  pal.update(dt, state === 'walk' && !outside);
  if (sayFor > 0 && (sayFor -= dt) <= 0) say.classList.remove('on'); placeCamera(dt); if (!draw) return void frames++;
  const feet = (figures.feet = figures.place(w, me.S.shown)); if (outside) { const o = outside; camera.position.copy(page(o.eye, fw)).applyQuaternion(me.turn).add(MIDDLE); camera.up.copy(V(o.up[1], o.up[2], -o.up[0])).applyQuaternion(me.turn); camera.lookAt(page(o.look, V()).applyQuaternion(me.turn).add(MIDDLE)); camera.fov = o.fov; shift[0] = shift[1] = 0; me.body.visible = false; }
  camera.updateMatrixWorld(); const view = figures.view(me.turn, shift); picture.draw(dt, view, feet, figures.pass); frames++;
  for (const s of signs) s.d = apart(s.way, w); signs.sort((a, b) => a.d - b.d); const taken = [];
  for (const s of signs) { let p = state === 'walk' && !doing && !shown && s.d < 45 && s.d > 2.6 ? figures.onScreen(s.way, s.high) : null; if (p) { const half = (s.half ??= s.el.textContent.length * 4.6 + 16); if (taken.some(([x, y, k]) => Math.abs(x - p[0]) < k + half && Math.abs(y - p[1]) < 30)) p = null; else taken.push([p[0], p[1], half]); } s.el.hidden = !p; if (p) { s.el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; s.el.style.opacity = clamp((45 - s.d) / 12); } }
  { const p = wordAt && figures.onScreen(fw.copy(wordAt).normalize(), wordAt.length() - R + 0.25); words.hidden = !p; if (p) { words.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; words.style.opacity = clamp(wordK); } }
}
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); if (document.hidden) return void (last = now); const ms = now - last; last = now; graphics.tick(now); if (graphics.paused) return; tick(Math.min(0.1, ms / 1000)); }

if (at === 'ship' || params.get('via') === 'crossing') stand(land.way(...LANDING.stand), land.way(...LANDING.look)); else if (BY[at]) stand(ways.get(at), faces.get(at));
else if (circle()) { const a = ways.get('lake'), f = faces.get('lake'), back = V().copy(a).sub(f).normalize(); for (let n = 0; n < 12; n++) { const w = V().copy(a).addScaledVector(back, (0.9 + Math.random() * 3) / R).normalize(); if (me.free(w, land.heightAt(w))) { stand(w, f); break; } } } // (so that friends who arrive together don't land in one another)
look(away ? 'space' : 'walk'); title.inert = !away; await stage(0.96, 'Coming out of the dark');
window.__lull = { me, ship, picture, land, figures, L, tick, open, close, show, goTo, happen, PLACES, sounds, camera, scene, coins, land_: landNow, get state() { return state; }, get together() { return together; }, get doing() { return doing; }, set away(k) { away = k; }, look, stand, /** The camera from outside, in Lull's axes; pose(null) gives it back. */ pose(eye, look_, up, fov = 50) { outside = eye ? { eye, look: look_, up: up ?? [0, 0, 1], fov } : null; } };
if (shot === null) { for (let i = 0; i < 40 && (i < 3 || picture.waits); i++) { tick(0.016); await new Promise((d) => setTimeout(d, 30)); } } else { tick(0.016); window.__shotReady = true; }
await stage(1); $('loading').classList.add('gone'); document.body.classList.add('ready'); if (params.get('via') === 'crossing') $('loading').remove();
if (shot === null) { graphics.begin(renderer, fit); last = performance.now(); requestAnimationFrame(loop); if (away) quietFocus(landBtn); else { canvas.focus({ preventScroll: true }); addEventListener('pointerdown', () => sounds.start(), { once: true }); addEventListener('keydown', () => sounds.start(), { once: true }); if (!kept.met) hello(); } keep({ met: 1 }); }
