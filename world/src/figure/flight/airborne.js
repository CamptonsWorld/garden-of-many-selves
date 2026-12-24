// Lumina in the air: joins Flint Engine's flight model (flight.js) and its clip character (character.js) to her
// walker, the way Flint's painted wanderer flies. The meadow and every walkable place use this one file.
//
// Flight is arcade flight with momentum: she holds her height when the keys are let go. Under hover speed she
// slides any way; above it the thrust goes along her nose, so turns are carved and she banks into them. Up climbs,
// down dives (a dive lends speed, a climb costs some), sprint boosts. Touching the ground never drops her out of
// the air at once: holding down against it, or resting on it slowly, lands her with a short settle.
//
//   const wing = createAirborne({ walker, animator, man, physics, floorAt, tuning, bounds, canLand, onChange });
//   wing.toggle()                                  take off, or stop flying (she falls and lands)
//   each frame:
//     if (wing.flying) wing.move(dt, { dirX, dirZ, up, down, sprint });  else walker.update(...)
//     const at = wing.flying ? walker.feet : walker.visualRoot(dt);
//     const posed = wing.pose(dt, at, walker.yaw);  sets her place and lean; true while the air's clips have her
//     ... her own animator ...
//     wing.apply();                                 the clip pose over her own, with the bank / dive / climb layers
//     wing.view(dt) -> { fov, pull, lines, velocity }   what the camera and the air do with the speed
import * as THREE from '../../../vendor/three/three.module.js';
import { createFlight, FLIGHT } from './flight.js';
import { createCharacter, loadClipLibrary } from './character.js';

