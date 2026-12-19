// Flint character: the compact clip format and its sampler. Pure (no three, no DOM): the same file runs in the
// browser, in Node tests and in the tools that pack clips.
//
// A clip file (engine/assets/clips/*.json) is one baked animation on one named skeleton, evenly sampled:
//   { format: 'flint-clip/1', name, source, skeleton, fps, frames, duration, loop,
//     pelvis: '<base64 int16 x y z in mm, per frame>' | null,          the hips' travel, in the hips' parent frame
//     bones: { boneName: '<base64 int16 x y z w, per frame>' | [x, y, z, w] },   local rotations; an array = still
//     hips?: 'pelvis',     which bone the pelvis track moves (Mesh2Motion creature rigs: 'hips', the snake: 'head')
//     travel?: '<base64 int16 x y z in mm, per frame>' }   the root bone's travel (root-motion clips), in its parent frame
// Quaternions are stored as round(q * 32767) (error under 0.05 degrees), positions in millimetres.
//
//   const clip = decodeClip(json)               -> { name, fps, frames, duration, loop, step, bones: Map, pelvis }
//   sampleBone(clip, 'thigh_l', t, out)         -> out [x, y, z, w] (looped or held at the end), or null if untracked
//   samplePelvis(clip, t, out)                  -> out [x, y, z] or null
//   sampleTravel(clip, t, out)                  -> out [x, y, z] or null (root-motion clips only)
//   encodeClip({ name, fps, duration, frames, bones: { n: Float32Array(frames*4) }, pelvis: Float32Array(frames*3) })

export const CLIP_FORMAT = 'flint-clip/1';
const QS = 32767;

function b64FromBytes(u8) {
  if (typeof Buffer !== 'undefined') return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64');
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function bytesFromB64(s) {
  if (typeof Buffer !== 'undefined') { const b = Buffer.from(s, 'base64'); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
  const bin = atob(s), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
function packInt16(values, scale) {
  const dv = new DataView(new ArrayBuffer(values.length * 2));
  for (let i = 0; i < values.length; i++) dv.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(values[i] * scale))), true);
  return b64FromBytes(new Uint8Array(dv.buffer));
}
function unpackInt16(s, scale) {
  const u8 = bytesFromB64(s), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = new Float32Array(u8.byteLength / 2);
  for (let i = 0; i < out.length; i++) out[i] = dv.getInt16(i * 2, true) / scale;
  return out;
}

/** Largest angle (degrees) between two unit quaternions given as arrays at offsets. */
export function quatAngle(a, ai, b, bi) {
  const d = Math.abs(a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3]);
  return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI;
}

/**
 * Packs an evenly sampled clip. Bones that never move more than `still` degrees are stored as one quaternion;
 * names matching `drop` (leaf joints: they weigh no vertices) are left out.
 */
export function encodeClip(c, opts = {}) {
  const still = opts.still ?? 0.05, drop = opts.drop ?? /_leaf/;
  const out = { format: CLIP_FORMAT, name: c.name, source: c.source || '', skeleton: c.skeleton || '', fps: c.fps, frames: c.frames, duration: +c.duration.toFixed(5), loop: c.loop !== false, pelvis: null, bones: {} };
  if (c.pelvis) out.pelvis = packInt16(c.pelvis, 1000);
  if (c.hips && c.hips !== 'pelvis') out.hips = c.hips;
  if (c.travel) out.travel = packInt16(c.travel, 1000);
  for (const [name, q] of Object.entries(c.bones)) {
    if (drop && drop.test(name)) continue;
    // keep neighbours in one hemisphere so the sampler can blend straight between frames
    for (let i = 4; i < q.length; i += 4) if (q[i] * q[i - 4] + q[i + 1] * q[i - 3] + q[i + 2] * q[i - 2] + q[i + 3] * q[i - 1] < 0) for (let k = 0; k < 4; k++) q[i + k] = -q[i + k];
    let moves = 0;
    for (let i = 4; i < q.length; i += 4) moves = Math.max(moves, quatAngle(q, 0, q, i));
    out.bones[name] = moves <= still ? [...q.slice(0, 4)].map((v) => +v.toFixed(5)) : packInt16(q, QS);
  }
  return out;
}

