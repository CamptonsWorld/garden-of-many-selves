// Shared by the Painted Garden, the 3D rooms and the valley. All audio is made
// locally. No permanent musical notes, samples to download, or repeating score.
const random = (a, b) => a + (b - a) * Math.random();
const pick = list => list[Math.floor(Math.random() * list.length)];
const profiles = {
  threshold: { leaves: .8,  birds: .58, night: .17, glint: .64 },
  map:       { leaves: .8,  birds: .62, glint: .65 },
  forest:    { leaves: 1,   birds: .92, glint: .65 },
  day:       { leaves: .8,  birds: 1,   glint: .52 },
  pool:      { leaves: .48, birds: .46, glint: .52, water: .58 },
  water:     { leaves: .54, birds: .32, glint: .45, water: 1 },
  night:     { leaves: .56, night: .83, glint: .69 },
  stars:     { leaves: .32, night: .44, glint: .88 },
  library:   { leaves: .26, glint: .26 },
  cave:      { leaves: .18, glint: .19 },
};

export const sceneFor = id => ({
  pool: 'pool', water: 'water', cove: 'water', intuition: 'stars', moon: 'night', oracle: 'night',
  labyrinth: 'night', sun: 'day', library: 'library', atlas: 'library', crypt: 'cave',
})[id] || 'forest';

