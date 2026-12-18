// The valley uses the Garden's woodland sounds when the extra field recordings
// are unavailable. Footsteps are five recordings by Kenney (CC0), which are
// in this repo. The five ambiences (grass in the wind, leaves, a summer evening, water at a bank, crickets) are cut
// from the Sonniss GDC bundles, which may be used in a game but not passed on as files: they are in the released
// demo and not in this repo. MISSING_ASSETS.md says which recordings they are and how to put them back.
//
// Music: "Golden Hour Grove" (./audio/golden-hour-grove.ogg), an ambient loop made in code for the Garden
// (tools/music/golden-hour-grove.py rebuilds it). It is 128 s long and loops with no seam, so it plays as one looping
// buffer under the valley's own sounds. It is fetched by name, not through the manifest, and can be turned on (N);
// the choice is kept in localStorage.
//
// The build writes ./audio/manifest.json listing the recordings that are there, so nothing is asked for that isn't.
// Sound starts on the first click, as browsers ask; everything is fetched and decoded before that, so the click
// itself costs nothing.

import { roomSound } from '../../../ui/woodland.js';

const LOOPS = ['grass', 'leaves', 'summer', 'lake', 'crickets'];
const MUSIC = 'golden-hour-grove';
const MUSIC_LEVEL = 0.20; // under the world, not over it
const MUSIC_KEY = 'garden-3d-music';

export function createSounds(base = './audio/') {
  let ctx = null;
  let master = null;
  const steps = [];
  const buffers = {};
  const loops = {};
  let begun = false;
  let lastStep = -1;
  let music = null; // { buffer, gain }
  let nature = null, nextMix = 0;
  let musicOn = false;
  try {
    musicOn = localStorage.getItem(MUSIC_KEY) === 'on';
  } catch {
    // Music is opt-in even if storage is unavailable.
  }
  const fadeMusic = (to, seconds) => {
    if (!music?.gain) return;
    const g = music.gain.gain;
    const now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + seconds);
  };

  return {
    /** Fetches and decodes the recordings. Call while loading; resolves whether or not there is any sound to have. */
    async load() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        ctx = new Ctx();
        master = ctx.createGain();
        master.gain.value = 0.8;
        master.connect(ctx.destination);
      } catch {
        ctx = null;
        return;
      }
      let names = [];
      try {
        const res = await fetch(`${base}manifest.json`);
        if (res.ok) names = await res.json();
      } catch {
        // no manifest: no recordings, but the music may still be there
      }
      if (!LOOPS.some(name => names.includes(name))) {
        nature = roomSound('self', document.querySelector('.hud-actions'), {
          ctx, volume: on => master.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .1),
        });
      }
      const decode = async (name) => ctx.decodeAudioData(await (await fetch(`${base}${name}.ogg`)).arrayBuffer());
      await Promise.all([
        ...names.map(async (name) => {
          try {
            const buffer = await decode(name);
            if (name.startsWith('footstep')) steps.push(buffer);
            else buffers[name] = buffer;
          } catch {
            // a missing recording is just a missing sound
          }
        }),
        (async () => {
          try {
            music = { buffer: await decode(MUSIC), gain: null };
          } catch {
            music = null; // no music file: the valley plays without it
          }
        })(),
      ]);
    },
    /** Call from a click. */
    start() {
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (begun) return;
      begun = true;
      for (const name of LOOPS) {
        if (!buffers[name]) continue;
        const source = ctx.createBufferSource();
        source.buffer = buffers[name];
        source.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(master);
        // (not all from their first second, or every visit begins the same)
        source.start(0, Math.random() * source.buffer.duration);
        loops[name] = gain;
      }
      if (music) {
        const source = ctx.createBufferSource();
        source.buffer = music.buffer;
        source.loop = true;
        music.gain = ctx.createGain();
        music.gain.gain.value = 0;
        source.connect(music.gain).connect(master);
        source.start(); // from the top: it opens on its home chord
        if (musicOn) fadeMusic(MUSIC_LEVEL, 4);
      }
    },
    /** Whether there is music at all (known once loaded). */
    get hasMusic() {
      return Boolean(music);
    },
    /** Whether the music is on (and there is music to have). */
    get music() {
      return Boolean(music) && musicOn;
    },
    /** Turns the music on or off, gently; remembered for the next visit. */
    setMusic(on) {
      musicOn = on;
      if (on) nature?.unmute();
      try {
        localStorage.setItem(MUSIC_KEY, on ? 'on' : 'off');
      } catch {
        // not remembered, still turned
      }
      fadeMusic(on ? MUSIC_LEVEL : 0, on ? 2.5 : 1.2);
      return on;
    },
    /** One footfall, 0 to 1 loud. Never the same recording twice running. */
    step(volume) {
      if (!ctx || ctx.state !== 'running' || !steps.length) return;
      let pick = Math.floor(Math.random() * steps.length);
      if (pick === lastStep) pick = (pick + 1) % steps.length;
      lastStep = pick;
      const source = ctx.createBufferSource();
      source.buffer = steps[pick];
      source.playbackRate.value = 0.92 + Math.random() * 0.16;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      const pan = ctx.createStereoPanner();
      pan.pan.value = (Math.random() - 0.5) * 0.3;
      source.connect(gain).connect(pan).connect(master);
      source.start();
    },
    /**
     * @param here.wind m/s; here.gust 0 to 1, the gust passing now; here.tree 0 to 1, how far under a tree you
     *   are; here.tarn 0 to 1, how near the water; here.dusk 0 to 1
     */
    update(dt, here) {
      if (!begun) return;
      if (nature && (nextMix -= dt) <= 0) {
        nextMix = .25;
        nature.valley(here.tarn, here.dusk);
      }
      const ease = Math.min(1, dt * 1.6);
      const to = (name, value) => {
        if (loops[name]) loops[name].gain.value += (value - loops[name].gain.value) * ease;
      };
      to('grass', (0.1 + Math.min(0.5, here.wind * 0.055)) * (0.55 + 0.45 * here.gust));
      to('leaves', here.tree * (0.3 + 0.5 * here.gust));
      to('summer', 0.55 * (1 - 0.5 * here.dusk));
      to('lake', here.tarn * 0.5);
      to('crickets', here.dusk * 0.3);
    },
  };
}
