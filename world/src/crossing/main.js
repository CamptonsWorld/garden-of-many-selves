// The Crossing: a flight from the Garden to Lull that is also a small, hands-on story about dimensions. It plays by itself like a
// film and waits for your hands like a toy. words.js: what it says · lights.js: the crowd of lights and its shapes · picture.js:
// how it is drawn · planet.js: the Garden from above · sound.js: the score. Rules and sources: world/places/crossing/design.md.
// Tools: ?shot holds still until window.__cross.at('time', 9) and .draw() say so. ?calm starts the calmer flight.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { button, h, link, phone, quietFocus } from '../places/page.js';
import { calm as still, clamp, ease, lerp, V } from '../places/kit.js';
import { ownFigure, walkingAs } from '../places/self.js';
import { figure } from '../places/lumina.js';
import { Animator } from '../figure/animator.js';
import { poser } from '../together/poses.js';
import { createLights, PLANETS, planetAt } from './lights.js';
import { createPicture } from './picture.js';
import { makePlanet, OVER, R } from './planet.js';
import { createSound } from './sound.js';
import { BOUGHS, STOPS, TITLE } from './words.js';

const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search), shot = query.has('shot'), few = graphics.profile.density < 0.6 || phone, KEPT = 'garden-crossing-v1';
const HERE = new URL('../../places/crossing/', import.meta.url).href, INDEX = Object.fromEntries(STOPS.map((s, i) => [s.id, i]));
const stage = async (k, words) => { $('loading-bar').style.width = `${k * 100}%`; if (words) $('loading-line').textContent = words; await new Promise((d) => setTimeout(d, 20)); };
const kept = (() => { try { return JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { return {}; } })(), keep = (o) => { Object.assign(kept, o); try { localStorage.setItem(KEPT, JSON.stringify(kept)); } catch {} };

const canvas = $('view'), renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: shot }, '../observatory.html');
renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
await stage(0.08, 'Waking the ship');
const picture = await createPicture(renderer, { samples: few ? 2 : 4 }), space = new THREE.Scene(), cabin = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, 1, 0.1, 900), within = new THREE.PerspectiveCamera(58, 1, 0.05, 120);
await stage(0.18, 'Finding the Garden');
const planet = await makePlanet(); space.add(planet.group);
await stage(0.28, 'Gathering the lights');
const lights = createLights({ count: few ? 8000 : 17000 }), L = lights.u; space.add(lights.group);
const sound = createSound(); if (!shot) sound.early();

// ---- your ship, outside and in ---------------------------------------------------------------------------------------------------
await stage(0.4, 'Bringing your ship');
const sun = new THREE.DirectionalLight('#ffe2bd', 3.1), fill = new THREE.HemisphereLight('#b9b4ff', '#5b3f78', 1.15), back = new THREE.DirectionalLight('#a583ff', 1.5); sun.position.set(0.62, 0.52, 0.58); back.position.set(-0.7, 0.1, -0.6); space.add(sun, fill, back);
const ship = new THREE.Group(), hull = new THREE.Group(), SIZE = 0.105; ship.add(hull); space.add(ship);
const [parked, wheel] = await Promise.all([import('../ship/parked.js').then((m) => m.makeParkedShip({ few })).catch((e) => void console.warn('The ship could not come', e)), import('../ship/helm.js').then((m) => m.makeHelm({ few })).catch((e) => void console.warn('The wheel could not come', e))]);
if (parked) { hull.add(parked.object); hull.scale.setScalar(SIZE); parked.object.position.y = -4.4; parked.fly(true); }
// the wheelhouse faces +x; here everything flies toward -z
const house = new THREE.Group(); house.rotation.y = Math.PI / 2; cabin.add(house);
const lamp = new THREE.PointLight('#ffc98a', 16, 14, 1.7), sky = new THREE.HemisphereLight('#cfc4ff', '#5d3f2c', 1.25), day = new THREE.DirectionalLight('#ffe7c8', 2.2); day.position.set(-3, 5, -9); cabin.add(sky, day, lamp);
const post = V(0, 1.9, 0), stand = V();
if (wheel) { house.add(wheel.object); house.updateMatrixWorld(true); house.localToWorld(post.set(wheel.eye.x, wheel.eye.y, wheel.eye.z)); house.localToWorld(stand.set(wheel.seat.x, wheel.seat.y, wheel.seat.z)); lamp.position.copy(post).add(V(0, 1.3, 1.5)); }
await stage(0.58, 'Finding you');
let me = null;
if (wheel) try {
  const mine = await walkingAs(), on = (k) => { $('loading-bar').style.width = `${58 + k * 26}%`; }, lit = { sun: V(-0.3, 0.5, -0.8).normalize(), sunColor: new THREE.Color('#ffe2bd').multiplyScalar(0.8), sky: new THREE.Color('#8f86c8').multiplyScalar(0.7), lamp: V(0, 2.4, 2.2), lampColor: new THREE.Color('#ffc98a'), lampMost: 0.7 };
  const her = () => figure(lit, 'starter-man-clips.glb', on), got = mine ? await ownFigure(mine, { onProgress: on }).catch(her) : await her(), { man, springs = null, body = null } = got;
  const holder = new THREE.Group(); holder.position.copy(stand); holder.rotation.y = Math.PI; holder.add(man.object); cabin.add(holder);
  me = { man, springs, body, holder, animator: new Animator(man), pose: poser(man.object, man.bones), turn: 0 };
} catch (e) { console.warn('Nobody is at the wheel', e); }
const HAND = { l: V(0.25, 1.17, 0.52), r: V(-0.25, 1.17, 0.52) };
function steer(dt, bank) {
  if (!me) return; const P = me.pose; me.turn = lerp(me.turn, clamp(bank, -1, 1) * 0.16, 1 - Math.exp(-dt * 5)); const y = me.turn;
  me.animator.update(dt, { speed: 0, moveAngle: 0, grounded: true }); me.man.object.updateMatrixWorld(true);
  P.aim('upperarm_l', 'lowerarm_l', V(0.42, -0.62, 0.52), 1); P.toward('lowerarm_l', 'hand_l', V(HAND.l.x, HAND.l.y + y, HAND.l.z), 1); P.aim('upperarm_r', 'lowerarm_r', V(-0.42, -0.62, 0.52), 1); P.toward('lowerarm_r', 'hand_r', V(HAND.r.x, HAND.r.y - y, HAND.r.z), 1);
  me.man.object.updateMatrixWorld(true); me.springs?.update(dt, (x, yy, z, o) => o.set(0.02, 0, 0.03), () => 0); me.body?.update(dt);
}

