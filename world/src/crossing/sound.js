// The Crossing's sound: a score in layers that grows with the flight (tools/crossing/score.py), small notes for whatever is
// touched, and the hush of the ship. Everything keeps to one clock, so a layer always comes in on the beat.
const AT = new URL('../../places/crossing/sound/', import.meta.url).href, ROUND = 24, LAYERS = ['air', 'bells', 'thread', 'weave', 'turning', 'wide'];
// how much of each layer, stop by stop
const MIX = {
  point: [0.55, 0.9, 0, 0, 0, 0], line: [0.7, 0.5, 1, 0, 0, 0], sheet: [0.8, 0.5, 0.6, 1, 0, 0], space: [0.9, 0.3, 0.9, 1, 0.5, 0.25],
  time: [0.9, 0.4, 0.4, 0.7, 1, 0.5], paths: [1, 0.5, 0.5, 0.9, 0.8, 1], whole: [1, 0.9, 0, 0.5, 0, 0.7],
};
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];      // (five notes that agree with every chord of the round)

export function createSound() {
  let ctx = null, out, music, small, hum, humGain, humTone, t0 = 0, on = localStorage.getItem('garden-sound-v2') !== 'off', stop = 'lift', shut = false;
  const got = {}, gains = {}, playing = {};
  const bytes = {}, fetchIt = (n) => (bytes[n] ??= fetch(`${AT}${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))));
  const load = async (n) => { try { got[n] = await ctx.decodeAudioData(await fetchIt(n)); } catch { got[n] = null; } return got[n]; };
  const ramp = (g, v, s = 2) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, s / 3); };
  function once(name, level = 1, fade = 0.02) {
    const b = got[name]; if (!b) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0; s.connect(g).connect(music); s.start(); g.gain.setTargetAtTime(level, ctx.currentTime, fade);
    playing[name]?.end(); playing[name] = { g, end: () => { ramp(g, 0, 2.2); s.stop(ctx.currentTime + 4); } };
  }
  function layer(name) {       // (it comes in wherever the round is now)
    if (!got[name] || gains[name]) return;
    const s = ctx.createBufferSource(), g = gains[name] = ctx.createGain(); g.gain.value = 0; s.buffer = got[name]; s.loop = true; s.loopStart = ROUND; s.loopEnd = ROUND * 2; s.connect(g).connect(music);
    const into = (ctx.currentTime + 0.05 - t0) % ROUND; s.start(ctx.currentTime + 0.05, ROUND + into);
  }
  function blend(s = 3) { const m = MIX[stop]; for (const [i, n] of LAYERS.entries()) { layer(n); if (gains[n]) ramp(gains[n], m ? m[i] : 0, s); } }
  return {
    get on() { return on; },
    /** Fetches what the beginning needs, before anybody has touched anything. */
    early() { fetchIt('lift').catch(() => {}); },
    /** Call inside a tap or a key press. */
    begin() {
      if (ctx) { ctx.resume(); return; }
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A(); ctx.resume(); out = ctx.createGain(); out.gain.value = on ? 1 : 0;
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 6; out.connect(limit).connect(ctx.destination);
      music = ctx.createGain(); music.gain.value = 0.9; small = ctx.createGain(); small.gain.value = 0.5; music.connect(out); small.connect(out);
      const echo = ctx.createDelay(1), back = ctx.createGain(); echo.delayTime.value = 0.375; back.gain.value = 0.34; small.connect(echo); echo.connect(back).connect(echo); back.connect(out);
      // the ship: soft brown air through a low door
      const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.985 + (Math.random() * 2 - 1) * 0.06; d[i] = v; } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000);
      hum = ctx.createBufferSource(); hum.buffer = b; hum.loop = true; hum.loopEnd = (n - 4000) / ctx.sampleRate; humTone = ctx.createBiquadFilter(); humTone.type = 'lowpass'; humTone.frequency.value = 180; humGain = ctx.createGain(); humGain.gain.value = 0; hum.connect(humTone).connect(humGain).connect(out); hum.start();
      t0 = ctx.currentTime;
      load('lift').then(() => { if (stop === 'lift' || stop === 'garden') { t0 = ctx.currentTime; once('lift'); } });
      (async () => { for (const k of LAYERS) { await load(k); if (shut) return; blend(4); } await load('lull'); })();
    },
    /** The flight has come to a stop. */
    at(id) {
      const was = stop; stop = id; if (!ctx) return;
      if (id !== 'lift' && id !== 'garden') playing.lift?.end();
      if (id === 'lift' && was !== 'lift') { playing.lull?.end(); t0 = ctx.currentTime; once('lift'); }
      if (id === 'lull' && was !== 'lull') once('lull', 1, 0.3); else if (id !== 'lull') playing.lull?.end();
      blend(id === 'lull' ? 1.5 : 3.2);
    },
    /** 0 to 1: how fast the ship is going. */
    speed(k) { if (!ctx) return; const t = ctx.currentTime; humGain.gain.setTargetAtTime(0.1 + 0.5 * k, t, 0.25); humTone.frequency.setTargetAtTime(150 + 900 * k, t, 0.25); },
    /** A plucked light. step: 0 to 10 up the scale. */
    note(step, loud = 0.3, long = 1.8) {
      if (!ctx || !on) return;
      const t = ctx.currentTime, f = 293.66 * 2 ** (SCALE[Math.max(0, Math.min(10, Math.round(step)))] / 12);
      for (const [m, v, l] of [[1, 1, long], [2.003, 0.28, long * 0.6], [4.01, 0.1, long * 0.3]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0002, t + l); o.connect(g).connect(small); o.start(t); o.stop(t + l + 0.05); }
    },
    set(v) { on = v; try { localStorage.setItem('garden-sound-v2', v ? 'on' : 'off'); } catch {} if (ctx) { ctx.resume(); ramp(out, v ? 1 : 0, 0.3); } },
    pause(v) { if (ctx) v ? ctx.suspend() : ctx.resume(); },
    end(s = 1.2) { shut = true; if (ctx) ramp(out, 0, s); },
  };
}
