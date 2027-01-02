// The Crossing: from the Garden to Lull, and on the way a small, hands-on story about dimensions. White on black, one picture at a
// time. It plays by itself like a film and waits for your hands like a toy. words.js: what it says · lights.js: the dots and lines and
// their shapes · planet.js: the Garden from above · picture.js: how it is drawn · sound.js: the score. Rules: world/places/crossing/design.md.
// Tools: ?shot holds still until window.__cross.at('time', 9) and .draw() say so. ?calm is for stills.js.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { graphics } from '../lib/graphics.js';
import { button, h, link, phone, quietFocus } from '../places/page.js';
import { calm as still, clamp, ease, lerp, V } from '../places/kit.js';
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
await stage(0.1, 'Turning down the lights');
const picture = createPicture(renderer, { samples: few ? 2 : 4 }), space = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, 1, 0.1, 900);
await stage(0.3, 'Finding the Garden');
const planet = await makePlanet(); space.add(planet.group);
await stage(0.6, 'Drawing the lines');
const lights = createLights({ count: few ? 7000 : 14000 }), L = lights.u; space.add(lights.group);
const sound = createSound(); if (!shot) sound.early();

// ---- small things along the way --------------------------------------------------------------------------------------------------
const ADD = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const sky = (() => {        // a little white dust, very far away
  const n = few ? 700 : 1300, p = new Float32Array(n * 3), k = new Float32Array(n), v = V(); for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(600).toArray(p, i * 3); k[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); const u = { uShow: { value: 1 }, uDpr: L.uDpr };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: u, vertexShader: 'attribute float k; uniform float uDpr; varying float vK; void main() { vK = 0.16 + 0.6 * k * k * k; gl_PointSize = (k > 0.9 ? 2.0 : 1.2) * uDpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vK; uniform float uShow; void main() { gl_FragColor = vec4(vec3(vK * uShow), 0.0); }' })); m.frustumCulled = false; space.add(m); return { m, u };
})();
const dust = (() => {        // and some that goes by on the way from stop to stop
  const n = few ? 120 : 220, p = new Float32Array(n * 6), e = new Float32Array(n * 2), u = { uRun: { value: 0 }, uLong: { value: 0 }, uShow: { value: 0 } };
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 4 + 22 * Math.random() ** 0.8, z = Math.random() * 90; for (const k of [0, 1]) { p.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 6 + k * 3); e[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...ADD, uniforms: u, vertexShader: 'attribute float end; uniform float uRun, uLong; varying float vK; void main() { float z = mod(position.z + uRun, 90.0) - 80.0; vK = (1.0 - end) * smoothstep(-80.0, -50.0, z); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position.xy, z - end * uLong, 1.0); }', fragmentShader: 'varying float vK; uniform float uShow; void main() { gl_FragColor = vec4(vec3(vK * uShow), 0.0); }' })); m.frustumCulled = false; space.add(m); return { m, u };
})();
const rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.01, 160, 8), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uC: { value: 0 }, uDpr: L.uDpr }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vP; uniform float uC, uDpr; void main() { float d = length(vP), w = fwidth(d); gl_FragColor = vec4(vec3(uC * (1.0 - smoothstep(0.35 * uDpr, 0.35 * uDpr + 1.0, abs(d - 0.985) / w))), 0.0); }' })); m.visible = false; m.userData.age = 9; space.add(m); return m; });
const disc = (r, c) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(c, c, c, THREE.LinearSRGBColorSpace), toneMapped: false, transparent: true })); return m; }, here = disc(0.17, 1); space.add(here);
let ringNext = 0; const ring = (at = V(), late = 0) => { const m = rings[ringNext = (ringNext + 1) % rings.length]; m.position.copy(at); m.userData.age = -late; };
const clock = new THREE.Group(); space.add(clock);       // the sun and its eight, as flat discs, for the stop about time
clock.add(disc(0.62, 1)); PLANETS.forEach(([, c, size], i) => { const m = disc(size * 1.5, c); if (i === 5) { const r = new THREE.Mesh(new THREE.RingGeometry(size * 2.15, size * 2.35, 80), m.material); r.rotation.x = 1.15; m.add(r); } clock.add(m); });

