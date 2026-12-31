// Poses and a clipping check for the people (world/src/places/avatar.js), used by avatars.html.
//
// poser(THREE, man, copy, lib) -> pose(name, t): stands the copy's skeleton in a clip of the starter man's at time t,
//   in a seat ('sit', 'kneel': made here, there is no such clip), or in one of the flight moves ('hover', 'glide',
//   'boost', 'climb', 'fall': the clips the walkers fly with, world/src/figure/flight/character.js).
// measure(THREE, body) -> [{ pair, n, depth, where }]: where the figure's parts pass through each other in the pose it stands
//   in now. Every part is skinned here the way the graphics card does it, then for each point of an inner part (a leg
//   under a skirt) a line is drawn from the bone it hangs on out to the point: if it crosses the cloth before it gets
//   there, the point is outside its clothes. And for parts that should stay outside (a hand beside a skirt, hair on a
//   shoulder), whether the cloth is still beyond the point. n is how many points, depth the worst of them in metres,
//   where that worst point was when the figure was made (x, y, z).
import { createCharacter } from '../../world/src/figure/flight/character.js';

export const POSES = ['Idle', 'Walk', 'Jog', 'Sprint', 'Jump_Loop', 'sit', 'kneel', 'hover', 'glide', 'boost', 'climb', 'fall'];
const FLIGHT = { hover: 'hover', glide: 'glide', boost: 'boost', climb: 'climb', fall: null };

export function poser(THREE, man, copy, lib) {
  const mixer = new THREE.AnimationMixer(copy), bones = {};
  copy.traverse((o) => { if (o.isBone && !bones[o.name]) bones[o.name] = o; });
  const rest = new Map(Object.values(bones).map((b) => [b, { p: b.position.clone(), q: b.quaternion.clone() }]));
  const home = copy.position.clone(), yaw = copy.rotation.y;
  let chr = null, action = null, playing = '';
  const q = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), X = new THREE.Vector3();
  // turns a bone about the figure's own left-to-right axis, whatever its parents are doing
  const bend = (bone, angle) => {
    copy.updateMatrixWorld(true);
    X.set(1, 0, 0).applyQuaternion(copy.getWorldQuaternion(pq)).normalize();
    q.setFromAxisAngle(X, angle); bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq).invert();
    bone.quaternion.copy(pq).multiply(q).multiply(wq);
  };
  const clip = (name, t) => {
    if (playing !== name) { action?.stop(); action = mixer.clipAction(man.clips[name] ?? man.clips.Idle); action.play(); playing = name; }
    mixer.setTime(t);
  };
  return {
    bones, mixer,
    pose(name, t = 0.5) {
      for (const [b, r] of rest) { b.position.copy(r.p); b.quaternion.copy(r.q); }
      copy.position.copy(home); copy.rotation.set(0, yaw, 0, 'YXZ');
      if (name === 'sit' || name === 'kneel') {
        clip('Idle', t);
        const sit = name === 'sit';
        for (const s of ['l', 'r']) { bend(bones['thigh_' + s], sit ? -1.5 : -0.25); bend(bones['calf_' + s], sit ? 1.5 : 1.85); }
        copy.position.y = home.y - (sit ? 0.44 : 0.5);
      } else if (name in FLIGHT) {
        clip('Idle', 0.3);
        chr ??= createCharacter(copy, lib, {});
        const inp = FLIGHT[name] ? { flying: true, phase: FLIGHT[name], speed: name === 'hover' ? 0 : 9 } : { flying: false, grounded: false, airTime: 2, vy: -12, speed: 0 };
        for (let i = 0; i < 30; i++) chr.update(0.1, inp);
        chr.update(t, inp); chr.apply(1, null, null);
        const b = chr.body({ speed: name === 'hover' ? 0 : 9, hs: name === 'hover' ? 0 : 9 });
        copy.rotation.set(b.pitch, yaw, 0, 'YXZ'); copy.position.y = home.y + 0.9;
      } else clip(name, t);
      copy.updateMatrixWorld(true);
    },
  };
}

// ---- the check ----------------------------------------------------------------------------------------------------------
const AXES = {
  thigh: (B, s) => [B['thigh_' + s], B['calf_' + s]], calf: (B, s) => [B['calf_' + s], B['foot_' + s]], foot: (B, s) => [B['foot_' + s], B['ball_' + s]],
  upperarm: (B, s) => [B['upperarm_' + s], B['lowerarm_' + s]], lowerarm: (B, s) => [B['lowerarm_' + s], B['hand_' + s]], hand: (B, s) => [B['lowerarm_' + s], B['hand_' + s]],
};
const SPINE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'];

