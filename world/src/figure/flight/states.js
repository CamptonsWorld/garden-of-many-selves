// Flint character: which move is on, and how one fades into the next. Pure (numbers only).
//
// The states (one picture each; docs/FLIGHT.md "The character"):
//   on foot   idle walk run sprint · jumpStart jumpAir jumpLand · fall
//   flying    takeoff hover glide boost bankL bankR dive climb · land (the settle) landHard (a fast touch-down)
//   water     swimIdle swimForward
// decideState() turns what the body is doing into a state; createStateMachine() holds one-shot moves for their
// minimum time and names the crossfade; createBlender() runs the fades as weights that always add up to 1.
//
//   const sm = createStateMachine();       sm.update(dt, input) -> { state, changed, fade }
//   input: { flying, phase (flight move), settle (the flight's landing settle), grounded, speed (m/s across the
//            ground), vy, airTime, inWater, landed (true on the frame of touch-down), fallSpeed (m/s at touch-down) }
//   const bl = createBlender();            bl.play(key, fade); bl.update(dt) -> [{ key, weight, time }]

export const STATES = ['idle', 'walk', 'run', 'sprint', 'jumpStart', 'jumpAir', 'jumpLand', 'fall',
  'takeoff', 'hover', 'glide', 'boost', 'bankL', 'bankR', 'dive', 'climb', 'land', 'landHard', 'swimIdle', 'swimForward'];
export const FLIGHT_STATES = ['takeoff', 'hover', 'glide', 'boost', 'bankL', 'bankR', 'dive', 'climb'];
const GROUP = {};
for (const s of ['idle', 'walk', 'run', 'sprint']) GROUP[s] = 'ground';
for (const s of ['jumpStart', 'jumpAir', 'jumpLand', 'fall']) GROUP[s] = 'air';
for (const s of FLIGHT_STATES) GROUP[s] = 'flight';
for (const s of ['land', 'landHard']) GROUP[s] = 'land';
for (const s of ['swimIdle', 'swimForward']) GROUP[s] = 'swim';
export const stateGroup = (s) => GROUP[s] || 'ground';

// Crossfade seconds. Why: a take-off or a touch-down is an impact and must read at once (under 0.1 s); changes of
// pace on foot blend over a stride's fraction; the big changes of body shape in the air (upright hover to prone
// glide) need about half a second or the body visibly snaps round; water is slow.
export const FADES = {
  default: 0.2,
  'ground>ground': 0.25, 'ground>air': 0.1, 'air>ground': 0.12, 'air>air': 0.15,
  '*>takeoff': 0.08, 'takeoff>hover': 0.35, 'takeoff>*': 0.3,
  'hover>glide': 0.45, 'glide>hover': 0.5, 'glide>boost': 0.35, 'boost>glide': 0.45,
  'flight>bankL': 0.3, 'flight>bankR': 0.3, 'bankL>bankR': 0.35, 'bankR>bankL': 0.35,
  'flight>dive': 0.3, 'dive>flight': 0.4, 'flight>climb': 0.35, 'climb>flight': 0.4,
  'flight>land': 0.12, 'flight>landHard': 0.08, 'air>land': 0.08, 'air>landHard': 0.06,
  'land>ground': 0.3, 'landHard>ground': 0.35, 'jumpAir>jumpLand': 0.06, 'fall>jumpLand': 0.06, 'jumpLand>ground': 0.2,
  'air>fall': 0.4, 'flight>fall': 0.3, '*>swim': 0.4, 'swim>*': 0.3, 'swim>swim': 0.5,
};
// Minimum seconds a one-shot move stays on before anything but another impact may replace it.
export const HOLDS = { takeoff: 0.3, jumpStart: 0.18, jumpLand: 0.22, land: 0.35, landHard: 0.6 };

export function fadeTime(from, to, table = FADES) {
  if (!from || from === to) return 0;
  const g1 = stateGroup(from), g2 = stateGroup(to);
  for (const k of [`${from}>${to}`, `${g1}>${to}`, `${from}>${g2}`, `*>${to}`, `*>${g2}`, `${from}>*`, `${g1}>*`, `${g1}>${g2}`]) if (table[k] != null) return table[k];
  return table.default ?? 0.2;
}