// ---- the film of Lull --------------------------------------------------------------------------------------------------------------
const tall = innerWidth < innerHeight * 0.8, films = {};
{ const v = document.createElement('video'), name = `lull${tall ? '-tall' : ''}`; Object.assign(v, { muted: true, playsInline: true, preload: 'metadata', crossOrigin: 'anonymous', src: `${HERE}${name}.mp4` }); v.setAttribute('playsinline', ''); const t = new THREE.VideoTexture(v), still = new THREE.TextureLoader().load(`${HERE}${name}.jpg`); for (const x of [t, still]) { x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; } const f = (films.lull = { v, t, still, aspect: tall ? 9 / 16 : 16 / 9, ok: false }); f.ready = new Promise((d) => { v.onloadeddata = () => { f.ok = true; d(true); }; v.onerror = () => d(false); }); }
/** Keeps a film at a time of its own; while it plays freely it is only nudged when it drifts. */
function roll(f, t, free) { if (!f.ok || shot) return; const v = f.v; t = clamp(t, 0, (v.duration || 12) - 0.05); if (free && !S.held && t < v.duration - 0.1) { if (v.paused) { v.currentTime = t; v.play().catch(() => {}); } else if (Math.abs(v.currentTime - t) > 0.4) v.currentTime = t; } else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - t) > 0.06) v.currentTime = t; } }

// ---- where you are on the way ---------------------------------------------------------------------------------------------------
const S = { i: 0, t: 0, calm: still, flying: false, held: false, grown: 0, hold: false, touched: 0, blend: 1, over: 2.8, from: null, speed: 0, wind: 0, yaw: 0, pitch: 0, chosen: 0, breath: 0, breaths: 0, flash: 0, fade: 0, T: 0, away: 0, dragged: 0, turnX: 0, turnY: 0 };
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }, id = () => STOPS[S.i].id, GROWS = { line: 1, sheet: 1, space: 1 };
const A = { eye: V(), look: V(), up: V(0, 1, 0), fov: 46 }, B = { eye: V(), look: V(), up: V(0, 1, 0), fov: 46 }, a = V(), b = V(), q = new THREE.Quaternion();
/** A smooth way through [time, ...numbers]. */
function along(keys, t) { const n = keys.length - 1; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n][0]) return keys[n].slice(1); let i = 0; while (keys[i + 1][0] < t) i++; const p = keys[i], r = keys[i + 1], H = r[0] - p[0], k = (t - p[0]) / H, d = (j, c) => (j === 0 ? 0 : j === n ? 0 : (keys[j + 1][c] - keys[j - 1][c]) / (keys[j + 1][0] - keys[j - 1][0])); return p.slice(1).map((_, c0) => { const c = c0 + 1; return (2 * k ** 3 - 3 * k * k + 1) * p[c] + (k ** 3 - 2 * k * k + k) * H * d(i, c) + (3 * k * k - 2 * k ** 3) * r[c] + (k ** 3 - k * k) * H * d(i + 1, c); }); }
const put = (o, v) => { o.eye.set(v[0], v[1], v[2]); o.look.set(v[3], v[4], v[5]); if (v[6]) o.fov = v[6]; };
/** The words stand at the right on a wide screen, at the foot on an upright one. The picture keeps to what is left. */
const upright = () => innerWidth < 900 && innerWidth < innerHeight * 1.2, aside = () => (upright() ? 0 : Math.min(470, innerWidth * 0.40)), narrow = () => clamp(1.02 / ((innerWidth - aside()) / innerHeight) * (upright() ? 1.02 : 1), 1, 2.1);
const GARDEN = [[0, 0, 26, 0.05, 0, 0, 0, 40], [2.5, 0.5, 40, 4, 0, -1, 0, 42], [6, 12, 84, 70, 0, -34, 0, 46], [10, 30, 72, 128, 0, -52, 0, 46], [15, 52, 52, 142, 0, -56, 0, 46]];
/** Where the eye wants to be, this long into a stop. */
function wish(name, t, o) {
  o.up.set(0, 1, 0); o.fov = 46; const n = narrow(), sway = S.calm ? 0 : 1; if (S.calm) t = name === 'garden' ? 10 : 8;
  if (name === 'garden') { put(o, along(GARDEN, t)); const tip = ease((t - 0.6) / 5); o.up.set(0, tip, -1 + tip).normalize(); const far = lerp(1, 1 + (n - 1) * 0.85, ease((t - 0.5) / 5)); o.eye.sub(a.set(0, -R, 0)).multiplyScalar(far).add(a); }
  if (name === 'point') put(o, [0, 0, 12 * n, 0, 0, 0]);
  if (name === 'line') put(o, [lerp(-1.5, 1.5, clamp(t / 15)) * sway, 0.5, 20 * n ** 0.8, 0, 0, 0]);
  if (name === 'sheet') put(o, [lerp(-4, 4, clamp(t / 17)) * sway, 9.5 * n ** 0.3, 21 * n ** 0.9, 0, -0.8, 0]);
  if (name === 'space') { const w = 0.42 + t * 0.03 * sway; put(o, [Math.sin(w) * 21 * n, 6.5, Math.cos(w) * 21 * n, 0, lerp(-1.2, 0, S.grown), 0]); }
  if (name === 'time') { const w = 0.66 - t * 0.014 * sway; put(o, [Math.sin(w) * 26 * n ** 0.9, 9, Math.cos(w) * 26 * n ** 0.9 - 4, 0.4, -0.4, 4.2]); }
  if (name === 'paths') {
    if (S.chosen && !S.calm) { const w = lights.ways[S.chosen - 1], g = ease(clamp(S.away / 9)) * 0.86, p = w.getPointAt(clamp(g + 0.04)), d = w.getTangentAt(clamp(g + 0.04)), e = w.getPointAt(Math.max(0, g - 0.07)); b.set(-d.z, 0, d.x).normalize().multiplyScalar(0.9); o.look.copy(p).addScaledVector(d, 6); o.eye.copy(e).addScaledVector(w.getTangentAt(Math.max(0, g - 0.07)), -3.2).add(b).add(a.set(0, 1.5, 0)); o.fov = 58; }
    else { put(o, [lerp(-1.2, 1.2, clamp(t / 14)) * sway, 2.4, 20.5 * n ** 0.9, 0, 2.5, -6]); o.fov = 52; }
  }
  if (name === 'whole') { const w = -0.3 + t * 0.018 * sway; put(o, [Math.sin(w) * 21 * n ** 0.95, 14, Math.cos(w) * 21 * n ** 0.95, 0, -0.4, 0]); }
  if (name === 'lull') put(o, [0, 0, 13 * n ** 0.6, 0, 0, 0]);
}