export function decodeClip(j, opts = {}) {
  if (!j || j.format !== CLIP_FORMAT) throw new Error(`not a ${CLIP_FORMAT} clip`);
  const frames = j.frames | 0;
  if (frames < 1) throw new Error(`clip ${j.name}: no frames`);
  const clip = {
    name: j.name, source: j.source || '', skeleton: j.skeleton || '', fps: j.fps, frames, duration: +j.duration || 0,
    loop: opts.loop ?? j.loop !== false, step: frames > 1 ? (+j.duration || 0) / (frames - 1) : 1, bones: new Map(), pelvis: null,
    hips: j.hips || 'pelvis', travel: null,
  };
  for (const [name, v] of Object.entries(j.bones || {})) {
    const q = Array.isArray(v) ? Float32Array.from(v) : unpackInt16(v, QS);
    if (q.length !== 4 && q.length !== frames * 4) throw new Error(`clip ${j.name}: bone ${name} has ${q.length / 4} frames, expected ${frames}`);
    clip.bones.set(name, q);
  }
  if (j.pelvis) {
    clip.pelvis = unpackInt16(j.pelvis, 1000);
    if (clip.pelvis.length !== frames * 3) throw new Error(`clip ${j.name}: pelvis has ${clip.pelvis.length / 3} frames, expected ${frames}`);
  }
  if (j.travel) {
    clip.travel = unpackInt16(j.travel, 1000);
    if (clip.travel.length !== frames * 3) throw new Error(`clip ${j.name}: travel has ${clip.travel.length / 3} frames, expected ${frames}`);
  }
  return clip;
}

/** Frame index and blend for time t: looped clips wrap, others hold their last frame. */
export function frameAt(clip, t) {
  const d = clip.duration;
  if (clip.frames < 2 || d <= 0) return [0, 0, 0];
  let x = clip.loop ? ((t % d) + d) % d : Math.min(Math.max(t, 0), d);
  const f = x / clip.step, i = Math.min(clip.frames - 2, Math.floor(f));
  return [i, i + 1, Math.min(1, f - i)];
}

export function sampleBone(clip, name, t, out = [0, 0, 0, 1]) {
  const q = clip.bones.get(name);
  if (!q) return null;
  if (q.length === 4) { out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; out[3] = q[3]; return out; }
  const [a, b, k] = frameAt(clip, t);
  return nlerp(q, a * 4, q, b * 4, k, out);
}

export function samplePelvis(clip, t, out = [0, 0, 0]) { return sampleVec3(clip.pelvis, clip, t, out); }
export function sampleTravel(clip, t, out = [0, 0, 0]) { return sampleVec3(clip.travel, clip, t, out); }
function sampleVec3(p, clip, t, out) {
  if (!p) return null;
  const [a, b, k] = frameAt(clip, t);
  for (let c = 0; c < 3; c++) out[c] = p[a * 3 + c] + (p[b * 3 + c] - p[a * 3 + c]) * k;
  return out;
}

/** Normalised linear blend of two quaternions (shortest way round). Close enough to slerp between 30 fps frames. */
export function nlerp(a, ai, b, bi, k, out) {
  const s = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3] < 0 ? -1 : 1;
  let x = a[ai] + (s * b[bi] - a[ai]) * k, y = a[ai + 1] + (s * b[bi + 1] - a[ai + 1]) * k;
  let z = a[ai + 2] + (s * b[bi + 2] - a[ai + 2]) * k, w = a[ai + 3] + (s * b[bi + 3] - a[ai + 3]) * k;
  const l = Math.hypot(x, y, z, w) || 1;
  out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = w / l;
  return out;
}

/**
 * Holds the hips at one height and one place along the body, so blending an upright clip into a prone one does
 * not bob; the game puts the bob back. `up` and `along` are the pelvis track's axes (the wanderer's: z up, y along).
 */
export function levelPelvis(clip, height, { up = 2, along = 1, at = 0.05 } = {}) {
  const p = clip.pelvis;
  if (!p) return clip;
  let m = 0;
  for (let i = up; i < p.length; i += 3) m += p[i];
  m /= p.length / 3;
  for (let i = 0; i < p.length; i += 3) { p[i + up] += height - m; p[i + along] = at; }
  return clip;
}