// ---- small things along the way --------------------------------------------------------------------------------------------------
await stage(0.86, 'Winding the clocks');
const ADD = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const dust = (() => {        // what goes by when the ship hurries
  const n = few ? 220 : 420, p = new Float32Array(n * 6), e = new Float32Array(n * 2), u = { uRun: { value: 0 }, uLong: { value: 0 }, uShow: { value: 0 } };
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 2.5 + 20 * Math.random() ** 0.8, z = Math.random() * 90; for (const k of [0, 1]) { p.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 6 + k * 3); e[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...ADD, uniforms: u, vertexShader: 'attribute float end; uniform float uRun, uLong; varying float vK; void main() { float z = mod(position.z + uRun, 90.0) - 80.0; vK = (1.0 - end) * smoothstep(-80.0, -50.0, z); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xy, z - end * uLong, 1.0); }', fragmentShader: 'varying float vK; uniform float uShow; void main() { gl_FragColor = vec4(vec3(0.75, 0.68, 1.0) * vK * uShow, 0.0); }' })); m.frustumCulled = false; space.add(m); return { m, u };
})();
const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 128), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#ffd58a') } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vP; uniform vec3 uC; void main() { float k = smoothstep(0.94, 0.995, length(vP)); gl_FragColor = vec4(uC * k * k * smoothstep(1.0, 0.996, length(vP)), 0.0); }' })); m.visible = false; m.userData.age = 9; space.add(m); return m; });
let ringNext = 0; const ring = (at = V(), late = 0) => { const m = rings[ringNext = (ringNext + 1) % rings.length]; m.position.copy(at); m.userData.age = -late; };
const clock = new THREE.Group(); space.add(clock);       // the sun and its eight, for the stop about time
{
  const ball = new THREE.SphereGeometry(1, 32, 20), glow = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffce7a').multiplyScalar(2.6), toneMapped: false, transparent: true })); glow.scale.setScalar(0.62); clock.add(glow);
  PLANETS.forEach(([, c, size], i) => { const C = new THREE.Color(c), m = new THREE.Mesh(ball, new THREE.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { uC: { value: C }, uShow: { value: 0 }, uBand: { value: i === 4 || i === 5 ? 1 : 0.25 } }, vertexShader: 'varying vec3 vN, vW, vP; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 vN, vW, vP; uniform vec3 uC; uniform float uShow, uBand; void main() { float d = smoothstep(-0.25, 0.7, dot(normalize(vN), normalize(-vW))); float rim = pow(1.0 - max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0), 2.5); vec3 c = uC * (0.86 + 0.22 * uBand * sin(vP.y * 15.0 + sin(vP.x * 4.0))) * (0.10 + 1.15 * d) + uC * rim * 0.5; gl_FragColor = vec4(c, uShow); }' })); m.scale.setScalar(size * 1.5); if (i === 5) { const r = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.1, 60), new THREE.MeshBasicMaterial({ color: '#cdb98a', side: THREE.DoubleSide, transparent: true, opacity: 0.55, toneMapped: false })); r.rotation.x = 1.15; m.add(r); } clock.add(m); });
}

// ---- the films behind the windows ------------------------------------------------------------------------------------------------
const tall = innerWidth < innerHeight * 0.8, films = {};
function film(name) { const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: name === 'lift' ? 'auto' : 'metadata', crossOrigin: 'anonymous', src: `${HERE}${name}${tall ? '-tall' : ''}.mp4` }); v.setAttribute('playsinline', ''); const t = new THREE.VideoTexture(v); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const still = new THREE.TextureLoader().load(`${HERE}${name}${tall ? '-tall' : ''}.jpg`); still.generateMipmaps = false; still.minFilter = THREE.LinearFilter; return (films[name] = { v, t, still, aspect: tall ? 9 / 16 : 16 / 9, ok: false, ready: new Promise((d) => { v.onloadeddata = () => { films[name].ok = true; d(true); }; v.onerror = () => d(false); }) }); }
film('lift'); film('lull'); if (!shot) await Promise.race([films.lift.ready, new Promise((d) => setTimeout(d, 6000))]);
/** Keeps a film at a time of its own; while it plays freely it is only nudged when it drifts. */
function roll(f, t, free) { if (!f.ok || shot) return; const v = f.v; t = clamp(t, 0, (v.duration || 12) - 0.05); if (free && !S.held && t < v.duration - 0.1) { if (v.paused) { v.currentTime = t; v.play().catch(() => {}); } else if (Math.abs(v.currentTime - t) > 0.4) v.currentTime = t; } else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - t) > 0.06) v.currentTime = t; } }