// ---- going from stop to stop -----------------------------------------------------------------------------------------------------
const shapeOf = { garden: 'point', lull: 'point' };
function goTo(i, { quick = false } = {}) {
  i = clamp(i, 0, STOPS.length - 1); const was = id(); S.from = { eye: eye.position.clone(), quat: eye.quaternion.clone(), fov: eye.fov };
  S.i = i; S.t = 0; S.grown = 0; S.hold = false; S.touched = 0; S.dragged = 0; S.away = 0; S.breath = 0; S.breaths = 0; S.turnX = S.turnY = 0; S.last = false; if (id() !== 'whole' && id() !== 'lull') S.chosen = 0; L.uChoose.value = 0;
  const name = id(), shape = shapeOf[name] ?? name, next = STOPS[i - 1]?.id === was; S.blend = S.calm || quick || !next || name === 'garden' ? 1 : 0; S.over = name === 'paths' || name === 'time' ? 3.4 : 2.9;
  if (S.blend === 1 && S.flying) S.fade = 1;
  lights.become(shape, S.blend === 1 ? 0.01 : name === 'lull' ? 2.0 : 2.7); if (shape === 'line') lights.box.set(0.004, 1, 1); if (shape === 'sheet') lights.box.set(1, 1, 0); if (shape === 'space') lights.box.set(1, 0, 1);
  if (S.calm && GROWS[name]) S.grown = 0; sound.at(name); if (name === 'lull') keep({ flown: true }); paintStop();
}
function next() { if (S.i < STOPS.length - 1) goTo(S.i + 1); }
/** Somebody has answered the stop. */
function answered(step = 4) { if (!S.touched) { S.touched = S.t || 0.01; sound.note(step, 0.34); paintWords(); } }

