// Lull's sounds, made on the spot: a low hum, leaves, water near the lake, and whatever is rung, played or dropped.
const KEY = 'garden-sound-v2';      // (the same switch as the rest of the Garden)
export function createSounds() {
  const Audio = window.AudioContext || window.webkitAudioContext; let ctx = null, out = null, lake = null, wind = null, noise = null, on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  const tone = (f, at, g, long, { kind = 'sine', rise = 0.008 } = {}) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = kind; o.frequency.value = f; a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + rise); a.gain.exponentialRampToValueAtTime(0.00008, at + long); o.connect(a).connect(out); o.start(at); o.stop(at + long + 0.1); return o; };
  const air = (kind, f, q = 0.7) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = kind; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 3); return { b, g }; };
  function start() {
    if (ctx) return void ctx.resume(); if (!Audio) return; try { ctx = new Audio(); } catch { return; }
    out = ctx.createGain(); out.gain.value = 0; const all = ctx.createDynamicsCompressor(); out.connect(all).connect(ctx.destination);
    for (const [f, g] of [[65.4, 0.035], [98, 0.022], [130.8, 0.016], [196, 0.01], [293.7, 0.006], [392, 0.003]]) { const o = ctx.createOscillator(), a = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); o.type = f < 110 ? 'triangle' : 'sine'; o.frequency.value = f; a.gain.value = g; l.frequency.value = 0.021 + f / 7000; d.gain.value = g * 0.7; l.connect(d).connect(a.gain); o.connect(a).connect(out); o.start(); l.start(); }
    const n = ctx.sampleRate * 4; noise = ctx.createBuffer(1, n, ctx.sampleRate); const x = noise.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.06; x[i] = b * 2.4; }
    lake = air('lowpass', 420); wind = air('bandpass', 900, 0.4); out.gain.linearRampToValueAtTime(on ? 1 : 0, ctx.currentTime + 2.5);
  }
  const play = (fn) => { if (ctx && on) fn(ctx.currentTime); };
  return {
    start, get on() { return on; },
    set on(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {} if (v) start(); if (ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.3); } },
    /** Each frame: how near the lake is, how full the breath over it, how hard the wind blows (0 to 1). */
    place(near, full, blow) { if (!ctx) return; const t = ctx.currentTime; lake.g.gain.setTargetAtTime(near * 0.07 + full * 0.34, t, 0.12); lake.b.frequency.setTargetAtTime(380 + full * 1300, t, 0.15); wind.g.gain.setTargetAtTime(0.03 + blow * 0.5, t, 0.2); wind.b.frequency.setTargetAtTime(700 + blow * 900, t, 0.2); },
    /** A bell; long is how many seconds its lowest tone lasts. */
    bell: (root = 220, long = 9, strong = 1) => play((t) => { for (const [k, g, d] of [[0.5, 0.2, 1], [1, 0.26, 0.8], [1.19, 0.1, 0.5], [1.5, 0.09, 0.5], [2, 0.13, 0.4], [2.74, 0.06, 0.25], [4.07, 0.03, 0.14]]) tone(root * k, t, g * 0.5 * strong, long * d); }),
    stone: (f) => play((t) => { tone(f, t, 0.2, 3.4); tone(f * 2.76, t, 0.05, 1); tone(f * 5.4, t, 0.02, 0.35); }),
    chime: () => play((t) => [784, 988, 1175].forEach((f, i) => tone(f, t + i * 0.09, 0.06, 1.6))),
    plop: (deep = 1) => play((t) => { const o = tone(520 / deep, t, 0.16, 0.5); o.frequency.exponentialRampToValueAtTime(150 / deep, t + 0.12); o.frequency.exponentialRampToValueAtTime(380 / deep, t + 0.3); }),
    hush() { if (ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); } },
    back() { if (ctx && on) out.gain.setTargetAtTime(1, ctx.currentTime, 0.6); },
  };
}
