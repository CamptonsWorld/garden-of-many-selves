// The figure in the air: Flint Engine's clip character (engine/client/character/character.js), kept to what the
// Garden needs. Lumina stands on the same skeleton the clips were baked on, so they play as they are: no retarget.
// It owns the state machine (states.js), the crossfades, the clip pose blended onto her bones, the continuous
// bank / dive / climb layers on top, and the whole-body nose and bank that go with the pose. It never moves her:
// the flight model (flight.js) and her walker do that.
//
//   const lib = await loadClipLibrary();
//   const ch = createCharacter(man.object, lib, { pelvisFit: man.pelvisFit });
//   each frame, after her own animator has posed the bones:
//     ch.update(dt, { flying, phase, settle, grounded, speed, vy, airTime, fallSpeed })
//     ch.apply(weight, frame, flightState)   weight 0..1: how much of the clip pose replaces what the bones hold
//     ch.body(flightState) -> { pitch, roll, pivot }
//
// The clips (world/figure/clips/*.json) are CC0, from Mesh2Motion: see world/figure/clips/LICENCE.md.
import * as THREE from '../../../vendor/three/three.module.js';
import { decodeClip, sampleBone, samplePelvis, levelPelvis } from './clips.js';
import { createStateMachine, createBlender, stateGroup } from './states.js';

// Which clip plays in each state. `level`: the hips held at one height (metres) so blends between upright and
// prone clips do not bob. On the ground and in a jump her own animator keeps her; these are the air's.
export const RECIPES = {
  hover: { clip: 'levitate-idle', level: 1.3 },                 // calm: arms low, toes pointed, a slow breath
  takeoff: { clip: 'levitate-entrance', level: 1.3, from: 0.35, rate: 1.4, loop: false },
  fly: { clip: 'flying-forward', level: 1.3 },                  // glide, the banks and the dive (layers do the rest)
  boost: { clip: 'flying-forward-super', level: 1.3 },
  climb: { clip: 'glide', level: 1.3 },                         // reaching up, legs trailing
  fall: { clip: 'freefall', level: 1.3 },
  land: { clip: 'jump-land', from: 0.0, rate: 1.3, loop: false },
  landHard: { clip: 'land-three-point', from: 0.5, rate: 1.1, loop: false },
};
const STATE_RECIPE = { fall: 'fall', takeoff: 'takeoff', hover: 'hover', glide: 'fly', bankL: 'fly', bankR: 'fly', dive: 'fly', climb: 'climb', boost: 'boost', land: 'land', landHard: 'landHard' };
const CLIPS = [...new Set(Object.values(RECIPES).map((r) => r.clip))];
const ROLES = { spine: 'spine_01', spineMid: 'spine_02', chest: 'spine_03', neck: 'neck_01', head: 'Head', armL: 'upperarm_l', armR: 'upperarm_r', legL: 'thigh_l', legR: 'thigh_r', shinL: 'calf_l' };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
let coming = null;

