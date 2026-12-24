// Guided flight: to a place tapped on the map, or round the whole island on the tour. It steers the wings she flies with
// anyway (figure/flight/), so she leans into the turns and comes down on her own feet; a hand on the keys takes over at once.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, ease, lerp, V } from '../places/kit.js';
import { at, pinOf, TOUR, WAY_IN } from './plan.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CELL = 2, NX = 156, NZ = 124, X0 = -NX, Z0 = -NZ; // (the island and the sea round it, in squares of two metres)

/** How high things stand everywhere, treetops and roofs included: for finding a way over them. */
export function skyline({ land, places, plants, far, tree }) {
  const top = new Float32Array(NX * NZ);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) top[k] = Math.max(0, land.heightAt(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL));
  const raise = (x, y, z, r = 0) => {
    const a0 = Math.max(0, Math.floor((x - r - X0) / CELL)), a1 = Math.min(NX - 1, Math.floor((x + r - X0) / CELL)), b0 = Math.max(0, Math.floor((z - r - Z0) / CELL)), b1 = Math.min(NZ - 1, Math.floor((z + r - Z0) / CELL));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (top[b * NX + a] < y) top[b * NX + a] = y;
  };
  const TALL = { maple: [10.6, 3.6], blossom: [8, 3.2], birch: [10, 2], young: [4.8, 1.4], tall: [3.5, 0.6], crag: [1, 1] };
  for (const g of plants.groups) { const t = TALL[g.name]; if (t) for (let i = 0; i < g.n; i++) { const s = g.at[i * 4 + 3]; raise(g.at[i * 4], g.at[i * 4 + 1] + t[0] * s, g.at[i * 4 + 2], t[1] * s); } }
  for (const p of Object.values(places.list)) for (const name of ['pos', 'foot']) { const c = far[`${p.id}.${name}`]; for (let i = 0; i < c.length; i += 3) raise(p.x + c[i] / 1024, p.y + c[i + 1] / 1024 + (name === 'foot' ? 0.3 : 0), p.z + c[i + 2] / 1024); }
  for (const [x, y, z, r] of tree?.pads ?? []) raise(x, y + r * 0.4, z, r);
  return (x, z) => { const a = clamp(Math.floor((x - X0) / CELL), 0, NX - 1), b = clamp(Math.floor((z - Z0) / CELL), 0, NZ - 1); return top[b * NX + a]; };
}

