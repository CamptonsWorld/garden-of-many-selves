// What a den sounds like, if its owner wants it to: quiet beds of sound made on the spot (no sound files), the way tones.js
// makes the small ones. They start only after a tap, keep to the Garden's own sound switch, and fade when the page is left.
/** [id, name]. The order is lasting (den links use it). */
export const SOUNDS = [['birds', 'Morning birds'], ['brook', 'A brook'], ['wind', 'Wind in leaves'], ['rain', 'Rain on the roof'], ['sea', 'The sea'], ['night', 'Night crickets'], ['fire', 'A fire'], ['chimes', 'Slow chimes'], ['musicbox', 'A far music box'], ['hum', 'A ship’s soft hum'], ['stars', 'Singing stars']];
let ctx = null, out = null, now = '', timers = [], nodes = [];
const quiet = () => { try { return localStorage.getItem('garden-sound-v2') === 'off'; } catch { return false; } };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21].map((n) => 261.63 * 2 ** (n / 12));
/** Soft noise through a filter, its loudness wandering. */
function hiss({ type = 'lowpass', f = 600, q = 0.5, gain = 0.1, sway = 0, slow = 0.1, sweep = 0 }) {
  const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.28; d[i] = last; } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000);
  const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ctx.sampleRate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = gain;
  if (sway) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = slow; a.gain.value = sway; o.connect(a).connect(g.gain); o.start(); nodes.push(o); if (sweep) { const w = ctx.createGain(); w.gain.value = sweep; o.connect(w).connect(k.frequency); } }
  s.connect(k).connect(g).connect(out); s.start(); nodes.push(s);
}
function note(f, loud, long, { type = 'sine', to = 0, after = 0, pan = 0 } = {}) {
  const t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + long * 0.7); p.pan.value = pan;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + Math.min(0.02, long * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + long + 0.05);
}
/** Again and again, at uneven times between `a` and `b` seconds. */
const often = (a, b, run) => { const go = () => { if (!document.hidden) run(); timers[i] = setTimeout(go, (a + Math.random() * (b - a)) * 1000); }, i = timers.length; timers.push(setTimeout(go, Math.random() * a * 1000)); };
const side = () => Math.random() * 1.4 - 0.7;
const MAKE = {
  birds: () => { hiss({ f: 500, gain: 0.05, sway: 0.03, slow: 0.07 }); often(1.6, 5, () => { const f = 1800 + Math.random() * 1500, p = side(); for (let i = 0, n = 2 + (Math.random() * 5 | 0); i < n; i++) note(f * (1 + Math.random() * 0.25), 0.02, 0.12, { to: f * (0.8 + Math.random() * 0.6), after: i * 0.15, pan: p }); }); },
  brook: () => { hiss({ type: 'bandpass', f: 900, q: 0.7, gain: 0.3, sway: 0.06, slow: 0.3, sweep: 160 }); hiss({ type: 'bandpass', f: 2200, q: 1.4, gain: 0.12, sway: 0.05, slow: 0.5, sweep: 400 }); often(0.1, 0.5, () => { const f = 500 + Math.random() * 900; note(f, 0.014, 0.09, { to: f * 1.6, pan: side() }); }); },
  wind: () => { hiss({ type: 'bandpass', f: 420, q: 0.5, gain: 0.3, sway: 0.2, slow: 0.06, sweep: 180 }); hiss({ type: 'highpass', f: 2600, gain: 0.1, sway: 0.08, slow: 0.09 }); },
  rain: () => { hiss({ type: 'highpass', f: 1400, gain: 0.32, sway: 0.05, slow: 0.1 }); hiss({ f: 380, gain: 0.16 }); often(0.06, 0.35, () => note(700 + Math.random() * 1200, 0.012, 0.05, { pan: side() })); },
  sea: () => { hiss({ f: 620, gain: 0.34, sway: 0.28, slow: 0.085, sweep: 330 }); hiss({ type: 'highpass', f: 2000, gain: 0.07, sway: 0.065, slow: 0.085 }); },
  night: () => { hiss({ f: 380, gain: 0.06 }); for (const [f, a, b, p] of [[4100, 0.9, 1.5, -0.5], [3650, 1.3, 2.2, 0.5]]) often(a, b, () => { for (let i = 0; i < 4; i++) note(f, 0.008, 0.05, { after: i * 0.062, pan: p }); }); often(9, 22, () => { note(392, 0.02, 0.5, { to: 340, pan: 0.6 }); note(370, 0.02, 0.8, { to: 330, after: 0.7, pan: 0.6 }); }); },
  fire: () => { hiss({ f: 320, gain: 0.24, sway: 0.07, slow: 0.4 }); often(0.05, 0.6, () => note(900 + Math.random() * 2400, 0.02 + Math.random() * 0.02, 0.025, { type: 'square', pan: side() * 0.4 })); },
  chimes: () => { hiss({ f: 420, gain: 0.05, sway: 0.03, slow: 0.07 }); often(2.4, 7, () => { const k = Math.random() * 8 | 0, p = side(); for (const [i, n] of [k, (k + 2) % 10, (k + 4) % 10].entries()) if (i === 0 || Math.random() < 0.5) note(SCALE[n] * 2, 0.026, 3.4, { after: i * 0.24, pan: p }); }); },
  hum: () => { hiss({ f: 130, gain: 0.5, sway: 0.1, slow: 0.05 }); hiss({ type: 'bandpass', f: 340, q: 2, gain: 0.08, sway: 0.04, slow: 0.11 }); often(5, 8, () => { for (const [n, k] of [[65.4, 0.03], [98, 0.018], [130.8, 0.01]]) note(n, k, 9, { type: 'triangle' }); }); often(14, 34, () => note(520 + Math.random() * 90, 0.007, 1.2, { to: 430, pan: side() })); },
  stars: () => { hiss({ type: 'bandpass', f: 1500, q: 3, gain: 0.03, sway: 0.02, slow: 0.05, sweep: 500 }); often(1.4, 4.5, () => { const f = SCALE[Math.random() * 10 | 0] * (Math.random() < 0.4 ? 4 : 2), p = side(); for (const [k, v] of [[1, 0.013], [1.004, 0.009], [1.5, 0.004]]) note(f * k, v, 5.5, { pan: p }); }); },
  musicbox: () => { let i = 0; const T = [4, 2, 3, 5, 4, 2, 1, 2, 4, 5, 7, 6, 5, 4, 2, 0]; often(0.62, 0.66, () => { const k = T[i++ % T.length]; if (i % 32 > 26) return; note(SCALE[k] * 2, 0.022, 1.6); if (i % 4 === 1) note(SCALE[k] / 2, 0.02, 2.2); }); },
};
/** Starts one (or stops, with nothing). Call it from a tap the first time. */
export function bed(id) {
  if (id === now) return; stop(); now = id;
  if (!id || !MAKE[id] || quiet()) return;
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); out = ctx.createGain(); out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 2.5); out.connect(ctx.destination); MAKE[id](); } catch (e) { console.warn('No sound here', e); }
}
function stop() { for (const t of timers) clearTimeout(t); timers = []; const old = out, was = nodes; nodes = []; out = null; if (!old) return; try { old.gain.cancelScheduledValues(ctx.currentTime); old.gain.setTargetAtTime(0, ctx.currentTime, 0.35); } catch { /* gone */ } setTimeout(() => { for (const n of was) try { n.stop(); } catch { /* stopped */ } old.disconnect(); }, 1600); }
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
