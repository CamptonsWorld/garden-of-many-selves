// The Wisdom Library, after art/library-room.webp and library-path.webp. The rules it keeps: world/places/library/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, glow, lerp, rng, sheet, strokes, taperTube, TAU, time, tinted, turned, V } from './kit.js';
import { visit, BUILT } from './visit.js';
import { drawFlower, flowerArt } from './keep.js';
import { tending, writing } from './rites.js';

const R = 4.3, H = 2.72, RISE = 1.75, TABLE = V(0.1, 0, -0.75), SUN = V(3.6, 8.5, 5.2);
const DOOR = { a: 0, half: 0.95, sill: 0, spring: 1.75 }, BACK = { a: -2.6, half: 0.62, sill: 0, spring: 1.3 }, WIN = { a: 2.42, half: 0.6, sill: 0.95, spring: 1.6 }, F1 = { a: 0.72, half: 0.46, sill: 0.85, spring: 1.5 }, F2 = { a: -0.72, half: 0.46, sill: 0.85, spring: 1.5 };
const HOLES = [DOOR, BACK, WIN, F1, F2], round = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], turn = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

const parchment = (draw, W = 512, hh = 700) => canvasTexture(W, hh, (g, w, h) => {
  const r = rng(W + hh); g.fillStyle = '#f0e1c0'; g.fillRect(0, 0, w, h);
  strokes(g, w, h, r, 260, ['#fbf0d6', '#dcc698', '#e7d3a8'], { len: [20, 90], wide: [4, 18], spread: 3, alpha: [0.06, 0.2] });
  const e = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.85); e.addColorStop(0, 'rgba(150,104,50,0)'); e.addColorStop(1, 'rgba(150,104,50,.35)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  draw?.(g, w, h, r);
});
const lines = (g, x, y, w, n, gap, r) => { g.strokeStyle = 'rgba(78,54,34,.5)'; g.lineWidth = 2.4; for (let i = 0; i < n; i++) { g.beginPath(); let u = x; const end = x + w * (i === n - 1 ? 0.55 : r.in(0.86, 1)); while (u < end) { const l = r.in(12, 46); g.moveTo(u, y + i * gap); g.quadraticCurveTo(u + l / 2, y + i * gap + r.in(-3, 3), Math.min(end, u + l), y + i * gap); u += l + r.in(6, 12); } g.stroke(); } };
/** A fern drawn with a brush, for the open folio. */
const fern = (g, x, y, s, a0, colour) => { g.save(); g.translate(x, y); g.rotate(a0); g.strokeStyle = g.fillStyle = colour; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.08, -s * 0.5, 0, -s); g.stroke(); for (let i = 1; i < 15; i++) for (const d of [-1, 1]) { const t = i / 15, l = s * 0.21 * Math.sin(Math.PI * (0.18 + t * 0.8)); g.save(); g.translate(s * 0.08 * Math.sin(t * Math.PI) * 0.6, -t * s); g.rotate(d * (1.15 - t * 0.4)); g.beginPath(); g.ellipse(0, -l / 2, l * 0.1 + 1, l / 2, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); };