export function createWoodland(ctx, destination = ctx.destination) {
  const gain = (to, value = 0) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const pan = (to, value) => {
    if (!ctx.createStereoPanner) return to;
    const node = ctx.createStereoPanner();
    node.pan.value = value;
    node.connect(to);
    return node;
  };
  const master = gain(destination);
  const bus = Object.fromEntries(['leaves', 'birds', 'night', 'water', 'glint'].map(k => [k, gain(master)]));
  let active = false, talking = false, scene = '', waterReady = false;
  const timers = new Set(), notes = new Set();
  let nextRipple = 0;
  function hold(param, now) {
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      const value = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(value, now);
    }
  }
  function endPhrases() {
    timers.forEach(clearTimeout);
    timers.clear();
    const t = ctx.currentTime;
    for (const {osc, envelope} of notes) {
      hold(envelope.gain, t);
      envelope.gain.linearRampToValueAtTime(0, t + .035);
      osc.stop(t + .04);
    }
    notes.clear();
    nextRipple = 0;
  }
  function fade(node, value, tau) {
    node.gain.setTargetAtTime(value, ctx.currentTime, tau);
  }

  // A diffuse canopy and a higher, closer rustle. Each side moves independently.
  // Band-limiting the noise keeps it light on headphones and phone speakers.
  const rate = 22050;
  const noise = ctx.createBuffer(1, 5 * rate, rate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  function loop(data, to, speed) {
    const source = ctx.createBufferSource();
    source.buffer = data;
    source.playbackRate.value = speed;
    source.loop = true;
    source.connect(to);
    source.start(0, random(0, data.duration));
  }
  function band(to, freq, q, level, speed) {
    const envelope = gain(to, level);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    filter.connect(envelope);
    loop(noise, filter, speed);
    return envelope;
  }
  const canopy = [-1, 1].map((side, i) => {
    const out = pan(bus.leaves, side * .62);
    return {
      air: band(out, 475 + i * 90, .76, .043, .72 + i * .19),
      leaf: band(out, 2050 + i * 290, 1.4, .009, 1.12 - i * .18),
    };
  });
  function breeze() {
    const branch = pick(canopy);
    const t = ctx.currentTime, duration = random(1.3, 4.6);
    fade(branch.air, random(.030, .061), .78);
    const level = branch.leaf.gain;
    level.setTargetAtTime(random(.013, .028), t, duration * .17);
    level.setTargetAtTime(.005, t + duration * .44, duration * .31);
  }

  // A current is many short, differently sized bubbles. Build this buffer only
  // on reaching water. Two banks run at different rates, with a little soft spray.
  function stream() {
    if (waterReady) return;
    waterReady = true;
    const buffer = ctx.createBuffer(1, rate * 7, rate);
    const data = buffer.getChannelData(0);
    for (let j = 0; j < 1150; j++) {
      const start = Math.floor(random(0, data.length));
      const f = 300 + Math.random() ** 1.6 * 1660;
      const decay = random(.009, .024) * (680 / f) ** .55;
      const amp = random(.012, .12) * (.6 + .3 * Math.sin(start / rate * 4));
      for (let i = 0; i < rate * decay * 6; i++) {
        const t = i / rate, u = t / decay;
        data[(start + i) % data.length] += amp * Math.sin(2 * Math.PI * f * t * (1 + .045 * u)) *
          Math.min(1, 14 * u) * Math.exp(-u);
      }
    }
    for (const side of [-1, 1]) {
      const bank = pan(bus.water, side * .48);
      band(bank, 1160 + side * 190, .74, .025, .9 + side * .13);
      loop(buffer, gain(bank, .20), 1 + side * .17);
    }
  }

  // A small set of curved notes. Every source has a definite end, even on mute.
  function note(out, delay, pitch, length, attack, level) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), envelope = gain(out);
    osc.connect(envelope);
    osc.frequency.setValueAtTime(pitch[0], t);
    for (let i = 1; i < pitch.length; i++) {
      osc.frequency.exponentialRampToValueAtTime(pitch[i], t + length * i / (pitch.length - 1));
    }
    const a = envelope.gain;
    a.setValueAtTime(0, t);
    a.linearRampToValueAtTime(level, t + attack);
    a.exponentialRampToValueAtTime(level * .001, t + length);
    a.linearRampToValueAtTime(0, t + length + .01);
    const voice = {osc, envelope};
    notes.add(voice);
    osc.onended = () => { notes.delete(voice); osc.disconnect(); envelope.disconnect(); };
    osc.start(t); osc.stop(t + length + .02);
  }
  function birdsong() {
    const out = pan(bus.birds, random(-.8, .8));
    const pitch = random(1470, 2230);
    const phrase = pick([
      [[0, 1, 1.14, 1.17, .96], [.29, .92, .96, .83, .79]],
      [[0, .9, .87, 1.23, 1.1], [.18, 1.24, 1.16, 1.04, .98], [.39, .91, .82, .99, .96]],
      [[0, 1, 1.16, 1.1, 1.03], [.45, .87, .84, 1.12, .88]],
    ]);
    for (const [time, ...shape] of phrase) {
      const freq = shape.map(x => x * pitch), duration = random(.18, .31);
      const amount = random(.011, .022);
      note(out, time, freq, duration, .045, amount);
      note(out, time, freq.map(f => f * 2.01), duration * .72, .034, amount * .08);
      note(out, time + .092, freq, duration * 1.3, .063, amount * .16);
    }
  }
  function cricket() {
    const out = pan(bus.night, random(-.8, .8));
    const freq = random(3460, 3990);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) {
      note(out, k * .32 + i * .032, [freq, freq * 1.018], .04, .009, .005 * Math.sin((i + 1) * Math.PI / 6));
    }
  }
  function ripple() {
    if (!active || talking || ctx.currentTime < nextRipple) return;
    nextRipple = ctx.currentTime + 1.65;
    const delay = 0;
    const out = pan(bus.water, random(-.5, .5));
    const pitch = random(480, 800);
    note(out, delay, [pitch, pitch * 1.27, pitch * 1.33], .26, .013, .025);
    note(out, delay + .12, [pitch * 1.6, pitch * 2.1], .19, .009, .011);
  }
  function twinkle() {
    const out = pan(bus.glint, random(-.55, .55));
    const root = pick([659.25, 739.99, 880, 987.77]);
    const ring = (f, t, amount) => {
      note(out, t, [f], 2.65, .047, amount);
      note(out, t, [f * 2.003], 1.33, .031, amount * .25);
      note(out, t, [f * 3.01], .79, .026, amount * .075);
    };
    ring(root, 0, .026);
    if (Math.random() < .38) ring(root * 1.5, .28, .013);
  }

  function every(layer, fn, first, min, max) {
    const queue = seconds => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!active) return;
        if (ctx.state === 'running' && bus[layer].gain.value > .025) fn();
        queue(random(min, max));
      }, seconds * 1000);
      timers.add(id);
    };
    queue(random(first, first * 1.6));
  }
  let level = 1;
  try { level = Math.max(.1, Math.min(1.45, Number(localStorage.getItem('garden-ambience')) || 1)); } catch {}
  function mix() { fade(master, active ? level * (talking ? .32 : 1) : 0, active ? .42 : .065); }
  function play(enabled) {
    if (active === enabled) return;
    active = enabled;
    mix();
    if (active) beginPhrases();
    else endPhrases();
  }
  function beginPhrases() {
    every('leaves', breeze, 1, 2.5, 6.4);
    every('birds', birdsong, 3.1, 8, 21);
    every('night', cricket, 4.6, 9, 22);
    if (scene === 'water' || scene === 'pool') every('water', ripple, 2.4, 4.5, 10);
    every('glint', twinkle, 9, 19, 39);
  }
  let room = '';
  function place(name, id = '') {
    if (scene === name && id === room) return;
    room = id;
    // A room owns its own short notes. Cancel pending bird calls and ripples
    // before bringing up the next room, even if both places have water.
    endPhrases();
    scene = name;
    const profile = profiles[name] || profiles.forest;
    if (profile.water) stream();
    // Preserve the doorway mix. Bring the rest of the walk forward on small speakers.
    const levels = { leaves: 2.9, night: 2.6, birds: 1.7, water: 3.75, glint: 1.22 };
    for (const [k, layer] of Object.entries(bus)) {
      const amount = (profile[k] || 0) * (name === 'threshold' ? 1 : levels[k]);
      const t = ctx.currentTime;
      const g = layer.gain;
      hold(g, t);
      g.linearRampToValueAtTime(0, t + .09);
      if (amount) g.linearRampToValueAtTime(amount, t + .36);
    }
    if (active) beginPhrases();
  }
  return {
    play, place,
    volume(value) { level = Math.max(.1, Math.min(1.45, value)); mix(); },
    speech(on) { talking = on; mix(); },
    // Only the water portal has a sound of its own. No bells on hovers or clicks.
    cue(kind) { if (kind === 'ripple' && active && !talking && bus.water.gain.value > .02) ripple(); },
    valley(near, dusk) {
      if (near > .02) stream();
      if (waterReady) fade(bus.water, near * 2.8, .48);
      fade(bus.birds, 1.35 * (1 - dusk), .6);
      fade(bus.night, 1.85 * dusk, .6);
    },
  };
}

