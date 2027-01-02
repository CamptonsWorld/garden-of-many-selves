// Lull itself: what stands where, how high the ground is, where there is water and what blocks the way. Read once from
// world/places/lull/ (place.json and place.bin). Axes as in picture.js; `rules` and `page` go from three.js's axes to them and back.
import * as THREE from '../../vendor/three/three.module.js';
export const R = 160, DATA = new URL('../../places/lull/', import.meta.url).href;
/** three.js (x right, y up, z back, from the planet's middle) → Lull's axes, and back. */
export const rules = (v) => [-v.z, v.x, v.y - R], page = (a, out = new THREE.Vector3()) => out.set(a[1], a[2] + R, -a[0]);
const SPARE = 680;

export async function readLand(says = () => {}) {
  const get = async (n) => { const r = await fetch(DATA + n); if (!r.ok) throw new Error(n); return r; };
  const [place, raw] = await Promise.all([get('place.json').then((r) => r.json()), get('place.bin').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())]); says(1);
  const { count: n, offs: o, n1, n2, models } = place, model = new Uint16Array(raw, o[0], n), flags = new Uint8Array(raw, o[1], n), at = new Float32Array(raw, o[2], 3 * n), turn = new Int16Array(raw, o[3], 4 * n), size = new Float32Array(raw, o[4], 3 * n), dice = new Uint8Array(raw, o[5], n), edge = new Int8Array(raw, o[6], 4 * n), lamps = new Int16Array(raw, o[7], 8 * n);
  const ROW = 340, rows = new Float32Array(24 * ROW * Math.ceil((n + SPARE) / ROW));
  for (let i = 0, k = 0; i < n; ++i, k += 24) {
    rows[k] = at[i]; rows[k + 1] = at[n + i]; rows[k + 2] = at[2 * n + i]; rows[k + 3] = flags[i]; for (let a = 0; a < 4; ++a) { rows[k + 4 + a] = turn[a * n + i] / 32767; rows[k + 12 + a] = edge[a * n + i]; } for (let a = 0; a < 3; ++a) rows[k + 8 + a] = size[a * n + i]; rows[k + 11] = dice[i] / 255; for (let a = 0; a < 8; ++a) rows[k + 16 + a] = lamps[a * n + i];
  }
  const undo = (p) => { const f = new Int16Array(raw, o[p], 6 * n1 * n1); for (let r = 0; r < 6 * n1; ++r) for (let i = 1, k = r * n1; i < n1; ++i) f[k + i] += f[k + i - 1]; return f; };
  const high = undo(8), level = undo(9), shut = new Uint8Array(raw, o[10], (6 * n2 * n2) / 8), wet = new Uint8Array(raw, o[11], (6 * n2 * n2) / 8), bit = (a, i) => (a[i >> 3] >> (7 - (i & 7))) & 1;
  // a way (three.js's axes, length 1) as a side of the cube and a place on it
  const c = { side: 0, u: 0, v: 0 }, cell = (w) => { const x = -w.z, y = w.x, z = w.y, a = Math.abs(x), b = Math.abs(y), d = Math.abs(z); let m, p, q; if (a >= b && a >= d) { c.side = x > 0 ? 0 : 1; m = a; p = y; q = z; } else if (b >= d) { c.side = y > 0 ? 2 : 3; m = b; p = x; q = z; } else { c.side = z > 0 ? 4 : 5; m = d; p = x; q = y; } c.u = (Math.atan(p / m) * 2) / Math.PI + 0.5; c.v = (Math.atan(q / m) * 2) / Math.PI + 0.5; return c; };
  const fine = (w) => { const { side, u, v } = cell(w); return (side * n2 + Math.min(n2 - 1, Math.floor(v * n2))) * n2 + Math.min(n2 - 1, Math.floor(u * n2)); };
  const soft = (f, w) => { const { side, u, v } = cell(w), x = Math.max(0, Math.min(n1 - 1.001, u * n1 - 0.5)), y = Math.max(0, Math.min(n1 - 1.001, v * n1 - 0.5)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = (side * n1 + j) * n1 + i; return ((f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n1] * (1 - a) + f[k + n1 + 1] * a) * b) / 50; };
  const lake = place.water.reduce((a, b) => { const m = (w) => { const q = models[w[0]][3]; return (q[3] - q[0]) * (q[4] - q[1]); }; return m(b) > m(a) ? b : a; });
  return {
    place, models, model, rows, count: n, lake, heightAt: (w) => soft(high, w), waterAt: (w) => soft(level, w), isWater: (w) => bit(wet, fine(w)) === 1, isShut: (w) => bit(shut, fine(w)) === 1,
    /** A place by metres ahead and to the right of the landing place, along the ground. */
    way: (ahead, right, out = new THREE.Vector3()) => { const d = Math.hypot(ahead, right), a = d / R, s = d ? Math.sin(a) / d : 0; return out.set(right * s, Math.cos(a), -ahead * s); },
    /** The way to something that stands on Lull, from its name in place.json. */
    stand: (name, out = new THREE.Vector3()) => page(place.marks.stands[name], out).normalize(),
  };
}