async function build(w) {
  const { root, add, std, mats, leaf } = w, cut = w.planar, stone = mats.masonry, pale = { color: '#c9ae8c', moss: 0.1 }, plank = mats.wood;
  w.land({ paths: [[[0.7, 17], [-0.5, 13], [0.4, 9.6], [0, 7], [0, 4]], [[-1.9, -3.6], [-3.4, -6.5], [-3.0, -10], [-4.6, -15]]], width: 0.95, clear: [[0, 0, 4.9]], size: 46, rise: 1.6, rough: 0.55, seed: 51, soil: '#6a5040', moss: '#5f7536', deep: '#40562e', litter: '#7a5a3a', pathColor: '#a08a74',
    shape: (x, z, y) => { const d = Math.hypot(x, z), back = ease((1 - z) / 3); return d < R + 0.2 ? -0.1 : lerp(y - 0.48, y - 0.06, back); } });

  // ---- the round wall, with its ways in and its windows ------------------------------------------------------------------------------------------
  const open = (q, a, y, pad = 0) => { const x = Math.abs(turn(a - q.a)) * R; return y > q.sill - pad && x < q.half + pad && y < q.spring + Math.sqrt(Math.max(0, (q.half + pad) ** 2 - x * x)); };
  const skip = (a, y, h2, v2) => HOLES.some((q) => { const x = Math.abs(turn(a - q.a)) * R - h2 * 0.55, hh = q.half + 0.16; return x < hh && y + v2 * 0.6 > q.sill && y - v2 * 0.6 < q.spring + Math.sqrt(Math.max(0, hh * hh - Math.max(0, x) ** 2)); });
  add(cut(w.wall({ from: 0.02, to: TAU + 0.02, y0: -0.55, y1: H, row: 0.272, long: 0.5, deep: 0.44, radius: R, seed: 15, ...pale, skip })), stone);
  // the mortar behind the stones
  const bed = (a0, a1, y0, y1) => y1 - y0 > 0.02 && add(new THREE.CylinderGeometry(R, R, y1 - y0, Math.ceil((a1 - a0) * 14), 1, true, a0, a1 - a0), w.once('mortar', () => std({ color: '#7d6853', roughness: 1, side: THREE.DoubleSide })), { at: [0, (y0 + y1) / 2, 0], get: false });
  const marks = HOLES.map((q) => [q.a - q.half / R, q.a + q.half / R, q]).sort((a, b) => a[0] - b[0]);
  marks.forEach(([a0, a1, q], i) => { const next = marks[(i + 1) % marks.length][0] + (i === marks.length - 1 ? TAU : 0); bed(a1, next, -0.5, H); bed(a0, a1, q.spring + q.half + 0.02, H); bed(a0, a1, -0.5, q.sill); });
  // each opening: its stones, its sill
  HOLES.forEach((q, i) => {
    const g = w.group(round(q.a, R, 0), q.a), parts = [w.arch({ r: q.half, thick: 0.23, deep: 0.56, n: q === DOOR ? 15 : 11, seed: 60 + i * 9, color: '#d6bd9a', moss: 0.12, key: 0.05 }).translate(0, q.spring, 0)];
    for (let y = q.sill, j = 0; y < q.spring - 0.05; j++) { const h1 = Math.min(0.3, q.spring - y); for (const s of [-1, 1]) parts.push(w.block(j % 2 ? 0.36 : 0.25, h1 * 0.97, 0.56, 200 + i * 20 + j, { color: '#d6bd9a', moss: 0.12 }).translate(s * (q.half + (j % 2 ? 0.18 : 0.125)), y + h1 / 2, 0)); y += h1; }
    if (q.sill) parts.push(w.block(q.half * 2 + 0.5, 0.11, 0.72, 90 + i, { color: '#dcc5a4', moss: 0.12 }).translate(0, q.sill - 0.055, 0));
    add(cut(w.join(parts)), stone, { to: g });
    if (!q.sill) return;
    // the frame and its bars
    const bars = [], bar = (a, b, r = 0.016) => bars.push(taperTube([V(...a), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), V(...b)], () => r, { seg: 4, round: 6 })), hoop = Array.from({ length: 21 }, (_, k) => V(Math.cos((k / 20) * Math.PI) * q.half * 0.98, q.spring + Math.sin((k / 20) * Math.PI) * q.half * 0.98, 0)), lip = (x) => q.spring + Math.sqrt(Math.max(0, (q.half * 0.98) ** 2 - x * x));
    bars.push(taperTube(hoop, () => 0.032, { seg: 40, round: 8 }));
    for (const s of [-1, 1]) bar([s * q.half * 0.98, q.sill, 0], [s * q.half * 0.98, q.spring, 0], 0.032);
    const n = q === WIN ? 4 : 3;
    for (let k = 1; k < n; k++) { const x = lerp(-q.half, q.half, k / n); bar([x, q.sill, 0], [x, lip(x), 0]); }
    for (let y = q.sill + 0.02; y < q.spring + q.half * 0.8; y += 0.27) { const x = y < q.spring ? q.half : Math.sqrt(Math.max(0, q.half ** 2 - (y - q.spring) ** 2)); bar([-x, y, 0], [x, y, 0]); }
    add(w.join(bars), plank, { to: g });
  });
  add(cut(w.wall({ from: 0, to: TAU, y0: H, y1: H + 0.2, row: 0.2, long: 0.7, deep: 0.58, radius: R, seed: 19, color: '#cdb390', moss: 0.45 })), stone);

  // ---- the roof: stones between wooden ribs inside, moss and leaves outside -----------------------------------------------------------------------------
  const roof = (grow) => (u, v, q) => { const a = u * TAU, t = v * 0.985 * (Math.PI / 2), r = (R + grow) * Math.cos(t); q.set(Math.sin(a) * r, H + 0.1 + (RISE + grow) * Math.sin(t), Math.cos(a) * r); };
  const inside = add(cut(tinted(sheet(96, 26, roof(-0.06)).toNonIndexed(), (p, n, c) => { w.stoneTint('#c4a884', 0, 3)(p, V(0, 0, 0), c); })), std({ map: stone.map, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { cast: false });
  add(cut(tinted(sheet(96, 26, roof(0.22)).toNonIndexed(), (p, n, c) => c.set('#6d7c3c').lerp(new THREE.Color('#8c7c5c'), ease((fbm(p.x * 0.9, p.y, p.z * 0.9) - 0.46) * 5)).multiplyScalar(0.8 + fbm(p.x * 4, p.y * 4, p.z * 4) * 0.5))), std({ map: stone.map, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), { cast: false });
  const beams = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + TAU / 24; beams.push(taperTube(Array.from({ length: 12 }, (_, k) => { const t = (k / 11) * 0.95 * (Math.PI / 2); return V(Math.sin(a) * (R - 0.2) * Math.cos(t), H + 0.02 + (RISE - 0.12) * Math.sin(t), Math.cos(a) * (R - 0.2) * Math.cos(t)); }), (t) => 0.085 - t * 0.02, { seg: 30, round: 8, bump: 0.06, seed: i })); }
  beams.push(new THREE.TorusGeometry(R - 0.3, 0.085, 10, 110).rotateX(Math.PI / 2).translate(0, H + 0.0, 0).toNonIndexed(), new THREE.TorusGeometry(0.42, 0.085, 12, 48).rotateX(Math.PI / 2).translate(0, H + RISE - 0.13, 0).toNonIndexed(), new THREE.CylinderGeometry(0.2, 0.14, 0.14, 24).translate(0, H + RISE - 0.14, 0).toNonIndexed());
  add(w.join(beams.map((g) => (g.index ? g.toNonIndexed() : g))), plank, { cast: false });
  add(cut(w.round([[0.42, 0], [0.4, 0.07], [0.2, 0.12], [0.12, 0.2], [0.16, 0.28], [0.08, 0.36], [0.05, 0.44], [0.015, 0.58]], { color: '#8c8172', moss: 0.3, sides: 24 })), stone, { at: [0, H + RISE + 0.26, 0] });

  // ---- the doors, standing open, and the steps ---------------------------------------------------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const g = w.group([s * (DOOR.half + 0.03), 0, R + 0.2], s * 1.98), wide = DOOR.half * 0.97, leaf1 = [];
    for (let i = 0; i < 5; i++) { const x0 = (i / 5) * wide, x1 = ((i + 1) / 5) * wide - 0.008, m = (x0 + x1) / 2, top = DOOR.spring + Math.sqrt(Math.max(0.02, DOOR.half ** 2 - (DOOR.half - m) ** 2)); leaf1.push(new THREE.BoxGeometry(x1 - x0, top, 0.05, 1, 1, 1).translate(-s * m, top / 2, 0)); }
    for (const y of [0.35, 1.45]) leaf1.push(new THREE.BoxGeometry(wide * 0.96, 0.14, 0.035).translate(-s * wide * 0.5, y, -0.04), new THREE.BoxGeometry(wide * 0.96, 0.14, 0.035).translate(-s * wide * 0.5, y, 0.04));
    add(w.join(leaf1), plank, { to: g });
    for (const y of [0.35, 1.45]) for (const z of [-0.062, 0.062]) add(new THREE.BoxGeometry(wide * 0.7, 0.045, 0.008), mats.iron, { to: g, at: [-s * wide * 0.36, y, z] });
    for (const z of [-0.07, 0.07]) add(new THREE.TorusGeometry(0.062, 0.011, 8, 26), mats.iron, { to: g, at: [-s * wide * 0.86, 0.98, z] });
  }
  for (let i = 0; i < 4; i++) add(cut(w.wall({ from: -1.35 - i * 0.07, to: 1.35 + i * 0.07, y0: -0.75, y1: -0.02 - i * 0.135, row: 0.8, long: 0.9, deep: 0.5, seed: 70 + i, color: '#d2bb9b', moss: 0.2 })), stone, { at: [0, 0, R + 0.28 + i * 0.36] });
  add(new THREE.CircleGeometry(R + 0.1, 72).rotateX(-Math.PI / 2), w.paving({ size: (R + 0.1) * 2, step: 0.62, seed: 8, moss: 0.55, tones: ['#a98a70', '#b7967a', '#9b7d66', '#b08f72'], gap: '#5c4634' }), { at: [0, 0.0, 0], cast: false });

  // ---- shelves all round ----------------------------------------------------------------------------------------------------------------------------------------------------------
  const cols = ['#5f7048', '#7c5f38', '#8f7f4e', '#4f6153', '#70503a', '#a3936a', '#645066', '#3f5548', '#8b5a3a'], at = (a, r = R - 0.43) => [round(a, r, 0), a + Math.PI];
  const vase = [[0.03, 0], [0.055, 0.01], [0.075, 0.06], [0.06, 0.12], [0.035, 0.15], [0.045, 0.175]], clay = w.once('pots', () => std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
  const pot = (to, p, s, colour) => add(tinted(turned(vase, 24), (q, n, c) => c.set(colour).multiplyScalar(0.85 + fbm(q.x * 20, q.y * 20, q.z * 20) * 0.35)), clay, { to, at: p, scale: s });
  const CASES = [[-1.42, 1.18, 5, 31, { 2: [[-0.12, 0.14]], 4: [[0.2, 0.44]] }], [-1.76, 1.18, 5, 32, { 1: [[-0.45, -0.2]], 3: [[0.12, 0.4]] }], [-2.1, 1.1, 5, 33, { 2: [[0.15, 0.42]] }], [-3.06, 1.26, 5, 34, { 3: [[-0.5, 0.5]], 1: [[-0.2, 0.08]], 4: [[0.25, 0.5]] }], [2.88, 1.16, 5, 35, { 2: [[-0.14, 0.12]], 4: [[-0.4, -0.16]] }], [1.95, 1.12, 5, 36, { 1: [[0.08, 0.36]], 3: [[-0.46, -0.2]] }], [1.62, 1.1, 5, 37, { 2: [[-0.48, 0.48]], 4: [[0.1, 0.36]] }]];
  const cases = CASES.map(([a, wide, rows, seed, gaps]) => { const c = w.bookcase(...at(a), { wide, rows, seed, gaps, cols }); for (const [row, list] of Object.entries(gaps)) for (const [x0, x1] of list) if (x1 - x0 < 0.5) pot(c.group, [(x0 + x1) / 2, c.shelf(+row) + 0.0, 0.03], 1.35, rng(seed + +row).pick(['#b98a5c', '#8c9a74', '#cbb58e', '#9a7560'])); return c; });
  const low = [w.bookcase(...at(-1.06), { wide: 1.35, rows: 2, seed: 41, cols, gaps: { 0: [[0.1, 0.6]] } }), w.bookcase(...at(1.24), { wide: 1.35, rows: 2, seed: 43, cols, gaps: { 0: [[-0.6, -0.1]] } })];
  // baskets in the low shelves, an open book on each
  const cane = canvasTexture(128, 128, (g, W) => { g.fillStyle = '#6d4a2a'; g.fillRect(0, 0, W, W); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#c99a62' : '#a87a48'; g.fillRect(x * 16 + 1, y * 16 + 2, 14, 12); } }, { repeat: [3, 1.5] });
  [[low[0], 0.35], [low[1], -0.35]].forEach(([c, x]) => add(new THREE.BoxGeometry(0.46, 0.26, 0.24), std({ map: cane, roughness: 0.95 }), { to: c.group, at: [x, c.shelf(0) + 0.13, 0.02] }));
  const sprig = (seed) => parchment((g, W, hh, r) => { fern(g, W * 0.52, hh * 0.86, hh * 0.66, r.in(-0.16, 0.16), ['#5d7a3c', '#6a7f4a', '#4f6b3e'][seed % 3]); lines(g, W * 0.1, hh * 0.92, W * 0.5, 2, 18, r); });
  w.openBook([0.1, low[0].top + 0.005, 0.04], 0.15, { w: 0.23, d: 0.3, left: sprig(1), right: parchment((g, W, hh, r) => lines(g, W * 0.14, hh * 0.14, W * 0.7, 18, 28, r)), to: low[0].group });
  // the herb cards: the site's own plant drawings
  const herbs = ['lavender', 'chamomile', 'peppermint'], cards = herbs.map((id) => parchment(null, 384, 512));
  const ink = herbs.map((id, i) => drawFlower(cards[i], flowerArt(id), 44, 10, 296).then(() => { const g = cards[i].image.getContext('2d'); g.fillStyle = '#5b4330'; g.font = 'italic 34px Georgia, serif'; g.textAlign = 'center'; g.fillText(globalThis.GardenBotany?.plants?.[id]?.name ?? '', 192, 478); cards[i].needsUpdate = true; }));
  const card = (tex, to, p, t, s = 1) => { const g = w.group(p, t[1], to); g.rotation.x = t[0]; add(new THREE.BoxGeometry(0.27 * s, 0.36 * s, 0.012), [0, 1, 2, 3, 4, 5].map((k) => (k === 4 ? std({ map: tex, roughness: 0.95 }) : w.once('cardEdge', () => std({ color: '#d9c59b' })))), { to: g, at: [0, 0.18 * s, 0] }); return g; };
  const held = [card(cards[0], low[1].group, [-0.3, low[1].top, 0.02], [-0.22, 0.1]), card(cards[1], low[1].group, [0.06, low[1].top, 0.0], [-0.22, -0.05]), card(cards[2], low[1].group, [0.42, low[1].top, 0.02], [-0.22, -0.16])];
  card(cards[0], cases[3].group, [-0.22, cases[3].shelf(3), 0.04], [-0.16, 0.04], 0.95); card(cards[1], cases[3].group, [0.14, cases[3].shelf(3), 0.05], [-0.16, -0.05], 0.95);
  card(cards[2], cases[6].group, [-0.18, cases[6].shelf(2), 0.04], [-0.16, 0.05], 0.95); card(cards[0], cases[6].group, [0.18, cases[6].shelf(2), 0.05], [-0.16, -0.05], 0.95);

  // ---- the round table, the folio, the chair ------------------------------------------------------------------------------------------------------------------------------------------
  add(sheet(96, 1, (u, v, q) => { const a = u * TAU, r = 1.72 * (1 - v); q.set(Math.cos(a) * r, 0.016, Math.sin(a) * r); }, (u, v) => [0.5 + Math.cos(u * TAU) * 0.5 * (1 - v), 0.5 + Math.sin(u * TAU) * 0.5 * (1 - v)]), std({ roughness: 1, side: THREE.DoubleSide, map: canvasTexture(1024, 1024, (g, W) => {
    const c = W / 2, r = rng(4); g.fillStyle = '#525a34'; g.fillRect(0, 0, W, W);
    for (const [q, colour, l] of [[500, '#39481f', 24], [474, '#a39b5c', 7], [400, '#a39b5c', 7], [386, '#39481f', 10]]) { g.strokeStyle = colour; g.lineWidth = l; g.beginPath(); g.arc(c, c, q, 0, TAU); g.stroke(); }
    g.fillStyle = '#b8ae6c'; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; g.save(); g.translate(c + Math.cos(a) * 437, c + Math.sin(a) * 437); g.rotate(a + (i % 2 ? 0.5 : -0.5) + Math.PI / 2 + 0.5); g.beginPath(); g.ellipse(0, 0, 27, 9, 0, 0, TAU); g.fill(); g.restore(); }
    for (let i = 0; i < 9000; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 508; g.globalAlpha = 0.16; g.strokeStyle = r() < 0.5 ? '#8f9a58' : '#2b3716'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, q, a, a + 10 / Math.max(20, q)); g.stroke(); }
  }) }), { at: [TABLE.x, 0, TABLE.z + 0.1], cast: false });
  const table = w.group(TABLE, 0.15), legs = [];
  add(turned([[0, 0.72], [0.82, 0.72], [0.865, 0.735], [0.865, 0.765], [0.84, 0.785], [0, 0.785]], 64, 1), w.tabletop(), { to: table });
  { const g = table.children[0].geometry, p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 1.8 + 0.5, p.getZ(i) / 1.8 + 0.5); }
  legs.push(turned([[0.1, 0.16], [0.17, 0.2], [0.13, 0.28], [0.1, 0.4], [0.15, 0.52], [0.13, 0.6], [0.24, 0.72]], 32).toNonIndexed());
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, d = V(Math.cos(a), 0, Math.sin(a)); legs.push(taperTube([d.clone().multiplyScalar(0.07).setY(0.26), d.clone().multiplyScalar(0.28).setY(0.2), d.clone().multiplyScalar(0.46).setY(0.05), d.clone().multiplyScalar(0.58).setY(0.045)], (t) => 0.07 - 0.02 * t, { seg: 16, round: 9 }).toNonIndexed()); }
  add(w.join(legs), plank, { to: table });
  const leftPage = parchment((g, W, hh, r) => { fern(g, W * 0.46, hh * 0.9, hh * 0.76, -0.12, '#5c7a3a'); fern(g, W * 0.7, hh * 0.86, hh * 0.4, 0.35, '#7b8d4c'); lines(g, W * 0.1, hh * 0.1, W * 0.34, 3, 24, r); }), rightPage = parchment((g, W, hh, r) => { lines(g, W * 0.14, hh * 0.12, W * 0.72, 9, 30, r); fern(g, W * 0.66, hh * 0.93, hh * 0.38, 0.3, '#64803e'); lines(g, W * 0.14, hh * 0.62, W * 0.36, 7, 30, r); });
  const folio = w.openBook([0.02, 0.787, 0.14], -0.12, { w: 0.33, d: 0.44, high: 0.06, left: leftPage, right: rightPage, cover: '#3d4a2c', to: table });
  const pen = taperTube([V(0.5, 0.8, 0.33), V(0.56, 0.802, 0.2), V(0.62, 0.812, 0.06)], (t) => 0.006 - t * 0.002, { seg: 8, round: 7 }); add(pen, mats.dark, { to: table });
  w.jug([-0.16, 0.787, -0.42], { scale: 1.05, to: table, kinds: ['lilac', 'white'] });
  add(turned([[0, 0.012], [0.045, 0.012], [0.05, 0], [0.056, 0.05], [0.05, 0.11], [0.044, 0.11], [0.046, 0.05], [0.04, 0.02]], 30), std({ color: '#7f8a66', roughness: 0.6, side: THREE.DoubleSide }), { to: table, at: [-0.56, 0.787, 0.0] });
  add(new THREE.TorusGeometry(0.03, 0.008, 8, 20), std({ color: '#7f8a66', roughness: 0.6 }), { to: table, at: [-0.62, 0.84, 0.02] });
  [['#5f7048', 0.34, 0], ['#8a6a3e', 0.3, 0.2], ['#4b5d58', 0.29, -0.12]].forEach(([c, s, t], i) => { const g = w.group([0.52, 0.787 + i * 0.047, -0.26], t, table); add(new THREE.BoxGeometry(s, 0.043, s * 0.72), [0, 1, 2, 3, 4, 5].map((k) => (k === 2 || k === 3 || k === 1 ? w.once(`cloth${c}`, () => std({ color: c, roughness: 0.75 })) : w.once('leaves', () => std({ color: '#e7d6b1' })))), { to: g, at: [0, 0.022, 0] }); });
  for (const [x, z, t] of [[0.52, 0.24, 0.4], [0.42, 0.42, 0.1]]) add(new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2), std({ map: rightPage, side: THREE.DoubleSide }), { to: table, at: [x, 0.79 + x * 0.002, z], turn: [0, t, 0], cast: false });
  const mine = w.chair([1.02, 0, 0.42], -2.46, { arms: true, scale: 1.04 });
  w.throwOver([[0.06, 0.46, -0.47], [0.06, 0.8, -0.42], [0.06, 1.045, -0.345], [0.06, 0.99, -0.28], [0.06, 0.75, -0.235], [0.06, 0.56, -0.17]], [1, 0, 0], 0.4, w.knit('#5f7338', '#7c8f50', '#445525'), { to: mine, fringe: '#8c9f58' });

  // ---- lamps, plants, ivy ---------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const lampL = w.lantern(round(-2.28, R - 0.45, 1.95), { scale: 1.1, hang: 0.5, strength: 1.7, reach: 4 }), lampR = w.lantern(round(2.7, R - 0.45, 1.95), { scale: 1.1, hang: 0.5, strength: 1.7, reach: 4 });
  for (const s of [-1, 1]) w.lantern(round(s * 0.36, R + 0.42, 1.75), { scale: 1.25, hang: 0.18, strength: 2.2, reach: 4 });
  w.lantern([2.05, w.ground(2.05, 8.6) + 0.4, 8.6], { scale: 1.4, strength: 2.6, reach: 4 });
  const ivy = '#6f933a', inward = (p) => V(-p.x, 0.5, -p.z).normalize(), out = (p) => V(p.x, 1.5, p.z).normalize(), ring = (a0, a1, r, y, n = 7) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return round(lerp(a0, a1, t), r, y + 0.06 * Math.sin(i * 2.1)); });
  [[-2.95, -3.5], [2.2, 2.7], [-1.1, -1.5], [1.2, 1.5], [-2.2, -2.5]].forEach(([a, b], i) => w.climb(80 + i, ring(a, b, R - 0.3, H - 0.02), inward, { size: 0.14, every: 0.011, spread: 0.2, color: ivy }));
  [[-2.95, 0.7], [2.16, 1.0], [-1.04, 1.1], [1.1, 0.9], [-2.3, 0.6], [3.3, 0.5]].forEach(([a, l], i) => w.climb(90 + i, [round(a, R - 0.32, H), round(a + 0.02, R - 0.3, H - l * 0.5), round(a - 0.02, R - 0.28, H - l)], inward, { size: 0.12, every: 0.016, spread: 0.12, color: ivy }));
  for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5; w.climb(110 + i, ring(a - 0.3, a + 0.3, R + 0.3, H + 0.2), out, { size: 0.2, every: 0.011, spread: 0.3, color: ivy }); w.climb(120 + i, [0, 0.25, 0.5, 0.75].map((t) => { const e = t * 1.3; return round(a + 0.1 * Math.sin(t * 5 + i), (R + 0.32) * Math.cos(e), H + 0.15 + (RISE + 0.3) * Math.sin(e)); }), (p) => V(p.x * 0.4, 1, p.z * 0.4).normalize(), { size: 0.2, every: 0.013, spread: 0.34, color: ivy }); }
  for (const [a, y] of [[-0.4, 0.2], [0.4, 0.15], [-1.05, 0.2], [1.06, 0.1]]) w.climb(130 + Math.round(a * 9), [round(a, R + 0.3, -0.45), round(a + 0.04, R + 0.3, 0.8 + y), round(a - 0.03, R + 0.3, 1.8 + y), round(a + 0.05, R + 0.34, H + 0.1)], (p) => V(p.x, 0.1, p.z).normalize(), { size: 0.14, every: 0.015, spread: 0.17, color: ivy });
  const hang = [], rw = rng(15); for (const a of [-1.15, -1.0, -0.85, -0.52, -0.42, -0.3, 0.36, 0.95, 1.1]) hang.push([...round(a + rw.in(-0.05, 0.05), R + 0.46, H + 0.2 - rw() * 0.1), rw.in(0.4, 0.85)]);
  w.wisteria(hang);
  w.ferns([[-1.6, 3.35, 0.5], [1.7, 3.35, 0.5]], '#86a746'); // (two pots by the door, inside)
  w.beds([[-1.65, 3.4, 'white', { count: 10, spread: 0.22 }], [1.75, 3.4, 'white', { count: 10, spread: 0.22 }]], '#86a746');
  { const s = w.group(round(WIN.a, R - 0.2, WIN.sill), WIN.a), fern2 = rng(5); add(turned([[0.06, 0], [0.09, 0.02], [0.1, 0.1], [0.085, 0.13], [0.07, 0.12]], 26), std({ color: '#a9794f', roughness: 0.85, side: THREE.DoubleSide }), { to: s, at: [0.3, 0, 0] }); s.updateMatrixWorld(true); const foot = s.localToWorld(V(0.3, 0.1, 0)), d = w.deck(leaf('fern', '#8fb04a', { glow: 1.4 })); for (let i = 0; i < 16; i++) { const a = fern2() * TAU, dir = V(Math.cos(a), fern2.in(0.5, 1.3), Math.sin(a)).normalize(); d.add(foot, dir.multiplyScalar(0.36), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.12), V(0, 1, 0), new THREE.Color(1, 1, 1)); } }

  // ---- the wood outside --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const green = leaf('spray', '#8fa945', { glow: 2 }), soft = leaf('spray', '#a7b858', { glow: 2.1 }), dim = leaf('spray', '#8a8fa0', { glow: 1.2 }), maple = leaf('ivy', '#a2b648', { glow: 2, sway: 0.02 });
  w.oldTree(17, [[-5.2, -0.7, 8.2], [-5.0, 1.2, 7.9], [-4.4, 2.9, 7.4], [-3.0, 4.3, 7.0], [-1.0, 5.0, 6.8], [1.2, 5.0, 6.6]], [0.8, 0.6, 0.45, 0.28, 0.14, 0.03], { leaves: maple, size: 0.32, roots: 9, moss: 0.95, limbs: [[0.4, [-1.4, 2.2, 0.3], 0.22]], clumps: [[-5.4, 5.6, 7.6, 1.7, 190], [-3.0, 5.4, 7.0, 1.1, 110], [-1.0, 5.6, 6.8, 0.9, 70], [0.8, 5.3, 6.6, 0.8, 56]] });
  w.woods({ seed: 91, count: 60, tries: 3000, from: 7, to: 21, apart: 1.9, avoid: (x, z) => (z > 4 && Math.abs(x) < 5) || Math.hypot(x, z) < 7.4, mix: [['oak', green, 3], ['young', soft, 3], ['oak', dim, 2]] });
  w.farWoods({ sky: ['#5c6a5a', '#a3a56c', '#b0a868', '#42522e'], layers: [['#8a9a62', '#c9c274', '#77784e'], ['#61783c', '#a3a84a', '#5a5c3a'], ['#3f5a28', '#7f9638', '#43432c']], mist: '#7f8a58', sun: V(2, 3, -7), sunColor: ['rgba(255,238,180,1)', 'rgba(240,206,130,.55)', 'rgba(140,130,90,0)'], sunSize: 520, seed: 22, thick: 0.6, flowers: ['#d9c2f0', '#f6f0dc', '#c79be0'] });
  w.mist([[-5, 0.2, 9, 7], [5, 0.2, 9, 7], [-7, 0.6, 2, 8], [7, 0.6, 2, 8], [-3.5, 0.5, -9, 7]], '#d6d2ae', 0.12);
  w.rays([[3.6, 4.4, 1.6, 1.0, 0.3, -0.5, 9], [4.6, 4.5, 0.6, 1.2, 0.26, -0.5, 9], [-3.4, 3.0, -7.5, 0.9, 0.4, 0.4, 7]], '#ffe6ac');
  w.flags([-2, 2.4, 5.8, 16], (x, z, j) => w.pathDistance(x, z) < 0.86 + j * 0.3, { step: 0.6, size: [0.28, 0.37], seed: 61, tone: '#dccdbb' });
  w.flags([-5, -1.2, -13, -4.8], (x, z, j) => w.pathDistance(x, z) < 0.8 + j * 0.2, { step: 0.6, size: [0.28, 0.37], seed: 63, tone: '#e2d2b4' });
  w.rocks([[-2.5, 6.6, 0.5, 3], [-3.0, 7.9, 0.65, 5], [2.15, 8.6, 0.42, 7], [2.9, 7.4, 0.6, 9], [-2.1, 9.6, 0.32, 11], [2.6, 10.4, 0.5, 13], [-2.0, 5.5, 0.3, 15], [2.0, 5.6, 0.3, 17], [-4.6, -5.6, 0.5, 19], [-1.4, -6.6, 0.4, 21]], { tone: '#e0d4cc', moss: 0.9 });
  w.ferns([[-1.85, 6.0, 0.6], [1.9, 6.1, 0.65], [-2.4, 8.6, 0.6], [2.8, 9.2, 0.7], [-1.7, 11, 0.6], [1.7, 11.8, 0.6], [-3.2, 5.6, 0.7], [3.4, 5.8, 0.7], [-1.3, -5.4, 0.6], [-4.2, -7.2, 0.7], [-2.0, -8.6, 0.7]], '#8ea944');
  w.spires([[-2.6, 5.6, 0.8, 'lupin', 6], [-3.6, 8.8, 0.95, 'lupin', 7], [3.0, 6.5, 0.8, 'lupin', 6], [1.9, 9.6, 0.5, 'lavender', 10], [-1.9, 10.4, 0.5, 'lupin', 5], [3.6, 10.6, 0.8, 'lupin', 6]], '#76923f');
  w.beds([[1.6, 7.0, 'white'], [-1.6, 7.6, 'white'], [1.45, 5.75, 'white'], [-1.5, 6.6, 'violet'], [1.7, 8.0, 'lilac'], [-1.7, 9.0, 'lilac'], [1.6, 10.6, 'violet'], [-1.5, 12, 'white'], [-1.9, -5.0, 'white'], [-4.0, -5.6, 'lilac'], [-2.2, -7.2, 'white']], '#86a341');
  w.grass({ count: 7000, reach: 13, from: 4.8, color: '#86a13c', gap: 0.5, size: [0.08, 0.2] });

  // ---- light --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: SUN.toArray(), color: '#ffd08a', strength: 6.6, reach: 8.4, at: [0, 0.4, 1.5], leaves: 0.62, open: 0.54 });
  w.soft({ sky: '#c2c0a0', earth: '#7a5636', strength: 1.35, fill: '#ffdcb0', fillStrength: 1.1, from: [1, 4, 9] });
  w.petals([-4.5, 0.02, 4.8], [4.5, 4.8, 14], ['#d9c052', '#c8903c', '#d9bff0'], { count: 56, size: 0.06, light: '#ffecc0', shade: '#8f8f70' });
  w.butterflies([[-1.8, 0.9, 6.8], [1.9, 0.9, 7.4], [-1.6, 1, 10.6], [2.1, 0.8, 5.7]], ['#f3c65c', '#c5a0f0', '#fbe9b4'], { size: 0.08 });
  const dayIn = w.flame(V(...round(WIN.a, R - 0.9, 1.7)), { color: '#fff0c0', strength: 1.6, reach: 4.6, size: 0.1, halo: 0 });
  const arch = w.flame(V(...round(BACK.a, R - 0.6, 1.3)), { color: '#fdf2bc', strength: 1.5, reach: 4, size: 0.1, halo: 0 });
  const over = w.flame(V(0, 2.5, 0.6), { color: '#ffd9a0', strength: 1.5, reach: 6, size: 0.1, halo: 0 });
  const nook = w.flame(V(...round(1.2, R - 1.5, 1.9)), { color: '#ffe0ac', strength: 1.5, reach: 3.2, size: 0.1, halo: 0 });
  root.add(glow(V(-3.3, 1.5, -6.6), 6, '#fff1b4', 0.5), glow(V(...round(0.72, R - 0.3, 1.6)), 1.1, '#ffb65c', 0.55), glow(V(...round(-0.72, R - 0.3, 1.6)), 1.1, '#ffb65c', 0.55));
  w.dust([[-3.4, 0.2, -3], [3.4, 2.6, 4]], { count: 150, color: '#fff0c4', size: 0.015 });
  const pageGlow = glow(V(), 0.9, '#ffdf9a', 0); root.add(pageGlow); table.updateMatrixWorld(true); pageGlow.position.copy(folio.group.localToWorld(V(0, 0.16, 0)));
  await Promise.all(ink);

  let lit = 0, want = 0, pick = -1, warm = 0, wantWarm = 0; const rise = [0, 0, 0];
  return {
    folio(on) { want = on ? 1 : 0; },
    shelves(on) { wantWarm = on ? 1 : 0; },
    herb(i) { pick = i; },
    inside,
    update(dt) {
      const k = calm ? 1 : Math.min(1, dt * 2.4);
      lit += (want - lit) * k; warm += (wantWarm - warm) * k;
      pageGlow.material.opacity = lit * (0.3 + (calm ? 0 : 0.05 * Math.sin(time.value * 1.6)));
      lampL.flame.bright = lampR.flame.bright = 1 + warm * 0.7;
      over.bright = 1 + warm * 0.2; dayIn.bright = arch.bright = 1;
      held.forEach((g, i) => { rise[i] += ((pick === i ? 1 : 0) - rise[i]) * k; g.position.y = low[1].top + rise[i] * 0.07; g.position.z = 0.02 + rise[i] * 0.1; }); nook.bright = 1 + Math.max(...rise) * 0.5;
    },
  };
}

