// Walking a place as Lumina: the same steps she has at the Tree of Self, in the small places. It is loaded only when
// someone asks to walk. Someone who has made their own figure and chosen to walk as it walks as that instead (self.js). What she can stand on and bump into is read from the place itself (its ground, stones, trunks,
// walls and furniture); leaves, flowers and light she passes through.
//
// A place says where with `roam` (see visit.js):
//   { from: [x, z], face: [x, z], at: [x, z], reach, block(x, z), level, solids: [[x, z, r, height]], eye,
//     ceiling (how high she may fly, metres above the ground; 4.5 unless said), fly: false (no flying here) }
// `level`: she goes no deeper than this (the water's edge). A thing to touch can say where her feet go for it: `foot: [x, z]`.
//
// Open country (the island) says a little more: `solid(physics, RAPIER)` puts in shapes of its own, where the root has
// none that can be read; `surface(x, z)` is the lowest she may fly there (the water); `most` how far back the eye may go,
// `rise` how far it lifts over her as she lies into the air (a share of how far back it is), `chase` how fast it comes round behind her there, `sight` how far off a tap on the ground is heard.
import * as THREE from '../../vendor/three/three.module.js';
import RAPIER from '../figure/rapier/rapier.mjs';
import { Animator } from '../figure/animator.js';
import { Player, TUNING } from '../figure/player.js';
import { figure } from './lumina.js';
import { ownFigure, walkingAs } from './self.js';
import { clamp, lerp, V } from './kit.js';
import { createAirborne } from '../figure/flight/airborne.js';
import { ROOM } from '../figure/flight/flight.js';

const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const UP = V(0, 1, 0);

/** Can she touch it? Solid paint only: no leaves (cut out), no light or water (see-through), nothing marked `pass`. */
function solid(m) {
  if (!m.isMesh || m.isSkinnedMesh || m.userData.pass) return false;
  const t = Array.isArray(m.material) ? m.material[0] : m.material;
  if (!t?.isMeshStandardMaterial || t.transparent || t.alphaTest) return false;
  for (let o = m; o; o = o.parent) if (!o.visible || o.userData.pass) return false;
  return true;
}

/** The place's own shapes as one set of colliders. */
function solids(world, root, at, reach, top) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), size = V(), p = V(), m4 = new THREE.Matrix4();
  let triangles = 0;
  const put = (g, matrix) => {
    g.boundingBox ?? g.computeBoundingBox();
    box.copy(g.boundingBox).applyMatrix4(matrix).getSize(size);
    if (Math.max(size.x, size.y, size.z) < 0.16 || box.min.y > top - 1) return;
    if (Math.hypot(Math.max(box.min.x - at[0], 0, at[0] - box.max.x), Math.max(box.min.z - at[1], 0, at[1] - box.max.z)) > reach + 3) return;
    const src = g.attributes.position, points = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) p.fromBufferAttribute(src, i).applyMatrix4(matrix).toArray(points, i * 3);
    const all = g.index ? g.index.array : Uint32Array.from({ length: src.count }, (_, i) => i), index = [];
    // only what is within her reach, and no higher than the eye goes
    const near = (i) => Math.hypot(points[i * 3] - at[0], points[i * 3 + 2] - at[1]) < reach + 3 && points[i * 3 + 1] < top;
    for (let i = 0; i < all.length; i += 3) if (near(all[i]) || near(all[i + 1]) || near(all[i + 2])) index.push(all[i], all[i + 1], all[i + 2]);
    if (!index.length) return;
    triangles += index.length / 3;
    world.createCollider(RAPIER.ColliderDesc.trimesh(points, new Uint32Array(index), RAPIER.TriMeshFlags?.FIX_INTERNAL_EDGES).setFriction(0));
  };
  root.traverse((m) => {
    if (!solid(m)) return;
    if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); put(m.geometry, m4.premultiply(m.matrixWorld)); }
    else put(m.geometry, m.matrixWorld);
  });
  return triangles;
}

