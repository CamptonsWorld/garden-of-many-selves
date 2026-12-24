// The Personal Atlas, after art/atlas-room.webp and atlas-path.webp. The rules it keeps: world/places/atlas/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, glow, lerp, rng, sheet, strokes, taperTube, TAU, time, turned, V } from './kit.js';
import { BUILT, PLACES, visit } from './visit.js';
import { character, drawFlower, flowerArt, flowerName, flowers, moments, plots, quests, rituals } from './keep.js';
import { keepsake, nice, tending } from './rites.js';

const FRONT = 1.7, BACK = -2.05, SIDE = 1.95, DESK = 0.77, BOOK = { x: 0.1, z: -1.22, w: 0.5, d: 0.62, high: 0.075 }, POND = { x: 0.4, z: -9.2, rx: 3.9, rz: 2.7, y: -0.62 }, STEP = -0.48, SUN = V(-5, 2.2, -10);
const pond = (x, z) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) * (1 + 0.3 * (fbm(Math.atan2(z - POND.z, x - POND.x) * 1.2 + 9, 1.5) - 0.5));
const there = (id) => (BUILT.has(id) ? PLACES.find(([p]) => p === id)?.[2] : null);

// the seven pages: the site's own words (atlas.html), and what was kept there last
const PAGES = [
  { id: 'character', name: 'My Character', words: 'Choose a familiar, bring a favorite card or herb, and see the moments you’ve marked.', go: ['Open My Character', '../character.html'], none: 'Your character page is open whenever you like.',
    kept: () => { const c = character(); return [['Name', c.name], ['Chapter', c.chapter], ['Guide', c.guide], ['Sun', c.sun], ['Moon', c.moon], ['Rising', c.rising], ['Herb', c.herb], ['Card', c.tarot]].filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => ({ title: v, when: k })); } },
  { id: 'daily', name: 'Daily Tending', words: 'Start or end the day with a prompt, a check-in, or a few words in your journal.', go: ['Open Daily Tending', '../explore.html?from=atlas#daily'], none: 'No ritual saved yet. The field notes beside the book are ready for one.',
    kept: () => rituals().map((r) => ({ date: r.date, when: nice(r.date), title: `${r.ritual === 'dawn' ? 'Dawn' : 'Dusk'} ritual${r.mood ? ` · ${r.mood}` : ''}`, note: r.notes, href: `../explore.html?from=atlas#daily/${r.date}/${r.ritual}` })) },
  { id: 'pool', name: 'Reflection Pool', words: 'Revisit a moment you chose to keep or make space for a new reflection.', go: ['Open the Reflection Pool', '../explore.html?from=atlas#pool'], place: ['pool', 'Walk to the pool'], none: 'No moment kept yet.',
    kept: () => moments().map((m) => ({ date: m.date, when: nice(m.date), title: m.title, note: m.note })) },
  { id: 'quests', name: 'My Quests and Notes', words: 'Keep a thought for later or set a quest of your own, without a deadline or a streak.', go: ['Open My Quests and Notes', '../quests.html?from=atlas#my-quests'], none: 'No quest or note yet.',
    kept: () => quests().map((q) => ({ date: q.updated || q.created, when: q.kind === 'Quest' ? (q.status === 'done' ? 'Quest, done' : 'Quest') : 'Note', title: q.title, note: q.note })) },
  { id: 'flowers', name: 'The Herbarium', words: 'Press a flower for a milestone, a small moment, or a day spent resting.', go: ['Open the Herbarium', '../explore.html?from=atlas#flowers'], none: 'No flower pressed yet. The one on the desk is waiting for a memory.',
    kept: () => flowers().map((f) => ({ date: f.date, when: nice(f.date), title: f.title || flowerName(f.flower), note: f.note, art: f.flower })) },
  { id: 'plot', name: 'Intention Plot', words: 'Plant an intention, tend it at your pace, and harvest or release it when you’re ready.', go: ['Visit the Intention Plot', '../intentions.html?from=atlas'], none: 'Nothing planted yet. Bare soil is resting, not empty.',
    kept: () => plots().beds.map((b) => ({ when: 'Growing', title: String(b.name || 'An intention') })) },
  { id: 'grove', name: 'Quiet Grove', words: 'Rest on the mossy bench beneath the birches.', go: ['Visit Quiet Grove', '../index.html?from=atlas#grove'], place: ['grove', 'Walk to the grove'], none: 'Nothing is kept here. Rest doesn’t need a record.', kept: () => [] },
];

