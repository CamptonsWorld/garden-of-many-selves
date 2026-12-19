// Gestures and yoga poses, laid over a figure's clips: each turns a few bones toward where they should point, in the
// figure's own space (she faces +Z and her right hand is on -X), blended in by k. The same way Lumina waves in her
// bubble (ui/lumina3d.js), so any figure on her skeleton can be posed.
import * as THREE from '../../vendor/three/three.module.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1);
const _a = v(), _b = v(), _d = v(), _p = v();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _bq = new THREE.Quaternion();

/** A poser for one figure: body (its root object) and bones by name. */
export function poser(body, bones) {
  function setWorld(bone, q) {
    bone.parent.getWorldQuaternion(_pq).invert();
    bone.quaternion.copy(_pq.multiply(q));
    bone.updateMatrixWorld(true);
  }
  // a direction in her own space, turned to the world
  const world = (dir) => _d.copy(dir).applyQuaternion(body.getWorldQuaternion(_bq)).normalize();
  function aim(name, childName, dir, w) {
    const bone = bones[name], child = bones[childName];
    if (!bone || !child || w <= 0.001) return;
    bone.getWorldPosition(_a); child.getWorldPosition(_b);
    _q.setFromUnitVectors(_b.sub(_a).normalize(), world(dir));
    _q2.identity().slerp(_q, Math.min(1, w));
    setWorld(bone, bone.getWorldQuaternion(_wq).premultiply(_q2));
  }
  // toward a point in her own space
  function toward(name, childName, point, w) {
    const bone = bones[name];
    if (!bone || w <= 0.001) return;
    bone.getWorldPosition(_a);
    _p.copy(point); body.localToWorld(_p);
    _p.sub(_a).applyQuaternion(body.getWorldQuaternion(_bq).invert());
    aim(name, childName, _p, w);
  }
  // a turn about an axis of her own space
  function turn(name, axis, angle) {
    const bone = bones[name];
    if (!bone || Math.abs(angle) < 1e-4) return;
    _q2.setFromAxisAngle(world(axis), angle);
    setWorld(bone, bone.getWorldQuaternion(_wq).premultiply(_q2));
  }
  const api = { aim, toward, turn, body, bones, drop: 0 };
  /** Lays pose `name` over the figure at weight k (0 to 1); t is seconds into it (for movement within a pose). */
  api.apply = (name, k, t = 0) => {
    const p = POSES[name];
    if (!p || k <= 0.001) return 0;
    body.updateMatrixWorld(true);
    p(api, Math.min(1, k), t);
    return p.drop ? p.drop * k : 0;
  };
  return api;
}

const CHEST = v(0, 1.33, 0.2), CHIN = v(0, 1.5, 0.12), ABOVE = v(0, 2.12, 0.04);
const arms = (P, l, r, k, lowerL = l, lowerR = r) => { P.aim('upperarm_l', 'lowerarm_l', l, k); P.aim('lowerarm_l', 'hand_l', lowerL, k); P.aim('upperarm_r', 'lowerarm_r', r, k); P.aim('lowerarm_r', 'hand_r', lowerR, k); };
const prayerAt = (P, at, k, spread = 0.32) => { P.aim('upperarm_l', 'lowerarm_l', v(spread, -0.75, 0.45), k); P.toward('lowerarm_l', 'hand_l', at, k); P.aim('upperarm_r', 'lowerarm_r', v(-spread, -0.75, 0.45), k); P.toward('lowerarm_r', 'hand_r', at, k); };
const spine = (P, axis, a) => { for (const s of ['spine_01', 'spine_02', 'spine_03']) P.turn(s, axis, a); };