// ---- each moment -----------------------------------------------------------------------------------------------------------------
let pluck = 0, ripple = 0, beat = 0;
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
  if (name === 'sheet' && S.grown >= 0.95 && run && !S.calm) { ripple += dt; if (ripple > 2.6) { ripple = 0; lights.ripple(Math.sin(S.T * 0.9) * 9, Math.cos(S.T * 1.3) * 6); } }
  // time runs, and can be wound
  S.wind += ((name === 'time' ? (S.hold ? 0.15 : 0.62) : 0.8) + S.dragged) * (S.calm ? 0.35 : 1) * d; S.dragged *= Math.exp(-dt * (S.hold ? 5 : 1.5)); L.uWind.value = S.wind;
  // breath
  if (name === 'whole') { const auto = !S.touched && S.t > 9 && !S.calm, want = S.hold || (auto && Math.sin((S.t - 9) * 0.62) > 0) ? 1 : 0; S.breath += (want - S.breath) * (1 - Math.exp(-d * 0.75)); const s = lerp(1, 0.56, ease(S.breath)); lights.box.set(s, lerp(1, 2.2, S.breath), s); L.uLight.value = lerp(0.8, 1.15, S.breath); } else L.uLight.value = lerp(L.uLight.value, 1, 1 - Math.exp(-dt * 2));
  if (name === 'paths') { if (S.chosen) S.away += d; L.uChosen.value = S.chosen; L.uChoose.value = lerp(L.uChoose.value, S.chosen ? 1 : 0, 1 - Math.exp(-dt * 2.2)); if (!S.chosen && run && !S.calm && S.t > 15) choose(1, true); }
  lights.tick(d);

  // ---- the eye
  A.fov = 46; wish(name, S.t, A); S.blend = Math.min(1, S.blend + d / S.over); const k = ease(S.blend);
  if (name === 'space' || name === 'time') { const w = S.turnX * (name === 'space' ? 1 : 0); S.yaw = lerp(S.yaw, w, 1 - Math.exp(-dt * 6)); S.pitch = lerp(S.pitch, name === 'space' ? S.turnY : 0, 1 - Math.exp(-dt * 6)); } else { S.yaw = lerp(S.yaw, 0, 1 - Math.exp(-dt * 2)); S.pitch = lerp(S.pitch, 0, 1 - Math.exp(-dt * 2)); }
  lights.group.rotation.set(S.pitch, S.yaw + (name === 'space' && !S.calm ? Math.sin(S.T * 0.2) * 0.08 : 0), 0);
  if (name === 'garden') { const w = S.turnX; a.set(0, -R, 0); A.eye.sub(a).applyAxisAngle(b.set(0, 1, 0), -w * ease((S.t - 2) / 2)).add(a); }
  eye.position.copy(A.eye); eye.up.copy(A.up); eye.lookAt(A.look); eye.fov = A.fov;
  if (k < 1 && S.from) { b.copy(A.eye); eye.position.lerpVectors(S.from.eye, b, k); if (name === 'point') eye.position.lerpVectors(S.from.eye, b, ease(S.blend ** 0.7)); q.copy(eye.quaternion); eye.quaternion.slerpQuaternions(S.from.quat, q, k); eye.fov = lerp(S.from.fov, A.fov, k); }
  if (!S.calm) { eye.translateX(mouse.sx * 0.35 * (name === 'garden' ? 1.5 : 1)); eye.translateY(mouse.sy * 0.2); }
  const fast = S.calm ? 0 : Math.sin(Math.PI * clamp(S.blend)) * (S.blend < 1 ? 1 : 0) + (name === 'paths' && S.chosen ? 0.75 * Math.sin(Math.PI * clamp(S.away / 9)) : 0) + (name === 'lull' ? 0.5 * ease((S.t - 1) / 2) * (1 - ease((S.t - 9) / 3)) : 0); S.speed = lerp(S.speed, run ? fast : 0.05, 1 - Math.exp(-dt * 3)); sound.speed(S.speed);
  eye.fov += S.speed * 4;
  // what goes by
  sky.m.position.copy(eye.position); sky.u.uShow.value = name === 'lull' ? 1 - ease((S.t - 1.9) / 1.0) : 1; dust.m.position.copy(eye.position); dust.m.quaternion.copy(eye.quaternion); dust.u.uRun.value = (dust.u.uRun.value + 80 * S.speed ** 1.4 * d) % 90; dust.u.uLong.value = 0.05 + 5 * S.speed ** 1.5; dust.u.uShow.value = S.calm || name === 'garden' ? 0 : 0.5 * S.speed; dust.m.visible = dust.u.uShow.value > 0.01;

  // ---- the Garden, and how it becomes one light
  const gone = name === 'point' ? ease(S.blend === 1 && S.calm ? 1 : S.t / 2.7) : 0, near = name === 'garden'; planet.group.visible = near || gone < 1 && name === 'point'; planet.group.scale.setScalar(Math.max(0.0001, (1 - gone) ** 1.6)); planet.group.position.y = -R * planet.group.scale.x; planet.u.uShow.value = S.flying ? 1 : 0;
  here.visible = (name === 'point' && gone > 0.85) || (name === 'line' && L.uK.value < 0.9) || (name === 'lull' && S.t > 1.2 && S.t < 2.6); here.quaternion.copy(eye.quaternion); here.scale.setScalar(name === 'point' ? ease((gone - 0.85) / 0.15) * (1 + 0.5 * Math.exp(-(S.touched ? S.t - S.touched : 9) * 2.5)) : name === 'lull' ? ease((S.t - 1.2) / 0.8) : 1 - ease(L.uK.value / 0.9));
  lights.group.visible = !near && !(name === 'lull' && S.t > 2.4); if (name === 'point') L.uGainB.value = L.uGainA.value = 0.03 * ease((gone - 0.7) / 0.3);
  const c = name === 'time' ? ease((S.t - 1.5) / 1.5) : 0; if (name !== 'time') S.clockGone = Math.max(0, (S.clockGone ?? 0) - dt * 2); else S.clockGone = c; clock.visible = S.clockGone > 0.01; clock.scale.setScalar(Math.max(0.001, S.clockGone)); clock.children.forEach((m, i) => { if (!i) { m.quaternion.copy(eye.quaternion); return; } planetAt(i - 1, S.wind, m.position); m.quaternion.copy(eye.quaternion); });
  for (const r of rings) { r.userData.age += d; const g = r.userData.age / 3.2; r.visible = g > 0 && g < 1 && !near; if (r.visible) { r.scale.setScalar(0.3 + 11 * ease(g) ** 0.8); r.quaternion.copy(eye.quaternion); r.material.uniforms.uC.value = 0.8 * (1 - g) ** 1.5; } }
  if (name === 'point' && run && !S.calm) { beat += dt; if (beat > 3) { beat = 0; ring(); } }

  // ---- the film: Lull comes out of the dark in black and white, and its colours come in as you land
  const P = picture.u, f = films.lull; let plate = 0; if (name === 'lull') { picture.plate(f.ok && !S.calm ? f.t : f.still, f.aspect); const t = S.calm ? 99 : S.t - 1.7; roll(f, t, t > 0); plate = S.calm ? 1 : ease((S.t - 1.9) / 1.0); } else if (!f.v.paused && !f.priming) f.v.pause();
  if (name === 'whole' && S.t > 2 && f.v.preload !== 'auto') { f.v.preload = 'auto'; f.v.load(); }
  P.uPlate.value = plate; P.uColour.value = name === 'lull' ? (S.calm ? ease((S.t - 1) / 2.5) : ease((S.t - 8.6) / 3.2)) : 0; picture.drift[0] = mouse.sx * 0.008 * (S.calm ? 0 : 1); picture.drift[1] = mouse.sy * 0.006 * (S.calm ? 0 : 1);
  P.uFlash.value = name === 'lull' && !S.calm ? 0.55 * Math.exp(-(((S.t - 2.0) / 0.3) ** 2)) : 0; S.fade = Math.max(0, S.fade - dt / 1.1); P.uFade.value = S.flying ? ease(S.fade) : 0;

  // the words keep their side, and the picture the rest
  const give = name === 'lull' ? 0 : 1, sudden = (S.blend === 1 && S.fade > 0.5) || !S.flying; S.give = sudden ? give : lerp(S.give ?? 1, give, 1 - Math.exp(-dt * 1.6)); const gx = aside() / 2 * S.give * (S.flying ? 1 : 0), gy = upright() ? innerHeight * 0.17 * S.give : 0; if (gx + gy > 0.5) eye.setViewOffset(innerWidth, innerHeight, gx, gy, innerWidth, innerHeight); else eye.clearViewOffset(); eye.updateProjectionMatrix();
  label(name);
  // ---- and on
  if (!run) return; if (S.t < 0.1) return; const end = ends(name); if (name !== 'lull' && !S.calm && S.t > end) next(); if (name === 'lull' && !S.landed && S.t > (S.calm ? 1.5 : 12.4)) { S.landed = true; paintEnd(true); }
  dial.style.setProperty('--k', String(S.calm ? 1 : clamp(S.t / end)));
  pluck = Math.max(0, pluck - dt);
}
/** When a stop lets go by itself: a good while, and never straight after somebody has begun to play with it. */
function ends(name) { let e = STOPS[S.i].seconds; if (GROWS[name]) e = Math.max(e, S.grown < 1 ? S.t + 1 : (S.fullAt ?? 0) + 7.5); if (name === 'paths' && S.chosen) e = S.t + 9 - S.away; if (S.used && name !== 'paths') e = Math.max(e, Math.min(S.used + 4.5, STOPS[S.i].seconds + 25)); return e; }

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
  if (on && name === 'paths' && !S.chosen && e) { const x = (e.clientX / innerWidth) * 2 - 1; if (S.t > 2.5 && e.clientY < innerHeight * 0.62) choose(x < -0.14 - aside() / innerWidth ? 1 : x > 0.16 - aside() / innerWidth ? 3 : 2); }
  if (name === 'whole') { if (on) { answered(0); sound.note(0, 0.26, 4); } else if (S.breath > 0.3) { S.breaths++; sound.note(7, 0.22, 4); } S.used = S.t + (on ? 8 : 3); }
}
function choose(n, by = false) { if (S.chosen || id() !== 'paths') return; S.chosen = n; S.away = 0; if (!by) S.touched = S.t; sound.note(2 + n * 2, 0.4, 3); S.from = { eye: eye.position.clone(), quat: eye.quaternion.clone(), fov: eye.fov }; S.blend = S.calm ? 1 : 0; S.over = 2.6; paintWords(); }