/** A line through the air, a point every metre: { n, p: [x, y, z ...], marks }. */
function thread(points) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), n = Math.max(2, Math.round(curve.getLength())), p = new Float32Array((n + 1) * 3);
  curve.arcLengthDivisions = n; curve.updateArcLengths();
  const v = V(); for (let i = 0; i <= n; i++) curve.getPointAt(i / n, v).toArray(p, i * 3);
  return { n: n + 1, p, marks: [] };
}
/** From where she is to a place's way in, over whatever stands between, and round the great Tree rather than through it. */
export function wayTo(from, id, { land, top }) {
  const [ex, ez] = id.end ?? WAY_IN[id], [px, pz] = id.pin ?? pinOf(id), l = Math.hypot(ex - px, ez - pz) || 1, ox = (ex - px) / l, oz = (ez - pz) / l;
  // (she comes in along the path, so she lands looking at the place)
  const end = V(ex, 0, ez), before = V(ex + ox * 9, 0, ez + oz * 9), start = V(from.x, 0, from.z), pts = [start], [tx, tz] = pinOf('self'), R = 25;
  const dx = before.x - start.x, dz = before.z - start.z, d = Math.hypot(dx, dz) || 1, t = clamp(((tx - start.x) * dx + (tz - start.z) * dz) / (d * d)), cx = start.x + dx * t - tx, cz = start.z + dz * t - tz, off = Math.hypot(cx, cz);
  if (off < R && t > 0 && t < 1 && start.distanceTo(V(tx, 0, tz)) > R && before.distanceTo(V(tx, 0, tz)) > R) { const s = off > 0.5 ? 1 / off : 0; pts.push(V(tx + (s ? cx * s : -dz / d) * R, 0, tz + (s ? cz * s : dx / d) * R)); }
  if (start.distanceTo(end) > 14) pts.push(before);
  pts.push(end);
  const line = thread(pts), { n, p } = line, need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = p[i * 3], z = p[i * 3 + 2], ground = Math.max(0, land.heightAt(x, z)); need[i] = Math.min(i, n - 1 - i) < 5 ? ground + 0.2 : Math.max(top(x, z), top(x + 1.5, z), top(x - 1.5, z), top(x, z + 1.5), top(x, z - 1.5)) + 2.4; }
  // (as high as it must be, climbing and sinking no steeper than she flies)
  const y = Float32Array.from(need), UP = 0.75, DOWN = 0.85;
  for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - UP);
  for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - DOWN);
  y[n - 1] = need[n - 1];
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = -4; j <= 4; j++) { const q = clamp(i + j, 0, n - 1), k = 5 - Math.abs(j); s += y[q] * k; w += k; } p[i * 3 + 1] = i > n - 4 ? y[i] : s / w; }
  return Object.assign(line, { to: id, lands: true });
}
/** The tour: plan.js says where it goes and what it passes. */
export function tourLine({ land, top }) {
  const points = TOUR.map(([px, py, h]) => { const [x, z] = at(px, py); return V(x, Math.max(0, land.heightAt(x, z)) + h, z); }), line = thread(points), { n, p } = line;
  // (over the treetops wherever the plan did not mean to go between them)
  const low = TOUR.map((q) => q[3] === 'low' || q[4] === 'low'), near = (i) => { let best = 0, d = 1e9; points.forEach((q, k) => { const e = Math.hypot(q.x - p[i * 3], q.z - p[i * 3 + 2]); if (e < d) { d = e; best = k; } }); return best; };
  const lift = new Float32Array(n); for (let i = 0; i < n; i++) if (!low[near(i)]) lift[i] = Math.max(0, top(p[i * 3], p[i * 3 + 2]) + 1.6 - p[i * 3 + 1]);
  for (let i = 0; i < n; i++) { let most = 0; for (let j = -14; j <= 14; j++) { const q = i + j; if (q >= 0 && q < n) most = Math.max(most, lift[q] * ease(1 - Math.abs(j) / 15)); } p[i * 3 + 1] += most; }
  // where each place is passed closest, and so where its name is said
  let from = 0;
  TOUR.forEach((q, k) => { const id = typeof q[3] === 'string' && q[3] !== 'low' ? q[3] : null; if (!id) return; const c = points[k]; let best = from, d = 1e9; for (let i = from; i < n; i++) { const e = Math.hypot(c.x - p[i * 3], c.z - p[i * 3 + 2]); if (e < d) { d = e; best = i; } } line.marks.push({ i: best, id }); from = best; });
  // (out over the water, on the way round to the Cove: the whale leaps there)
  { const [x, z] = at(92.4, 69); let d = 1e9; for (let i = from >> 1; i < n; i++) { const e = Math.hypot(x - p[i * 3], z - p[i * 3 + 2]); if (e < d) { d = e; line.sea = i - 12; } } }
  return line;
}

/**
 * @param walk  what createWalk gave
 * @param onEnd (how) => 'landed' | 'done' | 'taken' (they took the reins) | 'stopped'
 */
