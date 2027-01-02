// Picking things up and putting them down: what a thing may stand on or hang on, how it finds its place beside its
// neighbours, and laying a whole row of something with one stroke of a finger. den.js owns the things and the eye.
//
//   Standing  a thing goes on the highest floor, platform or table under the pointer that will take it
//   Hanging   a picture goes on whichever wall is under the pointer, flat against it
//   Joining   fences, paths, walls and roofs meet end to end (their `ends`, catalog.js)
//   Lining up anything else falls into line with what stands near it, and a soft line shows why
//   On a ship  (D.keepIn) everything stays inside the hull, on whichever of its decks is under it
//   Backs     a chair or a bookcase turns its back to the home's wall, until it is turned by hand
import { clamp, TAU, THREE, V } from './build.js';

const HALF = Math.PI / 2, near = (r, to, step) => to + Math.round((r - to) / step) * step;
/** A point in a thing's own measure. */
export const inside = (q, x, z) => { const dx = x - q.x, dz = z - q.z, c = Math.cos(-q.r), s = Math.sin(-q.r); return [(dx * c + dz * s) / q.s, (-dx * s + dz * c) / q.s]; };
export const outside = (q, x, z) => { const c = Math.cos(q.r), s = Math.sin(q.r); return [q.x + (x * c + z * s) * q.s, q.z + (-x * s + z * c) * q.s]; };
/** Is a point over a thing? `grow`: how far past its edge still counts. */
export function over(o, x, z, grow = 0) { const [lx, lz] = inside(o.q, x, z), b = o.box, g = grow / o.q.s; if (o.p.round) return Math.hypot(lx, lz) < o.p.round + g; return lx > b.min.x * 0.97 - g && lx < b.max.x * 0.97 + g && lz > b.min.z * 0.97 - g && lz < b.max.z * 0.97 + g; }