/** Fetches the clips (once per page): { clips: { name: json } }. A clip that will not come is left out. */
export function loadClipLibrary(base = new URL('../../../figure/clips/', import.meta.url)) {
  coming ??= (async () => {
    const got = await Promise.all(CLIPS.map((n) => fetch(new URL(`${n}.json`, base)).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
    const clips = {};
    CLIPS.forEach((n, i) => { if (got[i]) clips[n] = got[i]; });
    return { clips };
  })();
  return coming;
}

export function createCharacter(root, lib, opts = {}) {
  const bones = {};
  root.traverse((o) => { if (o.isBone && !bones[o.name]) bones[o.name] = o; });
  const fwd = 1;
  const clips = {};          // recipe key -> decoded clip (or null: the state is not covered)
  for (const [key, r] of Object.entries(RECIPES)) {
    let c = null;
    if (lib.clips[r.clip]) {
      c = decodeClip(lib.clips[r.clip], { loop: r.loop });
      if (r.level != null) levelPelvis(c, r.level);
      if (r.loop === false) c.loop = false;
    }
    clips[key] = c;
  }
  const sm = createStateMachine();
  const bl = createBlender();
  let live = 0;
  const acc = {}, tmp = [0, 0, 0, 1], pel = [0, 0, 0], pelAcc = [0, 0, 0];
  const _q = new THREE.Quaternion(), _p = new THREE.Vector3();
  const names = new Set(); for (const c of Object.values(clips)) if (c) for (const n of c.bones.keys()) if (bones[n]) names.add(n);
  const boneList = [...names].map((n) => [n, bones[n]]);
  const pelvisBone = bones.pelvis ?? null;
  const pelvisRest = pelvisBone ? pelvisBone.position.clone() : null;
  // a figure with a body of her own on this skeleton has her own hips and length of leg (figure/man.js): the clips'
  // hip track is moved the same way her walking clips' was
  const fit = opts.pelvisFit ?? null;
  const roleBones = {};
  for (const [role, n] of Object.entries(ROLES)) roleBones[role] = bones[n] ?? null;

  const ch = {
    clips, machine: sm, blender: bl,
    get state() { return sm.state; },
    update(dt, inp = {}) {
      const r = sm.update(dt, inp);
      const key = STATE_RECIPE[sm.state];
      if (r.changed || bl.target == null) {
        const rc = RECIPES[key] || {};
        // a one-shot restarts from its own beginning every time it is played
        bl.play(key, bl.target == null ? 0 : r.fade, { restart: rc.loop === false, time: (rc.from || 0) });
      }
      bl.update(dt, (k) => (RECIPES[k] || {}).rate || 1);
      live = bl.tracks.reduce((s, tr) => s + (clips[tr.key] ? tr.weight : 0), 0);
      return r;
    },
    /** How much of the current blend has clips behind it (0..1): a state the library lacks leaves the bones alone. */
    coverage: () => live,
    apply(weight = 1, frame = null, fs = null) {
      const w = weight * Math.min(1, live);
      if (w <= 0.002) return;
      for (const k in acc) acc[k].fill(0);
      pelAcc[0] = pelAcc[1] = pelAcc[2] = 0; let pw = 0;
      for (const tr of bl.tracks) {
        const c = clips[tr.key];
        if (!c || tr.weight <= 0) continue;
        const tw = tr.weight / live;
        for (const [n] of boneList) {
          const q = sampleBone(c, n, tr.time, tmp);
          if (!q) continue;
          const a = acc[n] || (acc[n] = [0, 0, 0, 0, 0]);
          // same hemisphere as what is already summed
          const s = a[4] > 0 && a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + a[3] * q[3] < 0 ? -tw : tw;
          a[0] += q[0] * s; a[1] += q[1] * s; a[2] += q[2] * s; a[3] += q[3] * s; a[4] += tw;
        }
        if (pelvisBone && samplePelvis(c, tr.time, pel)) { pelAcc[0] += pel[0] * tw; pelAcc[1] += pel[1] * tw; pelAcc[2] += pel[2] * tw; pw += tw; }
      }
      for (const [n, b] of boneList) {
        const a = acc[n];
        if (!a || a[4] <= 0) continue;
        _q.set(a[0], a[1], a[2], a[3]).normalize();
        // a bone only some of the clips move keeps a share of what it had
        b.quaternion.slerp(_q, w * Math.min(1, a[4]));
      }
      if (pelvisBone && pw > 0) {
        _p.set(pelAcc[0] / pw, pelAcc[1] / pw, pelAcc[2] / pw);
        if (fit) _p.set(fit.rest.x + (_p.x - fit.from[0]) * fit.legs, fit.rest.y + (_p.y - fit.from[1]) * fit.legs, fit.rest.z + (_p.z - fit.from[2]) * fit.legs + fit.ground);
        pelvisBone.position.lerp(_p, w * Math.min(1, pw));
      }
      if (fs && frame) layers(roleBones, w, frame, fs, fwd, sm.state, opts.pace ?? 1);
    },
    /** The whole-body lean that goes with the clip pose: the clips already lie the body down, so only the nose
     *  (climb / dive) and the bank are added, about a point `pivot` m up the body. Slower flight stays more vertical. */
    body(fs = {}) {
      const hs = fs.hs ?? fs.speed ?? 0;
      const f = smooth(3.5, 13.5, hs * (opts.pace ?? 1));
      const proneClip = sm.state === 'glide' || sm.state === 'bankL' || sm.state === 'bankR';
      const verticalLift = proneClip ? -(1 - f) * 0.88 : 0;
      return { pitch: verticalLift - (fs.pitch || 0) * (0.35 + 0.65 * f), roll: fs.bank || 0, pivot: 1.3 * (fit?.legs ?? 1) };
    },
    resetPelvis() { if (pelvisBone && pelvisRest) pelvisBone.position.copy(pelvisRest); },
  };
  return ch;
}

let V3 = null;
/** bank: trunk twists into the turn, head stays level and looks ahead, the inside arm trails, the outside reaches;
 *  climb: back arches, chin lifts, knees drive; dive: chin tucks, arms pinned back. */
function layers(b, w, frame, fs, fwd, state, pace) {
  V3 ??= { F: new THREE.Vector3(), R: new THREE.Vector3(), D: new THREE.Vector3(), U: new THREE.Vector3(0, 1, 0), m: new THREE.Matrix4(), t: new THREE.Vector3(), q: new THREE.Quaternion(), wq: new THREE.Quaternion(), pq: new THREE.Quaternion() };
  const { F, R, D, U, m, t } = V3;
  const turn = (bone, axis, angle) => {
    if (!bone || !angle) return;
    V3.q.setFromAxisAngle(axis, angle * w);
    bone.getWorldQuaternion(V3.wq);
    if (bone.parent) bone.parent.getWorldQuaternion(V3.pq).invert(); else V3.pq.identity();
    bone.quaternion.copy(V3.pq).multiply(V3.q).multiply(V3.wq);
  };
  frame.updateWorldMatrix(true, true);
  m.extractRotation(frame.matrixWorld);
  F.set(0, 0, fwd).applyMatrix4(m); R.set(-fwd, 0, 0).applyMatrix4(m);
  const flying = stateGroup(state) === 'flight';
  const f = flying ? smooth(3, 11, (fs.hs ?? fs.speed ?? 0) * pace) : 0;
  // the body's back: world up when prone, behind her when upright
  D.set(0, 1, 0).lerp(t.set(0, 0, -fwd), 1 - f).normalize().applyMatrix4(m);
  const bank = flying ? fs.bank || 0 : 0, kb = bank / 0.70, kp = flying ? (fs.pitch || 0) / 0.855 : 0;
  const up = Math.max(0, kp), dn = Math.max(0, -kp);
  turn(b.spine, U, bank * 0.10); turn(b.spineMid, U, bank * 0.10); turn(b.chest, U, bank * 0.12);
  turn(b.neck, F, bank * 0.30); turn(b.head, F, bank * 0.35); turn(b.head, U, bank * 0.45);
  turn(b.armL, D, -0.45 * kb * f); turn(b.armR, D, -0.45 * kb * f);
  turn(b.legL, D, -0.12 * kb); turn(b.legR, D, -0.12 * kb);
  turn(b.spineMid, R, -0.10 * up * f + 0.06 * dn); turn(b.chest, R, -0.12 * up * f + 0.06 * dn);
  turn(b.head, R, -0.25 * up + 0.20 * dn);
  turn(b.armL, D, 0.55 * dn * f); turn(b.armR, D, -0.55 * dn * f);
  turn(b.legL, R, 0.30 * up * f); turn(b.shinL, R, -0.45 * up * f);
}