/** Every pose by name. A pose may say how far the figure sinks (`drop`, metres), for sitting. */
export const POSES = {
  // ---- gestures ----
  wave(P, k, t) { P.aim('upperarm_r', 'lowerarm_r', v(-0.5, 0.08, 0.62), k); P.aim('lowerarm_r', 'hand_r', v(-0.08 + 0.32 * Math.sin(t * 9), 1, 0.35), k); P.turn('Head', Z, -0.08 * k); },
  bow(P, k) { spine(P, X, 0.13 * k); P.turn('Head', X, 0.22 * k); prayerAt(P, CHEST, k * 0.8); },
  heart(P, k) { spine(P, X, 0.06 * k); P.turn('Head', X, 0.14 * k); P.aim('upperarm_r', 'lowerarm_r', v(-0.3, -0.75, 0.55), k); P.toward('lowerarm_r', 'hand_r', v(0.06, 1.36, 0.16), k); },
  joy(P, k, t) { arms(P, v(0.62, 0.5, 0.35), v(-0.62, 0.5, 0.35), k, v(0.12, 1, 0.3), v(-0.12, 1, 0.3)); P.turn('Head', X, -0.12 * k); },
  nod(P, k, t) { const n = Math.max(0, Math.sin(t * 9.5)); P.turn('neck_01', X, 0.1 * k * n); P.turn('Head', X, 0.12 * k * n); },
  think(P, k) { P.aim('upperarm_l', 'lowerarm_l', v(0.22, -0.85, 0.5), k); P.toward('lowerarm_l', 'hand_l', CHIN, k); P.turn('Head', Z, 0.14 * k); },
  clap(P, k, t) { const s = 0.06 + 0.06 * Math.abs(Math.sin(t * 7)); P.aim('upperarm_l', 'lowerarm_l', v(0.3, -0.6, 0.6), k); P.toward('lowerarm_l', 'hand_l', v(s, 1.3, 0.38), k); P.aim('upperarm_r', 'lowerarm_r', v(-0.3, -0.6, 0.6), k); P.toward('lowerarm_r', 'hand_r', v(-s, 1.3, 0.38), k); },
  namaste(P, k) { prayerAt(P, CHEST, k); P.turn('Head', X, 0.12 * k); },
  stretch(P, k, t) { arms(P, v(0.25, 1, 0.05), v(-0.25, 1, 0.05), k, v(0.05, 1, 0), v(-0.05, 1, 0)); spine(P, Z, 0.05 * Math.sin(t * 1.6) * k); P.turn('Head', X, -0.15 * k); },

  // ---- standing yoga ----
  mountain(P, k) { arms(P, v(0.16, -1, 0.02), v(-0.16, -1, 0.02), k, v(0.1, -1, 0.06), v(-0.1, -1, 0.06)); P.aim('thigh_l', 'calf_l', v(0.03, -1, 0), k); P.aim('thigh_r', 'calf_r', v(-0.03, -1, 0), k); P.aim('calf_l', 'foot_l', v(0, -1, 0), k); P.aim('calf_r', 'foot_r', v(0, -1, 0), k); },
  prayer(P, k) { POSES.mountain(P, k); prayerAt(P, CHEST, k); },
  salute(P, k) { POSES.mountain(P, k); arms(P, v(0.22, 1, 0.08), v(-0.22, 1, 0.08), k, v(0.04, 1, 0.02), v(-0.04, 1, 0.02)); spine(P, X, -0.05 * k); P.turn('Head', X, -0.2 * k); },
  fold(P, k) { P.turn('pelvis', X, 0.9 * k); spine(P, X, 0.32 * k); P.turn('Head', X, 0.2 * k); P.aim('thigh_l', 'calf_l', v(0.03, -1, 0), k); P.aim('thigh_r', 'calf_r', v(-0.03, -1, 0), k); P.aim('calf_l', 'foot_l', v(0, -1, -0.02), k); P.aim('calf_r', 'foot_r', v(0, -1, -0.02), k); arms(P, v(0.08, -1, 0.15), v(-0.08, -1, 0.15), k); },
  halflift(P, k) { P.turn('pelvis', X, 0.72 * k); spine(P, X, 0.18 * k); P.turn('Head', X, -0.25 * k); P.aim('thigh_l', 'calf_l', v(0.03, -1, 0), k); P.aim('thigh_r', 'calf_r', v(-0.03, -1, 0), k); P.aim('calf_l', 'foot_l', v(0, -1, -0.02), k); P.aim('calf_r', 'foot_r', v(0, -1, -0.02), k); arms(P, v(0.1, -1, 0.3), v(-0.1, -1, 0.3), k); },
  'tree-r'(P, k, t) { // standing on her left leg, the right foot against the left calf, hands together overhead
    P.aim('thigh_l', 'calf_l', v(0.02, -1, 0), k); P.aim('calf_l', 'foot_l', v(0, -1, 0), k);
    P.aim('thigh_r', 'calf_r', v(-0.72, -0.62, 0.32), k); P.toward('calf_r', 'foot_r', v(0.0, 0.42, 0.02), k);
    P.aim('upperarm_l', 'lowerarm_l', v(0.3, 1, 0.08), k); P.toward('lowerarm_l', 'hand_l', ABOVE, k); P.aim('upperarm_r', 'lowerarm_r', v(-0.3, 1, 0.08), k); P.toward('lowerarm_r', 'hand_r', ABOVE, k);
    spine(P, Z, 0.015 * Math.sin(t * 0.9) * k);
  },
  'tree-l'(P, k, t) {
    P.aim('thigh_r', 'calf_r', v(-0.02, -1, 0), k); P.aim('calf_r', 'foot_r', v(0, -1, 0), k);
    P.aim('thigh_l', 'calf_l', v(0.72, -0.62, 0.32), k); P.toward('calf_l', 'foot_l', v(0.0, 0.42, 0.02), k);
    P.aim('upperarm_l', 'lowerarm_l', v(0.3, 1, 0.08), k); P.toward('lowerarm_l', 'hand_l', ABOVE, k); P.aim('upperarm_r', 'lowerarm_r', v(-0.3, 1, 0.08), k); P.toward('lowerarm_r', 'hand_r', ABOVE, k);
    spine(P, Z, -0.015 * Math.sin(t * 0.9) * k);
  },
  'warrior-r'(P, k) { // warrior two: right knee bent over the ankle, arms long, gaze over the right hand
    P.aim('thigh_r', 'calf_r', v(-0.78, -0.62, 0), k); P.aim('calf_r', 'foot_r', v(-0.05, -1, 0), k);
    P.aim('thigh_l', 'calf_l', v(0.52, -0.85, 0), k); P.aim('calf_l', 'foot_l', v(0.5, -0.86, 0), k);
    arms(P, v(1, 0.03, 0), v(-1, 0.03, 0), k); P.turn('Head', Y, -0.95 * k);
  },
  'warrior-l'(P, k) {
    P.aim('thigh_l', 'calf_l', v(0.78, -0.62, 0), k); P.aim('calf_l', 'foot_l', v(0.05, -1, 0), k);
    P.aim('thigh_r', 'calf_r', v(-0.52, -0.85, 0), k); P.aim('calf_r', 'foot_r', v(-0.5, -0.86, 0), k);
    arms(P, v(1, 0.03, 0), v(-1, 0.03, 0), k); P.turn('Head', Y, 0.95 * k);
  },
  'side-r'(P, k) { POSES.mountain(P, k); spine(P, Z, -0.1 * k); P.aim('upperarm_l', 'lowerarm_l', v(-0.2, 1, 0.05), k); P.aim('lowerarm_l', 'hand_l', v(-0.6, 0.8, 0.05), k); },
  'side-l'(P, k) { POSES.mountain(P, k); spine(P, Z, 0.1 * k); P.aim('upperarm_r', 'lowerarm_r', v(0.2, 1, 0.05), k); P.aim('lowerarm_r', 'hand_r', v(0.6, 0.8, 0.05), k); },

  // ---- seated (she sinks to the mat, legs crossed, hands on her knees) ----
  seated(P, k, t) {
    P.aim('thigh_l', 'calf_l', v(0.72, 0.02, 0.7), k); P.aim('calf_l', 'foot_l', v(-0.86, -0.12, 0.5), k);
    P.aim('thigh_r', 'calf_r', v(-0.72, 0.06, 0.7), k); P.aim('calf_r', 'foot_r', v(0.86, -0.1, 0.48), k);
    P.aim('upperarm_l', 'lowerarm_l', v(0.32, -0.8, 0.5), k); P.toward('lowerarm_l', 'hand_l', v(0.42, 0.55, 0.5), k);
    P.aim('upperarm_r', 'lowerarm_r', v(-0.32, -0.8, 0.5), k); P.toward('lowerarm_r', 'hand_r', v(-0.42, 0.55, 0.5), k);
    spine(P, X, -0.02 * Math.sin(t * 1.3) * k);
  },
  'seated-prayer'(P, k, t) { POSES.seated(P, k, t); prayerAt(P, v(0, 0.95, 0.24), k); },
  'seated-twist-r'(P, k, t) { POSES.seated(P, k, t); spine(P, Y, -0.18 * k); P.turn('Head', Y, -0.3 * k); },
  'seated-twist-l'(P, k, t) { POSES.seated(P, k, t); spine(P, Y, 0.18 * k); P.turn('Head', Y, 0.3 * k); },
  sit(P, k, t) { POSES.seated(P, k, t); },
};
for (const n of ['seated', 'seated-prayer', 'seated-twist-r', 'seated-twist-l', 'sit']) POSES[n].drop = 0.62;

