// The workshop: the things the Garden's places are made of (ground, woods, sky, stone, lanterns, flowers, water), each
// drawn from a seed, after the paintings in art/. A place asks for what it needs and calls nothing it doesn't.
import * as THREE from '../../vendor/three/three.module.js';
import {
  bloomTexture, boulder, canvasTexture, Cards, clamp, drift, ease, fbm, fern, flagstone, glow, growTree, hewn, ivy, leafMaterial, leafTexture, lerp,
  mergeGeometries, motes, noise, overhead, paints, petalTexture, pillow, rng, rounded, sheet, strokes, taperTube, TAU, time, tinted, turned, V,
} from './kit.js';
import { butterflies, flowerHead, flowerPaint, Heads, lawn, petals, tufts } from './living.js';

const hex = (c) => new THREE.Color(c);
/** Puts geometries of different makes into one mesh. */
export function join(list) {
  const keep = list.some((g) => g.attributes.color) ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
  return mergeGeometries(list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!keep.includes(k)) n.deleteAttribute(k);
    if (keep.length === 4 && !n.attributes.color) n.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 3).fill(1), 3));
    return n;
  }));
}
/** Bends a geometry whose x is a length into an arc: upright (an arch, in x and y) or flat (a round wall, in x and z). */
export function bend(g, radius, from, flat = false) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = from + p.getX(i) / radius;
    if (flat) { const r = radius + p.getZ(i); p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r); }
    else { const r = radius + p.getY(i); p.setXYZ(i, -Math.cos(a) * r, Math.sin(a) * r, p.getZ(i)); }
  }
  g.computeVertexNormals();
  return g;
}

