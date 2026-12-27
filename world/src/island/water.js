// The water inland: the places' own pools, the two streams, and everything that falls: into basins, over ledges, and off
// the cliff to the sea. Pools show what stands round them: one look all about, taken when you come near.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, rng, TAU, V } from '../places/kit.js';
import { GROUND } from './ground.js';
import { paint, U } from './light.js';
import { at, CREEK, SPRING } from './plan.js';
import { WATER } from './sea.js';

const lin = (c) => new THREE.Color(c);
const POOL = /* glsl */ `attribute vec3 deep, shallow; attribute vec4 way; attribute vec2 run; varying vec3 vP, vDeep, vShallow; varying vec4 vWay; varying vec2 vRun;
  void main() { vP = position; vDeep = deep; vShallow = shallow; vWay = way; vRun = run; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const poolPaint = (land, look) => paint({ transparent: true, uniforms: { ...land.uniforms, tRound: { value: look?.texture ?? null }, uAbout: { value: new THREE.Vector4() } }, defines: look ? { ROUND: 1 } : {}, vertex: POOL, fragment: /* glsl */ `
  varying vec3 vP, vDeep, vShallow; varying vec4 vWay; varying vec2 vRun; ${GROUND} ${WATER}
  #ifdef ROUND
    uniform samplerCube tRound; uniform vec4 uAbout;
  #endif
  void main() {
    vec3 v = cameraPosition - vP; float far = length(v); v /= far; vec2 p = vP.xz, q = p - vRun * uTime; float quick = clamp(length(vRun) * 1.4, 0.0, 1.0);
    float depth = vWay.z > 0.0 ? vWay.z : max(vP.y - groundAt(p), 0.0);
    vec3 n = ripple(q * 1.6, 0.075 * vWay.y + quick * 0.32, uTime * 0.8, far);
    // rings, where someone wades
    { vec2 d = p - uWalker.xz; float l = length(d); if (l < 3.0 && uWalker.w > 0.01) { float w = sin(l * 17.0 - uTime * 8.0) * exp(-l * 1.5) * uWalker.w * 0.4; n = normalize(n + vec3(d.x, 0.0, d.y) / max(l, 0.05) * w); } }
    float face = clamp(dot(n, v), 0.0, 1.0), fres = 0.03 + 0.97 * pow(1.0 - face, 5.0); fres = max(fres, 0.62 * vWay.x * vWay.x * vWay.x);
    vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.002; r = normalize(r); vec3 seen = skyBase(r);
    #ifdef ROUND
      { vec3 o = vP - uAbout.xyz; float b = dot(o, r), c = dot(o, o) - uAbout.w * uAbout.w; vec3 d = o + r * (-b + sqrt(max(b * b - c, 0.0))); seen = mix(seen, textureCube(tRound, d).rgb, smoothstep(1.2, 0.9, length(o.xz) / uAbout.w)); }
    #endif
    float murk = 1.0 - exp(-depth * 2.6); vec3 day = uUpC * 1.35 + uSunC * (0.3 * max(uSunDir.y, 0.0) * sunAt(vP, vec3(0.0, 1.0, 0.0)));
    vec3 body = mix(vShallow, vDeep, murk) * day; vec3 lamp = lampAt(p) * uLamps; body += vShallow * lamp * 0.4;
    vec3 c = mix(body, seen, clamp(fres, 0.0, 1.0));
    { vec3 h = normalize(uSunDir + v); c += uSunC * pow(max(dot(n, h), 0.0), 420.0) * 2.4 * sunAt(vP, vec3(0.0, 1.0, 0.0)); }
    // lamplight lying on it in long strokes
    c += lamp * pow(max(1.0 - abs(n.x) * 6.0, 0.0), 2.0) * 0.12;
    // white where it runs quick, and a thin lace at its edge
    float w1 = noise2(q * vec2(2.4, 2.4)), w2 = noise2(q * 6.1 + w1 * 2.0), foam = smoothstep(0.62, 0.86, w1 * 0.55 + w2 * 0.55) * quick * 0.8 + vWay.w * smoothstep(0.4, 0.7, w2 * 0.6 + w1 * 0.5); foam = max(foam, smoothstep(0.05, 0.012, depth) * smoothstep(0.45, 0.65, w2) * 0.5 * step(vWay.z, 0.0));
    c = mix(c, uUpC * 1.6 + uSunC * 0.4 + lamp * 0.4, clamp(foam, 0.0, 0.9));
    float a = clamp(mix(0.3, 0.96, murk) + fres + foam, 0.0, 1.0) * smoothstep(0.0, 0.03, depth);
    gl_FragColor = vec4(air(c, vP), a); }` });

/** Water that falls: streaks running down a bent sheet, thinning to threads and thickening to white where it lands. */
const FALL = () => paint({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertex: /* glsl */ `attribute vec2 down; attribute vec4 how; varying vec3 vP; varying vec2 vU; varying vec4 vH; void main() { vP = position; vU = down; vH = how; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `varying vec3 vP; varying vec2 vU; varying vec4 vH;
  void main() {
    // (down: across the sheet, and metres fallen; how: its width, its length, its speed, its strength)
    // (it quickens as it falls, so what is drawn runs with the time since it left the lip, and the threads draw out)
    float t = uTime * vH.z, x = vU.x * vH.x, y = vU.y, fell = sqrt(max(y, 0.0) + 0.04) * 1.35, end = y / vH.y;
    float a = noise2(vec2(x * 5.0, (fell - t) * 2.1)), b = noise2(vec2(x * 11.0 + 7.0, (fell - t * 1.13) * 4.2)), s = noise2(vec2(x * 27.0, (fell - t * 0.94) * 3.0));
    float body = a * 0.46 + b * 0.32 + s * 0.26, side = smoothstep(0.5, 0.36 - 0.12 * noise2(vec2((fell - t) * 2.6, 3.0)), abs(vU.x));
    float thick = smoothstep(0.34, 0.7, body + 0.2 * (1.0 - end)), white = smoothstep(0.46, 0.8, body + end * 0.12);
    vec3 v = normalize(vP - cameraPosition); float through = pow(max(dot(v, uSunDir), 0.0), 3.0);
    vec3 c = mix(mix(uShallow, uDeep, 0.35) * (uUpC * 1.7 + uSunC * 0.35), uUpC * 1.9 + uSunC * (0.5 + through * 0.8) + uFillC * 0.3, 0.42 + 0.58 * white);
    float k = side * (0.24 + 0.66 * thick) * vH.w * smoothstep(0.0, 0.12, y + 0.05);
    gl_FragColor = vec4(air(c, vP), clamp(k, 0.0, 0.96)); }` });