// The 3D pages do not load the Painted Garden's toolbar. Keep the same preference
// on both sides of the doorway, and start only on a real user gesture.
export function roomSound(id, container, existing = null) {
  if (!container || window.frameElement?.id === 'activity-frame' || new URLSearchParams(location.search).has('nosound')) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const key = 'garden-sound-v2';
  let on = true, ctx = existing?.ctx, woods, sleep;
  try { on = localStorage.getItem(key) !== 'off'; } catch {}
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'gbtn garden-sound';
  button.setAttribute('aria-label', 'Garden soundscape');
  button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6L7 10z"/><path class="sound-waves" d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/><path class="sound-cross" d="M16 10l5 5m0-5-5 5"/></svg>';
  container.prepend(button);
  function reflect() {
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Mute the Garden' : 'Listen to the Garden';
    button.classList.toggle('quiet', !on);
    if (existing) existing.volume(on && !document.hidden);
  }
  function audioState() {
    const waiting = on && ctx?.state !== 'running';
    button.title = waiting ? 'Tap for sound' : on ? 'Mute the Garden' : 'Listen to the Garden';
    button.classList.toggle('waiting', waiting);
    if (!waiting && on) try { sessionStorage.setItem('garden-sound-started', '1'); } catch {}
  }
  function start() {
    if (!on || document.hidden) return;
    clearTimeout(sleep);
    try { ctx ??= new Audio(); } catch { return; }
    if (ctx.state !== 'running') ctx.resume()?.catch(() => {});
    if (!woods) {
      woods = createWoodland(ctx);
      woods.place(sceneFor(id));
    }
    ctx.onstatechange = audioState;
    audioState();
    woods.play(true);
  }
  function stop() {
    woods?.play(false);
    if (!existing && ctx) sleep = setTimeout(() => ctx.suspend()?.catch(() => {}), 480);
  }
  reflect();
  audioState();
  try { if (sessionStorage.getItem('garden-sound-started')) start(); } catch {}
  button.onclick = () => {
    if (on && ctx?.state !== 'running') { start(); return; }
    on = !on;
    try { localStorage.setItem(key, on ? 'on' : 'off'); } catch {}
    reflect();
    if (on) start(); else stop();
    audioState();
  };
  for (const event of ['pointerdown', 'keydown', 'click']) {
    document.addEventListener(event, e => { if (!button.contains(e.target)) start(); }, { passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    reflect();
    if (document.hidden) stop(); else if (woods) start();
  });
  window.addEventListener('pagehide', () => { stop(); ctx?.suspend()?.catch(() => {}); });
  window.addEventListener('pageshow', e => { if (e.persisted && woods) start(); });
  // Room readings and the valley's optional music can take the foreground.
  document.addEventListener('playing', e => { if (e.target instanceof HTMLMediaElement) woods?.speech(true); }, true);
  document.addEventListener('pause', e => { if (e.target instanceof HTMLMediaElement) woods?.speech(false); }, true);
  return {
    unmute() { if (!on) button.click(); },
    valley(near, dusk) { if (on && !document.hidden) woods?.valley(near, dusk); },
  };
}
