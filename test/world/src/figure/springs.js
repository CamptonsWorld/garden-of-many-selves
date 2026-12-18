// Spring chains for hair and cloth, in the manner of VRM's spring bones: each bone of a chain points at a tip that
// is moved by its own momentum, a pull back toward the way the bone hangs at rest, gravity and the wind, and is then
// held at the bone's length and pushed out of the body's colliders (spheres and capsules on her bones). The bone is
// turned to point at it. Runs after the clips, the feet and the lean have posed the skeleton, at a steady 60 steps a
// second, however fast the frames come.
//
// What the body's own motion does to a chain is tempered: part of the figure's travel and turn ("carry") moves the
// chains with her, so a run trails her robe and hair back a little rather than dragging them out flat behind her.
import * as THREE from '../../vendor/three/three.module.js';

const STEP = 1 / 60;
const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _iq = new THREE.Quaternion();
const _w = new THREE.Vector3(), _p = new THREE.Vector3(), _u = new THREE.Vector3();

/** Closest point to p on the segment a..b (into out). */
function closest(p, a, b, out) {
  _d.subVectors(b, a);
  const len2 = _d.lengthSq();
  const t = len2 > 1e-12 ? THREE.MathUtils.clamp(_c.subVectors(p, a).dot(_d) / len2, 0, 1) : 0;
  return out.copy(a).addScaledVector(_d, t);
}

/**
 * @param object the figure (its world travel and turn are what the chains partly carry)
 * @param bones the figure's bones by name
 * @param chains [{ names: [bone, ..., tip], stiffness, drag, gravity, wind, carry, radius, colliders: [names] }]
 *   (the tip is a bone with no weight of its own, where the last bone points)
 * @param colliders { name: { from, to?, offset?, offsetTo?, r } }: a sphere round a point on bone `from`, or a
 *   capsule from there to a point on bone `to` (offsets in the bone's own space)
 * Chains with the same `ring` name are held to their neighbours (in the order given, round the ring), and those with
 * an `around` bone are pushed out of colliders only outward from it.
 */