export function createHold(D) {
  let held = null;
  const opts = { lines: true };
  const tall = (o) => o.p.deck ?? o.p.top;
  /** What a thing could stand on besides the floor: [{ y, o }], highest first. */
  function tops(t, skip) {
    const out = [];
    for (const o of D.things) {
      if (o === t || skip?.has(o)) continue;
      if (o.p.deck !== undefined || (t?.p.small && o.p.top)) out.push({ y: o.q.y + tall(o) * o.q.s, o, grow: 0 });
      if (o.p.rise && t?.p.ends && t.p.kit) out.push({ y: o.q.y + o.p.rise * o.q.s, o, grow: t.p.lid ? (t.p.ends.length > 2 ? 1.25 : 0.5) : 0.3 });
    }
    return out.sort((a, b) => b.y - a.y);
  }
  /** How high something set down at a point would stand, no higher than `most`. */
  function surface(x, z, t, most = Infinity, skip = held?.with) {
    let y = D.floorAt(x, z);
    for (const s of tops(t, skip)) if (s.y > y && s.y <= most + 0.06 && over(s.o, x, z, s.grow)) y = s.y;
    return y;
  }
  /** What stands on a thing, and on that, so that it all comes along when the thing is moved. */
  function ridersOf(t) {
    const all = new Map(), look = (o) => {
      if (tall(o) === undefined) return;
      const y = o.q.y + tall(o) * o.q.s;
      for (const x of D.things) if (x !== t && !all.has(x) && (x.p.small || o.p.deck !== undefined) && Math.abs(x.q.y - y) < 0.07 && over(o, x.q.x, x.q.z)) { all.set(x, true); look(x); }
    };
    if (t.home) { for (const x of D.things) if (x !== t && D.inHome(x.q.x, x.q.z)) all.set(x, true); } else look(t);
    return [...all.keys()].map((o) => { const [x, z] = inside(t.q, o.q.x, o.q.z); return { t: o, x, z, r: o.q.r - t.q.r, y: o.q.y - t.q.y - (tall(t) ?? 0) * t.q.s }; });
  }
  function carry(t, riders) { for (const r of riders) { [r.t.q.x, r.t.q.z] = outside(t.q, r.x, r.z); r.t.q.r = t.q.r + r.r; r.t.q.y = t.q.y + (tall(t) ?? 0) * t.q.s + r.y; D.stand(r.t); } }
  const fence = (q, edge = 0, p = null) => { if (D.keepIn) return D.keepIn(q, p); const P = D.reach() - edge, f = Math.hypot(q.x, q.z); if (f > P) { q.x *= P / f; q.z *= P / f; } };

  // ---- the walls -----------------------------------------------------------------------------------------------------------------
  const M3 = new THREE.Matrix3(), N = V();
  /** Where a ray meets a wall: { at, r (which way is out) } or null. */
  function wallHit(t, any = false) {
    const list = [...D.walls()]; for (const o of D.things) if (o !== t && o.p.rise) list.push(o.obj);
    for (const h of D.ray.intersectObjects(list, true)) {
      if (!h.object.isMesh || ['glass', 'veil', 'glow'].includes(h.object.userData.key)) continue;
      if (D.seen && (h.object.name === 'trim' || !D.seen(h, any))) continue;   // (a ship's near wall is not drawn while it is looked into, and its windows are open)
      N.copy(h.face.normal).applyMatrix3(M3.getNormalMatrix(h.object.matrixWorld)).normalize(); if (N.dot(D.ray.ray.direction) > 0) N.negate();
      if (Math.abs(N.y) > 0.62) return null;
      return { at: h.point.clone(), r: Math.atan2(N.x, N.z), n: V(N.x, 0, N.z).normalize() };
    }
    return null;
  }
  const bow = (t) => { const w = (t.box.max.x - t.box.min.x) * t.q.s; return 0.012 + (w * w) / 24; };   // (most homes are round inside: a wide thing stands off the wall a little)
  function hang(t, hit) { const { q } = t, k = bow(t); q.x = hit.at.x + hit.n.x * k; q.z = hit.at.z + hit.n.z * k; q.y = hit.at.y; q.r = hit.r; t.onWall = true; }
  /** Hangs something again on the wall it was nearest, after the wall itself has changed. */
  function rehang(t) { if (D.along) { const { q } = t, n = V(Math.sin(q.r), 0, Math.cos(q.r)), ray = D.ray; ray.ray.origin.set(q.x, q.y, q.z).addScaledVector(n, 1.6); ray.ray.direction.copy(n).negate(); ray.near = 0; ray.far = 6; const hit = wallHit(t, true); ray.far = Infinity; if (hit) { const v = q.v; hang(t, hit); q.v = v; } else fence(q, 0, t.p); D.stand(t); return; } const C = D.homeCentre(), dx = t.q.x - C.x, dz = t.q.z - C.z, ray = D.ray; ray.ray.origin.set(C.x, t.q.y, C.z); ray.ray.direction.set(dx, 0, dz).normalize(); ray.near = 0; ray.far = 12; const hit = wallHit(t); ray.far = Infinity; if (hit) { const v = t.q.v; hang(t, hit); t.q.v = v; D.stand(t); } }
  /** A clear stretch of wall for something new, as near to what is being looked at as can be. */
  function findWall(t) {
    const C = D.homeCentre(), from = V(C.x, 1.45 * D.homeHigh(), C.z), ray = D.ray; let best = null, least = Infinity;
    if (D.along) { for (const [x, d] of D.along()) { from.x = x; ray.ray.origin.copy(from); ray.ray.direction.set(0, 0, d); ray.near = 0; ray.far = 12; const hit = wallHit(t); ray.far = Infinity; if (!hit) continue; let crowd = Math.abs(x - D.view.at.x) * 0.06; for (const o of D.things) if (o !== t && o.p.wall) crowd += Math.max(0, 1.2 - Math.hypot(o.q.x - hit.at.x, o.q.y - hit.at.y, o.q.z - hit.at.z)); if (crowd < least) { least = crowd; best = hit; } } return best; }
    for (let i = 0; i < 48; i++) { const a = C.r + Math.PI + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 24, d = V(Math.sin(a), 0, Math.cos(a)); ray.ray.origin.copy(from); ray.ray.direction.copy(d); ray.near = 0; ray.far = 9; const hit = wallHit(t); ray.far = Infinity; if (!hit) continue; let crowd = i * 0.02; for (const o of D.things) if (o !== t && o.p.wall) crowd += Math.max(0, 1 - Math.hypot(o.q.x - hit.at.x, o.q.y - hit.at.y, o.q.z - hit.at.z)); if (crowd < least) { least = crowd; best = hit; } }
    return best;
  }

  // ---- joining and lining up --------------------------------------------------------------------------------------------------------
  const guides = new THREE.Group(); D.scene.add(guides);
  const line = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.035).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.85, depthTest: false, fog: false })); m.renderOrder = 9; m.visible = false; m.raycast = () => {}; guides.add(m); return m; };
  const lines = [line(), line()];
  const show = (i, a, b, y) => { const m = lines[i]; if (!a) { m.visible = false; return; } m.visible = true; m.position.set((a[0] + b[0]) / 2, y + 0.05, (a[1] + b[1]) / 2); m.scale.x = Math.hypot(a[0] - b[0], a[1] - b[1]) + 0.9; m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const hideLines = () => { for (const m of lines) m.visible = false; };
  /** Brings the ends of a thing onto the nearest ends of another. True if it did. */
  function join(t, r0) {
    const { q, p } = t; if (!p.ends) return false;
    let best = null, least = 0.5;
    for (const o of D.things) {
      if (o === t || !o.p.ends || held?.with?.has(o) || Math.hypot(o.q.x - q.x, o.q.z - q.z) > 4 * Math.max(1, o.q.s, q.s)) continue;
      const r = near(r0, o.q.r, p.kit && o.p.kit ? HALF : Math.PI / 4), mine = { ...q, r };
      for (const e of p.ends) { const [x, z] = outside(mine, ...e); for (const f of o.p.ends) { const [X, Z] = outside(o.q, ...f), d = Math.hypot(x - X, z - Z) + Math.abs(o.q.y - q.y) * 0.02; if (d < least) { const nx = q.x + X - x, nz = q.z + Z - z; if (Math.hypot(nx - o.q.x, nz - o.q.z) < 0.05 && Math.abs(o.q.y - q.y) < 0.1 && o.p.id === p.id) continue; least = d; best = { x: nx, z: nz, r, y: o.q.y }; } } }
    }
    if (!best) return false;
    q.x = best.x; q.z = best.z; q.r = best.r; if (Math.abs(best.y - q.y) < 0.3) q.y = best.y;
    return true;
  }
  function lineUp(t) {
    const { q } = t, got = [null, null], off = [0.1, 0.1], C = D.homeCentre(), y = q.y;
    const list = D.things.filter((o) => o !== t && !held?.with?.has(o) && !o.p.wall && !o.p.strew && Math.hypot(o.q.x - q.x, o.q.z - q.z) < 4.5).map((o) => [o.q.x, o.q.z]); if (C.on && !t.home) list.push([C.x, C.z]);
    for (const [x, z] of list) { const dx = Math.abs(x - q.x), dz = Math.abs(z - q.z); if (dx < off[0]) { off[0] = dx; got[0] = [x, z]; } if (dz < off[1]) { off[1] = dz; got[1] = [x, z]; } }
    if (got[0]) q.x = got[0][0]; if (got[1]) q.z = got[1][1];
    for (const i of [0, 1]) show(i, got[i], [q.x, q.z], y);
  }
  /** Near a wall of the home, a thing that has a back turns it to the wall. */
  function backToWall(t) {
    if (t.turned || !t.p.solid || !['seats', 'home', 'kitchen', 'craft'].includes(t.p.cat) || t.p.small || !D.inHome(t.q.x, t.q.z)) return;
    const deep = -t.box.min.z * t.q.s + 0.28; let best = null;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, dx = Math.sin(a), dz = Math.cos(a); for (let d = 0.1; d < deep; d += 0.08) if (D.wallAt(t.q.x + dx * d, t.q.z + dz * d)) { if (!best || d < best.d - 0.05) best = { d, x: dx, z: dz, n: 1 }; else if (d < best.d + 0.05) { best.x += dx; best.z += dz; } break; } }
    if (best) t.q.r = Math.atan2(-best.x, -best.z);
  }

  // ---- in the hand ---------------------------------------------------------------------------------------------------------------------
  function pickUp(t, x, y, { team = [], fresh = false, rise = 0 } = {}) {
    const { q } = t, s = V(q.x, q.y, q.z).project(D.camera), p = fresh ? null : D.meet(x, y, q.y);
    const riders = ridersOf(t), others = team.filter((o) => o !== t && !riders.some((r) => r.t === o)).map((o) => ({ t: o, dx: o.q.x - q.x, dz: o.q.z - q.z, lift: o.q.y - surface(o.q.x, o.q.z, o, o.q.y), riders: ridersOf(o) }));
    held = { t, dx: p ? q.x - p.x : 0, dz: p ? q.z - p.z : 0, sx: fresh ? 0 : ((s.x + 1) / 2) * innerWidth - x, sy: fresh ? 0 : ((1 - s.y) / 2) * innerHeight - y, lift: fresh ? (t.p.hang ?? 0) : q.y - surface(q.x, q.z, t, q.y), riders, others, moved: fresh, r: q.r, rise, x, y };
    held.with = new Set([t, ...riders.map((r) => r.t), ...others.flatMap((o) => [o.t, ...o.riders.map((r) => r.t)])]);
    D.lift(...held.with);
  }
  function move(x, y, free = false) {
    if (!held) return;
    const { t } = held, { q } = t; held.x = x; held.y = y; y -= held.rise;
    if (t.p.wall) {
      D.pointAt(x + held.sx, y + held.sy); const hit = wallHit(t);
      if (hit) { hang(t, hit); held.moved = true; return placed(); }
      if (t.onWall && !held.fresh) return;   // (it stays on its wall until it comes to another)
    }
    // the nearest level under the pointer that would take it
    let best = null;
    const from = D.camera.position, offer = (level, ok) => { const m = D.meet(x, y, level); if (!m) return; const nx = m.x + held.dx, nz = m.z + held.dz, d = m.distanceTo(from); if ((!best || d < best.d - 0.01) && ok(nx, nz)) best = { d, x: nx, z: nz, y: level }; };
    if (!t.home) { for (const s of tops(t, held.with)) offer(s.y, (a, b) => over(s.o, a, b, s.grow)); if (D.floors) for (const H of D.floors()) offer(H, (a, b) => D.inHome(a, b) && Math.abs(D.floorAt(a, b) - H) < 0.02); else { const H = D.homeFloor(); if (H) offer(H, (a, b) => D.inHome(a, b)); } }
    if (D.floors) { if (!best) offer(D.homeFloor(), () => true); } else { offer(0, (a, b) => t.home || !D.inHome(a, b)); if (!best) offer(0, () => true); }
    if (!best) return;
    const P = D.reach(), f = Math.hypot(best.x, best.z); if (f > P) { best.x *= P / f; best.z *= P / f; best.y = surface(best.x, best.z, t, 0.2); }
    if (D.keepIn) { const on = { ...q, x: best.x, z: best.z }; D.keepIn(on, t.p); if (on.x !== best.x || on.z !== best.z) { best.x = on.x; best.z = on.z; best.y = surface(on.x, on.z, t, best.y + 0.6); } }
    q.x = best.x; q.z = best.z; q.y = best.y + held.lift; if (t.p.wall) q.y = best.y + 1.35; held.moved = true; hideLines();
    if (opts.lines && !free) { q.r = held.r; if (!join(t, held.r) && !t.p.kit) { lineUp(t); backToWall(t); } else if (t.p.kit) fence(q); }
    placed();
  }
  function placed() {
    const { t, riders, others } = held; fence(t.q, 0, t.p); D.stand(t); carry(t, riders);
    for (const o of others) { const c = o.t.q; c.x = t.q.x + o.dx; c.z = t.q.z + o.dz; fence(c); c.y = o.t.p.wall ? c.y : surface(c.x, c.z, o.t, t.q.y + 0.3) + o.lift; D.stand(o.t); carry(o.t, o.riders); }
    D.moved();
  }
  function drop() { if (!held) return null; const h = held; held = null; hideLines(); return h; }

  // ---- drawing a row with a finger ------------------------------------------------------------------------------------------------------
  let stroke = null;
  const ground = (x, y) => { if (D.floors) { for (const y0 of D.floors().slice().sort((a, b) => b - a)) { const m = D.meet(x, y, y0); if (m && D.inHome(m.x, m.z) && Math.abs(D.floorAt(m.x, m.z) - y0) < 0.02) return m.clone(); } return null; } const H = D.homeFloor(), m = H ? D.meet(x, y, H) : null; if (m && D.inHome(m.x, m.z)) return m.clone(); return D.meet(x, y, 0)?.clone() ?? null; };
  /** Begins a stroke of copies of a thing like `q`. `put(q)` stands one more and gives it back, or null when the den is full. */
  function begin(q, p, x, y, put) { const m = ground(x, y); if (!m) return; stroke = { q, p, put, at: m.clone(), last: null, n: 0, r: q.r, made: [] }; if (p.ends && opts.lines) { let least = 0.6; for (const o of D.things) for (const e of o.p.ends ?? []) { const [X, Z] = outside(o.q, ...e), d = Math.hypot(X - m.x, Z - m.z); if (d < least) { least = d; stroke.at.set(X, 0, Z); } } } if (p.strew) seed(m.x, m.z); }
  const lay = (x, z, r, s, b) => { if (Math.hypot(x, z) > D.reach() || (D.keepIn && !D.inHome(x, z))) return null; const q = { ...stroke.q, x, z, y: 0, r, s }; const t = stroke.put(q); if (!t) return null; q.y = surface(x, z, t, 0.5) + (stroke.p.hang ?? 0); D.stand(t); stroke.made.push(t); stroke.n++; return t; };
  const seed = (x, z) => { const k = stroke.n; lay(x + (k ? (Math.random() - 0.5) * 0.3 : 0), z + (k ? (Math.random() - 0.5) * 0.3 : 0), Math.random() * TAU, stroke.q.s * (0.82 + Math.random() * 0.36)); stroke.last = V(x, 0, z); };
  function draw(x, y) {
    if (!stroke) return; const m = ground(x, y); if (!m) return; const { p, q } = stroke;
    for (let guard = 0; guard < 60; guard++) {
      if (p.strew) { const g = p.strew * q.s, d = m.distanceTo(stroke.last); if (Math.hypot(m.x - stroke.last.x, m.z - stroke.last.z) < g) break; const k = g / d; seed(stroke.last.x + (m.x - stroke.last.x) * k, stroke.last.z + (m.z - stroke.last.z) * k); continue; }
      const [axis, long] = p.run ?? ['x', Math.max(0.3, (stroke.q.w0 ?? 1))], L = long * q.s, dx = m.x - stroke.at.x, dz = m.z - stroke.at.z, d = Math.hypot(dx, dz); if (d < L * (stroke.n ? 0.92 : 0.6)) break;
      let a = Math.atan2(-dz, dx); if (opts.lines) { const step = p.kit ? HALF : Math.PI / 12; a = Math.round(a / step) * step; }
      const ux = Math.cos(a), uz = -Math.sin(a), t = lay(stroke.at.x + ux * L / 2, stroke.at.z + uz * L / 2, axis === 'x' ? a : a + HALF, q.s); if (!t) break; stroke.at.x += ux * L; stroke.at.z += uz * L;
    }
  }
  function end() { const s = stroke; stroke = null; return s; }

  /** Somewhere clear for something new, near what is being looked at. */
  function spotFor(p, at, r0 = 0) {
    const r = Math.max(0.35, p.solid ?? 0.4) + r0, spot = [at.x, at.z]; let least = Infinity;
    for (let i = 0; i < 90; i++) { const a = i * 2.4, d = 0.42 * Math.sqrt(i), x = at.x + Math.cos(a) * d, z = at.z + 0.9 + Math.sin(a) * d; if (Math.hypot(x, z) > D.reach() - 0.4 || (D.keepIn && !D.inHome(x, z))) continue; let crowd = d * 0.12; if (!p.flat && !p.pass) for (const t of D.things) if (!t.p.flat && !t.p.wall) crowd += Math.max(0, r + (t.p.solid ?? 0.25) * t.q.s - Math.hypot(t.q.x - x, t.q.z - z)); if (D.wallAt(x, z) && !p.small) crowd += 1; if (crowd < least) { least = crowd; spot[0] = x; spot[1] = z; } }
    return spot;
  }
  return { opts, surface, ridersOf, carry, fence, pickUp, move, drop, hideLines, findWall, hang, rehang, begin, draw, end, spotFor, join, get held() { return held; }, get drawing() { return !!stroke; } };
}