// ---- where you are in the flight -------------------------------------------------------------------------------------------------
const S = { i: 0, t: 0, calm: still, flying: false, held: false, grown: 0, hold: false, touched: 0, blend: 1, over: 2.8, from: null, speed: 0, wind: 0, yaw: 0, pitch: 0, chosen: 0, breath: 0, breaths: 0, flash: 0, fade: 0, T: 0, away: 0, dragged: 0, turnX: 0, turnY: 0 };
/** Which part of Lull's sky is behind each stop: busy where the picture is quiet, quiet where it is busy. */
const SKY = { lift: 0.5, garden: 0.5, point: 0.85, line: 1.15, sheet: 1.2, space: 1.7, time: 1.75, paths: 2.2, whole: 2.3, lull: 2.3 }, SKY_TURN = new THREE.Quaternion();
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }, id = () => STOPS[S.i].id, GROWS = { line: 1, sheet: 1, space: 1 };
const A = { eye: V(), look: V(), up: V(0, 1, 0), fov: 46 }, B = { eye: V(), look: V(), up: V(0, 1, 0), fov: 46 }, K = { at: V(), to: V(0, 0, -1), bank: 0, size: 1, show: 1 }, K0 = { at: V(), to: V(0, 0, -1), size: 1 }, a = V(), b = V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
/** A smooth way through [time, ...numbers]. */
function along(keys, t) { const n = keys.length - 1; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n][0]) return keys[n].slice(1); let i = 0; while (keys[i + 1][0] < t) i++; const p = keys[i], r = keys[i + 1], H = r[0] - p[0], k = (t - p[0]) / H, d = (j, c) => (j === 0 ? 0 : j === n ? 0 : (keys[j + 1][c] - keys[j - 1][c]) / (keys[j + 1][0] - keys[j - 1][0])); return p.slice(1).map((_, c0) => { const c = c0 + 1; return (2 * k ** 3 - 3 * k * k + 1) * p[c] + (k ** 3 - 2 * k * k + k) * H * d(i, c) + (3 * k * k - 2 * k ** 3) * r[c] + (k ** 3 - k * k) * H * d(i + 1, c); }); }
const put = (o, v) => { o.eye.set(v[0], v[1], v[2]); o.look.set(v[3], v[4], v[5]); if (v[6]) o.fov = v[6]; };
const narrow = () => clamp(1.15 / (innerWidth / innerHeight), 1, 2.1);      // (an upright screen stands further back)
const GARDEN = [[0, 0, OVER, 0.05, 0, 0, 0, 40], [2, 1, 50, 6, 0, -2, 0, 42], [5, 18, 74, 74, 2, -30, 0, 46], [9, 44, 46, 124, 10, -50, 4, 46], [13, 66, 22, 156, 18, -50, 0, 46]];
/** Where the eye and the ship want to be, this long into a stop. */
function wish(name, t, o, k) {
  o.up.set(0, 1, 0); o.fov = 46; k.size = 1; k.show = 1; const n = narrow(), sway = S.calm ? 0 : 1; if (S.calm) t = 8;
  if (name === 'lift' || name === 'garden') {
    const T = name === 'lift' ? 0 : t, v = along(GARDEN, T); if (tall) { const over = lerp(56, OVER, ease(T / 3)); if (T < 4) v[1] += over - OVER; } put(o, v); const tip = ease((T - 0.4) / 4.6); o.up.set(0, tip, -1 + tip).normalize();
    if (n > 1 && T > 1) o.eye.sub(a.set(0, -R * 0.7, 0)).multiplyScalar(lerp(1, 1 + (n - 1) * 0.42, ease((T - 1) / 4))).add(a);
    // the ship goes by in front of you, from the left, and turns away into the stars
    const s = ease((T - 1.6) / 6.5), f = clamp((T - 1.6) / 11.4); o.ride = [lerp(-9, 3.4, s) / (n > 1.2 ? 2.2 : 1), lerp(-3.6, 0.6, s) + (n > 1.2 ? 2.5 : 0), -lerp(9, 17, f) * (n > 1.2 ? 1.25 : 1), lerp(0.25, 0.9, f)]; return;
  }
  o.ride = null;
  if (name === 'point') { put(o, [lerp(-2.4, 1.6, clamp(t / 14)) * sway, 0.9, 13 * n, 0, 0.1, 0]); k.at.set(-3.5, 0.7, 4.6); k.to.set(0.55, 0.05, -1); }
  if (name === 'line') { const g = S.grown, x = lerp(-3.5, 9.5, ease(g) * 0.55 + clamp(t / 15) * 0.45); put(o, [x - 7 * sway, 3.0, 15.5 * n, x * 0.42, 0.2, 0]); k.at.set(x - 3.6, 1.5, 2.2); k.to.set(1, 0.03, -0.05); }
  if (name === 'sheet') { put(o, [lerp(-6, 5, clamp(t / 17)) * sway, 5.4, 19.5 * n ** 0.8, 0, -0.6, -0.5]); const x = lerp(-9, 8, clamp(t / 17)); k.at.set(x, 1.7, 3.4 - x * 0.16); k.to.set(1, 0.02, -0.18); }
  if (name === 'space') { const w = 0.35 + t * 0.035; put(o, [Math.sin(w) * 20 * n ** 0.85, 6.2, Math.cos(w) * 20 * n ** 0.85, 0, lerp(-1.2, 0, S.grown), 0]); const r = -0.9 + t * 0.10; k.at.set(Math.sin(r) * 9.4, 1.4 + S.grown * 2, Math.cos(r) * 9.4); k.to.set(Math.cos(r), 0.04, -Math.sin(r)); }
  if (name === 'time') { const w = 0.72 - t * 0.016; put(o, [Math.sin(w) * 23 * n ** 0.9, 8.4, Math.cos(w) * 23 * n ** 0.9 - 4, 0.6, -0.4, 5.2]); k.at.set(6.4, 2.9, 2.2 + Math.sin(t * 0.3)); k.to.set(0, 0, -1); }
  if (name === 'paths') {
    if (S.chosen && !S.calm) { const w = lights.ways[S.chosen - 1], g = ease(clamp(S.away / 9)) * 0.86, p = w.getPointAt(clamp(g + 0.05)), d = w.getTangentAt(clamp(g + 0.05)); b.set(-d.z, 0, d.x).normalize().multiplyScalar(S.chosen === 1 ? 1.9 : -1.9); p.add(b); k.at.copy(p).add(a.set(0, 0.1, 0)); k.to.copy(d); const e = w.getPointAt(Math.max(0, g - 0.06)); o.look.copy(p).addScaledVector(d, 6); o.eye.copy(e).add(b).addScaledVector(w.getTangentAt(Math.max(0, g - 0.06)), -5.0 * n ** 0.5).add(b.multiplyScalar(0.35)).add(a.set(0, 1.8, 0)); o.fov = 58; }
    else { put(o, [lerp(-1.6, 1.6, clamp(t / 14)) * sway, 2.6, 18.5 * n ** 0.75, 0, 2.3, -6]); o.fov = 52; k.at.set(0, -0.3, 9.4 - clamp(t / 14) * 1.5); k.to.set(0, 0.03, -1); }
  }
  if (name === 'whole') { const w = -0.5 + t * 0.022; put(o, [Math.sin(w) * 20 * n ** 0.9, 11.5, Math.cos(w) * 20 * n ** 0.9, 0, -0.6, 0]); k.at.set(Math.sin(w + 0.42) * 12.5, 5.0, Math.cos(w + 0.42) * 12.5); k.to.set(-Math.cos(w), -0.02, Math.sin(w)); k.size = 0.62; }
  if (n > 1.3 && name !== 'paths') { if (name === 'sheet' || name === 'whole') { o.eye.y *= n ** 0.95; } if (name === 'point' || name === 'sheet') k.at.x *= 0.52; if (name === 'line') k.at.x += 2.4; if (name === 'time') k.at.x -= 3.2; if (name === 'whole') k.at.multiplyScalar(0.72); }
  if (name === 'lull') { const g = ease((t - 1.2) / 5); put(o, [0, 0.4, 13 * n ** 0.6, 0, 0.1, 0]); k.at.set(lerp(3.6, 0.5, g), lerp(0.4, -0.35, g), lerp(5.4, -28, g ** 1.5)); k.to.set(lerp(-0.5, -0.05, g), lerp(0.1, 0, g), -1); }
}
const inside = () => wheel && !S.calm && ((id() === 'lift' && S.t < 3.6) || (id() === 'lull' && S.t > 5.6 && S.t < 8.4)) || (S.calm && wheel && id() === 'lift');

