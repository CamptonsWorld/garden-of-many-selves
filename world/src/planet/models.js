// Everything that stands, walks or floats on the planet, cube by cube. Shapes and colours follow the team's own concepts for small worlds.
import { Cubes } from './cubes.js';
import { noise } from '../places/kit.js';

const pick = (r, list) => list[Math.floor(r() * list.length)];

/** A round-headed tree. */
function tree(seed, leaves, { trunk = '#5d4436', high = 7, wide = 4.6, lamps = '' } = {}) {
  const t = new Cubes(seed), r = t.r, lean = (r() - 0.5) * 0.3;
  for (let y = 0; y < high; y++) { const x = Math.round(y * lean); t.box(x, y, 0, x + 1, y, 1, r() < 0.3 ? '#6e5342' : trunk); if (y === 0) t.put(-1, 0, 0, trunk).put(2, 0, 1, trunk).put(0, 0, -1, trunk).put(1, 0, 2, trunk); }
  const top = high + 1, cx = Math.round(high * lean), leaf = (x, y, z) => { const up = (y - top) / wide; return lamps && r() < 0.03 && up < 0.3 ? [lamps, 0.95] : up > 0.35 ? pick(r, leaves[0]) : up > -0.35 ? pick(r, leaves[1]) : pick(r, leaves[2]); };
  t.ball(cx, top, 0, wide, wide * 0.72, wide, leaf);
  t.ball(cx + 2, top + 2, 2, wide * 0.72, wide * 0.6, wide * 0.72, leaf);
  t.ball(cx - 2.5, top + 1, -1.5, wide * 0.66, wide * 0.52, wide * 0.66, leaf);
  return t.shape(0.34);
}
function pine(seed) {
  const t = new Cubes(seed), r = t.r;
  t.box(0, 0, 0, 0, 3, 0, '#4d3a33');
  for (let y = 2, w = 4; w > 0; w--) for (let k = 0; k < (w > 2 ? 3 : 4); k++, y++) { const a = w - k * 0.6; for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if (Math.hypot(x, z) <= a + 0.2) t.put(x, y, z, pick(r, k ? ['#1f5d58', '#26706a'] : ['#2b8076', '#338f80'])); }
  return t.shape(0.34);
}
/** A glowing cap on a pale stem, the night side's trees. */
function cap(seed, over, under, rim) {
  const t = new Cubes(seed), r = t.r, high = 8 + Math.floor(r() * 5), w = 5.5;
  for (let y = 0; y < high; y++) t.put(0, y, 0, '#b9a8dc').put(1, y, 0, '#a796d0').put(0, y, 1, '#a796d0').put(1, y, 1, '#8f80bb');
  t.ball(0.5, high, 0.5, w, 2.6, w, (x, y, z, d) => (y < high ? null : d > 0.9 && y === high ? [rim, 0.95] : r() < 0.06 ? [rim, 0.9] : pick(r, over)), { hollow: false, rough: 0.05 });
  for (let x = -5; x <= 6; x++) for (let z = -5; z <= 6; z++) { const d = Math.hypot(x - 0.5, z - 0.5); if (d < w - 0.6 && d > 1.2 && t.has(x, high, z)) t.put(x, high - 1, z, under, 0.66 + 0.2 * (Math.floor(d) % 2)); }
  return t.shape(0.34);
}
function crystal(seed) {
  const t = new Cubes(seed), c = ['#7fd8ff', '#a58cff', '#e59bff'];
  for (const [x, z, h, k] of [[0, 0, 9, 1], [2, 1, 6, 2], [-2, 1, 5, 0], [1, -2, 7, 0], [-1, -2, 3, 2]]) for (let y = 0; y < h; y++) { t.put(x, y, z, c[k], 0.6 + 0.35 * (y / h)); if (y < h * 0.6) t.put(x + 1, y, z, c[k], 0.58); if (y < h * 0.4) t.put(x, y, z + 1, c[k], 0.56); }
  return t.shape(0.3);
}
/** A small house with stacked, turned-up roofs and lit windows. */
function house(seed, [dark, main, edge]) {
  const t = new Cubes(seed), wood = ['#6b4a3c', '#7c5846'], wall = ['#d9c2a0', '#cdb491'], lit = '#ffc765';
  const room = (w, y0, h, doors) => {
    t.box(-w, y0, -w, w, y0 + h - 1, w, (x, y, z) => (Math.abs(x) === w && Math.abs(z) === w ? pick(t.r, wood) : pick(t.r, wall)));
    for (const s of [-1, 1]) for (let y = y0 + 1; y <= y0 + Math.min(3, h - 1); y++) for (const k of w > 3 ? [-2, 2] : [0]) { t.put(s * w, y, k, lit, 0.97).put(k, y, s * w, lit, 0.97); if (w > 3) t.put(s * w, y, k + 1 * Math.sign(k || 1), lit, 0.93).put(k + Math.sign(k || 1), y, s * w, lit, 0.93); }
    if (doors) t.box(-1, y0, w, 1, y0 + 3, w, '#4a2f2a');
  };
  const roof = (w, y0) => { for (let k = 0; k < 4; k++) { const a = w - k; for (let x = -a; x <= a; x++) for (let z = -a; z <= a; z++) { const rim = Math.max(Math.abs(x), Math.abs(z)) === a; if (k < 3 && !rim && Math.max(Math.abs(x), Math.abs(z)) < a - 1) continue; t.put(x, y0 + k, z, rim && k === 0 ? edge : (x + z + k) & 1 ? main : dark); } if (k === 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.put(sx * (a + 1), y0 + 1, sz * (a + 1), edge).put(sx * a, y0 + 1, sz * a, edge); } };
  t.box(-5, 0, -5, 5, 0, 5, () => pick(t.r, ['#8a8398', '#77718a'])); t.box(-1, 0, 6, 1, 0, 6, '#8a8398');
  room(4, 1, 5, true); roof(6, 6); room(2, 9, 3); roof(4, 12); t.box(0, 15, 0, 0, 17, 0, edge); t.put(0, 18, 0, lit, 0.97);
  for (const x of [-3, 3]) t.put(x, 5, 6, '#d2453c').put(x, 4, 6, '#ffb04a', 0.97);
  return t.shape(0.34);
}
/** The great lantern tree. Its trunk is hollow, with a door toward +z: inside is TREE.room metres from the middle to the wall. */
export const TREE = { size: 0.4, wall: 3.5, room: 2.5, door: 0.95, tall: 15 };
function greatTree() {
  const t = new Cubes(7), r = t.r, bark = ['#8a6257', '#9a6f5e', '#7a5552', '#a67a64'], H = 27;
  for (let y = 0; y < H; y++) {
    const wide = 7.2 + 3.4 * Math.exp(-y / 2.6) + (y > H - 8 ? (y - H + 8) * 0.55 : 0), room = y < 11 ? 6.2 : 0;
    for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) {
      const d = Math.hypot(x, z), a = Math.atan2(z, x), w = wide + 0.9 * Math.sin(a * 5 + y * 0.12) * (1 + 2 * Math.exp(-y / 2));
      if (d > w || d < Math.min(room || 99, w - 2)) continue;
      if (z > 0 && Math.abs(x) <= 2 && y < 7 - (Math.abs(x) === 2 ? 1 : 0)) continue;            // the door
      const turn = ((a / (Math.PI * 2)) * 13 + y * 0.62) % 13, spiral = d > w - 1.1 && (turn + 13) % 13 < 1.15 && y > 1;
      t.put(x, y, z, spiral ? '#ffd277' : pick(r, bark), spiral ? 0.96 : 0);
    }
  }
  for (let y = 0; y < 7; y++) for (const x of [-3, 3]) for (let z = 7; z <= 9; z++) if (t.has(x, y, z)) t.put(x, y, z, '#ffd277', 0.93);
  for (const [x, y] of [[-4, 13], [4, 16], [0, 20], [-3, 23]]) for (let z = 13; z > 3; z--) if (t.has(x, y, z)) { t.box(x - 1, y - 1, z, x + 1, y + 2, z, '#5a4048').box(x, y, z, x, y + 1, z, '#ffd277', 0.96); break; }
  // the crown: wide shelves of leaves, mint light caught under each
  const over = ['#1f4f72', '#28638a', '#2f7690', '#256a6e', '#1b4264'], shelf = (cx, cy, cz, w, h) => {
    for (let x = Math.floor(-w); x <= w; x++) for (let z = Math.floor(-w); z <= w; z++) {
      const d = Math.hypot(x, z) / w; if (d > 1 - r() * 0.06) continue;
      const topY = Math.round(h * Math.sqrt(1 - d * d)), low = Math.round(-h * 0.28 * Math.sqrt(1 - d * d));
      for (let y = low; y <= topY; y++) {
        if (y > low + 1 && y < topY - 1 && d < 0.9) continue;
        const bottom = y <= low, ring = Math.floor(d * w) % 3 === 0, star = !bottom && r() < 0.045;
        t.put(cx + x, cy + y, cz + z, bottom ? (ring ? '#a9ffd0' : '#3fae8d') : star ? '#fff0b0' : pick(r, y > topY - 2 && r() < 0.5 ? ['#3a8fa6', '#47a59b'] : over), bottom ? (ring ? 0.84 : 0.6) : star ? 0.97 : 0);
      }
    }
  };
  shelf(0, 31, 0, 17, 9); shelf(13, 27, 5, 10, 5); shelf(-13, 28, 3, 11, 6); shelf(3, 27, -13, 10, 5); shelf(-4, 29, 12, 9, 5); shelf(1, 39, -1, 10, 6);
  for (const [x, z] of [[9, 9], [-10, 8], [12, -4], [-9, -9], [0, 14], [-15, -1], [5, -14]]) { const y = 25, l = 3 + Math.floor(r() * 4); for (let k = 0; k < l; k++) t.put(x, y - k, z, '#4a3a4e'); t.box(x, y - l - 1, z, x, y - l, z, '#ffc765', 0.97); }
  return t.shape(TREE.size);
}
function lamp() {
  const t = new Cubes(3);
  t.box(-1, 0, -1, 1, 0, 1, '#6a647c').box(0, 1, 0, 0, 9, 0, '#4b4560').box(-1, 10, -1, 1, 12, 1, '#ffcf7d', 0.98).box(-2, 13, -2, 2, 13, 2, '#4b4560').box(-1, 14, -1, 1, 14, 1, '#4b4560');
  return t.shape(0.125);
}
const TUFT = { tuft: ['#5f9f45', '#4c8a44', '#79b850'], daisy: ['#4c8a44', '#fff2d2', '#ffc44d'], bell: ['#4c8a44', '#c77bff', '#ff8ac4'], bud: ['#2f6f74', '#7ff0ff', '#9f8bff'] };
function tuft(kind, seed) {
  const t = new Cubes(seed), r = t.r, c = TUFT[kind];
  for (const [x, z] of [[0, 0], [2, 1], [-2, 1], [1, -2], [-1, -1]]) { const h = 2 + Math.floor(r() * 3); for (let y = 0; y < h; y++) t.put(x, y, z, kind === 'tuft' ? pick(r, c) : c[0]); if (kind !== 'tuft' && (r() < 0.75 || !x)) t.put(x, h, z, c[1 + Math.floor(r() * 2)], kind === 'bud' ? 0.95 : 0); }
  return t.shape(0.085);
}
/** A small lantern-headed person in a cloak. */
function person(seed, cloak, glow) {
  const t = new Cubes(seed);
  for (let y = 0; y < 7; y++) { const w = y < 2 ? 3 : y < 5 ? 2 : 1; t.box(-w, y, -w, w, y, w, () => pick(t.r, cloak)); }
  t.box(-2, 7, -2, 2, 7, 2, '#3a3048').box(-1, 8, -1, 1, 10, 1, glow, 0.96).box(-2, 11, -2, 2, 11, 2, '#3a3048').box(-1, 12, -1, 1, 12, 1, '#3a3048').put(0, 13, 0, '#3a3048');
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let y = 8; y < 11; y++) t.put(x, y, z, '#3a3048');
  return t.shape(0.072);
}
/** The gentle giant that carries a garden. Its legs are made apart, so they can walk. */
function giant() {
  const t = new Cubes(11), r = t.r, hide = ['#8f86b8', '#a097c8', '#7d74a6'];
  t.ball(0, 7, 0, 5, 4.4, 8, () => pick(r, hide), { rough: 0.05 });
  t.ball(0, 10, 9, 2.4, 3, 2.6, () => pick(r, hide), { rough: 0.02 }); t.ball(0, 12, 12, 2.3, 2.2, 3, () => pick(r, hide), { rough: 0.02 });
  for (const s of [-1, 1]) { t.put(s * 2, 13, 12, '#ffe6a8', 0.95); for (let k = 0; k < 4; k++) t.put(s * (2 + k), 14 + (k >> 1), 11, '#e9dcc0'); }
  for (let x = -4; x <= 4; x++) for (let z = -7; z <= 7; z++) if (Math.hypot(x / 4.2, z / 7.2) < 1) { let y = 14; while (y > 4 && !t.has(x, y, z)) y--; t.put(x, y, z, pick(r, ['#5f9f45', '#4c8a44', '#79b850'])); if (r() < 0.22) t.put(x, y + 1, z, pick(r, ['#ff9ccb', '#fff2d2', '#c77bff'])); }
  t.box(0, 11, -2, 0, 15, -2, '#5d4436'); t.ball(0, 17, -2, 3.6, 2.6, 3.6, () => pick(r, ['#ff9ccb', '#ffb9dc', '#f07fb4'])); t.box(0, 12, 3, 0, 13, 3, '#4b4560').put(0, 14, 3, '#ffcf7d', 0.98);
  return t.shape(0.26, { floor: true });
}
function giantLeg() { const t = new Cubes(12); t.box(-1, 0, -1, 1, 5, 1, () => pick(t.r, ['#7d74a6', '#8f86b8'])).box(-1, 0, -1, 1, 0, 2, '#5f577f'); return t.shape(0.26); }
function balloon(seed, a, b) {
  const t = new Cubes(seed);
  t.ball(0, 12, 0, 6, 7, 6, (x, y, z) => { const k = Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * 10) % 2; return [k ? a : b, 0.56]; }, { rough: 0 });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.box(x, 2, z, x, 5, z, '#6b4a3c');
  t.box(-1, 0, -1, 1, 1, 1, '#8a6048').put(0, 3, 0, '#ffd277', 0.98);
  return t.shape(0.34, { floor: true });
}
/** The little ship you came in: a winged scout, without anything to harm with. */
function ship() {
  const t = new Cubes(21), r = t.r, hull = ['#b9b4c8', '#a49fb6', '#c9c4d6'], dark = '#4a4660';
  for (let z = -9; z <= 12; z++) { const w = z > 4 ? Math.max(0, Math.round(3 - (z - 4) * 0.38)) : 3, h = z > 4 ? Math.max(0, Math.round(2 - (z - 4) * 0.22)) : 2; for (let x = -w; x <= w; x++) for (let y = -h; y <= h; y++) if (Math.abs(x) + Math.abs(y) <= w + h - 1 || w + h < 2) t.put(x, 6 + y, z, Math.abs(x) === w || r() < 0.08 ? dark : pick(r, hull)); }
  t.box(-1, 9, -1, 1, 9, 4, '#8fe6ff', 0.8).box(-1, 8, 5, 1, 8, 6, '#8fe6ff', 0.75);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 11; k++) for (let z = -8 + Math.floor(k * 0.25); z <= 1 - Math.floor(k * 0.7); z++) t.put(s * (4 + k), 6 + Math.floor(k / 4), z, k > 9 || z === 1 - Math.floor(k * 0.7) ? '#6b5cff' : pick(r, hull));
    for (let y = 9; y < 14; y++) for (let z = -9; z <= -4 - (y - 9); z++) t.put(s * 3, y, z, y === 13 ? '#6b5cff' : pick(r, hull));
    t.box(s * 2 - 1, 5, -11, s * 2 + 1, 7, -10, dark).box(s * 2, 6, -12, s * 2, 6, -12, '#c48bff', 0.95);
    t.box(s * 5, 0, -5, s * 5, 5, -5, dark).box(s * 5 - 1, 0, -6, s * 5 + 1, 0, -4, dark);
  }
  t.box(0, 0, 6, 0, 4, 6, dark).box(-1, 0, 5, 1, 0, 7, dark);
  return t.shape(0.27, { floor: true });
}
/** A flat stone to sit on, with a cushion. */
function seat() { const t = new Cubes(31); t.ball(0, 0, 0, 5.4, 2.2, 5.4, (x, y) => (y < 0 ? null : pick(t.r, ['#8a8398', '#9b94ab', '#77718a'])), { hollow: false, rough: 0.03 }); for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) < 3.4) t.put(x, 2, z, Math.hypot(x, z) > 2.5 ? '#ffc765' : '#7a4fc4'); return t.shape(0.15); }
function bell() { const t = new Cubes(33), gold = ['#ffd98a', '#f4c063', '#ffe9b4']; for (let y = 0; y < 9; y++) { const w = y < 1 ? 4.4 : y < 3 ? 3.5 : y < 6 ? 2.9 : 1.9 - (y - 6) * 0.5; for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { const d = Math.hypot(x, z); if (d <= w && (d > w - 1.3 || y > 6)) t.put(x, y, z, pick(t.r, gold), 0.68); } } t.put(0, -1, 0, '#fff4cf', 0.98).put(0, 0, 0, '#fff4cf', 0.98); for (let y = 9; y < 13; y++) t.put(0, y, 0, '#4b4560'); return t.shape(0.15, { floor: true }); }