// (she is mostly seen from behind, on her shaded side, so the sky's light on her is stronger than when she stands waiting)
// `as`: the saved character to walk as (self.js's walkingAs()), null for Lumina; left out, it is looked up here.
export async function createWalk({ w, scene, camera, lit, roam, spots, onProgress, as }) {
  const lumina = () => figure({ ...lit, sky: lit.sky.clone().multiplyScalar(roam.light ?? 1.45), lampColor: lit.lampColor.clone().multiplyScalar(0.6), lampMost: 0.55 }, 'starter-man-clips.glb', onProgress);
  const me = as === undefined ? await walkingAs() : as;
  // (their own figure, or Lumina if it cannot be made: `own` is its body, and she has a light at her throat and springs)
  const coming = me ? ownFigure(me, { onProgress }).catch((e) => { console.warn('Your own figure could not come, so Lumina walks', e); return lumina(); }) : lumina();
  const [{ man, heart = null, springs = null, body: own = null, lips: tones = null }] = await Promise.all([coming, RAPIER.init()]);
  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const centre = roam.at ?? [0, 0], reach = roam.reach ?? 10;
  const ceiling = roam.fly === false ? 0 : roam.ceiling ?? 4.5;
  const triangles = solids(physics, w.root, centre, reach, Math.max(7, ceiling + 4));
  for (const [x, z, r, high = 3] of roam.solids ?? []) physics.createCollider(RAPIER.ColliderDesc.cylinder(high / 2, r).setTranslation(x, w.ground(x, z) + high / 2, z).setFriction(0));
  roam.solid?.(physics, RAPIER);
  physics.step();

  let walker = null;
  // where the floor is under a point, from as high as `from`
  const down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const floor = (x, z, from) => { down.origin = { x, y: from, z }; const hit = physics.castRay(down, 12, true, undefined, undefined, undefined, walker?.body); return hit ? from - hit.timeOfImpact : w.ground(x, z); };
  // where she is set down: on the highest thing under her feet, never in the joint between two stones, where she would stick
  const footing = (x, z) => {
    const from = (roam.y ?? w.ground(x, z)) + 1.2, y = floor(x, z, from);
    return Math.max(y, ...[[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].map(([a, b]) => floor(x + a, z + b, from)).filter((h) => h < y + 0.4));
  };
  const [sx, sz] = roam.from, spawn = V(sx, footing(sx, sz), sz);
  const face = roam.face ?? [0, 0], yaw0 = Math.atan2(face[0] - sx, face[1] - sz);

  const body = man.object;
  scene.add(body);
  const animator = new Animator(man);
  walker = new Player({ RAPIER, world: physics, man, animator, spawn, yaw: yaw0, tuning: { ...TUNING, radius: 0.24, height: 1.7, stepHeight: 0.32, jumpHeight: 0.5 } });
  body.position.copy(walker.feet);   // (the eye looks for her there, also before her first step)
  physics.step();

  // ---- the eye behind her --------------------------------------------------------------------------------------------------
  const eye = { yaw: yaw0, pitch: 0.16, want: roam.eye ?? 3.3, far: roam.eye ?? 3.3, pivot: V(), still: 0 };
  const back = V(), right = V(), from = V(), goal = V(), most = roam.most ?? 7;
  let first = false;   // (through her own eyes)
  function cast(a, d, max) { const t = walker.castRay(a, d, max); return t ?? max; }
  function follow(dt) {
    const at = wing?.flying ? walker.feet : body.position, air = wing?.view(dt);
    if (air) eye.want = clamp(eye.want + air.pull, 1.6, most);
    goal.set(at.x, at.y + (wing?.flying ? 1.5 : 1.32), at.z);
    if (eye.pivot.lengthSq() === 0) eye.pivot.copy(goal);
    eye.pivot.x = damp(eye.pivot.x, goal.x, 12, dt);
    eye.pivot.z = damp(eye.pivot.z, goal.z, 12, dt);
    eye.pivot.y = damp(eye.pivot.y, goal.y, 6, dt);
    // left alone, the eye comes round behind her as she goes
    eye.still += dt;
    const off = wrap(walker.yaw - eye.yaw);
    if (eye.still > 1 && walker.speed > 0.4 && Math.abs(off) < 2.3) eye.yaw += off * Math.min(1, dt * (wing?.flying ? roam.chase ?? 0.9 : 0.9));
    const tip = eye.pitch + (first || !wing?.flying ? 0 : (roam.rise ? 0.06 * wing.s.prone : 0)), c = Math.cos(tip), tall = innerHeight > innerWidth;
    back.set(-Math.sin(eye.yaw) * c, Math.sin(tip), -Math.cos(eye.yaw) * c);
    right.set(-Math.cos(eye.yaw), 0, Math.sin(eye.yaw));
    if (first) {
      // (her head goes with her as she lies into the air)
      const lying = wing?.flying ? wing.s.prone : 0;
      camera.position.copy(eye.pivot).addScaledVector(back, -0.14 - lying * 0.3); camera.position.y += (wing?.flying ? 0.1 : 0.29) - lying * 0.35;
      camera.up.copy(UP);
      camera.lookAt(camera.position.x - back.x * 6, camera.position.y - back.y * 6, camera.position.z - back.z * 6);
      eye.far = 0.6;
      return finishView(air, tall, false);
    }
    const want = eye.want * (tall ? 1.15 : 1), side = tall ? 0 : 0.42 * Math.min(1, want / 3);
    from.copy(eye.pivot).addScaledVector(right, side ? Math.max(0, Math.min(side, cast(eye.pivot, right, side + 0.25) - 0.25)) : 0);
    const free = Math.max(0.55, cast(from, back, want + 0.3) - 0.3);
    eye.far = free < eye.far ? damp(eye.far, free, 18, dt) : damp(eye.far, free, 3, dt);
    camera.position.copy(from).addScaledVector(back, eye.far);
    // (over open country it looks down on her as she lies into the air, and she keeps to the lower half of the picture)
    if (roam.rise && wing?.flying) { const up = eye.far * roam.rise * wing.s.prone; camera.position.y += up; from.y += up; }
    camera.up.copy(UP);
    camera.lookAt(from.x - back.x * 6, from.y - back.y * 6 + 0.12, from.z - back.z * 6);
    finishView(air, tall, camera.position.distanceTo(eye.pivot) > 0.6);
  }
  function finishView(air, tall, seen) {
    camera.fov = (tall ? 66 : 54) + (air?.fov ?? 0);
    camera.aspect = innerWidth / innerHeight;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    body.visible = !hidden && seen;
  }

  // ---- what she is asked to do --------------------------------------------------------------------------------------------
  const keys = new Set(), stick = { x: 0, y: 0 };
  let pilot = null, jump = false, aim = null, hidden = false, clock = 0, stuck = 0, nearest = null, arrived = null, rise = false, sink = false, tapped = -1e9;
  const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  function asked(dt) {
    let x = stick.x, y = stick.y, heading = eye.yaw, quick = false, device = 'pad';
    for (const k of keys) if (KEYS[k]) { x += KEYS[k][0]; y += KEYS[k][1]; }
    let far = Math.hypot(x, y);
    if (far > 0.05) { aim = null; quick = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.97; if (far > 1) { x /= far; y /= far; } }
    else if (aim) {
      const dx = aim.at.x - walker.feet.x, dz = aim.at.z - walker.feet.z, d = Math.hypot(dx, dz);
      if (d < aim.best - 0.12) { aim.best = d; stuck = 0; } else stuck += dt;
      // (something in the way of a thing she was sent to: from there it is opened all the same)
      const there = aim.spot ? close(aim.spot) : d < 0.3;
      if (there || stuck > 1.1) { const s = aim.spot; aim = null; stuck = 0; if (s) arrived = s; x = y = 0; }
      else { heading = Math.atan2(dx, dz); x = 0; y = wing?.flying ? clamp(d / 2.5, 0.25, 1) : 1; quick = d > 6; }   // (in the air she eases up to it)
    }
    // (a walk is the pace here; a run is a light one, for a small place)
    const pace = quick ? 0.78 : 0.6;
    const s = { move: { x: x * pace, y: y * pace }, walk: !quick, sprint: false, strafe: false, jump, look: { x: 0, y: 0 }, zoom: 0, device, heading, quick, steer: { x, y } };
    if (!quick) { s.move.x = x; s.move.y = y; }
    jump = false;
    return s;
  }
  for (const s of spots) { const [a = 0.6, , c = 0.6] = s.foot ? [0, 0, 0] : s.size ?? []; s.reachX = a / 2; s.reachZ = c / 2; s.stand = s.foot ? V(s.foot[0], 0, s.foot[1]) : s.hitMesh.position; }
  const dist = (s) => Math.hypot(Math.max(0, Math.abs(s.stand.x - walker.feet.x) - s.reachX), Math.max(0, Math.abs(s.stand.z - walker.feet.z) - s.reachZ));
  // (from high in the air nothing is within reach: she comes down to it)
  const aloft = () => !!wing?.flying && walker.feet.y - floor(walker.feet.x, walker.feet.z, walker.feet.y + 0.6) > 1.7;
  // (`later`: what is behind her as she comes in is not told until she has first been this far from it)
  const close = (s) => !s.later && dist(s) < (s.near ?? 1.25) && !aloft();

  const air = (x, y, z, out) => out.set(0.3 + 0.25 * Math.sin(clock * 0.6), 0, 0.12 * Math.sin(clock * 0.43)), local = V(), gaze = V(), was = V();
  let breeze = air;
  const out = (x, z) => !!roam.block?.(x, z, walker.feet.y) || (roam.level !== undefined && floor(x, z, walker.feet.y + 0.6) < roam.level);
  // Flight (figure/flight/): a drift for a small place. She may fly over water but not come down in it, and not past
  // what the place blocks; the place says how high.
  const flew = V();
  const wing = ceiling > 0 ? createAirborne({
    walker, animator, man, physics,
    floorAt: (x, z) => Math.max(floor(x, z, walker.feet.y + 0.6), roam.surface?.(x, z) ?? roam.level ?? -Infinity),
    tuning: { ...ROOM, ceiling, ...(roam.flight ?? {}) },
    bounds: (x, z) => !!roam.block?.(x, z, walker.feet.y),
    canLand: (x, z) => !out(x, z),
    onChange: (on) => { window.GardenControls?.setAction('fly', { on }); document.body.classList.toggle('flying', on); },
  }) : null;
  if (wing) breeze = wing.breeze(air);
  function put(x, z, y = walker.feet.y) {
    walker.body.setTranslation({ x, y: y + walker.t.radius + walker.halfHeight() + 0.02, z }, true);
    physics.propagateModifiedBodyPositionsToColliders();
    walker.feet.set(x, y, z);
  }
  function step(dt, frozen) {
    clock += dt;
    const ask = frozen ? { move: { x: 0, y: 0 }, walk: true, look: { x: 0, y: 0 }, device: 'pad', heading: eye.yaw } : asked(dt);
    was.copy(walker.feet);
    const flying = !!wing?.flying;
    if (flying) {
      if (frozen) wing.stop(false);
      else {
        // (the thumb's Jump button held rises, its Down button sinks: ui/garden-controls.js)
        const t = window.GardenControls?.read?.(dt), m = ask.steer, cy = ask.heading, led = pilot?.(dt);
        wing.move(dt, led ?? { dirX: Math.sin(cy) * m.y - Math.cos(cy) * m.x, dirZ: Math.cos(cy) * m.y + Math.sin(cy) * m.x, up: rise || !!t?.up, down: sink || !!t?.down, sprint: ask.quick });
      }
    } else walker.update(dt, ask, ask.heading);
    // the water's edge and the end of the place: she slides along them
    const f = walker.feet, ex = f.x - centre[0], ez = f.z - centre[1], away = Math.hypot(ex, ez);
    if (away > reach) put(centre[0] + (ex / away) * reach, centre[1] + (ez / away) * reach);
    if (!flying && out(f.x, f.z) && !out(was.x, was.z)) { if (!out(f.x, was.z)) put(f.x, was.z); else if (!out(was.x, f.z)) put(was.x, f.z); else put(was.x, was.z); walker.speed *= 0.9; }
    // (nothing here is a fall: if she ever drops through, she is back where she came in)
    if (f.y < -6) { put(spawn.x, spawn.z, spawn.y + 0.05); walker.vel.set(0, 0, 0); }
    const at = wing?.flying ? flew.copy(f) : walker.visualRoot(dt);
    // (her place and her lean: upright on her feet, or lying into the air as she flies)
    let posed = false;
    if (wing) posed = wing.pose(dt, at, walker.yaw);
    else { body.position.copy(at); body.rotation.set(0, walker.yaw, 0); body.updateMatrixWorld(true); }
    const grounded = !wing?.flying && walker.grounded && walker.mode !== 'jump' && walker.mode !== 'air';
    local.copy(walker.vel).applyAxisAngle(UP, -walker.yaw);
    animator.update(dt, { speed: walker.mode === 'move' ? walker.speed : Math.hypot(local.x, local.z), moveAngle: walker.moveAngle, grounded });
    animator.relaxHands(walker.speed);
    animator.uprightTrunk(dt, walker.speed, grounded ? 1 : posed ? 0 : 0.3);
    if (nearest && !frozen) gaze.copy(nearest.hitMesh.position).sub(at).setY(nearest.hitMesh.position.y - at.y - 1.5).normalize(); else camera.getWorldDirection(gaze);
    animator.lookToward(dt, gaze, walker.mode === 'move' || walker.mode === 'idleExtra' ? clamp(1 - (walker.speed - 1.5) / 2) : 0);
    animator.armClearance(dt);
    if (walker.mode === 'move') animator.leanInto(dt, walker.turnRate, walker.speed, walker.accelF); else animator.leanInto(dt, 0, 0, 0);
    animator.placeFeet(dt, (x, z, y) => walker.ground(x, z, y, 1.4), at.y, grounded ? 1 : 0);
    wing?.apply();   // the flight clips over her own pose
    body.updateMatrixWorld(true);
    springs?.update(dt, wing ? breeze : air, () => at.y);
    if (heart) heart.material.opacity = 0.5 + 0.2 * Math.sin(clock * 2.4);
    own?.update(dt);   // what their own figure carries: a lantern hangs straight, wings flutter
    nearest = null;
    let best = 99;
    for (const s of spots) { const d = dist(s); if (s.later && d > s.later) s.later = 0; if (d < best && close(s)) { best = d; nearest = s; } }
  }

  return {
    body, walker, eye, stick, keys, triangles, wing, physics, RAPIER, animator, tones,
    /** Is it the person's own figure who walks (not Lumina)? */
    own: !!own,
    /** The height of the floor under a point, looked for from as high as `from`. */
    floorAt: (x, z, from) => floor(x, z, from),
    get hidden() { return hidden; },
    /** Is she in the air? And: take off, or stop flying (false if she may not, here). */
    get flying() { return !!wing?.flying; },
    fly() { return wing ? wing.toggle() : false; },
    /** Somebody else at the reins: fn(dt) gives what wing.move takes ({ dirX, dirZ, up, down, sprint, lift, free }), or null. */
    get pilot() { return pilot; }, set pilot(fn) { pilot = fn; },
    /** The light has changed (`lit` was written to): her paint follows it. */
    relight() { if (tones) { tones.uSky.value.copy(lit.sky).multiplyScalar(roam.light ?? 1.45); tones.uLampColor.value.copy(lit.lampColor).multiplyScalar(0.6); } },
    /** A hop, from a button (a key says so with key()). */
    hop() { if (!wing?.flying) jump = true; },
    land() { wing?.stop(false, true); },
    /** Is someone asking her to go somewhere, rather than letting her stand? */
    get asked() { return !!(aim || stick.x || stick.y || [...keys].some((k) => KEYS[k])); },
    get near() { return nearest; },
    /** Is a rise or sink key held? */
    get lifting() { return rise || sink; },
    /** The thing she was sent to and has reached, told once. */
    reached() { const s = arrived; arrived = null; return s; },
    /** A key went down or up. True if it is one of hers. */
    key(code, on) {
      if (code === 'Space') {
        // (with the shared controls on the page, Space twice quickly is theirs to tell: visit.js hears it as 'fly')
        if (on && !rise && wing && !window.GardenControls) { const now = performance.now(); if (now - tapped < 320) { tapped = -1e9; wing.toggle(); } else tapped = now; }
        if (on && !wing?.flying) jump = true;
        rise = on;
        return true;
      }
      if (code === 'KeyC') { sink = on; return !!wing; }
      if (code === 'KeyG' && wing && !window.GardenControls) { if (on) wing.toggle(); return true; }
      if (!KEYS[code] && !/^Shift/.test(code)) return false;
      if (on) keys.add(code); else keys.delete(code);
      return true;
    },
    still() { keys.clear(); stick.x = stick.y = 0; aim = null; rise = sink = false; },
    /** Sends her to a point on the ground, or to one of the things to touch. */
    go(at, spot = null) { aim = { at: (spot?.stand ?? at).clone(), spot, best: Infinity }; stuck = 0; },
    /** Where a line from the eye meets the place: for a tap on the ground. */
    hit(ray) { const { origin: o, direction: d } = ray, t = walker.castRay(o, d, roam.sight ?? 30); return t === null ? null : V().copy(d).multiplyScalar(t).add(o); },
    look(dx, dy) { eye.yaw -= dx; eye.pitch = clamp(eye.pitch + dy, first ? -1.2 : -0.5, 1.1); eye.still = 0; },
    /** Through her own eyes, or from behind her. */
    get first() { return first; }, set first(on) { if (first === on) return; first = on; eye.pitch = on ? 0.02 : 0.16; eye.far = on ? 0.6 : 1; },
    zoom(k) { eye.want = clamp(eye.want + k * 0.35, 1.6, Math.max(6, most - 1)); },
    hide(on) { hidden = on; body.visible = !on; },
    /** Back at the way in, or wherever she is put. */
    stand(x = spawn.x, z = spawn.z, yaw = yaw0) { wing?.stop(false, true); put(x, z, footing(x, z)); walker.visualY = walker.feet.y; body.position.copy(walker.feet); walker.speed = 0; walker.mode = 'move'; walker.vel.set(0, 0, 0); walker.yaw = walker.lastYaw = eye.yaw = yaw; eye.pivot.set(0, 0, 0); eye.far = eye.want; animator.lock = animator.lockOff = null; animator.enter(animator.locoState({ strafe: false }), 0.05); springs?.reset(); },
    /** Puts her in the air at a point, heading `yaw`, already under way at `speed` metres a second. */
    aloft(x, y, z, yaw, speed = 0) {
      wing?.stop(false, true); put(x, z, y);
      Object.assign(walker, { visualY: y, grounded: false, airTime: 1, mode: 'air', yaw, lastYaw: yaw });
      walker.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
      eye.yaw = yaw; eye.pivot.set(0, 0, 0); eye.far = eye.want;
      wing?.start(); springs?.reset();
    },
    step, follow,
  };
}
