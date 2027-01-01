// Who else lives here: lantern-headed people going about their evening, a gentle giant with a garden on its back,
// balloons, and small lights over the night side. They live in the planet's own axes and never ask for anything.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, rng, V } from '../places/kit.js';
import { apart, cellOf, dayAt, frameAt, LAKE, R, SEA, wayOf } from './plan.js';

const UP = V(0, 1, 0);
export function makeLife({ ground, shape, paint, lean }) {
  const group = new THREE.Group(), r = rng(77), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(), b = V();
  const put = (o, way, high, yaw, tip = 0) => { o.position.copy(way).multiplyScalar(R + high); frameAt(way, o.quaternion).multiply(q2.setFromAxisAngle(UP, yaw)); if (tip) o.quaternion.multiply(q2.setFromAxisAngle(a.set(1, 0, 0), tip)); };
  /** One who walks about near home. */
  const walker = (o, home, reach, pace, more = {}) => ({ o, home: home.clone(), way: home.clone(), yaw: r() * 6.28, want: 0, wait: r() * 4, reach, pace, high: ground.heightAt(home), step: r() * 6, go: 0, bow: 0, ...more });
  const list = [];
  [[2.8, -5.2, 2], [-3.6, -9.5, 2.5], [13, -17, 3], [20.5, -21, 3], [16, -29, 3], [-15, -17, 2.5], [24, -27, 2.5], [-2.5, 5, 3]].forEach(([x, z, reach], i) => { const m = new THREE.Mesh(shape(`person${i % 3}`), paint); m.castShadow = true; group.add(m); list.push(walker(m, wayOf(x, z), reach, 0.42 + r() * 0.2)); });
  const beast = new THREE.Group(), trunk = new THREE.Mesh(shape('giant'), paint), legs = [[-1, 1.3], [1, 1.3], [-1, -1.35], [1, -1.35]].map(([x, z]) => { const l = new THREE.Mesh(shape('giantLeg'), paint); l.geometry = l.geometry.clone().translate(0, -1.55, 0); l.position.set(x * 0.95, 1.55, z); l.castShadow = true; beast.add(l); return l; });
  trunk.castShadow = true; beast.add(trunk); beast.scale.setScalar(1.15); group.add(beast);
  const giant = walker(beast, wayOf(-9.5, 7.5), 5.5, 0.55, { big: true }); list.push(giant);
  function free(way, big) { const h = ground.heightAt(way); return h > SEA + 0.3 && ground.info[cellOf(way)].dP > 9 && (!big || apart(way, LAKE.way) > 19); }
  function walk(m, dt, near) {
    m.wait -= dt; if (m.wait < 0) { m.go = m.go ? 0 : 1; m.wait = m.go ? 3 + r() * 6 : 2 + r() * 7; m.want = m.yaw + (r() - 0.5) * 2.4; }
    frameAt(m.way, q);
    if (apart(m.way, m.home) > m.reach) { a.copy(m.home).applyQuaternion(q2.copy(q).invert()); m.want = Math.atan2(a.x, a.z); }
    // (someone close by: they stop, turn to them and dip their lantern)
    let hello = false;
    if (near && !m.big && apart(m.way, near) < 2) { a.copy(near).applyQuaternion(q2.copy(q).invert()); m.want = Math.atan2(a.x, a.z); hello = true; }
    m.yaw += Math.atan2(Math.sin(m.want - m.yaw), Math.cos(m.want - m.yaw)) * Math.min(1, dt * (m.big ? 0.6 : 2.5));
    m.bow += ((hello ? 1 : 0) - m.bow) * Math.min(1, dt * 3);
    const going = m.go && !hello;
    if (going) { b.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)).applyQuaternion(q); a.copy(m.way).addScaledVector(b, (m.pace * dt) / R).normalize(); const ahead = b.multiplyScalar((m.big ? 2.2 : 0.5) / R).add(a).normalize(); if (free(ahead, m.big) && Math.abs(ground.heightAt(ahead) - m.high) < 0.8) { m.way.copy(a); m.step += dt * (m.big ? 2.1 : 7); } else { m.want = m.yaw + 2.2; m.wait = 2; } }
    const g = m.big ? (ground.heightAt(m.way) * 2 + m.high * 0) / 2 : ground.heightAt(m.way); m.high += (g - m.high) * Math.min(1, dt * (m.big ? 1.6 : 8));
    put(m.o, m.way, m.high + (going && !m.big ? 0.035 * Math.abs(Math.sin(m.step)) : m.big ? 0.03 * Math.sin(m.step * 2) : 0), m.yaw, m.bow * 0.32);
  }
  const sway = (dt) => { giant.ease = (giant.ease ?? 0) + ((giant.go ? 1 : 0) - (giant.ease ?? 0)) * Math.min(1, dt * 2); legs.forEach((l, i) => { l.rotation.x = Math.sin(giant.step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.34 * giant.ease; }); };
  // balloons
  const floats = [[-7, -16, 13, 0], [9, -21, 16, 1], [22, -10, 12, 2], [-20, -6, 17, 1], [3, -38, 15, 0], [-5, 20, 14, 2]].map(([x, z, high, k]) => { const m = new THREE.Mesh(shape(`balloon${k}`), paint); m.castShadow = true; group.add(m); return { m, way: wayOf(x, z), high, k: r() * 6.28, axis: a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().clone() }; });
  // small lights, mostly over the night side
  const N = lean ? 260 : 520, pos = new Float32Array(N * 3), seeds = Array.from({ length: N }, () => { for (;;) { a.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (a.lengthSq() > 1 || a.lengthSq() < 0.1) continue; a.normalize(); if (dayAt(a) > 0.05 && r() < 0.86) continue; return { way: a.clone(), high: Math.max(SEA, ground.heightAt(a)) + 0.4 + r() * r() * 5, k: r() * 6.28 }; } });
  const dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: new THREE.Color('#ffe2a0').multiplyScalar(1.6), size: 0.075, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dots.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dots.frustumCulled = false; group.add(dots);
  let clock = 0;
  return {
    group, list,
    update(dt, near) {
      clock += dt;
      for (const m of list) walk(m, dt, near);
      sway(dt);
      for (const f of floats) { f.way.applyAxisAngle(f.axis, dt * 0.004).normalize(); put(f.m, f.way, f.high + 0.5 * Math.sin(clock * 0.3 + f.k), f.k + clock * 0.03); }
      seeds.forEach((s, i) => { const t = clock * 0.5 + s.k; a.copy(s.way).multiplyScalar(R + s.high + 0.3 * Math.sin(t * 1.3)); pos[i * 3] = a.x + 0.5 * Math.sin(t); pos[i * 3 + 1] = a.y + 0.5 * Math.cos(t * 0.9); pos[i * 3 + 2] = a.z + 0.5 * Math.sin(t * 0.7 + 1); });
      dots.geometry.attributes.position.needsUpdate = true; dots.material.opacity = 0.75 + 0.25 * Math.sin(clock * 2);
    },
  };
}

