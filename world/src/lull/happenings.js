// What flies, floats, swings and glows on Lull for a while: seeds, petals, lanterns, a leaf on the water, bells, and the small lights
// that stand over each place. Everything here is made of Lull's own pieces (picture.js, `one` and `piece`).
import * as THREE from '../../vendor/three/three.module.js';
import { calm, V } from '../places/kit.js';
import { frameAt, apart } from './me.js';
import { page, rules } from './land.js';

/** A turn in three.js's axes, in Lull's (which count the other way round). */
const turned = (q) => [q.z, -q.x, -q.y, q.w];
const more = (q, axis, a) => { const s = Math.sin(a / 2), b = [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)], [x, y, z, w] = q, [X, Y, Z, W] = b; return [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]; };

export function createHappenings({ picture, land, me }) {
  const { lib, marks } = land.place, on = new Set(), SEED = lib.seed[0].m, PETAL = lib.petal[0].m, pad = land.models.findIndex((m) => m[1] === 'pad_3'), q = new THREE.Quaternion(), here = V(), up = V(), a = V(), b = V();
  const box = (k) => land.models[k][3];
  /** p: where (three.js's axes from the planet's middle), v: how fast, and step(p, v, t, dt) → how large, or 0 when it's over. */
  function fly(k, p, v, size, flags, step) {
    const o = picture.one(k, { at: rules(p), size: size || 0.001, flags, turn: turned(frameAt(up.copy(p).normalize(), q)) }); if (!o) return null; const spin = Math.random() * 6, base = turned(q); let t = 0;
    const it = { p, v, tick(dt) { t += dt; const s = step(p, v, t, dt); if (!(s > 0)) { o.gone(); on.delete(it); return; } o.at(rules(p)); o.size(s); o.turn(more(base, [0, 0, 1], spin + t * 0.5)); } }; on.add(it); return it;
  }
  const wind = (p, t, out) => { up.copy(p).normalize(); b.set(0.31, 0.94, -0.12).cross(up).normalize(); return out.copy(b).multiplyScalar(0.7 + 0.4 * Math.sin(t * 0.7 + p.x)).addScaledVector(up, 0.3 * Math.sin(t * 1.3 + p.z * 2)); };
  const around = (way, high, r) => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * r).add(a.copy(way).multiplyScalar(160 + high));
  const api = {
    turned,
    /** Small lights that rise from someone and drift off. */
    seeds(n, way = me.here(V()), high = null) { const g = high ?? land.heightAt(way) + 1.3; for (let i = 0; i < n; i++) { const late = Math.random() * 1.2; fly(SEED, around(way, g, 0.35), V(), 0, 16, (p, v, t, dt) => { if (t < late) return 0.001; const k = (t - late) / 11; wind(p, t, v); p.addScaledVector(v, dt * 0.7).addScaledVector(up.copy(p).normalize(), dt * 0.8); return k > 1 ? 0 : 0.42 * Math.sin(Math.PI * Math.min(1, k * 1.02 + 0.02)) ** 0.4; }); } },
    petals() { const at = me.here(V()), g = land.heightAt(at); for (let i = 0; i < 150; i++) { const late = Math.random() * 7, p = around(at, g + 13, 13); fly(PETAL, p, V(), 0, 1, (p_, v, t, dt) => { if (t < late) return 0.001; const h = p_.length() - 160 - land.heightAt(up.copy(p_).normalize()); if (h > 0.05) { wind(p_, t, v); p_.addScaledVector(v, dt * 0.8).addScaledVector(up.copy(p_).normalize(), -dt * (0.9 + (i % 5) * 0.12)); } return t > 32 ? 0 : 1.6 * Math.min(1, (32 - t) / 3); }); } },
    /** A lantern goes up from before you and hangs there a while. */
    lantern(size = 1) { const at = me.here(V()), f = V(Math.sin(me.S.yaw), 0, Math.cos(me.S.yaw)).applyQuaternion(me.back), g = land.heightAt(at), aim = 5 + Math.random() * 5, side = V().crossVectors(at, f).multiplyScalar((Math.random() - 0.5) * 3); for (const part of lib.lantern) { const p = a.copy(at).multiplyScalar(160 + g + 1.2).addScaledVector(f, 1.6 + aim * 0.25).add(side).clone(), from = p.length(); fly(part.m, p, V(), size, 0, (p_, v, t) => { const k = Math.min(1, t / 9), h = from + aim * (1 - (1 - k) ** 2.4) + (calm ? 0 : 0.12 * Math.sin(t * 0.8)); p_.setLength(h); return t > 240 ? 0 : size * Math.min(1, t * 2, (240 - t) / 3); }); } },
    /** A leaf with someone's words goes down the water. Says where it is, for the words to follow. */
    leaf(toward, move) { const at = me.here(V()), to = a.copy(toward).clone(), dir = to.clone().addScaledVector(at, -to.dot(at)).normalize(); let way = null; for (let d = 1; d < 22 && !way; d += 0.3) { b.copy(at).multiplyScalar(Math.cos(d / 160)).addScaledVector(dir, Math.sin(d / 160)); if (land.isWater(b)) way = b.clone(); } if (!way) return false; way.addScaledVector(dir, 0.5 / 160).normalize(); const p = way.clone().multiplyScalar(160 + land.waterAt(way) + 0.03), pace = V(); picture.ripple(rules(p), 0.6);
      fly(pad, p, V(), 0.3, 0, (p_, v, t, dt) => { up.copy(p_).normalize(); pace.copy(dir).addScaledVector(up, -dir.dot(up)).normalize(); const turn = Math.sin(t * 0.4) * 0.5; b.copy(up).cross(pace); b.multiplyScalar(turn).add(pace).normalize(); a.copy(p_).addScaledVector(b, dt * 0.35).normalize(); if (land.isWater(a)) p_.copy(a).multiplyScalar(160 + land.waterAt(a) + 0.03 + 0.01 * Math.sin(t * 2)); else dir.applyAxisAngle(up, dt * 1.5); const s = t > 26 ? 0 : 0.34 * Math.min(1, t * 2, (26 - t) / 2); move(s ? p_ : null, Math.min(1, t, (20 - t) / 4)); return s; }); return true; },
    /** The nearest full seed clock lets go; false when there is none within reach. */
    blow() {
      const at = me.here(here), eye = a.copy(at).multiplyScalar(160 + me.S.feet + 1.4).clone(); let best = 26, who = -1; for (const i of marks.full) { if (away.has(i)) continue; const d = page([picture.data[24 * i], picture.data[24 * i + 1], picture.data[24 * i + 2]], b).distanceTo(eye); if (d < best) { best = d; who = i; } } if (who < 0) return false;
      const o = picture.piece(who), k = land.model[who], B = box(k), mid = [0, 1, 2].map((i) => ((B[i] + B[i + 3]) / 2) * o.size[0]), c = page(o.at, V()), f = new THREE.Quaternion(-o.turn[1], -o.turn[2], o.turn[0], o.turn[3]), r = ((B[3] - B[0]) / 2) * o.size[0]; c.add(page([mid[0], mid[1], mid[2] - 160], V()).applyQuaternion(f)); o.set({ size: [0, 0, 0] }); away.set(who, { o, t: 70 });
      const out = c.clone().sub(eye).normalize(); for (let i = 0; i < 130; i++) { const d = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), p = c.clone().addScaledVector(d, r * 0.95), v = out.clone().multiplyScalar(1.2 + Math.random() * 2.2).addScaledVector(d, 0.8), w = V(), life = 14 + Math.random() * 9; fly(SEED, p, v, 1, 0, (p_, v_, t, dt) => { v_.multiplyScalar(Math.exp(-dt * 0.7)); wind(p_, t, w); p_.addScaledVector(v_, dt).addScaledVector(w, dt * 0.9); return t > life ? 0 : Math.min(1, (life - t) / 2); }); } return true;
    },
    /** A bell swings: '1' to '8'. */
    swing(name, strong = 1) { const list = (marks.bells[name] ?? []).map((i) => bells.get(i) ?? bells.set(i, picture.piece(i)).get(i)); if (!list.length || calm) return; let t = 0; const it = { tick(dt) { t += dt; const k = strong * Math.exp(-t / 5) * 0.34; list.forEach((o, i) => o.set({ turn: k < 0.004 ? o.turn : more(o.turn, [0, 1, 0], k * Math.sin(t * 2.4 - i * 0.7) * (1 + i * 0.3)) })); if (k < 0.004) on.delete(it); } }; on.add(it); },
    /** Lights that stand over a place, so you find it. */
    beacon(way) { const g = Math.max(land.heightAt(way), land.waterAt(way)), list = [0, 1, 2].map((i) => picture.one(SEED, { at: rules(a.copy(way).multiplyScalar(160 + g + 2)), size: 0.42, flags: 16 })); const f = frameAt(way).clone(); beacons.push({ way, g, f, list }); },
    tick(dt, t) { for (const it of [...on]) it.tick(dt); for (const [i, x] of away) if ((x.t -= dt) <= 0) { x.o.set({ size: x.o.size }); away.delete(i); } me.here(here); for (const B of beacons) { if (apart(B.way, here) > 55) continue; B.list.forEach((o, i) => { const k = t * 0.5 + i * 2.09; o.at(rules(a.set(Math.sin(k) * 0.5, 0, Math.cos(k) * 0.5).applyQuaternion(B.f).add(b.copy(B.way).multiplyScalar(160 + B.g + 2.4 + 0.25 * Math.sin(t * 0.9 + i * 2))))); }); } },
  };
  const away = new Map(), bells = new Map(), beacons = [];
  return api;
}
