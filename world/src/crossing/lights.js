// The dots of the Crossing, white on black: one crowd of sparks that is, in turn, a point, a line, a sheet, a room, the threads the planets
// draw through time, a tree of paths and a galaxy. They are always the same lights, so each picture grows out of the one before.
// Every shape also has lines laid along it, as thick on every screen. `at()` below says where a light is, for both.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, lerp, rng, TAU, V } from '../places/kit.js';

export const PLANETS = [[1.5, 0.62, 0.10], [2.15, 0.86, 0.16], [2.9, 0.75, 0.17], [3.7, 0.55, 0.13], [5.3, 0.80, 0.42], [6.9, 0.90, 0.35], [8.2, 0.70, 0.25], [9.4, 0.50, 0.24]];      // how far out, how bright, how big
export const LONG = 30, pace = (r) => 3.1 * r ** -1.5, START = PLANETS.map((_, i) => i * 2.4 + 0.7);
/** Where a planet is at a time: the same sum as in at(). */
export const planetAt = (i, t, out = V()) => { const r = PLANETS[i][0], a = START[i] + pace(r) * t; return out.set(Math.cos(a) * r, Math.sin(a) * r, 0); };

// p.xyz and p.w mean different things in each way of being:  0 a place in a box · 1 (radius, angle, how long ago, pace) · 2 a galaxy
const PLACE = /* glsl */ `
  uniform float uT, uWind, uFlat; uniform vec3 uRip[8];
  vec3 at(vec4 p, float mode, vec3 box) {
    if (mode < 0.5) { vec3 q = p.xyz * box; if (uFlat > 0.0) for (int i = 0; i < 8; i++) { float age = uT - uRip[i].z; if (age > 0.0 && age < 5.0) { float d = distance(q.xz, uRip[i].xy), w = d - age * 4.6; q.y += uFlat * 1.05 * sin(w * 2.1) * exp(-w * w * 0.16) * exp(-age * 0.75) * smoothstep(0.0, 0.25, age); } } return q; }
    if (mode < 1.5) { float a = p.y + p.w * (uWind - p.z * 7.0); return vec3(cos(a) * p.x, sin(a) * p.x, p.z * ${LONG.toFixed(1)}) * box; }
    float r = length(p.xz), a = atan(p.z, p.x) + uWind * 0.055 + uWind * 0.10 / (1.0 + r * 0.45); return vec3(cos(a) * r, p.y, sin(a) * r) * box;
  }`;
const ADD = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const grey = (v) => [v, v, v], GOLD = grey(0.9), ROSE = grey(0.8), LILAC = grey(0.55), TEAL = grey(0.8), WHITE = grey(1), BLUE = grey(0.6), GREEN = WHITE;
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---- the tree of paths -----------------------------------------------------------------------------------------------------------
/** Three great boughs going away from you, each parting again and again. Returns its twigs and, for each bough, a way to fly. */
function growTree() {
  const r = rng(41), twigs = [], ways = [];
  const grow = (from, dir, long, deep, id, main) => {
    const pts = [from.clone()], d = dir.clone(), at = from.clone(), n = 7, bend = V(r.in(-1, 1), r.in(-1, 1), 0).multiplyScalar(0.10);
    for (let i = 0; i < n; i++) { d.addScaledVector(bend, 1).add(V(r.in(-1, 1), r.in(-1, 1), 0).multiplyScalar(0.06)).normalize(); at.addScaledVector(d, long / n); pts.push(at.clone()); }
    twigs.push({ pts, id, deep }); main?.push(...pts.slice(main.length ? 1 : 0));
    if (deep >= 6) return;
    const many = deep < 2 ? 3 : r() < 0.5 ? 3 : 2, spin = r() * TAU, keep = Math.floor(r() * many);
    for (let k = 0; k < many; k++) { const a = spin + (k / many) * TAU, open = main && k === keep ? 0.16 : r.in(0.34, 0.62), side = V(Math.cos(a), Math.sin(a) * 0.8, 0), nd = d.clone().addScaledVector(side, open).normalize(); nd.z = Math.min(nd.z, -0.45); grow(at, nd.normalize(), long * r.in(0.68, 0.86), deep + 1, id, main && k === keep ? main : null); }
  };
  twigs.push({ pts: Array.from({ length: 8 }, (_, i) => V(0, 0, 9 - i)), id: 0, deep: 0 });
  [V(-0.82, 0.26, -1), V(0.06, 0.66, -1), V(0.86, 0.12, -1)].forEach((d, i) => { const w = [V(0, 0, 9), V(0, 0, 5.5)]; grow(V(0, 0, 2), d.normalize(), 9.5, 1, i + 1, w); ways.push(new THREE.CatmullRomCurve3(w, false, 'centripetal')); });
  return { twigs, ways };
}
const HUE = [WHITE, WHITE, WHITE, WHITE];