// ---- the page --------------------------------------------------------------------------------------------------------------------
const icon = (d) => h('span.cr-i', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${d}</svg>` });
const kind = h('p.cr-kind'), name$ = h('h2', { tabindex: '-1' }), say = h('p.cr-say'), note = h('p.cr-note'), touch = h('button.cr-touch', { type: 'button' }), boughs = h('div.cr-boughs', { role: 'group', 'aria-label': 'Choose a path' }, BOUGHS.map((t, i) => h('button.cr-bough', { type: 'button', onclick: () => choose(i + 1) }, t))), hands = h('div.cr-hands', h('p.cr-tag', 'Try it'), touch, boughs);
const card = h('section.cr-card', { 'aria-live': 'polite', hidden: true }, h('div.cr-words', name$, kind, say, note), hands);
for (const [ev, on] of [['pointerdown', true], ['pointerup', false], ['pointerleave', false], ['pointercancel', false]]) touch.addEventListener(ev, () => { if (on || S.hold) press(on); });
touch.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); e.stopPropagation(); press(true); if (id() === 'time') { S.dragged = 4; answered(5); } if (id() === 'space' && S.grown > 0.9) S.turnX += 0.6; if (id() === 'garden') { S.turnX = clamp(S.turnX + 0.3, -0.9, 0.9); answered(2); } } }); touch.addEventListener('keyup', () => press(false));
const dots = STOPS.map((s, i) => h('button.cr-dot', { type: 'button', 'aria-label': s.name, title: s.name, onclick: () => { S.landed = false; paintEnd(false); goTo(i, { quick: true }); } }, h('i')));
const holdB = h('button.cr-round', { type: 'button', onclick: () => hold(!S.held) }), nextB = h('button.cr-round.next', { type: 'button', 'aria-label': 'Next stop', title: 'Next stop', onclick: () => next() }, icon('<path d="M9 5l7 7-7 7"/>'));
const dial = h('nav.cr-dial', { 'aria-label': 'The crossing', hidden: true }, h('div.cr-dots', dots), holdB, nextB);
const mark = h('div.cr-mark', { 'aria-hidden': 'true', hidden: true }, h('i'), h('span')), markAt = V();
/** A name with a thin line to what it names. */
function label(name) {
  const t = S.t; let text = '', k = 0; if (name === 'garden' && !S.calm) { text = 'You are here'; markAt.set(0, 0, 0); k = ease((t - 5) / 1) * (1 - ease((t - 14) / 0.8)); } if (name === 'point' && S.touched) { text = 'Here'; markAt.set(0, 0, 0); k = ease((t - S.touched) / 0.5); } if (name === 'time' && t > 3) { text = 'The Sun, now'; markAt.set(0, 0, 0); k = ease((t - 3) / 1); }
  mark.hidden = k < 0.01 || !S.flying; if (mark.hidden) return; eye.updateMatrixWorld(); markAt.project(eye); mark.style.transform = `translate(${((markAt.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - markAt.y) / 2 * innerHeight).toFixed(1)}px)`; mark.classList.toggle('left', (markAt.x + 1) / 2 * innerWidth > innerWidth - aside() - 210); mark.style.opacity = k.toFixed(2); if (mark.lastChild.textContent !== text) mark.lastChild.textContent = text;
}
const soundB = h('button.gbtn.quiet.cr-sound', { type: 'button', 'aria-label': 'Sound', onclick: () => { sound.set(!sound.on); paintSound(); } }); function paintSound() { soundB.setAttribute('aria-pressed', String(sound.on)); soundB.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/>${sound.on ? '<path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>' : '<path d="M16 10l5 5m0-5-5 5"/>'}</svg>`; } paintSound();
const circle = query.get('circle'), LULL = `./lull.html?via=crossing${circle ? `&circle=${encodeURIComponent(circle)}` : ''}`,      // (friends who set out together arrive together)
  landed = h('div.cr-end', { hidden: true }), skip = link('Skip', LULL), there = link('Go straight to Lull', LULL); $('actions').append(soundB, skip);