// ---- going from stop to stop -----------------------------------------------------------------------------------------------------
const shapeOf = { lift: 'point', garden: 'point', lull: 'point' };
function goTo(i, { quick = false } = {}) {
  i = clamp(i, 0, STOPS.length - 1); const was = id(); S.from = { eye: eye.position.clone(), quat: eye.quaternion.clone(), fov: eye.fov }; K0.at.copy(K.at); K0.to.copy(K.to); K0.size = K.size;
  S.i = i; S.t = 0; S.grown = 0; S.hold = false; S.touched = 0; S.dragged = 0; S.away = 0; S.breath = 0; S.breaths = 0; S.turnX = S.turnY = 0; S.last = false; if (id() !== 'whole' && id() !== 'lull') S.chosen = 0; L.uChoose.value = 0;
  const name = id(), shape = shapeOf[name] ?? name, next = STOPS[i - 1]?.id === was; S.blend = S.calm || quick || !next || name === 'lift' || name === 'garden' ? 1 : 0; S.over = name === 'paths' || name === 'time' ? 3.4 : 2.9;
  if (S.blend === 1 && S.flying && !(name === 'garden' && next && !quick && !S.calm)) S.fade = 1;     // (from the film into the turning planet there is no cut to hide)
  lights.become(shape, S.blend === 1 ? 0.01 : name === 'lull' ? 2.0 : 2.7); if (shape === 'line') lights.box.set(0.004, 1, 1); if (shape === 'sheet') lights.box.set(1, 1, 0); if (shape === 'space') lights.box.set(1, 0, 1);
  if (S.calm && GROWS[name]) S.grown = 0; sound.at(name); if (name === 'lull') keep({ flown: true }); paintStop();
}
function next() { if (S.i < STOPS.length - 1) goTo(S.i + 1); }
/** Somebody has answered the stop. */
function answered(step = 4) { if (!S.touched) { S.touched = S.t || 0.01; sound.note(step, 0.34); paintWords(); } }

