// The Oracle Nook, built: see world/places/oracle/design.md for what it must be. The table stands at 0,0 and you sit
// toward +z. This file makes the things; oracle.js runs the visit.
import * as THREE from '../../vendor/three/three.module.js';
import {
  boulder, bloomTexture, canvasTexture, Cards, clamp, drift, ease, fbm, fern, flagstone, glow, growTree, hewn, ivy, leafMaterial, leafTexture, lerp,
  mergeGeometries, motes, noise, paints, rng, strokes, taperTube, TAU, time, tinted, turned, V,
} from './kit.js';

export const TOP = 0.76; // the table's top
const R = 0.98;
export const BALL = V(0.08, TOP + 0.215, -0.16);
export const LAMP = V(-0.5, TOP + 0.4, -0.36);
export const PILES = [V(-0.36, TOP, 0.33), V(0.02, TOP, 0.37), V(0.4, TOP, 0.33)];
export const CARD = { w: 0.17, h: 0.283, deck: 0.052 };
export const SUN = V(0.42, 0.42, -0.8).normalize();

// ---- the lie of the land -------------------------------------------------------------------------------------------
const PATH = [V(0.5, 0, 16), V(-0.5, 0, 11), V(0.35, 0, 7), V(0.1, 0, 4), V(0.05, 0, 1.4)];
const BACK = [V(0.9, 0, -1), V(1.5, 0, -3), V(1.25, 0, -5.6), V(2.3, 0, -9), V(3.2, 0, -14), V(5.5, 0, -20)];
const samples = [PATH, BACK].flatMap((p) => new THREE.CatmullRomCurve3(p).getPoints(60));
function pathDistance(x, z) {
  let d = Math.max(0, Math.hypot(x, z) - 1.55); // the floor of the shelter is paved too
  for (const p of samples) d = Math.min(d, Math.hypot(x - p.x, z - p.z));
  return d;
}
export function ground(x, z) {
  const d = pathDistance(x, z), off = ease((d - 0.6) / 2.6), far = Math.hypot(x, z);
  return off * ((fbm(x * 0.35 + 7, z * 0.35) - 0.35) * 0.55 + (fbm(x * 1.6, z * 1.6 + 3) - 0.5) * 0.1) + ease((far - 10) / 18) * off * 2.2 - 0.015;
}

/** A rounded card or slab shape. */
function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
const fitUV = (g, w, h) => {
  const p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
};
/** A grid of points from a function of two numbers 0..1, as one sheet. */
function sheet(nu, nv, fn, uvFn) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, u = g.attributes.uv, q = V();
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    fn(i / nu, j / nv, q);
    p.setXYZ(k, q.x, q.y, q.z);
    if (uvFn) { const [a, b] = uvFn(i / nu, j / nv); u.setXY(k, a, b); }
  }
  g.computeVertexNormals();
  return g;
}
function pillow(w, h, d) {
  const face = (s) => sheet(16, 16, (u, v, q) => {
    const x = u * 2 - 1, y = v * 2 - 1, puff = (1 - x ** 4) * (1 - y ** 4);
    const pinch = 1 - 0.07 * (1 - x * x * y * y);
    q.set(s * x * w * 0.5 * (Math.abs(x) > 0.9 ? pinch + 0.03 : 1), -y * h * 0.5, s * d * 0.5 * Math.sqrt(puff));
  }, (u, v) => [u * 0.8, v * 0.8]);
  return mergeGeometries([face(1), face(-1)]);
}