const begin = (calm) => { S.calm = calm; sound.begin(); S.flying = true; document.body.classList.add('flying'); title.classList.add('gone'); setTimeout(() => (title.hidden = true), 900); card.hidden = dial.hidden = false; goTo(0, { quick: true }); quietFocus(name$); const f = films.lull; if (!calm) { f.priming = true; f.v.play().then(() => f.v.pause()).catch(() => {}).finally(() => { f.priming = false; }); } };
const go = button('Begin', () => begin(false), still ? 'quiet' : 'big'), soft = button('A calmer way', () => begin(true), still ? 'big' : 'quiet');
const title = h('section.cr-title', { 'aria-labelledby': 'cr-name' }, h('h1', { id: 'cr-name' }, TITLE.name), h('p.cr-lead', TITLE.lead), h('div.cr-row', ...(still ? [soft, go] : [go, soft]), kept.flown ? there : null), h('p.cr-fine', TITLE.long, h('br'), TITLE.calm));
document.body.append(mark, title, card, dial, landed);
function paintWords() {
  const s = STOPS[S.i], full = GROWS[s.id] ? S.grown >= 1 : !!S.touched; let words = s.touch; if (s.then && full) words = s.then; if (s.id === 'paths' && S.chosen) words = null;
  touch.hidden = !words || s.id === 'paths'; touch.textContent = words ?? ''; touch.classList.toggle('told', !!(s.then && full)); hands.hidden = !words && s.id !== 'paths' || (s.id === 'paths' && !!S.chosen); boughs.hidden = s.id !== 'paths' || !!S.chosen;
}
function paintStop() {
  const s = STOPS[S.i]; S.used = 0; S.fullAt = 0; S.landed = false; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); card.dataset.stop = s.id; document.body.classList.toggle('open', s.id === 'lull'); kind.textContent = s.kind; name$.textContent = s.count ? `${s.count}D: ${s.name}` : s.name; say.textContent = s.say; note.textContent = s.note ?? ''; note.hidden = !s.note; paintWords(); landed.hidden = true;
  dots.forEach((d, i) => { if (i === S.i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); d.classList.toggle('past', i < S.i); }); nextB.hidden = S.i === STOPS.length - 1; paintHold();
}
function paintHold() { holdB.hidden = S.calm; holdB.setAttribute('aria-label', S.held ? 'Carry on' : 'Pause'); holdB.title = S.held ? 'Carry on' : 'Pause'; holdB.replaceChildren(icon(S.held ? '<path d="M8 5l11 7-11 7z"/>' : '<path d="M9 5v14M15 5v14"/>')); }
function hold(v) { S.held = v; sound.pause(v); if (v) for (const f of Object.values(films)) f.v.pause(); paintHold(); }
function paintEnd(on) { landed.hidden = !on; if (on) landed.querySelector('a')?.focus({ preventScroll: true }); }
// (Lull may not be there yet: then the way on is the Observatory, which is where this door stands)
(async () => { let ok = false; try { ok = (await fetch('./lull.html', { method: 'HEAD' })).ok; } catch {} const on = ok ? link('Step out onto Lull', LULL, 'big') : link('Back to the Star Observatory', './observatory.html', 'big'); on.addEventListener('click', () => sound.end(0.8)); if (!ok) { skip.href = './observatory.html'; there.remove(); } landed.append(on, button('Once more', () => { S.landed = false; goTo(0, { quick: true }); }, 'quiet')); })();
addEventListener('keydown', (e) => { if (!S.flying || e.target.closest?.('a,button,dialog') && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') goTo(S.i - 1, { quick: true }); else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) press(true); } else if (e.key === 'p' || e.key === 'P') hold(!S.held); });
addEventListener('keyup', (e) => { if (e.key === ' ' && S.hold) press(false); });
let wheelAt = 0; addEventListener('wheel', (e) => { if (!S.flying || Math.abs(e.deltaY) < 20 || performance.now() - wheelAt < 1400 || e.target.closest?.('dialog')) return; wheelAt = performance.now(); if (e.deltaY > 0) next(); else if (S.i) goTo(S.i - 1, { quick: true }); }, { passive: true });
let hid = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = S.held; if (S.flying) hold(true); } else if (S.flying && !hid) hold(false); });