// ---- each moment -----------------------------------------------------------------------------------------------------------------
const shipSteer = { x: 0, y: 0, bank: 0 }; let pluck = 0, ripple = 0, beat = 0;
function tick(dt) {
  const name = id(), stop = STOPS[S.i], run = S.flying && !S.held; if (run) { S.t += dt; S.T += dt; }
  const d = run ? dt : S.held ? 0 : dt; mouse.sx = lerp(mouse.sx, mouse.x, 1 - Math.exp(-dt * 3)); mouse.sy = lerp(mouse.sy, mouse.y, 1 - Math.exp(-dt * 3));
  // growing
  if (GROWS[name]) {
    const before = S.grown, auto = S.t > (S.calm ? 5 : 7.5) || S.touched, pull = S.hold ? 0.42 : auto ? (S.touched ? 0.30 : 0.22) : 0; if (S.t > 1.6) S.grown = clamp(S.grown + pull * d); const g = ease(S.grown);
    if (name === 'line') lights.box.x = lerp(0.004, 1, g); if (name === 'sheet') lights.box.z = g; if (name === 'space') lights.box.y = g;
    if (Math.floor(before * 9) !== Math.floor(S.grown * 9)) sound.note(Math.floor(S.grown * 9) + 1, 0.16); if (before < 1 && S.grown >= 1) { ring(V(), 0); paintWords(); S.fullAt = S.t; }
  }
  L.uFlat.value = lerp(L.uFlat.value, name === 'sheet' && S.grown > 0.5 && !S.calm ? 1 : 0, 1 - Math.exp(-dt * 2));
  if (name === 'sheet' && S.grown >= 0.95 && run && !S.calm) { ripple += dt; if (ripple > 2.6) { ripple = 0; lights.ripple(K.at.x, K.at.z); } }
  // time runs, and can be wound
  S.wind += ((name === 'time' ? (S.hold ? 0.15 : 0.62) : 0.8) + S.dragged) * (S.calm ? 0.35 : 1) * d; S.dragged *= Math.exp(-dt * (S.hold ? 5 : 1.5)); L.uWind.value = S.wind;
  // breath
  if (name === 'whole') { const auto = !S.touched && S.t > 9 && !S.calm, want = S.hold || (auto && Math.sin((S.t - 9) * 0.62) > 0) ? 1 : 0; S.breath += (want - S.breath) * (1 - Math.exp(-d * 0.75)); const s = lerp(1, 0.52, ease(S.breath)); lights.box.set(s, lerp(1, 2.2, S.breath), s); L.uLight.value = lerp(0.9, 1.55, S.breath); } else L.uLight.value = lerp(L.uLight.value, 1, 1 - Math.exp(-dt * 2));
  if (name === 'paths') { if (S.chosen) S.away += d; L.uChosen.value = S.chosen; L.uChoose.value = lerp(L.uChoose.value, S.chosen ? 1 : 0, 1 - Math.exp(-dt * 2.2)); if (!S.chosen && run && !S.calm && S.t > 15) choose(1, true); }
  lights.tick(d);

  // ---- the eye and the ship
  A.fov = 46; wish(name, S.t, A, K); S.blend = Math.min(1, S.blend + d / S.over); const k = ease(S.blend);
  if (name === 'space' || name === 'time') { const w = S.turnX * (name === 'space' ? 1 : 0); S.yaw = lerp(S.yaw, w, 1 - Math.exp(-dt * 6)); S.pitch = lerp(S.pitch, name === 'space' ? S.turnY : 0, 1 - Math.exp(-dt * 6)); } else { S.yaw = lerp(S.yaw, 0, 1 - Math.exp(-dt * 2)); S.pitch = lerp(S.pitch, 0, 1 - Math.exp(-dt * 2)); }
  lights.group.rotation.set(S.pitch, S.yaw + (name === 'space' && !S.calm ? Math.sin(S.T * 0.2) * 0.08 : 0), 0);
  if (name === 'garden') { const w = S.turnX; a.set(0, -R, 0); A.eye.sub(a).applyAxisAngle(b.set(0, 1, 0), -w * ease((S.t - 2) / 2)).add(a); }
  eye.position.copy(A.eye); eye.up.copy(A.up); eye.lookAt(A.look); eye.fov = A.fov;
  if (k < 1 && S.from) { b.copy(A.eye); eye.position.lerpVectors(S.from.eye, b, k); if (name === 'point') eye.position.lerpVectors(S.from.eye, b, ease(S.blend ** 0.7)); q.copy(eye.quaternion); eye.quaternion.slerpQuaternions(S.from.quat, q, k); eye.fov = lerp(S.from.fov, A.fov, k); }
  if (!S.calm) { eye.translateX(mouse.sx * 0.5 * (name === 'garden' ? 1.5 : 1)); eye.translateY(mouse.sy * 0.3 + Math.sin(S.T * 0.7) * 0.05); }
  const fast = S.calm ? 0 : Math.sin(Math.PI * clamp(S.blend)) * (S.blend < 1 ? 1 : 0) + (name === 'paths' && S.chosen ? 0.75 * Math.sin(Math.PI * clamp(S.away / 9)) : 0) + (name === 'lift' ? 0.6 * ease((S.t - 1.5) / 4) : 0) + (name === 'lull' ? 0.5 * ease((S.t - 1) / 2) * (1 - ease((S.t - 9) / 3)) : 0); S.speed = lerp(S.speed, run ? fast : 0.05, 1 - Math.exp(-dt * 3)); sound.speed(S.speed);
  eye.fov += S.speed * 7 * (name === 'lift' ? 0 : 1);
  // the ship leans the way you lean
  if (A.ride) { const [x, y, z, yaw] = A.ride; eye.updateMatrixWorld(); K.at.set(x, y, z).applyMatrix4(eye.matrixWorld); K.to.set(Math.cos(yaw), 0.10, -Math.sin(yaw)).transformDirection(eye.matrixWorld); K.up = b.set(0, 1, 0).transformDirection(eye.matrixWorld).clone(); } else K.up = null;
  const want = mouse.sx * (S.calm ? 0 : 1), lean = (want - shipSteer.x) * 1.4; shipSteer.x = lerp(shipSteer.x, want, 1 - Math.exp(-dt * 1.6)); shipSteer.y = lerp(shipSteer.y, mouse.sy * (S.calm ? 0 : 1), 1 - Math.exp(-dt * 1.6)); shipSteer.bank = lerp(shipSteer.bank, lean, 1 - Math.exp(-dt * 3));
  const at = a.copy(K.at), to = b.copy(K.to).normalize(); if (k < 1) { at.lerpVectors(K0.at, at.clone(), k); to.lerpVectors(K0.to, to.clone(), k).normalize(); }
  const over = (K.up ?? V(0, 1, 0)).clone(), side = V().crossVectors(to, over).normalize(); over.crossVectors(side, to); if (name !== 'paths' || !S.chosen) { at.addScaledVector(side, shipSteer.x * 0.9).addScaledVector(over, shipSteer.y * 0.55 + Math.sin(S.T * 1.1) * 0.05); }
  m4.makeBasis(to, over, side); ship.quaternion.setFromRotationMatrix(m4); ship.rotateX(shipSteer.bank * 0.55 + Math.sin(S.T * 0.8) * 0.025); ship.position.copy(at); ship.scale.setScalar(lerp(K0.size, K.size, k)); ship.visible = !inside() && !(name === 'lull' && S.t > 5.6) && !(name === 'lift') && !(name === 'garden' && S.t < 1.5) && !S.calm || (S.calm && name !== 'lift' && name !== 'garden' && name !== 'lull'); parked?.tick(S.T);
  // what goes by
  dust.m.position.copy(eye.position); q.setFromUnitVectors(a.set(0, 0, 1), b.copy(to).negate()); dust.m.quaternion.copy(q); dust.u.uRun.value = (dust.u.uRun.value + (4 + 95 * S.speed ** 1.4) * d) % 90; dust.u.uLong.value = 0.06 + 7 * S.speed ** 1.5; dust.u.uShow.value = S.calm || name === 'garden' && S.t < 4 || name === 'lift' ? 0 : 0.10 + 0.34 * S.speed; dust.m.visible = dust.u.uShow.value > 0;

  // ---- the Garden, and how it becomes one light
  const gone = name === 'point' ? ease(S.blend === 1 && S.calm ? 1 : S.t / 2.7) : 0, near = name === 'lift' || name === 'garden'; planet.group.visible = near || gone < 1 && name === 'point'; planet.group.scale.setScalar(Math.max(0.0001, (1 - gone) ** 1.6)); planet.group.position.y = -R * planet.group.scale.x; planet.u.uT.value = S.T; planet.u.uAir.value = name === 'lift' ? 0 : name === 'garden' ? (S.calm ? 1 : ease((S.t - 0.2) / 3.2)) : 1;
  lights.group.visible = !near && !(name === 'lull' && S.t > 2.4); if (name === 'point') L.uGainB.value = L.uGainA.value = 0.016 * ease((gone - 0.55) / 0.45) * (1 + 0.5 * Math.sin(S.T * 1.6) ** 2 + 3.2 * Math.exp(-(S.touched ? S.t - S.touched : 9) * 1.2)); if (name === 'lull') L.uGainB.value = 0.016 * (1 + 2.5 * ease((S.t - 0.9) / 1.1));
  const c = name === 'time' ? ease((S.t - 1.5) / 1.5) : 0; if (name !== 'time') S.clockGone = Math.max(0, (S.clockGone ?? 0) - dt * 2); else S.clockGone = c; clock.visible = S.clockGone > 0.01; clock.scale.setScalar(Math.max(0.001, S.clockGone)); clock.children.forEach((m, i) => { if (!i) { m.scale.setScalar(0.62 + 0.02 * Math.sin(S.T * 3)); return; } planetAt(i - 1, S.wind, m.position); m.rotation.y += dt * 0.5; m.material.uniforms.uShow.value = S.clockGone; });
  for (const r of rings) { r.userData.age += d; const g = r.userData.age / 3.2; r.visible = g > 0 && g < 1 && !near; if (r.visible) { r.scale.setScalar(0.3 + 11 * ease(g) ** 0.8); r.quaternion.copy(eye.quaternion); r.material.uniforms.uC.value.set(S.hue ?? '#ffd58a').multiplyScalar(0.55 * (1 - g) ** 2); } }
  if (name === 'point' && run && !S.calm) { beat += dt; if (beat > 3) { beat = 0; ring(); } }

  // ---- the films and the sky
  const P = picture.u; let plate = 0; if (name === 'lift') { const f = films.lift; picture.plate(f.ok ? f.t : f.still, f.aspect); roll(f, S.calm ? 0.5 : S.flying ? S.t : 0, S.flying && !S.calm && !shot); plate = 1; } else if (!films.lift.v.paused) films.lift.v.pause();
  if (name === 'garden' && !S.calm) plate = 1 - ease(S.t / 0.5); if (name === 'lull') { const f = films.lull; picture.plate(f.ok && !S.calm ? f.t : f.still, f.aspect); const t = S.calm ? 99 : S.t - 1.7; roll(f, t, t > 0 && !shot); plate = S.calm ? 1 : ease((S.t - 1.9) / 1.0); } else if (!films.lull.v.paused) films.lull.v.pause();
  if (name === 'whole' && S.t > 2 && films.lull.v.preload !== 'auto') { films.lull.v.preload = 'auto'; films.lull.v.load(); }
  P.uPlate.value = plate; picture.drift[0] = mouse.sx * 0.012 * (S.calm ? 0 : 1); picture.drift[1] = mouse.sy * 0.008 * (S.calm ? 0 : 1); P.uT.value = S.T % 10;
  const quiet = { lift: 0.9, garden: 0.55, point: 0.34, line: 0.42, sheet: 0.5, space: 0.55, time: 0.6, paths: 0.72, whole: 0.36, lull: 1 }[name], hush = { point: 1, line: 0.85, sheet: 0.55, whole: 0.8, space: 0.3, time: 0.25 }[name] ?? 0; P.uSky.value = lerp(P.uSky.value, quiet, 1 - Math.exp(-dt * 1.4)); P.uHush.value = lerp(P.uHush.value, hush, 1 - Math.exp(-dt * 1.4));
  if (name === 'lull' && !S.calm) S.flash = Math.max(0, 0.85 * Math.exp(-(((S.t - 1.95) / 0.42) ** 2))); else if (name === 'lift' && !S.calm && wheel) S.flash = 0.4 * Math.exp(-(((S.t - 3.6) / 0.16) ** 2)); else S.flash *= Math.exp(-dt * 5); if (name === 'lull' && !S.calm && wheel) for (const cut of [5.6, 8.4]) S.flash = Math.max(S.flash, 0.4 * Math.exp(-(((S.t - cut) / 0.16) ** 2)));
  P.uFlash.value = S.flash; S.fade = Math.max(0, S.fade - dt / 0.9); P.uFade.value = ease(S.fade);

  // ---- at the wheel
  house.visible = inside(); if (inside()) {
    const shake = S.calm ? 0 : 0.006 * S.speed, n = narrow(); within.position.copy(post).add(a.set(mouse.sx * 0.16 + Math.sin(S.T * 31) * shake, 0.02 * Math.sin(S.T * 0.9) + Math.cos(S.T * 27) * shake, 0)); within.rotation.set(-0.06 + mouse.sy * 0.05, -mouse.sx * 0.10, -shipSteer.bank * 0.04 + 0.006 * Math.sin(S.T * 0.6)); within.fov = n > 1.3 ? 74 : 58; within.updateProjectionMatrix();
    wheel.tick(S.T); steer(dt, lean * 1.5 + Math.sin(S.T * 0.5) * 0.25); if (me) me.holder.visible = true;
    const warm = name === 'lift' ? 1 : name === 'garden' ? 1 - 0.5 * ease(S.t) : 0.35; day.intensity = 2.4 * warm; sky.intensity = 0.7 + 0.7 * warm; lamp.intensity = 16;
  }
  // the words stand at the foot of the screen, so the picture keeps a little higher
  S.raise = lerp(S.raise ?? 0, near || name === 'lull' ? 0 : narrow() > 1.3 ? 0.17 : 0.09, S.blend === 1 && S.fade > 0.5 ? 1 : 1 - Math.exp(-dt * 1.6)); if (S.raise > 0.001) eye.setViewOffset(innerWidth, innerHeight, 0, S.raise * innerHeight, innerWidth, innerHeight); else eye.clearViewOffset(); eye.updateProjectionMatrix();
  S.sky = S.sky === undefined || (S.blend === 1 && S.fade > 0.5) ? SKY[name] : lerp(S.sky, SKY[name], 1 - Math.exp(-dt * 0.9)); SKY_TURN.setFromEuler(new THREE.Euler(0.32, S.sky, 0));
  // ---- and on
  if (!run) return; if (S.t < 0.1) return; const end = ends(name); if (name !== 'lull' && !S.calm && S.t > end) next(); if (name === 'lull' && !S.landed && S.t > (S.calm ? 1.5 : 12.4)) { S.landed = true; paintEnd(true); }
  dial.style.setProperty('--k', String(S.calm ? 1 : clamp(S.t / end)));
  pluck = Math.max(0, pluck - dt);
}
/** When a stop lets go by itself: a good while, and never straight after somebody has begun to play with it. */
function ends(name) { let e = STOPS[S.i].seconds; if (GROWS[name]) e = Math.max(e, S.grown < 1 ? S.t + 1 : (S.fullAt ?? 0) + 7.5); if (name === 'paths' && S.chosen) e = S.t + 9 - S.away; if (S.used && name !== 'paths' && name !== 'lift') e = Math.max(e, Math.min(S.used + 4.5, STOPS[S.i].seconds + 25)); return e; }

