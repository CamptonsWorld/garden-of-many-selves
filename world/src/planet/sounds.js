// The planet's own sounds, made on the spot: one low note it hums, the water (which swells with each breath), and a bell.
const KEY = 'garden-sound-v2';      // (the same switch as the rest of the Garden)
export function createSounds() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx = null, out = null, mine = null, theirs = null, on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  function start() {
    if (ctx || !Audio) return;
    try { ctx = new Audio(); } catch { return; }
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    // D, its fifth and its octaves, each drifting a little
    for (const [f, g] of [[73.4, 0.05], [110, 0.03], [146.8, 0.022], [220.2, 0.012], [293.7, 0.006]]) { const o = ctx.createOscillator(), a = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); o.type = f < 120 ? 'triangle' : 'sine'; o.frequency.value = f; a.gain.value = g; l.frequency.value = 0.03 + f / 6000; d.gain.value = g * 0.6; l.connect(d).connect(a.gain); o.connect(a).connect(out); o.start(); l.start(); }
    const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), x = buf.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.06; x[i] = b * 2.4; }
    const water = (pan, pitch) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = buf; s.loop = true; s.playbackRate.value = pitch; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; s.connect(f).connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(out); } else g.connect(out); s.start(0, Math.random() * 3); return { f, g }; };
    mine = water(-0.3, 1); theirs = water(0.45, 1.25);
    out.gain.linearRampToValueAtTime(on ? 1 : 0, ctx.currentTime + 2.5);
  }
  return {
    start, get on() { return on; },
    set on(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {} if (v) { start(); ctx?.resume(); } if (ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.3); } },
    /** Each frame: how near the water is (0 to 1), and how full the two breaths are. */
    water(near, a, b) { if (!ctx) return; const t = ctx.currentTime; mine.g.gain.setTargetAtTime(near * 0.06 + a * 0.34, t, 0.12); mine.f.frequency.setTargetAtTime(380 + a * 1300, t, 0.15); theirs.g.gain.setTargetAtTime(b * 0.26, t, 0.12); theirs.f.frequency.setTargetAtTime(420 + b * 1500, t, 0.15); },
    bell(root = 293.66, strong = 1) { if (!ctx || !on) return; const t = ctx.currentTime; for (const [k, g, d] of [[0.5, 0.2, 7], [1, 0.3, 6], [1.19, 0.1, 4], [1.5, 0.1, 4], [2, 0.14, 3.2], [2.74, 0.06, 2], [4.07, 0.03, 1.2]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = root * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g * 0.5 * strong, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d + 0.1); } },
    hush() { if (ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); } },
    back() { if (ctx && on) out.gain.setTargetAtTime(1, ctx.currentTime, 0.6); },
  };
}