// ---- what is painted in the book ----------------------------------------------------------------------------------------------------------------
const W = 640, HH = 794, INK = '#6b4f38', SEPIA = 'rgba(107,79,56,.75)';
const FINE = matchMedia('(max-width: 820px)').matches ? 1 : 1.6; // (the pages are drawn finer than they are measured)
const paper = (draw) => canvasTexture(Math.round(W * FINE), Math.round(HH * FINE), (g) => {
  g.scale(FINE, FINE);
  const r = rng(17); g.fillStyle = '#e3cfa6'; g.fillRect(0, 0, W, HH);
  strokes(g, W, HH, r, 420, ['#f3e4c2', '#cfb685', '#dcc596', '#eddbb4'], { len: [10, 60], wide: [3, 12], spread: 3, alpha: [0.06, 0.2] });
  const e = g.createRadialGradient(W / 2, HH / 2, W * 0.35, W / 2, HH / 2, W * 0.86); e.addColorStop(0, 'rgba(150,100,56,0)'); e.addColorStop(1, 'rgba(150,100,56,.36)'); g.fillStyle = e; g.fillRect(0, 0, W, HH);
  draw?.(g, r);
});
const dab = (g, r, x, y, rx, ry, n, cols, s = [3, 9]) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()); g.globalAlpha = r.in(0.35, 0.85); g.fillStyle = r.pick(cols); g.beginPath(); g.ellipse(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, r.in(...s), r.in(...s) * 0.6, r() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1; };
const curve = (g, pts, w = 2, c = SEPIA, dash) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 6) g.bezierCurveTo(...pts.slice(i, i + 6)); g.stroke(); g.setLineDash([]); };
const tree = (g, r, x, y, s) => { if (ink(g, 'oak', x + s * 0.04, y - s * 0.4, s * 1.42)) return; g.fillStyle = '#8a6a4c'; g.beginPath(); g.moveTo(x - s * 0.17, y); g.bezierCurveTo(x - s * 0.06, y - s * 0.15, x - s * 0.1, y - s * 0.3, x - s * 0.24, y - s * 0.5); g.lineTo(x - s * 0.16, y - s * 0.52); g.lineTo(x, y - s * 0.34); g.lineTo(x + s * 0.18, y - s * 0.54); g.lineTo(x + s * 0.25, y - s * 0.5); g.bezierCurveTo(x + s * 0.1, y - s * 0.3, x + s * 0.07, y - s * 0.15, x + s * 0.2, y); g.fill(); for (let i = 0; i < 5; i++) curve(g, [x - s * 0.05 + i * s * 0.025, y, x - s * 0.03 + i * s * 0.02, y - s * 0.1, x - s * 0.05 + i * s * 0.02, y - s * 0.2, x - s * 0.08 + i * s * 0.045, y - s * 0.36], 1.4, 'rgba(66,44,30,.5)'); dab(g, r, x, y - s * 0.62, s * 0.56, s * 0.22, 420, ['#7f8f46', '#98a656', '#65783a', '#b0b76a', '#566a33']); dab(g, r, x, y + 4, s * 0.45, s * 0.05, 90, ['#8c9a58', '#c9b7d8', '#f4ecdc'], [2, 6]); };
const hillsAt = (g, x, y, s, c = '#a89bb0') => { if (ink(g, 'hills', x, y - s * 0.16, s * 1.35, 0, 0.9)) return; for (const [dx, h, k] of [[0, 0.3, 1], [0.45, 0.2, 0.8], [-0.4, 0.16, 0.7]]) { g.globalAlpha = 0.35 * k; g.fillStyle = c; g.beginPath(); g.moveTo(x + (dx - 0.5) * s, y); g.quadraticCurveTo(x + (dx - 0.15) * s, y - h * s * 0.7, x + dx * s, y - h * s); g.quadraticCurveTo(x + (dx + 0.2) * s, y - h * s * 0.6, x + (dx + 0.5) * s, y); g.fill(); g.globalAlpha = 0.6; curve(g, [x + (dx - 0.5) * s, y, x + (dx - 0.15) * s, y - h * s * 0.7, x + (dx - 0.1) * s, y - h * s, x + dx * s, y - h * s, x + (dx + 0.1) * s, y - h * s, x + (dx + 0.2) * s, y - h * s * 0.6, x + (dx + 0.5) * s, y], 1.3); } g.globalAlpha = 1; };
const pool = (g, r, x, y, s) => { if (ink(g, 'pool', x + s * 0.06, y - s * 0.24, s * 2.7)) return; const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, '#8f9fc4'); f.addColorStop(0.7, '#6f86a6'); f.addColorStop(1, '#9cae9c'); g.fillStyle = f; g.beginPath(); g.ellipse(x, y, s, s * 0.44, 0, 0, TAU); g.fill(); for (let i = 1; i < 4; i++) { g.strokeStyle = 'rgba(246,240,230,.6)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, s * i * 0.2, s * i * 0.086, 0, 0, TAU); g.stroke(); } for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; g.fillStyle = r.pick(['#b7a994', '#a3947e', '#cabda8']); g.beginPath(); g.ellipse(x + Math.cos(a) * s * 1.05, y + Math.sin(a) * s * 0.48, r.in(9, 17) * s / 130, r.in(6, 11) * s / 130, 0, 0, TAU); g.fill(); g.strokeStyle = SEPIA; g.lineWidth = 1; g.stroke(); } dab(g, r, x - s * 0.9, y - s * 0.4, s * 0.3, s * 0.2, 60, ['#8c9a58', '#a68cc4', '#c8b3dc'], [2, 6]); dab(g, r, x + s * 0.85, y + s * 0.35, s * 0.3, s * 0.16, 60, ['#8c9a58', '#a68cc4', '#f4ecdc'], [2, 6]); };
const terrace = (g, r, x, y, s) => { if (ink(g, 'terrace', x + s * 0.1, y - s * 0.2, s * 2.05)) return; for (let i = 0; i < 4; i++) { g.fillStyle = ['#c9bba2', '#bfb096', '#b4a58a', '#a9997f'][i]; g.beginPath(); g.ellipse(x, y + i * s * 0.06, s * (0.6 + i * 0.1), s * (0.16 + i * 0.025), 0, 0, Math.PI); g.lineTo(x - s * (0.6 + i * 0.1), y + i * s * 0.06); g.fill(); } g.fillStyle = '#d6c9b1'; g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.16, 0, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) { const px = x + (i / 4 - 0.5) * s * 0.96; g.fillStyle = '#d9cdb8'; g.fillRect(px - s * 0.035, y - s * 0.62, s * 0.07, s * 0.6); g.strokeStyle = SEPIA; g.lineWidth = 1.3; g.strokeRect(px - s * 0.035, y - s * 0.62, s * 0.07, s * 0.6); } g.fillStyle = '#c8baa0'; g.fillRect(x - s * 0.56, y - s * 0.7, s * 1.12, s * 0.09); dab(g, r, x, y - s * 0.7, s * 0.58, s * 0.07, 150, ['#8c9a58', '#a68cc4', '#c8b3dc', '#f4ecdc'], [2, 6]); };
const leafy = (g, x, y, s, a, c = '#8a9460') => { if (ink(g, s > 90 ? 'spray' : 'sprig', x + Math.sin(a) * s * 0.4, y - Math.cos(a) * s * 0.5, s * (s > 90 ? 0.95 : 1.6), a + (s > 90 ? 0.3 : 0))) return; g.save(); g.translate(x, y); g.rotate(a); curve(g, [0, 0, s * 0.1, -s * 0.3, -s * 0.05, -s * 0.7, 0, -s], 2, c); g.fillStyle = c; for (let i = 1; i < 8; i++) for (const d of [-1, 1]) { g.save(); g.translate(0, (-i / 8) * s); g.rotate(d * 0.9); g.globalAlpha = 0.8; g.beginPath(); g.ellipse(0, -s * 0.09, s * 0.028, s * 0.085, 0, 0, TAU); g.fill(); g.restore(); } g.restore(); g.globalAlpha = 1; };
// the drawings of the painted book itself (art/book/); until they are in, the ones above stand in for them
const inks = {};
const inked = () => Promise.all(['oak', 'pool', 'terrace', 'hills', 'spray', 'sprig', 'twig', 'aster'].map((k) => { const i = new Image(); i.src = new URL(`../../../art/book/ink-${k}.webp`, import.meta.url).href; return i.decode().then(() => { inks[k] = i; }).catch(() => {}); }));
/** Lays one of them down `wide` across, its middle at x, y. False when it did not arrive. */
const ink = (g, k, x, y, wide, turn = 0, alpha = 1) => { const i = inks[k]; if (!i) return false; g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha = alpha; g.globalCompositeOperation = 'multiply'; g.drawImage(i, -wide / 2, (-wide * i.height) / i.width / 2, wide, (wide * i.height) / i.width); g.restore(); return true; };
const PICTURES = {
  cover(g, r) { hillsAt(g, 150, 470, 190); hillsAt(g, 520, 190, 150); tree(g, r, 210, 330, 290); pool(g, r, 440, 470, 112); terrace(g, r, 215, 660, 190); curve(g, [300, 320, 420, 330, 300, 410, 360, 440], 3, SEPIA, [9, 9]); curve(g, [440, 535, 470, 600, 420, 660, 330, 668], 3, SEPIA, [9, 9]); leafy(g, 560, 190, 100, 0.7); leafy(g, 480, 745, 110, 1.1); },
  character(g, r) { g.save(); g.translate(330, 400); g.rotate(-0.08); g.fillStyle = '#4f4468'; g.fillRect(-120, -200, 240, 400); g.strokeStyle = '#e2c27a'; g.lineWidth = 5; g.strokeRect(-106, -186, 212, 372); g.fillStyle = '#efd494'; for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * TAU); g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, i % 2 ? -46 : -82); g.lineTo(10, 0); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fill(); for (const [x, y] of [[-70, -140], [70, -120], [-64, 130], [60, 146], [0, 156]]) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); } g.restore(); leafy(g, 150, 690, 260, -0.2, '#7f8f54'); leafy(g, 530, 680, 200, 0.4, '#96a069'); },
  daily(g, r) { const s = g.createRadialGradient(320, 400, 10, 320, 400, 250); s.addColorStop(0, 'rgba(246,196,110,.95)'); s.addColorStop(0.3, 'rgba(238,176,120,.5)'); s.addColorStop(1, 'rgba(200,150,170,0)'); g.fillStyle = s; g.fillRect(60, 120, 520, 320); g.fillStyle = '#f3c777'; g.beginPath(); g.arc(320, 410, 74, Math.PI, TAU); g.fill(); for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI; curve(g, [320 + Math.cos(a) * 92, 410 + Math.sin(a) * 92, 320 + Math.cos(a) * 100, 410 + Math.sin(a) * 100, 320 + Math.cos(a) * 120, 410 + Math.sin(a) * 120, 320 + Math.cos(a) * (i % 2 ? 128 : 160), 410 + Math.sin(a) * (i % 2 ? 128 : 160)], 3, '#c99a50'); } hillsAt(g, 320, 420, 420, '#8d86a8'); g.fillStyle = '#b7b4cf'; g.beginPath(); g.arc(320, 620, 52, 0.7, 4.8); g.quadraticCurveTo(298, 628, 320 + 52 * Math.cos(0.7), 620 + 52 * Math.sin(0.7)); g.fill(); for (const [x, y] of [[180, 580], [230, 670], [430, 650], [470, 570], [400, 720]]) { g.fillStyle = '#a58a5c'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } },
  pool(g, r) { hillsAt(g, 320, 300, 420); tree(g, r, 160, 420, 230); pool(g, r, 340, 510, 200); leafy(g, 520, 330, 130, 0.3); },
  quests(g, r) { hillsAt(g, 330, 270, 420); curve(g, [140, 700, 420, 690, 480, 590, 300, 540, 120, 490, 180, 400, 350, 390, 500, 380, 470, 290, 400, 262], 4, SEPIA, [13, 12]); dab(g, r, 130, 560, 60, 40, 90, ['#8c9a58', '#a0ab66', '#65783a']); dab(g, r, 520, 500, 60, 50, 90, ['#8c9a58', '#a0ab66', '#65783a']); g.fillStyle = '#4c7a5c'; g.beginPath(); g.moveTo(402, 180); g.lineTo(474, 204); g.lineTo(402, 230); g.fill(); curve(g, [400, 264, 400, 240, 400, 210, 400, 174], 5, INK); g.fillStyle = '#f5e9cd'; g.save(); g.translate(150, 690); g.rotate(-0.2); g.fillRect(-60, -46, 120, 92); g.strokeStyle = SEPIA; g.lineWidth = 2; g.strokeRect(-60, -46, 120, 92); for (let i = 0; i < 4; i++) curve(g, [-42, -24 + i * 18, -20, -26 + i * 18, 10, -22 + i * 18, 38 - i * 8, -24 + i * 18], 2); g.restore(); },
  flowers(g) { for (const [x, y, a] of [[190, 250, -0.15], [430, 300, 0.12], [300, 560, 0]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(250,241,220,.9)'; g.fillRect(-104, -124, 208, 248); g.strokeStyle = SEPIA; g.lineWidth = 1.6; g.strokeRect(-104, -124, 208, 248); g.restore(); } },
  plot(g, r) { hillsAt(g, 330, 330, 420); for (let j = 0; j < 3; j++) { const y = 470 + j * 95; g.fillStyle = '#8a6a50'; g.beginPath(); g.ellipse(320, y + 20, 220 + j * 22, 30, 0, 0, TAU); g.fill(); dab(g, r, 320, y + 16, 200 + j * 20, 20, 130, ['#75563e', '#9b7a5c', '#664a35'], [3, 8]); for (let i = 0; i < 4; i++) { const x = 170 + i * 100, h = 40 + ((i * 7 + j * 5) % 4) * 14; curve(g, [x, y + 14, x + 4, y, x - 4, y - h * 0.6, x, y - h], 4, '#7f8f46'); for (const d of [-1, 1]) { g.fillStyle = '#93a455'; g.beginPath(); g.ellipse(x + d * 15, y - h + 4, 17, 8, -d * 0.5, 0, TAU); g.fill(); } if ((i + j) % 3 === 0) { g.fillStyle = '#b59ad0'; g.beginPath(); g.arc(x, y - h - 12, 11, 0, TAU); g.fill(); } } } },
  grove(g, r) { hillsAt(g, 320, 420, 430); tree(g, r, 320, 600, 470); g.fillStyle = '#b9ab92'; g.fillRect(250, 640, 150, 16); g.fillRect(266, 656, 18, 34); g.fillRect(366, 656, 18, 34); dab(g, r, 320, 700, 220, 26, 160, ['#8c9a58', '#a0ab66', '#c8b3dc', '#f4ecdc'], [3, 7]); },
};
function wrap(g, text, x, y, wide, gap) { let l = ''; for (const word of text.split(' ')) { if (g.measureText(`${l}${word}`).width > wide && l) { g.fillText(l.trim(), x, y); y += gap; l = ''; } l += `${word} `; } g.fillText(l.trim(), x, y); return y + gap; }

async function build(w) {
  await inked();
  const { root, add, std, mats, leaf } = w, cut = w.planar, stone = mats.masonry, plank = mats.wood, old = { color: '#b6a28e', moss: 0.3 };
  w.land({ paths: [[[0.9, 17], [-0.3, 13], [0.5, 9.5], [0.1, 6.6], [0, 4]], [[-1.0, -3.6], [-3.0, -5.6], [-4.4, -8.2], [-3.6, -12]]], width: 0.8, clear: [[0, 0, 3]], size: 60, rise: 2.0, rough: 0.5, seed: 77, soil: '#5b483f', moss: '#4f6234', deep: '#34482c', litter: '#6f5540', pathColor: '#6e5d52',
    shape: (x, z, y) => { const e = pond(x, z), in1 = Math.abs(x) < SIDE + 0.3 && z < FRONT + 0.3 && z > BACK - 0.2, base = lerp(y, Math.min(y, 0.5), ease((2 - z) / 3)) + STEP - 0.02; if (in1) return -0.2; return e < 1.2 ? lerp(POND.y - 0.8, base, ease((e - 0.5) / 0.6)) : base; } });

  // ---- the garden wall with its arch ------------------------------------------------------------------------------------------------------------------------------------------
  const BIG = 46, ARCH = { r: 1.34, spring: 1.5 }, WIN = { x: -3.75, half: 0.42, sill: 0.95, spring: 1.6 };
  const flat = (g) => g.translate(0, 0, FRONT - BIG), x2a = (x) => x / BIG;
  const hole = (x, y, hx, hy) => { const a = Math.abs(x) - hx * 0.6, rr = ARCH.r + 0.1; if (a < rr && y - hy * 0.6 < ARCH.spring + Math.sqrt(Math.max(0, rr * rr - Math.max(0, a) ** 2))) return true; const b = Math.abs(x - WIN.x) - hx * 0.6; return b < WIN.half + 0.04 && y + hy > WIN.sill && y - hy < WIN.spring + 0.75 * (1 - Math.max(0, b) / WIN.half); };
  const skip = (a, y, hx, hy) => hole(a * BIG, y, hx, hy);
  add(cut(flat(w.wall({ from: x2a(-9), to: x2a(-2.0), y0: -0.75, y1: 2.35, row: 0.27, long: 0.52, deep: 0.46, radius: BIG, seed: 5, ...old, skip }))), stone);
  add(cut(flat(w.wall({ from: x2a(2.0), to: x2a(9), y0: -0.75, y1: 2.35, row: 0.27, long: 0.52, deep: 0.46, radius: BIG, seed: 6, ...old, skip }))), stone);
  add(cut(flat(w.wall({ from: x2a(-2.05), to: x2a(2.05), y0: -0.6, y1: 3.15, row: 0.27, long: 0.5, deep: 0.56, radius: BIG, seed: 7, color: '#c3ae97', moss: 0.2, skip }))), stone);
  for (const [a, b] of [[-9, -2], [2, 9]]) add(cut(flat(w.wall({ from: x2a(a), to: x2a(b), y0: 2.35, y1: 2.5, row: 0.15, long: 0.7, deep: 0.62, radius: BIG, seed: 8, color: '#bfac97', moss: 0.6 }))), stone);
  add(cut(w.arch({ r: ARCH.r, thick: 0.34, deep: 0.74, n: 17, seed: 12, color: '#d3bda2', moss: 0.14, key: 0.07 })), stone, { at: [0, ARCH.spring, FRONT] });
  const posts = []; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) posts.push(w.block(i % 2 ? 0.46 : 0.4, 0.385, 0.72, 40 + i + s * 10, { color: '#d3bda2', moss: 0.16 }).translate(s * (ARCH.r + 0.2), -0.42 + i * 0.395 + 0.12, FRONT)); posts.push(w.block(0.56, 0.12, 0.84, 60 + s, { color: '#dcc8ae', moss: 0.2 }).translate(s * (ARCH.r + 0.2), ARCH.spring - 0.06, FRONT), w.block(0.6, 0.22, 0.86, 64 + s, { color: '#c7b298', moss: 0.35 }).translate(s * (ARCH.r + 0.2), -0.38, FRONT)); }
  add(cut(w.join(posts)), stone);
  // the lit window: stone lips, a pointed frame
  { const g = w.group([WIN.x, 0, FRONT - 0.05], 0), point = (h, sp, n = 12) => { const l = [], R = h * 2, up = Math.acos(0.5); for (let i = 0; i <= n; i++) { const a = (i / n) * up; l.push(V(h - R + R * Math.cos(a), sp + R * Math.sin(a), 0)); } for (let i = n - 1; i >= 0; i--) { const a = (i / n) * up; l.push(V(-(h - R + R * Math.cos(a)), sp + R * Math.sin(a), 0)); } return l; }, edge = point(WIN.half, WIN.spring), shape = new THREE.Shape([new THREE.Vector2(WIN.half, WIN.sill), ...edge.map((p) => new THREE.Vector2(p.x, p.y)), new THREE.Vector2(-WIN.half, WIN.sill)]);
    add(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ map: canvasTexture(128, 256, (c, a, b) => { const f = c.createLinearGradient(0, 0, 0, b); f.addColorStop(0, '#a9622a'); f.addColorStop(0.55, '#ffc46c'); f.addColorStop(1, '#e58f3c'); c.fillStyle = f; c.fillRect(0, 0, a, b); }) }), { to: g, at: [0, 0, 0.02], cast: false });
    const u = g.children[0].geometry.attributes, p = u.position; for (let i = 0; i < p.count; i++) u.uv.setXY(i, p.getX(i) / WIN.half / 2 + 0.5, (p.getY(i) - WIN.sill) / 1.45);
    const bars = [taperTube([V(WIN.half, WIN.sill, 0), ...edge, V(-WIN.half, WIN.sill, 0)], () => 0.045, { seg: 60, round: 8 }), taperTube([V(0, WIN.sill, 0), V(0, 1.4, 0), V(0, WIN.spring, 0)], () => 0.022, { seg: 4, round: 7 })]; for (const s of [-1, 1]) { const q = point(WIN.half / 2, WIN.spring, 8).map((e) => e.add(V(s * WIN.half * 0.5, 0, 0))); bars.push(taperTube(q, () => 0.02, { seg: 26, round: 7 })); } bars.push(new THREE.TorusGeometry(0.1, 0.02, 8, 24).translate(0, WIN.spring + 0.45, 0).toNonIndexed());
    add(w.join(bars.map((q) => (q.index ? q.toNonIndexed() : q))), w.once('tracery', () => std({ color: '#8d7c6a', roughness: 0.9 })), { to: g, at: [0, 0, 0.1] });
    const lip = [w.block(WIN.half * 2 + 0.5, 0.13, 0.66, 91, { color: '#d3bda2', moss: 0.2 }).translate(0, WIN.sill - 0.06, 0.05)]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lip.push(w.block(i % 2 ? 0.24 : 0.18, 0.21, 0.58, 92 + i + s, { color: '#cbb59b', moss: 0.2 }).translate(s * (WIN.half + (i % 2 ? 0.14 : 0.11)), WIN.sill + 0.12 + i * 0.215, 0.02)); for (let i = 0; i < edge.length - 1; i += 3) { const a = edge[i], b = edge[Math.min(edge.length - 1, i + 3)], m = a.clone().add(b).multiplyScalar(0.5), q = w.block(a.distanceTo(b) * 1.04, 0.19, 0.58, 120 + i, { color: '#cbb59b', moss: 0.2 }).rotateZ(Math.atan2(b.y - a.y, b.x - a.x)); const n = V(a.y - b.y, b.x - a.x, 0).normalize().multiplyScalar(-0.12); lip.push(q.translate(m.x + n.x, m.y + n.y, 0.02)); } add(cut(w.join(lip)), stone, { to: g });
    root.add(glow(V(WIN.x, 1.55, FRONT + 0.25), 1.9, '#ffac54', 0.5)); }
  // three steps
  for (let i = 0; i < 3; i++) add(cut(w.wall({ from: -1.7 - i * 0.14, to: 1.7 + i * 0.14, y0: -0.9, y1: -0.03 - i * 0.155, row: 0.9, long: 1.0, deep: 0.46, seed: 70 + i, color: '#b8a491', moss: 0.3 })), stone, { at: [0, 0, FRONT + 0.5 + i * 0.34] });

  // ---- carved oak in the arch ---------------------------------------------------------------------------------------------------------------------------------------------------------
  const carved = [], ring = (r, rad, z) => carved.push(taperTube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI; return V(Math.cos(a) * r, ARCH.spring + Math.sin(a) * r, z); }), () => rad, { seg: 60, round: 9 }));
  ring(ARCH.r - 0.05, 0.06, FRONT + 0.1); ring(ARCH.r - 0.15, 0.028, FRONT + 0.14);
  for (const s of [-1, 1]) { carved.push(taperTube([V(s * (ARCH.r - 0.07), -0.1, FRONT + 0.08), V(s * (ARCH.r - 0.07), 0.8, FRONT + 0.08), V(s * (ARCH.r - 0.07), ARCH.spring + 0.05, FRONT + 0.08)], () => 0.07, { seg: 12, round: 9, bump: 0.08, seed: 4 }), taperTube([V(s * (ARCH.r - 0.12), 1.35, FRONT + 0.1), V(s * 0.93, 1.92, FRONT + 0.1), V(s * 0.44, 2.24, FRONT + 0.1), V(s * 0.13, 2.38, FRONT + 0.1), V(0, 2.66, FRONT + 0.1)], (t) => 0.05 - t * 0.012, { seg: 34, round: 9 })); }
  const lobes = new THREE.Shape(); { const n = 44, at = (t, s) => { const k = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8 * (0.3 + 0.1 * Math.sin(t * 21)); return [s * k * 0.95, t]; }; lobes.moveTo(0, -0.22); for (let i = 0; i <= n; i++) lobes.lineTo(...at(i / n, 1)); for (let i = n; i >= 0; i--) lobes.lineTo(...at(i / n, -1)); }
  const oak = new THREE.ExtrudeGeometry(lobes, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 4 }).toNonIndexed();
  { const p = oak.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) + Math.abs(x) * 0.35); } oak.computeVertexNormals(); }
  for (const s of [-1, 1]) for (const [x, y, a, k] of [[1.04, 1.92, 0.5, 0.2], [0.94, 2.12, 1.2, 0.2], [0.76, 2.24, 0.35, 0.22], [0.58, 2.42, 1.4, 0.22], [0.38, 2.5, 0.5, 0.2], [0.22, 2.64, 1.5, 0.17], [1.13, 1.72, 0.1, 0.15]]) carved.push(oak.clone().scale(k, k, k).rotateZ(s * -a + (s > 0 ? 0 : 0)).translate(s * x, y - k * 0.4, FRONT + 0.06));
  carved.push(oak.clone().scale(0.26, 0.26, 0.26).translate(0, 2.42, FRONT + 0.1));
  add(w.join(carved.map((g) => (g.index ? g.toNonIndexed() : g))), w.once('carving', () => std({ map: plank.map, color: '#e9c79a', roughness: 0.75 })), { at: [0, 0, 0.16] });
  w.flame(V(0, 1.7, FRONT + 1.5), { color: '#ffc98c', strength: 1.5, reach: 2.8, size: 0.1, halo: 0 });

  // ---- the room -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  add(new THREE.PlaneGeometry(SIDE * 2 + 0.5, FRONT - BACK + 0.9).rotateX(-Math.PI / 2), w.paving({ size: 4.6, step: 0.6, seed: 4, moss: 0.35, tones: ['#9a8270', '#a98f7a', '#8e7866', '#a0876f'], gap: '#4e3c32' }), { at: [0, 0, (FRONT + BACK) / 2 + 0.15], cast: false });
  add(new THREE.PlaneGeometry(2.5, 1.65).rotateX(-Math.PI / 2), std({ roughness: 1, map: canvasTexture(900, 600, (g, a, b) => { const r = rng(8); g.fillStyle = '#5c2f4a'; g.fillRect(0, 0, a, b); for (const [i, c, l] of [[12, '#a98a5c', 6], [40, '#38203a', 22], [62, '#a98a5c', 5], [120, '#7c4a66', 10]]) { g.strokeStyle = c; g.lineWidth = l; g.strokeRect(i, i, a - i * 2, b - i * 2); } g.fillStyle = '#b79a78'; for (let i = 0; i < 26; i++) for (const y of [90, b - 90]) { g.save(); g.translate(100 + i * 28, y); g.rotate(i % 2 ? 0.7 : -0.7); g.beginPath(); g.ellipse(0, 0, 12, 5, 0, 0, TAU); g.fill(); g.restore(); } for (let i = 0; i < 3; i++) { g.save(); g.translate(a / 2 + (i - 1) * 190, b / 2); for (let j = 0; j < 8; j++) { g.rotate(TAU / 8); g.fillStyle = j % 2 ? '#a98a5c' : '#8e6a9a'; g.beginPath(); g.ellipse(0, -36, 12, 34, 0, 0, TAU); g.fill(); } g.restore(); } for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.14; g.fillStyle = r() < 0.5 ? '#d3a9b8' : '#1e1020'; g.fillRect(r() * a, r() * b, 9, 2); } }) }), { at: [0, 0.014, 0.25], cast: false });
  for (const s of [-1, 1]) add(cut(w.wall({ from: -1.75, to: 1.95, y0: -0.4, y1: 2.5, row: 0.27, long: 0.5, deep: 0.34, seed: 20 + s, color: '#ab9681', moss: 0.15 }).rotateY(s * -Math.PI / 2)), stone, { at: [s * (SIDE + 0.12), 0, 0] });
  const timber = [], beam = (a, b, r = 0.07) => timber.push(taperTube([V(...a), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), V(...b)], () => r, { seg: 10, round: 9, bump: 0.07, seed: timber.length }));
  const PX = [-1.9, -0.98, 1.18, 1.9], TOP = 2.46;
  for (const x of PX) beam([x, -0.1, BACK], [x, TOP, BACK], 0.085);
  beam([-2.15, TOP, BACK], [2.15, TOP, BACK], 0.09); beam([-2.0, 0.8, BACK], [2.0, 0.8, BACK], 0.06);
  for (let i = 0; i < 3; i++) { const a = PX[i], b = PX[i + 1], m = (a + b) / 2, h = (b - a) / 2, up = Math.min(h, 0.95); for (const s of [-1, 1]) timber.push(taperTube(Array.from({ length: 9 }, (_, j) => { const t = (j / 8) * Math.PI / 2; return V(m + s * h * Math.cos(t) * 0.97, TOP - up - 0.02 + up * Math.sin(t), BACK); }), () => 0.05, { seg: 18, round: 8, bump: 0.06, seed: i })); }
  // rafters and the boards over them
  const RIDGE = 3.25, EAVE = 2.5; beam([0, RIDGE, BACK - 0.3], [0, RIDGE, FRONT - 0.2], 0.09);
  for (const z of [BACK, -0.85, 0.35, 1.3]) for (const s of [-1, 1]) { beam([s * 2.1, EAVE, z], [0, RIDGE, z], 0.065); timber.push(taperTube([V(s * 1.86, 1.9, z), V(s * 1.5, 2.45, z), V(s * 0.8, 2.82, z)], () => 0.04, { seg: 12, round: 8 })); }
  add(w.join(timber), plank);
  for (const s of [-1, 1]) { const l = Math.hypot(2.4, RIDGE - EAVE), n = 7, list = []; for (let i = 0; i < n; i++) list.push(new THREE.BoxGeometry(l / n - 0.012, 0.04, FRONT - BACK + 0.3).translate(-l / 2 + (i + 0.5) * (l / n), 0, 0)); add(w.join(list), plank, { at: [s * 1.15, (RIDGE + EAVE) / 2 + 0.11, (FRONT + BACK) / 2 - 0.1], turn: [0, 0, -s * Math.atan2(RIDGE - EAVE, 2.2)] }); }
  // the panelled half wall under the openings
  { const l = []; for (let i = 0; i < 13; i++) l.push(new THREE.BoxGeometry(0.295, 0.82, 0.05).translate(-1.85 + i * 0.308, 0.4, BACK)); l.push(new THREE.BoxGeometry(4.0, 0.07, 0.22).translate(0, 0.83, BACK), new THREE.BoxGeometry(4.0, 0.12, 0.08).translate(0, 0.06, BACK + 0.02)); add(w.join(l), plank); }
  // shelves with jars on the left
  { const l = [], r = rng(12); for (const y of [1.2, 1.62, 2.04]) l.push(new THREE.BoxGeometry(0.26, 0.04, 1.3).translate(-1.72, y, -0.75)); add(w.join(l), plank); const jar = [[0.03, 0], [0.055, 0.01], [0.075, 0.07], [0.06, 0.13], [0.035, 0.16], [0.045, 0.185]]; for (const y of [1.2, 1.62]) for (let i = 0; i < 4; i++) add(turned(jar, 24), w.once(`jar${i}`, () => std({ color: ['#a98a6c', '#7f8a78', '#c2a884', '#8a6f7c'][i], roughness: 0.75, side: THREE.DoubleSide })), { at: [-1.7, y + 0.02, -1.22 + i * 0.3], scale: r.in(1, 1.5) }); }

  // ---- the desk ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  add(w.lieFlat(new THREE.BoxGeometry(2.9, 0.055, 0.97), 2.95).translate(0.1, DESK - 0.0275, -1.357), w.tabletop());
  { const l = []; l.push(new THREE.BoxGeometry(2.7, 0.13, 0.04).translate(0.1, DESK - 0.12, -0.93), new THREE.BoxGeometry(2.7, 0.13, 0.04).translate(0.1, DESK - 0.12, -1.78)); for (const x of [-1.2, 1.4]) for (const z of [-0.97, -1.74]) l.push(turned([[0.04, 0], [0.055, 0.05], [0.03, 0.1], [0.05, 0.28], [0.035, 0.46], [0.055, 0.52], [0.055, 0.72]], 18).translate(x, 0, z).toNonIndexed()); add(w.join(l), plank); }
  const seat = w.chair([1.28, 0, -0.18], Math.PI + 0.62, { arms: true, scale: 1.02, cushion: w.knit('#4e3a5e', '#7a5f8e', '#33244a') });
  w.throwOver([[0.05, 0.46, -0.5], [0.05, 0.8, -0.43], [0.05, 1.04, -0.35], [0.05, 0.97, -0.28], [0.05, 0.72, -0.23], [0.05, 0.55, -0.17]], [1, 0, 0], 0.42, w.knit('#5a3154', '#86527a', '#3a1c38'), { to: seat, fringe: '#7c4a70' });
  w.throwOver([[0.82, DESK + 0.012, -1.02], [0.98, DESK + 0.05, -0.98], [1.12, DESK + 0.03, -0.92], [1.2, DESK - 0.06, -0.84], [1.24, DESK - 0.24, -0.8], [1.25, DESK - 0.44, -0.8]], [0.55, 0, 0.85], 0.4, w.knit('#5a3154', '#86527a', '#3a1c38'), { fringe: '#7c4a70' });
  const flame = w.candle([-0.76, DESK, -1.44], { high: 0.2, r: 0.045, strength: 0.95, reach: 3.2 });
  w.jug([-1.12, DESK, -1.62], { scale: 1.15, kinds: ['clematis', 'lilac'] });
  [['#5c2b34', 0.34, 0.1, 0.055], ['#35493a', 0.32, -0.08, 0.06]].reverse().forEach(([c, s, t, hi], i) => { const g = w.group([-1.02, DESK + i * 0.06, -1.2], t + 0.4); add(new THREE.BoxGeometry(s * 0.74, hi, s), [0, 1, 2, 3, 4, 5].map((k) => (k === 0 || k === 4 || k === 5 ? w.once('leaves2', () => std({ color: '#d9c49a' })) : std({ color: c, roughness: 0.7 }))), { to: g, at: [0, hi / 2, 0] }); });
  add(turned([[0, 0.012], [0.045, 0.012], [0.05, 0], [0.056, 0.05], [0.05, 0.11], [0.044, 0.11], [0.046, 0.05], [0.04, 0.085], [0, 0.085]], 30), std({ color: '#b3a089', roughness: 0.6, side: THREE.DoubleSide }), { at: [-0.72, DESK, -1.02], scale: 1.2 });
  const orb = w.lantern([1.02, DESK, -1.55], { scale: 1.35, gold: true, strength: 0.85, reach: 4 });
  add(turned([[0, 0.02], [0.06, 0.02], [0.1, 0.05], [0.115, 0.085], [0.107, 0.085], [0.09, 0.05], [0, 0.035]], 30), std({ color: '#7a5a44', roughness: 0.7, side: THREE.DoubleSide }), { at: [0.86, DESK, -1.2] });
  for (let i = 0; i < 6; i++) { const a = i * 1.1; add(new THREE.SphereGeometry(0.03, 16, 12), w.once(`pebble${i % 3}`, () => std({ color: ['#8e8799', '#b0a08c', '#75807a'][i % 3], roughness: 0.5 })), { at: [0.86 + Math.cos(a) * (i ? 0.05 : 0), DESK + 0.06 + (i ? 0 : 0.03), -1.2 + Math.sin(a) * (i ? 0.05 : 0)], scale: [1, 0.75, 0.85] }); }
  // the scribbled notes on the left, the flower card on the right
  const scrawl = paper((g, r) => { g.strokeStyle = 'rgba(74,52,40,.65)'; g.lineWidth = 3; for (let i = 0; i < 15; i++) { let x = 70; const y = 110 + i * 42; g.beginPath(); while (x < (i % 5 === 4 ? 330 : 560)) { const l = r.in(16, 62); g.moveTo(x, y); for (let j = 1; j < 5; j++) g.lineTo(x + (l * j) / 4, y + (j % 2 ? -7 : 4) * r.in(0.5, 1)); x += l + r.in(9, 16); } g.stroke(); } leafy(g, 540, 760, 110, 0.5); });
  for (const [x, z, t, y] of [[-0.55, -0.98, 0.35, 0.001], [-0.6, -1.0, 0.12, 0.003]]) add(new THREE.PlaneGeometry(0.24, 0.3).rotateX(-Math.PI / 2), w.once('scrawl', () => std({ map: scrawl, side: THREE.DoubleSide, roughness: 0.95 })), { at: [x, DESK + y, z], turn: [0, t, 0], cast: false });
  add(taperTube([V(-0.48, DESK + 0.012, -0.88), V(-0.52, DESK + 0.013, -1.0), V(-0.57, DESK + 0.02, -1.13)], (t) => 0.0055 - t * 0.0025, { seg: 8, round: 7 }), mats.dark);

  // ---- the book --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const book = w.openBook([BOOK.x, DESK, BOOK.z], 0.03, { w: BOOK.w, d: BOOK.d, high: BOOK.high, cover: '#24503c' }), [leftMat, rightMat] = book.pages;
  const css = getComputedStyle(document.documentElement), display = css.getPropertyValue('--display').trim() || 'Georgia, serif', text = css.getPropertyValue('--text').trim() || 'Georgia, serif';
  await Promise.all([document.fonts?.load(`40px ${display}`), document.fonts?.load(`italic 30px ${text}`)]).catch(() => {});
  const made = new Map(), picture = (i) => { const id = i < 0 ? 'cover' : PAGES[i].id, k = `L${i}`; if (!made.has(k)) { const t = paper((g, r) => PICTURES[id](g, r)); made.set(k, t); if (id === 'flowers') t.ready = Promise.all(['moon-aster', 'wild-violet', 'lantern-lily'].map((f, j) => drawFlower(t, flowerArt(f), [108, 348, 218][j], [160, 210, 470][j], 170))); } return made.get(k); };
  const words = (i) => { const k = `R${i}`; if (!made.has(k)) made.set(k, paper((g) => { g.textAlign = 'center'; g.fillStyle = INK; if (i < 0) { hillsAt(g, 180, 190, 190); g.fillStyle = INK; for (let j = 0; j < 3; j++) curve(g, [330, 140 + j * 18, 400, 136 + j * 18, 460, 144 + j * 18, 540, 138 + j * 18], 1.5); g.font = `400 46px ${display}`; wrap(g, 'The living manuscript of you', W / 2, 300, 420, 58); leafy(g, 560, 250, 120, 0.5); for (const x of [185, 440]) { g.fillStyle = '#f3e6ca'; g.strokeStyle = SEPIA; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 105, 560); g.quadraticCurveTo(x, 600, x + 105, 560); g.lineTo(x + 105, 720); g.lineTo(x - 105, 720); g.closePath(); g.fill(); g.stroke(); leafy(g, x + 60, 704, 70, 0.9); } return; }
    const p = PAGES[i]; g.globalAlpha = 0.75; g.font = `400 26px ${display}`; g.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i], W / 2, 118); g.globalAlpha = 1; g.font = `400 50px ${display}`; const y = wrap(g, p.name, W / 2, 206, 480, 60); curve(g, [210, y - 8, 270, y - 22, 370, y + 6, 430, y - 8], 2); g.font = `italic 36px ${text}`; wrap(g, p.words, W / 2, y + 62, 470, 48); leafy(g, 110, 730, 130, -0.5); leafy(g, 530, 730, 130, 0.5); })); return made.get(k); };
  // the card with a flower in its envelope
  const pressed = paper(null); const press = (id) => { const c = pressed.image.getContext('2d'); c.fillStyle = '#ecdcb6'; c.fillRect(40, 40, W - 80, HH - 80); return drawFlower(pressed, flowerArt(id), 50, 110, 540); };
  const cardIn = w.group([BOOK.x + 0.78, DESK + 0.004, -0.99], -0.28); add(new THREE.BoxGeometry(0.21, 0.004, 0.26), std({ map: pressed, roughness: 0.95 }), { to: cardIn });
  await press(flowers()[0]?.flower || 'moon-aster');
  const setPage = (m, t) => { m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; };
  setPage(leftMat, picture(-1)); setPage(rightMat, words(-1));
  await picture(4).ready;
  // the leaf that turns: one sheet, two faces
  const leafGeo = sheet(26, 4, (u, v, q) => q.set(u * BOOK.w, 0, (v - 0.5) * BOOK.d)), faceA = std({ roughness: 0.95, side: THREE.FrontSide }), faceB = std({ roughness: 0.95, side: THREE.BackSide }), leafA = add(leafGeo, faceA, { to: book.group, cast: false }), leafB = add(leafGeo, faceB, { to: book.group, cast: false });
  leafA.visible = leafB.visible = false;
  const flip = (t) => { t.wrapS = THREE.RepeatWrapping; return t; };
  const bend = (k) => { const p = leafGeo.attributes.position, n = 27, lead = Math.PI * ease(k); let x = 0, y = 0.02; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = lead + Math.sin(k * Math.PI) * 0.95 * (0.5 - u); if (i) { x += (Math.cos(a) * BOOK.w) / (n - 1); y += (Math.sin(a) * BOOK.w) / (n - 1); } const least = book.lift(clamp(x, -BOOK.w, BOOK.w)) + 0.003; for (let j = 0; j < 5; j++) p.setXYZ(j * n + i, x, Math.max(y, least), (j / 4 - 0.5) * BOOK.d); } p.needsUpdate = true; leafGeo.computeVertexNormals(); };
  let page = -1, turning = null; const queue = [];
  const begin = (to) => {
    if (to === page) return;
    if (calm) { page = to; setPage(leftMat, picture(to)); setPage(rightMat, words(to)); return; }
    const on = to > page; turning = { to, on, k: 0 };
    if (on) { faceA.map = words(page); faceB.map = flip(picture(to).clone()); setPage(rightMat, words(to)); } else { faceA.map = words(to); faceB.map = flip(picture(page).clone()); setPage(leftMat, picture(to)); }
    faceB.map.repeat.x = -1; faceB.map.offset.x = 1; faceB.map.needsUpdate = true; faceA.needsUpdate = faceB.needsUpdate = true; leafA.visible = leafB.visible = true; bend(on ? 0 : 1);
  };
  // the emerald ribbon, over the spine and off the near edge
  const path = [[0.012, 0.05, -0.33], [0.012, 0.052, -0.28], [0.02, 0.044, -0.1], [0.03, 0.05, 0.1], [0.026, 0.046, 0.26], [0.034, 0.05, 0.325], [0.044, 0.012, 0.39], [0.05, 0.006, 0.45]].map((p) => V(...p)), band = new THREE.CatmullRomCurve3(path), q0 = V();
  const ribbon = add(sheet(3, 60, (u, v, q) => { band.getPoint(v, q0); q.copy(q0).add(V((u - 0.5) * 0.042, 0.004 + Math.sin(v * 16) * 0.0015, v > 0.97 ? -Math.abs(u - 0.5) * -0.03 : 0)); }), std({ color: '#1f7a56', roughness: 0.42, side: THREE.DoubleSide, emissive: '#0c3b28', emissiveIntensity: 0.35 }), { to: book.group });

  // ---- flowers on the arch -----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const vine = '#7c9440', face = () => V(0, 0.15, 1), up = (p) => V(0, 0.7, 0.8).normalize();
  const crown = (r, a0, a1, z = FRONT + 0.42) => Array.from({ length: 9 }, (_, i) => { const a = lerp(a0, a1, i / 8); return [Math.cos(a) * r, ARCH.spring + Math.sin(a) * r * 0.98 + 0.05 * Math.sin(i * 2), z]; });
  w.climb(31, crown(2.12, 0.12, Math.PI - 0.12), face, { size: 0.18, every: 0.008, spread: 0.26, color: vine });
  w.climb(32, [[-2.05, STEP, FRONT + 0.42], [-2.2, 0.5, FRONT + 0.4], [-2.02, 1.4, FRONT + 0.42], [-2.2, 2.3, FRONT + 0.4], [-1.75, 2.95, FRONT + 0.42]], face, { size: 0.19, every: 0.009, spread: 0.3, color: vine });
  w.climb(33, [[2.05, STEP, FRONT + 0.42], [2.2, 0.5, FRONT + 0.4], [2.02, 1.4, FRONT + 0.42], [2.2, 2.3, FRONT + 0.4], [1.75, 2.95, FRONT + 0.42]], face, { size: 0.19, every: 0.009, spread: 0.3, color: vine });
  for (const [i, a, b] of [[34, -8.6, -2.1], [35, 2.1, 8.6]]) w.climb(i, Array.from({ length: 10 }, (_, j) => [lerp(a, b, j / 9), 2.5 + 0.12 * Math.sin(j * 2 + i), FRONT + 0.2]), up, { size: 0.2, every: 0.01, spread: 0.36, color: vine });
  w.climb(36, Array.from({ length: 9 }, (_, j) => [lerp(-2.0, 2.0, j / 8), 3.2 + 0.1 * Math.sin(j * 2), FRONT + 0.25]), up, { size: 0.2, every: 0.007, spread: 0.34, color: vine });
  for (const [i, x, l] of [[41, -5.6, 1.8], [42, 3.1, 1.4], [43, 5.4, 2.0], [44, -2.6, 1.2]]) w.climb(i, [[x, 2.5, FRONT + 0.32], [x + 0.1, 2.5 - l * 0.5, FRONT + 0.34], [x - 0.06, 2.5 - l, FRONT + 0.33]], face, { size: 0.15, every: 0.014, spread: 0.2, color: vine });
  for (const [i, x, l] of [[45, -1.82, 0.9], [46, -0.95, 0.5], [47, 1.2, 0.6], [48, 1.82, 1.1]]) w.climb(i, [[x, TOP + 0.05, BACK + 0.1], [x + 0.04, TOP - l * 0.5, BACK + 0.12], [x - 0.02, TOP - l, BACK + 0.11]], () => V(0, 0.2, 1), { size: 0.1, every: 0.016, spread: 0.12, color: '#6d8a3c' });
  const r = rng(27), hang = [];
  for (let i = 0; i < 17; i++) { const a = lerp(0.12, Math.PI - 0.12, i / 16) + r.in(-0.05, 0.05), x = Math.cos(a) * 2.1, y = ARCH.spring + Math.sin(a) * 1.95; if (Math.abs(x) < 1.2) continue; hang.push([x, y + 0.1, FRONT + 0.6 + r() * 0.1, r.in(0.35, 0.6) + Math.abs(x) * 0.24]); }
  for (let i = 0; i < 12; i++) hang.push([2.4 + i * 0.42 + r.in(-0.1, 0.1), 2.6, FRONT + 0.45, r.in(0.5, 1.1)], i < 5 ? [-2.3 - i * 0.28, 2.6, FRONT + 0.45, r.in(0.4, 0.8)] : [-5.2 - (i - 5) * 0.4, 2.6, FRONT + 0.45, r.in(0.4, 0.9)]);
  w.wisteria(hang);
  const heads = []; for (let i = 0; i < 46; i++) { const s = r() < 0.5 ? -1 : 1, y = r.in(-0.1, 3.0); heads.push([s * (2.1 + r.in(-0.2, 0.3)), y, FRONT + 0.6 + r.in(0, 0.08), r.in(0.15, 0.24), [r.in(-0.4, 0.4), r.in(0, 0.5), 1]]); }
  for (let i = 0; i < 22; i++) { const a = r.in(0.2, Math.PI - 0.2); heads.push([Math.cos(a) * 2.15, ARCH.spring + Math.sin(a) * 2.0, FRONT + 0.56, r.in(0.14, 0.22), [r.in(-0.4, 0.4), 0.4, 1]]); }
  w.blooms(heads, 'clematis');
  w.blooms(Array.from({ length: 12 }, () => [-1.12 + r.in(-0.2, 0.2), DESK + r.in(0.4, 0.72), -1.62 + r.in(-0.1, 0.16), r.in(0.12, 0.17), [r.in(-0.5, 0.5), 0.4, 1]]), 'clematis');

  // ---- the garden outside, before and behind ------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const bough = leaf('spray', '#7f8f4c', { glow: 1.1 }), dusk = leaf('spray', '#5e6a62', { glow: 0.9 }), plum = leaf('spray', '#6f6488', { glow: 0.9 });
  w.oldTree(61, [[-4.5, STEP - 0.2, 5.0], [-4.35, 1.0, 4.9], [-3.8, 2.6, 4.7], [-2.6, 3.9, 4.6], [-0.8, 4.5, 4.5], [1.4, 4.6, 4.4]], [0.68, 0.52, 0.4, 0.26, 0.13, 0.03], { leaves: bough, size: 0.3, roots: 9, moss: 0.8, color: '#cbb9b0', limbs: [[0.4, [-1.4, 1.8, 0.2], 0.2]], clumps: [[-4.8, 5.0, 4.7, 1.5, 170], [-2.8, 4.8, 4.5, 1.0, 100], [-0.8, 4.9, 4.4, 0.9, 80], [1.1, 4.8, 4.3, 0.8, 60]] });
  w.oldTree(62, [[-4.9, STEP - 0.1, -8.6], [-4.7, 0.9, -8.5], [-4.2, 2.2, -8.3], [-3.2, 3.1, -8.0], [-1.9, 3.6, -7.8]], [0.5, 0.4, 0.3, 0.18, 0.04], { leaves: bough, size: 0.34, roots: 7, moss: 0.6, color: '#b9a8a8', limbs: [[0.45, [-1.3, 1.5, 0.2], 0.16], [0.6, [0.2, 1.2, -0.6], 0.1]], clumps: [[-5.5, 3.9, -8.2, 1.3, 130], [-3.8, 4.1, -8.3, 1.2, 130], [-2.2, 3.9, -7.9, 0.9, 80]] });
  w.woods({ seed: 66, count: 42, tries: 2600, from: 9, to: 30, apart: 2.4, avoid: (x, z) => (z < 1 && Math.abs(x + z * 0.02) < 7.5 + Math.max(0, -z - 9) * 0.3) || (z > 1.6 && Math.abs(x) < 5.5) || Math.abs(z - FRONT) < 2.2, mix: [['oak', bough, 2], ['oak', dusk, 3], ['young', plum, 2]] });
  const POOL = w.water(new THREE.Shape(Array.from({ length: 80 }, (_, i) => { const a = (i / 80) * TAU, c = Math.cos(a), s = Math.sin(a), k = 1.16 / pond(POND.x + c * POND.rx, POND.z + s * POND.rz); return new THREE.Vector2(POND.x + c * POND.rx * k, -(POND.z + s * POND.rz * k)); })), { y: POND.y, deep: '#1d2746', shallow: '#4a5474', mirror: 0.95, chop: calm ? 0.08 : 0.14, tint: '#f2e6f6', murk: 0.3, res: 0.5 });
  const rim = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + r.in(-0.08, 0.08), c = Math.cos(a), s = Math.sin(a), k = 1.1 / pond(POND.x + c * POND.rx, POND.z + s * POND.rz); rim.push([POND.x + c * POND.rx * k, POND.z + s * POND.rz * k, r.in(0.16, 0.3), i * 3 + 1]); } w.rocks(rim, { tone: '#b9adb6', moss: 0.4 });
  // the terrace across the water, with its columns
  const T = V(4.9, 1.0, -14.2), TR = 2.5; add(cut(w.wall({ from: -Math.PI, to: Math.PI, y0: -1.4, y1: T.y, row: 0.3, long: 0.6, deep: 0.5, radius: TR, seed: 81, color: '#8d8088', moss: 0.6 })), stone, { at: [T.x, 0, T.z] });
  add(new THREE.CylinderGeometry(TR + 0.3, TR + 0.34, 0.14, 48), w.once('pale', () => std({ color: '#8f8494', roughness: 0.95 })), { at: [T.x, T.y + 0.05, T.z] });
  const pale = [], col = [[0.15, 0], [0.15, 0.07], [0.11, 0.1], [0.1, 1.1], [0.085, 2.0], [0.13, 2.08], [0.14, 2.16]]; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; pale.push(turned(col, 18).translate(Math.sin(a) * 2.05, 0.1, Math.cos(a) * 2.05).toNonIndexed()); } pale.push(new THREE.TorusGeometry(2.05, 0.12, 10, 60).rotateX(Math.PI / 2).translate(0, 2.34, 0).toNonIndexed()); const knob = [[0.04, 0], [0.06, 0.12], [0.03, 0.24], [0.05, 0.36]]; for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU; if (Math.abs(a - 5.1) < 0.25) continue; pale.push(turned(knob, 10).translate(Math.sin(a) * 2.6, 0.12, Math.cos(a) * 2.6).toNonIndexed()); } pale.push(new THREE.TorusGeometry(2.6, 0.05, 8, 70).rotateX(Math.PI / 2).translate(0, 0.52, 0).toNonIndexed());
  add(w.join(pale), w.once('pale', () => std({ color: '#8f8494' })), { at: [T.x, T.y, T.z] });
  w.climb(71, Array.from({ length: 14 }, (_, i) => { const a = -1.9 + i * 0.3; return [T.x + Math.sin(a) * 2.1, T.y + 2.46, T.z + Math.cos(a) * 2.1]; }), (p) => V(p.x - T.x, 1.4, p.z - T.z).normalize(), { size: 0.26, every: 0.012, spread: 0.34, color: '#6f7f52' });
  for (let i = 0; i < 8; i++) add(cut(w.block(0.9, 0.17, 0.4, 160 + i, { color: '#a99ba0', moss: 0.3 })), stone, { at: [T.x - 2.55 - i * 0.1, T.y - 0.05 - i * 0.2, T.z + 1.2 + i * 0.33], turn: [0, 0.35, 0] });
  for (const [x, z] of [[-2.1, 4.4], [2.0, 5.2]]) w.crook(x, z, 1.35, { side: x < 0 ? 1 : -1 });
  const far = [[-2.9, -5.2, 1], [-3.9, -11.4, 1], [2.9, -11.9, 1]].map(([x, z, s]) => w.lantern([x, w.ground(x, z) + 0.02, z], { scale: 1.3 * s, strength: 1.4, reach: 4 }));
  w.lantern([-3.1, 2.3, -7.9], { scale: 1.3, hang: 0.9, strength: 1.6, reach: 4 });
  const over = w.lantern([0, 2.46, 0.95], { scale: 1.25, hang: 0.5, strength: 4.2, reach: 6 });
  w.flags([-2, 2.6, 4.2, 16], (x, z, j) => w.pathDistance(x, z) < 0.76 + j * 0.3, { step: 0.72, size: [0.34, 0.45], seed: 62, tone: '#cfc0c6' });
  w.flags([-6, -0.6, -12, -3.4], (x, z, j) => w.pathDistance(x, z) < 0.6 + j * 0.2 && pond(x, z) > 1.25, { step: 0.64, size: [0.28, 0.38], seed: 63, tone: '#cfc0c6' });
  w.rocks([[-2.5, 6.6, 0.55, 3], [2.7, 6.9, 0.55, 5], [-2.0, 3.6, 0.3, 7], [2.2, 3.9, 0.32, 9], [-3.2, 8.4, 0.6, 11], [3.4, 8.9, 0.6, 13], [-1.9, 9.6, 0.3, 15], [2.0, 10.6, 0.3, 17]], { tone: '#d3c2c6', moss: 0.8 });
  w.ferns([[-2.3, 5.4, 0.6], [2.5, 5.9, 0.75], [1.9, 4.3, 0.5], [-1.9, 7.6, 0.6], [2.2, 8.2, 0.7], [-2.5, 10.4, 0.7], [2.7, 11.0, 0.7], [-3.1, 3.2, 0.6], [3.2, 3.3, 0.6]], '#8f9f48');
  w.spires([[-2.7, 3.1, 1.1, 'lupin', 7], [-5.4, 3.0, 1.1, 'lupin', 6], [3.9, 3.4, 1.1, 'lupin', 8], [3.2, 5.0, 0.9, 'lupin', 6], [-3.4, 6.6, 0.8, 'lupin', 5], [-2.6, -6.0, 0.8, 'lupin', 6], [4.3, -7.4, 0.8, 'lupin', 7], [4.9, -9.6, 0.8, 'lupin', 6]], '#76884a');
  w.beds([[-1.6, 5.2, 'white'], [1.6, 5.6, 'white'], [-1.5, 6.6, 'violet'], [1.5, 7.2, 'lilac'], [-1.6, 8.4, 'white'], [1.6, 9.2, 'white'], [-1.5, 10.4, 'lilac'], [1.7, 11.4, 'violet'], [-2.6, 4.2, 'violet'], [2.7, 4.4, 'lilac'], [-1.9, -4.6, 'white'], [-2.4, -6.6, 'white'], [-3.4, -7.2, 'lilac'], [2.6, -5.4, 'white'], [3.4, -6.2, 'lilac'], [1.4, -5.0, 'white'], [-0.2, -5.0, 'lilac']], '#7f9446');
  // hydrangeas
  const full = { white: [], lilac: [] }, balls = [[-2.6, 5.9, 0.62, 0.22], [-2.25, 6.15, 0.46, 0.2, 1], [-2.95, 6.2, 0.5, 0.22], [-2.55, 6.5, 0.74, 0.21, 1], [-3.2, 5.6, 0.8, 0.2]];
  for (const [x, z, y, s, blue] of balls) {
    // (each head is full: its own soft shade fills it from within, behind the petals)
    add(new THREE.SphereGeometry(s * 0.95, 18, 12).scale(1, 0.8, 1), std({ color: blue ? '#9c84c4' : '#c3b2cf' }), { at: [x, STEP + y, z] });
    for (let i = 0; i < 110; i++) { const a = r() * TAU, e = Math.acos(1 - r() * 1.7), d = V(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)); full[blue ? 'lilac' : 'white'].push([x + d.x * s, STEP + y + d.y * s * 0.8, z + d.z * s, r.in(0.055, 0.08), d.toArray()]); }
  }
  w.blooms(full.white, 'white'); w.blooms(full.lilac, 'lilac');
  w.grass({ count: 8000, reach: 14, from: 3.6, color: '#72873c', gap: 0.5, size: [0.08, 0.2] });
  w.sky({ top: '#3f3480', mid: '#8a5cb0', low: '#e59ab0', ground: '#3e3656', clouds: '#f0a3b4', cloudAmount: 0.56, sun: SUN, sunColor: '#8a4a3c', stars: 0.25 });
  w.hills([[70, 13, '#7f68a4', 3, -2, 0.2], [52, 10, '#5d4f86', 7, -2, 0.4], [38, 7, '#403c62', 11, -2, 1]], { sun: SUN, light: '#ffb7a8' });
  for (const [k, x, z, s, n] of [['oak', -8.4, -14, 1, 1], ['oak', -6.2, -17, 1.1, 2], ['young', -3.4, -16.4, 1, 3], ['oak', -0.6, -19, 1, 4], ['young', 1.6, -16.8, 0.9, 5], ['oak', 9.2, -17, 1.1, 6], ['young', 8.4, -12.4, 1, 7], ['oak', 9.0, -8.4, 0.9, 8], ['young', 6.6, -5.2, 0.8, 9], ['oak', -8.0, -6.4, 1, 10]]) w.tree(k, x, z, { leaves: n % 3 ? bough : plum, scale: s, seed: n * 7 });
  for (const [x, z, s, n] of [[-2.2, -13.0, 1, 1], [-0.4, -13.4, 0.8, 2], [1.4, -13.2, 0.9, 3], [2.4, -14.6, 1, 4], [-5.0, -12.6, 1.1, 5], [7.8, -14.0, 1.1, 6], [5.6, -10.4, 0.8, 7], [5.4, -7.4, 0.7, 8], [-4.2, -13.8, 1, 9], [-6.6, -10.4, 1, 10]]) w.tree('bush', x, z, { leaves: n % 2 ? bough : dusk, scale: s, seed: n * 5 });
  w.beds([[-1.9, -12.2, 'white', { count: 22, spread: 0.6 }], [0.2, -12.4, 'lilac', { count: 22, spread: 0.6 }], [2.2, -12.3, 'white', { count: 22, spread: 0.6 }], [-4.2, -10.4, 'white', { count: 22, spread: 0.6 }], [-4.4, -8.0, 'lilac', { count: 18, spread: 0.5 }], [4.7, -10.6, 'white', { count: 20, spread: 0.5 }], [4.9, -8.6, 'lilac', { count: 20, spread: 0.5 }], [-2.6, -5.6, 'white', { count: 18, spread: 0.5 }], [3.2, -6.4, 'white', { count: 18, spread: 0.5 }]], '#8a9d52');
  w.spires([[-3.2, -12.4, 1, 'lupin', 9], [1.0, -12.9, 1, 'lupin', 8], [5.0, -11.4, 1, 'lupin', 8], [-4.9, -9.4, 0.9, 'lupin', 8]], '#7c8f4e');
  w.grass({ count: 5200, reach: 15, from: 3.2, color: '#75894a', gap: 0.5, size: [0.1, 0.26], avoid: (x, z) => z > -2.6 || pond(x, z) < 1.16 });
  w.mist([[-1, 0.2, -13, 10], [5, 0.2, -11, 8], [-6, 0.4, -11, 8], [-5, 0.2, 8, 6], [5, 0.2, 8, 6]], '#c3a9cc', 0.17);

  // ---- light ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: [-6, 7, 8], color: '#ffbe98', strength: 3.6, reach: 8.5, at: [0, 0.3, 1.5], leaves: 0.55, open: 0.54 });
  w.soft({ sky: '#9a92d0', earth: '#5a4448', strength: 1.4, fill: '#f0d0e0', fillStrength: 1.2, from: [1, 4, 9] });
  w.petals([-6, 0.02, -13], [6, 4, 10], ['#d7b6f0', '#f4d4e8', '#fff0f4'], { count: 90, size: 0.06, fall: 0.22, light: '#ffe4e0', shade: '#8a7ab4' });
  w.butterflies([[-2.6, 0.9, 5.6], [1.9, 0.8, 6.4], [-3.4, 1, -6.4], [3.4, 1, -6]], ['#c7a4f4', '#ffd6a2', '#9ec2f2'], { size: 0.08, light: '#ffe6dc' });
  const reading = w.flame(V(0.1, 1.75, -0.55), { color: '#ffdcae', strength: 0.9, reach: 2.8, size: 0.1, halo: 0 });
  w.dust([[-3.4, 0.2, -6], [3.4, 2.6, 5]], { count: 90, color: '#ffdf9a', size: 0.02, reach: 0.4 });
  const ember = [[-0.55, -1.0], [BOOK.x + 0.78, -0.99]].map(([x, z]) => { const g = glow(V(x, DESK + 0.1, z), 0.5, '#ffd58c', 0); root.add(g); return g; }), lit = [0, 0];
  let on = -1, shine = 0, wantShine = 0;
  return {
    book, press, get page() { return page; },
    /** Turns to a page: -1 is the first spread, 0 to 6 the seven pages. */
    turnTo(i) { if (turning || queue.length) { queue.length = 0; queue.push(i); } else begin(i); },
    warm(i) { on = i; }, ribbon(v) { wantShine = v ? 1 : 0; },
    update(dt) {
      if (turning) { turning.k = Math.min(1, turning.k + dt / 1.1); bend(turning.on ? turning.k : 1 - turning.k); if (turning.k >= 1) { const { to } = turning; page = to; setPage(leftMat, picture(to)); setPage(rightMat, words(to)); leafA.visible = leafB.visible = false; faceB.map.dispose(); turning = null; if (queue.length) begin(queue.pop()); } }
      const k = calm ? 1 : Math.min(1, dt * 2.6); ember.forEach((g, i) => { lit[i] += ((on === i ? 1 : 0) - lit[i]) * k; g.material.opacity = lit[i] * 0.5; });
      shine += (wantShine - shine) * k; ribbon.material.emissiveIntensity = 0.35 + shine * 1.6;
      flame.bright = 1 + (on === 0 ? 0.35 : 0); orb.flame.bright = 1 + (on === 1 ? 0.35 : 0); over.flame.bright = 1; reading.bright = 1; far.forEach((l) => (l.flame.bright = 1));
      if (!calm && time.value > (POOL.next ?? 3)) { const q = rng(Math.floor(time.value * 90)); POOL.ripple(POND.x + q.in(-2, 2), POND.z + q.in(-1, 1.4), 0.4); POOL.next = time.value + q.in(4, 9); }
    },
  };
}