// ---- hands -----------------------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), floor = new THREE.Plane(V(0, 1, 0), 0), hit = V(), point = new THREE.Vector2();
const under = (e) => { point.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(point, eye); return ray.ray.intersectPlane(floor, hit); };
let down = null, lastRip = V(99, 0, 0);
canvas.addEventListener('pointerdown', (e) => { if (!S.flying) return; canvas.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, moved: 0 }; press(true, e); });
addEventListener('pointermove', (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2; const name = id();
  if (name === 'sheet' && S.grown > 0.9 && S.flying && !S.calm && under(e) && Math.abs(hit.x) < 15 && Math.abs(hit.z) < 11 && hit.distanceTo(lastRip) > 2.1) { lastRip.copy(hit); lights.ripple(hit.x, hit.z); S.used = S.t; if (!pluck) { pluck = 0.12; sound.note(clamp((hit.x + 15) / 3, 0, 10), 0.14); } }
  if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.moved += Math.abs(dx) + Math.abs(dy); const f = 1 / Math.min(innerWidth, 900);
  if (name === 'space' && S.grown > 0.4) { S.turnX += dx * f * 4.5; S.turnY = clamp(S.turnY + dy * f * 3, -0.9, 0.9); S.used = S.t; }
  if (name === 'garden') { S.turnX = clamp(S.turnX + dx * f * 2.2, -0.9, 0.9); S.used = S.t; answered(2); }
  if (name === 'time') { S.dragged = clamp(S.dragged + dx * f * 26, -9, 9); S.used = S.t; answered(5); if (!pluck && Math.abs(dx) > 3) { pluck = 0.16; sound.note(clamp(5 + S.dragged, 0, 10), 0.10, 0.9); } }
});
const lift = () => { if (down) { down = null; press(false); } }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); addEventListener('blur', lift);
function press(on, e) {
  const name = id(); S.hold = on; touch.classList.toggle('on', on); if (on) S.used = S.t;
  if (on && name === 'point') { answered(4); S.touched = S.t; for (let i = 0; i < 3; i++) ring(V(), i * 0.28); sound.note(2, 0.4); sound.note(6, 0.24, 2.6); }
  if (on && GROWS[name]) answered(1);
  if (on && name === 'sheet' && S.grown > 0.9 && e && under(e)) { lights.ripple(hit.x, hit.z); sound.note(clamp((hit.x + 15) / 3, 0, 10), 0.3); }
  if (on && name === 'paths' && !S.chosen && e) { const x = (e.clientX / innerWidth) * 2 - 1; if (S.t > 2.5 && e.clientY < innerHeight * 0.62) choose(x < -0.14 ? 1 : x > 0.16 ? 3 : 2); }
  if (name === 'whole') { if (on) { answered(0); sound.note(0, 0.26, 4); } else if (S.breath > 0.3) { S.breaths++; sound.note(7, 0.22, 4); } S.used = S.t + (on ? 8 : 3); }
}
function choose(n, by = false) { if (S.chosen || id() !== 'paths') return; S.chosen = n; S.away = 0; S.hue = ['', '#ffcf7a', '#ff8fb4', '#8fe08a'][n]; if (!by) S.touched = S.t; sound.note(2 + n * 2, 0.4, 3); S.from = { eye: eye.position.clone(), quat: eye.quaternion.clone(), fov: eye.fov }; K0.at.copy(K.at); K0.to.copy(K.to); K0.size = K.size; S.blend = S.calm ? 1 : 0; S.over = 2.6; paintWords(); }