/** every: look at one point in so many (the figures are finely modelled, so a few of each part's points show what passes through). */
export function measure(THREE, body, every = 1) {
  const parts = {}, inv = new THREE.Matrix4(), v = new THREE.Vector3();
  let skeleton = null;
  body.object.updateMatrixWorld(true);
  for (const m of body.object.children) {
    // (cloth works its own points out each frame: avatar.js cloth(); they are read as they stand)
    if (m.isMesh && m.geometry.userData.bind) { const src = m.geometry.attributes.position.array, was = m.geometry.userData.bind, ix = m.geometry.index.array, n = ix.length, pos = new Float32Array(n * 3), bind = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = src[ix[i] * 3 + k]; bind[i * 3 + k] = was[ix[i] * 3 + k]; } parts[m.name] = { pos, bind, bone: new Array(n).fill(''), n, mesh: m }; continue; }
    if (!m.isSkinnedMesh) continue;
    if (!skeleton) { skeleton = m.skeleton; skeleton.update(); }
    const g = m.geometry, ix = g.index.array, n = ix.length, N = g.attributes.position.count, at = new Float32Array(N * 3), src = g.attributes.position.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array;
    const pos = new Float32Array(n * 3), bind = new Float32Array(n * 3), bone = new Array(n), of = new Array(N);
    for (let i = 0; i < N; i++) {
      m.getVertexPosition(i, v); at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z;
      let best = 0; for (let k = 1; k < 4; k++) if (sw[i * 4 + k] > sw[i * 4 + best]) best = k;
      of[i] = skeleton.bones[si[i * 4 + best]].name;
    }
    for (let i = 0; i < n; i++) { bone[i] = of[ix[i]]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = at[ix[i] * 3 + k]; bind[i * 3 + k] = src[ix[i] * 3 + k]; } }
    parts[m.name] = { pos, bind, bone, n, mesh: m };
    inv.copy(m.matrixWorld).invert();
  }
  if (!skeleton) return [];
  // the joints, in the same space as the skinned points
  const J = {};
  for (const b of skeleton.bones) J[b.name] = b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  const spine = SPINE.map((n) => J[n]).filter(Boolean);
  const onSeg = (p, a, b, out) => { const ab = v.subVectors(b, a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / (ab.lengthSq() || 1))); return out.copy(a).addScaledVector(ab, t); };
  const P = new THREE.Vector3(), C = new THREE.Vector3(), C2 = new THREE.Vector3(), D = new THREE.Vector3(), keep = new THREE.Vector3();
  /** The point on the bones nearest to p: the bone the point hangs on when it is a limb's, otherwise the nearest of spine and legs. */
  const centre = (p, name, legsToo) => {
    const mt = /^(thigh|calf|foot|upperarm|lowerarm|hand)_([lr])$/.exec(name);
    if (mt) { const [a, b] = AXES[mt[1]](J, mt[2]); return onSeg(p, a, b, C); }
    let best = Infinity;
    for (let i = 0; i + 1 < spine.length; i++) { onSeg(p, spine[i], spine[i + 1], C2); const d = C2.distanceToSquared(p); if (d < best) { best = d; keep.copy(C2); } }
    if (legsToo) for (const s of ['l', 'r']) for (const k of ['thigh', 'calf']) { const [a, b] = AXES[k](J, s); onSeg(p, a, b, C2); const d = C2.distanceToSquared(p); if (d < best) { best = d; keep.copy(C2); } }
    return C.copy(keep);
  };
  // every crossing of the ray o + t d (t > 0) with a part's triangles: the distances, unsorted
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), h = new THREE.Vector3(), s = new THREE.Vector3(), qv = new THREE.Vector3(), A = new THREE.Vector3();
  const hits = (part, o, d, out) => {
    out.length = 0; nearest = Infinity; const p = part.pos;
    for (let i = 0; i < part.n; i += 3) {
      A.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); e1.set(p[i * 3 + 3] - A.x, p[i * 3 + 4] - A.y, p[i * 3 + 5] - A.z); e2.set(p[i * 3 + 6] - A.x, p[i * 3 + 7] - A.y, p[i * 3 + 8] - A.z);
      h.crossVectors(d, e2); const a = e1.dot(h); if (a > -1e-9 && a < 1e-9) continue;
      const f = 1 / a; s.subVectors(o, A); const u = f * s.dot(h); if (u < 0 || u > 1) continue;
      qv.crossVectors(s, e1); const w = f * d.dot(qv); if (w < 0 || u + w > 1) continue;
      const t = f * e2.dot(qv); if (t > 1e-5) { out.push(t); if (t < nearest) { nearest = t; nearestAt = i; } }
    }
    return out;
  };
  let nearest = Infinity, nearestAt = 0;
  const spot = (part, i) => `${part.bind[i * 3].toFixed(3)},${part.bind[i * 3 + 1].toFixed(3)},${part.bind[i * 3 + 2].toFixed(3)}`;
  const seen = new Set(), list = [], found = [];
  const each = (part, want, fn) => {
    seen.clear();
    for (let i = 0; i < part.n; i++) {
      if (!want(part.bind[i * 3], part.bind[i * 3 + 1], part.bind[i * 3 + 2], part.bone[i])) continue;
      const k = `${part.bind[i * 3].toFixed(4)},${part.bind[i * 3 + 1].toFixed(4)},${part.bind[i * 3 + 2].toFixed(4)}`;
      if (seen.has(k)) continue; seen.add(k); if (every > 1 && seen.size % every) continue;
      P.set(part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]); fn(P, part.bone[i], k);
    }
  };
  /** Points of `inner` that have come out through `outer`. */
  const pokes = (inner, outer, want = () => true, legsToo = true, slack = 0.004) => {
    const a = parts[inner], b = parts[outer]; if (!a || !b) return;
    let n = 0, depth = 0, where = '';
    each(a, want, (p, bone, at) => {
      centre(p, bone, legsToo); const len = D.subVectors(p, C).length(); if (len < 1e-4) return; D.divideScalar(len);
      let first = Infinity; for (const t of hits(b, C, D, list)) if (t < first) first = t;
      if (first < len - slack) { n++; if (len - first > depth) { depth = len - first; where = `${at} through ${spot(b, nearestAt)}`; } }
    });
    found.push({ pair: `${inner} out of ${outer}`, n, depth: +depth.toFixed(3), where });
  };
  /** Points of `outside` that have sunk into `solid` (the cloth is still beyond them, seen from the bones). */
  const sinks = (outside, solid, want = () => true, slack = 0.006) => {
    const a = parts[outside], b = parts[solid]; if (!a || !b) return;
    let n = 0, depth = 0, where = '';
    each(a, want, (p, bone, at) => {
      centre(p, '', true); const len = D.subVectors(p, C).length(); if (len < 1e-4) return; D.divideScalar(len);
      let beyond = 0, near = Infinity; for (const t of hits(b, C, D, list)) { if (t > len + slack) { beyond++; near = Math.min(near, t - len); } }
      if (beyond % 2 === 1 || (beyond > 0 && !closed(solid))) { n++; if (near > depth) { depth = near; where = at; } }
    });
    found.push({ pair: `${outside} into ${solid}`, n, depth: +depth.toFixed(3), where });
  };
  const closed = (name) => name === 'torso' || name === 'legs' || name === 'head';
  const hem = parts.skirt ? Math.min(...Array.from({ length: parts.skirt.n }, (_, i) => parts.skirt.bind[i * 3 + 1])) : 0;
  const isLeg = (b) => /^(thigh|calf)_/.test(b);
  pokes('legs', 'skirt', (x, y, z, b) => y > hem + 0.03 && y < 1.0 && isLeg(b));
  pokes('legs', 'cloak', (x, y, z, b) => y > 0.52 && isLeg(b));
  pokes('skirt', 'cloak', (x, y) => y > 0.52);
  pokes('torso', 'skirt', (x, y) => y > hem + 0.03 && y < 1.02);
  pokes('torso', 'mantle', (x, y) => y > 1.36 && y < 1.56, false);
  pokes('arms', 'mantle', (x, y, z, b) => /^upperarm_/.test(b) && Math.abs(x) < 0.3, false);
  pokes('torso', 'cloak', (x, y) => y > 0.9 && y < 1.5, false);
  pokes('mantle', 'cloak', () => true, false);
  sinks('arms', 'skirt', (x, y, z, b) => /^(hand|lowerarm)_/.test(b));
  sinks('arms', 'torso', (x, y, z, b) => /^(hand|lowerarm)_/.test(b));
  sinks('arms', 'legs', (x, y, z, b) => /^(hand|lowerarm)_/.test(b));
  sinks('hair', 'torso', (x, y) => y < 1.62);
  sinks('hair', 'mantle', (x, y) => y < 1.62);
  sinks('legs', 'torso', (x, y, z, b) => isLeg(b) && y < 0.9);
  return found;
}
