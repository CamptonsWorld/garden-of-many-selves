// Who lives round the Tree of Self, and how they have dressed it: fairies on trails of light, deer, hares, squirrels and
// an owl, flags strung from pole to pole, two banners by the door, and toadstools in rings. The creatures are the Garden's own
// (garden/wild.js) in the island's light. Nothing here stands on a path (`free`), and nothing keeps notes: with
// reduced motion the clock stands still, and so do they.
import * as THREE from '../../vendor/three/three.module.js';
import { COAT_FRAGMENT, COAT_VERTEX, FLIGHT, hopAt, loadFairies, loadWild, stir } from '../garden/wild.js';
import { clamp, ease, lerp, mergeGeometries, rng, TAU, time, turned, V } from '../places/kit.js';
import { lanternHead, Pile, stuffs } from './made.js';
import { paint } from './light.js';
import { at, PATHS, PLACES } from './plan.js';
import { ADD, FACE, QUAD, swarm } from './swarm.js';

const [X, Z] = at(...PLACES.self.pin), Y = PLACES.self.y;
const CLOTH = ['#8c3358', '#efc868', '#6f9a4c', '#a98fdc', '#e08aa6', '#fbf3e2'], HUES = ['#ffe08a', '#ffb0d6', '#b7a0ff', '#9cf0c4', '#ffeec0'];

// ---- fairies: herself up close, a light far off, and where she has just been ------------------------------------------------------
async function fairies(land, many, long, light) {
  const r = rng(261), list = [], who = [], c = new THREE.Color();
  for (let i = 0; i < many; i++) {
    // (two in five keep to the walk up to the door; the others go round the Tree, never through it)
    const walk = i % 5 < 2, home = walk ? [X + r.in(-1, 1), Z + r.in(11, 21)] : [X, Z], r1 = walk ? r.in(0.6, 1.6) : r.in(0.8, 3), r0 = walk ? r.in(2.2, 3.6) : r.in(5.4, 12) + r1, w = r() < 0.5 ? -1 : 1;
    let floor = -9; for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; for (const q of [r0 - r1, r0 + r1]) floor = Math.max(floor, land.heightAt(home[0] + Math.sin(a) * q, home[1] + Math.cos(a) * q)); }
    const h1 = r.in(0.3, 0.9), way = [r() * TAU, w * (walk ? r.in(0.35, 0.7) : r.in(0.14, 0.32)), r0, r1], rise = [r.in(0.5, 1.2), h1, r.in(0.6, 1.4), r() * TAU], from = [home[0], floor + h1 + (walk ? r.in(1, 2.6) : r.in(1, 7)), home[1]];
    c.set(HUES[i % HUES.length]);
    who.push({ from, way, rise, colour: c.clone() });
    for (let k = 0; k <= long; k++) list.push([[...from, k / long], way, rise, [c.r, c.g, c.b, i * 1.7]]);
  }
  const lights = swarm(['from', 'way', 'rise', 'tone'], list, QUAD, paint({ ...ADD, vertex: `attribute vec4 from, way, rise, tone; varying vec2 vQ; varying vec3 vP, vC; varying vec2 vW; varying float vK;
    ${FLIGHT}
    void main() { ${FACE} float k = from.w; vec3 p = flight(from, way, rise, uTime - k * 1.3); float far = distance(p, uEye), size = k == 0.0 ? mix(0.62, 0.34, smoothstep(14.0, 32.0, far)) : 0.1 * (1.0 - k * 0.75); size *= 1.0 + smoothstep(8.0, 60.0, far) * 1.8;
      vQ = position.xy * 2.0; vC = tone.rgb; vW = vec2(k == 0.0 ? smoothstep(14.0, 32.0, far) : 0.0, sin(uTime * 31.0 + tone.w)); vK = (k == 0.0 ? mix(0.07, 1.0, smoothstep(14.0, 32.0, far)) : pow(1.0 - k, 1.4) * 0.95) * (1.0 - smoothstep(60.0, 85.0, far)) * smoothstep(0.4, 1.2, far);
      vP = p + (right * position.x + up * position.y) * size * step(0.001, vK) * 2.0; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec2 vQ; varying vec3 vP, vC; varying vec2 vW; varying float vK;
    void main() { float r = length(vQ); if (r > 1.0) discard; float k = pow(1.0 - r, 2.6) * 0.75 + exp(-r * r * 60.0) * 2.2; vec3 c = vC * k;
      if (vW.x > 0.01) { vec2 q = vec2(abs(vQ.x) / (0.72 + 0.28 * vW.y), vQ.y); vec2 a = (q - vec2(0.2, 0.17)) * mat2(0.78, 0.62, -0.62, 0.78), b = (q - vec2(0.15, -0.13)) * mat2(0.8, -0.6, 0.6, 0.8);
        float wing = max(smoothstep(1.0, 0.6, length(a / vec2(0.26, 0.11))), smoothstep(1.0, 0.6, length(b / vec2(0.18, 0.085)))); c += mix(vC, vec3(1.0), 0.45) * wing * 0.8 * vW.x; }
      gl_FragColor = vec4(c * vK * (0.55 + 0.45 * uLamps), 1.0); }` }));
  const g = new THREE.Group(); g.add(lights); await loadFairies(who, { size: 1.7, sight: 34, light }).then((f) => g.add(f), (e) => console.warn('The fairies stay lights for now.', e));
  return g;
}