export const MODELS = {
  green: () => tree(1, [['#8ccc4e', '#a0d95c'], ['#5fa63f', '#6fb448'], ['#3c7c3a', '#468a3e']]),
  amber: () => tree(2, [['#ffb347', '#ffc868'], ['#ee8b34', '#f09c3e'], ['#b85c34', '#c96a36']], { high: 6 }),
  pink: () => tree(5, [['#ffd0e6', '#ffdff0'], ['#ff9ccb', '#f9b0d6'], ['#cf6fae', '#d981ba']], { high: 7, wide: 4.9 }),
  violet: () => tree(6, [['#b79cff', '#c6b0ff'], ['#8765e0', '#9776ea'], ['#5b43ad', '#6a50bd']], { high: 8, lamps: '#ffd277' }),
  pine: () => pine(4),
  capA: () => cap(8, ['#3fa9e0', '#5cc2f0', '#3590cc'], '#8ff4ff', '#c8fbff'),
  capB: () => cap(9, ['#c766e8', '#da85f4', '#ac50d0'], '#ffb0f4', '#ffe0fb'),
  capC: () => cap(10, ['#4b5fe0', '#6478f0', '#3d4cc4'], '#a9b6ff', '#dfe4ff'),
  crystal: () => crystal(13),
  house0: () => house(14, ['#1f6c70', '#2b8a8a', '#ffc765']), house1: () => house(15, ['#b5532e', '#d36c38', '#ffe0a0']), house2: () => house(16, ['#54419a', '#6c55b8', '#ffc765']),
  greatTree, lamp, giant, giantLeg, ship, seat, bell,
  tuft: () => tuft('tuft', 17), daisy: () => tuft('daisy', 18), bell1: () => tuft('bell', 19), bud: () => tuft('bud', 20),
  person0: () => person(22, ['#a8443c', '#bb5346'], '#ffd58a'), person1: () => person(23, ['#2f7f86', '#3a949a'], '#c9fff0'), person2: () => person(24, ['#6248b4', '#7459c8'], '#ffc0e4'),
  balloon0: () => balloon(25, '#e9524a', '#fff0d4'), balloon1: () => balloon(26, '#2f9c94', '#fff0d4'), balloon2: () => balloon(27, '#7a4fd0', '#ffc765'),
};
export { noise };
