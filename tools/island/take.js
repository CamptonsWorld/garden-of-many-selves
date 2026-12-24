// Runs in a page that bake.mjs opens. Builds one place with the place's own code and says what it is made of, as plain
// lists: solids (merged, with their colours), leaf cards (one line each), lights, glows, water, falls and trees.
// Nothing here draws a picture.
import * as THREE from 'three';
import { workshop } from '/world/src/places/props.js';
import * as kit from '/world/src/places/kit.js';

const { rng, lerp, TAU } = kit;
const hex = (c) => `#${new THREE.Color(c).getHexString()}`;

/** The place's definition, as its page hands it to `visit`. */
export async function definition(page) {
  let give;
  const told = new Promise((ok) => (give = ok));
  globalThis.GARDEN_TAKE = (def) => { give(def); return new Promise(() => {}); };
  import(`/world/src/places/${page}.js`).catch((e) => console.log(`${page}: ${e.message}`));
  return Promise.race([told, new Promise((_, no) => setTimeout(() => no(new Error(`${page} gave no definition`)), 20000))]);
}

/** Lets the workshop build as usual, but writes down what the island makes for itself (sky, woods, mist, grass). */
function listen(w) {
  const log = { trees: [], water: [], falls: [], foams: [], dust: [], sky: null, sun: null, soft: null, land: null, hills: [], mist: [], rays: [], grass: [] };
  const real = { ...w }, skip = new Set();
  const hide = (o) => { o.traverse((m) => skip.add(m)); return o; };
  w.land = (o) => { const g = real.land(o); log.land = { paths: o.paths, width: o.width, clear: o.clear, size: o.size }; hide(w.root.children.find((c) => c.name === 'land')); return g; };
  const tree = (kind, x, z, o = {}) => log.trees.push({ kind, x, z, y: o.y, sink: o.sink ?? 0, scale: o.scale ?? 1, seed: o.seed ?? 1, leaves: o.leaves ? hex(o.leaves.color) : null });
  w.tree = tree;
  // (the same scatter as the workshop's, so a place's near trees stand where they stood)
  w.woods = ({ seed = 77, count = 40, from = 7, to = 24, mix, avoid, apart = 2.4, size = [0.8, 1.2], tries = 600 }) => {
    const r = rng(seed), set = [], total = mix.reduce((n, m) => n + m[2], 0);
    for (let i = 0; i < tries && set.length < count; i++) {
      const a = r() * TAU, d = lerp(from, to, Math.sqrt(r())), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (w.pathDistance(x, z) < 1.4 || avoid?.(x, z) || set.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < apart)) continue;
      let k = r() * total, m = mix[0];
      for (const q of mix) { if ((k -= q[2]) <= 0) { m = q; break; } }
      set.push([x, z]);
      tree(m[0], x, z, { leaves: m[1], scale: r.in(...size), seed: 1 + Math.floor(r() * 90) });
    }
  };
  w.grass = (o = {}) => log.grass.push({ color: o.color ?? '#7d9440', from: o.from ?? 1.2, gap: o.gap ?? 0.5, avoid: o.avoid });
  w.farWoods = (o = {}) => { log.far = { sky: o.sky, layers: o.layers, mist: o.mist, sun: o.sun?.toArray?.() }; return new THREE.Object3D(); };
  w.sky = (o) => { log.sky = { ...o, sun: o.sun?.toArray?.(), moon: o.moon?.toArray?.() }; return { uniforms: new Proxy({}, { get: () => ({ value: 0 }) }) }; };
  w.hills = (list) => { log.hills = list; };
  w.mist = (list, color, strength) => log.mist.push({ list, color, strength });
  w.rays = (list, color) => log.rays.push({ list, color });
  w.dust = (box, o = {}) => { log.dust.push({ box, ...o }); return hide(real.dust(box, o)); };
  w.sunlight = (o) => { log.sun = { ...o }; return hide(real.sunlight(o)); };
  w.soft = (o) => { log.soft = { ...o }; };
  w.water = (outline, o = {}) => {
    const r = real.water(outline, o);
    hide(r.mesh);
    log.water.push({ mesh: r.mesh, y: o.y ?? 0, deep: o.deep ?? '#16343a', shallow: o.shallow ?? '#4f7d6c', mirror: o.mirror ?? 0.85, chop: o.chop ?? 1, flow: o.flow ?? [0.02, 0.012], murk: o.murk ?? 0.45, plain: o.plain ?? null, amber: o.amber ?? 0, bed: o.bed ? o.bed(0, 0) : null });
    return r;
  };
  w.fall = (points, side, wide, o = {}) => { log.falls.push({ points, side, wide, speed: o.speed ?? 1, strength: o.strength ?? 0.75 }); return hide(real.fall(points, side, wide, o)); };
  w.foam = (at, size = 0.5) => log.foams.push({ at, size });
  return { log, skip };
}