/** The state the body's numbers call for, ignoring holds. `prev` keeps a jump's start from flickering. */
export function decideState(inp = {}, prev = 'idle', t = 0) {
  const sp = inp.speed || 0;
  if (inp.inWater) return sp > 0.6 ? 'swimForward' : 'swimIdle';
  if (inp.flying) {
    const ph = inp.phase || 'hover';
    if (ph === 'land' || ph === 'flare') return 'land';
    return FLIGHT_STATES.includes(ph) ? ph : 'hover';
  }
  if (inp.settle) return (inp.fallSpeed || 0) > 14 ? 'landHard' : 'land';
  if (inp.grounded) {
    if (inp.landed && (inp.fallSpeed || 0) > 3) return (inp.fallSpeed || 0) > 16 ? 'landHard' : 'jumpLand';
    if (sp < 0.2) return 'idle';
    if (sp < 2.4) return 'walk';
    if (sp < 6) return 'run';
    return 'sprint';
  }
  const vy = inp.vy || 0, air = inp.airTime || 0;
  if (prev === 'jumpStart' && t < 0.25 && vy > 0) return 'jumpStart';
  if (vy > 1 && air < 0.2) return 'jumpStart';
  if (air > 0.8 && vy < -8) return 'fall';
  if (prev === 'fall' && vy < -2) return 'fall';
  return 'jumpAir';
}

export function createStateMachine(opts = {}) {
  const fades = { ...FADES, ...(opts.fades || {}) }, holds = { ...HOLDS, ...(opts.holds || {}) };
  const impact = new Set(['takeoff', 'land', 'landHard', 'jumpLand', 'jumpStart']);
  const sm = {
    state: opts.start || 'idle', prev: null, t: 0, fade: 0,
    update(dt, inp) {
      sm.t += dt;
      const want = decideState(inp, sm.state, sm.t);
      if (want === sm.state) return { state: sm.state, changed: false, fade: 0 };
      const held = sm.t < (holds[sm.state] || 0);
      // a one-shot move plays out, unless something bigger happens (an impact, flying starting or stopping)
      const bigger = impact.has(want) || (stateGroup(want) !== stateGroup(sm.state) && (stateGroup(want) === 'flight' || stateGroup(sm.state) === 'flight'));
      // the flight's landing settle and the ground underneath it are one move: stay down until the hold is over
      if (held && !bigger) return { state: sm.state, changed: false, fade: 0 };
      if (held && stateGroup(sm.state) === 'land' && stateGroup(want) === 'ground') return { state: sm.state, changed: false, fade: 0 };
      sm.fade = fadeTime(sm.state, want, fades);
      sm.prev = sm.state; sm.state = want; sm.t = 0;
      return { state: want, changed: true, fade: sm.fade };
    },
    force(state, fade = 0) { sm.prev = sm.state; sm.state = state; sm.t = 0; sm.fade = fade; },
  };
  return sm;
}

/**
 * Crossfades between keyed tracks. play(key, fade) makes `key` the target; over `fade` seconds its weight rises
 * to 1 while every other track falls in proportion, so the weights always add up to 1. A track whose weight
 * reaches 0 is dropped. Each track keeps its own clock (time), restarted when it is played from nothing.
 */
export function createBlender() {
  const tracks = [];
  let target = null, rate = Infinity;
  const bl = {
    tracks,
    get target() { return target; },
    play(key, fade = 0.2, opts = {}) {
      if (key === target) return;
      target = key;
      let tr = tracks.find((x) => x.key === key);
      if (!tr) { tr = { key, weight: 0, time: opts.time || 0 }; tracks.push(tr); }
      else if (opts.restart) tr.time = opts.time || 0;
      rate = fade > 0 ? 1 / fade : Infinity;
      if (!tracks.some((x) => x.weight > 0)) tr.weight = 1;
    },
    update(dt, speedOf) {
      for (const tr of tracks) tr.time += dt * (speedOf ? speedOf(tr.key) : 1);
      const tgt = tracks.find((x) => x.key === target);
      if (tgt && tgt.weight < 1) {
        const rest = 1 - tgt.weight, next = Math.min(1, tgt.weight + dt * rate), k = rest > 1e-9 ? (1 - next) / rest : 0;
        for (const tr of tracks) if (tr !== tgt) tr.weight *= k;
        tgt.weight = next;
      }
      for (let i = tracks.length - 1; i >= 0; i--) if (tracks[i] !== tgt && tracks[i].weight < 1e-4) tracks.splice(i, 1);
      return tracks;
    },
    weights() { const o = {}; for (const tr of tracks) o[tr.key] = tr.weight; return o; },
  };
  return bl;
}
