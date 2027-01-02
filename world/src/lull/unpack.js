// Unpacks the models beside the page: bytes of the corners and indices, each as the difference to the one before.
async function inflate(r) { return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
function level(b, at, v, n) {
  const c = new Uint8Array(16 * v), f = new Uint32Array(n); for (let p = 0; p < 16; ++p) { let s = 0; for (let i = 0, o = p, k = at + p * v; i < v; ++i, o += 16) c[o] = s = s + b[k + i] & 255; }
  const k = at + 16 * v; let s = 0; for (let i = 0; i < n; ++i) { const d = (b[k + i] | b[k + n + i] << 8 | b[k + 2 * n + i] << 16 | b[k + 3 * n + i] << 24) >>> 0; s += d & 1 ? -((d + 1) / 2) : d / 2; f[i] = s; } return [c, f];
}
onmessage = async ({ data: { id, url, parts } }) => { // parts: corners and indices of each level in the file
  try { const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await inflate(r); let at = 0; for (const [what, v, n] of parts) { const [c, f] = level(b, at, v, n); at += 16 * v + 4 * n; postMessage({ id, what, c, f }, [c.buffer, f.buffer]); } postMessage({ id, done: true }); } catch (e) { postMessage({ id, failed: String(e) }); }
};
