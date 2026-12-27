// The small sounds some pieces make when they are touched: a few soft sines, made on the spot (no sound files).
const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
const SOUND = {
  'wind-chimes': (p) => { for (let i = 0; i < 6; i++) p(scale[4 + ((i * 3 + (Math.random() * 3 | 0)) % 6)] * 2, i * 0.13 + Math.random() * 0.06, 2.2, 0.05); },
  'singing-bowls': (p) => { for (const [f, g] of [[196, 0.16], [392.9, 0.07], [590, 0.035]]) p(f, 0, 6, g); },
  gong: (p) => { for (const [f, g] of [[98, 0.2], [147.4, 0.1], [233, 0.05], [311, 0.03]]) p(f, 0, 5.5, g); },
  harp: (p) => { [0, 2, 3, 5, 7, 8].forEach((k, i) => p(scale[k], i * 0.11, 2.4, 0.09)); },
  guitar: (p) => { [0, 2, 3, 5].forEach((k, i) => p(scale[k] / 2, i * 0.05, 2, 0.1, 'triangle')); },
  'music-box': (p) => { [7, 5, 6, 3, 5, 4, 3, 0].forEach((k, i) => p(scale[k] * 2, i * 0.24, 1.5, 0.06)); },
  gramophone: (p) => { [0, 3, 5, 4, 3].forEach((k, i) => p(scale[k], i * 0.3, 0.9, 0.05, 'triangle')); },
  'grand-clock': (p) => { [3, 0].forEach((k, i) => p(scale[k] / 2, i * 0.7, 2.6, 0.13)); },
  songbirds: (p) => { for (let i = 0; i < 5; i++) p(1900 + Math.random() * 900, i * 0.13, 0.12, 0.025); },
  frog: (p) => { p(130, 0, 0.16, 0.12, 'triangle'); p(105, 0.2, 0.2, 0.12, 'triangle'); },
  coin: (p) => { p(1318.5, 0, 0.5, 0.05); p(1975.5, 0.07, 0.9, 0.05); },
  wish: (p) => { p(1318.5, 0, 0.4, 0.05); p(523, 0.5, 0.35, 0.07); [5, 7, 8, 9].forEach((k, i) => p(scale[k] * 2, 0.8 + i * 0.12, 2, 0.045)); },
  set: (p) => { p(330, 0, 0.14, 0.05, 'triangle'); },
};
let ctx = null;
/** Plays a piece's sound, if it has one and the Garden's sound is on. */
export function tone(id) {
  const make = SOUND[id];
  try { if (!make || localStorage.getItem('garden-sound-v2') === 'off') return false; } catch { /* a private window: sound is fine */ }
  if (!make) return false;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    make((f, after, long, loud, type = 'sine') => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + after + 0.01;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long + 0.05);
    });
    return true;
  } catch { return false; }
}