const canvasOf = (t) => {
  const i = t.image;
  if (!i || !(i.width > 0)) return null;
  if (i instanceof HTMLCanvasElement) return i;
  const c = document.createElement('canvas');
  c.width = i.width; c.height = i.height;
  if (i.data) { const g = c.getContext('2d'), d = g.createImageData(i.width, i.height); d.data.set(i.data); g.putImageData(d, 0, 0); } else c.getContext('2d').drawImage(i, 0, 0);
  return c;
};
/** A short name for a picture's pixels, so the same paint in two places is one paint. */
const names = new Map();
function nameOf(t) {
  if (names.has(t)) return names.get(t);
  const c = canvasOf(t);
  let id = null;
  if (c) {
    const s = document.createElement('canvas'); s.width = s.height = 48;
    const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 48, 48);
    let h = 2166136261;
    for (const v of g.getImageData(0, 0, 48, 48).data) { h ^= v >> 1; h = Math.imul(h, 16777619) >>> 0; }
    id = `${c.width}x${c.height}-${h.toString(36)}`;
  }
  names.set(t, id);
  return id;
}

/** Everything left standing in `root`, sorted into solids and cards. */
export function sort(root, skip = new Set()) {
  root.updateMatrixWorld(true);
  const solids = [], cards = [], lights = [], glows = [], frames = [], left = {}, pictures = new Map();
  const note = (k, n = 1) => { left[k] = (left[k] ?? 0) + n; };
  const p = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), nm = new THREE.Matrix3(), M = new THREE.Matrix4(), c = new THREE.Color(), uv = new THREE.Vector2();
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  // (curtains, reeds and the like: a walker goes through them, as in the place itself)
  const passes = (o) => { for (let a = o; a; a = a.parent) if (a.userData.pass) return true; return false; };
  root.traverse((o) => {
    // (a painted view stands in for the outdoors; here the outdoors is real)
    if (skip.has(o) || o.userData.view) return;
    if (!shown(o)) { if (o.isMesh) note('hidden'); return; }
    if (o.isPointLight) { o.getWorldPosition(p); lights.push({ at: p.toArray(), color: o.color.toArray(), power: o.intensity, reach: o.distance }); return; }
    if (o.isLight) { note('light'); return; }
    // (a picture from the site's own art: the island hangs it up again where it was)
    if (o.userData.picture) {
      o.getWorldPosition(p); o.getWorldScale(q);
      const flat = o.geometry?.parameters?.width ? o.geometry.parameters : { width: 1, height: 1 };
      frames.push({ file: o.userData.picture, at: p.toArray(), size: [q.x * flat.width, q.y * flat.height], face: o.isSprite ? null : new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld).toArray() });
      return;
    }
    if (o.isSprite) {
      const m = o.material;
      if (m.map !== kit.glowTexture || m.opacity < 0.03) { note('sprite'); return; }
      o.getWorldPosition(p); o.getWorldScale(q);
      glows.push({ at: p.toArray(), size: [q.x, q.y], color: m.color.toArray(), k: o.userData.base ?? m.opacity });
      return;
    }
    if (o.isPoints) { note('points'); return; }
    if (!o.isMesh) return;
    const g = o.geometry, mats = [].concat(o.material);
    if (mats.length > 1) note('many materials');
    const m = mats[0];
    if (!m.visible || (m.transparent && m.opacity < 0.05)) { note('clear'); return; }
    if (m.isShaderMaterial) { note('shader'); return; }
    if (m.blending === THREE.AdditiveBlending) { note('additive'); return; }
    if (m.map) m.map.updateMatrix();
    const pic = m.map ? nameOf(m.map) : null;
    if (pic && !pictures.has(pic)) pictures.set(pic, m.map);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = m.vertexColors ? g.attributes.color : null, I = g.index;
    const many = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < many; k++) {
      M.copy(o.matrixWorld);
      if (o.isInstancedMesh) { const t = new THREE.Matrix4(); o.getMatrixAt(k, t); M.multiply(t); if (o.instanceColor) o.getColorAt(k, c); else c.setRGB(1, 1, 1); } else c.setRGB(1, 1, 1);
      c.multiply(m.color);
      nm.getNormalMatrix(M);
      const flip = M.determinant() < 0;
      if (m.alphaTest > 0 && pic) {
        // cards: four corners each, or the links of a frond, two corners at a time
        const quads = [];
        const at = (i) => p.fromBufferAttribute(P, i).applyMatrix4(M).toArray();
        const index = I ? I.array : null;
        for (let i = 0; index && i < index.length; i += 6) {
          const a = index[i], b = index[i + 1], d = index[i + 2], e = index[i + 5];
          // (a card runs a, a+1, a+2, a+3 round; a frond's link runs a, a+1 below and a+2, a+3 above)
          const [A, B, D, E] = [at(a), at(b), at(d), at(e)];
          const v0 = U.getY(a), v1 = U.getY(e);
          n.fromBufferAttribute(N, a).applyMatrix3(nm).normalize();
          const t = C ? [C.getX(a) * c.r, C.getY(a) * c.g, C.getZ(a) * c.b] : [c.r, c.g, c.b];
          quads.push({ foot: A.map((x, j) => (x + B[j]) / 2), up: A.map((x, j) => (D[j] + E[j]) / 2 - (x + B[j]) / 2), side: A.map((x, j) => B[j] - x), n: n.toArray(), tint: t, v: [v0, v1], u: [U.getX(a), U.getX(b)] });
        }
        if (!quads.length) note('odd cards');
        cards.push({ pic, quads });
        continue;
      }
      const count = P.count, S = { pic, rough: m.roughness ?? 1, metal: m.metalness ?? 0, glow: m.isMeshBasicMaterial ? 1 : 0, emit: m.emissive ? m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray() : [0, 0, 0], two: m.side === THREE.DoubleSide, clear: m.transparent ? m.opacity : 1, pass: passes(o), pos: new Float32Array(count * 3), nor: new Float32Array(count * 3), uv: new Float32Array(count * 2), col: new Float32Array(count * 3), idx: null };
      for (let i = 0; i < count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(M).toArray(S.pos, i * 3);
        if (N) n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(S.nor, i * 3);
        if (U && pic) { uv.fromBufferAttribute(U, i).applyMatrix3(m.map.matrix); S.uv[i * 2] = uv.x; S.uv[i * 2 + 1] = m.map.flipY ? uv.y : 1 - uv.y; }
        S.col[i * 3] = c.r * (C ? C.getX(i) : 1); S.col[i * 3 + 1] = c.g * (C ? C.getY(i) : 1); S.col[i * 3 + 2] = c.b * (C ? C.getZ(i) : 1);
      }
      const idx = I ? Uint32Array.from(I.array) : Uint32Array.from({ length: count }, (_, i) => i);
      if (flip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
      S.idx = idx;
      solids.push(S);
    }
  });
  return { solids, cards, lights, glows, frames, left, pictures };
}