export async function buildOracle({ phone = false } = {}) {
  const root = new THREE.Group();
  const add = (geo, mat, { at, turn, cast = true, get = true, scale, to = root } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    if (at) m.position.copy(at);
    if (turn) m.rotation.set(...turn);
    if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    m.castShadow = cast;
    m.receiveShadow = get;
    to.add(m);
    return m;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const tex = new THREE.TextureLoader();

  // ---- paint ---------------------------------------------------------------------------------------------------------
  const wood = std({ map: paints.wood(1), roughness: 0.8 });
  const chairWood = std({ map: paints.wood(9, '#5a3219', ['#2e170a', '#3f2111', '#7a4524', '#94582e', '#21100a']), roughness: 0.42 });
  const bark = std({ map: paints.bark(2) });
  const stoneMap = paints.stone(3);
  const stone = std({ map: stoneMap, vertexColors: true, roughness: 0.92 });
  const brass = std({ color: '#b98a3e', metalness: 0.75, roughness: 0.34, emissive: '#3a2206', emissiveIntensity: 0.5 });
  const iron = std({ color: '#2b2522', metalness: 0.5, roughness: 0.5 });
  const plum = std({ map: paints.cloth(11, '#8e2f5c', ['#6a1d43', '#a84573', '#bd5885', '#782650', '#9b3868'], 0.24), roughness: 0.95, side: THREE.DoubleSide });
  const leafGreen = { ivy: leafMaterial(leafTexture('ivy', 3), { color: '#6d8f35', sway: 0.006, all: true, glow: 1.1 }) };
  leafGreen.tree = leafMaterial(leafTexture('spray', 5), { color: '#7d9638', sway: 0.035, all: true, glow: 2.4 });
  leafGreen.dark = leafMaterial(leafTexture('spray', 6), { color: '#55773a', sway: 0.03, all: true, glow: 1.6 });
  leafGreen.fern = leafMaterial(leafTexture('fern', 7), { color: '#7fa33d', sway: 0.03, glow: 1.2 });
  leafGreen.grass = leafMaterial(leafTexture('grass', 8), { color: '#7d9440', sway: 0.04, glow: 1.2 });
  const violet = leafMaterial(bloomTexture(5, '#e9dcff', '#8a63cf', '#f5d66b', 0.62), { sway: 0.015, all: true, glow: 0.8 });
  const white = leafMaterial(bloomTexture(6, '#fffdf2', '#efe8d0', '#e6c04e', 0.5), { sway: 0.012, all: true, glow: 0.8 });

  // ---- ground, path and woods ----------------------------------------------------------------------------------------
  {
    const map = paints.ground(4);
    const g = new THREE.PlaneGeometry(64, 64, 200, 200).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
    // (finer by the table, wider far off)
    for (let i = 0; i < p.count; i++) {
      const f = (a) => Math.sign(a) * (Math.abs(a) / 32) ** 1.7 * 32;
      const x = f(p.getX(i)), z = f(p.getZ(i));
      p.setXYZ(i, x, ground(x, z), z);
      uv.setXY(i, x * 0.6, z * 0.6);
    }
    g.computeVertexNormals();
    const soil = new THREE.Color('#5d452c'), moss = new THREE.Color('#5f7329'), deep = new THREE.Color('#3a4a20'), litter = new THREE.Color('#7a5a30');
    tinted(g, (a, n, c) => {
      const d = pathDistance(a.x, a.z), f = fbm(a.x * 1.1, a.z * 1.1, 4), h = fbm(a.x * 0.5 + 9, a.z * 0.5);
      c.copy(soil).lerp(moss, ease((d - 0.35 + (f - 0.5) * 1.3) * 1.5));
      c.lerp(deep, ease((h - 0.45) * 3) * 0.6).lerp(litter, ease((f - 0.6) * 5) * 0.45);
    });
    add(g, std({ map, vertexColors: true, roughness: 1 }), { cast: false });

    // flagstones, each its own shape, seated in the soil
    const r = rng(21), slabs = [], step = 0.44;
    for (let z = -13; z < 12; z += step) for (let x = -2.4; x < 4.4; x += step) {
      const px = x + r.in(-0.1, 0.1) + (Math.round(z / step) % 2) * step * 0.5, pz = z + r.in(-0.1, 0.1), d = pathDistance(px, pz);
      if (d > 0.74 + r.in(-0.12, 0.14)) continue;
      const g2 = flagstone(slabs.length + 1, r.in(0.215, 0.262), r.in(0.195, 0.24));
      g2.rotateY(r() * TAU);
      g2.translate(px, ground(px, pz) + r.in(-0.004, 0.01), pz);
      slabs.push(g2);
    }
    add(mergeGeometries(slabs), stone, { cast: false });
  }
  {
    const kinds = [
      growTree(11, { height: 11, girth: 0.5, crown: 3.4, limbs: 8, cards: 640, size: 1.15, from: 0.45 }),
      growTree(23, { height: 9.5, girth: 0.3, crown: 2.7, limbs: 7, cards: 520, size: 1.0, lean: 0.8 }),
      growTree(37, { height: 12, girth: 0.38, crown: 3, limbs: 8, cards: 600, size: 1.1, lean: 0.6, from: 0.5 }),
      growTree(53, { height: 10, girth: 0.22, crown: 2.3, limbs: 6, cards: 420, size: 0.9, lean: 1 }),
    ];
    // the old ones you see past the table, by hand; the rest fill in behind and round about
    const trees = [[-0.2, -6.2, 0, 1.25], [-2.9, -5.4, 2, 1], [0.3, -10.5, 1, 1.1], [4.2, -6.4, 2, 1.05], [5, -11, 0, 1], [-4.8, -8.5, 0, 1.1], [-5.6, 0.5, 1, 1], [5.8, -1.2, 3, 1.1], [-4.6, 5.2, 2, 1], [5.2, 5.6, 0, 0.9]];
    const r = rng(77);
    for (let i = 0; i < 400 && trees.length < (phone ? 30 : 46); i++) {
      const a = r() * TAU, d = r.in(8, 25), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (pathDistance(x, z) < 2 || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 2.5)) continue;
      // (a thinner place toward the sun, so the light comes down the path)
      if (Math.abs(Math.atan2(x, -z) - 0.45) < 0.14 && z < 0) continue;
      trees.push([x, z, Math.floor(r() * 4), r.in(0.8, 1.2)]);
    }
    trees.forEach(([x, z, k, s], i) => {
      const y = ground(x, z), near = Math.hypot(x, z) < 12, yaw = r() * TAU, o = { at: V(x, y, z), turn: [0, yaw, 0], scale: s, cast: near };
      add(kinds[k].wood, bark, o);
      add(kinds[k].leaves, i % 3 ? leafGreen.tree : leafGreen.dark, { ...o, get: false });
    });
    // bushes and young growth between them
    const bush = [growTree(61, { height: 0.7, girth: 0.03, crown: 0.85, limbs: 7, cards: 150, size: 0.42, from: 0.15 }), growTree(67, { height: 1.1, girth: 0.035, crown: 1, limbs: 7, cards: 190, size: 0.46, from: 0.15 })];
    for (let i = 0, n = 0; i < 500 && n < (phone ? 34 : 56); i++) {
      const a = r() * TAU, d = r.in(3.2, 15), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (pathDistance(x, z) < 1.5 || (z > 0.8 && z < 6.4 && Math.abs(x) < 3.9)) continue;
      n++;
      const k = bush[n % 2], o = { at: V(x, ground(x, z) - 0.05, z), turn: [0, r() * TAU, 0], scale: r.in(0.7, 1.3) };
      add(k.wood, bark, { ...o, cast: false });
      add(k.leaves, n % 3 ? leafGreen.dark : leafGreen.tree, { ...o, cast: d < 6, get: false });
    }
  }
  // the far woods: painted once round the edge, light coming through
  {
    const map = canvasTexture(2048, 512, (g, w, h) => {
      const r = rng(5), sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#48624a');
      sky.addColorStop(0.45, '#8fa583');
      sky.addColorStop(0.7, '#75895c');
      sky.addColorStop(1, '#33452a');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      for (let layer = 0; layer < 3; layer++) {
        const k = layer / 2, cols = [['#8ea07c', '#a6b088', '#6f866e'], ['#5f7753', '#7d8a55', '#4c654c'], ['#3b5230', '#546634', '#2d4227']][layer];
        strokes(g, w, h, r, 420, cols, { len: [8, 36], wide: [8, 30 - layer * 4], spread: 3, alpha: [0.1, 0.35] });
        g.globalAlpha = 0.5 + k * 0.3;
        for (let i = 0; i < 46 - layer * 8; i++) {
          const x = r() * w, wide = r.in(3, 9 + layer * 7), lean = r.in(-14, 14);
          g.fillStyle = cols[2];
          g.beginPath();
          g.moveTo(x - wide, h);
          g.quadraticCurveTo(x - wide * 0.4, h * 0.5, x + lean - wide * 0.4, 0);
          g.lineTo(x + lean + wide * 0.4, 0);
          g.quadraticCurveTo(x + wide * 0.4, h * 0.5, x + wide, h);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'screen';
      // (the sun's place on the wall: the cylinder's u runs round from +z)
      const u = ((Math.atan2(SUN.x, SUN.z) / TAU + 1) % 1) * w;
      for (const dx of [-w, 0, w]) {
        const s = g.createRadialGradient(u + dx, h * 0.55, 0, u + dx, h * 0.55, 420);
        s.addColorStop(0, 'rgba(255,232,165,1)');
        s.addColorStop(0.35, 'rgba(240,186,98,.6)');
        s.addColorStop(1, 'rgba(120,100,50,0)');
        g.fillStyle = s;
        g.fillRect(0, 0, w, h);
      }
    });
    add(new THREE.CylinderGeometry(29, 29, 22, 48, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }), { at: V(0, 8, 0), cast: false, get: false });
  }
  // ferns, grass, violets
  {
    const r = rng(31), f = new Cards(), gr = new Cards(), vi = new Cards(), wh = new Cards(), c = new THREE.Color();
    const set = [[-2.3, 2.6, 0.95], [-1.95, 3.65, 0.6], [2.5, 2.4, 0.9], [2.05, 3.75, 0.65], [-2.9, 3.0, 0.9], [3.0, 2.9, 0.9], [1.95, -1.1, 0.6], [2.35, -2.2, 0.7], [-2.5, 1.3, 0.8], [0.5, -2.5, 0.5], [0.1, -3.4, 0.6], [2.7, 0.2, 0.75], [-2.6, -0.4, 0.7], [1.7, 4.6, 0.5]];
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r.in(3.4, 10); set.push([Math.sin(a) * d, Math.cos(a) * d, r.in(0.45, 0.9)]); }
    set.forEach(([x, z, s], i) => { if (pathDistance(x, z) > 0.8) fern(f, 100 + i, V(x, ground(x, z) - 0.02, z), s); });
    for (let i = 0; i < 2600; i++) {
      const a = r() * TAU, d = 1.4 + 11 * r() ** 1.3, x = Math.sin(a) * d, z = Math.cos(a) * d, e = pathDistance(x, z);
      if (e < 0.6 + r() * 0.3 || fbm(x * 0.8, z * 0.8, 9) < 0.42) continue;
      const s = r.in(0.12, 0.3) * ease((e - 0.4) * 1.3), t = r() * Math.PI, k = r.in(0.55, 1.05);
      c.setRGB(k, k, k * 0.9);
      gr.add(V(x, ground(x, z) - 0.02, z), V(r.in(-0.05, 0.05), s, r.in(-0.05, 0.05)), V(Math.cos(t) * s, 0, Math.sin(t) * s), V(0, 1, 0), c);
    }
    const beds = [[-1.3, 2.75], [-2.0, 3.45], [1.45, 2.9], [1.75, 3.6], [-1.2, 3.6], [2.15, -0.7], [2.3, -1.6], [0.35, -2.6], [2.5, -3.1], [0.4, -4], [2.4, -5], [-2.3, 2.2], [0.2, -5.2]];
    beds.forEach(([x, z], i) => { drift(vi, gr, 300 + i, V(x, 0, z), ground, { count: 16, spread: 0.42, size: 0.075 }); if (i % 2) drift(wh, gr, 340 + i, V(x + 0.3, 0, z - 0.2), ground, { count: 9, spread: 0.3, high: [0.2, 0.42], size: 0.055 }); });
    add(f.geometry(), leafGreen.fern, { get: true, cast: false });
    add(gr.geometry(), leafGreen.grass, { cast: false });
    add(vi.geometry(), violet, { cast: false });
    add(wh.geometry(), white, { cast: false });
  }
  // mossy stones in families, sunk into the ground
  {
    const rocks = [[-1.66, 2.95, 0.5, 3], [-2.3, 3.3, 0.4, 4], [-1.22, 3.3, 0.15, 5], [1.95, 3.0, 0.62, 6], [2.6, 3.4, 0.45, 7], [1.3, 3.2, 0.16, 8], [2.15, -2.7, 0.72, 9], [2.6, -3.7, 0.5, 10], [1.95, -1.75, 0.3, 11], [0.45, -3.2, 0.34, 12], [0.1, -2.75, 0.18, 13], [2.9, -6, 0.8, 14], [0.2, -8, 0.6, 15]];
    for (const [x, z, s, seed] of rocks) add(boulder(seed, 0.85, 10), stone, { at: V(x, ground(x, z) + s * 0.34, z), turn: [0, seed, 0], scale: [s * 1.08, s * 0.82, s] });
  }

  // ---- the shelter ------------------------------------------------------------------------------------------------------
  const POSTS = { fl: [-2.0, 2.05], fr: [2.0, 2.05], bl: [-2.0, -1.75], br: [1.85, -1.9] };
  const HIGH = 2.42;
  {
    const beams = [];
    const beam = (a, b, w, h, seed) => {
      const d = b.clone().sub(a), g = hewn(w, d.length(), h, seed, 0.025);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      beams.push(g);
    };
    let s = 1;
    for (const [x, z] of Object.values(POSTS)) beam(V(x, -0.35, z), V(x * 0.995, HIGH, z * 0.995), 0.22, 0.22, s++);
    const at = (k, y = HIGH) => V(POSTS[k][0], y, POSTS[k][1]);
    const over = (a, b, e) => { const d = b.clone().sub(a).normalize().multiplyScalar(e); return [a.clone().sub(d), b.clone().add(d)]; };
    beam(...over(at('fl', HIGH + 0.08), at('fr', HIGH + 0.08), 0.35), 0.16, 0.2, s++);
    beam(...over(at('bl', HIGH + 0.08), at('br', HIGH + 0.08), 0.35), 0.16, 0.2, s++);
    beam(...over(at('fl', HIGH + 0.22), at('bl', HIGH + 0.22), 0.4), 0.15, 0.16, s++);
    beam(...over(at('fr', HIGH + 0.22), at('br', HIGH + 0.22), 0.4), 0.15, 0.16, s++);
    for (let i = 0; i < 6; i++) { const z = lerp(1.75, -1.6, i / 5); beam(V(-2.35, HIGH + 0.34, z), V(2.35, HIGH + 0.36, z + 0.05), 0.09, 0.11, s++); }
    // curved braces from post to beam
    const brace = (p, q) => beams.push(taperTube([p, p.clone().lerp(q, 0.5).add(V(0, 0.15, 0)), q], () => 0.055, { seg: 12, round: 8, bump: 0.12, seed: s++, uvLen: 0.8 }));
    for (const z of [2.05, -1.8]) { brace(V(-1.95, 1.65, z), V(-1.15, HIGH + 0.02, z)); brace(V(1.92, 1.65, z), V(1.1, HIGH + 0.02, z)); }
    add(mergeGeometries(beams.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; })), wood);

    // ivy up the posts, along the beams and over the rafters
    const stems = [], leaves = [], r = rng(41);
    const grow = (seed, pts, away, o) => { const v = ivy(seed, pts, away, o); stems.push(v.stem); leaves.push(v.leaves); };
    const round = (x, z) => (p) => V(p.x - x, 0.1, p.z - z);
    let k = 200;
    for (const [x, z] of Object.values(POSTS)) for (let j = 0; j < 2; j++) {
      const a0 = r() * TAU, tall = r.in(1.8, 2.4);
      grow(k++, Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = a0 + t * 4.4; return V(x + Math.cos(a) * 0.15, t * tall, z + Math.sin(a) * 0.15); }), round(x, z), { every: 0.026, size: 0.14 });
    }
    const front = (p) => V((p.x > 0 ? -1 : 1) * 0.15, 0.15, 1);
    const along = (z, y) => Array.from({ length: 12 }, (_, i) => V(lerp(-2.3, 2.3, i / 11), y + Math.sin(i * 1.7) * 0.06, z + Math.cos(i * 2.1) * 0.04));
    grow(k++, along(2.18, HIGH + 0.12), front, { every: 0.021, size: 0.16, spread: 0.15 });
    grow(k++, along(2.1, HIGH + 0.3), (p, q) => V(q() - 0.5, 1, 0.7), { every: 0.016, size: 0.17, spread: 0.2 });
    grow(k++, along(-1.72, HIGH + 0.1), front, { every: 0.013, size: 0.15, spread: 0.14 });
    for (const x of [-2.02, 2]) grow(k++, Array.from({ length: 8 }, (_, i) => V(x, HIGH + 0.2 + Math.sin(i * 2) * 0.06, lerp(2.2, -1.9, i / 7))), () => V(-Math.sign(x), 0.2, 0.2), { every: 0.014, size: 0.15, spread: 0.14 });
    for (let i = 0; i < 7; i++) { const x = lerp(-1.9, 1.9, i / 6); grow(k++, Array.from({ length: 6 }, (_, j) => V(x + Math.sin(j + i) * 0.15, HIGH + 0.45, lerp(2, -1.8, j / 5))), (p, q) => V(q() - 0.5, 1, q() - 0.5), { every: 0.02, size: 0.18, spread: 0.26 }); }
    // strands hanging from the front and back beams
    for (let i = 0; i < 15; i++) {
      const back = i > 8, x = r.in(-1.85, 1.8), z = back ? -1.7 : 2.2, l = r.in(0.15, 0.5) * (Math.abs(x) > 1.1 ? 1.5 : 0.75);
      grow(k++, [V(x, HIGH + 0.1, z), V(x + 0.03, HIGH - l * 0.5, z + 0.02), V(x - 0.02, HIGH - l, z)], front, { every: 0.03, size: 0.12, spread: 0.05 });
    }
    add(mergeGeometries(stems), bark, { get: false });
    add(mergeGeometries(leaves), leafGreen.ivy);

    // wisteria under the front beam
    const w = new Cards(), one = new THREE.Color();
    for (const [x, z, l] of [[-1.5, 2.2, 0.62], [-1.3, 2.26, 0.42], [-1.08, 2.2, 0.52], [-0.94, 2.24, 0.3], [0.62, 2.24, 0.42], [0.84, 2.2, 0.56], [1.02, 2.25, 0.34], [-0.7, -1.66, 0.34], [0.6, -1.7, 0.4]]) {
      for (let i = 0; i < 110; i++) {
        const t = r() ** 0.8, a = r() * TAU, d = 0.07 * (1 - t) ** 0.6 + 0.008, s = 0.052 * (1 - t * 0.5);
        const n = V(Math.cos(a), 0.2, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a));
        one.setScalar(0.75 + 0.35 * (1 - t));
        w.add(V(x + Math.cos(a) * d, HIGH + 0.02 - t * l, z + Math.sin(a) * d), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).multiplyScalar(s), side.multiplyScalar(s), n, one);
      }
    }
    add(w.geometry(), violet);
  }

  // ---- shelf, books, basket ------------------------------------------------------------------------------------------------
  {
    const shelf = new THREE.Group();
    shelf.position.set(-1.36, 0, -1.22);
    shelf.rotation.y = 0.62;
    root.add(shelf);
    const W = 1.25, D = 0.32, boards = [];
    const put = (g, x, y, z) => boards.push(g.translate(x, y, z));
    put(hewn(0.09, 2.5, 0.36, 41, 0.02), -W / 2, 1.1, 0);
    put(hewn(0.09, 2.5, 0.36, 42, 0.02), W / 2, 1.1, 0);
    put(hewn(W, 2.2, 0.03, 43, 0.01), 0, 1.1, -D / 2);
    const levels = [0.35, 0.8, 1.26, 1.72];
    levels.forEach((y, i) => put(hewn(W, 0.045, D + 0.04, 44 + i, 0.012), 0, y, 0.01));
    add(mergeGeometries(boards), wood, { to: shelf });
    const spine = canvasTexture(64, 128, (g, w, h) => {
      g.fillStyle = '#e8e8e8';
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, rng(8), 90, ['#bbb', '#fff', '#999'], { len: [20, 60], wide: [2, 7], angle: 1.57, alpha: [0.1, 0.3] });
      g.fillStyle = '#e9b95c';
      for (const y of [12, 18, 46, 106, 112]) g.fillRect(0, y, w, 2.4);
      g.fillRect(22, 28, 20, 8);
    });
    const r = rng(51), books = [], cols = ['#7a2f2a', '#3d5a3a', '#8a5a2c', '#6b2c4b', '#34506a', '#8f7440', '#5d3a2a', '#4d4a6b', '#944a35'];
    levels.forEach((y, i) => {
      for (let x = -W / 2 + 0.08; x < W / 2 - 0.09;) {
        // gaps for the plant, the basket and the jar
        if ((i === 2 && x > -0.2 && x < 0.16) || (i === 1 && x > 0.02) || (i === 3 && x > 0.2) || (i === 0 && x < -0.2)) { x += 0.05; continue; }
        const t = r.in(0.028, 0.06), h = r.in(0.24, 0.35), d = r.in(0.17, 0.23), g = new THREE.BoxGeometry(t, h, d, 3, 1, 1), p = g.attributes.position;
        for (let j = 0; j < p.count; j++) if (p.getZ(j) > 0) p.setZ(j, p.getZ(j) + 0.012 * (1 - (p.getX(j) / (t / 2)) ** 2)); // a rounded spine
        g.computeVertexNormals();
        if (r() < 0.13) g.rotateZ(r.in(-0.16, 0.16));
        g.translate(x + t / 2, y + 0.022 + h / 2, 0.02);
        const c = new THREE.Color(r.pick(cols)).multiplyScalar(r.in(0.8, 1.25));
        books.push(tinted(g, (a, n, o) => o.copy(c)));
        x += t + 0.003;
      }
    });
    add(mergeGeometries(books), std({ map: spine, vertexColors: true, roughness: 0.7 }), { to: shelf });
    const weave = canvasTexture(256, 128, (g, w, h) => {
      for (let y = 0; y < h; y += 10) for (let x = 0; x < w; x += 16) {
        const o = (y / 10) % 2 ? 8 : 0;
        g.fillStyle = (x / 16 + y / 10) % 2 ? '#a67a45' : '#84592d';
        g.beginPath();
        g.ellipse(x + o, y + 5, 9, 5.4, 0, 0, TAU);
        g.fill();
      }
    }, { repeat: [3, 1] });
    const basket = std({ map: weave, side: THREE.DoubleSide });
    add(turned([[0.12, 0], [0.15, 0.02], [0.17, 0.1], [0.18, 0.17]], 24, 3), basket, { to: shelf, at: V(0.32, 0.825, 0.04), scale: [1.25, 1, 0.85] });
    add(turned([[0.05, 0], [0.085, 0.01], [0.1, 0.07], [0.085, 0.14], [0.1, 0.16]], 24), std({ color: '#9a5a36' }), { to: shelf, at: V(-0.02, 1.285, 0.04) });
    const pot = new Cards(), c = new THREE.Color(), q = rng(52);
    for (let i = 0; i < 70; i++) {
      const a = q() * TAU, d = q.in(0.02, 0.17), s = q.in(0.07, 0.12), out = V(Math.cos(a), 0.5, Math.sin(a)).normalize(), down = V(Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5).normalize(), k = q.in(0.8, 1.15);
      pot.add(V(-0.02 + Math.cos(a) * d, 1.46 + q.in(-0.12, 0.16) - d * 0.4, 0.06 + Math.sin(a) * d * 0.8).addScaledVector(down, s), down.multiplyScalar(-s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), out, c.setRGB(k, k, k));
    }
    add(pot.geometry(), leafGreen.ivy, { to: shelf });
  }

  // ---- table and cloth --------------------------------------------------------------------------------------------------
  add(sheet(150, 46, (u, v, q) => {
    const a = u * TAU, hem = 0.6 + 0.025 * Math.sin(a * 4 + 1);
    if (v < 0.42) { const r = (v / 0.42) * R; q.set(Math.cos(a) * r, TOP + 0.001 * Math.sin(a * 5) * v, Math.sin(a) * r); return; }
    const k = (v - 0.42) / 0.58, turn = Math.min(1, k * 14), fold = Math.sin(a * 13 + Math.sin(a * 3) * 1.3) * 0.5 + Math.sin(a * 21 + 2) * 0.24;
    const r = R + 0.016 * Math.sin((turn * Math.PI) / 2) + k * (0.05 + 0.062 * fold);
    q.set(Math.cos(a) * r, TOP - 0.016 * (1 - Math.cos((turn * Math.PI) / 2)) - k * hem, Math.sin(a) * r);
  }, (u, v) => { const a = u * TAU, s = (v < 0.42 ? (v / 0.42) * R : R + ((v - 0.42) / 0.58) * 0.6) * 1.15; return [Math.cos(a) * s, Math.sin(a) * s]; }), plum);
  add(new THREE.CylinderGeometry(0.1, 0.16, 0.7, 12), wood, { at: V(0, 0.37, 0) });
  {
    // the woven mat
    const map = canvasTexture(1024, 1024, (g, w) => {
      const r = rng(61);
      g.fillStyle = '#7d5c34';
      g.fillRect(0, 0, w, w);
      for (let k = 1; k < 24; k++) {
        const rad = (k / 24) * 508, n = Math.round(rad * 0.3);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + k * 0.3;
          g.save();
          g.translate(512 + Math.cos(a) * rad, 512 + Math.sin(a) * rad);
          g.rotate(a + Math.PI / 2 + (k % 2 ? 0.45 : -0.45));
          g.fillStyle = r.pick(['#b98f55', '#a47b45', '#c9a266', '#93703f']);
          g.beginPath();
          g.ellipse(0, 0, 12, 6.2, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      }
    });
    add(new THREE.CylinderGeometry(1.5, 1.51, 0.022, 72), [std({ color: '#8d6b3f' }), std({ map, roughness: 1 }), std({ color: '#8d6b3f' })], { at: V(0, 0.047, 0), cast: false });
  }

  // ---- chairs ------------------------------------------------------------------------------------------------------------
  const cushion = std({ map: paints.cloth(13, '#5f6b33', ['#4c5828', '#74803f', '#87924c', '#3f4a20'], 0.22), roughness: 1 });
  function chair(at, yaw, arms) {
    const c = new THREE.Group();
    c.position.copy(at);
    c.rotation.y = yaw;
    root.add(c);
    const parts = [], tube = (pts, rad, o = {}) => parts.push(taperTube(pts.map((p) => V(...p)), rad, { seg: 16, round: 9, uvLen: 0.8, ...o }));
    const seat = new THREE.ExtrudeGeometry(rounded(0.5, 0.48, 0.14), { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, 0.43, 0);
    const leg = (x, z) => tube([[x * 0.8, 0.45, z * 0.8], [x * 0.93, 0.25, z * 0.93], [x * 1.08, 0.04, z * 1.08]], (t) => 0.021 + 0.008 * Math.sin(t * 9) * (1 - t) - t * 0.004);
    for (const [x, z] of [[-0.22, 0.2], [0.22, 0.2], [-0.2, -0.2], [0.2, -0.2]]) leg(x, z);
    tube([[-0.2, 0.2, 0.19], [0, 0.205, 0.17], [0.2, 0.2, 0.19]], () => 0.011);
    tube([[-0.2, 0.22, 0], [0.2, 0.22, 0]], () => 0.011);
    // the bow of the back and its spindles, leaning back a little
    const lean = (y) => -0.2 - (y - 0.45) * 0.24;
    const bow = (x) => 0.45 + 0.56 * Math.sqrt(Math.max(0, 1 - (Math.abs(x) / 0.25) ** 3.2));
    tube([[-0.21, 0.45, lean(0.45)], [-0.25, 0.7, lean(0.7)], [-0.2, 0.93, lean(0.93)], [0, 1.02, lean(1.02)], [0.2, 0.93, lean(0.93)], [0.25, 0.7, lean(0.7)], [0.21, 0.45, lean(0.45)]], () => 0.017, { seg: 40 });
    for (let i = -3; i <= 3; i++) { const x = i * 0.055, y = bow(x * 1.18) - 0.005; tube([[x, 0.45, -0.2], [x * 1.18, y, lean(y)]], (t) => 0.0085 + 0.003 * Math.sin(t * 3.14), { seg: 6, round: 6 }); }
    if (arms) for (const s of [-1, 1]) {
      tube([[s * 0.25, 0.71, lean(0.71)], [s * 0.3, 0.7, -0.05], [s * 0.29, 0.69, 0.14], [s * 0.26, 0.685, 0.24]], (t) => 0.016 + 0.01 * ease((t - 0.6) * 2.5));
      tube([[s * 0.28, 0.69, 0.14], [s * 0.24, 0.45, 0.13]], () => 0.013, { seg: 8 });
    }
    add(mergeGeometries([seat, ...parts.map((g) => g.toNonIndexed())]), chairWood, { to: c });
    add(pillow(0.4, 0.38, 0.16), cushion, { to: c, at: V(0.01, arms ? 0.65 : 0.77, -0.15), turn: [-0.26, 0, 0.06] });
    return c;
  }
  chair(V(0.06, 0.05, -1.1), 0.05, false).scale.setScalar(1.12);
  const yours = chair(V(-0.86, 0.05, 1.28), Math.PI - 0.62, true);
  {
    const knit = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#bfa987';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) for (let y = -16; y < h; y += 8) {
        const up = (x / 16) % 2;
        g.strokeStyle = (y / 8) % 2 ? '#d9c6a4' : '#a58d69';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x, y + (up ? 16 : 0));
        g.lineTo(x + 16, y + (up ? 0 : 16));
        g.stroke();
      }
    }, { repeat: [1, 1] });
    const path = new THREE.CatmullRomCurve3([V(0, 0.62, -0.16), V(0, 0.85, -0.245), V(0, 1.02, -0.3), V(0, 1.045, -0.345), V(0, 1.01, -0.385), V(0, 0.8, -0.4), V(0, 0.36, -0.42)]);
    const at = V();
    add(sheet(26, 40, (u, v, q) => {
      path.getPointAt(v, at);
      const w = lerp(0.3, 0.36, v), f = Math.sin(u * 15 + v * 2) * 0.012 * (0.4 + v);
      q.set(-0.13 + (u - 0.5) * w, at.y - 0.03 * Math.abs(u - 0.35) * (v > 0.3 && v < 0.6 ? 2 : 0.5), at.z - f - (v > 0.55 ? 0.02 : 0));
    }, (u, v) => [u * 1.6, v * 4]), std({ map: knit, side: THREE.DoubleSide, roughness: 1 }), { to: yours });
    const r = rng(71), fringe = [];
    for (let i = 0; i < 26; i++) { const x = -0.13 + (i / 25 - 0.5) * 0.36; fringe.push(taperTube([V(x, 0.37, -0.445), V(x + r.in(-0.01, 0.01), 0.32, -0.45), V(x + r.in(-0.02, 0.02), 0.27, -0.445)], [0.005, 0.004, 0.002], { seg: 4, round: 5 })); }
    add(mergeGeometries(fringe), std({ color: '#cdb893' }), { to: yours });
  }

  // ---- things on the table ----------------------------------------------------------------------------------------------
  const onTable = (x, z) => V(x, TOP + 0.001, z);
  {
    // the lamp: a dome of amber glass in bronze
    const l = new THREE.Group();
    l.position.copy(onTable(LAMP.x, LAMP.z));
    root.add(l);
    add(turned([[0.085, 0], [0.09, 0.012], [0.06, 0.03], [0.022, 0.05], [0.018, 0.1], [0.03, 0.14], [0.02, 0.18], [0.014, 0.26], [0.014, 0.33]], 28), brass, { to: l });
    const glass = canvasTexture(512, 256, (g, w, h) => {
      const r = rng(81);
      const f = g.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, '#d8842a');
      f.addColorStop(0.55, '#ffc066');
      f.addColorStop(1, '#e3943a');
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 420, ['#fff0c0', '#d97a22', '#ffd88a', '#c9651a', '#f7a94a'], { len: [6, 26], wide: [5, 16], spread: 3, alpha: [0.12, 0.4] });
      g.fillStyle = '#2d1606';
      for (let i = 0; i < 8; i++) g.fillRect(i * 64 - 2.5, 0, 5, h);
      for (const y of [4, 196, 250]) g.fillRect(0, y, w, 5);
      for (let i = 0; i < 8; i++) { g.beginPath(); g.lineWidth = 4; g.strokeStyle = '#2d1606'; g.arc(i * 64 + 32, 196, 30, 0, Math.PI); g.stroke(); }
    });
    const shade = turned([[0.205, 0], [0.208, 0.03], [0.19, 0.09], [0.15, 0.15], [0.09, 0.195], [0.035, 0.212]], 40, 5);
    add(shade, new THREE.MeshStandardMaterial({ map: glass, emissiveMap: glass, emissive: '#ffb25a', emissiveIntensity: 1.7, side: THREE.DoubleSide, roughness: 0.3 }), { to: l, at: V(0, 0.27, 0), cast: false, get: false });
    add(turned([[0.04, 0], [0.045, 0.012], [0.02, 0.03], [0.026, 0.045], [0, 0.062]], 20), brass, { to: l, at: V(0, 0.478, 0), cast: false });
    add(new THREE.TorusGeometry(0.206, 0.006, 8, 48), brass, { to: l, at: V(0, 0.272, 0), turn: [Math.PI / 2, 0, 0], cast: false });
  }
  const quartz = (c, e, o = 1) => std({ color: c, emissive: e, emissiveIntensity: 0.28, roughness: 0.22, transparent: o < 1, opacity: o });
  {
    // a crescent moon of amethyst
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.075, 0.95, TAU - 0.95, false);
    s.absarc(0.042, 0, 0.061, TAU - 1.36, 1.36, true);
    const moon = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 4, curveSegments: 26 }).translate(0, 0, -0.006);
    add(moon, quartz('#b79ad6', '#6b3f99'), { at: onTable(-0.34, -0.1).add(V(0, 0.078, 0)), turn: [0, 0.35, 0.35] });
    // a lotus of rose quartz
    const petals = [];
    for (const [n, tilt, l, off] of [[8, 1.0, 0.052, 0], [7, 0.55, 0.056, 0.3], [4, 0.15, 0.05, 0.1]]) for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(1, 12, 10).scale(0.016, l / 2, 0.006).translate(0, l / 2, 0);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + 0.012 * Math.sin((p.getY(j) / l) * 2.4));
      g.rotateX(tilt).rotateY((i / n) * TAU + off);
      petals.push(g);
    }
    const lotus = mergeGeometries(petals);
    lotus.computeVertexNormals();
    add(lotus, quartz('#f0c8cc', '#a8606a'), { at: onTable(-0.21, 0.0).add(V(0, 0.004, 0)) });
    // an owl of clear quartz
    const owl = [turned([[0.03, 0], [0.036, 0.01], [0.044, 0.05], [0.04, 0.085], [0.034, 0.098], [0.038, 0.12], [0.03, 0.146], [0, 0.155]], 24).scale(1, 1, 0.86)];
    for (const sx of [-1, 1]) {
      owl.push(new THREE.ConeGeometry(0.011, 0.03, 8).rotateZ(-sx * 0.35).translate(sx * 0.024, 0.156, 0));
      owl.push(new THREE.SphereGeometry(1, 14, 10).scale(0.014, 0.042, 0.026).rotateZ(sx * 0.12).translate(sx * 0.04, 0.056, -0.002));
      owl.push(new THREE.TorusGeometry(0.0115, 0.003, 8, 18).translate(sx * 0.0135, 0.124, 0.031));
    }
    owl.push(new THREE.ConeGeometry(0.005, 0.014, 6).rotateX(2.6).translate(0, 0.113, 0.036));
    add(mergeGeometries(owl.map((g) => g.toNonIndexed())), quartz('#e9e3e6', '#7d6f8f', 0.93), { at: onTable(-0.16, -0.2), turn: [0, 0.15, 0] });
    // a bowl of fallen petals
    add(turned([[0.03, 0], [0.05, 0.005], [0.085, 0.03], [0.1, 0.048]], 28), std({ color: '#6d5236', side: THREE.DoubleSide, roughness: 0.5 }), { at: onTable(-0.66, 0.03) });
    const p = new Cards(), r = rng(91), c = new THREE.Color();
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r.in(0, 0.07), k = r.in(0.7, 1.2), s = 0.055; p.add(V(-0.66 + Math.cos(a) * d, TOP + 0.04 + r() * 0.02, 0.03 + Math.sin(a) * d - s / 2), V(0, r.in(-0.3, 0.3) * s, s), V(s, r.in(-0.4, 0.4) * s, 0), V(0, 1, 0.2).normalize(), c.setRGB(k, k * 0.62, k * 0.72)); }
    add(p.geometry(), leafMaterial(bloomTexture(4, '#e8b7c4', '#9c5a7c', '#5a2f3f', 0.7), { sway: 0, all: true }), { cast: false });
  }
  {
    // the jug of foxgloves and lace flowers
    const at = onTable(-0.68, -0.26);
    const glaze = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#cbb79a';
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, rng(92), 260, ['#e4d5bb', '#a98f6f', '#8d7152', '#d8c5a6'], { len: [6, 40], wide: [3, 12], spread: 3, alpha: [0.1, 0.35] });
    });
    add(turned([[0.05, 0], [0.06, 0.006], [0.088, 0.06], [0.092, 0.1], [0.066, 0.165], [0.05, 0.2], [0.062, 0.232]], 30), std({ map: glaze, side: THREE.DoubleSide, roughness: 0.55 }), { at });
    add(taperTube([V(0.05, 0.21, 0), V(0.115, 0.2, 0), V(0.125, 0.13, 0), V(0.085, 0.08, 0)], () => 0.01, { seg: 18 }), std({ map: glaze, roughness: 0.55 }), { at, turn: [0, 2.6, 0] });
    const r = rng(93), stems = [], bells = new Cards(), lace = new Cards(), green = new Cards(), c = new THREE.Color();
    for (let i = 0; i < 13; i++) {
      const a = r() * TAU, d = r.in(0.06, 0.2), h = r.in(0.36, 0.56), tip = V(at.x + Math.cos(a) * d, at.y + h, at.z + Math.sin(a) * d), foot = V(at.x, at.y + 0.18, at.z), mid = foot.clone().lerp(tip, 0.55).add(V(0, 0.05, 0));
      stems.push(taperTube([foot, mid, tip], [0.004, 0.0032, 0.002], { seg: 8, round: 5 }));
      if (i % 2) {
        for (let j = 0; j < 34; j++) { const b = r() * TAU, e = 0.055 * Math.sqrt(r()), s = 0.017; lace.add(V(tip.x + Math.cos(b) * e, tip.y + 0.012 - e * 0.25, tip.z + Math.sin(b) * e - s / 2), V(0, 0.2 * s, s), V(s, 0, 0), V(0, 1, 0.3).normalize(), c.setScalar(r.in(0.85, 1.1))); }
      } else {
        for (let j = 0; j < 12; j++) { const t = j / 12, q = mid.clone().lerp(tip, 0.1 + t * 0.9), b = r() * TAU, s = 0.048 * (1 - t * 0.55), out = V(Math.cos(b), -0.75, Math.sin(b)).normalize(); bells.add(q, out.clone().multiplyScalar(s), V(-Math.sin(b), 0, Math.cos(b)).multiplyScalar(s * 0.75), V(Math.cos(b), 0.3, Math.sin(b)).normalize(), c.setScalar(r.in(0.8, 1.1))); }
      }
      for (let j = 0; j < 3; j++) { const b = r() * TAU, s = r.in(0.08, 0.14), up = V(Math.cos(b), 0.5, Math.sin(b)).normalize(); green.add(foot.clone().lerp(mid, r.in(0.2, 0.9)), up.multiplyScalar(s), V(-Math.sin(b), 0, Math.cos(b)).multiplyScalar(s * 0.8), V(Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4).normalize(), c.setScalar(r.in(0.7, 1))); }
    }
    const bell = canvasTexture(64, 64, (g) => {
      const f = g.createLinearGradient(0, 64, 0, 0);
      f.addColorStop(0, '#8d5c99');
      f.addColorStop(1, '#dba7d6');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(24, 64); g.bezierCurveTo(8, 40, 12, 20, 2, 4); g.quadraticCurveTo(16, 12, 32, 1); g.quadraticCurveTo(48, 12, 62, 4); g.bezierCurveTo(52, 20, 56, 40, 40, 64);
      g.fill();
    });
    add(mergeGeometries(stems), std({ color: '#5f7a36' }));
    add(bells.geometry(), leafMaterial(bell, { sway: 0.002, all: true, glow: 0.8 }));
    add(lace.geometry(), leafMaterial(bloomTexture(5, '#ffffff', '#f2ecd8', '#d8d69a', 0.7), { sway: 0.002, all: true }), { cast: false });
    add(green.geometry(), leafMaterial(leafTexture('spray', 9), { color: '#6f8f3c', sway: 0.002, all: true, glow: 0.8 }));
  }
  {
    // a glass of water, and a folded cloth with a pressed fern
    const at = onTable(0.42, -0.13);
    const glass = new THREE.MeshStandardMaterial({ color: '#dfe9e2', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    add(turned([[0, 0.004], [0.038, 0.004], [0.04, 0.012], [0.05, 0.135], [0.047, 0.135], [0.037, 0.014]], 32, 0), glass, { at, cast: false, get: false });
    add(new THREE.CylinderGeometry(0.044, 0.037, 0.08, 28), new THREE.MeshStandardMaterial({ color: '#b9cfc2', transparent: true, opacity: 0.32, roughness: 0.02, depthWrite: false }), { at: at.clone().add(V(0, 0.054, 0)), cast: false, get: false });
    add(new THREE.TorusGeometry(0.049, 0.0016, 6, 36), new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#8a7a5a', roughness: 0.1 }), { at: at.clone().add(V(0, 0.135, 0)), turn: [Math.PI / 2, 0, 0], cast: false });
    const linen = std({ map: paints.cloth(15, '#d2bd9f', ['#b9a283', '#e4d3b6', '#eadcc2', '#a8906f'], 0.14), roughness: 1 });
    const fold = new THREE.Group();
    fold.position.copy(onTable(0.7, 0.06));
    fold.rotation.y = -0.42;
    root.add(fold);
    for (let i = 0; i < 3; i++) add(new THREE.ExtrudeGeometry(rounded(0.25 - i * 0.005, 0.15 - i * 0.004, 0.012), { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3 }).rotateX(-Math.PI / 2), linen, { to: fold, at: V(i * 0.002, 0.004 + i * 0.013, 0), turn: [0, i * 0.02, 0] });
    const pressed = canvasTexture(512, 256, (g) => {
      g.strokeStyle = g.fillStyle = '#7a4a20';
      g.lineWidth = 5;
      g.lineCap = 'round';
      const at = (t) => [40 + t * 430, 150 - Math.sin(t * 2.2) * 34];
      g.beginPath();
      for (let i = 0; i <= 20; i++) g.lineTo(...at(i / 20));
      g.stroke();
      for (let i = 2; i < 21; i++) for (const side of [-1, 1]) {
        const t = i / 21, l = 92 * Math.sin(Math.PI * (0.2 + 0.8 * t)) + 8, n = Math.round(l / 9), a = side * 1.1 - 0.05;
        const [x, y] = at(t);
        for (let k = 0; k <= n; k++) { // each little leaf along its rib
          const d = (k / n) * l, w = 8 * (1 - (k / n) * 0.75);
          g.beginPath();
          g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, w, 3.2, a + side * 0.9, 0, TAU);
          g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, w, 3.2, a - side * 0.9, 0, TAU);
          g.fill();
        }
      }
    });
    add(new THREE.PlaneGeometry(0.21, 0.105).rotateX(-Math.PI / 2), std({ map: pressed, transparent: true, roughness: 1 }), { to: fold, at: V(0, 0.0465, 0), turn: [0, 0.35, 0], cast: false });
  }

  // ---- lanterns and the curtain -------------------------------------------------------------------------------------------
  const lights = [];
  const lantern = (at, hung) => {
    const g = new THREE.Group();
    g.position.copy(at);
    root.add(g);
    const parts = [turned([[0.075, 0], [0.08, 0.01], [0.06, 0.025]], 6, 0), turned([[0.075, 0.2], [0.085, 0.215], [0.05, 0.255], [0.02, 0.275], [0.012, 0.3], [0, 0.305]], 6, 0)];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; parts.push(new THREE.CylinderGeometry(0.005, 0.005, 0.19, 5).translate(Math.sin(a) * 0.068, 0.113, Math.cos(a) * 0.068)); }
    parts.push(new THREE.TorusGeometry(0.022, 0.004, 6, 16).translate(0, 0.325, 0));
    if (hung) parts.push(taperTube([V(0, 0.34, 0), V(0.0, 0.43, 0), V(0.06, 0.47, -0.03), V(0.12, 0.42, -0.05)], () => 0.008, { seg: 16, round: 6 }));
    add(mergeGeometries(parts.map((p) => p.toNonIndexed())), iron, { to: g });
    add(turned([[0, 0.02], [0.018, 0.04], [0.026, 0.07], [0.012, 0.12], [0, 0.15]], 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc56a').multiplyScalar(3) }), { to: g, cast: false, get: false });
    add(new THREE.CylinderGeometry(0.064, 0.064, 0.175, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb04d', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), { to: g, at: V(0, 0.112, 0), cast: false, get: false });
    const halo = glow(at.clone().add(V(0, 0.1, 0)), 0.95, '#ff9a3c', 0.5);
    root.add(halo);
    const light = new THREE.PointLight('#ff9d45', 1.5, 4.5, 2);
    light.position.copy(at).add(V(0, 0.12, 0.08));
    root.add(light);
    lights.push({ light, halo, base: 1.5, seed: at.x * 7 });
  };
  lantern(V(1.8, 1.42, 2.2), true);
  lantern(V(-1.62, ground(-1.66, 2.95) + 0.55, 2.93), false);
  add(sheet(60, 40, (u, v, q) => {
    // hung from the beam, drawn back to the post by its tie
    const y = lerp(HIGH, 0.1, v), tie = Math.exp(-(((y - 1.12) / 0.34) ** 2)), low = ease((1.12 - y) / 1);
    const w = lerp(lerp(0.75, 0.42, ease(v * 1.6)), 0.16, tie) + low * 0.14 * (1 - tie), right = 1.86;
    const f = Math.sin(u * 34) * 0.036 * (1 - tie * 0.6) + Math.sin(u * 13 + 1) * 0.025;
    q.set(right - (1 - u) * w, y, 2.02 + f);
  }, (u, v) => [u * 1.1, v * 2.6]), plum);
  add(new THREE.TorusGeometry(0.085, 0.014, 8, 24), std({ color: '#b98f4c' }), { at: V(1.78, 1.12, 2.02), turn: [Math.PI / 2, 0.12, 0], scale: [1.05, 0.7, 1.3] });

  // ---- Dani's three piles ------------------------------------------------------------------------------------------------
  const shape = rounded(CARD.w, CARD.h, 0.011);
  const backs = await Promise.all([1, 2, 3].map((i) => tex.loadAsync(new URL(`../../places/oracle/pile-${i}.webp`, import.meta.url).href)));
  for (const t of backs) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  const backMats = backs.map((map) => std({ map, roughness: 0.95 }));
  const edge = std({ map: canvasTexture(8, 128, (g, w, h) => { for (let y = 0; y < h; y++) { g.fillStyle = y % 4 < 2 ? '#e6dcc6' : '#98896f'; g.fillRect(0, y, w, 1); } }, { repeat: [1, 1] }) });
  const piles = PILES.map((at, i) => {
    const g = new THREE.Group();
    g.position.copy(at);
    g.rotation.y = [0.07, -0.03, -0.08][i];
    root.add(g);
    const body = new THREE.ExtrudeGeometry(shape, { depth: CARD.deck, bevelEnabled: false, curveSegments: 6 });
    const p = body.attributes.position, u = body.attributes.uv;
    for (let j = 0; j < p.count; j++) u.setXY(j, 0.5, p.getZ(j) / CARD.deck);
    const block = add(body.rotateX(-Math.PI / 2), edge, { to: g, at: V(0, 0.002, 0) });
    const top = add(fitUV(new THREE.ShapeGeometry(shape, 6), CARD.w, CARD.h).rotateX(-Math.PI / 2), backMats[i], { to: g, at: V(0, CARD.deck + 0.003, 0), cast: false });
    // the crystal that lies by it in Dani's photo: fluorite, lapis, tiger's eye
    const map = canvasTexture(128, 64, (c, w, h) => {
      const r = rng(120 + i), cols = [['#6b3f7d', '#3f8f7d', '#8d4a8f', '#2f6f6a'], ['#1f2f8c', '#2b45b0', '#17236b', '#3d5bc4'], ['#6b4a1c', '#b8873a', '#3d2810', '#d9ab55']][i];
      const f = c.createLinearGradient(0, 0, w, 0);
      cols.forEach((k, j) => f.addColorStop(j / 3, k));
      c.fillStyle = f;
      c.fillRect(0, 0, w, h);
      strokes(c, w, h, r, 120, cols, { len: [8, 40], wide: [2, 6], angle: i === 2 ? 0.1 : 1.5, spread: i === 2 ? 0.1 : 1.2, alpha: [0.2, 0.5] });
      if (i === 1) { c.fillStyle = '#e8c56a'; for (let j = 0; j < 40; j++) c.fillRect(r() * w, r() * h, 1.6, 1.6); }
    });
    const tip = mergeGeometries([new THREE.CylinderGeometry(0.019, 0.02, 0.1, 6).toNonIndexed(), new THREE.ConeGeometry(0.019, 0.036, 6).translate(0, 0.068, 0).toNonIndexed()]);
    tip.computeVertexNormals();
    add(tip, std({ map, roughness: 0.16, flatShading: true, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.22 }), { to: g, at: V(0, 0.019, CARD.h / 2 + 0.045), turn: [0, 0.1, Math.PI / 2] });
    const aura = glow(V(0, 0.08, 0), 0.62, '#ffc873', 0);
    g.add(aura);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.44), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.06, 0.03);
    hit.userData.pile = i + 1;
    g.add(hit);
    return { group: g, block, top, aura, hit, lift: 0 };
  });

  // the cards that rise: one set, dressed as the pile that was chosen
  const face = canvasTexture(420, 700, (g, w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, '#2c1a3d');
    f.addColorStop(1, '#16281f');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c377';
    g.lineWidth = 7;
    g.strokeRect(20, 20, w - 40, h - 40);
    g.lineWidth = 2.5;
    g.strokeRect(34, 34, w - 68, h - 68);
    // a pressed fern in gold
    g.fillStyle = '#f0d08c';
    g.strokeStyle = '#f0d08c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(210, 600);
    g.quadraticCurveTo(225, 350, 210, 110);
    g.stroke();
    for (let i = 0; i < 17; i++) {
      const k = i / 17, y = 570 - k * 450, l = 140 * Math.sin(Math.PI * (0.2 + 0.8 * (1 - k))) * (1 - k * 0.5) + 10;
      for (const s of [-1, 1]) { g.save(); g.translate(214, y); g.rotate(s * 0.5); g.beginPath(); g.ellipse((s * l) / 2, 0, l / 2, 9 - k * 4, 0, 0, TAU); g.fill(); g.restore(); }
    }
    for (const [x, y] of [[70, 80], [350, 80], [70, 620], [350, 620]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, d = i % 2 ? 6 : 20; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); }
  });
  const faceMat = std({ map: face, emissiveMap: face, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.45 });
  const plane = fitUV(new THREE.ShapeGeometry(shape, 6), CARD.w, CARD.h);
  const fan = Array.from({ length: 7 }, () => {
    const g = new THREE.Group();
    const b = add(plane, backMats[0], { to: g, at: V(0, 0, 0.0008) });
    add(plane, faceMat, { to: g, at: V(0, 0, -0.0008), turn: [0, Math.PI, 0], cast: false });
    g.visible = false;
    root.add(g);
    return { group: g, back: b };
  });

  // ---- the ball and its veil ------------------------------------------------------------------------------------------------
  const RB = 0.15;
  add(turned([[0.1, 0], [0.105, 0.01], [0.08, 0.022], [0.06, 0.035], [0.07, 0.05], [0.098, 0.07], [0.092, 0.078], [0.075, 0.07]], 36), brass, { at: onTable(BALL.x, BALL.z) });
  const eyeCube = new THREE.WebGLCubeRenderTarget(phone ? 256 : 384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.CubeCamera(0.17, 60, eyeCube);
  eye.position.copy(BALL);
  root.add(eye);
  const ballU = { tEnv: { value: eyeCube.texture }, uTime: time, uWake: { value: 0 } };
  const ball = add(new THREE.SphereGeometry(RB, 64, 48), new THREE.ShaderMaterial({
    uniforms: ballU,
    vertexShader: 'varying vec3 vN, vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform samplerCube tEnv; uniform float uTime, uWake; varying vec3 vN, vW;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      void main() {
        vec3 N = normalize(vN), I = normalize(vW - cameraPosition), d1 = refract(I, N, 1.0 / 1.5);
        float go = -2.0 * dot(d1, N); vec3 p2 = N + d1 * go, d2 = refract(d1, -normalize(p2), 1.5);
        if (dot(d2, d2) < 0.01) d2 = reflect(d1, -normalize(p2));
        vec3 through = textureLod(tEnv, d2, 0.6).rgb * vec3(0.96, 0.95, 1.0), shine = textureLod(tEnv, reflect(I, N), 0.0).rgb;
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-I, N), 0.0), 5.0);
        // mist inside it, stirring when it wakes
        float mist = 0.0; vec3 q = N; for (int i = 0; i < 5; i++) { q += d1 * go * 0.2; vec3 s = q * 2.2; float a = uTime * 0.25 + length(q) * 2.0 * uWake; s.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * s.xz; mist += smoothstep(0.45, 0.8, n(s + vec3(0.0, uTime * 0.12, 0.0)) * 0.65 + n(s * 2.3) * 0.35) * (1.0 - dot(q, q) * 0.6); }
        mist *= 0.2; float core = pow(clamp(go * 0.5, 0.0, 1.0), 3.0);
        vec3 wake = mix(vec3(0.55, 0.32, 0.85), vec3(1.0, 0.72, 0.36), smoothstep(0.2, 0.8, mist + core * 0.5));
        vec3 col = mix(through, vec3(0.75, 0.72, 0.8) * 0.5, mist * 0.45) * (1.0 - 0.55 * uWake) + wake * (mist * 2.6 + core * 0.5) * uWake;
        col = mix(col, shine, fres); gl_FragColor = vec4(col, 1.0); }`,
  }), { at: BALL });
  const ballGlow = glow(BALL.clone(), 1.1, '#b48cff', 0);
  root.add(ballGlow);
  const ballLight = new THREE.PointLight('#c79bff', 0, 3, 2);
  ballLight.position.copy(BALL).add(V(0, 0.1, 0.22));
  root.add(ballLight);

  const lace = canvasTexture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(250,232,214,.5)';
    g.lineWidth = 1.3;
    for (let i = 0; i < w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = 'rgba(248,226,206,.16)';
    g.fillRect(0, 0, w, h);
    const r = rng(131);
    g.lineWidth = 3;
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = r() * h, s = r.in(14, 30);
      g.strokeStyle = g.fillStyle = `rgba(255,240,224,${r.in(0.55, 0.85)})`;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos((k / 6) * TAU) * s * 0.55, y + Math.sin((k / 6) * TAU) * s * 0.55, s * 0.36, s * 0.17, (k / 6) * TAU, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(x, y, s * 1.5, r() * 6, r() * 6 + 2.4); g.stroke();
    }
  }, { repeat: [1, 1] });
  const NU = 96, NV = 34;
  const reach = (a) => 0.36 * (1 + 0.16 * Math.abs(Math.cos(a * 2)) ** 1.5);
  const draped = (u, v, q) => {
    const a = u * TAU, s = v * reach(a), bend = 1.45, rr = RB + 0.004, over = bend * rr;
    const fold = Math.sin(a * 9 + 0.6) * 0.5 + Math.sin(a * 14) * 0.25;
    if (s < over) { const k = s / rr; q.set(Math.cos(a) * Math.sin(k) * rr, Math.cos(k) * rr, Math.sin(a) * Math.sin(k) * rr); }
    else {
      const l = s - over, fall = BALL.y - TOP + Math.cos(bend) * rr - 0.006, down = Math.min(l, fall), out = Math.max(0, l - fall);
      const r = Math.sin(bend) * rr + (down / fall) * (0.03 + 0.028 * fold) + out;
      q.set(Math.cos(a) * r, Math.cos(bend) * rr - down + out * 0.01 + (out > 0 ? 0.006 * (1 + fold) : 0), Math.sin(a) * r);
    }
  };
  const heap = (u, v, q) => {
    const a = u * TAU, r = v * (0.17 + 0.03 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 8)), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const fold = 0.5 + 0.5 * Math.sin((x * 0.8 + z) * 46 + noise(x * 9 + 5, z * 9, 2) * 5);
    q.set(0.26 + x * 1.15, TOP - BALL.y + 0.006 + fold * 0.02 * (1 - v * v * 0.7), -0.3 + z * 0.8);
  };
  const veilGeo = sheet(NU, NV, draped, (u, v) => { const a = u * TAU, s = v * reach(a) * 2.6; return [0.5 + Math.cos(a) * s, 0.5 + Math.sin(a) * s]; });
  const from = veilGeo.attributes.position.array.slice(), to = sheet(NU, NV, heap).attributes.position.array;
  const veil = add(veilGeo, new THREE.MeshStandardMaterial({ map: lace, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9, color: '#ffe9d6' }), { at: BALL, cast: false });
  veil.renderOrder = 2;
  let veilAt = 0;
  function setVeil(t) {
    if (Math.abs(t - veilAt) < 1e-4) return;
    veilAt = t;
    const p = veilGeo.attributes.position, a = p.array;
    for (let k = 0; k < p.count; k++) {
      const v = Math.floor(k / (NU + 1)) / NV, x = clamp(t * 1.25 - v * 0.25), i = k * 3;
      // up and off the ball, across behind it, then down
      const go = ease((x - 0.25) / 0.5), lift = Math.min(ease(x / 0.35), ease((1 - x) / 0.4)) * 0.33;
      a[i] = lerp(from[i], to[i], go);
      a[i + 1] = lerp(from[i + 1], to[i + 1], go) + lift + Math.sin(v * 9 + t * 8) * 0.012 * lift * 3;
      a[i + 2] = lerp(from[i + 2], to[i + 2], go);
    }
    p.needsUpdate = true;
    veilGeo.computeVertexNormals();
  }

  // ---- light and air --------------------------------------------------------------------------------------------------------
  const sun = new THREE.DirectionalLight('#ffc678', 4.2);
  sun.position.copy(SUN).multiplyScalar(16);
  sun.target.position.set(0, 0.5, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const lampLight = new THREE.PointLight('#ffa550', 3.4, 9, 1.7);
  lampLight.position.copy(LAMP).add(V(0, 0.02, 0));
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024);
  Object.assign(lampLight.shadow.camera, { near: 0.06, far: 8 });
  lampLight.shadow.bias = -0.002;
  lampLight.shadow.normalBias = 0.02;
  lampLight.shadow.radius = 4;
  const fill = new THREE.DirectionalLight('#d9c3c0', 0.95);
  fill.position.set(-2, 5, 8);
  root.add(sun, sun.target, lampLight, fill, new THREE.HemisphereLight('#a8b3a4', '#54402a', 1.15));
  const lampGlow = glow(LAMP.clone(), 1.5, '#ff9a40', 0.42);
  root.add(lampGlow);
  lights.push({ light: lampLight, halo: lampGlow, base: 3.4, seed: 1 });
  const air = motes(7, phone ? 60 : 130, new THREE.Box3(V(-3, 0.3, -5), V(3.5, 2.6, 4)), { size: 0.022 });
  root.add(air);
  // light coming down between the trees
  const ray = canvasTexture(64, 256, (g, w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, 'rgba(255,255,255,.9)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const e = g.createLinearGradient(0, 0, w, 0);
    e.addColorStop(0, 'rgba(0,0,0,0)');
    e.addColorStop(0.5, 'rgba(0,0,0,1)');
    e.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = e;
    g.fillRect(0, 0, w, h);
  });
  const rays = [[2.1, 2.2, -5, 1.1, 0.1], [2.9, 2.3, -6.5, 1.5, 0.12], [1.2, 2.4, -7, 0.9, 0.09], [3.9, 2.2, -7.4, 1.2, 0.1]].map(([x, y, z, w, o]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 7), new THREE.MeshBasicMaterial({ map: ray, color: '#ffd38a', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.rotation.z = -0.5;
    m.userData.base = o;
    root.add(m);
    return m;
  });

  return {
    root, piles, fan, backMats, ball, ballU, ballGlow, ballLight, setVeil, lights, rays, air, sun,
    lampColor: new THREE.Color('#ffa550'),
    /** Takes the picture the ball bends, with the ball and its veil out of the way. */
    look(renderer, scene) {
      ball.visible = veil.visible = ballGlow.visible = false;
      eye.update(renderer, scene);
      ball.visible = veil.visible = ballGlow.visible = true;
    },
  };
}