export function createSprings(object, bones, chains, colliders, { ringSlack = 1.2 } = {}) {
  object.updateMatrixWorld(true);
  // the colliders, and where each chain joint sits from each of them in the sculpted pose: where the sculpt has a
  // chain closer to a collider than its radius (her robe hugging a leg), that pair only pushes to that distance
  const C = Object.entries(colliders).map(([name, c]) => ({
    name, r: c.r, from: bones[c.from], to: c.to ? bones[c.to] : null,
    offset: new THREE.Vector3().fromArray(c.offset ?? [0, 0, 0]), offsetTo: new THREE.Vector3().fromArray(c.offsetTo ?? [0, 0, 0]),
    a: new THREE.Vector3(), b: new THREE.Vector3(),
  })).filter((c) => c.from);
  const placeColliders = () => {
    for (const c of C) {
      c.a.copy(c.offset).applyMatrix4(c.from.matrixWorld);
      if (c.to) c.b.copy(c.offsetTo).applyMatrix4(c.to.matrixWorld);
      else c.b.copy(c.a);
    }
  };
  placeColliders();
  const joints = [];
  const list = [];
  for (const ch of chains) {
    const bs = ch.names.map((n) => bones[n]);
    if (bs.some((b) => !b)) continue;
    const use = C.filter((c) => !ch.colliders || ch.colliders.includes(c.name));
    const js = [];
    for (let i = 0; i < bs.length - 1; i++) {
      const bone = bs[i], child = bs[i + 1];
      const head = bone.getWorldPosition(new THREE.Vector3()), tip = child.getWorldPosition(new THREE.Vector3());
      const k = i / Math.max(1, bs.length - 2); // 0 at the root, 1 at the last bone: looser toward the tip
      const j = {
        bone, child, rest: bone.quaternion.clone(), axis: child.position.clone().normalize(), length: head.distanceTo(tip),
        tail: tip.clone(), prev: tip.clone(),
        stiffness: ch.stiffness * (1 - 0.35 * k), drag: ch.drag, gravity: ch.gravity, wind: ch.wind * (0.6 + 0.6 * k), radius: ch.radius,
        hits: use.map((c) => {
          const at = closest(tip, c.a, c.b, new THREE.Vector3()).distanceTo(tip);
          return { c, r: Math.max(c.r * 0.45, Math.min(c.r, at - 0.004) + ch.radius) };
        }),
      };
      js.push(j);
      joints.push(j);
    }
    list.push({ ...ch, around: ch.around ? bones[ch.around] : null, joints: js });
  }

  let started = false, debt = 0;
  const lastPos = new THREE.Vector3(), lastQ = new THREE.Quaternion();
  const pos = new THREE.Vector3(), rot = new THREE.Quaternion(), turn = new THREE.Quaternion();
  const g = new THREE.Vector3(0, -1, 0), air = new THREE.Vector3();

  function reset() {
    for (const j of joints) {
      j.bone.quaternion.copy(j.rest);
    }
    object.updateMatrixWorld(true);
    for (const j of joints) {
      j.child.getWorldPosition(j.tail);
      j.prev.copy(j.tail);
    }
  }

  // Rings: the chains of a skirt are held to their neighbours round it (no further apart than a little more than
  // they hang in the sculpt), so a leg can't slip between two of them: it carries both
  const rings = [];
  for (const group of new Set(list.filter((ch) => ch.ring).map((ch) => ch.ring))) {
    const chs = list.filter((ch) => ch.ring === group);
    const levels = Math.min(...chs.map((ch) => ch.joints.length));
    const links = [];
    for (let k = 0; k < chs.length; k++) {
      const a = chs[k], b = chs[(k + 1) % chs.length];
      for (let i = 0; i < levels; i++) links.push({ a: a.joints[i], b: b.joints[i], max: a.joints[i].tail.distanceTo(b.joints[i].tail) * (ringSlack ?? 1.2) });
    }
    rings.push({ chs, links });
  }

  // where the tip of a bone may be: out of the body, above the ground and at the bone's length; then the bone turns to it
  function settle(ch, j, next, head, restDir, rq, pq, ground) {
    next.sub(head).setLength(j.length).add(head);
    // out of the body: each collider pushes the tip out to its radius. A skirt's chains (with an `around` bone,
    // the middle they hang round) are only ever pushed outward from that middle: a leg swung forward through a
    // chain at the front carries it forward, in front of the knee, never leaves it behind
    if (ch.around) {
      ch.around.getWorldPosition(_u);
      _u.subVectors(next, _u).setY(0);
      if (_u.lengthSq() > 1e-8) _u.normalize();
    }
    for (const hit of j.hits) {
      const c = hit.c;
      const p = closest(next, c.a, c.b, _p);
      const off = _c.subVectors(next, p);
      const dist = off.length();
      if (ch.around && _u.lengthSq() > 0.5) {
        // the tip is in the leg, or on the near side of it from the middle: out along the ray from the middle
        const along = off.dot(_u);
        const across2 = Math.max(0, off.lengthSq() - along * along);
        if ((dist < hit.r || along < 0) && across2 < hit.r * hit.r) {
          next.addScaledVector(_u, -along + Math.sqrt(hit.r * hit.r - across2));
          next.sub(head).setLength(j.length).add(head);
        }
        continue;
      }
      if (dist < hit.r) {
        if (dist > 1e-6) next.copy(p).addScaledVector(off, hit.r / dist);
        else next.addScaledVector(restDir, hit.r);
        next.sub(head).setLength(j.length).add(head);
      }
    }
    // and above the ground
    if (ground) {
      const gy = ground(next.x, next.z) + 0.01;
      if (next.y < gy) { next.y = gy; next.sub(head).setLength(j.length).add(head); }
    }
    j.tail.copy(next);
    // turn the bone to point at its tip
    _c.subVectors(next, head).normalize();
    _q.setFromUnitVectors(restDir, _c).multiply(rq);
    j.bone.quaternion.copy(_iq.copy(pq).invert().multiply(_q));
    j.bone.updateMatrixWorld(true);
  }

  // the bone's head, its parent's world turn, and the way it hangs at rest from there
  const _h = new THREE.Vector3(), _rd = new THREE.Vector3(), _rq2 = new THREE.Quaternion(), _pq2 = new THREE.Quaternion();
  function frameOf(j) {
    j.bone.getWorldPosition(_h); // (its own turn doesn't move it)
    j.bone.parent.getWorldQuaternion(_pq2);
    _rq2.multiplyQuaternions(_pq2, j.rest);
    _rd.copy(j.axis).applyQuaternion(_rq2);
  }

  function step(h, wind, ground) {
    placeColliders();
    for (const ch of list) {
      for (const j of ch.joints) {
        frameOf(j);
        // momentum, the pull back toward its rest, gravity and the wind
        _c.subVectors(j.tail, j.prev).multiplyScalar(1 - j.drag);
        const next = _w.copy(j.tail).add(_c).addScaledVector(_rd, j.stiffness * h).addScaledVector(g, j.gravity * h);
        if (wind && j.wind) next.addScaledVector(wind(j.tail.x, j.tail.y, j.tail.z, air), j.wind * h);
        j.prev.copy(j.tail);
        settle(ch, j, next, _h, _rd, _rq2, _pq2, ground);
      }
    }
    for (const ring of rings) {
      for (let it = 0; it < 2; it++) {
        for (const l of ring.links) {
          const d = l.a.tail.distanceTo(l.b.tail);
          if (d <= l.max) continue;
          _c.subVectors(l.b.tail, l.a.tail).multiplyScalar((d - l.max) / d / 2);
          l.a.tail.add(_c); l.b.tail.sub(_c);
        }
        // and each chain settles again from its root, out of the legs once more
        for (const ch of ring.chs) {
          for (const j of ch.joints) {
            frameOf(j);
            settle(ch, j, _w.copy(j.tail), _h, _rd, _rq2, _pq2, ground);
          }
        }
      }
    }
  }

  return {
    joints,
    /**
     * @param wind (x, y, z, out) => the wind there (m/s), or null
     * @param ground (x, z) => the height of the ground there, or null
     */
    update(dt, wind = null, ground = null) {
      object.getWorldPosition(pos);
      object.getWorldQuaternion(rot);
      if (!started || pos.distanceTo(lastPos) > 2.5 || dt > 0.5) {
        reset();
        started = true;
        lastPos.copy(pos); lastQ.copy(rot);
        debt = 0;
        return;
      }
      // the part of her travel and turn the chains are carried through
      for (const ch of list) {
        const k = ch.carry ?? 0.7;
        if (!k) continue;
        _a.subVectors(pos, lastPos).multiplyScalar(k);
        turn.copy(lastQ).invert().premultiply(rot); // rot * lastQ^-1
        _q.identity().slerp(turn, k);
        for (const j of ch.joints) {
          for (const v of [j.tail, j.prev]) v.sub(lastPos).applyQuaternion(_q).add(lastPos).add(_a);
        }
      }
      lastPos.copy(pos); lastQ.copy(rot);
      debt = Math.min(debt + dt, STEP * 4);
      // (between steps the bones keep their last turn: the clips have no tracks for them)
      while (debt >= STEP) {
        step(STEP, wind, ground);
        debt -= STEP;
      }
    },
    reset() { started = false; },
  };
}