/** Seeds of light that go up from the great tree, turn into a small galaxy, and drift away. */
export function makeGalaxy(calm) {
  const N = 900, r = rng(91), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color(), seeds = Array.from({ length: N }, (_, i) => { const d = Math.pow(r(), 0.7), arm = i % 2; c.set(d < 0.25 ? '#fff6dc' : ['#c48bff', '#ffc970', '#8fdcff'][Math.floor(r() * 3)]); col.set([c.r * 1.7, c.g * 1.7, c.b * 1.7], i * 3); return { d, a: arm * Math.PI + d * 5.2 + (r() - 0.5) * 0.7, y: (r() - 0.5) * (1 - d) * 1.4, late: r() * 0.7 }; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); points.frustumCulled = false; points.visible = false;
  let t = -1;
  return {
    points, burst() { t = 0; points.visible = true; }, get on() { return t >= 0; },
    update(dt) {
      if (t < 0) return; t += dt; if (t > 22) { t = -1; points.visible = false; return; }
      seeds.forEach((s, i) => { const k = clamp((t - s.late) / 3), e = calm ? 1 : 1 - Math.pow(1 - k, 3), w = s.d * 9.5 * e * (1 + Math.max(0, t - 12) * 0.05), a = s.a - (calm ? 0 : t * 0.22 / (0.35 + s.d)); pos[i * 3] = Math.cos(a) * w; pos[i * 3 + 1] = 2 + 20 * e + s.y * e + Math.max(0, t - 12) * s.late * 0.9; pos[i * 3 + 2] = Math.sin(a) * w; });
      g.attributes.position.needsUpdate = true; points.material.opacity = Math.min(1, t * 1.5, (22 - t) / 7);
    },
  };
}
