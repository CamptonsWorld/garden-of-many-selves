// Flint motion: the flight model. Pure (no three, no Rapier, no DOM): it turns keys into the velocity a body should
// have this step, and into the numbers the picture needs (bank, pitch, how prone, FOV, camera pull, speed lines,
// which of the nine flight moves is on). Any character can fly with it: Flint's own player (motion/core.js) and the
// Painted Valley wanderer both do.
//
// Angles: a heading `yaw` points along (sin yaw, 0, cos yaw). With Y up that makes +X the LEFT of yaw 0, so a
// growing yaw is a left turn and `bank` > 0 is a bank to the left. `pitch` > 0 is nose up.
//
//   const fl = createFlight(FLIGHT);
//   fl.enter({ vx, vy, vz }, yaw, grounded)        start flying, keeping the velocity you had
//   const v = fl.step(dt, input, sense)            input { dirX, dirZ (world, length 0..1), jump, descend, sprint }
//                                                  sense { y, groundY }   -> { x, y, z } velocity for this step
//   fl.after(dt, { actual: {x,y,z}, grounded })    what the body really did (walls, the ground)
//   fl.exit()                                      stop (the caller falls or lands)
//   fl.s                                           the state: t, vx, vy, vz, yaw, yawRate, bank, pitch, prone, speed,
//                                                  hs, phase, fx { fov, pull, lines }, wantsLand

export const FLIGHT_PHASES = ['takeoff', 'hover', 'glide', 'boost', 'bankL', 'bankR', 'dive', 'climb', 'land'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a || 1), 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Which move a flight is in, told from its numbers (after the take-off). Also for friends seen in the air: together/aloft.js. */
export function moveOf(s, F) {
  if (s.vy < -4 && -s.vy > s.hs * 0.45) return 'dive';
  if (s.vy > 3.5 && s.vy > s.hs * 0.45) return 'climb';
  if (s.bank > 0.3) return 'bankL';
  if (s.bank < -0.3) return 'bankR';
  if (s.boosting && s.hs > F.cruiseSpeed * 1.1) return 'boost';
  return s.hs > F.hoverSpeed ? 'glide' : 'hover';
}

