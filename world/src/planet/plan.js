// A planet's recipe: how big it is, where things stand on it and how high the ground is everywhere. Nothing is drawn here.
//
// Three ways to say where something is:
//   way    a direction of length 1 from the middle of the planet, in the planet's own axes (the landing place is +Y)
//   chart  [x, z] in metres along the ground from the landing place (the lake is ahead, at -z)
//   face   right, up, ahead at a way: the chart's own axes carried there along the shortest way (see frameAt)
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, lerp, noise, rng, V } from '../places/kit.js';

export const R = 40;             // metres from the middle to the ground: about 250 m round, three minutes on foot
export const SEA = -0.3;         // where the lake lies at rest, in metres from R
export const RISE = 0.25;        // one cube of height
export const CELLS = 128;        // cubes along one side of a face (about half a metre each)
export const SUN = V(-0.93, 0.13, -0.35).normalize();   // it never moves: you walk from the day side to the night side

const UP = V(0, 1, 0), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wayOf = (x, z) => { const d = Math.hypot(x, z); if (d < 1e-6) return V(0, 1, 0); const a = d / R; return V(Math.sin(a) * x / d, Math.cos(a), Math.sin(a) * z / d); };
export const chartOf = (w) => { const s = Math.hypot(w.x, w.z), a = Math.atan2(s, w.y), k = s > 1e-9 ? R * a / s : R; return [w.x * k, w.z * k]; };
/** Metres along the ground between two ways. */
export const apart = (a, b) => R * Math.acos(clamp(a.x * b.x + a.y * b.y + a.z * b.z, -1, 1));
/** How the chart's axes lie at a way, as a turn. */
export const frameAt = (w, out = new THREE.Quaternion()) => out.setFromUnitVectors(UP, w);
/** How far into the day a way lies: 1 the sun overhead, 0 its rim on the horizon, -1 deep night. */
export const dayAt = (w) => w.dot(SUN);

// ---- where things are ------------------------------------------------------------------------------------------------------
const at = (x, z, more = {}) => ({ way: wayOf(x, z), x, z, ...more });
export const LAKE = at(0, -27), LAKE_R = 13.5, ISLE_R = 6.4;
export const PEAK = at(-24, -38, { r: 14, high: 10.5 });
export const FARPOND = { way: V(0.55, -0.62, 0.5).normalize(), r: 9 };
/** The small houses: [x, z, which, which way their door looks]. They stand round the lake, on the evening side. */
export const HOUSES = [
  [12.5, -12.5, 0], [17, -18.5, 1], [19.5, -25.5, 2], [18, -33, 0], [23.5, -14, 2], [26, -22.5, 0], [27, -31, 1], [13, -41, 2], [-13.5, -14.5, 1], [-18.5, -20, 0], [5, -46, 0], [22, -6.5, 1],
].map(([x, z, kind], i) => at(x, z, { kind, turn: Math.atan2(0 - x, -27 - z), i }));
/** A way right round the world, from the landing place over the night side and back to the far shore. */
export const ROAD = (() => {
  const list = [];
  for (let d = 2; d < 2 * Math.PI * R - 42; d += 0.6) { const z = d, x = 2.6 * Math.sin(d / 11) * smooth(4, 16, d) * smooth(0, 14, 2 * Math.PI * R - 42 - d); const a = z / R, b = x / R; list.push(V(Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a))); }
  return list;
})();
/** Lamps: the first five lead from the landing place to the water, and each has one thing to tell. */
export const LAMPS = [[1.5, -1.5], [-1.45, -2.9], [1.45, -4.2], [-1.45, -5.4], [3.4, -12.2]].map(([x, z], i) => at(x, z, { tells: i }))
  .concat(Array.from({ length: 11 }, (_, i) => { const k = Math.round(14 + i * 17.2), w = ROAD[Math.min(k, ROAD.length - 1)], n = ROAD[Math.min(k + 1, ROAD.length - 1)]; const side = w.clone().cross(n).normalize().multiplyScalar((i % 2 ? 1.3 : -1.3) / R); const way = w.clone().add(side).normalize(), [x, z] = chartOf(way); return { way, x, z }; }));

