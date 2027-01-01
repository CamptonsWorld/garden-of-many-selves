// Writes down what one person says, in their own browser (pen.js). The sound comes in here, is turned into words, and is
// forgotten: it is never sent or saved. The words go back to the page.
//
// Two small models from vendor/speech, run with ONNX Runtime's WebAssembly: Silero says when someone is speaking, and
// Moonshine (English) writes each stretch of speech.
//   in:  { t: 'open', base }, { t: 'pcm', data: Float32Array, rate, now }, { t: 'flush', id }
//   out: { t: 'ready' }, { t: 'line', text, at }, { t: 'flushed', id }, { t: 'broken', why }
import * as ort from '../../../vendor/speech/ort.wasm.min.mjs';

const RATE = 16000, FRAME = 512, CONTEXT = 64, LAYERS = 6, HEADS = 8, DIM = 36, START = 1, END = 2;
const BEGIN = 0.5, CARRY = 0.35; // (how sure Silero is that this is speech: to begin, and to carry on)
const PAUSE = 0.7, SHORT_PAUSE = 0.25, LEAD = 0.35, LEAST = 0.3, LONG = 11, LONGEST = 18; // (seconds)
let vad = null, encoder = null, decoder = null, words = null, work = Promise.resolve();

self.onmessage = ({ data: m }) => {
  work = work.then(() => (m.t === 'open' ? open(m.base) : !decoder ? null : m.t === 'pcm' ? hear(m) : m.t === 'flush' ? finish().then(() => postMessage({ t: 'flushed', id: m.id })) : null))
    .catch((e) => { if (!decoder) decoder = null; postMessage({ t: 'broken', why: String(e?.message || e).slice(0, 200) }); });
};

async function open(base) {
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base; ort.env.logLevel = 'error';
  const how = { executionProviders: ['wasm'] };
  words = (await (await fetch(base + 'words.txt')).text()).split('\n');
  vad = await ort.InferenceSession.create(base + 'silero-vad.onnx', how);
  encoder = await ort.InferenceSession.create(base + 'moonshine-tiny-encoder.onnx', how);
  decoder = await ort.InferenceSession.create(base + 'moonshine-tiny-decoder.onnx', how);
  postMessage({ t: 'ready' });
}

// ---- when someone speaks ----------------------------------------------------------------------------------------------------
let rest = new Float32Array(0), seek = 0; // (sound at the microphone's own rate, not yet brought down to 16 kHz)
let line = [], state = null, context = new Float32Array(CONTEXT), before = [], said = null, quiet = 0, began = 0;

/** The microphone's rate brought down to 16 kHz: each new sample is the mean of the old ones it covers. */
function lower(data, rate) {
  if (rate === RATE) return data;
  const step = rate / RATE, all = new Float32Array(rest.length + data.length), out = [];
  all.set(rest); all.set(data, rest.length);
  let x = seek;
  for (; x + step <= all.length; x += step) {
    let sum = 0, weight = 0;
    for (let i = Math.floor(x); i < x + step; i++) { const w = Math.min(i + 1, x + step) - Math.max(i, x); sum += all[i] * w; weight += w; }
    out.push(sum / weight);
  }
  const from = Math.floor(x); rest = all.slice(from); seek = x - from;
  return out;
}
async function hear({ data, rate, now }) {
  for (const x of lower(data, rate)) line.push(x);
  while (line.length >= FRAME) await frame(Float32Array.from(line.splice(0, FRAME)), now - ((line.length + FRAME) / RATE) * 1000);
}
async function frame(f, now) {
  const input = new Float32Array(CONTEXT + FRAME);
  input.set(context); input.set(f, CONTEXT); context = f.slice(-CONTEXT);
  const r = await vad.run({ input: new ort.Tensor('float32', input, [1, input.length]), state: state || new ort.Tensor('float32', new Float32Array(256), [2, 1, 128]), sr: new ort.Tensor('int64', [BigInt(RATE)], []) });
  state = r.stateN;
  const sure = r.output.data[0], sec = FRAME / RATE;
  if (!said) {
    before.push(f); if (before.length > LEAD / sec) before.shift();
    if (sure > BEGIN) { began = now - (before.length - 1) * sec * 1000; said = before; before = []; quiet = 0; }
    return;
  }
  said.push(f);
  quiet = sure < CARRY ? quiet + sec : 0;
  const long = said.length * sec;
  if (quiet >= PAUSE || (long > LONG && quiet >= SHORT_PAUSE) || long > LONGEST) await finish();
}
async function finish() {
  const got = said, at = began, still = quiet; said = null; quiet = 0;
  if (!got || (got.length * FRAME) / RATE - still - LEAD < LEAST) return;
  const sound = new Float32Array(got.length * FRAME);
  got.forEach((f, i) => sound.set(f, i * FRAME));
  const text = await write(sound);
  if (/[\p{L}\p{N}]/u.test(text)) postMessage({ t: 'line', text, at });
}

// ---- what they said ------------------------------------------------------------------------------------------------------------
async function write(sound) {
  const { last_hidden_state } = await encoder.run({ input_values: new ort.Tensor('float32', sound, [1, sound.length]) });
  const past = {}, out = [], most = Math.ceil((sound.length / RATE) * 6.5);
  for (let i = 0; i < LAYERS; i++) for (const a of ['decoder', 'encoder']) for (const b of ['key', 'value']) past[`past_key_values.${i}.${a}.${b}`] = new ort.Tensor('float32', [], [0, HEADS, 1, DIM]);
  let next = START;
  for (let i = 0; i < most; i++) {
    const r = await decoder.run({ input_ids: new ort.Tensor('int64', [BigInt(next)], [1, 1]), encoder_hidden_states: last_hidden_state, use_cache_branch: new ort.Tensor('bool', [i > 0]), ...past });
    const p = r.logits.data; next = 0;
    for (let k = 1; k < p.length; k++) if (p[k] > p[next]) next = k;
    if (next === END) break;
    out.push(next);
    // (what it remembers of the sound is made once; what it remembers of the words grows)
    for (const k of Object.keys(past)) if (!i || k.includes('decoder')) past[k] = r[k.replace('past_key_values', 'present')];
    if (loops(out)) break;
  }
  return spell(out);
}
/** Whether it's stuck saying the same few words: the last ones four times over. */
function loops(t) {
  for (let n = 1; n <= 8; n++) { const k = n * 4; if (t.length >= k && k >= 8 && t.slice(-k).every((x, i, a) => x === a[i % n])) { t.length -= n * 3; return true; } }
  return false;
}
function spell(tokens) {
  const bytes = [], enc = new TextEncoder();
  for (const t of tokens) { const w = words[t]; if (!w || t < 3) continue; const b = /^<0x([0-9A-F]{2})>$/.exec(w); if (b) bytes.push(parseInt(b[1], 16)); else bytes.push(...enc.encode(w.replaceAll('▁', ' '))); }
  return new TextDecoder().decode(new Uint8Array(bytes)).replace(/\s+/g, ' ').trim();
}