// the site's own words (explore.html#library, botanical-notes.js)
const PRACTICES = [['UCLA Mindful · free guided meditations', 'https://www.uclahealth.org/uclamindful/guided-meditations', 'Meditation'], ['Yoga With Adriene · beginner yoga', 'https://yogawithadriene.com/free-yoga-videos/yoga-for-beginners/', 'Yoga / qigong'], ['Qigong for Vitality · free practice videos', 'https://www.qigongforvitality.com/blog/', 'Yoga / qigong']];
visit({
  id: 'library', name: 'Wisdom Library', short: 'the library', painted: '../map.html#room-library', sit: 'Step inside', hello: 'Everything on these shelves is free. Take a practice, leave the rest.',
  lines: ['Pushing the door open', 'Letting the morning find the shelves'], background: '#7c8656', fog: ['#838c5e', 0.02], exposure: 1.04, finish: { warmth: 0.09, saturation: 1.1 }, build,
  lumina: { at: [-1.0, 0.02, -2.25], toward: [0.3, 5], sun: SUN.toArray(), sunColor: '#ffdca0', sky: '#b7a98c', lamp: [0.4, 2, 1.2], lampColor: '#ffe2b4', lampStrength: 3 },
  roam: { from: [0.25, 9], face: [0, 0], at: [0, 1.2], reach: 8.8, eye: 2.7, light: 1.15 },
  views: {
    far: { at: [1.0, 1.2, 14.6], to: [0, 1.4, 4], wide: 62 }, path: { at: [0.45, 1.5, 12.9], to: [0, 1.5, 4], wide: 62 },
    seat: { at: [0.05, 1.72, 5.35], to: [0.02, 1.3, -0.6], wide: 76, tall: 0.66 }, shelves: { at: [0.5, 1.6, -0.2], to: [-0.25, 1.35, -3.8], wide: 66 },
    folio: { at: [0.16, 1.62, 0.28], to: [0.1, 0.78, -0.62], wide: 56 }, herbs: { at: [1.9, 1.42, 0.8], to: [3.7, 1.0, 1.25], wide: 58 },
  },
  spots: ({ world, h, button, link, row, choices }) => [
    { id: 'shelves', label: 'Bookshelves', hint: 'Free practices', at: [0.95, 2.05, -3.6], hit: [0.1, 1.2, -3.75], size: [2.9, 2.3, 0.7], aura: 2.2, view: 'shelves', title: 'A library for your journey',
      open(body) {
        world.shelves(true);
        let kind = 'Meditation';
        body.append(h('p', 'Choose a free practice from the original creators. External sites may offer optional paid services.'), h('div.links', ...PRACTICES.map(([n, u]) => link([n, h('i.i-out', { 'aria-hidden': 'true' })], u))),
          h('p.reader-note', 'For yoga or qigong, adapt movements to your comfort, use support if needed, and stop if you feel pain, dizziness or instability. ', h('a', { href: '../explore.html#support' }, 'Safety & support')),
          h('details', h('summary', 'Remember a practice (optional)'), h('div', { id: 'practice' })));
        const box = body.querySelector('#practice');
        box.append(choices('Which practice', [['Meditation', 'Meditation'], ['Yoga / qigong', 'Yoga or qigong'], ['Breathwork', 'Breathwork']], (k) => (kind = k), kind));
        writing(box, { kind: () => kind, label: 'What you noticed', placeholder: 'A word is enough.', saveLabel: 'Remember this practice' });
        body.append(h('p', 'Or turn inward:'), row(link('Conflict reflection', BUILT.has('crypt') ? './crypt.html' : '../explore.html#crypt'), link('Dream journal', './moon.html')));
        return () => world.shelves(false);
      } },
    { id: 'folio', label: 'Open folio', hint: 'Daily Tending', at: [0.12, 0.95, -0.4], hit: [0.1, 0.85, -0.62], size: [0.95, 0.25, 0.7], aura: 1.2, view: 'folio', title: 'The Daily Tending',
      open(body) { world.folio(true); body.append(h('p', 'Meet yourself where you are, one moment at a time.')); tending(body); return () => world.folio(false); } },
    { id: 'herbs', label: 'Herb cards', hint: 'Meet a garden plant', at: [3.35, 1.3, 1.2], hit: [3.6, 1.15, 1.25], size: [0.7, 0.7, 1.4], aura: 1.2, color: '#d6f0a8', view: 'herbs', title: 'From the herb shelf',
      open(body) {
        const plants = globalThis.GardenBotany?.plants ?? {}, ids = ['lavender', 'chamomile', 'peppermint'].filter((k) => plants[k]), box = h('div', { 'aria-live': 'polite' });
        const show = (id) => { const p = plants[id]; world.herb(['lavender', 'chamomile', 'peppermint'].indexOf(id)); box.replaceChildren(h('div.flower', { html: flowerArt(id) }), h('h3', p.name), h('p.soft', p.latin), h('p', p.shape), h('p', h('b', 'Tradition. '), p.tradition), h('p', h('b', 'Evidence. '), p.evidence), h('p', h('b', 'Take care. '), p.caution), row(link('About the plant ↗', p.plant), link('About the evidence ↗', p.health))); };
        if (!ids.length) { body.append(h('p', 'The cards couldn’t be read just now. The Herbarium has them too.'), row(link('Open the Herbarium', '../explore.html#flowers'))); return undefined; }
        body.append(choices('Choose a card', ids.map((k) => [k, plants[k].name]), show, ids[0]), box);
        show(ids[0]);
        return () => world.herb(-1);
      } },
  ],
});