/** Where it lands: rings of foam spreading on the water, and spray that lifts and drifts. */
const FOAM = () => paint({ transparent: true, depthWrite: false, vertex: /* glsl */ `attribute vec4 spot, kind; varying vec3 vP; varying vec2 vU; varying vec4 vK;
    void main() { vU = position.xy; vK = kind; vec3 p = spot.xyz;
      if (kind.x < 0.5) p += vec3(position.x, 0.012, position.y) * spot.w;
      else { float life = fract(uTime * kind.z + kind.y); vec3 f = normalize(p - cameraPosition), s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(s, f); float big = spot.w * (0.5 + life * 0.9); p += vec3(sin(kind.y * 40.0) * life, life * 1.6 - life * life * 0.7, cos(kind.y * 40.0) * life) * spot.w * 0.8 + (s * position.x + u * position.y) * big; vK.w = kind.w * smoothstep(0.0, 0.2, life) * (1.0 - life); }
      vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragment: /* glsl */ `varying vec3 vP; varying vec2 vU; varying vec4 vK;
    void main() { float l = length(vU); if (l > 1.0) discard; vec3 light1 = uUpC * 1.8 + uSunC * 0.45 + uFillC * 0.3; float a;
      if (vK.x < 0.5) { // (foam carried outward: two layers, each spreading from the middle and fading before it is drawn thin)
        float n = 0.0; for (int i = 0; i < 2; i++) { float f = fract(uTime * 0.42 + float(i) * 0.5), w = 1.0 - abs(f * 2.0 - 1.0); vec2 q = vU * (1.5 - f * 0.95); n += w * (noise2(q * 5.2 + float(i) * 9.0 + vK.y * 30.0) * 0.6 + noise2(q * 12.0 - vK.y * 20.0) * 0.4); }
        a = smoothstep(0.44, 0.74, n + (1.0 - l) * 0.34) * smoothstep(1.0, 0.4, l) * vK.w; }
      else { float n = noise2(vU * 2.4 + vK.y * 20.0); a = smoothstep(1.0, 0.0, l + (n - 0.5) * 0.6); a *= a * vK.w; }
      gl_FragColor = vec4(air(light1, vP), a); }` });

/** The way water takes from a lip: thrown out a little, then down until the ground turns it. */
function drop(land, x, z, y, dx, dz, { push = 1.5, to = 0, most = 60 } = {}) {
  const out = [[x - dx * 0.7, y + 0.02, z - dz * 0.7], [x, y, z]], dt = 0.05; let vy = 0, vx = push, s = 0, h = y;
  for (let i = 0; i < most * 6; i++) {
    vy += 9.8 * dt; s += vx * dt; h -= vy * dt; const px = x + dx * s, pz = z + dz * s, g = land.heightAt(px, pz) + 0.14;
    if (h < g && g > to + 0.05) { h = g; vy = Math.min(vy, 1.6); vx = Math.max(vx, 1.1); }
    if (h <= to) { out.push([px, to, pz]); break; }
    const l = out[out.length - 1]; if (Math.hypot(px - l[0], h - l[1], pz - l[2]) > 0.28) out.push([px, h, pz]);
  }
  return out;
}
/** A stream's line: points a quarter metre apart, each with the height of its water and which way it goes. */
function course(points) {
  const c = new THREE.CatmullRomCurve3(points.map(([a, b, y]) => { const [x, z] = at(a, b); return V(x, y, z); }), false, 'centripetal'), n = Math.round(c.getLength() / 0.3);
  return c.getSpacedPoints(n).map((p, i, all) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { p, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, fall: (a.y - b.y) / l }; });
}

export function createWater(land, notes, renderer) {
  const root = new THREE.Group(), pools = [], sheets = [], spots = [], r = rng(77), looks = {};
  const strip = () => ({ pos: [], deep: [], shallow: [], way: [], run: [], idx: [] });
  const surface = (s, look) => {
    const g = new THREE.BufferGeometry(), set = (n, d, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, k)); set('position', s.pos, 3); set('deep', s.deep, 3); set('shallow', s.shallow, 3); set('way', s.way, 4); set('run', s.run, 2); g.setIndex(s.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, poolPaint(land, look)); m.receiveShadow = true; m.renderOrder = 2; root.add(m); return m;
  };
  const fall = (pts, side, wide, speed, strength) => sheets.push({ pts, side, wide, speed, strength });
  const land1 = (p, size, spray = 0) => { spots.push([[...p, size], [0, r(), 0, 0.95]]); for (let i = 0; i < spray; i++) spots.push([[p[0] + r.in(-0.5, 0.5) * size, p[1] + 0.1, p[2] + r.in(-0.5, 0.5) * size, size * r.in(0.5, 0.95)], [1, r(), r.in(0.16, 0.3), 0.34]]); };

  // ---- the places' own ------------------------------------------------------------------------------------------------------------------------------
  for (const { id, x, y, z, note } of Object.values(notes)) {
    // (the cove's water is the sea)
    if (id !== 'cove' && note.water.length) {
      const s = strip(); let far = 0;
      for (const w of note.water) {
        const from = s.pos.length / 3, d = lin(w.deep), h = lin(w.shallow), n = w.pos.length / 2;
        for (let i = 0; i < n; i++) { s.pos.push(x + w.pos[i * 2], y + w.y, z + w.pos[i * 2 + 1]); s.deep.push(d.r, d.g, d.b); s.shallow.push(h.r, h.g, h.b); s.way.push(w.mirror, w.chop, w.bed ? 0.3 : 0, 0); s.run.push(w.flow[0] * 6, w.flow[1] * 6); far = Math.max(far, Math.hypot(w.pos[i * 2], w.pos[i * 2 + 1])); }
        for (const i of w.idx) s.idx.push(from + i);
      }
      const look = renderer && ['pool', 'water'].includes(id) ? new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null, mesh = surface(s, look);
      if (look) { mesh.material.uniforms.uAbout.value.set(x, y + note.water[0].y + 0.4, z, far + 5); looks[id] = { look, mesh, x, y: y + note.water[0].y + 0.75, z, done: 0 }; }
      pools.push(mesh);
    }
    for (const f of note.falls) fall(f.points.map((p) => [p[0] + x, p[1] + y, p[2] + z]), f.side, f.wide, f.speed, f.strength);
    for (const f of note.foams) land1([f.at[0] + x, f.at[1] + y, f.at[2] + z], f.size, 1);
  }

  // ---- the streams ---------------------------------------------------------------------------------------------------------------------------------------
  const s = strip(), deep = lin('#1d5a5c'), shallow = lin('#6fb8a4'), ends = {};
  for (const [name, points, wide, push] of [['creek', CREEK, 1.25, 1.3], ['spring', SPRING, 1.15, 1.9]]) {
    const all = course(points); let lip = all.length - 1;
    // it ends where the ground falls away from under it
    for (let i = Math.round(all.length * 0.55); i < all.length; i++) if (land.heightAt(all[i].p.x, all[i].p.z) < all[i].p.y - 0.75) { lip = i; break; }
    let from = -1;
    for (let i = 0; i <= lip; i++) {
      const { p, dx, dz, fall: f } = all[i], w = wide * (0.86 + 0.28 * Math.sin(i * 0.21) * Math.cos(i * 0.093)) * clamp(0.55 + i / 14, 0, 1), quick = clamp(0.35 + f * 5, 0.3, 1.5), k = s.pos.length / 3, close = clamp((i - lip + 5) / 5);
      for (let j = 0; j <= 4; j++) { const o = (j / 2 - 1) * w; s.pos.push(p.x - dz * o, p.y - 0.12, p.z + dx * o); s.deep.push(deep.r, deep.g, deep.b); s.shallow.push(shallow.r, shallow.g, shallow.b); s.way.push(0.6, 1.4, 0, close * 0.5 + clamp(f * 3 - 0.25) * 0.8); s.run.push(dx * quick, dz * quick); }
      if (from >= 0) for (let j = 0; j < 4; j++) { const a = k - 5 + j, b = k + j; s.idx.push(a, a + 1, b, b, a + 1, b + 1); }
      from = i;
    }
    const e = all[lip], pts = drop(land, e.p.x, e.p.z, e.p.y - 0.1, e.dx, e.dz, { push }), last = pts[pts.length - 1];
    ends[name] = { lip: e.p.clone(), dx: e.dx, dz: e.dz, foot: V(...last), pts };
    fall(pts, [-e.dz, 0, e.dx], wide * 1.75, 1.15, 0.95); fall(pts.map(([a, b, c]) => [a + e.dx * 0.12, b + 0.02, c + e.dz * 0.12]), [-e.dz, 0, e.dx], wide * 1.1, 1.5, 0.7);
    // where it strikes: the ledges on its way, and the sea
    let low = 0; for (let i = 3; i < pts.length - 2; i++) if (pts[i][1] - pts[i + 1][1] < 0.12 && pts[i - 2][1] - pts[i][1] > 0.35 && i - low > 6) { low = i; land1([pts[i][0], pts[i][1] + 0.05, pts[i][2]], wide * 1.1, 4); }
    land1([last[0], 0.04, last[2]], wide * 2.1, 9);
  }
  surface(s, null);

  // ---- everything that falls, in one draw; and where it lands, in another ------------------------------------------------------------------------------------
  const pos = [], down = [], how = [], idx = [], ACROSS = 6;
  for (const f of sheets) {
    let gone = 0; const total = f.pts.reduce((q, p, i) => (i ? q + Math.hypot(...p.map((v, j) => v - f.pts[i - 1][j])) : 0), 0), l = Math.hypot(...f.side) || 1, side = f.side.map((v) => v / l);
    f.pts.forEach((p, i) => { if (i) gone += Math.hypot(...p.map((v, j) => v - f.pts[i - 1][j])); const k = pos.length / 3, spread = f.wide * (0.9 + 0.3 * (gone / total)); for (let j = 0; j <= ACROSS; j++) { const u = j / ACROSS - 0.5, belly = (0.25 - u * u) * 0.12 * f.wide; pos.push(p[0] + side[0] * u * spread - side[2] * belly, p[1], p[2] + side[2] * u * spread + side[0] * belly); down.push(u, gone); how.push(f.wide, total, f.speed, f.strength); if (i && j < ACROSS) { const a = k - ACROSS - 1 + j, b = k + j; idx.push(a, b, a + 1, a + 1, b, b + 1); } } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('down', new THREE.Float32BufferAttribute(down, 2)); g.setAttribute('how', new THREE.Float32BufferAttribute(how, 4)); g.setIndex(idx); g.computeBoundingSphere();
  const falling = new THREE.Mesh(g, FALL()); falling.renderOrder = 3; falling.frustumCulled = false; root.add(falling);
  const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  b.setAttribute('spot', new THREE.InstancedBufferAttribute(Float32Array.from(spots.flatMap((q) => q[0])), 4)); b.setAttribute('kind', new THREE.InstancedBufferAttribute(Float32Array.from(spots.flatMap((q) => q[1])), 4)); b.instanceCount = spots.length;
  const landing = new THREE.Mesh(b, FOAM()); landing.frustumCulled = false; landing.renderOrder = 4; root.add(landing);
  void TAU;

  return {
    root, ends, pools, looks,
    /** Takes a pool's look all round, one side a frame, once its place stands near by. `ready(id)`: whether it does; `all(on)`: draws everything, also what is behind you. Says whether it drew. */
    reflect(scene, eye, ready, all) {
      for (const [id, q] of Object.entries(looks)) {
        if (q.done >= 7 || Math.hypot(eye.x - q.x, eye.z - q.z) > 34 || !ready(id)) continue;
        q.cams ??= [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, -1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]].map(([a, b1, c, u, v, w]) => { const m = new THREE.PerspectiveCamera(-90, 1, 0.1, 600); m.position.set(q.x, q.y, q.z); m.up.set(u, v, w); m.lookAt(q.x + a, q.y + b1, q.z + c); m.updateMatrixWorld(); return m; });
        if (q.done === 6) { q.done = 7; continue; }
        const was = U.uEye.value.clone(), target = renderer.getRenderTarget(), i = q.done++;
        all(true, q.cams[i]); U.uEye.value.copy(q.cams[i].position); root.visible = false; q.look.texture.generateMipmaps = i === 5;
        const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(q.look, i); renderer.clear(); renderer.render(scene, q.cams[i]); renderer.setRenderTarget(target); renderer.shadowMap.autoUpdate = shadows;
        root.visible = true; U.uEye.value.copy(was); all(false);
        return true;
      }
      return false;
    },
    /** The hour changed: look again. */
    again() { for (const q of Object.values(looks)) if (q.done >= 7) q.done = 0; },
  };
}
export async function create({ scene, land, places, renderer, plants, ground, light }) {
  const w = createWater(land, places.list, renderer); scene.add(w.root);
  return { ...w, update(camera) { if (light.drawn) for (let i = 0; i < 14; i++) if (!w.reflect(scene, camera.position, (id) => places.list[id].near, (on, cam) => { if (on) { ground.update(cam); plants.update(cam); } else { ground.update(camera); plants.update(camera); } })) break; } };
}