// ---- the ground ------------------------------------------------------------------------------------------------------------
const PADS = [{ way: wayOf(0, 1), r: 5.5, h: 0.5 }, { way: wayOf(6.5, 4), r: 4.5, h: 0.5 }, ...HOUSES.map((h) => ({ way: h.way, r: 2.9, h: 0.75 + (h.i % 3) * 0.5 }))];
/** How far a way is from the line between the peak and the lake, where the water comes down; and how far down it is, 0 to 1. */
const fallFrom = PEAK.way, fallTo = wayOf(-9.5, -31.5);
export const FALL = Array.from({ length: 60 }, (_, i) => fallFrom.clone().lerp(fallTo, i / 59).normalize());
function nearLine(w, line, step = 1) { let best = 1e9, k = 0; for (let i = 0; i < line.length; i += step) { const d = (w.x - line[i].x) ** 2 + (w.y - line[i].y) ** 2 + (w.z - line[i].z) ** 2; if (d < best) { best = d; k = i; } } return [Math.sqrt(best) * R, k]; }

/** Height of the ground before it is cut into cubes, and how near the path, the road and the fall are. */
function land(w) {
  const n = noise(w.x * 3.1 + 7, w.y * 3.1, w.z * 3.1), fine = noise(w.x * 9 + 3, w.y * 9, w.z * 9), far = smooth(20, 46, apart(w, LAKE.way));
  let h = 0.55 + n * (1.5 + far * 2.6) + fine * 0.35 - far * 0.6;
  const dRoad = nearLine(w, ROAD, 2)[0], [x, z] = chartOf(w), dPath = z < 3 && z > -14 && w.y > 0 ? Math.abs(x - 0.35 * Math.sin(z * 0.8)) : 99;
  h = lerp(h, 0.55 + n * 1.1, 1 - smooth(1, 5, dRoad));
  const dP = apart(w, PEAK.way);
  if (dP < PEAK.r) { const k = 1 - dP / PEAK.r, up = PEAK.high * Math.pow(k, 1.25) * (0.86 + fine * 0.3); h += Math.round(up / 1.25) * 1.25 * 0.72 + up * 0.28; }
  const dF = nearLine(w, FALL)[0];
  if (dF < 2.2 && dP < PEAK.r) h -= (1 - smooth(0.7, 2.2, dF)) * 0.7;
  for (const p of PADS) { const d = apart(w, p.way); if (d < p.r + 2.6) h = lerp(h, p.h, 1 - smooth(p.r, p.r + 2.6, d)); }
  const dL = apart(w, LAKE.way) + n * 1.6 - 0.2;
  // (low banks all round the lake, so you see the water as you come down to it)
  if (dP > PEAK.r) h = lerp(0.3, h, smooth(LAKE_R + 1, LAKE_R + 8, dL) * 0.8 + 0.2 * smooth(LAKE_R + 1, LAKE_R + 4, dL));
  h = lerp(-1.9, h, smooth(LAKE_R - 2.4, LAKE_R + 1.5, dL));
  if (dL < ISLE_R + 3) h = lerp(h, 0.5, 1 - smooth(ISLE_R - 1.2, ISLE_R + 1.1, apart(w, LAKE.way) + fine * 0.8));
  const dO = apart(w, FARPOND.way) + n * 2;
  h = lerp(-1.4, h, smooth(FARPOND.r - 2.4, FARPOND.r + 1.6, dO));
  if (dPath < 6 && z > -12.5) h = lerp(0.5, h, Math.max(smooth(1.1, 6, dPath), smooth(-11, -12.5, z)));
  return { h, dRoad, dPath, dF: dP < PEAK.r ? dF : 99, dP, fine, n };
}

// A ball cut into cubes: six square faces blown up round, each CELLS by CELLS.
const AX = [[V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)], [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)]];
/** The way to a corner (whole numbers) or a middle (halves) of a face's cubes. */
export function gridWay(face, i, j, out = V()) { const [n, u, v] = AX[face], a = Math.tan((i / CELLS * 2 - 1) * Math.PI / 4), b = Math.tan((j / CELLS * 2 - 1) * Math.PI / 4); return out.set(n.x + u.x * a + v.x * b, n.y + u.y * a + v.y * b, n.z + u.z * a + v.z * b).normalize(); }
/** Which cube a way lies in. */
export function cellOf(w) {
  const x = Math.abs(w.x), y = Math.abs(w.y), z = Math.abs(w.z), face = x >= y && x >= z ? (w.x > 0 ? 0 : 1) : y >= z ? (w.y > 0 ? 2 : 3) : w.z > 0 ? 4 : 5;
  const [n, u, v] = AX[face], d = w.dot(n), i = Math.floor((Math.atan(w.dot(u) / d) * 4 / Math.PI + 1) / 2 * CELLS), j = Math.floor((Math.atan(w.dot(v) / d) * 4 / Math.PI + 1) / 2 * CELLS);
  return face * CELLS * CELLS + clamp(j, 0, CELLS - 1) * CELLS + clamp(i, 0, CELLS - 1);
}