/** The shared practices: [pose, seconds, what is said]. Every step is a pose someone can hold or skip. */
export const FLOWS = {
  'sun-salutation': { name: 'Gentle sun salutation', rounds: 3, steps: [
    ['mountain', 7, 'Stand tall. Feel your feet on the warm stone.'],
    ['prayer', 6, 'Bring your palms together at your heart.'],
    ['salute', 7, 'Breathe in and reach up toward the sun.'],
    ['fold', 8, 'Breathe out and fold forward. Bend your knees as much as you like.'],
    ['halflift', 6, 'Breathe in. Lengthen halfway up.'],
    ['fold', 6, 'Breathe out. Soften into the fold.'],
    ['salute', 7, 'Rise all the way up, arms wide to the sky.'],
    ['prayer', 6, 'Hands back to your heart.'],
  ] },
  'tree-and-mountain': { name: 'Tree and mountain', rounds: 1, steps: [
    ['mountain', 8, 'Stand steady, weight even on both feet.'],
    ['tree-r', 22, 'Rest your right foot on your left calf. Let the tree sway.'],
    ['mountain', 6, 'Come back to mountain.'],
    ['tree-l', 22, 'Now the other side, left foot on your right calf.'],
    ['warrior-r', 14, 'Step wide. Bend your right knee and reach long.'],
    ['warrior-l', 14, 'Turn to the other side and bend your left knee.'],
    ['prayer', 10, 'Hands to your heart. Thank your legs.'],
  ] },
  'gentle-stretch': { name: 'Gentle stretch', rounds: 2, steps: [
    ['mountain', 6, 'Stand easy and roll your shoulders.'],
    ['stretch', 8, 'Reach both arms up and stretch.'],
    ['side-r', 8, 'Lean gently to the right.'],
    ['side-l', 8, 'And gently to the left.'],
    ['fold', 8, 'Hang forward with soft knees.'],
    ['mountain', 6, 'Roll up slowly, head last.'],
  ] },
  'breath-circle': { name: 'Breathing circle', rounds: 6, seated: true, steps: [
    ['seated', 4, 'Breathe in for four.'],
    ['seated', 4, 'Breathe out for four.'],
    ['seated-prayer', 4, 'Breathe in.'],
    ['seated', 4, 'Breathe out, and let your shoulders drop.'],
    ['seated-twist-r', 6, 'A small twist to the right.'],
    ['seated-twist-l', 6, 'And to the left.'],
  ] },
};
export const SAFETY = 'Move only as far as feels kind today. Skip or change anything, rest whenever you like, and stop if something hurts.';

