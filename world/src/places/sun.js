// The Sun Terrace, after art/sun-room.webp and sun-path.webp. The rules it keeps: world/places/sun/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, glow, lerp, rng, sheet, strokes, taperTube, TAU, time, tinted, V } from './kit.js';
import { visit } from './visit.js';
import { breathing, writing } from './rites.js';

const R = 4.55, SUN = V(4.6, 4.4, -8), LOW = V(3.4, 0.85, -9);
const GONG = V(-2.75, 0, -1.35), SEAT = V(-2.15, 0, 1.0), STUMP = V(1.72, 0, 2.35);
const round = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];

/** Pale stone with a leafing vine cut into it: the colour and the relief are the same drawing. */
function carved() {
  const draw = (relief) => (g, W, H) => {
    const r = rng(41);
    g.fillStyle = relief ? '#808080' : '#e6cfae'; g.fillRect(0, 0, W, H);
    if (!relief) strokes(g, W, H, r, 420, ['#f6e6cb', '#cfb08a', '#dcc09a', '#c9a67f', '#f2dcbc'], { len: [14, 60], wide: [3, 12], angle: 1.5, spread: 0.7, alpha: [0.08, 0.28] });
    const stem = (y) => W * (0.5 + 0.2 * Math.sin((y / H) * TAU * 2));
    const pass = (dx, dy, colour, w) => {
      g.save(); g.translate(dx, dy); g.strokeStyle = colour; g.fillStyle = colour; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); for (let y = -20; y <= H + 20; y += 8) g.lineTo(stem(y), y); g.stroke();
      for (let i = 0; i < 12; i++) { const y = (i + 0.5) * (H / 12), x = stem(y), d = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(d * 0.95); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-30, -26, -24, -74, 0, -100); g.bezierCurveTo(24, -74, 30, -26, 0, 0); g.fill(); g.restore(); }
      g.restore();
    };
    if (relief) { g.filter = 'blur(3px)'; pass(0, 0, '#e8e8e8', 13); g.filter = 'none'; } else { pass(-4, 5, 'rgba(122,84,52,.5)', 12); pass(3, -3, 'rgba(255,244,220,.75)', 12); pass(0, 0, '#dcc29c', 11); }
    for (let i = 0; i < 12; i++) { const y = (i + 0.5) * (H / 12), x = stem(y), d = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(d * 0.95); g.strokeStyle = relief ? '#707070' : 'rgba(122,84,52,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -88); for (let j = 1; j < 5; j++) { g.moveTo(0, -j * 17); g.lineTo(-14, -j * 17 - 14); g.moveTo(0, -j * 17); g.lineTo(14, -j * 17 - 14); } g.stroke(); g.restore(); }
  };
  return [canvasTexture(512, 1024, draw(false)), canvasTexture(512, 1024, draw(true), { srgb: false })];
}

/** The lotus cut into the floor. `line` draws only the lines, for its light. */
const lotus = (line) => canvasTexture(1024, 1024, (g, W) => {
  const c = W / 2;
  if (!line) { const r = rng(9); g.fillStyle = '#d2b48c'; g.fillRect(0, 0, W, W); strokes(g, W, W, r, 700, ['#f2dcba', '#cdab82', '#d8ba92', '#c49f78'], { len: [20, 80], wide: [4, 16], spread: 3, alpha: [0.07, 0.24] }); }
  const petals = (n, r0, r1, w, off) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + off; g.save(); g.translate(c, c); g.rotate(a); g.beginPath(); g.moveTo(0, -r0); g.bezierCurveTo(-w, -lerp(r0, r1, 0.35), -w * 0.8, -lerp(r0, r1, 0.75), 0, -r1); g.bezierCurveTo(w * 0.8, -lerp(r0, r1, 0.75), w, -lerp(r0, r1, 0.35), 0, -r0); g.stroke(); g.beginPath(); g.moveTo(0, -r0 - 10); g.lineTo(0, -lerp(r0, r1, 0.72)); g.stroke(); g.restore(); } };
  const all = () => { for (const r of [492, 462]) { g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); } petals(12, 60, 430, 88, 0); petals(12, 50, 330, 66, TAU / 24); g.beginPath(); g.arc(c, c, 46, 0, TAU); g.stroke(); };
  if (line) { g.clearRect(0, 0, W, W); g.strokeStyle = '#fff'; g.lineWidth = 9; all(); } else { g.lineWidth = 11; g.strokeStyle = 'rgba(255,240,212,.6)'; g.save(); g.translate(4, 4); all(); g.restore(); g.lineWidth = 9; g.strokeStyle = 'rgba(112,74,44,.75)'; all(); }
});