export function createFlight(F) {
  const s = {
    active: false, t: 0, vx: 0, vy: 0, vz: 0, yaw: 0, yawRate: 0, bank: 0, pitch: 0, prone: 0, speed: 0, hs: 0,
    phase: 'hover', phaseT: 0, fromGround: false, boosting: false, wantsLand: false, touching: 0, pressing: 0, descend: false,
    fx: { fov: 0, pull: 0, lines: 0 },
  };

  function enter(v = {}, yaw = 0, grounded = false) {
    s.active = true; s.t = 0; s.fromGround = !!grounded;
    s.vx = +v.vx || 0; s.vz = +v.vz || 0;
    s.vy = Math.max(+v.vy || 0, grounded ? F.liftoff : F.liftoffAir);
    s.yaw = yaw; s.yawRate = 0; s.bank = 0; s.pitch = 0;
    s.phase = 'takeoff'; s.phaseT = 0; s.wantsLand = false; s.touching = 0; s.pressing = 0;
  }
  function exit() { s.active = false; s.phase = 'hover'; s.wantsLand = false; }

  function step(dt, inp, sense = {}) {
    s.t += dt;
    const rawMag = Math.hypot(inp.dirX || 0, inp.dirZ || 0), mag = Math.min(1, rawMag);
    const dx = rawMag > 1e-6 ? inp.dirX / rawMag : 0, dz = rawMag > 1e-6 ? inp.dirZ / rawMag : 0;
    let hs = Math.hypot(s.vx, s.vz);
    const steering = mag > 0.05;
    s.boosting = !!inp.sprint && steering;
    let top = s.boosting ? F.boostSpeed : F.cruiseSpeed;

    // the nose turns toward where you steer; the faster you fly, the slower it can turn
    let off = 0;
    if (steering) {
      const rate = lerp(F.turnHover, F.turnBoost, clamp(hs / F.boostSpeed, 0, 1));
      off = wrap(Math.atan2(dx, dz) - s.yaw);
      const turn = clamp(off, -rate * dt, rate * dt);
      s.yaw = wrap(s.yaw + turn);
      s.yawRate += (turn / dt - s.yawRate) * ease(10, dt);
      off -= turn;
    } else s.yawRate += (0 - s.yawRate) * ease(10, dt);

    // thrust: any way you press while hovering, along the nose once you are moving (so turns are carved)
    const carve = smooth(F.hoverSpeed, F.cruiseSpeed * 0.7, hs);
    const hx = Math.sin(s.yaw), hz = Math.cos(s.yaw);
    let tx = lerp(dx, hx, carve), tz = lerp(dz, hz, carve);
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    // a dive turns height into speed, a climb pays for height with speed
    if (s.vy < -2) top *= 1 + F.diveGain * clamp(-s.vy / F.diveSpeed, 0, 1);
    else if (s.vy > 2) top *= 1 - F.climbCost * clamp(s.vy / F.climbSpeed, 0, 1);
    // steering far off the nose at speed: ease off rather than skid
    const hold = lerp(1, Math.max(F.turnBrake, Math.cos(off)), carve);
    const target = steering ? top * mag * hold : 0;
    const f = ease(steering ? (s.boosting ? F.boostAccel : F.accel) : F.drag, dt);
    s.vx += (tx * target - s.vx) * f;
    s.vz += (tz * target - s.vz) * f;
    if (carve > 0) {
      // sideways slip against the nose bleeds away: (hz, -hx) is the side axis
      const lat = s.vx * hz - s.vz * hx, cut = lat * ease(F.grip * carve, dt);
      s.vx -= cut * hz; s.vz += cut * hx;
    }

    // up and down
    s.descend = !!inp.descend;
    // (`lift`, -1 to 1: a guided flight climbs and sinks by as much as it needs, where a key is all or nothing)
    const up = Number.isFinite(inp.lift) ? clamp(inp.lift, -1, 1) : (inp.jump ? 1 : 0) - (inp.descend ? 1 : 0);
    let ty = up > 0 ? up * (s.boosting ? F.climbBoost : F.climbSpeed) : up * (s.boosting ? F.diveBoost : F.diveSpeed);
    if (s.fromGround && s.t < F.takeoffTime) ty = Math.max(ty, F.liftoff * (1 - s.t / F.takeoffTime));
    const alt = Number.isFinite(sense.y) && Number.isFinite(sense.groundY) ? sense.y - sense.groundY : 0;
    if (ty > 0 && alt > F.ceiling - 10) ty *= clamp((F.ceiling - alt) / 10, 0, 1);
    if (alt > F.ceiling && s.vy > 0) s.vy *= 1 - ease(6, dt);
    s.vy += (ty - s.vy) * ease(F.vertAccel, dt);

    hs = Math.hypot(s.vx, s.vz);
    s.hs = hs; s.speed = Math.hypot(hs, s.vy);

    // how the body sits in the air
    const lat = s.vx * hz - s.vz * hx; // + = sliding to its left: a hover leans the way it slides
    const bankWant = clamp(Math.atan((s.yawRate * hs) / F.bankG) + clamp(lat * 0.05, -0.25, 0.25) * (1 - carve), -F.maxBank, F.maxBank);
    s.bank += (bankWant - s.bank) * ease(F.bankRate, dt);
    const pitchWant = clamp(Math.atan2(s.vy, Math.max(hs, 5)), -F.maxPitch, F.maxPitch);
    s.pitch += (pitchWant - s.pitch) * ease(F.bankRate, dt);
    s.prone += (smooth(F.hoverSpeed * 0.85, F.cruiseSpeed * 1.05, hs) - s.prone) * ease(5, dt);

    // what the camera and the air do with the speed
    const n = clamp(s.speed / F.boostSpeed, 0, 1.2);
    s.fx.fov = F.fovAdd * smooth(0.25, 1, n);
    s.fx.pull = F.camPull * smooth(0.2, 1, n);
    s.fx.lines = F.lines * smooth(F.cruiseSpeed * 0.75, F.boostSpeed * 0.95, s.speed);

    // which move is on (the animation set); a move holds at least a moment so it never flickers
    const ph = s.t < F.takeoffTime ? 'takeoff' : moveOf(s, F);
    s.phaseT += dt;
    if (ph !== s.phase && (s.phaseT > 0.12 || s.phase === 'takeoff')) { s.phase = ph; s.phaseT = 0; }
    return { x: s.vx, y: s.vy, z: s.vz };
  }

  /** The body reports what really happened: a wall takes speed away, the ground may land you. */
  function after(dt, r = {}) {
    const a = r.actual;
    if (a) {
      // a wall takes the speed away; the ground you skim along does not (one blocked step on touch-down is not a wall)
      const want = Math.hypot(s.vx, s.vz), got = Math.hypot(a.x, a.z);
      s.blocked = got < want * 0.6 ? (s.blocked || 0) + 1 : 0;
      if (s.blocked > (r.grounded ? 3 : 0)) { s.vx = a.x; s.vz = a.z; }
      if (Math.abs(a.y) < Math.abs(s.vy) * 0.5 && Math.abs(s.vy) > 0.5) s.vy = a.y;
    }
    s.touching = r.grounded ? s.touching + dt : 0;
    s.pressing = r.grounded && s.descend ? (s.pressing || 0) + dt : 0;
    // landing is never instant: descend (C) held against the ground for landDwell lands you at any speed (even out of
    // a boost); resting on the ground slow, not climbing, with no C, lands you after restDwell
    const settled = s.t > F.takeoffTime && !r.ascending;
    s.wantsLand = !!r.grounded && settled && (s.pressing >= F.landDwell || (s.touching >= F.restDwell && Math.hypot(s.vx, s.vz) < F.landSpeed && !s.descend));
  }

  return { s, enter, exit, step, after, F };
}

