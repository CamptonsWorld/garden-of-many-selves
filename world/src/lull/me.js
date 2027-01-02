// Walking on a ball. Whoever walks always stands upright at the top of the picture, and the planet turns under their feet:
// so the figure, its cloth and its gaze work as they do everywhere else in the Garden, and "straight on" goes round the world.
//   turn   how the planet lies now (planet's own axes → the picture's)
//   feet   how high they stand, metres from R
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, V } from '../places/kit.js';
import { Animator } from '../figure/animator.js';
import { R } from './land.js';

const UP = V(0, 1, 0), damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const MIDDLE = V(0, -R, 0);
/** Metres along the ground between two ways. */
export const apart = (a, b) => R * Math.acos(clamp(a.dot(b), -1, 1));
/** Upright at a way: the landing place's own axes carried there along the shortest way. */
export const frameAt = (w, out = new THREE.Quaternion()) => out.setFromUnitVectors(UP, w);
const LEAP = 4.3, PULL = 3.3;      // (things are light here: a leap goes nearly three metres up, and takes its time)

export function createMe({ land, solids = [], man, springs, own, camera, calm }) {
  const turn = new THREE.Quaternion(), back = new THREE.Quaternion(), step = new THREE.Quaternion(), axis = V(), w = V(), a = V(), b = V(), body = man.object, animator = new Animator(man);
  const S = { yaw: Math.PI, speed: 0, feet: 0, shown: 0, rise: 0, air: 0, still: 0, clock: 0 };
  const eye = { yaw: Math.PI, pitch: 0.16, want: 4.6, far: 4.6, pivot: V(), still: 9 };
  const keys = new Set(), stick = { x: 0, y: 0 }, KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  let goal = null, stuck = 0, leap = false, lastYaw = S.yaw, turnRate = 0, lastSpeed = 0, accel = 0, sitting = null, sitK = 0;

  /** The way (planet's axes) under a point of the picture. */
  const wayAt = (p, out = V()) => out.copy(p).sub(MIDDLE).normalize().applyQuaternion(back);
  const here = (out = V()) => out.copy(UP).applyQuaternion(back);
  const floor = (way) => { let h = land.heightAt(way); for (const s of solids) if (s.top && way.dot(s.way) > s.cos) h = Math.max(h, s.top(way)); return h; };
  /** May someone be here, with their feet at this height? */
  function free(way, feet) {
    if (land.heightAt(way) > feet + 0.62 || land.isWater(way)) return false;
    for (const s of solids) if (way.dot(s.way) > s.cos && s.hits?.(way, feet)) return false;
    return feet > land.heightAt(way) + 2.2 || !land.isShut(way);
  }
  /** Turns the planet so that the one who walks goes `far` metres toward a heading of the picture. */
  function go(dx, dz, far) { const l = Math.hypot(dx, dz) || 1; axis.set(dx / l, 0, dz / l).cross(UP).normalize(); step.setFromAxisAngle(axis, far / R); turn.premultiply(step).normalize(); back.copy(turn).invert(); return step; }
  const carried = [];      // (things that keep their own places in the picture, such as a friend's familiar: see carry)
  function carry(q) {
    for (const s of ['l', 'r']) { const p = animator.lock?.[s]; if (p) p.sub(MIDDLE).applyQuaternion(q).add(MIDDLE); }
    for (const f of carried) f((p) => p.sub(MIDDLE).applyQuaternion(q).add(MIDDLE));
  }
  function tryGo(dx, dz, far) {
    const l = Math.hypot(dx, dz) || 1; w.set(dx / l, 0, dz / l).multiplyScalar(far / R).add(UP).normalize().applyQuaternion(back);
    if (!free(w, S.feet) && free(here(b), S.feet)) return false;
    carry(go(dx, dz, far).clone());
    return true;
  }

  function update(dt, frozen) {
    S.clock += dt;
    let x = 0, y = 0, quick = false, heading = eye.yaw;
    if (!frozen && !sitting) {
      x = stick.x; y = stick.y;
      for (const k of keys) if (KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
      const l = Math.hypot(x, y);
      if (l > 0.05) { goal = null; quick = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.96; if (l > 1) { x /= l; y /= l; } }
      else if (goal) {
        a.copy(goal.way).applyQuaternion(turn); const far = R * Math.acos(clamp(a.y, -1, 1));
        if (far < goal.best - 0.1) { goal.best = far; stuck = 0; } else stuck += dt;
        if (far < (goal.near ?? 0.3) || stuck > 1.2) { const g = goal; goal = null; stuck = 0; if (far < (g.near ?? 0.3) + 0.8) g.then?.(); } else { heading = Math.atan2(a.x, a.z); x = 0; y = 1; quick = far > 7; }
      }
    }
    const big = Math.hypot(x, y), dirX = Math.sin(heading) * y - Math.cos(heading) * x, dirZ = Math.cos(heading) * y + Math.sin(heading) * x;
    const want = big < 0.05 ? 0 : (quick ? 4.6 : 1.9) * big, grounded = S.rise === 0 && S.air === 0;
    S.speed = damp(S.speed, want, grounded ? (want > S.speed ? 7 : 10) : 1.5, dt); if (S.speed < 0.02) S.speed = 0;
    if (big > 0.05) S.yaw += wrap(Math.atan2(dirX, dirZ) - S.yaw) * Math.min(1, dt * 10);
    if (S.speed) {
      const far = S.speed * dt, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw);
      if (!tryGo(fx, fz, far)) { let slid = false; for (const t of [0.6, -0.6, 1.15, -1.15]) if (tryGo(Math.sin(S.yaw + t), Math.cos(S.yaw + t), far * Math.cos(t))) { slid = true; break; } if (!slid) S.speed *= Math.exp(-dt * 14); }
    }
    // up and down
    const g = floor(here(w));
    if (leap && grounded) { S.rise = LEAP; S.air = 1e-3; animator.enter(animator.oneShot('jumpStart', 'Jump_Start', { from: animator.info.Jump_Start.launch ?? 0.35, to: 1, rate: 0.8 }), 0.08); }
    leap = false;
    if (S.air > 0) {
      S.air += dt; S.feet += S.rise * dt; S.rise -= PULL * dt;
      if (animator.state.kind === 'jumpStart' && (animator.state.done || S.air > 0.45)) animator.enter(animator.oneShot('air', 'Jump_Loop', { loop: true }), 0.3);
      if (S.feet <= g && S.rise < 0) { S.feet = g; S.rise = 0; S.air = 0; const l = animator.oneShot('land', 'Jump_Land', { from: animator.info.Jump_Land.contact ?? 0, to: 0.7, rate: 1.3 }); animator.enter(l, 0.1); S.landing = 0.35; }
      S.shown = S.feet;
    } else {
      if (g < S.feet - 0.8) { S.air = 1e-3; S.rise = 0; } else S.feet = g;
      S.shown = damp(S.shown, S.feet, 11, dt);
      if (S.landing > 0) { S.landing -= dt; if (S.landing <= 0 || want > 0.3 && S.landing < 0.2) { S.landing = 0; animator.enter(animator.locoState({ strafe: false }), 0.25); } }
    }
    const onFeet = S.air === 0;
    turnRate = damp(turnRate, wrap(S.yaw - lastYaw) / Math.max(dt, 1e-3), 10, dt); accel = damp(accel, (S.speed - lastSpeed) / Math.max(dt, 1e-3), 6, dt); lastYaw = S.yaw; lastSpeed = S.speed;
    sitK = damp(sitK, sitting ? 1 : 0, 4, dt); if (sitK < 0.002) sitK = 0;
    body.position.set(0, S.shown, 0); body.rotation.set(0, S.yaw, 0); body.updateMatrixWorld(true);
    animator.update(dt, { speed: onFeet ? S.speed : 0, moveAngle: 0, grounded: onFeet });
    animator.relaxHands(S.speed); animator.uprightTrunk(dt, S.speed, onFeet ? 1 : 0.3);
    camera.getWorldDirection(a); animator.lookToward(dt, a, onFeet && !sitting ? clamp(1 - (S.speed - 1.6) / 2) : 0);
    animator.armClearance(dt); animator.leanInto(dt, turnRate, S.speed, accel);
    animator.placeFeet(dt, footing, S.shown, onFeet ? 1 - sitK : 0);
    posed?.(sitK, dt, S.clock);
    body.updateMatrixWorld(true);
    springs?.update(dt, breeze, () => S.shown); own?.update(dt);
  }
  let posed = null;
  const breeze = (x, y, z, out) => out.set(0.28 + 0.22 * Math.sin(S.clock * 0.6), S.air > 0 ? -S.rise * 0.25 : 0, 0.12 * Math.sin(S.clock * 0.43));
  const flat = { y: 0, normal: V(0, 1, 0) }, other = { y: 0, normal: V(0, 1, 0) }; let which = 0;
  function footing(x, z) { const o = (which ^= 1) ? flat : other, h = floor(wayAt(a.set(x, S.feet, z), b)); o.y = Math.max(S.feet - 0.3, Math.min(S.feet + 0.3, h)) - (x * x + z * z) / (2 * R); return o; }

  // ---- the eye ---------------------------------------------------------------------------------------------------------------
  /** Is there something at this point of the picture that an eye can't be in? */
  function full(p) { const h = p.distanceTo(MIDDLE) - R; wayAt(p, b); const g = Math.max(land.heightAt(b), land.waterAt(b)); return h < g + 0.3 || (h < g + 1.35 && land.isShut(b)); }
  /** How far the eye could go back from here, looking this way. */
  function room(yaw, pitch, most = eye.want) { const k = innerWidth > innerHeight && !sitting ? 0.5 : 0, c = Math.cos(pitch); a.set(-Math.cos(yaw) * k, S.shown + 1.42, Math.sin(yaw) * k); for (let t = 0.5; t <= most; t += 0.25) if (full(w.set(a.x - Math.sin(yaw) * c * t, a.y + Math.sin(pitch) * t, a.z - Math.cos(yaw) * c * t))) return t; return most; }
  /** Looks that way, or as near to it as leaves the eye some room. */
  function aim(yaw, pitch = 0.16) { let best = -1; for (const p of [0, 0.1, 0.22, 0.45]) for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) { const k = Math.min(1, room(yaw + t, pitch + p) / 4) - Math.abs(t) * 0.25 - p * 0.3; if (k > best + 0.01) { best = k; eye.yaw = yaw + t; eye.pitch = pitch + p; } } eye.still = 0; }
  function look(dt) {
    const wide = innerWidth > innerHeight, sit = sitK;
    a.set(0, S.shown + 1.42 - sit * 0.42, 0);
    if (!eye.pivot.y) eye.pivot.copy(a); eye.pivot.y = damp(eye.pivot.y, a.y, 7, dt);
    eye.still += dt;
    const off = wrap(S.yaw - eye.yaw);
    if (eye.still > 1 && S.speed > 0.4 && Math.abs(off) < 2.3) eye.yaw += off * Math.min(1, dt * 1.1);
    const c = Math.cos(eye.pitch), dir = V(-Math.sin(eye.yaw) * c, Math.sin(eye.pitch), -Math.cos(eye.yaw) * c), side = V(-Math.cos(eye.yaw), 0, Math.sin(eye.yaw));
    const from = V().copy(eye.pivot).addScaledVector(side, wide ? 0.5 * (1 - sit) : 0), most = eye.want * (wide ? 1 : 1.12) * (1 + sit * 0.35);
    let clear = most; for (let t = 0.5; t <= most; t += 0.25) if (full(w.copy(from).addScaledVector(dir, t))) { clear = Math.max(0.7, t - 0.3); break; }
    eye.far = clear < eye.far ? damp(eye.far, clear, 16, dt) : damp(eye.far, clear, 2.5, dt);
    camera.position.copy(from).addScaledVector(dir, eye.far);
    camera.up.copy(UP);
    camera.lookAt(from.x - dir.x * 6, from.y - dir.y * 6 + 0.35, from.z - dir.z * 6);
    camera.fov = wide ? 50 : 62;
    body.visible = camera.position.distanceTo(eye.pivot) > 0.62;
  }

  return {
    S, eye, turn, back, keys, stick, body, animator, carried, here, wayAt, floor, free,
    update, look, aim,
    set pose(fn) { posed = fn; },
    get sitting() { return sitting; }, get sitK() { return sitK; },
    /** Stands someone at a way, facing a heading of the chart's axes carried there. */
    stand(way, heading, now = true) {
      // (the planet is turned so that the way is at the top, and the chart's own "ahead" stays ahead)
      turn.copy(frameAt(way)).invert(); back.copy(turn).invert(); S.yaw = lastYaw = heading; S.speed = 0; S.air = S.rise = 0; S.feet = S.shown = floor(way); goal = null; animator.lock = animator.lockOff = null;
      if (now) { eye.yaw = heading; eye.pivot.set(0, 0, 0); eye.far = eye.want; }
    },
    sit(spot) { sitting = spot; goal = null; S.speed = 0; keys.clear(); if (spot) { S.yaw = spot.heading; } },
    go(way, near, then) { goal = { way: way.clone(), best: 1e9, near, then }; stuck = 0; },
    get bound() { return goal; },
    leap() { if (!sitting) leap = true; },
    still() { keys.clear(); stick.x = stick.y = 0; goal = null; },
    key(code, on) { if (code === 'Space') { if (on) this.leap(); return true; } if (!KEYS[code] && !/^Shift/.test(code)) return false; if (on) keys.add(code); else keys.delete(code); return true; },
    drag(dx, dy) { eye.yaw -= dx; eye.pitch = clamp(eye.pitch + dy, -0.42, 1.15); eye.still = 0; },
    zoom(k) { eye.want = clamp(eye.want + k * 0.45, 2, 11); },
    /** Where a tap on the ground lands, as a way, or null for the sky. */
    hit(ray) { const o = V().copy(ray.origin).sub(MIDDLE), r = R + Math.max(0.1, S.feet), q = o.dot(ray.direction), d = q * q - o.lengthSq() + r * r; if (d < 0) return null; const t = -q - Math.sqrt(d); return t < 0 || t > 30 ? null : wayAt(V().copy(ray.origin).addScaledVector(ray.direction, t)); },
  };
}