export function createLights({ count = 15000, pixel = 1 } = {}) {
  const r = rng(7), tree = growTree(), gauss = () => (r() + r() + r() - 1.5) * 1.15;
  // ---- the shapes: each fills (x, y, z, w), a colour and a size for every light ----
  const edge = (n, far) => Math.round(r() * n) / n * 2 * far - far;
  const SHAPES = {
    point: { mode: 0, gain: 0.03, make: (o) => { const s = 0.05 * Math.abs(gauss()); const a = r() * TAU, b = Math.acos(2 * r() - 1); o.p = [Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s, 0]; o.c = mix3(WHITE, GOLD, r()); o.s = r.in(0.10, 0.22); } },
    line: { mode: 0, gain: 0.5, make: (o) => { const x = r.in(-1, 1), loose = r() < 0.14 ? 0.35 : 0.025; o.p = [x * 15, gauss() * loose, gauss() * loose, 0]; o.c = mix3(x < 0 ? mix3(ROSE, GOLD, x + 1) : mix3(GOLD, TEAL, x), WHITE, r() * 0.35); o.s = r.in(0.04, 0.12); } },
    sheet: { mode: 0, gain: 0.55, make: (o) => { const along = r() < 0.5, x = along ? r.in(-15, 15) : edge(24, 15), z = along ? edge(18, 11) : r.in(-11, 11), j = r() < 0.08 ? 0.4 : 0.018; o.p = [x, gauss() * j, z, 0]; const k = Math.hypot(x / 15, z / 11); o.c = mix3(mix3(GOLD, ROSE, clamp(k * 1.1)), LILAC, clamp(k * 1.5 - 0.75)); o.s = r.in(0.035, 0.10) * (r() < 0.04 ? 2.4 : 1); } },
    space: { mode: 0, gain: 0.55, make: (o) => { const H = 5.6, n = 5, q = [edge(n, H), edge(n, H), edge(n, H)], a = Math.floor(r() * 3); if (r() > 0.16) q[a] = r.in(-H, H); const knot = r() < 0.2; if (knot) q[a] = edge(n, H); const j = knot ? 0.05 : 0.014; o.p = [q[0] + gauss() * j, q[1] + gauss() * j, q[2] + gauss() * j, 0]; o.c = mix3(mix3(TEAL, GOLD, clamp((q[1] + H) / (2 * H))), LILAC, clamp(Math.abs(q[0]) / H * 0.5)); o.s = knot ? r.in(0.08, 0.2) : r.in(0.03, 0.07); } },
    time: { mode: 1, gain: 0.6, make: (o) => { const k = r(); if (k < 0.14) { o.p = [Math.abs(gauss()) * 0.14, r() * TAU, r() ** 1.3, 0.4]; o.c = mix3(GOLD, WHITE, r()); o.s = r.in(0.05, 0.16); return; } const i = Math.floor(r() ** 0.85 * 8), ago = r() ** 1.5, loose = r() < 0.15 ? 0.14 : 0.022; o.p = [PLANETS[i][0] + gauss() * loose, START[i] + gauss() * loose * 0.3, ago, pace(PLANETS[i][0])]; o.c = mix3(WHITE, WHITE, 0.25 * (1 - ago)); o.c = o.c.map((v) => v * (1 - ago * 0.75) * 1.3); o.s = r.in(0.035, 0.10) * (1 + 0.7 * (1 - ago)); } },
    paths: { mode: 0, gain: 0.6, make: (o) => { let t; do t = tree.twigs[Math.floor(r() * tree.twigs.length)]; while (r() > 1.5 - t.deep * 0.19); const x = r() * (t.pts.length - 1), i = Math.min(t.pts.length - 2, Math.floor(x)), f = x - i, a = t.pts[i], b = t.pts[i + 1], j = (r() < 0.1 ? 0.25 : 0.02) * (1 + 0.3 * (6 - t.deep) / 3), tip = t.deep >= 6 && f > 0.5 && i === t.pts.length - 2; o.p = [lerp(a.x, b.x, f) + gauss() * j, lerp(a.y, b.y, f) + gauss() * j, lerp(a.z, b.z, f) + gauss() * j, t.id]; o.c = mix3(HUE[t.id], WHITE, r() * 0.4); o.s = tip ? r.in(0.16, 0.34) : r.in(0.03, 0.09) * (1 + 0.18 * (6 - t.deep)); } },
    whole: { mode: 2, gain: 0.9, make: (o) => { const core = r() < 0.2, d = core ? Math.abs(gauss()) * 1.5 : 1.1 + 12 * r() ** 0.8, arm = Math.floor(r() * 4), a = core ? r() * TAU : arm * TAU / 4 + Math.log(1 + d) * 2.5 + gauss() * (0.42 - d * 0.012) + (r() < 0.12 ? r() * TAU : 0); o.p = [Math.cos(a) * d, gauss() * (core ? 0.55 : 0.22 * (1.2 - d / 16)), Math.sin(a) * d, 0]; const k = d / 13; o.c = r() < 0.05 ? WHITE : mix3(mix3(WHITE, GOLD, clamp(k * 3)), mix3(ROSE, mix3(LILAC, BLUE, clamp(k * 1.6 - 0.6)), clamp(k * 1.8 - 0.3)), clamp(k * 2.2 - 0.25)); o.s = r.in(0.03, 0.11) * (r() < 0.03 ? 2.6 : 1); } },
  };
  const made = {}, build = (name) => { if (made[name]) return made[name]; const p = new Float32Array(count * 4), c = new Float32Array(count * 4), o = {}; for (let i = 0; i < count; i++) { SHAPES[name].make(o); p.set(o.p, i * 4); c.set(o.c, i * 4); c[i * 4 + 3] = o.s; } return (made[name] = { p: new THREE.BufferAttribute(p, 4), c: new THREE.BufferAttribute(c, 4) }); };
  // ---- the sparks ----
  const u = { uT: { value: 0 }, uWind: { value: 0 }, uFlat: { value: 0 }, uRip: { value: Array.from({ length: 8 }, () => V(0, 0, -99)) }, uK: { value: 1 }, uModeA: { value: 0 }, uModeB: { value: 0 }, uBoxA: { value: V(1, 1, 1) }, uBoxB: { value: V(1, 1, 1) }, uGainA: { value: 0 }, uGainB: { value: 0 }, uPx: { value: 800 }, uChosen: { value: 0 }, uChoose: { value: 0 }, uLight: { value: 1 }, uDpr: { value: 1 }, uRest: { value: 1 }, uSettled: { value: 0 }, uWide: { value: 1.7 }, uSize: { value: new THREE.Vector2(1280, 720) }, uSwirl: { value: 1 } };
  const geo = new THREE.BufferGeometry(), dice = new Float32Array(count); for (let i = 0; i < count; i++) dice[i] = r(); geo.setAttribute('dice', new THREE.BufferAttribute(dice, 1)); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const sparks = new THREE.Points(geo, new THREE.ShaderMaterial({ ...ADD, uniforms: u, vertexShader: /* glsl */ `
    attribute float dice; attribute vec4 pA, pB, cA, cB; uniform float uK, uModeA, uModeB, uGainA, uGainB, uPx, uChosen, uChoose, uLight, uSwirl; uniform vec3 uBoxA, uBoxB; uniform float uDpr, uRest, uSettled; varying vec3 vC; varying float vR; ${PLACE}
    void main() {
      float k = clamp(uK * 1.55 - dice * 0.55, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); float mid = k * (1.0 - k) * 4.0;
      vec3 a = at(pA, uModeA, uBoxA), b = at(pB, uModeB, uBoxB), p = mix(a, b, k);
      float s = sin(mid * 0.9 * uSwirl * (0.6 + dice)), c = cos(mid * 0.9 * uSwirl * (0.6 + dice)); p.xz = mix(p.xz, mat2(c, -s, s, c) * p.xz, mid); p += mid * uSwirl * 0.9 * vec3(sin(dice * 91.0 + uT), cos(dice * 57.0 + uT * 0.8), sin(dice * 33.0 - uT * 0.7));
      p += 0.012 * vec3(sin(uT * 1.3 + dice * 60.0), cos(uT * 1.1 + dice * 80.0), sin(uT * 0.9 + dice * 40.0));
      vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; float size = mix(cA.w, cB.w, k), px = size * uPx / max(-m.z, 0.1); float show = clamp(px * 0.62, 1.1 * uDpr, 4.2 * uDpr); gl_PointSize = show + 1.0; vR = show;
      float glint = 0.72 + 0.28 * sin(uT * (1.2 + 2.6 * dice) + dice * 50.0), mine = pB.w < 0.5 ? 1.0 : mix(1.0, abs(pB.w - uChosen) < 0.5 ? 1.7 : 0.10, uChoose * step(uModeB, 0.5));
      vC = mix(cA.rgb * uGainA, cB.rgb * uGainB * mine, k) * glint * uLight * mix(1.0, uRest, k * uSettled) * clamp(px / (1.6 * uDpr), 0.25, 1.0) * smoothstep(0.3, 1.6, -m.z); }`, fragmentShader: /* glsl */ `
    varying vec3 vC; varying float vR; void main() { float d = length(gl_PointCoord - 0.5) * (vR + 1.0), a = clamp(vR * 0.5 + 0.5 - d, 0.0, 1.0); if (a <= 0.0) discard; gl_FragColor = vec4(vC * a, 0.0); }` })); sparks.frustumCulled = false;
  // ---- the threads ----
  const threads = {};
  function threadsOf(name) {
    const p = [], c = [], seg = (a, b, ca, cb) => { p.push(...a, ...b); c.push(...ca, ...(cb ?? ca)); };
    if (name === 'line') { for (let i = -15; i < 15; i++) { const col = (x) => (x < 0 ? mix3(ROSE, GOLD, x / 15 + 1) : mix3(GOLD, TEAL, x / 15)); seg([i, 0, 0, 0], [i + 1, 0, 0, 0], col(i), col(i + 1)); } }
    if (name === 'sheet') { const col = (x, z) => { const k = Math.hypot(x / 15, z / 11); return mix3(mix3(GOLD, ROSE, clamp(k * 1.1)), LILAC, clamp(k * 1.5 - 0.75)).map((v) => v * (1.05 - k * 0.45)); }, X = 24, Z = 18, f = 96; for (let i = 0; i <= X; i++) for (let j = 0; j < f; j++) { const x = (i / X) * 30 - 15, a = (j / f) * 22 - 11, b = ((j + 1) / f) * 22 - 11; seg([x, 0, a, 0], [x, 0, b, 0], col(x, a), col(x, b)); } for (let i = 0; i <= Z; i++) for (let j = 0; j < f; j++) { const z = (i / Z) * 22 - 11, a = (j / f) * 30 - 15, b = ((j + 1) / f) * 30 - 15; seg([a, 0, z, 0], [b, 0, z, 0], col(a, z), col(b, z)); } }
    if (name === 'space') { const H = 5.6, n = 5, g = (i) => (i / n) * 2 * H - H, col = (x, y) => mix3(mix3(TEAL, GOLD, (y + H) / (2 * H)), LILAC, Math.abs(x) / H * 0.5); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const rim = (i % n === 0) && (j % n === 0) ? 1.3 : (i % n === 0) || (j % n === 0) ? 0.6 : 0.26, k = (c0) => c0.map((v) => v * rim); seg([-H, g(i), g(j), 0], [H, g(i), g(j), 0], k(col(0, g(i)))); seg([g(i), g(j), -H, 0], [g(i), g(j), H, 0], k(col(g(i), g(j)))); seg([g(i), -H, g(j), 0], [g(i), H, g(j), 0], k(col(g(i), -H)), k(col(g(i), H))); } }
    if (name === 'time') PLANETS.forEach(([R, h], i) => { const col = WHITE, n = 260; for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, f = (k) => col.map((v) => v * (1 - k) ** 1.2); seg([R, START[i], a, pace(R)], [R, START[i], b, pace(R)], f(a), f(b)); } });
    if (name === 'paths') for (const t of tree.twigs) for (let j = 0; j < t.pts.length - 1; j++) { const k = HUE[t.id].map((v) => v * (1.05 - t.deep * 0.11)); seg([...t.pts[j].toArray(), t.id], [...t.pts[j + 1].toArray(), t.id], k); }
    const n = p.length / 8, A = new Float32Array(n * 16), B = new Float32Array(n * 16), K = new Float32Array(n * 4), E = new Float32Array(n * 8), ix = [];
    for (let k = 0; k < n; k++) { for (let v = 0; v < 4; v++) { const e = v >> 1; for (let q = 0; q < 4; q++) { A[(k * 4 + v) * 4 + q] = p[k * 8 + q]; B[(k * 4 + v) * 4 + q] = p[k * 8 + 4 + q]; } K[k * 4 + v] = c[k * 6 + e * 3]; E[(k * 4 + v) * 2] = e; E[(k * 4 + v) * 2 + 1] = v & 1 ? 1 : -1; } ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('pA', new THREE.BufferAttribute(A, 4)); g.setAttribute('pB', new THREE.BufferAttribute(B, 4)); g.setAttribute('cB', new THREE.BufferAttribute(K, 1)); g.setAttribute('corner', new THREE.BufferAttribute(E, 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setIndex(ix);
    const own = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, blendEquation: THREE.MaxEquation, side: THREE.DoubleSide, uniforms: { ...u, uShow: own, uMode: { value: SHAPES[name].mode }, uBox: { value: V(1, 1, 1) } }, vertexShader: /* glsl */ `
      attribute vec4 pA, pB; attribute float cB; attribute vec2 corner; uniform float uMode, uShow, uChosen, uChoose, uLight, uWide, uDpr; uniform vec2 uSize; uniform vec3 uBox; varying float vC, vX; ${PLACE}
      void main() {
        vec4 a = modelViewMatrix * vec4(at(pA, uMode, uBox), 1.0), b = modelViewMatrix * vec4(at(pB, uMode, uBox), 1.0); float front = -0.15; if (a.z > front && b.z > front) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (a.z > front) a = mix(a, b, (a.z - front) / (a.z - b.z)); else if (b.z > front) b = mix(b, a, (b.z - front) / (b.z - a.z));
        vec4 p = projectionMatrix * a, q = projectionMatrix * b; vec2 d = (q.xy / q.w - p.xy / p.w) * uSize; float l = length(d); d = l > 0.0001 ? d / l : vec2(1.0, 0.0);
        float mine = pB.w < 0.5 || uMode > 0.5 ? 1.0 : mix(1.0, abs(pB.w - uChosen) < 0.5 ? 1.5 : 0.22, uChoose), wide = uWide * uDpr + 1.0; vec4 o = corner.x < 0.5 ? p : q; o.xy += vec2(-d.y, d.x) * corner.y * wide / uSize * o.w; gl_Position = o; vX = corner.y * wide * 0.5;
        vC = min(1.0, cB * mine) * uShow * uLight * smoothstep(0.3, 2.0, -(corner.x < 0.5 ? a.z : b.z)); }`, fragmentShader: 'varying float vC, vX; uniform float uWide, uDpr; void main() { gl_FragColor = vec4(vec3(vC * clamp(uWide * uDpr * 0.5 + 0.5 - abs(vX), 0.0, 1.0)), 0.0); }' })); m.frustumCulled = false; m.visible = false; m.userData = { show: own, box: m.material.uniforms.uBox.value }; group.add(m); return m;
  }
  const group = new THREE.Group(); group.add(sparks); for (const n of ['line', 'sheet', 'space', 'time', 'paths']) threads[n] = threadsOf(n);
  let now = 'point', rip = 0, rate = 1 / 2.6; const set = (n, s) => { geo.setAttribute('p' + s, build(n).p); geo.setAttribute('c' + s, build(n).c); u['uMode' + s].value = SHAPES[n].mode; u['uGain' + s].value = SHAPES[n].gain; }; set('point', 'A'); set('point', 'B'); for (const n of Object.keys(SHAPES)) build(n);
  return {
    group, u, ways: tree.ways, get shape() { return now; }, box: u.uBoxB.value,
    /** The lights become another shape, from wherever they are. */
    become(name, seconds = 2.6) { if (name === now) return; set(now, 'A'); u.uBoxA.value.copy(u.uBoxB.value); set(name, 'B'); u.uBoxB.value.set(1, 1, 1); u.uK.value = 0; now = name; rate = 1 / Math.max(0.01, seconds); },
    ripple(x, z) { u.uRip.value[rip = (rip + 1) % 8].set(x, z, u.uT.value); },
    tick(dt) { u.uT.value += dt; u.uK.value = Math.min(1, u.uK.value + dt * rate); const held = now in threads; u.uRest.value = held ? 0.16 : 1; u.uSettled.value = held ? clamp((u.uK.value - 0.6) / 0.4) : 0; for (const [n, m] of Object.entries(threads)) { const s = m.userData.show; s.value = clamp(s.value + (n === now && u.uK.value > 0.55 ? dt / 1.6 : -dt / 0.7)); m.visible = s.value > 0; if (n === now) m.userData.box.copy(u.uBoxB.value); } },
  };
}