// ---- the page --------------------------------------------------------------------------------------------------------------------
const icon = (d) => h('span.cr-i', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${d}</svg>` });
const kind = h('p.cr-kind'), name$ = h('h2', { tabindex: '-1' }), say = h('p.cr-say'), note = h('p.cr-note'), touch = h('button.cr-touch', { type: 'button' }), boughs = h('div.cr-boughs', { role: 'group', 'aria-label': 'Choose a light' }, BOUGHS.map(([c, t], i) => h('button.cr-bough', { type: 'button', 'data-c': c, onclick: () => choose(i + 1) }, h('i', { 'aria-hidden': 'true' }), t)));
const count = h('p.cr-count', { 'aria-hidden': 'true' }), card = h('section.cr-card', { 'aria-live': 'polite', hidden: true }, count, h('div.cr-words', kind, name$, say, note), h('div.cr-hands', touch, boughs));
for (const [ev, on] of [['pointerdown', true], ['pointerup', false], ['pointerleave', false], ['pointercancel', false]]) touch.addEventListener(ev, () => { if (on || S.hold) press(on); });
touch.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); e.stopPropagation(); press(true); if (id() === 'time') { S.dragged = 4; answered(5); } if (id() === 'space' && S.grown > 0.9) S.turnX += 0.6; if (id() === 'garden') { S.turnX = clamp(S.turnX + 0.3, -0.9, 0.9); answered(2); } } }); touch.addEventListener('keyup', () => press(false));
const dots = STOPS.map((s, i) => h('button.cr-dot', { type: 'button', 'aria-label': s.name, title: s.name, onclick: () => { S.landed = false; paintEnd(false); goTo(i, { quick: true }); } }, h('i')));
const holdB = h('button.cr-round', { type: 'button', onclick: () => hold(!S.held) }), nextB = h('button.cr-round.next', { type: 'button', 'aria-label': 'Next stop', title: 'Next stop', onclick: () => next() }, icon('<path d="M9 5l7 7-7 7"/>'));
const dial = h('nav.cr-dial', { 'aria-label': 'The flight', hidden: true }, holdB, h('div.cr-dots', dots), nextB);
const soundB = h('button.gbtn.quiet.cr-sound', { type: 'button', 'aria-label': 'Sound', onclick: () => { sound.set(!sound.on); paintSound(); } }); function paintSound() { soundB.setAttribute('aria-pressed', String(sound.on)); soundB.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/>${sound.on ? '<path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>' : '<path d="M16 10l5 5m0-5-5 5"/>'}</svg>`; } paintSound();
const circle = query.get('circle'), LULL = `./lull.html?via=crossing${circle ? `&circle=${encodeURIComponent(circle)}` : ''}`,      // (friends who set out together arrive together)
  landed = h('div.cr-end', { hidden: true }), skip = link('Skip the flight', LULL), there = link('Go straight to Lull', LULL); $('actions').append(soundB, skip);