/** Works out the whole ground once: heights (metres from R, in steps of RISE) and what each cube is made of. */
export function layLand() {
  const n = CELLS * CELLS * 6, high = new Float32Array(n), info = new Array(n), w = V();
  for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++, k++) { const g = land(gridWay(f, i + 0.5, j + 0.5, w)); high[k] = Math.round(g.h / RISE) * RISE; info[k] = g; }
  return { high, info, heightAt: (way) => high[cellOf(way)] };
}

// ---- what grows where -------------------------------------------------------------------------------------------------------
/** Trees, glowing caps and crystals, set out from a seed: none on the paths, in the water or in front of the view. */
export function scatter(ground) {
  const r = rng(41), out = [], w = V(), keep = [...HOUSES.map((h) => [h.way, 3.6]), [LAKE.way, LAKE_R + 0.6], [FARPOND.way, FARPOND.r], [wayOf(0, 0), 6.5], [wayOf(0, -8), 4.5], [wayOf(6.5, 4), 5], [wayOf(-7, -12), 3]];
  for (let tries = 0; tries < 5200 && out.length < 330; tries++) {
    w.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    if (w.lengthSq() > 1 || w.lengthSq() < 0.05) continue;
    w.normalize();
    const day = dayAt(w), h = ground.heightAt(w), i = ground.info[cellOf(w)];
    if (h < 0 || i.dRoad < 1.9 || i.dPath < 2.2 || i.dF < 2.4 || (i.dP < PEAK.r * 0.55 && r() < 0.7) || keep.some(([c, d]) => apart(c, w) < d)) continue;
    const roll = r(), kind = day > 0.12 ? (roll < 0.4 ? 'green' : roll < 0.66 ? 'pink' : roll < 0.84 ? 'amber' : 'pine') : day > -0.3 ? (roll < 0.34 ? 'pink' : roll < 0.6 ? 'violet' : roll < 0.78 ? 'pine' : 'capA') : roll < 0.3 ? 'capA' : roll < 0.58 ? 'capB' : roll < 0.78 ? 'capC' : roll < 0.9 ? 'crystal' : 'violet';
    const gap = kind.startsWith('cap') ? 2.5 : 3.1;
    if (out.some((o) => apart(o.way, w) < gap)) continue;
    out.push({ way: w.clone(), kind, turn: r() * 6.28, size: 0.72 + r() * 0.6, h });
  }
  return out;
}
/** Low things between them: tufts, flowers and small glowing buds. */
export function litter(ground, count) {
  const r = rng(97), out = [], w = V();
  for (let t = 0; t < count * 4 && out.length < count; t++) {
    w.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (w.lengthSq() > 1 || w.lengthSq() < 0.05) continue; w.normalize();
    // (most of them near the landing place, where people come first)
    if (r() < 0.5) w.copy(wayOf((r() - 0.5) * 34, (r() - 0.7) * 34));
    const h = ground.heightAt(w), i = ground.info[cellOf(w)];
    if (h < 0 || i.dRoad < 1 || i.dPath < 1.1 || i.dF < 1.2 || apart(w, LAKE.way) < ISLE_R + 1 || (apart(w, LAKE.way) < 19 && Math.abs(w.x) * R < 1.7 && w.z > LAKE.way.z) || HOUSES.some((q) => apart(q.way, w) < 2.4)) continue;
    const day = dayAt(w), roll = r();
    out.push({ way: w.clone(), kind: day < -0.15 && roll < 0.45 ? 'bud' : roll < 0.6 ? 'tuft' : roll < 0.8 ? 'daisy' : 'bell', turn: r() * 6.28, size: 0.7 + r() * 0.7, h });
  }
  return out;
}
