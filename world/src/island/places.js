// The Garden's places, standing on the island. tools/island made two weights of each from the place's own code: a far one
// (all of them in one file, always there) and a near one, fetched as you come close. One draw for a place's stone and
// wood, one for its leaves.
import * as THREE from '../../vendor/three/three.module.js';
import { fetchCrate } from './crate.js';
import { outline, paint, RAISED } from './light.js';
import { at, PLACES } from './plan.js';

const SOLID = /* glsl */ `attribute vec3 pos, nor, lit3; attribute vec2 uv2; attribute vec4 col, kind; varying vec3 vP, vN, vC, vL; varying vec2 vU; varying float vO; flat varying vec4 vK;
  void main() { vec4 w = modelMatrix * vec4(pos, 1.0); vP = w.xyz; vN = nor; vC = col.rgb * col.rgb * 1.6; vO = col.a; vL = lit3 * lit3 * 4.0; vK = kind; float s = mod(kind.y, 4.0); vU = uv2 / (s >= 2.0 ? 1000.0 : 8000.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
const LEAVES = /* glsl */ `attribute vec3 foot, up, side, face, tint, glow, leaf; varying vec3 vP, vN, vC, vL; varying vec2 vU; flat varying float vS;
  void main() { vec2 q = position.xy; vec3 l = foot / 1024.0 + up * (q.y / 8192.0) + side * (q.x / 8192.0); vec3 p = l + modelMatrix[3].xyz; float big = (length(up) + length(side)) / 16384.0;
    p += wind(p, 0.012 + 0.03 * min(big, 1.0)) * (leaf.y < 1.0 && leaf.z > 250.0 ? mix(0.5, 1.0, q.y) : 1.0);
    vP = p; vN = face; vC = tint * tint * 1.6; vL = glow * glow * 4.0; vU = vec2(q.x + 0.5, mix(leaf.y, leaf.z, q.y) / 255.0); vS = leaf.x; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const COMES = 'uniform float uK, uFar; void come() { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (uFar > 0.5 ? n < uK : n >= uK) discard; }\n';
export const CUT = /* glsl */ `
/** A leaf's edge, kept crisp and full however small it is drawn. */
float edge(float a, vec2 uv) { vec2 d = fwidth(uv) * 256.0; float level = max(0.0, 0.5 * log2(max(dot(d, d), 1e-6))); a *= 1.0 + level * 0.22; return clamp((a - 0.42) / max(fwidth(a), 0.001) + 0.5, 0.0, 1.0); }`;

export function createPlaces(stacks, { near: nearAt = 30, sharp = true } = {}) {
  const root = new THREE.Group(), list = {}, solidShadow = outline({ vertex: SOLID }), leafShadow = outline({ uniforms: { tLeaf: stacks.tLeaf }, vertex: LEAVES, side: THREE.DoubleSide, fragment: 'uniform highp sampler2DArray tLeaf; varying vec2 vU; flat varying float vS; void main() { if (texture(tLeaf, vec3(vU.x, 1.0 - vU.y, vS)).a < 0.4) discard; gl_FragColor = vec4(1.0); }' });
  const solid = (k, far) => paint({ uniforms: { ...stacks, uK: k, uFar: { value: far ? 1 : 0 } }, side: THREE.DoubleSide, vertex: SOLID, defines: sharp ? { SHARP: 1 } : {}, fragment: /* glsl */ `
    varying vec3 vP, vN, vC, vL; varying vec2 vU; varying float vO; flat varying vec4 vK; uniform highp sampler2DArray tPaint, tFloor; ${COMES} ${RAISED}
    void main() { come(); vec3 c = vC, n = normalize(vN); vec2 u = vec2(vU.x, 1.0 - vU.y), dx = dFdx(u), dy = dFdy(u); bool floor1 = mod(vK.y, 2.0) >= 1.0; vec3 t = vec3(1.0);
      if (vK.x < 254.5) { t = floor1 ? textureGrad(tFloor, vec3(u, vK.x), dx, dy).rgb : textureGrad(tPaint, vec3(u, vK.x), dx, dy).rgb; c *= t; }
      if (!gl_FrontFacing) n = -n;
      float glow = vK.w > 127.5 ? (vK.w - 128.0) / 127.0 : 0.0, metal = vK.w > 127.5 ? 0.0 : vK.w / 100.0;
      #ifdef SHARP
        // the paint's own light and dark raised a little, so grain and joints catch the sun
        { float far = distance(vP, cameraPosition), a, b, size = floor1 ? 1024.0 : 256.0; vec2 sx = stride(dx, size, a), sy = stride(dy, size, b);
          if (far < 16.0 && vK.x < 254.5 && glow < 0.02) { float h = dot(t, vec3(0.4)); vec3 tx = floor1 ? textureGrad(tFloor, vec3(u + sx, vK.x), dx, dy).rgb : textureGrad(tPaint, vec3(u + sx, vK.x), dx, dy).rgb, ty = floor1 ? textureGrad(tFloor, vec3(u + sy, vK.x), dx, dy).rgb : textureGrad(tPaint, vec3(u + sy, vK.x), dx, dy).rgb; n = raised(n, vP, vec2((dot(tx, vec3(0.4)) - h) / a, (dot(ty, vec3(0.4)) - h) / b), 0.016 * (1.0 - far / 16.0)); } }
      #endif
      vec3 o = lit(c * (1.0 - metal * 0.55), n, vP, vO, vL, 0.0, clamp(1.0 - vK.z / 255.0, 0.0, 1.0) * 0.7);
      if (metal > 0.01) o += c * skyBase(reflect(normalize(vP - cameraPosition), n)) * (metal * 0.8 * vO) + c * vL * uLamps * metal * 0.4;
      o += c * glow * (1.4 + 1.3 * uLamps);
      gl_FragColor = vec4(air(o, vP), 1.0); }` });
  const leaves = (k, far) => paint({ uniforms: { ...stacks, uK: k, uFar: { value: far ? 1 : 0 } }, side: THREE.DoubleSide, alphaToCoverage: true, vertex: LEAVES, fragment: /* glsl */ `
    varying vec3 vP, vN, vC, vL; varying vec2 vU; flat varying float vS; uniform highp sampler2DArray tLeaf; ${COMES} ${CUT}
    void main() { come(); vec2 u = vec2(vU.x, 1.0 - vU.y); vec4 t = texture(tLeaf, vec3(u, vS)); float a = edge(t.a, u); if (a < 0.02) discard;
      vec3 o = lit(vC * t.rgb, normalize(vN), vP, 0.92, vL, 0.24, 0.0); gl_FragColor = vec4(air(o, vP), a); }` });
  /** A picture from the site's own art, hung where the place hangs it: flat on its frame, or turning to face you. */
  const hang = (q) => {
    const tPic = new THREE.TextureLoader().load(new URL(`../../../${q.file}`, import.meta.url).href); tPic.colorSpace = THREE.SRGBColorSpace; tPic.anisotropy = 4;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(q.size[0], q.size[1]), paint({ uniforms: { tPic: { value: tPic } }, side: THREE.DoubleSide, vertex: q.face ? /* glsl */ `varying vec3 vP; varying vec2 vU; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
      : /* glsl */ `varying vec3 vP; varying vec2 vU; void main() { vU = uv; vec3 a = modelMatrix[3].xyz, d = normalize(vec3(cameraPosition.x - a.x, 0.0, cameraPosition.z - a.z)); vP = a + vec3(d.z, 0.0, -d.x) * position.x + vec3(0.0, position.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
      fragment: 'uniform sampler2D tPic; varying vec3 vP; varying vec2 vU; void main() { vec4 t = texture2D(tPic, vU); if (t.a < 0.3) discard; gl_FragColor = vec4(air(t.rgb * 0.82, vP), 1.0); }' }));
    o.position.fromArray(q.at); if (q.face) o.lookAt(o.position.x + q.face[0], o.position.y + q.face[1], o.position.z + q.face[2]); o.addEventListener('gone', () => tPic.dispose());
    return o;
  };
  const quad = [new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3), [0, 1, 2, 0, 2, 3]];
  /** The two draws of one weight of one place. */
  const build = (c, p, k, far) => {
    const g = new THREE.Group(), mesh = (geo, m, shadow, scale) => { const o = new THREE.Mesh(geo, m); o.scale.setScalar(scale); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = shadow; g.add(o); return o; };
    const a = new THREE.BufferGeometry(), set = (geo, name, d, n, norm, Kind = THREE.BufferAttribute) => geo.setAttribute(name, new Kind(d, n, norm));
    set(a, 'pos', c.pos, 3, false); set(a, 'nor', c.nor, 3, true); set(a, 'uv2', c.uv, 2, false); set(a, 'col', c.col, 4, true); set(a, 'lit3', c.lit, 3, true); set(a, 'kind', c.kind, 4, false);
    a.setIndex(new THREE.BufferAttribute(c.idx, 1)); a.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2 * 1024, 0), 21 * 1024);
    mesh(a, solid(k, far), solidShadow, 1 / 1024);
    if (c.foot.length) {
      const b = new THREE.InstancedBufferGeometry(), I = THREE.InstancedBufferAttribute; b.setAttribute('position', quad[0]); b.setIndex(quad[1]);
      set(b, 'foot', c.foot, 3, false, I); set(b, 'up', c.up, 3, false, I); set(b, 'side', c.side, 3, false, I); set(b, 'face', c.face, 3, true, I); set(b, 'tint', c.tint, 3, true, I); set(b, 'glow', c.glow, 3, true, I); set(b, 'leaf', c.leaf, 3, false, I);
      b.instanceCount = c.foot.length / 3; b.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 21);
      mesh(b, leaves(k, far), leafShadow, 1);
    }
    if (!far) for (const q of p.note.frames ?? []) g.add(hang(q));
    g.position.set(p.x, p.y, p.z); root.add(g);
    return g;
  };
  return {
    root, list,
    /** Sets out every place's far weight, from the one file they share. */
    all(far) {
      for (const [id, note] of Object.entries(far.note.places)) {
        const [x, z] = at(...PLACES[id].pin), k = { value: 0 }, c = {};
        for (const [name, v] of Object.entries(far)) if (name.startsWith(`${id}.`)) c[name.slice(id.length + 1)] = v;
        const p = { id, x, z, y: PLACES[id].y, note, k, near: null, want: 0, state: 'far' };
        p.far = build(c, p, k, true); list[id] = p;
      }
    },
    /** Fetches a near weight, if it isn't here or on its way. */
    async fetch(id, base) {
      const p = list[id];
      if (!p || p.state !== 'far') return p?.coming;
      p.state = 'coming';
      return (p.coming = fetchCrate(new URL(`${id}.bin`, base)).then((c) => { p.near = build(c, p, p.k, false); p.near.visible = false; p.state = 'here'; }).catch((e) => { p.state = 'far'; console.warn(`${id} stays far`, e); }));
    },
    /** The full weight of what stands round `eye`, for whoever arrives there: waits for it, but no longer than `most` seconds. */
    async ready(eye, base, most = 5) {
      const near = Object.values(this.list).filter((p) => Math.hypot(eye.x - p.x, eye.z - p.z) < nearAt); if (!near.length) return;
      await Promise.race([Promise.all(near.map((p) => this.fetch(p.id, base))), new Promise((r) => setTimeout(r, most * 1000))]);
    },
    /** Brings places near and lets them go again as the eye moves. */
    update(eye, dt, base, quick = false) {
      for (const p of Object.values(list)) {
        const d = Math.hypot(eye.x - p.x, eye.y - p.y - 2, eye.z - p.z);
        if (d < nearAt + 26) this.fetch(p.id, base);
        const want = p.near && d < nearAt + (p.want ? 4 : 0) ? 1 : 0; p.want = want;
        p.k.value = quick ? want : THREE.MathUtils.clamp(p.k.value + (want ? dt : -dt) / 0.7, 0, 1);
        if (p.near) p.near.visible = p.k.value > 0.001; p.far.visible = p.k.value < 0.999;
        if (p.near && d > nearAt + 90 && p.k.value === 0) { p.near.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispatchEvent({ type: 'gone' }); }); root.remove(p.near); p.near = null; p.state = 'far'; }
      }
    },
  };
}
