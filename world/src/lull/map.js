// Lull on one sheet: the landing place in the middle, the far side at the rim. Drawn from the same ground people walk on.
import { h } from '../places/page.js';
import { V } from '../places/kit.js';
import { SUN } from './picture.js';
import { page } from './land.js';
const HALF = 160 * Math.PI, SIZE = 640, BEND = 0.6, EDGE = 1.03; // (bent, so that what is close together in the middle has room)
/** Metres ahead and right → where that is on the sheet, 0 to 1. */
export const onSheet = (ahead, right) => { const d = Math.hypot(ahead, right) || 1, k = (d / HALF) ** BEND / d / 2 / EDGE; return [0.5 + right * k, 0.5 - ahead * k]; };
export const spread = (way) => { const d = Math.acos(Math.max(-1, Math.min(1, way.y))) * 160, l = Math.hypot(way.x, way.z) || 1; return [(-way.z / l) * d, (way.x / l) * d]; };
export function createMap({ land, places, onGo }) {
  const c = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' }), g = c.getContext('2d'), im = g.createImageData(SIZE, SIZE), w = V(), v = V();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const r = (x / SIZE - 0.5) * 2 * EDGE, a = (0.5 - y / SIZE) * 2 * EDGE, d = Math.hypot(a, r), k = 4 * (y * SIZE + x); if (d > 1) continue; const far = (HALF * d ** (1 / BEND)) / (d || 1); land.way(a * far, r * far, w);
    const sun = -w.z * SUN[0] + w.x * SUN[1] + w.y * SUN[2], day = Math.max(0, Math.min(1, sun * 1.6 + 0.45)), hi = land.heightAt(w), step = hi - land.heightAt(v.copy(w).addScaledVector(V(0.6, 1, -0.6), 0.01).normalize());
    let col = land.isWater(w) ? [60, 150, 190] : land.isShut(w) ? [48, 84, 46] : [96 + hi * 7, 150 + hi * 7, 62 + hi * 3]; const s = (0.34 + 0.66 * day) * (1 + Math.max(-0.25, Math.min(0.25, step * 0.25))); col = [col[0] * s + (1 - day) * 20, col[1] * s + (1 - day) * 8, col[2] * s + (1 - day) * 48]; im.data.set([...col, 255 * Math.min(1, (1 - d) * 90)], k);
  }
  g.putImageData(im, 0, 0);
  // trees, houses and big stones, as they stand
  for (let i = 0; i < land.count; i++) {
    const o = 24 * i, q = land.models[land.model[i]][3], r = Math.max(q[3] - q[0], q[4] - q[1]) * 0.5 * land.rows[o + 8], up = (q[5] - q[2]) * land.rows[o + 10]; if (r < 1.1 || r > 16 || up < 1.6) continue;
    page([land.rows[o], land.rows[o + 1], land.rows[o + 2]], w).normalize(); const [x, y] = onSheet(...spread(w)), d = Math.hypot(x - 0.5, y - 0.5) * 2, size = Math.min(9, r * 1.5 * (0.35 + 0.9 * (1 - d))), sun = -w.z * SUN[0] + w.x * SUN[1] + w.y * SUN[2], day = Math.max(0, Math.min(1, sun * 1.6 + 0.45));
    for (const [dx, k, l] of [[0.12, 1, 0], [-0.12, 0.72, 1]]) { g.fillStyle = `rgb(${[24 + l * 36, 52 + l * 62, 34 + l * 12].map((v, j) => Math.round(v * (0.4 + 0.6 * day) + (1 - day) * [14, 6, 40][j])).join()})`; g.beginPath(); g.arc(x * SIZE + dx * size, y * SIZE + dx * size, size * k, 0, 7); g.fill(); }
  }
  const you = h('i.ll-you', { 'aria-hidden': 'true' }), pins = new Map(), sheet = h('div.ll-sheet', c, you);
  for (const p of places) { const [x, y] = onSheet(...p.at), b = h('button.ll-pin', { type: 'button', style: `left:${x * 100}%;top:${y * 100}%`, 'aria-label': p.name, onclick: () => onGo(p) }, h('i'), h('span', p.name.replace(/^The /, ''))); pins.set(p.id, b); sheet.append(b); }
  return { sheet, pins, me(way, yaw) { const [x, y] = onSheet(...spread(way)); you.style.left = `${x * 100}%`; you.style.top = `${y * 100}%`; you.style.setProperty('--a', `${yaw}rad`); } };
}