/** Two presses within `window` seconds. press(t) -> true on the second one. */
export function createDoubleTap(window = 0.3) {
  let last = -Infinity;
  return {
    press(t) { if (t - last <= window) { last = -Infinity; return true; } last = t; return false; },
    /** Is a first press still waiting for its second at time t? */
    armed(t) { return t - last <= window; },
    reset() { last = -Infinity; },
  };
}

// The numbers (Flint's motion/tuning.js FLIGHT, each with its reason there). A place hands in its own where it is
// smaller than open country: see MEADOW and ROOM.
export const FLIGHT = {
  doubleTap: 0.30,     // s between two presses of jump that starts or ends flight
  liftoff: 7,          // m/s upward kick leaving the ground (about 1.2 m in the take-off)
  liftoffAir: 2.5,     // m/s upward at least, when you start flying in mid-air (the fall is caught at once)
  takeoffTime: 0.40,   // s of the take-off move
  hoverSpeed: 4,       // m/s: under this you hover and can slide any way; above it you carve
  cruiseSpeed: 14,     // m/s level flight
  boostSpeed: 26,      // m/s with sprint held
  accel: 2.2,          // 1/s: speed closes on its target like 1 - e^(-accel t)
  boostAccel: 1.6,     // 1/s while boosting: heavier
  drag: 1.3,           // 1/s with no keys: you glide on, half your speed gone in ~0.5 s
  grip: 5,             // 1/s sideways slip removed at speed, so the velocity follows the nose
  turnHover: 5.0,      // rad/s you can turn at a standstill
  turnBoost: 1.5,      // rad/s at boost speed: the faster, the wider the turn
  turnBrake: 0.4,      // lowest share of top speed held while the nose is far off where you steer
  climbSpeed: 9,       // m/s up with jump held
  climbBoost: 13,
  diveSpeed: 13,       // m/s down with descend held
  diveBoost: 20,
  vertAccel: 3.5,      // 1/s
  diveGain: 0.25,      // a dive adds up to this share of forward speed (height turned into speed)
  climbCost: 0.15,     // a climb costs up to this share
  bankG: 14,           // m/s2: bank angle = atan(turn rate x speed / bankG)
  maxBank: 0.70,       // rad (40 deg)
  bankRate: 6,         // 1/s smoothing of bank and pitch
  maxPitch: 0.85,      // rad the nose follows the climb or dive
  landSpeed: 8,        // m/s: touching the ground this slow, keys off, for restDwell lands you on its own
  landDwell: 0.5,      // s of holding descend against the ground that lands you, at any speed
  restDwell: 1.2,      // s resting on the ground slow, not climbing, before you land by yourself
  ceiling: 300,        // m above the ground you can climb to
  fovAdd: 14,          // degrees the view widens at boost speed
  camPull: 3.0,        // m the camera drops back at boost speed
  lines: 1,            // speed-line strength (0 turns them off)
};
// Open country round the Tree of Self: Flint's flight, a little gentler, under a ceiling that clears the Tree's crown.
export const MEADOW = { ...FLIGHT, cruiseSpeed: 12, boostSpeed: 22, ceiling: 140 };
// Inside a place: a drift rather than a flight. Slow enough to steer between trunks and through a doorway, with a
// short take-off, tight turns and no streaks of air; the place says how high (`roam.ceiling`).
export const ROOM = {
  ...FLIGHT, liftoff: 3.2, liftoffAir: 1.5, hoverSpeed: 1.6, cruiseSpeed: 4.6, boostSpeed: 7.5, accel: 3, boostAccel: 2.4, drag: 2.4, grip: 7,
  turnHover: 5.5, turnBoost: 3.2, climbSpeed: 3.2, climbBoost: 4.6, diveSpeed: 4, diveBoost: 6, vertAccel: 4.5, bankG: 9, maxBank: 0.5, maxPitch: 0.6,
  landSpeed: 4, restDwell: 0.9, ceiling: 4.5, fovAdd: 6, camPull: 0.9, lines: 0,
};
