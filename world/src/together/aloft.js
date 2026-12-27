// Someone else in the air. The room says where they are about eight times a second; from how fast they go, this works out
// how they lie, bank, climb and dive, and plays over their own clips the flight Lumina flies with (figure/flight/).
//
//   const air = createAloft(body, await loadClipLibrary(), { pelvisFit, tuning });
//   each frame, once their own clips have posed them:
//     air.update(dt, { flying, go: [x, y, z], spin })     metres a second, and radians a second they turn
//     if (air.on) air.place(at, yaw);                     where they are, and how they lie there
//     air.apply();                                        last, over the poses
import * as THREE from '../../vendor/three/three.module.js';
import { createCharacter } from '../figure/flight/character.js';
import { FLIGHT, moveOf, ROOM } from '../figure/flight/flight.js';

const { clamp, smoothstep } = THREE.MathUtils, lean = new THREE.Euler(0, 0, 0, 'YXZ'), mid = new THREE.Vector3();

export function createAloft(body, lib, { pelvisFit = null, tuning: F = ROOM } = {}) {
  const chr = createCharacter(body, lib, { pelvisFit, pace: FLIGHT.cruiseSpeed / F.cruiseSpeed });
  const s = { vx: 0, vy: 0, vz: 0, hs: 0, speed: 0, bank: 0, pitch: 0, boosting: false };
  let weight = 0, held = 0, clock = 0, up = 0, down = 9, flew = false, move = 'takeoff', posed = 0;
  return {
    /** Do the air's clips have them now? (from taking off until they have landed) */
    get on() { return posed > 0.002; },
    get flight() { return { ...s, move, posed }; },
    update(dt, { flying, go: [vx, vy, vz], spin }) {
      if (flying !== flew) { flew = flying; if (flying) { up = 0; move = 'takeoff'; } else down = 0; }
      clock += dt; up += dt; down += dt; held += dt;
      const soft = 1 - Math.exp(-F.bankRate * dt), on = flying ? 1 : 0;
      s.vx += (vx * on - s.vx) * soft; s.vy += (vy * on - s.vy) * soft; s.vz += (vz * on - s.vz) * soft;
      s.hs = Math.hypot(s.vx, s.vz); s.speed = Math.hypot(s.hs, s.vy); s.boosting = s.hs > F.cruiseSpeed * 1.1;
      s.bank += (clamp(Math.atan((spin * on * s.hs) / F.bankG), -F.maxBank, F.maxBank) - s.bank) * soft;
      s.pitch += (clamp(Math.atan2(s.vy, Math.max(s.hs, 5)), -F.maxPitch, F.maxPitch) - s.pitch) * soft;
      const next = up < F.takeoffTime ? 'takeoff' : moveOf(s, F), settle = !flying && down < 0.45;
      if (next !== move && (held > 0.12 || move === 'takeoff')) { move = next; held = 0; }
      chr.update(dt, { flying, phase: move, settle, grounded: !settle, speed: 0 });
      const want = flying || settle ? 1 : 0;
      weight += (want - weight) * Math.min(1, dt * (want ? 9 : 5));
      if (!want && weight < 0.002) { if (weight) chr.resetPelvis(); weight = 0; }
      posed = weight * chr.coverage();
    },
    /** Stands their body at `at` (their feet): the nose up or down the way they go, leaning into a turn, a slow bob in a hover. */
    place(at, yaw) {
      const b = chr.body(s), bob = flew ? Math.sin(clock * 1.6) * 0.035 * (1 - smoothstep(s.hs, F.hoverSpeed, F.cruiseSpeed)) : 0;
      lean.set(b.pitch * posed, yaw, -b.roll * posed);
      mid.set(0, b.pivot, 0).applyEuler(lean);
      body.position.set(at.x - mid.x, at.y + b.pivot - mid.y + bob * posed, at.z - mid.z);
      body.rotation.copy(lean);
      body.updateMatrixWorld(true);
    },
    apply() { if (posed > 0.002) { chr.apply(weight, body, s); body.updateMatrixWorld(true); } },
    /** The air they move through, for hair and robe (springs.js). */
    breeze(x, y, z, out) {
      const gust = Math.sin(clock * 13 + y * 3) * 0.06 * s.speed;
      return out.set(gust - s.vx * 0.35, (s.speed < 4 ? -1.2 * posed : 0) - s.vy * 0.35, gust - s.vz * 0.35);
    },
  };
}