/** A list of kept things, newest first. */
function shelf(h, button, rows, none, first = 4) {
  const list = h('ul.kept'), more = button('Show more', () => { n += 10; fill(); }, 'quiet');
  let n = first;
  const fill = () => { list.replaceChildren(...rows.slice(0, n).map((x) => h('li', x.art ? h('div.pressed', { html: flowerArt(x.art) }) : null, h('time', x.when), h('b', x.href ? h('a', { href: x.href }, x.title) : x.title), x.note ? h('p', x.note) : null))); more.hidden = rows.length <= n; };
  fill();
  return rows.length ? [list, more] : [h('p.soft', none)];
}
const KINDS = [['rest', 'Rest'], ['tending', 'Daily tending'], ['reflection', 'Reflection'], ['insight', 'Insight'], ['dream', 'Dream']];
visit({
  id: 'atlas', name: 'Personal Atlas', short: 'the desk', painted: '../atlas.html', sit: 'Open the manuscript', hello: 'Your manuscript waits on the desk. Every page is optional.',
  lines: ['Lighting the lantern over the door', 'Finding the page where you left the ribbon'], background: '#6a5890', fog: ['#6c5b92', 0.017], exposure: 1.06, finish: { warmth: 0.05, saturation: 1.12 }, build,
  lumina: { at: [-1.5, null, -5.0], toward: [0.6, 3], sun: [-6, 7, 8], sunColor: '#ffc3a4', sky: '#a08fc0', lamp: [-0.6, 1.2, -3.6], lampColor: '#ffd3a0', lampStrength: 1.9 },
  roam: { from: [0.45, 8.8], face: [0, 0], at: [0, 2.4], reach: 7.4, eye: 2.4, light: 1.1 },
  views: {
    far: { at: [0.9, 1.0, 13.4], to: [0, 1.2, 1], wide: 58 }, path: { at: [0.5, 0.95, 9.9], to: [0, 1.15, 1], wide: 60 },
    seat: { at: [0.1, 1.5, -0.2], to: [0.1, 0.93, -1.6], wide: 78, tall: 0.6 }, book: { at: [0.1, 1.66, -0.56], to: [0.1, 0.78, -1.22], wide: 84 }, notes: { at: [-0.5, 1.36, -0.5], to: [-0.6, 0.77, -1.1], wide: 58 }, flower: { at: [0.82, 1.32, -0.5], to: [0.88, 0.77, -1.05], wide: 54 },
  },
  spots: ({ world, h, button, link, row, choices }) => [
    { id: 'book', label: 'Your manuscript', hint: 'Turn the seven pages', at: [0.1, 0.92, -1.4], hit: [0.1, 0.85, -1.25], size: [1.0, 0.12, 0.6], aura: 1.2, view: 'book', title: 'The living manuscript of you',
      open(body) {
        let i = Math.max(0, world.page);
        const name = h('h3', { 'aria-live': 'polite' }), box = h('div'), tabs = h('p.soft'), back = button('Page before', () => show(i - 1), 'quiet'), next = button('Turn the page', () => show(i + 1));
        const show = (k) => { i = (k + PAGES.length) % PAGES.length; const p = PAGES[i], walk = p.place && there(p.place[0]); world.turnTo(i); name.textContent = p.name; tabs.textContent = `Page ${i + 1} of ${PAGES.length}`; box.replaceChildren(h('p', p.words), ...shelf(h, button, p.kept(), p.none), row(walk ? link(p.place[1], walk, '') : null, link(...p.go))); };
        body.append(tabs, name, box, row(back, next), h('p.reader-note', 'Every part of you belongs here. Keep the moments you choose, without streaks or pressure. Your entries stay in this browser.'));
        show(i);
      } },
    { id: 'notes', label: 'Field notes', hint: 'Daily Tending', at: [-0.62, 0.84, -0.95], hit: [-0.58, 0.8, -1.0], size: [0.36, 0.08, 0.36], aura: 0.6, view: 'notes', title: 'Scribbled field notes',
      open(body) { world.warm(0); tending(body); return () => world.warm(-1); } },
    { id: 'flower', label: 'Pressed flower', hint: 'The Herbarium', at: [0.9, 0.84, -0.92], hit: [0.88, 0.8, -0.99], size: [0.3, 0.08, 0.32], aura: 0.6, color: '#e6c8ff', view: 'flower', title: 'Press a flower',
      open(body) {
        world.warm(1);
        const all = globalThis.GardenFlowers, box = h('div'), kept = h('div'), pick = h('select');
        let kind = 'rest';
        const list = () => kept.replaceChildren(h('h3', 'Pressed so far'), ...shelf(h, button, PAGES[4].kept(), 'Nothing yet, and that’s fine.', 3));
        const card = () => { box.replaceChildren(); world.press(pick.value); keepsake(box, { flower: pick.value, kind, kept: list }); };
        const fill = () => { pick.replaceChildren(...(all?.forMoment(kind) ?? []).map((f) => h('option', { value: f.id }, `${f.name} · ${f.moment}`))); card(); };
        pick.onchange = card;
        body.append(h('p', 'For a milestone, a small moment, or a day spent resting.'));
        if (!all) { body.append(row(link('Open the Herbarium', '../explore.html?from=atlas#flowers'))); return () => world.warm(-1); }
        body.append(choices('What is it for', KINDS, (k) => { kind = k; fill(); }, kind), h('label.field', 'Choose a flower', pick), box, kept);
        fill();
        list();
        return () => world.warm(-1);
      } },
    { id: 'ribbon', label: 'Emerald ribbon', hint: 'The latest you kept', at: [0.15, 0.82, -0.82], hit: [0.14, 0.79, -0.82], size: [0.14, 0.06, 0.26], aura: 0.5, color: '#9df0c4', view: 'book', title: 'Where you left the ribbon',
      open(body) {
        world.ribbon(true);
        const rows = PAGES.flatMap((p) => (p.id === 'character' || p.id === 'plot' ? [] : p.kept().filter((x) => x.date).map((x) => ({ ...x, when: `${p.name} · ${nice(x.date)}` })))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
        body.append(h('p', 'The latest things you kept, from every page.'), ...shelf(h, button, rows, 'Nothing kept yet. Keep only what you want to find again.', 6), row(link('Open the painted Atlas', '../atlas.html')));
        return () => world.ribbon(false);
      } },
  ],
});