// ---- cloth: strung flags and banners. `sway`: how freely each corner moves ---------------------------------------------------------
class Cloth {
  p = []; c = []; s = []; tint = new THREE.Color();
  tri(a, b, d, colour, sway) { this.tint.set(colour); [a, b, d].forEach((q, i) => { this.p.push(...q); this.c.push(this.tint.r, this.tint.g, this.tint.b); this.s.push(sway[i]); }); }
  mesh() {
    const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', this.p, 3], ['color', this.c, 3], ['sway', this.s, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, paint({ side: THREE.DoubleSide, vertex: `attribute vec3 color; attribute float sway; varying vec3 vP, vN, vC; void main() { vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; p += wind(p * 0.6, sway); vP = p; vN = normal; vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragment: 'varying vec3 vP, vN, vC; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(air(lit(vC, n, vP, 1.0, vec3(0.0), 0.55, 0.0), vP), 1.0); }' }));
    m.receiveShadow = true; m.name = 'cloth';
    return m;
  }
}

/** The creatures' coat in the island's light, its down catching the sun at the edges. */
const coat = ({ tint, fine }) => paint({ side: THREE.DoubleSide, uniforms: { uTint: { value: tint }, uFine: { value: fine } }, vertex: `${COAT_VERTEX}
    #include <skinning_pars_vertex>
    varying vec3 vP, vN;
    void main() { coatOf(); vec3 objectNormal = normal, transformed = position;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `uniform vec3 uTint; uniform float uFine; ${COAT_FRAGMENT} varying vec3 vP, vN;
    void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = paintOf(uTint, uFine) * 1.2; float open = 0.45 + 0.55 * vKind.z, down = pow(1.0 - abs(dot(n, normalize(cameraPosition - vP))), 3.0) * vKind.w;
      gl_FragColor = vec4(air(lit(c, n, vP, open, vec3(0.0), 0.12 * vKind.w + 0.55 * down, vTone.a * 0.8) + c * uUpC * down * 0.4, vP), 1.0); }` });

/** `phone`: fewer of everything that moves. */
export async function create({ scene, land, stacks, plants, sharp = true, phone = false }) {
  const root = new THREE.Group(), r = rng(907), floor = (x, z) => land.heightAt(X + x, Z + z) - Y, pile = new Pile({ floor }), cloth = new Cloth();
  root.position.set(X, Y, Z);

  // ---- where there is room: off every path, clear of trunks, rocks and lamps ----------------------------------------------------------
  const lines = Object.values(PATHS).flatMap((l) => l.slice(1).map((q, i) => [at(...l[i]), at(...q)])).map((s) => s.map(([x, z]) => [x - X, z - Z])).filter((s) => s.some(([x, z]) => Math.hypot(x, z) < 45));
  const things = [];
  for (const g of plants.groups) { const wide = { tall: 1.2, crag: 2, boulder: 1.2, round: 1.1, lilac: 1.1, lamp: 0.4, step: 1.2 }[g.name] ?? (g.trunk ? g.trunk * 1.3 : 0); if (wide) for (let i = 0; i < g.n; i++) { const x = g.at[i * 4] - X, z = g.at[i * 4 + 2] - Z; if (Math.hypot(x, z) < 45) things.push([x, z, wide * g.at[i * 4 + 3]]); } }
  const free = (x, z, room) => things.every(([a, b, w]) => Math.hypot(a - x, b - z) > w + room) && lines.every(([[a, b], [c, d]]) => { const ex = c - a, ez = d - b, t = clamp(((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1)); return Math.hypot(a + ex * t - x, b + ez * t - z) > room + 1.35; });
  /** The nearest spot to (x, z) with that much room (taken, from then on), or null if there is none within `most` metres. */
  const spot = (x, z, room, most = 4) => { for (let q = 0; q <= most; q += 0.4) for (let k = 0; k < (q ? 14 : 1); k++) { const a = (k / 14) * TAU + q, u = x + Math.sin(a) * q, v = z + Math.cos(a) * q; if (free(u, v, room)) { things.push([u, v, room]); return [u, v]; } } return null; };

  // ---- poles, and flags between them ---------------------------------------------------------------------------------------------------
  const head = lanternHead();
  function pole([x, z], high, lamp = true) {
    const y = floor(x, z);
    pile.add('wood', new THREE.CylinderGeometry(0.045, 0.075, high + 0.4, 8).translate(0, high / 2 - 0.2, 0), { at: [x, y, z], color: '#e2b07c' });
    pile.add('shiny', new THREE.SphereGeometry(0.085, 12, 8), { at: [x, y + high + 0.05, z], color: '#d8a94c', solid: false });
    if (lamp) { const s = x < 0 ? 1 : -1; pile.add('plain', new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5).rotateZ(Math.PI / 2), { at: [x + s * 0.2, y + high - 0.45, z], color: '#2f2925', solid: false }).add('plain', head.clone(), { at: [x + s * 0.38, y + high - 0.45, z], scale: 0.9, solid: false }); }
    return V(x, y + high - 0.06, z);
  }
  let strung = 0;
  function flags(a, b, sag = 0.55) {
    const long = a.distanceTo(b), n = Math.max(4, Math.round(long / 0.42)), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
    pile.add('plain', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.008, 4), { color: '#4a3a2a', solid: false });
    for (let i = 0; i < n; i++) { const p = pts[i].clone().lerp(pts[i + 1], 0.12), q = pts[i].clone().lerp(pts[i + 1], 0.88), m = p.clone().lerp(q, 0.5); m.y -= 0.36; cloth.tri(p, q, m, CLOTH[(i + strung) % CLOTH.length], [0, 0, 0.09]); }
    strung += 2;
  }
  // down both sides of the walk to the door
  const walk = PATHS.roots.map(([a, b]) => { const [x, z] = at(a, b); return V(x - X, 0, z - Z); }).reverse(), along = new THREE.CatmullRomCurve3(walk);
  for (const s of [-1, 1]) {
    let last = null;
    for (const t of [0.2, 0.42, 0.64, 0.86]) {
      const p = along.getPointAt(t), w = along.getTangentAt(t), o = spot(p.x + w.z * s * 2.3, p.z - w.x * s * 2.3, 0.35, 2);
      if (!o) { last = null; continue; }
      const top = pole(o, 3.3); if (last) flags(last, top); last = top;
    }
  }
  // and round the back of the Tree, just beyond its roots
  { let last = null; for (let i = 0; i < 8; i++) { const a = lerp(0.95, TAU - 0.95, i / 7), o = spot(Math.sin(a) * 14, Math.cos(a) * 14, 0.4, 3); if (!o) { last = null; continue; } const top = pole(o, 3.7 + 0.3 * Math.sin(i * 1.7)); if (last && last.distanceTo(top) < 15) flags(last, top, 0.8); last = top; } }

  // ---- a banner either side of the door, with the Garden's mark: an arch and a light in it -----------------------------------------------
  let perch = null;
  for (const s of [-1, 1]) {
    const x = s * 3.1, z = 7.4, high = 4.7, top = pole([x, z], high, false), wide = 1.05, long = 2.7, x0 = s < 0 ? x - wide - 0.1 : x + 0.1, y0 = top.y - 0.18, hue = s < 0 ? '#7a2f52' : '#3f6238', gold = '#f0cd72';
    if (s > 0) perch = top;
    pile.add('wood', new THREE.CylinderGeometry(0.022, 0.022, wide + 0.3, 6).rotateZ(Math.PI / 2), { at: [x0 + wide / 2, y0 + 0.02, z], color: '#b98a5c', solid: false });
    const q = (u, v, lift = 0) => [x0 + u * wide, y0 - v * long, z + lift], sway = (v) => 0.16 * v * v, quad = (u0, v0, u1, v1, u2, v2, u3, v3, c, l) => { cloth.tri(q(u0, v0, l), q(u1, v1, l), q(u2, v2, l), c, [v0, v1, v2].map(sway)); cloth.tri(q(u0, v0, l), q(u2, v2, l), q(u3, v3, l), c, [v0, v2, v3].map(sway)); };
    const foot = (u) => 1 - 0.16 * (1 - Math.abs(u * 2 - 1));   // (a swallowtail)
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { const a = i / 6, b = (i + 1) / 6, c = j / 8, d = (j + 1) / 8; quad(a, c * foot(a), a, d * foot(a), b, d * foot(b), b, c * foot(b), hue, 0); }
    for (const l of [0.012, -0.012]) {
      for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6; quad(a, foot(a) - 0.045, a, foot(a) - 0.02, b, foot(b) - 0.02, b, foot(b) - 0.045, gold, l); }
      const ring = (t, k) => t < 0.25 ? [0.5 - k, lerp(0.56, 0.38, t * 4)] : t > 0.75 ? [0.5 + k, lerp(0.38, 0.56, (t - 0.75) * 4)] : (() => { const a = Math.PI * (1 - (t - 0.25) * 2); return [0.5 + Math.cos(a) * k, 0.38 - (Math.sin(a) * k * wide) / long]; })();
      for (let i = 0; i < 20; i++) quad(...ring(i / 20, 0.28), ...ring((i + 1) / 20, 0.28), ...ring((i + 1) / 20, 0.2), ...ring(i / 20, 0.2), gold, l);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, o = (t) => [0.5 + Math.cos(t) * 0.085, 0.44 + (Math.sin(t) * 0.085 * wide) / long]; cloth.tri(q(0.5, 0.44, l), q(...o(a), l), q(...o(b), l), '#ffe08a', [sway(0.44), sway(0.44), sway(0.44)]); }
    }
  }

  // ---- toadstools: two rings in the grass, and a few by the roots --------------------------------------------------------------------------
  const CAP = turned([[0.05, 0], [0.5, -0.03], [0.62, 0.04], [0.56, 0.24], [0.34, 0.42], [0, 0.5]], 18, 3), CAPS = ['#b8372c', '#b8372c', '#c9622f', '#8f6fc4', '#d9a840'];
  function toadstool(x, z, s) {
    const y = floor(x, z) - 0.02, high = s * r.in(0.8, 1.3), turn = [r.in(-0.12, 0.12), r() * TAU, r.in(-0.12, 0.12)];
    pile.add('plain', new THREE.CylinderGeometry(0.13 * s, 0.19 * s, high, 9).translate(0, high / 2, 0), { at: [x, y, z], turn, color: '#ece0c8', solid: false }).add('shiny', CAP.clone().scale(s, s, s).translate(0, high - 0.03 * s, 0), { at: [x, y, z], turn, color: r.pick(CAPS), solid: false });
    const dots = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 0.13 + 0.42 * Math.sqrt(i / 9), up = 0.5 * Math.sqrt(1 - (k / 0.64) ** 2); dots.push(new THREE.SphereGeometry(0.065 * s, 7, 5).scale(1, 0.6, 1).translate(Math.sin(a) * k * s, high - 0.03 * s + up * s, Math.cos(a) * k * s)); }
    pile.add('plain', mergeGeometries(dots), { at: [x, y, z], turn, color: '#fff6e4', solid: false });
  }
  for (const [x, z, q] of [[-7.5, 14.5, 1.25], [9, 12.5, 1.05], [-12, -9, 1.2]]) { const o = spot(x, z, q + 0.3, 5); if (o) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + r.in(-0.12, 0.12); toadstool(o[0] + Math.sin(a) * q, o[1] + Math.cos(a) * q, r.in(0.16, 0.34)); } }
  for (let i = 0; i < 9; i++) { const a = r.in(0.9, TAU - 0.9), q = r.in(9.5, 13.5), o = spot(Math.sin(a) * q, Math.cos(a) * q, 0.3, 1.5); if (o) toadstool(...o, r.in(0.35, 0.8)); }

  const built = pile.build(stuffs(stacks, { sharp })), dressing = new THREE.Group();
  dressing.add(built, cloth.mesh()); root.add(dressing);

  // ---- the animals -------------------------------------------------------------------------------------------------------------------------
  const make = await loadWild(['stag', 'doe', 'fawn', 'rabbit', 'squirrel', 'owl'], { coat, phone }).catch((e) => { console.warn('The creatures are hiding for now.', e); return null; }), herd = [];
  const keep = (kind, c, o) => { root.add(c.g); herd.push(Object.assign(c, { kind, p: r() * TAU, ...o })); };
  if (make) {
  for (const [x, z, fur, small] of [[-7, 14, 0xb89a7a], [6.5, 15, 0xe9e0d2], [-9, 20, 0x8f7558, 1], [14, 3, 0xb89a7a, 1], [-14, 5, 0xe9e0d2, 1]]) { if (small && phone) continue; const q = r.in(0.9, 1.5), o = spot(x, z, q + 0.2, 5); if (o) { const c = make('rabbit', { fur }); c.g.scale.setScalar(1.1); keep('rabbit', c, { home: o, r: q, speed: r.in(0.25, 0.45) }); } }
  { const o = spot(10.5, 14, 1.2, 11); if (o) { keep('deer', make('stag'), { home: o, yaw: -2.4 }); const f = spot(o[0] - 1.6, o[1] + 1.8, 0.6, 5); if (f) { const c = make('fawn'); c.g.scale.setScalar(0.64); keep('deer', c, { home: f, yaw: -1.7 }); } } }
  if (!phone) { const o = spot(-13, 15, 1.2, 11); if (o) keep('deer', make('doe'), { home: o, yaw: 2 }); }
  for (const [a, fur] of [[0.62, 0xb5582e], [-0.75, 0xb5582e], [2.4, 0x8a5a3c]].slice(0, phone ? 2 : 3)) {
    // (each keeps to a few metres just beyond the roots with nothing in its way)
    let best = null;
    for (let k = 0; k < 90 && !best; k++) { const q = 12.8 + (k % 6) * 0.7, m = a + Math.floor(k / 6) * 0.09 * Math.sign(a), wide = 3.4 / q; if ([-3, -2, -1, 0, 1, 2, 3].every((i) => free(Math.sin(m + (i / 6) * wide) * q, Math.cos(m + (i / 6) * wide) * q, 0.15))) best = { a: m, q, wide }; }
    if (best) { const c = make('squirrel', { fur }); c.g.scale.setScalar(1.15); keep('squirrel', c, best); things.push([Math.sin(best.a) * best.q, Math.cos(best.a) * best.q, 1.6]); }
  }
  if (perch) { const c = make('owl'); c.g.scale.setScalar(0.8); c.g.position.copy(perch).y += 0.19; keep('owl', c, { yaw: 0.35 }); c.g.rotation.y = 0.35; }
  }

  const lights = await fairies(land, phone ? 12 : 22, phone ? 9 : 16, phone);
  scene.add(root, lights);
  const eye = V();
  return {
    root, at: [X, Y, Z], herd, free,
    /** The poles, for the walker (solid.js). */
    solid: built.userData.solid,
    update(camera) {
      const t = time.value; eye.copy(camera.position).sub(root.position);
      const far = eye.length(); lights.visible = far < 85; dressing.visible = far < 150;
      for (const c of herd) {
        const [hx, hz] = c.home ?? [c.g.position.x, c.g.position.z], d = Math.hypot(eye.x - hx, eye.y, eye.z - hz);
        if (!(c.g.visible = d < (c.kind === 'deer' ? 60 : 38) * (phone ? 0.75 : 1))) continue;
        c.from(d);
        if (c.kind === 'rabbit') {
          // (a few hops round its patch, each from where the last one landed, then a sit)
          const HOPS = 5, long = 0.46, whole = HOPS * long + 4.5 + c.r * 2, n = t / whole + c.p, into = (n - Math.floor(n)) * whole, i = Math.floor(into / long), hop = i < HOPS ? into / long - i : null, step = 0.6 / c.r, a = c.p + (Math.floor(n) * HOPS + (hop === null ? HOPS : i + hopAt(hop))) * step, x = hx + Math.cos(a) * c.r, z = hz + Math.sin(a) * c.r;
          c.g.position.set(x, floor(x, z), z); c.g.rotation.y = -a; stir(c, t, { hop });
        } else if (c.kind === 'deer') {
          // (it grazes; when someone comes near it lifts its head to look at them)
          c.g.position.set(hx, floor(hx, hz), hz); c.g.rotation.y = c.yaw;
          const look = Math.atan2(eye.x - hx, eye.z - hz) - c.yaw; stir(c, t, { watch: ease((8 - d) / 4), look: Math.atan2(Math.sin(look), Math.cos(look)) });
        } else if (c.kind === 'squirrel') {
          // (a dash in quick bounds, then up on its haunches to look about)
          const n = t * 0.22 + c.p, k = Math.floor(n), end = (i) => (((i * 0.618) % 1) - 0.5) * c.wide, from = end(k), to = end(k + 1), many = Math.max(2, Math.round((Math.abs(to - from) * c.q) / 0.5)), go = ((n - k) / 0.22) / (many * 0.24), moving = go < 1, at = moving ? go * many : many, i = Math.floor(at), hop = moving ? at - i : null, a = c.a + lerp(from, to, moving ? (i + hopAt(hop)) / many : 1), x = Math.sin(a) * c.q, z = Math.cos(a) * c.q;
          c.g.position.set(x, floor(x, z), z); c.g.rotation.y = a + (to > from ? Math.PI / 2 : -Math.PI / 2); stir(c, t, { hop });
        } else stir(c, t);
      }
    },
  };
}