const begin = (calm) => { S.calm = calm; sound.begin(); S.flying = true; S.t = 0; S.i = 0; document.body.classList.add('flying'); title.classList.add('gone'); setTimeout(() => (title.hidden = true), 900); card.hidden = dial.hidden = false; if (calm) S.fade = 1; sound.at('lift'); paintStop(); quietFocus(name$); for (const f of Object.values(films)) if (!calm) f.v.play().then(() => { if (f !== films.lift) f.v.pause(); }).catch(() => {}); };
const go = button('Take the wheel', () => begin(false), still ? 'quiet' : 'big'), soft = button('A calmer flight', () => begin(true), still ? 'big' : 'quiet');
const title = h('section.cr-title', { 'aria-labelledby': 'cr-name' }, h('p.cr-over', TITLE.over), h('h1', { id: 'cr-name' }, TITLE.name), h('p.cr-lead', TITLE.lead), h('div.cr-row', ...(still ? [soft, go] : [go, soft]), kept.flown ? there : null), h('p.cr-fine', `${TITLE.long} ${TITLE.calm}`));
document.body.append(title, card, dial, landed);
function paintWords() {
  const s = STOPS[S.i], full = GROWS[s.id] ? S.grown >= 1 : !!S.touched; let words = s.touch; if (s.then && full) words = s.then; if (s.id === 'paths' && S.chosen) words = null;
  touch.hidden = !words || s.id === 'paths'; touch.textContent = words ?? ''; touch.classList.toggle('told', !!(s.then && full)); boughs.hidden = s.id !== 'paths' || !!S.chosen;
}
function paintStop() {
  const s = STOPS[S.i]; S.used = 0; S.fullAt = 0; S.landed = false; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); card.dataset.stop = s.id; kind.textContent = s.kind; name$.textContent = s.name; say.textContent = s.say; note.textContent = s.note ?? ''; note.hidden = !s.note; count.textContent = s.count ?? ''; count.hidden = !s.count; paintWords(); landed.hidden = true;
  dots.forEach((d, i) => { if (i === S.i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); d.classList.toggle('past', i < S.i); }); nextB.hidden = S.i === STOPS.length - 1; paintHold();
}
function paintHold() { holdB.hidden = S.calm; holdB.setAttribute('aria-label', S.held ? 'Carry on' : 'Pause'); holdB.title = S.held ? 'Carry on' : 'Pause'; holdB.replaceChildren(icon(S.held ? '<path d="M8 5l11 7-11 7z"/>' : '<path d="M9 5v14M15 5v14"/>')); }
function hold(v) { S.held = v; sound.pause(v); if (v) for (const f of Object.values(films)) f.v.pause(); paintHold(); }
function paintEnd(on) { landed.hidden = !on; if (on) landed.querySelector('a')?.focus({ preventScroll: true }); }
// (Lull may not be there yet: then the way on is the Observatory, which is where this door stands)
(async () => { let ok = false; try { ok = (await fetch('./lull.html', { method: 'HEAD' })).ok; } catch {} const on = ok ? link('Step out onto Lull', LULL, 'big') : link('Back to the Star Observatory', './observatory.html', 'big'); on.addEventListener('click', () => sound.end(0.8)); if (!ok) { skip.href = './observatory.html'; there.remove(); } landed.append(on, button('Fly it again', () => { S.landed = false; goTo(0, { quick: true }); }, 'quiet')); })();
addEventListener('keydown', (e) => { if (!S.flying || e.target.closest?.('a,button,dialog') && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') goTo(S.i - 1, { quick: true }); else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) press(true); } else if (e.key === 'p' || e.key === 'P') hold(!S.held); });
addEventListener('keyup', (e) => { if (e.key === ' ' && S.hold) press(false); });
let wheelAt = 0; addEventListener('wheel', (e) => { if (!S.flying || Math.abs(e.deltaY) < 20 || performance.now() - wheelAt < 1400 || e.target.closest?.('dialog')) return; wheelAt = performance.now(); if (e.deltaY > 0) next(); else if (S.i) goTo(S.i - 1, { quick: true }); }, { passive: true });
let hid = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = S.held; if (S.flying) hold(true); } else if (S.flying && !hid) hold(false); });

// ---- drawing ---------------------------------------------------------------------------------------------------------------------
const layers = () => (inside() ? [[space, eye], [cabin, within]] : [[space, eye]]);
function resize() { const w = innerWidth, hh = innerHeight; renderer.setPixelRatio(shot ? Number(query.get('dpr')) || 1 : graphics.sharp(w, hh)); renderer.setSize(w, hh, false); for (const c of [eye, within]) { c.aspect = w / hh; c.updateProjectionMatrix(); } L.uPx.value = renderer.domElement.height / (2 * Math.tan(23 * Math.PI / 180)); }
function draw() { space.visible = id() !== 'lift'; picture.render(layers(), SKY_TURN); }
addEventListener('resize', resize); resize();
await stage(0.92, 'Nearly there'); goTo(0); tick(0.016); house.visible = true; await picture.ready([[space, eye], [cabin, within]]).catch(() => {}); graphics.begin(renderer, resize);
document.body.classList.add('ready'); await stage(1, 'Ready'); $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 1000); if (!shot) quietFocus(still ? soft : go);
let was = 0; if (!shot) renderer.setAnimationLoop((t) => { graphics.tick(t); const dt = was ? Math.min(0.05, (t - was) / 1000) : 0.016; was = t; if (graphics.paused) return; tick(dt); draw(); });
window.__cross = { S, tick, draw, goTo, begin, choose, press, lights, films, picture, eye, within, ship, house, me, mouse, INDEX, seek: async (name, t) => { const f = films[name]; await f.ready; await new Promise((d) => { f.v.onseeked = d; f.v.currentTime = t; }); f.t.needsUpdate = true; } }; window.__shotReady = true;