export function createAirborne({ walker, animator, man, physics, floorAt, tuning = FLIGHT, bounds = null, canLand = null, onChange = null }) {
  const fly = createFlight(tuning);
  const body = man.object;
  let chr = null, flying = false, airW = 0, landT = 9, landFall = 0, clock = 0, posed = false, fovAdd = 0, pulled = 0, streaks = 0;
  const lean = new THREE.Euler(0, 0, 0, 'YXZ'), chest = new THREE.Vector3(), velocity = new THREE.Vector3();
  const ready = loadClipLibrary()
    .then((lib) => { chr = createCharacter(body, lib, { pelvisFit: man.pelvisFit ?? null, pace: FLIGHT.cruiseSpeed / tuning.cruiseSpeed }); })
    .catch((err) => console.warn('[garden] flight clips', err));

  function start() {
    if (flying) return true;
    flying = true;
    fly.enter({ vx: walker.vel.x, vy: walker.vel.y, vz: walker.vel.z }, walker.yaw, walker.grounded || walker.airTime < 0.45);
    walker.kcc.disableSnapToGround();
    walker.mode = 'air'; walker.grounded = false;
    animator.lock = null; animator.lockOff = null;
    animator.enter(animator.oneShot('air', 'Jump_Loop', { loop: true }), 0.25);   // the pose is laid over her fall loop
    onChange?.(true);
    return true;
  }

  /** Back to her own legs, in the air: her walker falls (or, touching down, plays its landing) from here. */
  function stop(landing = false, anywhere = false) {
    if (!flying) return true;
    if (!anywhere && canLand && !canLand(walker.feet.x, walker.feet.z)) return false;   // not over water
    flying = false;
    fly.exit();
    walker.kcc.enableSnapToGround(0.45);
    walker.mode = 'air'; walker.grounded = false; walker.airTime = Math.max(walker.airTime, 0.3);
    walker.vel.set(fly.s.vx, landing ? -1.5 : Math.min(fly.s.vy, 2), fly.s.vz);
    walker.lastFallSpeed = landing ? 3 : 0;
    if (landing) { landT = 0; landFall = Math.max(0, -fly.s.vy, Math.hypot(fly.s.vx, fly.s.vz) * 0.5); }
    walker.speed = Math.hypot(fly.s.vx, fly.s.vz);
    onChange?.(false);
    return true;
  }

  /** One frame of flight. dirX, dirZ: where she is steered, in the world (length 0..1). `lift`: -1 to 1, in place of up and down. */
  function move(dt, ask) {
    const n = Math.max(1, Math.min(6, Math.round(dt * 60))), h = dt / n;
    const half = walker.halfHeight() + walker.t.radius + 0.02;
    for (let i = 0; i < n && flying; i++) {
      const f = walker.feet;
      const v = fly.step(h, { dirX: ask.dirX, dirZ: ask.dirZ, jump: ask.up, descend: ask.down, sprint: ask.sprint, lift: ask.lift }, { y: f.y, groundY: floorAt(f.x, f.z) });
      // a shape cast: no passing through the land, stones, trunks or walls (`free`: a guided flight, along a way known to be clear)
      if (!ask.free) walker.kcc.computeColliderMovement(walker.collider, { x: v.x * h, y: v.y * h, z: v.z * h });
      const mv = ask.free ? { x: v.x * h, y: v.y * h, z: v.z * h } : walker.kcc.computedMovement();
      let grounded = !ask.free && walker.kcc.computedGrounded() && v.y <= 0;
      const nx = f.x + mv.x, nz = f.z + mv.z;
      if (bounds && bounds(nx, nz, f)) {
        // the edge of the place: stop dead rather than pass
        fly.s.vx = fly.s.vz = 0;
        fly.after(h, { actual: { x: 0, y: 0, z: 0 }, grounded: false, ascending: ask.up });
        continue;
      }
      const p = walker.body.translation();
      let ny = p.y + mv.y;
      const floor = floorAt(nx, nz);
      if (ny - half < floor) { ny = floor + half; grounded = v.y <= 0; }      // never under the ground
      walker.body.setTranslation({ x: p.x + mv.x, y: ny, z: p.z + mv.z }, true);
      physics.propagateModifiedBodyPositionsToColliders();
      walker.prevFeet.copy(f);
      f.set(p.x + mv.x, ny - half, p.z + mv.z);
      fly.after(h, { actual: { x: mv.x / h, y: (ny - p.y) / h, z: mv.z / h }, grounded, ascending: ask.up });
      if (fly.s.wantsLand) stop(true);
    }
    if (!flying) return;
    const fs = fly.s;
    walker.vel.set(fs.vx, fs.vy, fs.vz); walker.speed = fs.hs; walker.yaw = walker.lastYaw = fs.yaw;
    walker.visualY = walker.feet.y; walker.airTime += dt; walker.turnRate = fs.yawRate;
  }

  /** Where she is and how she lies. `at`: her feet (flying) or her walker's visual root. */
  function pose(dt, at, yaw) {
    clock += dt; landT += dt;
    // the clip character: flying, the landing settle after a flight, and a long fall are the clips' to play
    const settle = !flying && landT < 0.45;
    const longFall = !flying && !walker.grounded && walker.airTime > 0.8 && walker.vel.y < -8;
    if (chr) {
      chr.update(dt, { flying, phase: flying ? fly.s.phase : 'hover', settle, fallSpeed: landFall, grounded: walker.grounded && !settle, speed: walker.speed, vy: walker.vel.y, airTime: walker.airTime });
      const want = flying || settle || longFall ? 1 : 0;
      airW += (want - airW) * Math.min(1, dt * (want ? 9 : 5));
      if (airW < 0.002 && !want) { if (airW > 0) chr.resetPelvis(); airW = 0; }
    }
    const cw = chr ? airW * chr.coverage() : 0;
    posed = cw > 0.002;
    if (posed) {
      // the clips lie her down themselves: the whole body only takes the nose (climb / dive) and the bank, about her
      // middle, and a slow calm bob while she hovers
      const b = chr.body(flying ? fly.s : {});
      const bob = flying ? Math.sin(clock * 1.6) * 0.035 * (1 - fly.s.prone) : 0;
      lean.set(b.pitch * cw, yaw, -b.roll * cw, 'YXZ');
      chest.set(0, b.pivot, 0).applyEuler(lean);
      body.position.set(at.x - chest.x, at.y + b.pivot - chest.y + bob * cw, at.z - chest.z);
      body.rotation.copy(lean);
    } else if (flying) {
      // (the clips have not come yet: she tips forward and banks as a whole, over her fall loop)
      const fs = fly.s;
      lean.set(fs.prone * 0.9 - fs.pitch * 0.5, yaw, -fs.bank, 'YXZ');
      chest.set(0, 1, 0).applyEuler(lean);
      body.position.set(at.x - chest.x, at.y + 1 - chest.y, at.z - chest.z);
      body.rotation.copy(lean);
    } else { body.position.copy(at); body.rotation.set(0, yaw, 0); }
    body.updateMatrixWorld(true);
    return posed || flying;
  }

  const api = {
    ready, start, stop, move, pose, tuning,
    get flying() { return flying; },
    get s() { return fly.s; },
    /** The state the clips are playing and how much of her they hold: for checks. */
    get character() { return chr ? { state: chr.state, weight: +(airW * chr.coverage()).toFixed(3) } : null; },
    /** Take off, or stop flying. False if she may not come down here (over water). */
    toggle() { return flying ? stop(false) : start(); },
    apply() { if (chr && posed) chr.apply(airW, body, flying ? fly.s : null); },
    /** Her hair and robe fly in the air she moves through: the place's own air, less her speed, with its buffeting. */
    breeze(air) {
      return (x, y, z, out) => {
        air(x, y, z, out);
        if (!flying) return out;
        const fs = fly.s, sp = fs.speed, gust = Math.sin(clock * 13 + y * 3) * 0.06 * sp;
        return out.set(out.x - fs.vx * 0.35 + gust, out.y - fs.vy * 0.35 + (sp < 4 ? -1.2 : 0), out.z - fs.vz * 0.35 + gust);
      };
    },
    /** Speed widens the view and drops the eye back; streaks of air pass at boost speed. `pull` is this frame's change. */
    view(dt) {
      const e = Math.min(1, dt * 4), fs = fly.s;
      fovAdd += ((flying ? fs.fx.fov : 0) - fovAdd) * e;
      const next = pulled + ((flying ? fs.fx.pull : 0) - pulled) * e, pull = next - pulled;
      pulled = next;
      streaks = flying ? fs.fx.lines : 0;
      return { fov: fovAdd, pull, lines: streaks, velocity: flying ? velocity.set(fs.vx, fs.vy, fs.vz) : velocity.set(0, 0, 0) };
    },
  };
  return api;
}
