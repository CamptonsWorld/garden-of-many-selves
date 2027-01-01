// The pen: writes down what you say, in your own browser, while you agree to it (gather.js). It listens only to your own
// microphone, never to the others, and no sound leaves the device: pen-worker.js turns it into words here. Each person's page
// does this for its own person, so a line always belongs to whoever said it.
//
//   const pen = createPen({ onLine(text, at), onState })
//   pen.write(stream)     begin (or carry on) with this microphone;  pen.rest()  stop, finishing the last words
//   pen.finish(ms)        wait for the words still being written, at most this long
//   pen.state             '' | 'opening' (fetching the models, about 35 MB the first time) | 'ready' | 'broken'
export const canWrite = () => typeof Worker === 'function' && typeof WebAssembly === 'object' && typeof AudioWorkletNode === 'function';
const TAP = `registerProcessor('garden-tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.a = new Float32Array(4096); this.n = 0; }
  process([[c]]) { if (c) for (const x of c) { this.a[this.n++] = x; if (this.n === this.a.length) { this.port.postMessage(this.a, [this.a.buffer]); this.a = new Float32Array(4096); this.n = 0; } } return true; }
});`;

export function createPen({ onLine, onState = () => {} }) {
  let worker = null, state = '', ctx = null, from = null, flushes = 0, turn = 0;
  const waiting = new Map();
  const set = (s) => { if (s !== state) { state = s; onState(s); } };
  function open() {
    if (worker) return;
    set('opening');
    worker = new Worker(new URL('./pen-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: m }) => {
      if (m.t === 'ready') set('ready');
      else if (m.t === 'line') onLine(m.text, m.at);
      else if (m.t === 'flushed') { waiting.get(m.id)?.(); waiting.delete(m.id); }
      else if (m.t === 'broken') broken(m.why);
    };
    worker.onerror = (e) => broken(e.message);
    worker.postMessage({ t: 'open', base: new URL('../../../vendor/speech/', import.meta.url).href });
  }
  function broken(why) { console.warn('[pen]', why); unplug(); worker?.terminate(); worker = null; for (const f of waiting.values()) f(); waiting.clear(); set('broken'); }
  function unplug() { turn++; from = null; const c = ctx; ctx = null; c?.close().catch(() => {}); }
  async function write(stream) {
    if (!stream || state === 'broken' || from === stream) return;
    unplug(); from = stream; open();
    const mine = turn, c = ctx = new (window.AudioContext || window.webkitAudioContext)(), url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
    try {
      await c.audioWorklet.addModule(url);
      if (mine !== turn) return;
      const tap = new AudioWorkletNode(c, 'garden-tap', { channelCount: 1, channelCountMode: 'explicit' }), still = c.createGain();
      still.gain.value = 0;
      tap.port.onmessage = (e) => worker?.postMessage({ t: 'pcm', data: e.data, rate: c.sampleRate, now: Date.now() }, [e.data.buffer]);
      c.createMediaStreamSource(stream).connect(tap).connect(still).connect(c.destination);
      c.resume?.().catch(() => {});
    } catch (e) { if (mine === turn) broken(e?.message || e); } finally { URL.revokeObjectURL(url); }
  }
  const flush = () => new Promise((res) => { if (!worker) return res(); waiting.set(++flushes, res); worker.postMessage({ t: 'flush', id: flushes }); });
  return {
    write,
    rest() { if (!from) return; unplug(); flush(); },
    finish: (ms) => Promise.race([flush(), new Promise((r) => setTimeout(r, ms))]),
    get state() { return state; },
  };
}