/** Builds a place and sorts it. Also says what colour its soil is and where its grass may grow. */
export async function take(page) {
  if (page === 'oracle') {
    // (the nook was made before the workshop and builds itself; its far woods, its ground and its lights are the island's here)
    const { buildOracle, ground, pathDistance, soil } = await import('/world/src/places/oracle-scene.js');
    const nook = await buildOracle({ plain: true }), skip = new Set(), trees = [];
    nook.root.traverse((o) => {
      if (o.userData.tree) { skip.add(o); if (o.userData.tree !== true) trees.push({ sink: 0, ...o.userData.tree }); }
      if (o.isMesh && new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).length() > 34) skip.add(o);
    });
    return { def: {}, w: { ground, root: nook.root }, log: { trees, water: [], falls: [], foams: [], dust: [], hills: [], mist: [], rays: [], grass: [] }, soil, lawn: (x, z) => pathDistance(x, z) > 0.5, ...sort(nook.root, skip) };
  }
  const def = await definition(page), w = workshop({ plain: true }), heard = listen(w);
  await def.build(w);
  w.finish();
  const lawns = heard.log.grass, lawn = (x, z) => lawns.some((o) => Math.hypot(x, z) > o.from && w.pathDistance(x, z) > o.gap && !o.avoid?.(x, z));
  return { def, w, log: heard.log, soil: w.soil, lawn, ...sort(w.root, heard.skip) };
}