// ---- drawing ---------------------------------------------------------------------------------------------------------------------
function resize() { const w = innerWidth, hh = innerHeight; renderer.setPixelRatio(shot ? Number(query.get('dpr')) || 1 : graphics.sharp(w, hh)); renderer.setSize(w, hh, false); eye.aspect = w / hh; L.uDpr.value = renderer.getPixelRatio(); L.uSize.value.set(renderer.domElement.width, renderer.domElement.height); L.uPx.value = renderer.domElement.height / (2 * Math.tan(23 * Math.PI / 180)); }
function draw() { picture.render(space, eye); }
addEventListener('resize', resize); resize();
await stage(0.92, 'Nearly there'); goTo(0); tick(0.016); dust.m.visible = clock.visible = here.visible = true; for (const m of [...lights.group.children, ...rings]) m.visible = true; await picture.ready(space, eye).catch(() => {}); graphics.begin(renderer, resize);
document.body.classList.add('ready'); await stage(1, 'Ready'); $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 1000); if (!shot) quietFocus(still ? soft : go);
let was = 0; if (!shot) renderer.setAnimationLoop((t) => { graphics.tick(t); const dt = was ? Math.min(0.05, (t - was) / 1000) : 0.016; was = t; if (graphics.paused) return; tick(dt); draw(); });
window.__cross = { S, tick, draw, goTo, begin, choose, press, lights, films, picture, eye, mouse, INDEX, seek: async (name, t) => { const f = films[name]; await f.ready; await new Promise((d) => { f.v.onseeked = d; f.v.currentTime = t; }); f.t.needsUpdate = true; } }; window.__shotReady = true;