/** Where a practice is after `s` seconds: { pose, prev, k (how far into the change), cue, step, steps, round, rounds, left, done }. */
export function flowAt(name, s) {
  const f = FLOWS[name];
  if (!f) return null;
  const round = f.steps.reduce((a, x) => a + x[1], 0), total = round * f.rounds;
  if (s < 0) return { pose: f.steps[0][0], prev: null, k: 0, cue: 'Find a mat. We begin in a moment.', step: -1, steps: f.steps.length, round: 0, rounds: f.rounds, left: total, done: false, waiting: -s };
  if (s >= total) return { pose: f.seated ? 'seated-prayer' : 'prayer', prev: null, k: 1, cue: 'Thank you for practising together.', step: f.steps.length, steps: f.steps.length, round: f.rounds, rounds: f.rounds, left: 0, done: true };
  const r = Math.floor(s / round);
  let t = s - r * round, i = 0;
  while (t >= f.steps[i][1]) { t -= f.steps[i][1]; i++; }
  const prev = i > 0 ? f.steps[i - 1][0] : r > 0 ? f.steps[f.steps.length - 1][0] : null;
  return { pose: f.steps[i][0], prev, k: Math.min(1, t / 1.6), t, cue: f.steps[i][2], step: i, steps: f.steps.length, round: r, rounds: f.rounds, left: total - s, done: false };
}

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/**
 * Poses held one after another, each easing out of the last (so a practice flows from pose to pose rather than
 * jumping). Each frame: apply(want, dt, t) with the pose wanted now (or null to come back to the clip) returns how far
 * the figure sinks.
 */
export function poseStack(P, seconds = 1.3) {
  const layers = []; // { name, w }, oldest first
  const stack = {
    drop: 0,
    get name() { return layers.at(-1)?.name ?? null; },
    apply(want, dt, t = 0) {
      if (want && layers.at(-1)?.name !== want) layers.push({ name: want, w: 0 });
      for (const L of layers) L.w = Math.min(1, Math.max(0, L.w + (want ? dt : -dt) / seconds));
      if (want && layers.at(-1).w >= 1) layers.splice(0, layers.length - 1); // (the newest is all the way in)
      for (let i = layers.length - 1; i >= 0; i--) if (layers[i].w <= 0) layers.splice(i, 1);
      let drop = 0;
      for (const L of layers) { const k = ease(L.w); drop = drop * (1 - k) + P.apply(L.name, k, t); }
      return (stack.drop = drop);
    },
    clear() { layers.length = 0; stack.drop = 0; },
  };
  return stack;
}