async function build(w) {
  const { root, add, std, mats, leaf } = w, cut = w.planar, stone = mats.masonry, pale = { color: '#e9d2b2', moss: 0.1 };
  const step = (z) => -0.155 * clamp(Math.ceil((z - 4.62) / 0.36), 0, 4);
  w.land({ paths: [[[0.9, 17], [0.2, 13], [-0.5, 10], [0.1, 7.6], [0, 5.4], [0, 3]]], width: 1.05, clear: [[0, 0, 4.8]], size: 64, rise: 1.4, rough: 0.55, seed: 41, soil: '#7a5c48', moss: '#6d7c3a', deep: '#4d5f34', litter: '#8a6446', pathColor: '#b08d74',
    shape: (x, z, y) => { const r = Math.hypot(x, z); if (r < R + 0.05) return -0.12; const back = ease((3.2 - z) / 4), fall = ease((r - R) / 11) * -14 + (fbm(x * 0.2, z * 0.2, 3) - 0.5) * 2 * ease((r - 5) / 6); return lerp(y - 0.62, fall - 0.1, back); } });

  // ---- the terrace: its floor, its edge, its steps ----------------------------------------------------------------------------------------
  add(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), w.paving({ size: R * 2, step: 0.92, seed: 4, moss: 0.35, tones: ['#cfae84', '#d9bd95', '#c29d74', '#cba67c'] }), { at: [0, 0.012, 0], cast: false });
  const floor = add(new THREE.CircleGeometry(1.5, 72).rotateX(-Math.PI / 2), std({ map: lotus(false), roughness: 0.9 }), { at: [0, 0.03, 0.25], cast: false });
  const lines = new THREE.MeshBasicMaterial({ map: lotus(true), color: '#ffcf7a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  add(new THREE.CircleGeometry(1.5, 72).rotateX(-Math.PI / 2), lines, { at: [0, 0.036, 0.25], cast: false, get: false, order: 3 });
  add(cut(w.wall({ from: 0, to: TAU, y0: -0.95, y1: -0.02, row: 0.31, long: 0.6, deep: 0.34, radius: R, seed: 5, color: '#d8bf9d', moss: 0.35, skip: (a) => Math.abs(a > Math.PI ? a - TAU : a) < 0.37 })), stone);
  for (let i = 0; i < 4; i++) add(cut(w.wall({ from: -1.78, to: 1.78, y0: -0.95, y1: -0.02 - i * 0.155, row: 0.93, long: 0.95, deep: 0.5, seed: 60 + i, ...pale })), stone, { at: [0, 0, 4.5 + i * 0.36] });
  // the low carved wall that looks out
  const GAP = Math.PI - 0.5, skip = (a, y, h) => Math.abs(a - GAP) < 0.16 + h * 0.2;
  add(cut(w.wall({ from: 1.72, to: TAU - 1.5, y0: 0, y1: 0.5, row: 0.5, long: 0.98, deep: 0.3, radius: R - 0.25, seed: 8, color: '#e6ceac', moss: 0.14, skip })), stone);
  add(cut(w.wall({ from: 1.7, to: TAU - 1.48, y0: 0.5, y1: 0.6, row: 0.1, long: 0.86, deep: 0.42, radius: R - 0.25, seed: 9, color: '#f0dcbe', moss: 0.12, skip })), stone);
  const [skin, relief] = carved(), scroll = skin.clone(), scrollB = relief.clone();
  for (const t of [scroll, scrollB]) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.needsUpdate = true; }
  const panel = std({ map: scroll, bumpMap: scrollB, bumpScale: 2.2, roughness: 0.9 });
  for (let a = 1.86; a < TAU - 1.6; a += 0.3) if (Math.abs(a - GAP) > 0.36) add(new THREE.PlaneGeometry(1.04, 0.3), panel, { at: round(a, R - 0.415, 0.25), turn: [0, a + Math.PI, 0], cast: false });

  // ---- columns and arches ------------------------------------------------------------------------------------------------------------------------------
  const shaft = std({ map: skin, bumpMap: relief, bumpScale: 3.2, roughness: 0.88 }), TOP = 2.55;
  const ring = (a, r) => V(...round(a, r, 0)), posts = [ring(-0.6, 4.05), ring(0.6, 4.05), ring(-1.2, 4.2), ring(1.2, 4.2), ring(-1.95, 4.2)];
  const foot = [[0.36, 0], [0.37, 0.09], [0.34, 0.12], [0.35, 0.2], [0.31, 0.24], [0.27, 0.28], [0.28, 0.32], [0.25, 0.36]], head = [[0.22, 0], [0.25, 0.03], [0.22, 0.07], [0.25, 0.15], [0.33, 0.21], [0.35, 0.22], [0.35, 0.31], [0.2, 0.32]];
  posts.forEach((p, i) => {
    add(cut(w.round(foot, { ...pale, seed: i + 1, sides: 30 })), stone, { at: p });
    add(new THREE.CylinderGeometry(0.215, 0.245, TOP - 0.34 - 0.3, 36, 1, true).rotateY(i * 1.7 + 2.4), shaft, { at: [p.x, 0.34 + (TOP - 0.64) / 2, p.z] });
    add(cut(w.round(head, { ...pale, seed: i + 9, sides: 30 })), stone, { at: [p.x, TOP - 0.32, p.z] });
  });
  const spans = [[0, 1, 0], [0, 2, 1], [1, 3, 2], [2, 4, 3]], over = [];
  for (const [i, j, s] of spans) {
    const a = posts[i], b = posts[j], mid = a.clone().add(b).multiplyScalar(0.5), half = a.distanceTo(b) / 2, yaw = Math.atan2(-(b.z - a.z), b.x - a.x), g = w.group([mid.x, TOP, mid.z], yaw), flat = half > 2 ? 0.62 : half > 1.5 ? 0.6 : 0.9;
    const geo = cut(w.arch({ r: half - 0.14, thick: 0.28, deep: 0.46, n: half > 2 ? 17 : 11, seed: 80 + s * 20, ...pale, key: 0.06 })); geo.scale(1, flat, 1);
    add(geo, stone, { to: g });
    g.updateMatrixWorld(true);
    over.push((t, up = 0, out = 0) => g.localToWorld(V(Math.cos(Math.PI * (1 - t)) * (half + up), Math.sin(Math.PI * t) * (half + 0.16 + up) * flat, out)));
  }
  // ivy, grape leaf and wisteria on the arches
  const green = '#7f9a3c', hang = [], rw = rng(12);
  spans.forEach((_, s) => {
    const f = over[s], line = (n, up, out) => Array.from({ length: n }, (_, i) => f(0.06 + (0.88 * i) / (n - 1), up, out).toArray());
    const face = (d) => (p) => { const c = V(p.x, 0, p.z).normalize(); return c.multiplyScalar(d).add(V(0, 0.6, 0)).normalize(); };
    w.climb(30 + s, line(9, 0.14, 0.2), face(1), { size: 0.17, every: 0.009, spread: 0.2, color: green });
    w.climb(40 + s, line(9, 0.16, -0.2), face(-1), { size: 0.17, every: 0.009, spread: 0.2, color: green });
    w.climb(50 + s, line(9, 0.22, 0), () => V(0, 1, 0.1), { size: 0.18, every: 0.01, spread: 0.24, color: green });
    for (let i = 0; i < 13; i++) { const t = rw.in(0.02, 0.98); if (s === 0 && t > 0.3 && t < 0.7) continue; const p = f(t, 0.12, rw() < 0.5 ? 0.3 : -0.3); hang.push([p.x, p.y, p.z, rw.in(0.35, 0.75)]); }
  });
  // a vine trained across the way in, its young shoots hanging down into the view
  const swag = (t, down = 0) => { const a = over[0](0.03, -0.1, 0.18), b = over[0](0.97, -0.1, 0.18); return [lerp(a.x, b.x, t), lerp(a.y, b.y, t) + 0.5 - 0.34 * Math.sin(Math.PI * t) + 0.07 * Math.sin(t * 17) - down, lerp(a.z, b.z, t) + 0.12 * Math.sin(t * 9)]; };
  w.climb(95, Array.from({ length: 13 }, (_, i) => swag(i / 12)), () => V(0, 0.35, 1), { size: 0.19, every: 0.0075, spread: 0.3, color: '#a3a83e' });
  for (let i = 0; i < 11; i++) { const t = 0.05 + i * 0.09, long = rw.in(0.16, 0.44) * (Math.abs(t - 0.5) < 0.2 ? 0.6 : 1); w.climb(96 + i, [swag(t), swag(t + 0.012, long * 0.55), swag(t - 0.008, long)], () => V(0, 0.2, 1), { size: 0.15, every: 0.018, spread: 0.14, color: i % 3 ? '#a3a83e' : '#c2a640' }); if (i % 2) hang.push([...swag(t + 0.03), rw.in(0.3, 0.5)]); }
  w.wisteria(hang);
  [[0, 0.5], [1, -0.4], [2, 0.6], [3, -0.5], [4, 0.2]].forEach(([i, d]) => { const p = posts[i], at = (y, a) => [p.x + Math.sin(a) * 0.27, y, p.z + Math.cos(a) * 0.27]; w.climb(60 + i, [at(0.05, d + 1.2), at(0.8, d + 2.2), at(1.6, d + 3.2), at(2.5, d + 4.2)], (q) => V(q.x - p.x, 0.05, q.z - p.z).normalize(), { size: 0.12, every: 0.02, spread: 0.1, color: green }); });
  w.climb(71, [round(2.0, R - 0.25, 0.62), round(2.2, R - 0.25, 0.64), round(2.4, R - 0.25, 0.62)], () => V(0, 1, 0.3), { size: 0.13, every: 0.013, spread: 0.2, color: green });
  w.climb(72, [round(3.45, R - 0.3, 0.63), round(3.62, R - 0.45, 0.45), round(3.75, R - 0.45, 0.15)], (q) => V(-q.x, 1.6, -q.z).normalize(), { size: 0.12, every: 0.014, spread: 0.18, color: green });

  // ---- what people use here ------------------------------------------------------------------------------------------------------------------------------------
  const bronze = w.once('bronze', () => std({ color: '#b98a48', metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide })), dull = w.once('dull', () => std({ color: '#7d6a58', metalness: 0.75, roughness: 0.42 }));
  // the gong
  const gong = w.group(GONG, 0.62), swing = w.group([0, 1.46, 0], 0, gong), pole = (a, b, r = 0.034, to = gong) => add(taperTube([V(...a), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.01, (a[2] + b[2]) / 2), V(...b)], () => r, { seg: 12, round: 9, bump: 0.1 }), mats.dark, { to });
  pole([-0.62, 0, 0], [-0.6, 1.62, 0]); pole([0.62, 0, 0], [0.6, 1.62, 0]); pole([-0.78, 1.5, 0], [0.78, 1.5, 0], 0.036); pole([-0.62, 0.07, -0.3], [-0.62, 0.07, 0.3], 0.04); pole([0.62, 0.07, -0.3], [0.62, 0.07, 0.3], 0.04); pole([-0.6, 0.22, 0], [0.6, 0.22, 0], 0.024);
  for (const x of [-0.26, 0.26]) add(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), mats.dark, { to: swing, at: [x * 0.9, -0.1, 0], turn: [0, 0, x * 0.5] });
  const face = canvasTexture(512, 512, (g, W) => { const c = W / 2, f = g.createRadialGradient(c, c, 0, c, c, c); [[0, '#e8b663'], [0.16, '#c98f45'], [0.2, '#8a5c2c'], [0.24, '#c08a48'], [0.55, '#a87438'], [0.78, '#d8a860'], [0.84, '#6e4620'], [1, '#94642f']].forEach(([a, b]) => f.addColorStop(a, b)); g.fillStyle = f; g.fillRect(0, 0, W, W); for (let i = 0; i < 70; i++) { g.strokeStyle = i % 2 ? 'rgba(255,222,150,.14)' : 'rgba(70,40,16,.16)'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, 20 + i * 3.3, i, i + 4.6); g.stroke(); } });
  const disc = add(new THREE.SphereGeometry(1.2, 48, 10, 0, TAU, 0, 0.36).rotateX(Math.PI / 2).translate(0, 0, -1.12), std({ map: face, metalness: 0.55, roughness: 0.4, emissive: '#6a3a10', emissiveIntensity: 0.25, side: THREE.DoubleSide }), { to: swing, at: [0, -0.64, 0] });
  { const uv = disc.geometry.attributes.uv, p = disc.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.846, 0.5 + p.getY(i) / 0.846); }
  add(new THREE.TorusGeometry(0.424, 0.024, 10, 56), bronze, { to: swing, at: [0, -0.64, 0] });
  const chime = [0, 1, 2].map(() => { const m = new THREE.MeshBasicMaterial({ color: '#ffd68a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); return add(new THREE.RingGeometry(0.97, 1, 72), m, { to: gong, at: [0, 0.82, 0.08], cast: false, get: false }); });
  // the root table with its bowls and crystals
  const table = w.group([-1.5, 0, -2.45], 0.3);
  add(tinted(sheet(60, 20, (u, v, q) => { const a = u * TAU, k = v < 0.5 ? v * 2 : 2 - v * 2, e = 1 + 0.16 * (fbm(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 4) - 0.5) * 2; q.set(Math.cos(a) * 0.74 * k * e, v < 0.5 ? 0.44 : 0.34 - 0.03 * (1 - k), Math.sin(a) * 0.32 * k * e); }), (p, n, c) => c.set('#ffd9a2').lerp(new THREE.Color('#c08a58'), fbm(p.x * 2, p.z * 9, 2))), std({ map: mats.wood.map, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), { to: table });
  for (const [x, z, s] of [[-0.45, 0.1, 1], [0.45, 0.08, 2], [-0.4, -0.14, 3], [0.42, -0.14, 4], [0.02, 0, 5]]) add(taperTube([V(x * 0.9, 0.38, z * 0.8), V(x * (0.8 + 0.1 * (s % 2)), 0.2, z * 1.1), V(x * 1.18, 0.02, z * 1.5)], (t) => 0.05 + 0.025 * Math.abs(t - 0.4), { seg: 14, round: 9, bump: 0.35, seed: s }), mats.bark, { to: table });
  const bowl = (to, at, s, wood = false) => { add(w.once('bowl', () => new THREE.LatheGeometry([[0, 0], [0.06, 0.002], [0.1, 0.03], [0.122, 0.075], [0.126, 0.125], [0.118, 0.125], [0.112, 0.075], [0.09, 0.036], [0, 0.016]].map(([x, y]) => new THREE.Vector2(x, y)), 40)), bronze, { to, at, scale: s }); if (wood) add(taperTube([V(0, 0.02, 0), V(0.05, 0.1, 0), V(0.14, 0.22, 0)], () => 0.014, { seg: 8, round: 8 }), mats.wood, { to, at: [at[0], at[1] + 0.02, at[2]], scale: s }); };
  const clear = std({ color: '#f3e2f2', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.82, emissive: '#e9b8d8', emissiveIntensity: 0.22, flatShading: true });
  const crystal = (to, at, high, r, turn = [0, 0, 0]) => add(w.join([new THREE.CylinderGeometry(r, r * 0.9, high * 0.72, 6, 1).translate(0, high * 0.36, 0), new THREE.ConeGeometry(r, high * 0.28, 6, 1).translate(0, high * 0.86, 0)]), clear, { to, at, turn });
  bowl(table, [0.1, 0.44, 0.06], 1); bowl(table, [0.46, 0.44, 0], 0.95); bowl(table, [0.3, 0.44, 0.2], 0.62);
  for (const [x, z, h, r, t] of [[-0.34, 0, 0.3, 0.042, [0, 0, 0.03]], [-0.42, 0.06, 0.2, 0.034, [0.1, 1, 0.22]], [-0.27, 0.07, 0.21, 0.033, [0.12, 0.4, -0.2]], [-0.36, 0.12, 0.13, 0.026, [0.3, 0, 0.1]]]) crystal(table, [x, 0.43, z], h, r, t);

  // the round seat, its cushions, its throw
  const seat = w.group(SEAT, 0.5), cane = canvasTexture(256, 256, (g, W) => { g.fillStyle = '#6d4526'; g.fillRect(0, 0, W, W); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const f = g.createLinearGradient(0, y * 32, 0, y * 32 + 32); f.addColorStop(0, '#8e5f36'); f.addColorStop(0.45, (x + y) % 2 ? '#e0b078' : '#c8935a'); f.addColorStop(1, '#6f4726'); g.fillStyle = f; g.beginPath(); g.ellipse(x * 32 + ((y % 2) * 16), y * 32 + 16, 19, 13, 0, 0, TAU); g.fill(); if (x === 0 && y % 2) { g.beginPath(); g.ellipse(W, y * 32 + 16, 19, 13, 0, 0, TAU); g.fill(); } } }, { repeat: [9, 2] });
  add(new THREE.LatheGeometry([[0.5, 0], [0.66, 0.04], [0.74, 0.14], [0.75, 0.24], [0.69, 0.34], [0.6, 0.37]].map(([x, y]) => new THREE.Vector2(x, y)), 60), std({ map: cane, bumpMap: cane, bumpScale: 3, roughness: 0.85 }), { to: seat });
  const puff = (a, b, c, n = 0.42) => sheet(40, 22, (u, v, q) => { const p = u * TAU, t = (v - 0.5) * Math.PI, s = (x) => Math.sign(x) * Math.abs(x) ** n; q.set(a * s(Math.cos(p)) * Math.abs(Math.cos(t)) ** 0.55, b * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.85, c * s(Math.sin(p)) * Math.abs(Math.cos(t)) ** 0.55); });
  add(puff(0.64, 0.1, 0.64, 1), w.weave(5, '#efe0c4', ['#fff4dd', '#d6c09c'], 0.16), { to: seat, at: [0, 0.4, 0] });
  for (const [x, y, z, t, s, c] of [[-0.34, 0.66, -0.3, [-0.32, 0.5, 0.1], 0.24, ['#7c8a5a', ['#95a36c', '#5f6d42']]], [0.08, 0.68, -0.44, [-0.34, 0.1, -0.12], 0.25, ['#8d5a7c', ['#a87396', '#6c3f5e']]], [-0.52, 0.62, 0.06, [-0.1, 1.2, 0.3], 0.21, ['#e7d3b0', ['#f8ead0', '#c6ac84']]]]) add(puff(s, s * 0.86, 0.085), w.weave(s * 100, ...c, 0.3), { to: seat, at: [x, y, z], turn: t });
  w.throwOver([[0.1, 0.515, -0.28], [0.2, 0.525, 0.05], [0.31, 0.51, 0.4], [0.42, 0.4, 0.68], [0.48, 0.18, 0.8], [0.52, 0.03, 0.95]], [1, 0, -0.45], 0.44, w.knit('#efe2ca', '#fff8e6', '#d3bf9d'), { to: seat, fringe: '#efe2ca' });

  // mats, blocks, towels and the basket of rolled mats
  const lilac = [w.weave(61, '#a98cb0', ['#bda2c4', '#8d7096'], 0.18), w.weave(62, '#b7979f', ['#cfb0b4', '#98777f'], 0.18)], cork = std({ color: '#c79a66', roughness: 0.95 }), linen = w.weave(66, '#f1e4cd', ['#fff6e2', '#d9c6a4'], 0.2);
  const spiral = (r, l) => { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * TAU * 3.2; pts.push([Math.cos(a) * r * (0.16 + 0.84 * t), Math.sin(a) * r * (0.16 + 0.84 * t)]); } return sheet(60, 1, (u, v, q) => { const p = pts[Math.round(u * 60)]; q.set((v - 0.5) * l, p[1], p[0]); }); };
  [[2.1, -1.5, -0.42, 0], [2.55, -0.25, -0.3, 1], [2.45, 1.0, -0.16, 0]].forEach(([x, z, yaw, m], i) => {
    const g = w.group([x, 0.03, z], yaw);
    add(new THREE.BoxGeometry(1.62, 0.014, 0.6), lilac[m], { to: g, at: [0, 0.01, 0] });
    add(spiral(0.1, 0.42), linen, { to: g, at: [0.56, 0.12, 0], turn: [0, Math.PI / 2, 0] }); add(new THREE.CylinderGeometry(0.094, 0.094, 0.41, 24).rotateZ(Math.PI / 2), linen, { to: g, at: [0.56, 0.12, 0], turn: [0, Math.PI / 2, 0] });
    add(w.block(0.23, 0.08, 0.15, 5, { color: '#ffffff', wear: 0.008 }), cork, { to: g, at: [-0.46, 0.06, 0.08], turn: [0, 0.3 + i, 0] });
    if (i !== 1) add(w.block(0.23, 0.08, 0.15, 6, { color: '#ffffff', wear: 0.008 }), cork, { to: g, at: [-0.45, 0.14, 0.07], turn: [0, 0.7 + i, 0] });
  });
  const basket = w.group([3.35, 0, -1.9], 0.4);
  add(new THREE.LatheGeometry([[0.0, 0.02], [0.2, 0.02], [0.25, 0.2], [0.27, 0.4], [0.25, 0.4], [0.22, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 40), std({ map: cane, bumpMap: cane, bumpScale: 3, roughness: 0.85, side: THREE.DoubleSide }), { to: basket });
  for (const [x, z, t, m] of [[-0.08, 0.02, 0.16, 0], [0.1, 0.05, -0.18, 1], [0.0, -0.1, -0.04, 0]]) add(spiral(0.075, 0.72).rotateZ(Math.PI / 2), lilac[m], { to: basket, at: [x, 0.44, z], turn: [0.06, 0, t] });

  // the stump: the hand drum, a bowl, crystals and candles
  const stump = w.group(STUMP, -0.3);
  add(tinted(sheet(64, 20, (u, v, q) => { const a = u * TAU, top = clamp((v - 0.7) / 0.3), side = clamp(v / 0.7), rr = (0.5 + 0.2 * (1 - side) ** 2.2 * (1 + 0.5 * Math.sin(a * 6))) * (1 + 0.035 * Math.sin(a * 17) + 0.06 * Math.sin(a * 4 + 1)) * (1 - top); q.set(Math.cos(a) * rr, side * 0.5, Math.sin(a) * rr); }), (p, n, c) => { const rr = Math.hypot(p.x, p.z); if (n.y > 0.7 && p.y > 0.45) c.set(Math.sin(rr * 120) > 0.2 ? '#d3a36c' : '#b98350'); else c.set('#8a7058').lerp(new THREE.Color('#5f6a38'), ease((fbm(p.x * 3, p.y * 4, p.z * 3) - 0.48) * 5) * 0.6); }), std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { to: stump });
  const drum = w.group([0.16, 0.5, -0.06], 0, stump);
  for (const s of [1, -1]) add(new THREE.SphereGeometry(0.31, 48, 16, 0, TAU, 0, Math.PI / 2).scale(1, 0.42 * s, 1), w.once('drum', () => std({ color: '#8a7463', metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide })), { to: drum, at: [0, 0.14, 0] });
  add(new THREE.TorusGeometry(0.312, 0.011, 8, 56).rotateX(Math.PI / 2), bronze, { to: drum, at: [0, 0.14, 0] });
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU, d = i === 8 ? 0 : 0.2, y = 0.14 + 0.13 * Math.sqrt(1 - (d / 0.31) ** 2); add(new THREE.TorusGeometry(i === 8 ? 0.062 : 0.038, 0.006, 7, 28).rotateX(Math.PI / 2), dull, { to: drum, at: [Math.cos(a) * d, y + 0.001, Math.sin(a) * d], turn: [Math.sin(a) * d * 1.7, 0, -Math.cos(a) * d * 1.7], cast: false }); }
  bowl(stump, [-0.27, 0.5, 0.14], 0.82, true);
  crystal(stump, [-0.1, 0.49, 0.33], 0.2, 0.034, [0.04, 0, 0.06]); crystal(stump, [-0.04, 0.49, 0.36], 0.12, 0.025, [0.1, 0.5, -0.16]);
  stump.updateMatrixWorld(true);
  for (const [x, z, h] of [[-0.02, 0.27, 0.05], [0.1, 0.36, 0.045], [-0.2, 0.36, 0.05]]) w.candle(stump.localToWorld(V(x, 0.5, z)), { high: h, r: 0.026, strength: 0, dish: true });

  // lanterns
  const l1 = w.lantern([-1.5, 0.03, 2.35], { scale: 1.7, strength: 2.2, reach: 3.6, shadow: false });
  w.lantern([-3.3, 0.03, -0.35], { scale: 1.15, light: false }); w.lantern([-2.2, 0.03, -2.0], { scale: 1.0, light: false }); w.lantern([3.35, 0.63, -2.65], { scale: 1.1, strength: 1.2, reach: 2.6 });
  const mid = over[0](0.5, -0.16); w.lantern([mid.x, mid.y - 0.95, mid.z], { scale: 1.25, hang: 0.45, strength: 1.6, reach: 4 });
  const side = over[3](0.5, -0.16); w.lantern([side.x, side.y - 0.8, side.z], { scale: 1.1, hang: 0.4, light: false });
  for (const [x, z, s] of [[-2.1, 6.4, 1], [1.95, 7.3, -1], [-2.3, 9.6, 1], [2.1, 10.6, -1]]) w.crook(x, z, 1.15, { side: s, scale: 1.25, strength: x < 0 ? 2 : 0, light: x < 0, reach: 4 });
  // the bronze basin on the wall
  add(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.26, 0.05], [0.36, 0.13], [0.35, 0.14], [0.24, 0.07], [0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 48), bronze, { at: round(Math.PI + 0.1, R - 0.25, 0.585) });

  // ---- plants in pots, beds at the foot --------------------------------------------------------------------------------------------------------------------------------
  const urn = [[0.14, 0], [0.16, 0.04], [0.12, 0.08], [0.2, 0.2], [0.25, 0.34], [0.23, 0.4], [0.27, 0.44], [0.24, 0.45], [0.2, 0.38]], pots = [[-1.1, -3.75, 1], [3.15, -2.75, 1.05], [3.95, -0.3, 1], [-2.15, 4.35, 1.1], [2.15, 4.35, 1.1], [-3.6, 2.6, 1]];
  pots.forEach(([x, z, s], i) => { add(cut(w.round(urn, { color: '#c99a70', moss: 0.12, seed: i, sides: 30 })), stone, { at: [x, 0, z], scale: s }); });
  const inPots = w.phone ? 5 : 8;
  w.spires(pots.flatMap(([x, z], i) => Array.from({ length: inPots }, (_, j) => [x + Math.sin(j * 2.4) * 0.07, z + Math.cos(j * 2.4) * 0.07, 0.6, (i + j) % 3 ? 'lavender' : 'lupin', 1, 0.34])), '#8b9d55');
  const bed = [[-2.9, 5.2], [2.9, 5.1], [-2.6, 7.4], [2.7, 6.3], [-2.2, 8.6], [2.5, 9.2], [-3.2, 6.2], [3.4, 7.8], [2.2, 12.2], [-2.0, 12.4]];
  w.spires(bed.map(([x, z], i) => [x, z, 0.75 + 0.2 * (i % 3), 'lupin', 7]), '#7f9445');
  w.ferns([[-2.0, 5.9, 0.6], [2.1, 5.7, 0.6], [-1.75, 7.9, 0.5], [1.8, 8.5, 0.55], [-2.9, 9.0, 0.8], [3.0, 11.0, 0.8], [1.6, 13.0, 0.7], [-1.5, 13.4, 0.7], [-3.8, 4.6, 0.7], [3.9, 4.4, 0.7]], '#93a646');
  w.beds([[-1.6, 6.8, 'white'], [1.65, 6.6, 'lilac'], [-1.7, 10.4, 'lilac'], [1.6, 11.2, 'white'], [-2.5, 5.7, 'violet'], [2.6, 8.4, 'violet'], [-1.9, 11.6, 'violet'], [2.4, 5.4, 'white']], '#8ba04a');
  w.flags([-2.2, 2.6, 6.1, 16.5], (x, z, j) => w.pathDistance(x, z) < 0.92 + j * 0.3, { step: 0.68, size: [0.33, 0.42], seed: 61, tone: '#f4dcc0' });
  w.rocks([[-3.1, 7.7, 0.55, 3], [-4.0, 8.9, 0.8, 5], [3.3, 9.6, 0.75, 7], [2.9, 7.1, 0.35, 9], [-2.5, 10.9, 0.45, 11], [3.5, 12.0, 0.7, 13], [-3.4, 5.8, 0.4, 15]], { tone: '#f0dcc8', moss: 0.75 });
  w.grass({ count: 7000, reach: 14, from: 4.9, color: '#92a248', gap: 0.5, size: [0.08, 0.22], avoid: (x, z) => z < 3.5 });

  // ---- trees, the wooded valley and the great tree -----------------------------------------------------------------------------------------------------------------------
  const oak = leaf('spray', '#a59c48', { glow: 1.6 }), dusk = leaf('spray', '#7d8550', { glow: 1.1 }), far = leaf('spray', '#8a8a62', { glow: 0.9 }), grape = leaf('ivy', '#a8ab48', { glow: 2, sway: 0.02 });
  w.oldTree(17, [[-5.3, -0.8, 8.2], [-5.1, 1.0, 7.9], [-4.6, 2.7, 7.4], [-3.4, 4.1, 7.2], [-1.5, 4.7, 7.2], [0.6, 4.6, 7.4]], [0.75, 0.55, 0.42, 0.27, 0.14, 0.03], { leaves: grape, size: 0.32, roots: 8, moss: 0.85, clumps: [[-5.4, 5.2, 7.6, 1.6, 180], [-3.2, 5.2, 7.2, 1.1, 110], [-1.4, 5.2, 7.2, 0.9, 80], [0.4, 4.8, 7.4, 0.6, 46]] });
  w.oldTree(19, [[5.6, -0.8, 7.6], [5.5, 1.1, 7.3], [5.0, 2.8, 6.9], [4.0, 4.0, 6.6], [2.6, 4.5, 6.6]], [0.62, 0.45, 0.34, 0.2, 0.04], { leaves: grape, size: 0.32, roots: 7, moss: 0.8, clumps: [[5.5, 5.0, 7.2, 1.5, 160], [4.0, 4.9, 6.6, 1.0, 90], [2.7, 4.7, 6.6, 0.6, 46]] });
  w.woods({ seed: 91, count: 22, tries: 900, from: 8, to: 22, apart: 2.6, avoid: (x, z) => z < 5 || Math.abs(x) < 5.4, mix: [['oak', oak, 2], ['young', dusk, 1]] });
  w.woods({ seed: 33, count: 130, tries: 7000, from: 15, to: 31, apart: 2.1, size: [0.85, 1.25], avoid: (x, z) => z > -3 || w.ground(x, z) > -9.5, mix: [['oak', dusk, 3], ['oak', far, 2], ['young', oak, 1]] });
  w.oldTree(29, [[12, -8.5, -30], [12, -5, -30], [12.2, -1.6, -30], [12.2, 0.2, -30]], [2.0, 1.2, 0.95, 0.5], { leaves: leaf('spray', '#7c7a68', { glow: 0.7 }), size: 1.0, roots: 5, moss: 0.2, color: '#6b5a5e', limbs: [[0.84, [-3.4, 1.8, 0.4], 0.4], [0.86, [3.4, 1.8, 0.2], 0.4]], clumps: [[7.8, 1.7, -30, 1.9, 130], [10, 2.5, -30, 2.1, 150], [12.3, 2.9, -30, 2.2, 160], [14.6, 2.5, -30, 2.1, 150], [16.6, 1.7, -30, 1.9, 130]] });
  w.mist([[-4, -5.5, -15, 16], [8, -5.8, -18, 20], [2, -5, -26, 26], [-12, -4.5, -24, 22]], '#ffc894', 0.24);

  // ---- sky and light --------------------------------------------------------------------------------------------------------------------------------------------------------------
  w.sky({ top: '#6f80c6', mid: '#dc9a98', low: '#ffb76a', ground: '#a07f66', clouds: '#a9788f', cloudAmount: 0.6, sun: LOW, sunColor: '#ffc06a' });
  w.hills([[78, 13, '#a98a92', 3, -5, 0.5], [64, 11, '#8a7a68', 7, -6, 0.7], [51, 10, '#66683c', 11, -7.5, 0.9], [40, 8, '#4a5a2a', 17, -8.5, 1]], { sun: LOW, light: '#ffd084' });
  w.sunlight({ from: SUN.toArray(), color: '#ffb968', strength: 7.4, reach: 8.6, at: [0, 0.4, 1.4], leaves: 0.85, open: 0.51 });
  w.soft({ sky: '#bfa0cc', earth: '#8a6040', strength: 0.95, fill: '#ffcb98', fillStrength: 1.05, from: [-3, 4, 9] });
  w.petals([-4.5, 0.05, -4], [4.5, 4.6, 9], ['#e8a63e', '#d98a34', '#c9ab48', '#d9bdf0'], { count: 64, size: 0.06, light: '#ffe2ac', shade: '#a77f78' });
  w.butterflies([[-1.1, 1.1, -3.6], [3.1, 1.1, -2.6], [-2.6, 0.9, 5.4], [2.6, 0.9, 6]], ['#f4b24a', '#ffe19a', '#c7a2ec'], { size: 0.08, light: '#ffeac0' });
  w.dust([[-4, 0.1, -3], [4, 2.8, 5]], { count: 130, color: '#ffe2a6', size: 0.018 });
  w.fallen(23, 60, (r) => { const a = r() * TAU, d = 4.3 * Math.sqrt(r()); return [Math.sin(a) * d, 0.04, Math.cos(a) * d]; }, w.bloom('lilac'), [0.03, 0.055]);
  const warm = glow(V(0, 0.5, 0.25), 3.2, '#ffc870', 0), beam = glow(V(-2.1, 1.0, 1.0), 2.6, '#ffd48c', 0);
  root.add(warm, beam);

  let follow = null, level = 0, shine = 0, want = 0, hit = 9, floorLit = 0;
  return {
    breathe(k) { follow = k; },
    stand(on) { want = on ? 1 : 0; },
    ring() { hit = 0; },
    tap(ray) { if (ray.intersectObject(floor, false).length) floorLit = 1; },
    update(dt) {
      const t = time.value, k = calm ? 1 : Math.min(1, dt * 2.2);
      level += ((follow ?? 0) - level) * (calm ? 1 : Math.min(1, dt * 5));
      shine += (want - shine) * k;
      floorLit = Math.max(0, floorLit - dt * 0.4);
      lines.opacity = clamp(0.05 + level * 0.85 + floorLit * 0.6 + shine * 0.12);
      warm.material.opacity = level * 0.55;
      warm.scale.setScalar(2.2 + level * 1.6);
      beam.material.opacity = shine * 0.3;
      hit += dt;
      const a = calm ? 0 : Math.exp(-hit * 0.7);
      swing.rotation.x = Math.sin(hit * 4.2) * 0.1 * a + (calm ? 0 : Math.sin(t * 0.6) * 0.004);
      disc.material.emissiveIntensity = 0.25 + Math.exp(-hit * 1.4) * 0.9;
      chime.forEach((m, i) => { const p = (hit - i * 0.4) / 2.4; m.material.opacity = !calm && p > 0 && p < 1 ? 0.5 * (1 - p) ** 2 : 0; m.scale.setScalar(0.45 + Math.max(0, p) * 1.5); });
      l1.flame.bright = 1 + shine * 0.3;
    },
  };
}

// the site's own questions and lines (rooms.js, explore.html)
const ASK = [['Confidence', 'When did you feel most like yourself? What helped you show up that way?'], ['Purpose', 'Which actions feel aligned with your values? What is one small next step?'], ['Self-expression', 'What would you say if you knew you could be heard with respect?']];
const LINES = ['I can grow at my own pace.', 'I make room for what matters to me.', 'I am allowed to rest.', 'I can meet this moment with curiosity.'];
let said = 0;
visit({
  id: 'sun', name: 'Sun Terrace', short: 'the terrace', painted: '../map.html#room-sun', sit: 'Step onto the terrace', hello: 'On the terrace, notice the self you bring into the light. Is it the one you’d choose?',
  lines: ['Climbing towards the light', 'Waiting for the sun to clear the hills'], background: '#c99478', fog: ['#c48f78', 0.011], exposure: 1.03, finish: { warmth: 0.08, saturation: 1.08 }, build,
  lumina: { at: [0.6, 0.04, -2.35], toward: [0.1, 5], sun: SUN.toArray(), sunColor: '#ffc27c', sky: '#c9a6a8', lamp: [0.2, 1.6, 1.6], lampColor: '#ffdcb0', lampStrength: 4 },
  roam: { from: [0, 9], face: [0, 0], at: [0, 2.2], reach: 8.2, block: (x, z) => z < 3.6 && Math.hypot(x, z) > R - 0.5 },
  views: {
    far: { at: [1.1, 1.5, 15.2], to: [0, 1.4, 2], wide: 62 }, path: { at: [0.5, 1.3, 12.6], to: [0, 1.75, 2], wide: 62 },
    seat: { at: [0.05, 1.78, 6.3], to: [0.05, 1.12, -1.2], wide: 72 }, rest: { at: [-0.35, 1.45, 3.1], to: [-2.0, 0.72, 0.6], wide: 60 },
    open: { at: [0, 1.75, 3.75], to: [0.05, 0.62, -0.6], wide: 70 }, gong: { at: [-1.35, 1.25, 0.75], to: [-2.75, 0.95, -1.35], wide: 56 }, mats: { at: [0.95, 1.65, 2.5], to: [2.6, 0.3, -0.5], wide: 62 },
  },
  spots: ({ world, h, button, link, row }) => [
    { id: 'seat', label: 'Terrace seat', hint: 'Meet the self you show the world', at: [-2.15, 0.6, 1.05], hit: [-2.15, 0.45, 1.0], size: [1.5, 0.9, 1.4], aura: 1.6, view: 'rest', title: 'Stand in your light',
      open(body) {
        world.stand(true);
        body.append(h('p', 'Your conscious identity is not a flaw to overcome. What are you cultivating?'));
        writing(body, { kind: 'Sun Terrace reflection', prompts: ASK, label: 'Reflection', placeholder: 'One true thing about you today.', saveLabel: 'Keep this reflection', kept: () => world.ring(), note: 'Nothing is kept unless you press the button. Then it goes into your Reflection Pool, in this browser only. Browser storage is not encrypted.' });
        return () => world.stand(false);
      } },
    { id: 'open', label: 'Open terrace', hint: 'Guided breathing', at: [0, 0.12, 0.6], hit: [0, 0.06, 0.25], size: [2.9, 0.14, 2.9], aura: 1.9, view: 'open', title: 'Breathe with the light',
      open(body) { breathing(body, { follow: (k) => world.breathe(k), what: 'the lotus' }); return () => world.breathe(null); } },
    { id: 'gong', label: 'Gong', hint: 'Hear a kind line', at: [-2.7, 1.0, -1.25], hit: [-2.75, 0.85, -1.35], size: [1.4, 1.6, 0.9], aura: 1.5, view: 'gong', title: 'Take what resonates',
      open(body) {
        const line = h('p.ask', { 'aria-live': 'polite' }, LINES[said % LINES.length]);
        world.ring();
        body.append(line, row(button('Ring it again', () => { said++; line.textContent = LINES[said % LINES.length]; world.ring(); }, 'primary')), h('p.reader-note', 'Keep a line if it fits today. Leave it if it doesn’t.'));
      } },
    { id: 'mats', label: 'Mats', hint: 'Free ways to move', at: [2.35, 0.2, -0.3], hit: [2.35, 0.2, -0.3], size: [1.7, 0.4, 3.2], aura: 1.6, view: 'mats', title: 'Move if it feels good',
      open(body) {
        body.append(h('p', 'Free practices from teachers outside the Garden. They open in a new tab.'), row(link(['Yoga With Adriene · beginner yoga', h('i.i-out', { 'aria-hidden': 'true' })], 'https://yogawithadriene.com/free-yoga-videos/yoga-for-beginners/'), link(['Qigong for Vitality · free practice videos', h('i.i-out', { 'aria-hidden': 'true' })], 'https://www.qigongforvitality.com/blog/')));
        writing(body, { kind: 'Yoga / qigong', label: 'How was it? (optional)', placeholder: 'What your body noticed.', saveLabel: 'Remember this practice', note: 'Nothing is kept unless you press the button. Then it goes into your Reflection Pool, in this browser only.' });
      } },
  ],
});
