// A crate: many lists of numbers in one small file. tools/island packs them (`pack`), the island opens them (`fetchCrate`).
// A list may be kept as differences from one number to the next and split into its high and low bytes, which gzip likes.
// `step` says which number is "the one before": 3 for x, y, z, x, y, z ...; below nought it is a picture that many wide, and
// each number is guessed from its neighbours to the left and above.
const TYPES = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array, u32: Uint32Array, f32: Float32Array };
const kind = (a) => Object.keys(TYPES).find((k) => a instanceof TYPES[k]);
const ALIGN = 4;

/** `lists`: { name: typedArray | [typedArray, stride] }: with a stride, the list is kept as differences. Returns bytes, not yet gzipped. */
export function pack(lists, note = {}) {
  const head = { note, lists: {} }, bodies = [];
  let at = 0;
  for (const [name, v] of Object.entries(lists)) {
    const [a, step] = Array.isArray(v) ? v : [v, 0], type = kind(a), body = step ? fold(a, step) : new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    head.lists[name] = [type, a.length, at, step];
    bodies.push(body);
    at += Math.ceil(body.length / ALIGN) * ALIGN;
  }
  const text = new TextEncoder().encode(JSON.stringify(head)), start = Math.ceil((4 + text.length) / ALIGN) * ALIGN, out = new Uint8Array(start + at);
  new DataView(out.buffer).setUint32(0, text.length, true);
  out.set(text, 4);
  Object.values(head.lists).forEach(([, , from], i) => out.set(bodies[i], start + from));
  return out;
}
/** Opens the bytes of a crate: { note, ...lists }. */
export function open(bytes) {
  const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))), start = Math.ceil((4 + n) / ALIGN) * ALIGN, out = { note: head.note };
  for (const [name, [type, count, from, step]] of Object.entries(head.lists)) {
    const T = TYPES[type], size = T.BYTES_PER_ELEMENT;
    out[name] = step ? unfold(bytes.subarray(start + from, start + from + count * size), T, count, step) : new T(Uint8Array.from(bytes.subarray(start + from, start + from + count * size)).buffer);
  }
  return out;
}
export async function fetchCrate(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return open(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
}

// Each number less the one `step` before it, small numbers of either sign as small bytes, all the low bytes first.
const guess = (a, i, step) => {
  if (step > 0) return i >= step ? a[i - step] : 0;
  const w = -step, left = i % w ? a[i - 1] : 0, up = i >= w ? a[i - w] : 0;
  return i % w && i >= w ? left + up - a[i - w - 1] : left || up;
};
function fold(a, step) {
  const size = a.BYTES_PER_ELEMENT, bits = size * 8, n = a.length, out = new Uint8Array(n * size), wrap = bits === 32 ? 0 : 32 - bits;
  for (let i = 0; i < n; i++) {
    const d = ((a[i] - guess(a, i, step)) << wrap) >> wrap, z = ((d << 1) ^ (d >> 31)) >>> 0;
    for (let b = 0; b < size; b++) out[i + b * n] = (z >>> (8 * b)) & 255;
  }
  return out;
}
function unfold(bytes, T, n, step) {
  const size = T.BYTES_PER_ELEMENT, out = new T(n);
  for (let i = 0; i < n; i++) {
    let z = bytes[i];
    for (let b = 1; b < size; b++) z |= bytes[i + b * n] << (8 * b);
    out[i] = ((z >>> 1) ^ -(z & 1)) + guess(out, i, step);
  }
  return out;
}