/** `plain`: for tools/island, which stands a place among its own grass: flat flowers, and no lawn. `dense`: how thick the grass is, 1 for a good graphics card. */
export function workshop({ phone = false, plain = false, dense = 1 } = {}) {
  const root = new THREE.Group();
  const updates = [], befores = [], flames = [], sized = [];
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const add = (geo, mat, { at, turn, cast = true, get = true, scale, to = root, order } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    if (at) m.position.copy(Array.isArray(at) ? V(...at) : at);
    if (turn) m.rotation.set(...turn);
    if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    m.castShadow = cast;
    m.receiveShadow = get;
    if (order !== undefined) m.renderOrder = order;
    to.add(m);
    return m;
  };
  const group = (at, yaw = 0, to = root) => { const g = new THREE.Group(); if (at) g.position.copy(Array.isArray(at) ? V(...at) : at); g.rotation.y = yaw; to.add(g); return g; };

  // ---- paint, made once when first asked for ----------------------------------------------------------------------------
  const made = new Map();
  const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
  /** Lets the light catch what is painted: what is dark lies deep. */
  const relief = (m, k) => { if (!phone) { m.bumpMap = m.map; m.bumpScale = k; } return m; };
  const mats = {
    get wood() { return once('wood', () => relief(std({ map: paints.wood(1), roughness: 0.8 }), 1.2)); },
    get dark() { return once('dark', () => std({ map: paints.wood(9, '#5a3219', ['#2e170a', '#3f2111', '#7a4524', '#94582e', '#21100a']), roughness: 0.42 })); },
    get bark() { return once('bark', () => relief(std({ map: paints.bark(2) }), 5)); },
    /** Bark with its own vertex tints (moss on the weather side). */
    get mossBark() { return once('mossBark', () => relief(std({ map: paints.bark(2), vertexColors: true }), 5)); },
    get stone() { return once('stone', () => relief(std({ map: paints.stone(3), vertexColors: true, roughness: 0.92 }), 2.4)); },
    /** Living rock: boulders and outcrops. */
    get rock() { return once('rock', () => relief(std({ map: paints.rock(6), vertexColors: true, roughness: 0.94 }), 2.4)); },
    /** Dressed stone: speckled, with no grain to it. Give it geometry that has been through `planar`. */
    get masonry() { return once('masonry', () => std({ vertexColors: true, roughness: 0.95, map: canvasTexture(256, 256, (g, W, H) => {
      const q = rng(14);
      g.fillStyle = '#cfc6c4';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { const x = q() * W, y = q() * H, t = q.in(2, 15); g.globalAlpha = q.in(0.05, 0.22); g.fillStyle = q.pick(['#f3ecea', '#a79a9c', '#8d8088', '#e4d9d2', '#b5a7a2']); for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { if (x + ox < -20 || x + ox > W + 20 || y + oy < -20 || y + oy > H + 20) continue; g.beginPath(); g.ellipse(x + ox, y + oy, t, t * q.in(0.5, 0.9), q() * 3, 0, TAU); g.fill(); } }
      g.globalAlpha = 0.5;
      g.fillStyle = '#6d6068';
      for (let i = 0; i < 120; i++) g.fillRect(q() * W, q() * H, q.in(1, 3), q.in(1, 3));
    }, { repeat: [1, 1] }) })); },
    get brass() { return once('brass', () => std({ color: '#c9963f', metalness: 0.46, roughness: 0.36, emissive: '#3a2206', emissiveIntensity: 0.4 })); },
    get iron() { return once('iron', () => std({ color: '#2b2522', metalness: 0.5, roughness: 0.5 })); },
    get birch() {
      return once('birch', () => std({ map: canvasTexture(256, 512, (g, W, H) => {
        const r = rng(44);
        g.fillStyle = '#d9d3c4';
        g.fillRect(0, 0, W, H);
        strokes(g, W, H, r, 300, ['#f0ebdf', '#c5bdac', '#b3a995', '#e6dfd0'], { len: [20, 80], wide: [4, 14], angle: 0, spread: 0.25, alpha: [0.12, 0.4] });
        for (let i = 0; i < 62; i++) {
          const x = r() * W, y = r() * H, l = r.in(6, 46), t = r.in(1.5, 5);
          g.fillStyle = `rgba(38,30,26,${r.in(0.45, 0.95)})`;
          for (const ox of [-W, 0, W]) { g.beginPath(); g.ellipse(x + ox, y, l, t, r.in(-0.12, 0.12), 0, TAU); g.fill(); }
        }
        for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * H; g.fillStyle = '#2a211d'; g.beginPath(); g.ellipse(x, y, 13, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - 26, y + 14); g.quadraticCurveTo(x, y - 22, x + 26, y + 14); g.lineWidth = 4; g.strokeStyle = '#2a211d'; g.stroke(); }
      }, { repeat: [1, 1] }), roughness: 0.75 }));
    },
  };
  /** Leaf paint by kind and colour. */
  const leaf = (kind, color, o = {}) => once(`leaf|${kind}|${color}|${JSON.stringify(o)}`, () => leafMaterial(leafTexture(kind, { spray: 5, ivy: 3, fern: 7, grass: 8 }[kind] ?? 5), { color, sway: kind === 'ivy' ? 0.006 : 0.03, all: kind === 'spray' || kind === 'ivy', glow: 1.2, ...o }));
  const BLOOMS = {
    violet: [5, '#e9dcff', '#8a63cf', '#f5d66b', 0.62], white: [6, '#fffdf2', '#efe8d0', '#e6c04e', 0.5], pink: [5, '#ffe3ef', '#c9699c', '#f2d27a', 0.62], lilac: [4, '#f3e6ff', '#a884d8', '#e8d9a0', 0.75],
    aster: [13, '#f1e4ff', '#b28be0', '#eec04a', 0.26], clematis: [6, '#e8ccf5', '#9a5fc4', '#f3e3b0', 0.6], magnolia: [6, '#fff3f6', '#f0c6d6', '#d9a94f', 0.55], lavender: [4, '#d9c4ff', '#7d5fc4', '#b9a0ee', 0.8], gold: [6, '#fff0bd', '#e0a43c', '#8d5a1c', 0.5], lupin: [4, '#f5d7f5', '#b362b8', '#f3e3b0', 0.8],
  };
  const petalOf = new Map(); // (a bloom's paint, and the paint of one petal of it)
  const bloom = (kind, o = {}) => once(`bloom|${kind}|${JSON.stringify(o)}`, () => { const m = leafMaterial(bloomTexture(...BLOOMS[kind]), { sway: 0.013, all: true, glow: 0.8, ...o }); petalOf.set(m, () => once(`petal|${kind}`, () => leafMaterial(petalTexture(BLOOMS[kind][1], BLOOMS[kind][2], BLOOMS[kind][4]), { sway: 0.002, all: true, glow: 0.4 }))); return m; });
  // cards of one paint go into one mesh
  const decks = new Map();
  const deck = (mat, o = {}) => { if (!decks.has(mat)) decks.set(mat, { cards: new Cards(), o }); return decks.get(mat).cards; };
  // flowers have heads of their own, one shape for each kind, stood many times
  const posies = new Map();
  const heads = (kind, o = {}) => { if (plain || !BLOOMS[kind]) return deck(bloom(kind, o), { cast: false }); const key = `${kind}|${JSON.stringify(o)}`; if (!posies.has(key)) posies.set(key, { kind, o, heads: new Heads() }); return posies.get(key).heads; };

  // ---- ground -------------------------------------------------------------------------------------------------------------
  let ground = () => 0, pathDistance = () => 99, soilAt = (x, z, c) => c.set('#5d452c');
  /**
   * The lie of the land. `paths`: lists of [x, z]; `clear`: rounds kept level [x, z, r]; `shape(x, z, y)` has the last word
   * on height; `tint(x, z, d, colour)` on colour.
   */
  /** Takes ground that is already there: its height, how far off its path a point lies, and the colour of its soil. */
  const stand = (o) => { ground = o.ground; pathDistance = o.pathDistance; soilAt = o.soil; };
  function land({ paths = [], width = 0.6, clear = [], size = 32, rise = 2.2, rough = 0.55, shape, tint, soil = '#5d452c', moss = '#5f7329', deep = '#3a4a20', litter = '#7a5a30', pathColor, seed = 7 }) {
    const samples = paths.flatMap((p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => V(x, 0, z))).getPoints(Math.max(40, p.length * 14)));
    pathDistance = (x, z) => {
      let d = 99;
      for (const [cx, cz, r] of clear) d = Math.min(d, Math.max(0, Math.hypot(x - cx, z - cz) - r));
      for (const p of samples) d = Math.min(d, Math.hypot(x - p.x, z - p.z));
      return d;
    };
    ground = (x, z) => {
      const d = pathDistance(x, z), off = ease((d - width) / 2.6), far = Math.hypot(x, z);
      const y = off * ((fbm(x * 0.35 + seed, z * 0.35) - 0.35) * rough + (fbm(x * 1.6, z * 1.6 + 3) - 0.5) * 0.1) + ease((far - 10) / 18) * off * rise - 0.015;
      return shape ? shape(x, z, y) : y;
    };
    const g = new THREE.PlaneGeometry(size * 2, size * 2, 200, 200).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
    const f = (a) => Math.sign(a) * (Math.abs(a) / size) ** 1.7 * size;
    for (let i = 0; i < p.count; i++) { const x = f(p.getX(i)), z = f(p.getZ(i)); p.setXYZ(i, x, ground(x, z), z); uv.setXY(i, x * 0.6, z * 0.6); }
    g.computeVertexNormals();
    const C = { soil: hex(soil), moss: hex(moss), deep: hex(deep), litter: hex(litter), path: pathColor && hex(pathColor) };
    soilAt = (x, z, c) => {
      const d = pathDistance(x, z), q = fbm(x * 1.1, z * 1.1, 4), h = fbm(x * 0.5 + 9, z * 0.5);
      c.copy(C.soil).lerp(C.moss, ease((d - width * 0.6 + (q - 0.5) * 1.3) * 1.5));
      c.lerp(C.deep, ease((h - 0.45) * 3) * 0.6).lerp(C.litter, ease((q - 0.6) * 5) * 0.45);
      if (C.path) c.lerp(C.path, ease((width + 0.12 - d + (q - 0.5) * 0.35) * 4));
      tint?.(x, z, d, c);
      return c;
    };
    tinted(g, (a, n, c) => soilAt(a.x, a.z, c));
    add(g, std({ map: paints.ground(4), vertexColors: true, roughness: 1 }), { cast: false }).name = 'land';
    return ground;
  }
  /**
   * A floor of fitted, many-sided stones, painted: lay the material on a flat shape whose uv covers `size` metres square.
   * `tones`: the stones' colours; `gap`: the joint's colour; `moss`: how often a joint is green.
   */
  function paving({ size = 9, step = 0.8, seed = 1, tones = ['#dcbf98', '#e6cdaa', '#cfae86', '#d8b78f'], gap = '#7c5c40', moss = 0.4, px = phone ? 1024 : 2048, rough = 0.92 } = {}) {
    const r = rng(seed), n = Math.ceil(size / step) + 2, at = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at.push([(i - 0.5 + (j % 2) * 0.5 + r.in(-0.27, 0.27)) * step, (j - 0.5 + r.in(-0.27, 0.27)) * step]);
    const cells = at.map(([x, y], k) => {
      let poly = [[x - step * 1.6, y - step * 1.6], [x + step * 1.6, y - step * 1.6], [x + step * 1.6, y + step * 1.6], [x - step * 1.6, y + step * 1.6]];
      at.forEach(([u, v], q) => {
        const dx = u - x, dy = v - y, d = Math.hypot(dx, dy);
        if (q === k || d > step * 2.6) return;
        const side = (p) => (p[0] - x) * (dx / d) + (p[1] - y) * (dy / d) - d / 2 + 0.011, out = [];
        poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b); if (sa <= 0) out.push(a); if (sa * sb < 0) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
        poly = out;
      });
      return poly;
    });
    const shades = cells.map(() => [r.pick(tones), r.in(-0.09, 0.09)]);
    const draw = (relief) => (g, W) => {
      const k = W / size, q = rng(seed + 5), path = (poly, grow = 0) => { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length; g.beginPath(); poly.forEach((p, i) => { const b = poly[(i + 1) % poly.length], s = 1 + grow, mx = cx + ((p[0] + b[0]) / 2 - cx) * s, my = cy + ((p[1] + b[1]) / 2 - cy) * s, px1 = cx + (b[0] - cx) * s, py1 = cy + (b[1] - cy) * s, c = poly[(i + 2) % poly.length], nx = cx + ((b[0] + c[0]) / 2 - cx) * s, ny = cy + ((b[1] + c[1]) / 2 - cy) * s; if (!i) g.moveTo(mx * k, my * k); const t = 0.82; g.lineTo((mx + (px1 - mx) * t) * k, (my + (py1 - my) * t) * k); g.quadraticCurveTo(px1 * k, py1 * k, (nx + (px1 - nx) * t) * k, (ny + (py1 - ny) * t) * k); }); g.closePath(); };
      g.fillStyle = relief ? '#303030' : gap; g.fillRect(0, 0, W, W);
      if (!relief) for (let i = 0; i < 900 * moss * 3; i++) { g.globalAlpha = 0.4; g.fillStyle = q.pick(['#64713a', '#4f5c30', '#7b8446']); g.beginPath(); g.arc(q() * W, q() * W, q.in(2, 12) * (k / 230), 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      cells.forEach((poly, i) => {
        if (poly.length < 3) return;
        if (relief) { path(poly); g.fillStyle = '#9a9a9a'; g.fill(); path(poly, -0.05); g.fillStyle = '#c4c4c4'; g.fill(); return; }
        const c = new THREE.Color(shades[i][0]).offsetHSL(0, 0, shades[i][1] * 0.5), css = (v, m) => `#${c.clone().lerp(hex(v), m).getHexString()}`;
        path(poly); g.fillStyle = css('#4b3320', 0.3); g.fill();
        path(poly, -0.02); g.fillStyle = css('#fff3d8', 0.22); g.fill();
        path(poly, -0.045); g.fillStyle = `#${c.getHexString()}`; g.fill();
        g.save(); path(poly, -0.045); g.clip();
        const xs = poly.map((p) => p[0] * k), ys = poly.map((p) => p[1] * k), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), a = q() * 3;
        for (let j = 0; j < 46; j++) { g.globalAlpha = q.in(0.05, 0.17); g.strokeStyle = q.pick(['#fff0d0', '#7a5535', '#f3d9ae', '#a67a52']); g.lineWidth = q.in(2, 9) * (k / 230); const x = q.in(x0, x1), y = q.in(y0, y1), l = q.in(10, 60) * (k / 230), e = a + q.in(-0.4, 0.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(e) * l, y + Math.sin(e) * l); g.stroke(); }
        if (q() < 0.3) { g.globalAlpha = 0.5; g.strokeStyle = '#6b4a30'; g.lineWidth = 2 * (k / 230); g.beginPath(); let x = q.in(x0, x1), y = y0; g.moveTo(x, y); while (y < y1) { x += q.in(-9, 9) * (k / 230); y += q.in(6, 16) * (k / 230); g.lineTo(x, y); } g.stroke(); }
        g.restore(); g.globalAlpha = 1;
      });
      if (relief) return;
      // moss in the joints, spilling onto the stones where it is damp
      for (const poly of cells) if (poly.length > 2) poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), damp = noise((a[0] + b[0]) * 0.55 + seed, (a[1] + b[1]) * 0.55, 5);
        if (damp > 0.24 + moss * 0.75) return;
        for (let j = 0, n = Math.round(long / 0.022); j < n; j++) { const t = q(), x = a[0] + (b[0] - a[0]) * t + q.in(-0.022, 0.022), y = a[1] + (b[1] - a[1]) * t + q.in(-0.022, 0.022), e = q.in(0.006, 0.019) * k; g.globalAlpha = q.in(0.45, 0.95); g.fillStyle = q.pick(['#5a6a2c', '#74843a', '#8d9b48', '#47572a', '#66762f']); g.beginPath(); g.ellipse(x * k, y * k, e, e * 0.75, q() * 3, 0, TAU); g.fill(); }
      });
      g.globalAlpha = 1;
    };
    return std({ map: canvasTexture(px, px, draw(false)), bumpMap: canvasTexture(px / 2, px / 2, draw(true), { srgb: false }), bumpScale: 2.4, roughness: rough });
  }
  /** Flagstones in the soil wherever `inside(x, z, jitter)` says. */
  function flags(box, inside, { step = 0.44, size = [0.215, 0.262], seed = 21, lift = 0, mat, tone } = {}) {
    const r = rng(seed), slabs = [];
    for (let z = box[2]; z < box[3]; z += step) for (let x = box[0]; x < box[1]; x += step) {
      const px = x + r.in(-0.1, 0.1) * (step / 0.44) + (Math.round(z / step) % 2) * step * 0.5, pz = z + r.in(-0.1, 0.1) * (step / 0.44);
      if (!inside(px, pz, r() - 0.5)) continue;
      const g = flagstone(slabs.length + seed, r.in(...size), r.in(size[0] * 0.92, size[1] * 0.92));
      g.rotateY(r() * TAU);
      g.translate(px, ground(px, pz) + lift + r.in(-0.004, 0.01), pz);
      if (tone) { const c = g.attributes.color, t = hex(tone); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b); }
      slabs.push(g);
    }
    if (slabs.length) add(mergeGeometries(slabs), mat ?? mats.stone, { cast: false });
  }
  /** Boulders, sunk: [x, z, size, seed] */
  const rocks = (list, { moss = 0.85, tone } = {}) => { for (const [x, z, s, seed, y] of list) {
    stones.push([x, z, s]);
    const g = boulder(seed, moss, phone ? 8 : 10);
    if (tone) { const c = g.attributes.color, t = hex(tone); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b); }
    add(g, mats.rock, { at: V(x, (y ?? ground(x, z)) + s * 0.3, z), turn: [0, seed, 0], scale: [s * 1.08, s * 0.82, s] });
  } };

  // ---- woods ----------------------------------------------------------------------------------------------------------------
  const KINDS = {
    oak: () => [[11, { height: 11, girth: 0.5, crown: 3.4, limbs: 8, cards: 560, size: 1.15, from: 0.45 }], [23, { height: 9.5, girth: 0.3, crown: 2.7, limbs: 7, cards: 460, size: 1.0, lean: 0.8 }], [37, { height: 12, girth: 0.38, crown: 3, limbs: 8, cards: 540, size: 1.1, lean: 0.6, from: 0.5 }]],
    birch: () => [[71, { height: 10, girth: 0.15, crown: 2, limbs: 8, cards: 330, size: 0.62, lean: 0.55, from: 0.4 }], [73, { height: 8.6, girth: 0.12, crown: 1.7, limbs: 7, cards: 280, size: 0.58, lean: 0.9, from: 0.42 }], [79, { height: 11, girth: 0.17, crown: 2.1, limbs: 8, cards: 340, size: 0.64, lean: 0.4, from: 0.45 }]],
    young: () => [[83, { height: 4.4, girth: 0.08, crown: 1.5, limbs: 7, cards: 240, size: 0.5, lean: 0.5, from: 0.35 }], [89, { height: 5.2, girth: 0.1, crown: 1.8, limbs: 7, cards: 280, size: 0.55, lean: 0.6, from: 0.35 }]],
    bush: () => [[61, { height: 0.7, girth: 0.03, crown: 0.85, limbs: 7, cards: 150, size: 0.42, from: 0.15 }], [67, { height: 1.1, girth: 0.035, crown: 1, limbs: 7, cards: 190, size: 0.46, from: 0.15 }]],
  };
  const grown = (kind) => once(`tree|${kind}`, () => KINDS[kind]().map(([seed, o]) => growTree(seed, o)));
  function tree(kind, x, z, { leaves, scale = 1, seed = 1, cast, y, sink = 0 } = {}) {
    const list = grown(kind), k = list[seed % list.length], near = cast ?? Math.hypot(x, z) < 12;
    const o = { at: V(x, (y ?? ground(x, z)) - sink, z), turn: [0, seed * 2.4, 0], scale, cast: near };
    add(k.wood, kind === 'birch' ? mats.birch : mats.bark, { ...o, cast: near && kind !== 'bush' });
    if (leaves !== null) add(k.leaves, leaves, { ...o, get: false });
  }
  /** Scatters trees in a ring. `mix`: [kind, leaves, weight]; `avoid(x, z)` says no. */
  function woods({ seed = 77, count = 40, from = 7, to = 24, mix, avoid, apart = 2.4, size = [0.8, 1.2], tries = 600 }) {
    const r = rng(seed), set = [], total = mix.reduce((n, m) => n + m[2], 0), n = Math.round(count * (phone ? 0.66 : 1));
    for (let i = 0; i < tries && set.length < n; i++) {
      const a = r() * TAU, d = lerp(from, to, Math.sqrt(r())), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (pathDistance(x, z) < 1.4 || avoid?.(x, z) || set.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < apart)) continue;
      let k = r() * total, m = mix[0];
      for (const q of mix) { if ((k -= q[2]) <= 0) { m = q; break; } }
      set.push([x, z]);
      tree(m[0], x, z, { leaves: m[1], scale: r.in(...size), seed: 1 + Math.floor(r() * 90) });
    }
    if (plain) return;
    // under them, bushes of the same greens and ferns between, to fill the ground from the lawn to the far woods
    const low = [], q = rng(seed + 400), most = Math.round(Math.min(130, count * 2.3) * (phone ? 0.45 : 1));
    for (let i = 0; i < tries * 2 && low.length < most; i++) {
      const a = q() * TAU, d = lerp(from * 0.92, Math.min(to, 23), q() ** 0.9), x = Math.sin(a) * d, z = Math.cos(a) * d, fernHere = q() < 0.4;
      if (pathDistance(x, z) < 1.7 || avoid?.(x, z) || low.some(([bx, bz, f]) => Math.hypot(bx - x, bz - z) < (f || fernHere ? 0.75 : 1.2))) continue;
      low.push([x, z, fernHere]); thickets.push({ x, z, s: fernHere ? q.in(0.8, 1.5) : q.in(0.75, 1.75) * (0.8 + d * 0.02), paint: q.pick(mix)[1], shape: Math.floor(q() * 2), yaw: q() * TAU, blooms: !fernHere && q() < 0.42, fern: fernHere });
    }
  }
  /**
   * A grown limb or leaning trunk along points you choose, for the old trees that frame a place.
   * `limbs`: [t, [dx, dy, dz], radius]; `clumps`: [x, y, z, r, cards].
   */
  function oldTree(seed, points, radii, { leaves, roots = 6, limbs = [], clumps = [], size = 0.5, moss = 0.6, color } = {}) {
    const r = rng(seed), pts = points.map((p) => V(...p)), parts = [], curve = new THREE.CatmullRomCurve3(pts);
    parts.push(taperTube(pts, radii, { seg: 44, round: 16, bump: 0.22, seed, uvLen: curve.getLength() * 0.4 }));
    const g0 = radii[0], foot = pts[0];
    for (let i = 0; i < roots; i++) {
      const a = (i / roots) * TAU + r.in(-0.3, 0.3), l = g0 * r.in(2.4, 4.2), c = Math.cos(a), s = Math.sin(a), k = r.in(-0.4, 0.4), at = (x, z, up) => V(x, ground(x, z) + up, z);
      parts.push(taperTube([V(foot.x + c * g0 * 0.45, foot.y + g0 * 1.7 + 0.2, foot.z + s * g0 * 0.45), at(foot.x + c * g0 * 1.35, foot.z + s * g0 * 1.35, g0 * 0.42), at(foot.x + c * l * 0.7 - s * k * 0.4, foot.z + s * l * 0.7 + c * k * 0.4, g0 * 0.12), at(foot.x + c * l - s * k, foot.z + s * l + c * k, -0.14)], [g0 * 0.5, g0 * 0.4, g0 * 0.22, g0 * 0.06], { seg: 14, round: 9, bump: 0.25, seed: seed + i, uvLen: 1 }));
    }
    const tips = [];
    for (const [t, d, rad] of limbs) {
      const a = curve.getPointAt(t), b = a.clone().add(V(...d)), m = a.clone().lerp(b, 0.5).add(V(r.in(-0.15, 0.15), Math.hypot(...d) * 0.12, r.in(-0.15, 0.15)));
      parts.push(taperTube([a, m, b], [rad, rad * 0.62, rad * 0.18], { seg: 14, round: 8, bump: 0.2, seed: seed + t * 40, uvLen: 1.4 }));
      tips.push(b);
    }
    const up = hex('#7d8f3a'), bare = hex(color ?? '#ffffff');
    const wood = tinted(join(parts), (a, n, c) => c.copy(bare).lerp(up, clamp((n.y * 0.8 + (fbm(a.x * 2, a.y * 2, a.z * 2) - 0.5) * 1.6 + moss - 0.75) * 2) * 0.85));
    add(wood, mats.mossBark);
    if (leaves) {
      const c = deck(leaves), tint = new THREE.Color(), n = V(), d = V();
      for (const [x, y, z, rad, count] of clumps) for (let i = 0; i < count; i++) {
        d.set(r() - 0.5, (r() - 0.45) * 0.8, r() - 0.5).normalize();
        const at = V(x, y, z).addScaledVector(d, rad * (0.25 + 0.75 * Math.sqrt(r())));
        n.copy(d).lerp(V(0, 1, 0), 0.25).normalize();
        const u = V(r() - 0.5, r() * 0.5 - 0.4, r() - 0.5).addScaledVector(d, 0.5).normalize(), side = V().crossVectors(u, Math.abs(u.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(u, r() * TAU), s = size * r.in(0.7, 1.25);
        tint.setScalar(r.in(0.75, 1.15) * (0.75 + 0.25 * d.y));
        c.add(at.addScaledVector(u, -s / 2), u.multiplyScalar(s), side.multiplyScalar(s), n, tint);
      }
    }
    return { curve, tips };
  }

  // ---- what grows low -------------------------------------------------------------------------------------------------------
  const plants = { ferns: 0 };
  let fernColor = '#7fa33d';
  /** Ferns at [x, z, size]. */
  const ferns = (list, color = '#7fa33d') => { fernColor = color; const c = deck(leaf('fern', color), { cast: false }); for (const [x, z, s, y] of list) fern(c, 100 + plants.ferns++, V(x, (y ?? ground(x, z)) - 0.02, z), s); };
  // where grass was asked for, and what it grows round; it is sown at the end, when everything stands (living.js)
  const lawns = [], stones = [], thickets = [];
  /** Grass from `from` metres out to `reach`, `gap` metres off the path, up to `size[1]` tall. */
  function grass({ reach = 12, from = 1.2, color = '#7d9440', size = [0.12, 0.3], avoid, gap = 0.5 } = {}) { lawns.push({ reach, from, color, size, avoid, gap }); }
  /** The kinds of flower a place's beds have. */
  const kindsHere = () => [...posies.keys()].map((k) => k.split('|')[0]).filter((k, i, all) => !/magnolia|clematis/.test(k) && all.indexOf(k) === i);
  /** The bushes and ferns under the trees, all of one paint and shape at once, some of the bushes in flower. */
  function bushes() {
    const shapes = grown('bush'), kinds = kindsHere(), r = rng(811), M = new THREE.Matrix4(), Y = V(0, 1, 0), turn = new THREE.Quaternion(), sets = new Map(), n = V(), at = V();
    const frond = once('fernShape', () => [5, 8].map((seed) => { const c = new Cards(); fern(c, seed, V(), 0.9, 10); return c.geometry(); })), green = leaf('fern', fernColor);
    for (const b of thickets) { const g = (b.fern ? frond : shapes.map((k) => k.leaves))[b.shape], m = b.fern ? green : b.paint, key = `${g.uuid}|${m.uuid}`; if (!sets.has(key)) sets.set(key, { g, m, list: [] }); sets.get(key).list.push(b); }
    for (const { g, m: paint, list } of sets.values()) {
      const m = new THREE.InstancedMesh(g, paint, list.length);
      list.forEach(({ x, z, s, yaw, fern: f }, i) => m.setMatrixAt(i, M.compose(at.set(x, ground(x, z) - (f ? 0.02 : 0.1), z), turn.setFromAxisAngle(Y, yaw), V(s, s * (f ? 1 : 0.86), s))));
      m.receiveShadow = true; m.frustumCulled = false; m.userData.pass = true; root.add(m);
    }
    if (!kinds.length) return;
    const t = new THREE.Color();
    for (const { x, z, s, yaw, blooms } of thickets) {
      if (!blooms) continue;
      const kind = kinds[Math.floor(yaw * 7) % kinds.length], c = heads(kind), y = ground(x, z);
      for (let i = 0, many = phone ? 16 : 30; i < many; i++) {
        const a = r() * TAU, e = r.in(0.1, 1), w = Math.cos(e * 1.3), size = r.in(0.1, 0.17); n.set(Math.cos(a) * w, 0.25 + Math.sin(e * 1.3), Math.sin(a) * w).normalize();
        const side = V().crossVectors(Y, n).normalize().applyAxisAngle(n, r() * TAU), up = V().crossVectors(n, side);
        c.add(at.set(x + n.x * s * 1.05, y + s * (0.42 + n.y * 0.82), z + n.z * s * 1.05).addScaledVector(up, -size / 2), up.multiplyScalar(size), side.multiplyScalar(size), n, t.setScalar(r.in(0.8, 1.15)));
      }
    }
  }
  /**
   * Moss, wherever stone or bark has been painted green and looks up: short and thick, so that a boulder's shoulder, a bench's
   * back and the joints of a path have a soft edge against the light. Most of it goes near the path.
   */
  function moss() {
    const grown2 = ['stone', 'rock', 'masonry', 'mossBark'].map((k) => made.get(k)).filter(Boolean), found = [], a = V(), b = V(), c = V(), n = V(), e = V(), t = [new THREE.Color(), new THREE.Color(), new THREE.Color()], r = rng(977);
    let sum = 0;
    root.traverse((m) => {
      const g = m.geometry, col = g?.attributes.color, p = g?.attributes.position;
      if (!col || !m.isMesh || !grown2.includes(m.material)) return;
      m.updateWorldMatrix(true, false);
      const idx = g.index, many = idx ? idx.count : p.count, get = (i) => (idx ? idx.getX(i) : i);
      for (let i = 0; i < many; i += 3) {
        const q = [get(i), get(i + 1), get(i + 2)];
        q.forEach((k, j) => t[j].fromBufferAttribute(col, k));
        t[0].add(t[1]).add(t[2]).multiplyScalar(1 / 3);
        const green = t[0].g / Math.max(t[0].r, t[0].b * 1.6, 0.001);
        if (green < 1.12) continue;
        a.fromBufferAttribute(p, q[0]).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, q[1]).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, q[2]).applyMatrix4(m.matrixWorld);
        n.crossVectors(e.copy(b).sub(a), c.clone().sub(a));
        const area = n.length() / 2;
        if (area < 1e-7) continue;
        n.multiplyScalar(0.5 / area);
        if (n.y < 0.16) continue;
        const d = Math.min(pathDistance(a.x, a.z), Math.hypot(a.x, a.z) * 0.6), w = area * Math.min(1, (green - 1.05) * 2.4) / (1 + (d / 3.2) ** 2);
        found.push([(sum += w), a.toArray(), b.toArray(), c.toArray(), n.toArray(), t[0].toArray()]);
      }
    });
    if (!found.length) return;
    const most = Math.min(phone ? 1600 : 7000, Math.round(sum * 900)), list = [];
    for (let i = 0; i < most; i++) {
      const w = r() * sum; let lo = 0, hi = found.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (found[mid][0] < w) lo = mid + 1; else hi = mid; }
      const [, A, B, C, N, T] = found[lo]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const at = A.map((x, k) => x + (B[k] - x) * u + (C[k] - x) * v), f = noise(at[0] * 5, at[1] * 5, at[2] * 5), k = 0.62 + r() * 0.5, steep = Math.max(0.35, N[1]);
      list.push([at[0], at[1] + 0.012, at[2], (0.55 + r() * 0.75) * (0.7 + 0.6 * f), T[0] * k * (0.85 + f * 0.5), T[1] * k, T[2] * k, N[0] / steep, N[2] / steep]);
    }
    root.add(tufts(list));
  }
  /** The flowers of a place come up here and there all over its lawn, in the kinds its beds have. */
  function wild() {
    const r = rng(733), kinds = kindsHere();
    if (!kinds.length) return;
    const greens = deck(leaf('grass', lawns[0].color), { cast: false }), at = V();
    for (let i = 0, n = phone ? 60 : 130; i < n; i++) {
      const b = r.pick(lawns), a = r() * TAU, d = b.from + (b.reach - b.from) * Math.sqrt(r()), x = Math.sin(a) * d, z = Math.cos(a) * d, e = pathDistance(x, z), patch = fbm(x * 0.4 + 5, z * 0.4, 3);
      if (e < b.gap + 0.12 || patch < 0.42 || b.avoid?.(x, z) || stones.some(([sx, sz, s]) => Math.hypot(x - sx, z - sz) < s)) continue;
      drift(heads(kinds[Math.floor(patch * 23) % kinds.length]), greens, 900 + i, at.set(x, 0, z), ground, { count: 2 + Math.floor(r() * 6), spread: r.in(0.2, 0.55), high: [0.13, 0.27], size: 0.062 });
    }
  }
  /** Drifts of low flowers: [x, z, kind, o]. */
  const beds = (list, green = '#7d9440') => list.forEach(([x, z, kind = 'violet', o = {}], i) => drift(heads(kind), deck(leaf('grass', green), { cast: false }), 300 + i * 7 + Math.round(x * 10), V(x, 0, z), o.ground ?? ground, { count: 15, spread: 0.42, size: 0.075, ...o }));
  /** Tall spires (foxglove, lupin, lavender): [x, z, height, kind, count]. */
  function spires(list, green = '#6f8a3c') {
    const r = rng(411), t = new THREE.Color(), stems = deck(leaf('grass', green), { cast: false });
    for (const [x0, z0, high, kind = 'lupin', n = 5, y0] of list) for (let i = 0; i < n; i++) {
      const x = x0 + r.in(-0.28, 0.28) * Math.sqrt(n / 4), z = z0 + r.in(-0.28, 0.28) * Math.sqrt(n / 4), y = y0 ?? ground(x, z), tall = high * r.in(0.7, 1.1), lean = V(r.in(-0.08, 0.08), 1, r.in(-0.08, 0.08)), c = deck(bloom(kind), { cast: false });
      const q = r() * Math.PI;
      stems.add(V(x, y - 0.02, z), lean.clone().multiplyScalar(tall * 0.8), V(Math.cos(q) * 0.16, 0, Math.sin(q) * 0.16), V(0, 1, 0.2).normalize(), t.setRGB(0.8, 0.8, 0.7));
      const m = Math.round(tall * 62);
      for (let j = 0; j < m; j++) {
        const k = j / m, a = r() * TAU, s = (kind === 'lavender' ? 0.026 : 0.058) * (1 - k * 0.6), d = (kind === 'lavender' ? 0.014 : 0.034) * (1 - k * 0.7), out = V(Math.cos(a), 0.15, Math.sin(a));
        t.setScalar(r.in(0.78, 1.12));
        c.add(V(x, y, z).addScaledVector(lean, tall * (0.38 + 0.62 * k)).addScaledVector(out, d), V(Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35).multiplyScalar(s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), out.normalize(), t);
      }
    }
  }
  /** Hanging bunches of wisteria: [x, y, z, length]. */
  function wisteria(list, kind = 'lilac') {
    const r = rng(431), c = deck(bloom(kind), { cast: false }), t = new THREE.Color();
    for (const [x, y, z, l] of list) for (let i = 0, n = Math.round(l * 290); i < n; i++) {
      const k = r() ** 0.8, a = r() * TAU, d = 0.105 * (1 - k) ** 0.6 + 0.008, s = 0.066 * (1 - k * 0.5);
      t.setScalar(0.75 + 0.35 * (1 - k));
      c.add(V(x + Math.cos(a) * d, y - k * l, z + Math.sin(a) * d), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).multiplyScalar(s), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(s), V(Math.cos(a), 0.2, Math.sin(a)), t);
    }
  }
  /** Single big blooms facing `out`: [x, y, z, size, [ox, oy, oz]]. */
  function blooms(list, kind, o = {}) {
    const c = heads(kind, o), r = rng(449), t = new THREE.Color(1, 1, 1);
    for (const [x, y, z, s, out = [0, 0.3, 1]] of list) { const n = V(...out).normalize(), side = V().crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(n, r() * TAU), up = V().crossVectors(n, side); c.add(V(x, y, z).addScaledVector(n, 0.03).addScaledVector(up, -s / 2), up.clone().multiplyScalar(s), side.multiplyScalar(s), n, t); }
  }
  /** Ivy along points ([x, y, z]), facing `away` (a vector, or a function of the point). */
  function climb(seed, points, away, { color = '#6d8f35', ...o } = {}) {
    const f = typeof away === 'function' ? away : () => V(...away);
    const v = ivy(seed, points.map((p) => (Array.isArray(p) ? V(...p) : p)), f, o), m = leaf('ivy', color), c = deck(m);
    add(v.stem, mats.bark, { get: false });
    // (the kit gives a geometry; its cards go in with the rest of this paint)
    const g = v.leaves, base = c.p.length / 3;
    for (const x of g.attributes.position.array) c.p.push(x);
    for (const x of g.attributes.normal.array) c.n.push(x);
    for (const x of g.attributes.uv.array) c.u.push(x);
    for (const x of g.attributes.color.array) c.c.push(x);
    for (const x of g.index.array) c.i.push(x + base);
  }
  /** Fallen things lying on the ground: petals or leaves. */
  function fallen(seed, count, place, mat, size = [0.05, 0.1], tints = ['#ffffff']) {
    const r = rng(seed), c = deck(petalOf.get(mat)?.() ?? mat, { cast: false }), list = tints.map(hex);
    for (let i = 0; i < count; i++) {
      const p = place(r);
      if (!p) continue;
      const a = r() * TAU, s = r.in(...size), u = V(Math.cos(a), r.in(-0.2, 0.25), Math.sin(a)), q = V(-Math.sin(a), r.in(-0.2, 0.2), Math.cos(a));
      c.add(V(p[0], p[1] ?? ground(p[0], p[2]) + 0.012, p[2]).addScaledVector(u, -s / 2), u.multiplyScalar(s), q.multiplyScalar(s), V(0, 1, 0), r.pick(list));
    }
  }

  // ---- the far distance --------------------------------------------------------------------------------------------------------
  /**
   * The far woods, painted once round the edge with light coming through: `layers` from the farthest to the nearest, each
   * [leaf, lit leaf, trunk]. `flowers`: colours that come up in the undergrowth.
   */
  function farWoods({ sky = ['#48624a', '#8fa583', '#75895c', '#33452a'], layers = [['#8ea07c', '#a6b088', '#6f866e'], ['#5f7753', '#7d8a55', '#4c654c'], ['#3b5230', '#546634', '#2d4227']], sun, sunColor = ['rgba(255,232,165,1)', 'rgba(240,186,98,.6)', 'rgba(120,100,50,0)'], sunSize = 420, birch = 0, thick = 1, mist: low, radius = 29, high = 22, seed = 5, flowers = [] } = {}) {
    // (eye level is a fifth of the way up the sheet, so the trunks' feet are painted there and the mist lies over them)
    const map = canvasTexture(4096, 1024, (g, W, H) => {
      const r = rng(seed), f = g.createLinearGradient(0, 0, 0, H), foot = H * 0.86, round = TAU * radius, px = W / round, py = H / high, sx = sun ? ((Math.atan2(sun.x, sun.z) / TAU + 1) % 1) * round : 0;
      sky.forEach((c, i) => f.addColorStop([0, 0.5, 0.78, 1][i], c));
      g.fillStyle = f;
      g.fillRect(0, 0, W, H);
      const shine = (k) => {
        if (!sun) return;
        g.save(); g.globalAlpha = k; g.globalCompositeOperation = 'screen';
        for (const dx of [-W, 0, W]) { const u = sx * px + dx, c = g.createRadialGradient(u, H * 0.66, 0, u, H * 0.66, sunSize * 2); c.addColorStop(0, sunColor[0]); c.addColorStop(0.35, sunColor[1]); c.addColorStop(1, sunColor[2]); g.fillStyle = c; g.fillRect(0, 0, W, H); }
        g.restore();
      };
      // from here on a unit is a metre: round the edge, and up from the trunks' feet. What crosses the seam is drawn on both sides.
      const both = (x, wide, draw) => { for (const o of [-round, 0, round]) if (x + o > -wide && x + o < round + wide) { g.save(); g.translate(x + o, 0); draw(); g.restore(); } };
      const toSun = (x) => { if (!sun) return -0.4; const d = ((sx - x + round * 1.5) % round) - round / 2; return clamp(d / 14, -1, 1); };
      // leaves in heaps, bright on the side the light comes from: painted once for each row and side, then laid down many times
      const heap = (cols, side, bits) => {
        const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 192; c.height = 144;
        for (let i = 0; i < 260; i++) {
          const a = r() * TAU, d = Math.sqrt(r()) * (0.7 + 0.28 * Math.sin(a * 3 + bits * 9) * Math.sin(a * 5 + side)), cx = Math.cos(a) * d, cy = Math.sin(a) * d, l = cy * 0.75 + cx * side * 0.6 + r.in(-0.45, 0.45), t = r.in(2.4, 5.4) * bits;
          q.globalAlpha = r.in(0.55, 1); q.fillStyle = l > 0.4 ? cols[1] : l < -0.24 ? cols[2] : cols[0]; q.beginPath(); q.ellipse(96 + cx * 92, 72 + cy * 68, t * 1.6, t, a + 1.2 + r.in(-0.6, 0.6), 0, TAU); q.fill();
        }
        return c;
      };
      const clump = (y, rad, flat, heaps, side, a) => { g.globalAlpha = a; g.drawImage(heaps[Math.round(side) + 1][Math.floor(r() * 2)], -rad * 1.12, y - rad * flat * 1.1, rad * 2.24, rad * flat * 2.2); };
      layers.forEach((cols, layer) => {
        const k = layer / Math.max(1, layers.length - 1), rise = (1 - k) * 0.8, n = Math.round(84 - k * 34), sizeUp = 0.75 + k * 0.45, heaps = [-1, 0, 1].map((side) => [1, 1.25].map((b) => heap(cols, side, b)));
        g.save(); g.setTransform(px, 0, 0, -py, 0, foot);
        for (let i = 0; i < n; i++) {
          const x = ((i + r.in(-0.9, 0.9)) / n) * round, wide = r.in(0.1, 0.27) * sizeUp * thick, tall = r.in(12, 18.5), lean = r.in(-1.3, 1.3), mid = r.in(-0.5, 0.5), white = r() < birch, at = (t) => lean * t * t + mid * Math.sin(t * Math.PI), side = toSun(x), limbs = [];
          both(x, 6, () => {
            const bark = white ? ['#8b8496', '#a59d9f', '#c0b6a8'][Math.min(2, layer)] : cols[2];
            g.globalAlpha = 0.75 + k * 0.25; g.fillStyle = bark;
            g.beginPath(); for (let j = 0; j <= 14; j++) { const t = j / 14; g.lineTo(at(t) - wide * (1 - t * 0.7) * (1 + 1.5 * Math.exp(-t * 26)), rise + t * tall); } for (let j = 14; j >= 0; j--) { const t = j / 14; g.lineTo(at(t) + wide * (1 - t * 0.7) * (1 + 1.5 * Math.exp(-t * 26)), rise + t * tall); } g.fill();
            // the side the light is on, and the limbs
            g.strokeStyle = white ? '#e6dccb' : cols[1]; g.lineCap = 'round'; g.globalAlpha = 0.2 + 0.32 * Math.abs(side); g.lineWidth = wide * 0.34; g.beginPath(); for (let j = 0; j <= 10; j++) { const t = j / 10; g.lineTo(at(t) + Math.sign(side || 1) * wide * (1 - t * 0.7) * 0.72, rise + t * tall); } g.stroke();
            g.globalAlpha = 0.75 + k * 0.25; g.strokeStyle = bark;
            if (!limbs.length) for (let j = 0, m = 3 + Math.floor(r() * 3); j < m; j++) limbs.push([r.in(0.3, 0.72), (j % 2 ? 1 : -1) * r.in(1.1, 3), r.in(1, 2.8)]);
            for (const [t, dx, dy] of limbs) { g.lineWidth = wide * (1.1 - t) * 1.1; g.beginPath(); g.moveTo(at(t), rise + t * tall); g.quadraticCurveTo(at(t) + dx * 0.6, rise + t * tall + dy * 0.3, at(t) + dx, rise + t * tall + dy); g.stroke(); }
            if (white) { g.fillStyle = '#51474a'; for (let j = 0; j < 30; j++) { const t = r(), w = wide * (1 - t * 0.7); g.globalAlpha = r.in(0.3, 0.8); g.fillRect(at(t) - w + r() * w * 0.9, rise + t * tall, w * r.in(0.3, 1), r.in(0.03, 0.09)); } }
          });
          // its crown, in heaps with sky between them
          for (const [t, dx, dy] of [...limbs, [0.95, 0, 0.6], [0.8, r.in(-1.4, 1.4), 0.4], [0.62, r.in(-2.2, 2.2), 0.8], [0.7, r.in(-2.6, 2.6), 0.2]]) both(x + at(t) + dx, 6, () => clump(rise + t * tall + dy, r.in(1, 2.1) * (0.8 + sizeUp * 0.3), 0.66, heaps, side, 0.7 + k * 0.3));
        }
        // what grows at their feet: bushes, lit along their tops, and flowers among them
        for (let i = 0, m = 120; i < m; i++) { const x = r() * round, rad = r.in(0.5, 1.7) * sizeUp, side = toSun(x); both(x, 3, () => { clump(rise + rad * 0.3, rad, 0.62, heaps, side, 0.75 + k * 0.25); if (flowers.length && r() < 0.5) for (let j = 0; j < 9; j++) { g.globalAlpha = 0.35 + k * 0.5; g.fillStyle = r.pick(flowers); g.beginPath(); g.ellipse(r.in(-rad, rad) * 0.8, rise + rad * r.in(0.3, 0.85), 0.07 * sizeUp, 0.07 * sizeUp, 0, 0, TAU); g.fill(); } }); }
        g.fillStyle = cols[2]; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(0, -4); for (let i = 0; i <= 90; i++) g.lineTo((i / 90) * round, rise + 0.12 * Math.sin((i / 90) * TAU * 7 + layer) + 0.1); g.lineTo(round, -4); g.fill();
        g.restore(); g.globalAlpha = 1;
        // air between one row and the next
        if (low && layer < layers.length - 1) { const m = g.createLinearGradient(0, foot - 9 * py, 0, foot); m.addColorStop(0, `${low}00`); m.addColorStop(1, `${low}8c`); g.fillStyle = m; g.fillRect(0, foot - 9 * py, W, 9 * py + H); }
        if (layer < layers.length - 1 || layers.length === 1) shine(0.4 - k * 0.2);
      });
      if (sun) {
        // the light comes down between the trunks
        g.save(); g.globalCompositeOperation = 'screen'; g.setTransform(px, 0, 0, -py, 0, foot);
        for (let i = 0; i < 11; i++) { const x = sx + r.in(-13, 13), wide = r.in(0.35, 1.3), lean = (sx - x) * -0.34 + r.in(-0.6, 0.6), c = g.createLinearGradient(0, 17, 0, 0); c.addColorStop(0, sunColor[1]); c.addColorStop(1, sunColor[2]); both(x, 9, () => { g.globalAlpha = r.in(0.1, 0.24); g.fillStyle = c; g.beginPath(); g.moveTo(-wide * 0.4, 17); g.lineTo(wide * 0.4, 17); g.lineTo(lean + wide, 0); g.lineTo(lean - wide, 0); g.fill(); }); }
        g.restore();
      }
      g.globalAlpha = 1;
      if (low) { const m = g.createLinearGradient(0, H * 0.66, 0, H * 0.87); m.addColorStop(0, `${low}00`); m.addColorStop(0.6, `${low}66`); m.addColorStop(1, low); g.fillStyle = m; g.fillRect(0, H * 0.66, W, H * 0.34); }
    });
    return add(new THREE.CylinderGeometry(radius, radius, high, 64, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false }), { at: V(0, high * 0.36, 0), cast: false, get: false });
  }
  /** An open sky: a gradient, painted cloud, and for the night its stars, a milky way and a moon. */
  function sky({ top = '#27316b', mid = '#8d6fb4', low = '#f2a86c', ground: under = '#4a4a55', clouds, cloudAmount = 0.5, sun, sunColor = '#ffd08a', stars = 0, milky = 0, moon, moonSize = 0.03, moonColor = '#fff4d8', crescent = 0, haze = 1, band }) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: hex(top) }, uMid: { value: hex(mid) }, uLow: { value: hex(low) }, uUnder: { value: hex(under) }, uCloud: { value: hex(clouds ?? low) }, uAmount: { value: clouds ? cloudAmount : 0 }, uSun: { value: (sun ?? V(0, -1, 0)).clone().normalize() }, uSunC: { value: hex(sunColor) }, uHasSun: { value: sun ? 1 : 0 },
        uStars: { value: stars }, uMilky: { value: milky }, uMoon: { value: (moon ?? V(0, -1, 0)).clone().normalize() }, uMoonR: { value: moon ? moonSize : 0 }, uThin: { value: crescent }, uHaze: { value: haze }, uBand: { value: band ? hex(band) : new THREE.Color(0, 0, 0) }, uMoonC: { value: hex(moonColor) }, uTime: time },
      vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `
        varying vec3 vD; uniform vec3 uTop, uMid, uLow, uUnder, uCloud, uSun, uSunC, uMoon, uMoonC; uniform float uAmount, uHasSun, uStars, uMilky, uMoonR, uThin, uHaze, uTime; uniform vec3 uBand;
        float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
        float fbm(vec3 p) { return n(p) * 0.5 + n(p * 2.1) * 0.27 + n(p * 4.3) * 0.15 + n(p * 8.7) * 0.08; }
        void main() { vec3 d = normalize(vD); float y = d.y;
          vec3 c = y < 0.0 ? mix(uLow, uUnder, smoothstep(0.0, -0.12, y)) : mix(mix(uLow, uMid, smoothstep(0.0, 0.2, y)), uTop, smoothstep(0.14, 0.62, y));
          float clear = 1.0;
          if (uAmount > 0.0 && y > -0.02) { vec3 q = vec3(d.x, y * 3.4, d.z) * 3.0 + vec3(uTime * 0.004, 0.0, 0.0); float f = fbm(q + fbm(q * 0.7) * 0.8); float k = smoothstep(1.0 - uAmount, 1.25 - uAmount * 0.7, f + 0.22) * smoothstep(0.75, 0.1, y); c = mix(c, uCloud * (0.75 + f * 0.6), k * 0.85); clear = 1.0 - k; }
          if (uHasSun > 0.5) { float s = max(dot(d, uSun), 0.0); c += uSunC * (pow(s, 900.0) * 6.0 + pow(s, 40.0) * 0.5 * uHaze + pow(s, 6.0) * 0.28 * uHaze); }
          // the last of the day along the horizon
          c += uBand * exp(-max(y, 0.0) * 24.0) * pow(max(dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4)), 0.0), 3.0) * step(-0.02, y);
          if (uStars > 0.0 && y > 0.0) {
            float up = smoothstep(0.02, 0.3, y) * clear; float band = 0.0;
            if (uMilky > 0.0) { vec3 ax = normalize(vec3(0.62, 0.42, -0.35)); float b = dot(d, ax); band = exp(-b * b * 26.0); float dust = fbm(d * 7.0); c += (vec3(0.36, 0.26, 0.6) * band * (0.35 + dust) + vec3(0.9, 0.75, 0.95) * pow(band, 3.0) * smoothstep(0.45, 0.8, dust) * 0.35) * uMilky * up; }
            for (int i = 0; i < 2; i++) { float sc = i == 0 ? 75.0 : 170.0; vec3 g = d * sc, id = floor(g); float r = h(id + float(i) * 7.0); float on = step(1.0 - (i == 0 ? 0.035 : 0.05 + band * 0.2 * uMilky), r);
              vec3 ce = fract(g) - 0.5 - (vec3(h(id + 3.0), h(id + 5.0), h(id + 9.0)) - 0.5) * 0.5; float s = exp(-dot(ce, ce) * (i == 0 ? 46.0 : 34.0)); float tw = 0.65 + 0.35 * sin(uTime * (1.0 + r * 60.0 - 57.0) + r * 900.0);
              c += mix(vec3(0.75, 0.83, 1.0), vec3(1.0, 0.88, 0.7), h(id + 11.0)) * on * s * tw * (i == 0 ? 2.6 : 1.1) * uStars * up; } }
          // now and then one falls
          if (uStars > 0.0 && y > 0.05) { float turn = floor(uTime / 8.0), k = fract(uTime / 8.0) * 8.0; vec3 from = normalize(vec3(h(vec3(turn, 1.0, 2.0)) * 2.0 - 1.0, 0.5 + 0.4 * h(vec3(turn, 3.0, 4.0)), h(vec3(turn, 5.0, 6.0)) * 2.0 - 1.0)), way = normalize(cross(from, vec3(h(vec3(turn, 7.0, 8.0)) - 0.5, 1.0, 0.3)) - vec3(0.0, 0.45, 0.0));
            float at = dot(d - from, way), off = length(d - from - way * at), head = k * 0.62; c += vec3(1.0, 0.95, 0.86) * 2.4 * uStars * clear * exp(-off * off * 260000.0) * smoothstep(head - 0.24, head, at) * step(at, head) * step(k, 1.5) * smoothstep(1.5, 0.7, k); }
          if (uMoonR > 0.0) { float a = acos(clamp(dot(d, uMoon), -1.0, 1.0)); vec3 s = d - uMoon; float face = 0.86 + 0.14 * fbm(s * (2.2 / uMoonR) * 1.2 + 4.0) * 2.0 - 0.1; float dark = uThin > 0.0 ? smoothstep(uMoonR * 0.9, uMoonR * 0.98, acos(clamp(dot(d, normalize(uMoon + normalize(cross(uMoon, vec3(0.35, 1.0, 0.0))) * uMoonR * uThin)), -1.0, 1.0))) : 1.0; c = mix(c, uMoonC * 2.1 * face, smoothstep(uMoonR, uMoonR * 0.93, a) * dark); c += uMoonC * (exp(-a * 9.0) * 0.22 + exp(-a / uMoonR * 0.8) * 0.3); }
          gl_FragColor = vec4(c, 1.0); }`,
    });
    const s = add(new THREE.SphereGeometry(100, 48, 32), m, { cast: false, get: false, order: -10 });
    s.frustumCulled = false;
    befores.push((r, sc, cam) => s.position.copy(cam.position));
    return m;
  }
  /**
   * Rings of hills fading with distance: [radius, height, colour, seed, base, trees]. They are wooded: crowns stand along their tops and
   * down their sides, lit from the side `sun` is on.
   */
  function hills(list, { gap, sun, light = '#ffe2b4' } = {}) {
    const woods2 = once('hillwoods', () => canvasTexture(1024, 256, (g, W, H) => {
      const r = rng(37), f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#dcdcdc'); f.addColorStop(1, '#8c8c8c'); g.fillStyle = f; g.fillRect(0, 0, W, H);
      // crown behind crown, from the back forward: each a loose heap of leaf clumps, dark at its foot and light on top
      const dab = (x, y, rx, ry, grey, alpha) => { g.globalAlpha = alpha; g.fillStyle = `rgb(${grey},${grey},${grey})`; for (const o of [-W, 0, W]) if (x + o > -20 && x + o < W + 20) { g.beginPath(); g.ellipse(x + o, y, rx, ry, 0, 0, TAU); g.fill(); } };
      for (let i = 0; i < 1300; i++) {
        const y = (i / 1300) * (H + 24) - 8, x = r() * W, t = r.in(6, 17) * (0.6 + (y / H) * 0.7), own = r.in(-22, 26), tall = r.in(0.7, 1.15);
        dab(x, y + t * 0.55, t * 1.0, t * 0.6, 66 + own * 0.5, 0.42);
        for (let k = 0; k < 9; k++) { const up = k / 8, a = r() * TAU, px = x + Math.cos(a) * t * (0.75 - up * 0.45), py = y + (0.4 - up * 1.05) * t * tall + Math.sin(a) * t * 0.16; dab(px, py, t * r.in(0.26, 0.44), t * r.in(0.2, 0.32), 104 + own + up * 78 + r() * 22, 0.6); }
        for (let k = 0; k < 10; k++) { const a = r() * TAU, d = Math.sqrt(r()), py = Math.sin(a) * d; dab(x + Math.cos(a) * d * t * 0.9, y - t * 0.2 + py * t * 0.75 * tall, r.in(0.8, 2), r.in(0.6, 1.4), py < 0.1 ? 226 : 70, 0.5); }
      }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] }));
    const lit = hex(light), toward = sun ? Math.atan2(sun.x, sun.z) : 0, own2 = (n) => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
    for (const [rad, high, color, seed, base = -1, trees = 0.4] of list) {
      // (a hill's own line, and along it one round crown after another, each its own height)
      const crowns = Math.round((rad * TAU) / 1.7), up = (a) => { const k = (a / TAU) * crowns, i = Math.floor(k), f = (k - i) * 2 - 1; return high * fbm(Math.cos(a) * 3 + seed, Math.sin(a) * 3, seed) + trees * (0.25 + 1.0 * own2((i % crowns) + seed * 31) ** 2) * Math.sqrt(Math.max(0, 1 - f * f)); };
      const g = sheet(Math.min(phone ? 700 : 1500, crowns * 5), 5, (u, v, q) => { const a = u * TAU; q.set(Math.sin(a) * rad, base + (1 - v) * up(a) * (gap ? gap(a) : 1), Math.cos(a) * rad); }, (u, v) => [u * Math.max(1, Math.round(rad * 0.085)), 1 - (v * up(u * TAU)) / 18 - seed * 0.13]), p = g.attributes.position, c = new Float32Array(p.count * 3), own = hex(color), t = new THREE.Color();
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = sun ? Math.max(0, Math.cos(a - toward)) ** 3 : 0; t.copy(own).multiplyScalar(1.5).lerp(lit, k * 0.22); t.toArray(c, i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      add(g, new THREE.MeshBasicMaterial({ map: woods2, vertexColors: true, side: THREE.DoubleSide, fog: false }), { cast: false, get: false, order: -5 });
    }
  }
  /** Low drifting mist: soft sheets that face the eye. */
  function mist(list, color = '#b9a6cf', strength = 0.3) {
    const tex = once('mist', () => canvasTexture(256, 128, (g, W, H) => { const r = rng(9); for (let i = 0; i < 46; i++) { const x = r.in(40, W - 40), y = r.in(38, H - 38), s = r.in(18, 40), f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); } }));
    for (const [x, y, z, wide] of list) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: strength, depthWrite: false, fog: false }));
      s.position.set(x, y, z);
      s.scale.set(wide, wide * 0.36, 1);
      root.add(s);
      const p = x * 1.7 + z;
      updates.push(() => { s.position.x = x + Math.sin(time.value * 0.06 + p) * wide * 0.08; s.material.opacity = strength * (0.8 + 0.2 * Math.sin(time.value * 0.11 + p)); });
    }
  }
  /**
   * Shafts of light: [x, y, z, width, strength, lean, length], where the middle of each is and how far it leans from upright. Each
   * turns about itself to face the eye, so you can walk round it; it is streaked, moves a little, and thins as you step into it.
   */
  function rays(list, color = '#ffd38a') {
    const at = [], way = [], how = [];
    list.forEach(([x, y, z, wide, k, lean = -0.5, l = 7], i) => { at.push(x, y, z, wide); way.push(-Math.sin(lean), Math.cos(lean), 0, l); how.push(k, i * 7.31 + x); });
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1, 1, 6);
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(how), 2));
    g.instanceCount = list.length;
    const m = add(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uColor: { value: hex(color) } },
      vertexShader: /* glsl */ `attribute vec4 at, way; attribute vec2 how; varying vec3 vP; varying float vK;
        void main() { vec3 eye = cameraPosition - at.xyz, side = normalize(cross(way.xyz, eye) + vec3(1e-4)), p = at.xyz + way.xyz * position.y * way.w + side * position.x * at.w * (1.25 - position.y * 0.5);
          float near = length(eye - way.xyz * dot(eye, way.xyz)); vK = how.x * smoothstep(0.3, 1.8, near); vP = vec3(position.x * 2.0, position.y + 0.5, how.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uTime; varying vec3 vP; varying float vK;
        float h(float x) { return fract(sin(x * 91.7) * 4373.5); } float n(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
        void main() { float x = vP.x, side = (1.0 - x * x), streak = n(x * 4.0 + vP.z + uTime * 0.05) * 0.6 + n(x * 11.0 - vP.z - uTime * 0.09) * 0.4;
          float k = vK * side * side * mix(0.35, 1.5, streak) * smoothstep(0.0, 0.45, vP.y) * smoothstep(1.0, 0.8, vP.y) * (0.8 + 0.2 * sin(uTime * 0.3 + vP.z)); gl_FragColor = vec4(uColor * k * 1.35, 1.0); }` }), { cast: false, get: false, order: 3 });
    m.frustumCulled = false; m.userData.pass = true;
    return m;
  }
  function dust(box, { count = 120, color = '#ffd98a', size = 0.022, seed = 7, drift: reach = 0.25 } = {}) {
    const p = motes(seed, Math.round(count * (phone ? 0.5 : 1)), new THREE.Box3(V(...box[0]), V(...box[1])), { color, size, drift: reach });
    root.add(p);
    sized.push(p.material.uniforms.uView);
    return p;
  }

  // ---- light ----------------------------------------------------------------------------------------------------------------------
  /** The one great light of the place, with its shadow. `leaves`: how deep the shade of what grows overhead is (0 to 1); `open`: how much light gets through it. */
  function sunlight({ from, color = '#ffc678', strength = 4, reach = 8, at = [0, 0.5, 0], size = 2048, leaves = 0, open = 0.5 }) {
    const l = new THREE.DirectionalLight(color, strength), t = V(...at);
    overhead.x = leaves; overhead.y = reach * 2; overhead.w = open;
    l.position.copy(V(...from).normalize().multiplyScalar(18)).add(t);
    l.target.position.copy(t);
    l.castShadow = true;
    l.shadow.mapSize.set(phone ? 1024 : size, phone ? 1024 : size);
    Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.03;
    root.add(l, l.target);
    return l;
  }
  function soft({ sky: up = '#a8b3a4', earth = '#54402a', strength = 1.15, fill = '#d9c3c0', fillStrength = 0.9, from = [-2, 5, 8] }) {
    const f = new THREE.DirectionalLight(fill, fillStrength);
    f.position.set(...from);
    root.add(f, new THREE.HemisphereLight(up, earth, strength));
  }
  /** A small warm light that breathes like flame. Returns { light, halo, base }: change `base` to turn it up. */
  function flame(at, { color = '#ff9d45', strength = 1.5, reach = 4.5, size = 0.95, halo = 0.5, haloColor = '#ff9a3c', shadow = false } = {}) {
    const light = new THREE.PointLight(color, strength, reach, 2), h = glow(at.clone(), size, haloColor, halo);
    light.position.copy(at);
    if (shadow) { light.castShadow = true; light.shadow.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024); Object.assign(light.shadow.camera, { near: 0.08, far: reach }); light.shadow.bias = -0.002; light.shadow.normalBias = 0.02; }
    root.add(light, h);
    const f = { light, halo: h, base: strength, bright: 1, seed: at.x * 7 + at.z * 3, size };
    flames.push(f);
    return f;
  }
  /** An iron lantern with six panes. `hang`: a chain of that length above it. */
  function lantern(at, { scale = 1, hang = 0, light = true, strength, reach, shadow, metal, gold = false } = {}) {
    const p = Array.isArray(at) ? V(...at) : at, g = group(p), parts = once('lanternParts', () => {
      const l = [turned([[0.075, 0], [0.08, 0.01], [0.06, 0.025]], 6, 0), turned([[0.075, 0.2], [0.085, 0.215], [0.05, 0.255], [0.02, 0.275], [0.012, 0.3], [0, 0.305]], 6, 0)];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; l.push(new THREE.CylinderGeometry(0.005, 0.005, 0.19, 5).translate(Math.sin(a) * 0.068, 0.113, Math.cos(a) * 0.068)); }
      l.push(new THREE.TorusGeometry(0.022, 0.004, 6, 16).translate(0, 0.325, 0));
      return join(l);
    });
    g.scale.setScalar(scale);
    add(parts, metal ?? (gold ? mats.brass : mats.iron), { to: g });
    add(once('flameShape', () => turned([[0, 0.02], [0.018, 0.04], [0.026, 0.07], [0.012, 0.12], [0, 0.15]], 10)), once('flameMat', () => new THREE.MeshBasicMaterial({ color: hex('#ffc56a').multiplyScalar(3) })), { to: g, cast: false, get: false });
    add(once('paneShape', () => new THREE.CylinderGeometry(0.064, 0.064, 0.175, 6, 1, true)), once('paneMat', () => new THREE.MeshBasicMaterial({ color: '#ffb04d', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })), { to: g, at: V(0, 0.112, 0), cast: false, get: false });
    if (hang) add(new THREE.CylinderGeometry(0.004, 0.004, hang / scale, 5).translate(0, 0.34 + hang / scale / 2, 0), mats.iron, { to: g, cast: false });
    const mid = p.clone().add(V(0, 0.11 * scale, 0.02));
    const f = light ? flame(mid, { strength, reach, shadow, size: 0.95 * Math.sqrt(scale) }) : null;
    if (!light) { const s = glow(mid, 0.7 * scale, '#ff9a3c', 0.45); root.add(s); }
    return { group: g, flame: f, at: mid };
  }
  /** A lantern on a crook: an iron stem with a curl. */
  function crook(x, z, high = 1.15, { side = 1, ...o } = {}) {
    const y = ground(x, z);
    add(taperTube([V(x, y - 0.1, z), V(x, y + high * 0.6, z), V(x + 0.02 * side, y + high, z), V(x + 0.14 * side, y + high + 0.12, z), V(x + 0.26 * side, y + high + 0.03, z), V(x + 0.25 * side, y + high - 0.06, z)], () => 0.011, { seg: 34, round: 7 }), mats.iron);
    return lantern([x + 0.25 * side, y + high - 0.4, z], o);
  }
  /** A candle in its dish. */
  function candle(at, { high = 0.16, r = 0.032, strength = 0.8, reach = 3, dish = true } = {}) {
    const p = Array.isArray(at) ? V(...at) : at;
    if (dish) add(turned([[0, 0], [r * 1.7, 0.002], [r * 2, 0.016], [r * 1.8, 0.012], [0, 0.01]], 24, 0), mats.brass, { at: p });
    add(turned([[r, 0.006], [r * 1.02, high * 0.4], [r * 0.97, high * 0.93], [r * 1.04, high], [r * 0.7, high * 0.96], [0, high * 0.95]], 20, 3), once('wax', () => std({ color: '#efdcb4', emissive: '#c77a2c', emissiveIntensity: 0.35, roughness: 0.6 })), { at: p });
    add(turned([[0, 0], [0.007, 0.012], [0.009, 0.022], [0.004, 0.042], [0, 0.055]], 10), once('flameMat', () => new THREE.MeshBasicMaterial({ color: hex('#ffc56a').multiplyScalar(3) })), { at: p.clone().add(V(0, high, 0)), cast: false, get: false });
    return flame(p.clone().add(V(0, high + 0.05, 0)), { strength, reach, size: 0.42, halo: 0.6 });
  }

  // ---- masonry ------------------------------------------------------------------------------------------------------------------------
  const stoneTint = (base = '#b3a48e', moss = 0.45, seed = 1) => {
    const b = hex(base), d = b.clone().multiplyScalar(0.6), m = hex('#6b8a30'), l = b.clone().lerp(hex('#ffffff'), 0.18);
    return (a, n, c) => {
      const f = fbm(a.x * 2.4 + seed, a.y * 2.4, a.z * 2.4);
      c.copy(d).lerp(b, clamp(0.35 + f * 0.9)).lerp(l, clamp((f - 0.58) * 3));
      c.lerp(m, ease((n.y * 0.75 + (f - 0.5) * 1.4 + moss - 0.85) * 3) * 0.85);
    };
  };
  /** Lays paint flat on each face by where it is, so nothing stretches. */
  function planar(g, k = 1.1) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, a = V(), b = V();
    for (let i = 0; i < p.count; i += 3) {
      a.set(0, 0, 0);
      for (let j = 0; j < 3; j++) a.add(b.fromBufferAttribute(n, i + j));
      const x = Math.abs(a.x), y = Math.abs(a.y), z = Math.abs(a.z);
      for (let j = i; j < i + 3; j++) { if (y > x && y > z) uv.setXY(j, p.getX(j) * k, p.getZ(j) * k); else if (x > z) uv.setXY(j, p.getZ(j) * k, p.getY(j) * k); else uv.setXY(j, p.getX(j) * k, p.getY(j) * k); }
    }
    return g;
  }
  /** A cut stone, worn, its own shade. */
  const block = (w, high, d, seed, o = {}) => {
    const g = hewn(w, high, d, seed, o.wear ?? 0.022), k = 0.86 + 0.28 * (((seed * 37) % 17) / 17), t = stoneTint(o.color, o.moss, seed);
    return tinted(g, (a, n, c) => { t(a, n, c); c.multiplyScalar(k); });
  };
  /** What lies between the stones: dark, a little green, set back from their faces, so that no light shows through a wall. */
  const mortar = (w, high, d, color = '#b3a48e', parts = 1) => { const b = hex(color).multiplyScalar(0.46), m = hex('#5c6c32'); return tinted(new THREE.BoxGeometry(w, high, d, parts, 1, 1).toNonIndexed(), (a, n, c) => c.copy(b).lerp(m, noise(a.x * 5, a.y * 5, a.z * 5) > 0.56 ? 0.55 : 0)); };
  /** An arch of wedge stones round the origin, in x and y, facing z. */
  function arch({ r = 1, thick = 0.26, deep = 0.4, n = 13, from = 0, to = Math.PI, seed = 1, color, moss = 0.35, key = 0 }) {
    const list = [], step = ((to - from) * r) / n;
    for (let i = 0; i < n; i++) {
      const k = key && i === (n - 1) / 2 ? key : 0, g = block(step * 0.97, thick + k, deep + k * 0.5, seed + i, { color, moss });
      g.translate(0, thick / 2 + k * 0.3, 0);
      list.push(bend(g, r, from + (step * (i + 0.5)) / r), bend(mortar(step * 1.03, thick * 0.8, deep * 0.82, color, 3).translate(0, thick / 2, 0), r, from + (step * (i + 0.5)) / r));
    }
    return join(list);
  }
  /** A straight or round wall of coursed stones. Round: give `radius` and angles; straight: x from a to b. `skip(x, y, w, h)` leaves openings. */
  function wall({ from, to, y0 = 0, y1 = 2.4, row = 0.3, long = 0.55, deep = 0.35, radius, seed = 1, color, moss = 0.3, skip }) {
    const list = [], r = rng(seed), len = radius ? (to - from) * radius : to - from, rows = Math.max(1, Math.round((y1 - y0) / row)), high = (y1 - y0) / rows;
    const lay = (a, b, y, h, d, cuts) => {
      const mid = (a + b) / 2;
      if (skip?.(radius ? from + mid / radius : from + mid, y, (b - a) / 2, h / 2)) {
        // (where a whole stone would reach into an opening, smaller ones are fitted round it)
        if (cuts < 2 && b - a > 0.16) { lay(a, mid, y, h, d, cuts + 1); lay(mid, b, y, h, d, cuts + 1); }
        else if (cuts < 3 && h > 0.2) { lay(a, b, y - h / 4, h / 2, d, 3); lay(a, b, y + h / 4, h / 2, d, 3); }
        return;
      }
      const g = block((b - a) * 0.975, h * 0.965, d, seed * 31 + list.length, { color, moss }), m = mortar(b - a + 0.02, h * 1.04, d * 0.86, color, radius ? 3 : 1);
      g.translate(0, y, 0); m.translate(0, y, 0);
      if (radius) list.push(bend(g, radius, from + mid / radius, true), bend(m, radius, from + mid / radius, true)); else list.push(g.translate(from + mid, 0, 0), m.translate(from + mid, 0, 0));
    };
    for (let j = 0; j < rows; j++) for (let x = j % 2 ? -long * 0.4 : 0; x < len;) {
      const w0 = long * r.in(0.65, 1.35), a = Math.max(0, x), b = Math.min(len, x + w0);
      x += w0;
      if (b - a < 0.06) continue;
      lay(a, b, y0 + (j + 0.5) * high, high, deep * r.in(0.92, 1.06), 0);
    }
    return join(list);
  }
  /** Round stone things: a lathe with stone's tints. */
  const round = (profile, o = {}) => tinted(turned(profile, o.sides ?? 36, o.smooth ?? 3), stoneTint(o.color, o.moss ?? 0.4, o.seed ?? 3));

  // ---- cloth and comforts -------------------------------------------------------------------------------------------------------------------
  const weave = (seed, base, cols, k = 0.2) => once(`cloth|${seed}|${base}`, () => std({ map: paints.cloth(seed, base, cols, k), roughness: 1, side: THREE.DoubleSide }));
  const knit = (base, light, dark) => once(`knit|${base}`, () => std({ side: THREE.DoubleSide, roughness: 1, map: canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 16) for (let y = -16; y < H; y += 8) { const up = (x / 16) % 2; g.strokeStyle = (y / 8) % 2 ? light : dark; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + (up ? 16 : 0)); g.lineTo(x + 16, y + (up ? 0 : 16)); g.stroke(); }
  }, { repeat: [1, 1] }) }));
  /** A throw laid along a line of points ([x, y, z]), `wide` across `side`, with a fringe at the end. */
  function throwOver(points, side, wide, mat, { to = root, fringe = '#cdb893' } = {}) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), s = V(...side).normalize(), at = V(), l = path.getLength();
    add(sheet(24, 44, (u, v, q) => { path.getPointAt(v, at); const f = Math.sin(u * 15 + v * 3) * 0.013 * (0.4 + v); q.copy(at).addScaledVector(s, (u - 0.5) * wide * (1 + 0.12 * v) + f * 0.4); q.y += f; }, (u, v) => [u * wide * 4.5, v * l * 4.5]), mat, { to });
    const r = rng(71), end = points[points.length - 1], list = [];
    for (let i = 0; i < 24; i++) { const p = V(...end).addScaledVector(s, (i / 23 - 0.5) * wide * 1.12); list.push(taperTube([p, p.clone().add(V(r.in(-0.01, 0.01), -0.05, r.in(-0.01, 0.01))), p.clone().add(V(r.in(-0.02, 0.02), -0.1, r.in(-0.02, 0.02)))], [0.005, 0.004, 0.002], { seg: 4, round: 5 })); }
    add(mergeGeometries(list), once(`fringe|${fringe}`, () => std({ color: fringe })), { to });
  }
  /** A turned wooden chair with a bowed back. */
  function chair(at, yaw, { arms = false, cushion, scale = 1, to = root } = {}) {
    const c = group(at, yaw, to), parts = [], tube = (pts, rad, o = {}) => parts.push(taperTube(pts.map((p) => V(...p)), rad, { seg: 16, round: 9, uvLen: 0.8, ...o }));
    c.scale.setScalar(scale);
    const seat = new THREE.ExtrudeGeometry(rounded(0.5, 0.48, 0.14), { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, 0.43, 0);
    for (const [x, z] of [[-0.22, 0.2], [0.22, 0.2], [-0.2, -0.2], [0.2, -0.2]]) tube([[x * 0.8, 0.45, z * 0.8], [x * 0.93, 0.25, z * 0.93], [x * 1.08, 0, z * 1.08]], (t) => 0.021 + 0.008 * Math.sin(t * 9) * (1 - t) - t * 0.004);
    tube([[-0.2, 0.2, 0.19], [0, 0.205, 0.17], [0.2, 0.2, 0.19]], () => 0.011);
    tube([[-0.2, 0.22, 0], [0.2, 0.22, 0]], () => 0.011);
    const lean = (y) => -0.2 - (y - 0.45) * 0.24, bow = (x) => 0.45 + 0.56 * Math.sqrt(Math.max(0, 1 - (Math.abs(x) / 0.25) ** 3.2));
    tube([[-0.21, 0.45, lean(0.45)], [-0.25, 0.7, lean(0.7)], [-0.2, 0.93, lean(0.93)], [0, 1.02, lean(1.02)], [0.2, 0.93, lean(0.93)], [0.25, 0.7, lean(0.7)], [0.21, 0.45, lean(0.45)]], () => 0.017, { seg: 40 });
    for (let i = -3; i <= 3; i++) { const x = i * 0.055, y = bow(x * 1.18) - 0.005; tube([[x, 0.45, -0.2], [x * 1.18, y, lean(y)]], (t) => 0.0085 + 0.003 * Math.sin(t * 3.14), { seg: 6, round: 6 }); }
    if (arms) for (const s of [-1, 1]) {
      tube([[s * 0.25, 0.71, lean(0.71)], [s * 0.3, 0.7, -0.05], [s * 0.29, 0.69, 0.14], [s * 0.26, 0.685, 0.24]], (t) => 0.016 + 0.01 * ease((t - 0.6) * 2.5));
      tube([[s * 0.28, 0.69, 0.14], [s * 0.24, 0.45, 0.13]], () => 0.013, { seg: 8 });
    }
    add(mergeGeometries([seat, ...parts.map((g) => g.toNonIndexed())]), mats.dark, { to: c });
    if (cushion) add(pillow(0.4, 0.38, 0.16), cushion, { to: c, at: V(0.01, 0.65, -0.15), turn: [-0.26, 0, 0.06] });
    return c;
  }
  /** A brass table lamp with a painted cloth shade. Its flame stands inside the shade. */
  function tableLamp(at, { scale = 1, strength = 2.4, reach = 5, shadow = false } = {}) {
    const p = Array.isArray(at) ? V(...at) : at, g = group(p);
    g.scale.setScalar(scale);
    add(turned([[0.09, 0], [0.095, 0.015], [0.06, 0.035], [0.025, 0.05], [0.02, 0.09], [0.034, 0.13], [0.022, 0.17], [0.014, 0.24], [0.014, 0.36]], 28), mats.brass, { to: g });
    const cloth = canvasTexture(512, 256, (c, W, H) => {
      const r = rng(88), f = c.createLinearGradient(0, 0, 0, H);
      f.addColorStop(0, '#c9772a'); f.addColorStop(0.6, '#ffc877'); f.addColorStop(1, '#e79a43');
      c.fillStyle = f; c.fillRect(0, 0, W, H);
      strokes(c, W, H, r, 260, ['#ffe2a6', '#d98a3a', '#f3b35e'], { len: [10, 50], wide: [2, 6], angle: 1.57, spread: 0.1, alpha: [0.1, 0.3] });
      c.strokeStyle = c.fillStyle = 'rgba(122,60,20,.6)';
      for (let i = 0; i < 8; i++) { const x = i * 64 + 32; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 18, 236); c.quadraticCurveTo(x + 14, 150, x + 4, 48); c.stroke(); for (let j = 0; j < 9; j++) { const y = 215 - j * 18, s = j % 2 ? 1 : -1; c.beginPath(); c.ellipse(x + s * 13, y, 11, 5, -s * 0.7, 0, TAU); c.fill(); } }
      c.fillRect(0, 0, W, 8); c.fillRect(0, 246, W, 10);
    });
    add(turned([[0.2, 0], [0.175, 0.09], [0.13, 0.18], [0.1, 0.22]], 36, 4), new THREE.MeshStandardMaterial({ map: cloth, emissiveMap: cloth, emissive: '#ffb765', emissiveIntensity: 1.15, side: THREE.DoubleSide, roughness: 0.8 }), { to: g, at: V(0, 0.3, 0), cast: false, get: false });
    const f = flame(p.clone().add(V(0, 0.37 * scale, 0)), { strength, reach, size: 1.1, halo: 0.45, shadow });
    return { group: g, flame: f };
  }
  /** A jug with a bunch of flowers in it. */
  function jug(at, { scale = 1, to = root, kinds = ['lilac', 'white'], seed = 93, high = [0.36, 0.56] } = {}) {
    const g = group(at, 0, to), r = rng(seed), white = once('glaze', () => std({ side: THREE.DoubleSide, roughness: 0.55, map: canvasTexture(256, 256, (c, W, H) => { c.fillStyle = '#cbb79a'; c.fillRect(0, 0, W, H); strokes(c, W, H, rng(92), 260, ['#e4d5bb', '#a98f6f', '#8d7152', '#d8c5a6'], { len: [6, 40], wide: [3, 12], spread: 3, alpha: [0.1, 0.35] }); }) }));
    g.scale.setScalar(scale);
    add(turned([[0.05, 0], [0.06, 0.006], [0.088, 0.06], [0.092, 0.1], [0.066, 0.165], [0.05, 0.2], [0.062, 0.232]], 30), white, { to: g });
    add(taperTube([V(0.05, 0.21, 0), V(0.115, 0.2, 0), V(0.125, 0.13, 0), V(0.085, 0.08, 0)], () => 0.01, { seg: 18 }), white, { to: g, turn: [0, 2.6, 0] });
    const stems = [], heads = kinds.map(() => new Cards()), green = new Cards(), c = new THREE.Color();
    for (let i = 0; i < 15; i++) {
      const a = r() * TAU, d = r.in(0.05, 0.2), tip = V(Math.cos(a) * d, r.in(...high), Math.sin(a) * d), foot = V(0, 0.18, 0), mid = foot.clone().lerp(tip, 0.55).add(V(0, 0.05, 0)), k = i % kinds.length;
      stems.push(taperTube([foot, mid, tip], [0.004, 0.0032, 0.002], { seg: 8, round: 5 }));
      for (let j = 0; j < 16; j++) { const b = r() * TAU, e = 0.05 * Math.sqrt(r()), s = r.in(0.028, 0.05), n = V(Math.cos(b) * e * 14, 1, Math.sin(b) * e * 14).normalize(), side = V().crossVectors(n, V(0, 0, 1)).normalize(), u = V().crossVectors(side, n); heads[k].add(V(tip.x + Math.cos(b) * e, tip.y - e * 0.5 + r.in(-0.04, 0.01), tip.z + Math.sin(b) * e).addScaledVector(u, -s / 2), u.multiplyScalar(s), side.multiplyScalar(s), n, c.setScalar(r.in(0.8, 1.1))); }
      for (let j = 0; j < 3; j++) { const b = r() * TAU, s = r.in(0.08, 0.14), u = V(Math.cos(b), 0.5, Math.sin(b)).normalize(); green.add(foot.clone().lerp(mid, r.in(0.2, 0.9)), u.multiplyScalar(s), V(-Math.sin(b), 0, Math.cos(b)).multiplyScalar(s * 0.8), V(Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4).normalize(), c.setScalar(r.in(0.7, 1))); }
    }
    add(mergeGeometries(stems), once('stem', () => std({ color: '#5f7a36' })), { to: g });
    heads.forEach((x, i) => add(x.geometry(), bloom(kinds[i], { sway: 0.002 }), { to: g }));
    add(green.geometry(), leaf('spray', '#6f8f3c', { sway: 0.002, glow: 0.8 }), { to: g });
    return g;
  }
  /** Rows of books: fills from x0 to x1 on a shelf at height y, leaving `gaps` ([a, b]) empty. Collect with bookRow.done(). */
  const bookMat = () => once('books', () => std({ vertexColors: true, roughness: 0.7, map: canvasTexture(64, 128, (g, W, H) => {
    g.fillStyle = '#e8e8e8';
    g.fillRect(0, 0, W, H);
    strokes(g, W, H, rng(8), 90, ['#bbb', '#fff', '#999'], { len: [20, 60], wide: [2, 7], angle: 1.57, alpha: [0.1, 0.3] });
    g.fillStyle = '#e9b95c';
    for (const y of [12, 18, 46, 106, 112]) g.fillRect(0, y, W, 2.4);
    g.fillRect(22, 28, 20, 8);
  }) }));
  /** A worn table top of boards. Its picture lies flat: give the shape to `lieFlat` with the top's size in metres. */
  const tabletop = () => once('tabletop', () => std({ map: canvasTexture(1024, 1024, (g, W) => { const r = rng(3); for (let i = 0; i < 7; i++) { g.fillStyle = r.pick(['#8a6844', '#94714b', '#80603e']); g.fillRect(0, (i * W) / 7, W, W / 7 + 1); for (let j = 0; j < 130; j++) { g.globalAlpha = r.in(0.08, 0.3); g.strokeStyle = r.pick(['#b59468', '#5c4128', '#a58257']); g.lineWidth = r.in(1, 4); const y = ((i + r()) * W) / 7, x = r() * W; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 80, y + r.in(-5, 5), x + 160, y + r.in(-5, 5), x + r.in(160, 420), y); g.stroke(); } g.globalAlpha = 1; g.fillStyle = 'rgba(60,34,14,.75)'; g.fillRect(0, (i * W) / 7, W, 4); } }), roughness: 0.55 }));
  function lieFlat(g, size) { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / size + 0.5, p.getZ(i) / size + 0.5); return g; }
  /**
   * A book lying open. `left` and `right` are painted pages (maps). Returns the group and both page materials.
   * In the group: x along the open width, +z towards the reader, the spine at 0.
   */
  function openBook(at, yaw, { w: wide = 0.3, d = 0.4, high = 0.045, left, right, cover = '#4f3a2a', to = root } = {}) {
    const g = group(at, yaw, to), lift = (t) => high * (0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.8)) ** 0.75) * (t < 0.06 ? 0.55 + t * 7.5 : 1);
    const paper = (map) => std({ map: map ?? null, color: map ? '#ffffff' : '#f3e6c8', roughness: 0.95, side: THREE.DoubleSide }), mats2 = [paper(left), paper(right)];
    [-1, 1].forEach((s, i) => {
      add(sheet(30, 6, (u, v, q) => q.set((s < 0 ? u - 1 : u) * wide, lift(s < 0 ? 1 - u : u) + 0.006, (v - 0.5) * d)), mats2[i], { to: g, cast: false });
      const edge = new THREE.Shape(); edge.moveTo(0, 0.004); for (let j = 0; j <= 20; j++) edge.lineTo(s * wide * (j / 20), lift(j / 20) + 0.003); edge.lineTo(s * wide * 1.0, 0.004);
      add(new THREE.ExtrudeGeometry(edge, { depth: d * 0.992, bevelEnabled: false }).translate(0, 0, -d * 0.496), once('pageEdge', () => std({ color: '#cdb88f', roughness: 1, side: THREE.DoubleSide, map: canvasTexture(64, 64, (c) => { c.fillStyle = '#f1e2c2'; c.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 4) { c.fillStyle = 'rgba(120,88,50,.35)'; c.fillRect(0, y, 64, 1.4); } }, { repeat: [1, 14] }) })), { to: g });
    });
    add(new THREE.BoxGeometry(wide * 2.08, 0.008, d * 1.05), std({ color: cover, roughness: 0.7 }), { to: g, at: [0, 0.003, 0] });
    return { group: g, pages: mats2, lift: (x) => lift(Math.abs(x) / wide) + 0.006 };
  }
  /** A wooden bookcase full of books, its front towards +z. `gaps`: {row: [[x0, x1]]} kept free for other things. */
  function bookcase(at, yaw, { wide = 1.2, rows = 5, step = 0.42, seed = 1, gaps = {}, cols, deep = 0.32, to = root, empty = [] } = {}) {
    const g = group(at, yaw, to), r = rng(seed), books = [], high = 0.1 + rows * step, wood = [], box = (a, b, c, x, y, z) => wood.push(new THREE.BoxGeometry(a, b, c).translate(x, y, z));
    for (const s of [-1, 1]) box(0.055, high, deep, s * (wide / 2 - 0.0275), high / 2, 0);
    for (let i = 0; i <= rows; i++) { const y = 0.1 + i * step; box(wide - 0.06, 0.04, deep - 0.02, 0, y, 0); if (i < rows && !empty.includes(i)) bookRow(books, r, -wide / 2 + 0.06, wide / 2 - 0.06, y + 0.02, 0.03, { tall: [step * 0.55, step * 0.82], gaps: gaps[i] ?? [], ...(cols ? { cols } : {}) }); }
    box(wide - 0.06, high - 0.1, 0.02, 0, high / 2 + 0.05, -deep / 2 + 0.012); box(wide, 0.1, 0.03, 0, 0.05, deep / 2 - 0.03); box(wide + 0.07, 0.055, deep + 0.07, 0, high + 0.02, 0.01);
    add(join(wood), mats.wood, { to: g });
    if (books.length) add(join(books), bookMat(), { to: g });
    return { group: g, top: high + 0.048, shelf: (i) => 0.12 + i * step };
  }
  function bookRow(list, r, x0, x1, y, z = 0.02, { cols = ['#7a2f2a', '#3d5a3a', '#8a5a2c', '#6b2c4b', '#34506a', '#8f7440', '#5d3a2a', '#4d4a6b', '#944a35'], gaps = [], tall = [0.22, 0.33], deep = [0.17, 0.22] } = {}) {
    for (let x = x0; x < x1 - 0.06;) {
      const gap = gaps.find(([a, b]) => x > a && x < b);
      if (gap) { x = gap[1] + 0.001; continue; }
      const t = r.in(0.028, 0.06), hi = r.in(...tall), d = r.in(...deep), g = new THREE.BoxGeometry(t, hi, d, 3, 1, 1), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) if (p.getZ(j) > 0) p.setZ(j, p.getZ(j) + 0.012 * (1 - (p.getX(j) / (t / 2)) ** 2));
      g.computeVertexNormals();
      if (r() < 0.12) g.rotateZ(r.in(-0.16, 0.16));
      g.translate(x + t / 2, y + hi / 2, z);
      const c = hex(r.pick(cols)).multiplyScalar(r.in(0.8, 1.25));
      list.push(tinted(g, (a, n, o) => o.copy(c)));
      x += t + 0.003;
    }
  }

  // ---- water ------------------------------------------------------------------------------------------------------------------------------------
  /**
   * Still or running water at height `y`, over the ground you've dug. `outline`: a THREE.Shape in x and -z. Where the ground
   * lies close below, it clears to the bed. `plain`: a colour to shine with instead of a mirror, for running water. Returns { ripple(x, z, strength), uniforms }.
   */
  function water(outline, { y = 0, deep = '#16343a', shallow = '#4f7d6c', mirror = 0.85, flow = [0.02, 0.012], chop = 1, tint = '#ffffff', amber = 0, res = 0.5, murk = 0.45, bed = ground, plain, surf, fine = 96 } = {}) {
    const g = new THREE.ShapeGeometry(outline, 40).rotateX(-Math.PI / 2), target = plain ? null : new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 });
    // the depth under each point, from a picture of the ground
    g.computeBoundingBox();
    const b = g.boundingBox, N = phone ? Math.min(fine, 128) : fine, data = new Float32Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; data[k] = y - bed(lerp(b.min.x, b.max.x, (i + 0.5) / N), lerp(b.min.z, b.max.z, (j + 0.5) / N)); data[k + 3] = 1; }
    const depth = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType);
    depth.needsUpdate = true;
    for (let i = 0; i < N * N * 4; i++) data[i] = Math.min(4, data[i]);
    depth.type = THREE.HalfFloatType;
    depth.image.data = Uint16Array.from(data, (v) => THREE.DataUtils.toHalfFloat(v));
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    const rings = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, -100, 0));
    const u = { tMirror: { value: target?.texture ?? canvasTexture(64, 64, (c) => { const f = c.createLinearGradient(0, 0, 0, 64); f.addColorStop(0, plain); f.addColorStop(1, `#${hex(plain).multiplyScalar(0.35).getHexString()}`); c.fillStyle = f; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 40; i++) { c.globalAlpha = 0.25; c.fillStyle = i % 2 ? '#ffffff' : '#20301c'; c.fillRect((i * 23) % 64, (i * 37) % 64, 7, 2); } }) }, tDepth: { value: depth }, uM: { value: new THREE.Matrix4() }, uBox: { value: new THREE.Vector4(b.min.x, b.min.z, b.max.x - b.min.x, b.max.z - b.min.z) }, uDeep: { value: hex(deep) }, uShallow: { value: hex(shallow) }, uTint: { value: hex(tint) }, uFlow: { value: new THREE.Vector2(...flow) },
      uMirror: { value: mirror }, uChop: { value: chop }, uAmber: { value: amber }, uMurk: { value: murk }, uTime: time, uRings: { value: rings }, uGlow: { value: new THREE.Color(0, 0, 0) }, uSurf: { value: new THREE.Vector2(...(surf ?? [0, 0])) } };
    const mesh = add(g, new THREE.ShaderMaterial({ transparent: true, uniforms: u,
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uM; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vM = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tMirror, tDepth; uniform vec4 uBox, uRings[5]; uniform vec3 uDeep, uShallow, uTint, uGlow; uniform vec2 uFlow, uSurf; uniform float uMirror, uChop, uAmber, uMurk, uTime; varying vec3 vW; varying vec4 vM;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float w(vec2 p) { return n(p * 1.7 + uFlow * uTime * 14.0) * 0.6 + n(p * 4.6 - uFlow.yx * uTime * 26.0) * 0.28 + n(p * 11.0 + uFlow * uTime * 60.0) * 0.12; }
        void main() { vec2 p = vW.xz; float e = 0.04; vec2 g = vec2(w(p + vec2(e, 0.0)) - w(p - vec2(e, 0.0)), w(p + vec2(0.0, e)) - w(p - vec2(0.0, e))) * uChop;
          float ring = 0.0; for (int i = 0; i < 5; i++) { float a = uTime - uRings[i].z; if (a > 0.0 && a < 7.0) { vec2 d = p - uRings[i].xy; float l = length(d), k = sin((l - a * 0.55) * 26.0) * exp(-abs(l - a * 0.55) * 5.0) * exp(-a * 0.6) * uRings[i].w; g += (d / max(l, 0.05)) * k * 0.6; ring += abs(k); } }
          vec3 V = normalize(cameraPosition - vW); float facing = clamp(V.y, 0.0, 1.0), fres = mix(0.3, 1.0, pow(1.0 - facing, 2.2)) * uMirror;
          float d = texture2D(tDepth, (p - uBox.xy) / uBox.zw).r;
          vec2 m = vM.xy / vM.w + g * vec2(0.16, 0.3); vec2 mm = clamp(m, 0.002, 0.998); vec3 mir = texture2D(tMirror, mm).rgb * uTint;
          // the pool remembers another season: the left of its mirror turns to autumn
          if (uAmber > 0.0) { float at = (p.x - uBox.x) / uBox.z + (n(p * 1.1) - 0.5) * 0.16, l = dot(mir, vec3(0.3, 0.55, 0.15)); vec2 q = mm * vec2(46.0, 36.0);
            float leaves = smoothstep(0.44, 0.6, n(q) * 0.55 + n(q * 2.7 + 5.0) * 0.45) * smoothstep(0.25, 0.75, n(mm * 9.0 + 3.0) + 0.1);
            mir = mix(mir, vec3(0.95, 0.4, 0.12) * (0.35 + l * 0.9), smoothstep(0.5, 0.18, at) * leaves * uAmber);
            mir = mix(mir, vec3(0.55, 0.42, 0.75) * (0.2 + l), exp(-pow((at - 0.5) * 6.0, 2.0)) * 0.5 * uAmber);
            mir = mix(mir, vec3(0.5, 0.72, 0.2) * (0.3 + l * 0.8), smoothstep(0.58, 0.8, at) * leaves * 0.7 * uAmber); }
          float thick = 1.0 - exp(-max(d, 0.0) / uMurk); vec3 body = mix(uShallow, uDeep, thick) * 0.6 + uGlow * (0.4 + ring);
          vec3 c = mix(body, mir, fres) + ring * 0.06; float a = smoothstep(-0.01, 0.05, d) * mix(0.35, 0.98, max(thick, fres * 0.8));
          c += vec3(1.0, 0.95, 0.85) * smoothstep(0.045, 0.0, abs(d - 0.015)) * 0.1;
          // waves that roll in and break on the sand: a bright front with lace drawn out behind it
          if (uSurf.x > 0.0 && d < 0.8) { float q = n(p * 0.28 + 4.0), lace = n(p * 5.5 + uTime * 0.1) * 0.55 + n(p * 14.0 - uTime * 0.16) * 0.45, s = fract(d * 1.35 + uTime * 0.09 + q * 1.1), white = smoothstep(0.0, 0.035, s) * smoothstep(0.5, 0.03, s) * smoothstep(0.24, 0.62, lace + 0.32 - s * 0.9) * smoothstep(0.75, 0.15, d) + smoothstep(0.07 + 0.05 * sin(uTime * 0.6 + q * 9.0), 0.0, d) * smoothstep(0.3, 0.6, lace) * 0.8;
            white = clamp(white, 0.0, 1.0) * uSurf.x * smoothstep(uSurf.y + 1.5, uSurf.y - 1.0, p.y); c = mix(c, vec3(0.86, 0.9, 1.0) * 0.8 + mir * 0.35, white); a = max(a, white * smoothstep(-0.02, 0.02, d)); }
          gl_FragColor = vec4(c, a); }` }), { cast: false, get: false, at: V(0, y, 0), order: 1 });
    u.uBox.value.set(b.min.x, b.min.z, b.max.x - b.min.x, b.max.z - b.min.z);
    const cam = new THREE.PerspectiveCamera(), nrm = V(0, 1, 0), eye = V(), tar = V(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2(), level = y;
    let turnAt = 0;
    // (plain water still needs to know where the eye is, to shine)
    if (plain) { const spread = new THREE.Matrix4().set(0.16, 0, 0.05, 0.5, 0, 0, 0.16, 0.5, 0, 0, 0, 0, 0, 0, 0, 1); u.uM.value.copy(spread); }
    else befores.push((renderer, scene, camera) => {
      // (no mirror until the first picture has made its shadows; a phone then paints it every other picture)
      turnAt++;
      if (turnAt === 1 || (phone && turnAt % 2)) return;
      renderer.getDrawingBufferSize(size);
      const tw = Math.max(64, Math.round(size.x * (phone ? res * 0.7 : res))), th = Math.max(64, Math.round(size.y * (phone ? res * 0.7 : res)));
      if (target.width !== tw || target.height !== th) target.setSize(tw, th);
      eye.setFromMatrixPosition(camera.matrixWorld);
      if (eye.y < level) return;
      camera.getWorldDirection(tar);
      cam.position.set(eye.x, 2 * level - eye.y, eye.z);
      cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(nrm);
      cam.lookAt(eye.x + tar.x, 2 * level - eye.y - tar.y, eye.z + tar.z);
      cam.updateMatrixWorld();
      cam.projectionMatrix.copy(camera.projectionMatrix);
      // (a mirror's picture is turned left for right, so a view set to one side of a panel leans the other way)
      cam.projectionMatrix.elements[8] *= -1;
      u.uM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      // draw only what stands above the water
      plane.setFromNormalAndCoplanarPoint(nrm, tar.set(0, level, 0)).applyMatrix4(cam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const P = cam.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1 - 0.003; P[14] = clip.w;
      mesh.visible = false;
      const was = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(was);
      renderer.shadowMap.needsUpdate = shadows;
      mesh.visible = true;
    });
    let next = 0;
    return { mesh, uniforms: u, ripple(x, z, k = 1) { rings[next++ % 5].set(x, z, time.value, k); } };
  }
  /** A fall of water down a line of points, `wide` across. */
  function fall(points, side, wide, { speed = 1, strength = 0.75, clear = '#7fa09c' } = {}) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), s = V(...side).normalize(), at = V();
    // (threads of white over clear water, breaking up on the way down, and torn at the sides)
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: time, uK: { value: strength }, uL: { value: path.getLength() / wide }, uS: { value: speed }, uClear: { value: hex(clear) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `uniform float uTime, uK, uL, uS; uniform vec3 uClear; varying vec2 vUv; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { float v = vUv.y * uL, x = vUv.x + (n(vec2(v * 1.3, 4.0)) - 0.5) * 0.05, t = uTime * uS;
          float thread = n(vec2(x * 13.0, v * 0.9 - t * 1.9)) * 0.5 + n(vec2(x * 34.0, v * 1.7 - t * 3.1)) * 0.32 + n(vec2(x * 70.0, v * 3.6 - t * 4.4)) * 0.18, white = smoothstep(0.42, 0.68, thread + (vUv.y - 0.5) * 0.12);
          float ragged = 0.1 + 0.12 * n(vec2(v * 3.0 - t * 2.4, 7.0)), e = smoothstep(0.0, ragged, vUv.x) * smoothstep(1.0, 1.0 - ragged, vUv.x) * smoothstep(0.0, 0.05, vUv.y);
          vec3 c = mix(uClear, vec3(1.0, 0.99, 0.95), white * 0.92); gl_FragColor = vec4(c, e * uK * mix(0.34, 1.0, white)); }` });
    return add(sheet(6, 26, (u, v, q) => { path.getPointAt(v, at); q.copy(at).addScaledVector(s, (u - 0.5) * wide * (1 + 0.2 * v)); }, (u, v) => [u, v]), m, { cast: false, get: false, order: 2 });
  }
  /** Foam where water lands. */
  const foam = (at, size = 0.5) => { const s = []; for (let i = 0; i < 3; i++) { const g = glow(V(...at), size, '#f4fbf5', 0.3); g.scale.set(size * 1.6, size * 0.5, 1); root.add(g); s.push(g); } updates.push(() => s.forEach((g, i) => { const k = (time.value * 0.7 + i / 3) % 1; g.scale.set(size * (0.6 + k * 1.6), size * (0.25 + k * 0.3), 1); g.material.opacity = 0.34 * Math.sin(k * Math.PI); })); };

  /** A leaf of `n` lobes cut in stone, as lines pushed onto `list`: on the face of a wall at z, or lying `flat` at height y. */
  const carve = (list, x, y, z, k, n = 5, flat = false) => { const line = (pts, r) => list.push(taperTube(pts.map(([a, b]) => (flat ? V(x + a * k, y, z - b * k) : V(x + a * k, y + b * k, z))), () => r * k, { seg: 14, round: 6 }).toNonIndexed()); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5, l = 1 - Math.abs(a) * 0.28, c = Math.cos(a), s = Math.sin(a), p = (u, v) => [s * u + c * v, c * u - s * v]; line([p(0.1, 0), p(l * 0.45, 0.17), p(l * 0.85, 0.1), p(l, 0)], 0.022); line([p(0.1, 0), p(l * 0.45, -0.17), p(l * 0.85, -0.1), p(l, 0)], 0.022); line([p(0.1, 0), p(l * 0.5, 0.01), p(l * 0.82, 0)], 0.016); } line([[0, -0.34], [0.02, -0.1], [0, 0.1]], 0.026); };
  return {
    root, phone, add, group, std, mats, leaf, bloom, deck, once, join, planar, stoneTint, block, arch, wall, round, weave, knit, throwOver, chair, tableLamp, jug, openBook, tabletop, lieFlat, bookcase, bookRow, bookMat,
    carve, land, stand, flags, paving, rocks, tree, woods, oldTree, ferns, grass, beds, spires, wisteria, blooms, climb, fallen, farWoods, sky, hills, mist, rays, dust, sunlight, soft, flame, lantern, crook, candle, water, fall, foam,
    ground: (x, z) => ground(x, z), pathDistance: (x, z) => pathDistance(x, z), soil: (x, z, c) => soilAt(x, z, c),
    each: (f) => updates.push(f), first: (f) => befores.push(f),
    /** Petals coming down inside a box, and butterflies about their flowers (living.js). */
    petals: (low, high, colors, o = {}) => plain || root.add(petals(low, high, colors, { ...o, count: Math.round((o.count ?? 60) * (phone ? 0.5 : 1)) })),
    butterflies: (spots, colors, o) => plain || root.add(butterflies(phone ? spots.filter((_, i) => i % 2 === 0) : spots, colors, o)),
    /** Makes the meshes for everything collected on the way: cards, flowers, and the lawn they stand in. */
    finish() {
      if (!plain && lawns.length) wild();
      if (thickets.length) bushes();
      for (const [mat, { cards, o }] of decks) if (cards.p.length) add(cards.geometry(), mat, { get: true, ...o });
      decks.clear();
      for (const { kind, o, heads: h } of posies.values()) if (h.list.length) { const [n, inner, outer, heart, round] = BLOOMS[kind]; root.add(h.mesh(once(`head|${kind}`, () => flowerHead(n, round)), flowerPaint(inner, outer, heart, { own: o.own ?? 0.06 }))); }
      posies.clear();
      if (plain) return;
      moss();
      if (!lawns.length) return;
      const l = lawn({ ground, soil: soilAt, path: pathDistance, beds: lawns, stones, phone, dense });
      root.add(l.root);
      befores.push((r, s, camera) => l.follow(camera.position));
    },
    setView(px) { for (const u of sized) u.value = px; },
    update(dt) {
      for (const f of flames) {
        const k = f.bright * (1 + 0.05 * Math.sin(time.value * 7 + f.seed) * Math.sin(time.value * 3.1 + f.seed * 2));
        f.light.intensity = f.base * k;
        f.halo.material.opacity = Math.min(1, f.halo.userData.base * k);
      }
      for (const f of updates) f(dt);
    },
    before(renderer, scene, camera) { for (const f of befores) f(renderer, scene, camera); },
  };
}