export function createPilot({ walk, land, onEnd = () => {} }) {
  const fly = walk.wing, eye = walk.eye, feet = walk.walker.feet, spot = V();
  let line = null, i = 0, still = 0, stuck = 0, best = 0, touched = 9, gaze = null, pace = 1, held = false;
  function end(how) { const l = line; line = null; walk.pilot = null; held = false; onEnd(how, l); }
  /** One frame at the reins: what the wings are asked. */
  function steer(dt) {
    if (!line) return null;
    const { p, n } = line, v = fly.s, lands = line.lands;
    if (held) return { dirX: 0, dirZ: 0, lift: 0, free: true };
    for (let k = 0; k < 14 && i < n - 1; k++) { const a = i * 3, b = a + 3, d0 = Math.hypot(p[a] - feet.x, p[a + 2] - feet.z), d1 = Math.hypot(p[b] - feet.x, p[b + 2] - feet.z); if (d1 <= d0 || d0 > 30) i++; else break; }
    const left = Math.hypot(p[n * 3 - 3] - feet.x, p[n * 3 - 1] - feet.z), rest = Math.max(n - 1 - i, left), ahead = Math.min(n - 1, i + Math.round(lands ? 5 + v.hs * 0.4 : 7 + v.hs * 0.35)), a = ahead * 3;
    const dx = p[a] - feet.x, dz = p[a + 2] - feet.z, d = Math.hypot(dx, dz) || 1, j = Math.min(n - 1, i + Math.round(2 + v.hs * 0.3)), y = p[j * 3 + 1], slope = (p[Math.min(n - 1, j + 2) * 3 + 1] - p[j * 3 + 1]) / 2, short = y - feet.y;
    let go = lands ? clamp(rest / 15, 0.12, 1) : clamp(pace);
    // (over the way first, then along it: she does not brush through the treetops)
    if (short > 1.2) go *= clamp(1 - (short - 1.2) / 5, 0.04, 1);
    const vy = short * 1.5 + slope * v.hs, lift = clamp(vy > 0 ? vy / fly.tuning.climbSpeed : vy / fly.tuning.diveSpeed, -1, 1);
    // (caught on something, or gone round and round: put down there at once)
    if (rest < best - 0.5) { best = rest; stuck = 0; } else stuck += dt;
    if (lands) {
      const high = feet.y - Math.max(0, walk.floorAt(feet.x, feet.z, feet.y + 0.6));
      if (rest < 1.3 && high < 0.45) { fly.stop(true, true); end('landed'); return { dirX: 0, dirZ: 0, lift: 0 }; }
      if (stuck > 6 && !(short > 2)) { const [x, z] = WAY_IN[line.to], [qx, qz] = pinOf(line.to); walk.stand(x, z, Math.atan2(qx - x, qz - z)); end('landed'); return { dirX: 0, dirZ: 0, lift: 0 }; }
      if (rest < 1.3) return { dirX: 0, dirZ: 0, lift: -0.22, free: high > 2 };
    } else if (i >= n - 3) { end('done'); return { dirX: 0, dirZ: 0, lift: 0 }; }
    return { dirX: (dx / d) * go, dirZ: (dz / d) * go, lift, sprint: lands ? rest > 42 && short < 3 : pace > 1, free: !lands || feet.y - Math.max(0, land.heightAt(feet.x, feet.z)) > 2.5 };
  }
  return {
    get on() { return !!line; }, get line() { return line; }, get at() { return i; }, get held() { return held; },
    /** Sets off along a line (wayTo, tourLine). `from`: how far along it, metres. */
    start(l, { from = 0, speed = 1 } = {}) { line = l; i = from; best = 1e9; stuck = 0; pace = speed; held = false; gaze = null; walk.still(); walk.pilot = steer; if (!walk.flying) walk.fly(); },
    /** Stays where she is in the air, or goes on. */
    hold(on = !held) { held = on; },
    /** How fast she goes: 1 is her cruising speed, more than that is hurrying. */
    pace(k) { pace = k; },
    /** On to another part of the line. */
    skip(to) { i = clamp(Math.round(to), 0, line.n - 2); best = 1e9; stuck = 0; },
    stop(how = 'stopped') { if (line) end(how); },
    /** Someone turned the view themselves: it is left where they put it for a while. */
    looked() { touched = 0; },
    /** Each frame, before the camera is placed. `look`: a point worth looking at ([x, y, z]), or null. */
    update(dt, look = null) {
      if (!line) return;
      if (walk.asked || walk.lifting) return end('taken');
      touched += dt; still += dt;
      if (touched < 3.5) return;
      eye.still = 0;
      const h = walk.walker.yaw; let yaw = h, pitch = line.lands ? 0.24 : 0.2;
      if (look) { spot.set(...look); const dx = spot.x - feet.x, dz = spot.z - feet.z, far = Math.hypot(dx, dz), w = ease(clamp((far - 3) / 6)); yaw = h + clamp(wrap(Math.atan2(dx, dz) - h), -1.15, 1.15) * w; pitch = clamp(Math.atan2(feet.y + 1.5 - spot.y, Math.max(far, 6)) * 0.75, 0.08, 0.62); }
      gaze = gaze ?? { yaw: eye.yaw, pitch: eye.pitch };
      const k = 1 - Math.exp(-dt * 1.35);
      eye.yaw = wrap(eye.yaw + wrap(yaw - eye.yaw) * k); eye.pitch = lerp(eye.pitch, pitch, k * 0.9); eye.want = lerp(eye.want, line.lands ? 4.6 : 5.4, k * 0.6);
    },
  };
}