/**
 * The same two places for everyone: what goes out over the line is where someone is on the planet (x, y, z from its middle,
 * less R on the up axis so the numbers stay small) and which way they face there. This says it and reads it.
 */
export function placing(me) {
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = V(), u = V();
  const way = (p, out) => out.fromArray(p).normalize();
  return {
    tell() { const at = me.here(v), h = me.S.feet; u.set(Math.sin(me.S.yaw), 0, Math.cos(me.S.yaw)).applyQuaternion(me.back).applyQuaternion(frameAt(at, q).invert()); const k = R + h; return { p: [at.x * k, at.y * k, at.z * k], r: Math.atan2(u.x, u.z) }; },
    /** Where that is in the picture now. */
    at: (p, out) => out.fromArray(p).applyQuaternion(me.turn).add(MIDDLE),
    /** ...and which way they face, for a figure that is first turned about its own up and then stood on the ball. */
    yaw(p, r) { way(p, v); u.set(Math.sin(r), 0, Math.cos(r)).applyQuaternion(frameAt(v, q)).applyQuaternion(me.turn); v.applyQuaternion(me.turn); u.applyQuaternion(q2.setFromUnitVectors(UP, v).invert()); return Math.atan2(u.x, u.z); },
    up: (at, out) => out.copy(at).sub(MIDDLE).normalize(),
    tilt(at, yaw, out) { v.copy(at).sub(MIDDLE).normalize(); return out.setFromUnitVectors(UP, v).multiply(q2.setFromAxisAngle(UP, yaw)); },
    /** Could the eye see this point, or does the planet stand between? */
    seen(at, from) { u.copy(at).sub(from); const l = u.length(); u.divideScalar(l); v.copy(from).sub(MIDDLE); const t = -v.dot(u); if (t <= 0 || t >= l) return true; return v.addScaledVector(u, t).length() > R - 0.4; },
    carried: me.carried,
  };
}
