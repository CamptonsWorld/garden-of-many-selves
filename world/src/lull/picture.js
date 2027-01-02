// The picture of Lull, drawn straight with WebGL 2: some two hundred thousand pieces (grass, leaves, trunks, stones), each in
// the level of detail its distance asks for, lit by one sun, the lamps and the galaxy. The looks are in shade.glsl.js.
// Axes here ("Lull's own"): X ahead, Y right, Z up at the landing place, metres, the planet's middle at 0, 0, -160, its ground about
// 160 m from there. People are drawn into the same picture by three.js (see `people`), so grass hides feet and trees hide people.
import * as S from './shade.glsl.js';
export const SUN = [0.73881, -0.6049, 0.29706];
const LEVELS = 5, ROW = 340, NEAR = 0.08, FAR = 1400, SPARE = 680, CELL = 10;
const GALAXY = [[0.0444, 0.0369, 0.0907], [0.0282, 0.0133, 0.0541], [0.0415, 0.0395, 0.1049], [0.0215, 0.0107, 0.0412], [0.0265, 0.0245, 0.0674], [0.0147, 0.0078, 0.0309]]; // the sky's own light from six sides
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); };
const S1 = unit(cross(SUN, [0, 0, 1])), S2 = cross(S1, SUN), lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const UNIT = { tPieces: 0, tDraws: 1, tList: 2, tLamps: 3, tColour: 4, tGlow: 5, tSurface: 6, tEarth: 7, tTones: 8, tParts: 9, tArms: 10, sNear: 11, sFar: 12, sMoves: 13, tPicture: 14, tDepth: 16 };
const DATA = new URL('../../places/lull/', import.meta.url).href;

/** The light at a place, by how high the sun stands there (-1 to 1): the sun never moves, you do. */
export function hourAt(high) {
  const day = ramp(-0.3, 0.25, high);
  return {
    sun: mix([1, 0.6, 0.34], [1, 0.93, 0.8], ramp(-0.02, 0.45, high)).map((v) => v * lerp(2.8, 1.9, ramp(0.25, 0.8, high))),
    air: mix([0.018, 0.02, 0.05], [0.1, 0.16, 0.24], day), ground: mix([0.012, 0.014, 0.026], [0.08, 0.1, 0.045], day), sky: lerp(5.2, 2.6, day),
    deep: mix([0.004, 0.006, 0.016], [0.006, 0.022, 0.03], ramp(-0.2, 0.4, high)), haze: ramp(-0.4, 0, high), warm: 1 - ramp(0.5, 0.85, high), bright: lerp(1.45, 1, ramp(-0.22, 0.06, high)),
  };
}

// room in one long list, handed out in pieces
class Room {
  constructor(n) { this.free = [[0, n]]; }
  take(n) { for (const f of this.free) if (f[1] >= n) { const at = f[0]; f[0] += n; f[1] -= n; if (!f[1]) this.free.splice(this.free.indexOf(f), 1); return at; } return -1; }
  give(at, n) { if (!n) return; let i = 0; while (i < this.free.length && this.free[i][0] < at) ++i; this.free.splice(i, 0, [at, n]); for (let k = Math.max(0, i - 1); k < this.free.length - 1 && k <= i;) if (this.free[k][0] + this.free[k][1] === this.free[k + 1][0]) { this.free[k][1] += this.free[k + 1][1]; this.free.splice(k + 1, 1); } else ++k; }
}

export class Picture {
  /** gl: a WebGL 2 context (shared with three.js). quality: 0 light, 1 middle, 2 full. */
  constructor(gl, quality = 2) {
    this.gl = gl; this.quality = quality; this.still = false; this.time = 3; this.frame = 0; this.made = 0; this.steady = 0; this.rings = new Float32Array(32); this.feet = [0, 0, 0, 0]; this.stats = { tris: 0, pieces: 0, draws: 0 }; this.textures = {}; this.loose = []; this.dirty = new Set();
    gl.getExtension('EXT_color_buffer_float'); this.many = gl.getExtension('WEBGL_multi_draw'); gl.getExtension('KHR_parallel_shader_compile'); const m = !!this.many;
    this.p = {}; for (const [n, v, f] of [['piece', S.pieceV(m), S.pieceF], ['land', S.pieceV(m), S.landF], ['glass', S.pieceV(m), S.glassF], ['dark', S.darkV(m), S.darkF], ['water', S.waterV, S.waterF], ['sky', S.fullV, S.skyF], ['last', S.fullV, S.lastF]]) this.p[n] = this.#program(v, f);
    this.none = gl.createVertexArray();
  }
  #program(v, f) { const gl = this.gl, p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, t]) => { const o = gl.createShader(k); gl.shaderSource(o, t); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); return { p, s, u: null }; }
  #use(name) {
    const gl = this.gl, q = this.p[name];
    if (!q.u) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(`shader ${name} ${q.s.map((o) => gl.getShaderInfoLog(o)).join(' ')} ${gl.getProgramInfoLog(q.p)}`);
      q.u = {}; for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; ++i) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace('[0]', '')] = gl.getUniformLocation(q.p, a.name); }
      gl.useProgram(q.p); for (const t of Object.keys(UNIT)) if (q.u[t]) gl.uniform1i(q.u[t], UNIT[t]);
    }
    gl.useProgram(q.p); return q.u;
  }

  /** wide, high: real dots of the canvas; fine: the share of them that is drawn. */
  size(wide, high, fine = 1) { this.wide = wide; this.high = high; const W = Math.max(2, Math.round(wide * fine)), H = Math.max(2, Math.round(high * fine)); if (W !== this.W || H !== this.H) { this.W = W; this.H = H; this.#targets(); } }
  #targets() {
    const { gl, W, H } = this; for (const [f, o] of this.old ?? []) f.call(gl, o);
    const old = (this.old = []), keep = (f, o) => { old.push([f, o]); return o; }, many = Math.min(this.quality > 0 ? 4 : 2, gl.getParameter(gl.MAX_SAMPLES));
    const fb = () => keep(gl.deleteFramebuffer, gl.createFramebuffer()), rb = (kind) => { const r = keep(gl.deleteRenderbuffer, gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, kind, W, H); return r; };
    const tx = (kind, filter) => { const t = keep(gl.deleteTexture, this.#texture(kind, W, H)); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); return t; };
    this.ms = fb(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24));
    const one = () => { const d = tx(gl.DEPTH_COMPONENT24, gl.NEAREST), f = fb(), c = tx(gl.RGBA8, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return { f, c, d }; };
    this.a = one(); this.b = one(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  #texture(kind, w, h) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  #plain() { const gl = this.gl; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); }
  #bind(name, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D, t); }
  async #image(name) { const r = await fetch(`${DATA}${name}.png`); if (!r.ok) throw new Error(name); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), gl = this.gl, one = name === 'earth', t = this.#texture(one ? gl.R8 : gl.RGBA8, b.width, b.height); this.#plain(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); this.textures[name] = t; }

  /** Everything that has to be there before the first picture. land: what land.js read. says: how far it is, 0 to 1. */
  async load(land, says = () => {}) {
    const gl = this.gl, { place, rows, models, count } = land; this.land = land; this.models = models; this.data = rows; this.count = count;
    const parts = []; this.levels = models.map((l) => l[4]); this.levels.forEach((L, k) => L.forEach(([v, n], i) => { if (v >= 0 && (L.length === 1 || i >= 3)) parts.push([[k, i], v, n]); }));
    this.same = this.levels.map((L) => Array.from({ length: LEVELS }, (_, i) => { i = Math.min(i, L.length - 1); while (i < L.length - 1 && L[i][0] === -2) ++i; while (i > 0 && L[i][0] === -1) --i; while (i < L.length - 1 && L[i][0] === -2) ++i; return i; }));
    this.kind = models.map((m) => (m[0] === 'land' ? 1 : m[1].endsWith('_glass') ? 2 : 0));
    const vMost = [3e6, 4.5e6, 7e6][this.quality], iMost = [5.5e6, 8e6, 13e6][this.quality]; this.vRoom = new Room(vMost); this.iRoom = new Room(iMost); this.vBuf = gl.createBuffer(); this.iBuf = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vBuf); gl.bufferData(gl.ARRAY_BUFFER, 16 * vMost, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, 4 * iMost, gl.STATIC_DRAW);
    for (const i of [0, 1, 2, 3]) gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_SHORT, 16, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 16, 8); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 16, 11); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 12); gl.bindVertexArray(null);
    this.slots = models.map(() => new Array(LEVELS).fill(null)); this.works = [0, 1].map(() => { const w = new Worker(new URL('./unpack.js', import.meta.url)); w.onmessage = (e) => this.#came(e.data); return w; }); this.jobs = new Map(); this.job = 0; this.loading = new Set(); this.failed = new Map();
    // the steady pieces, and some spare rows for what comes and goes
    this.tall = Math.ceil((count + SPARE) / ROW); this.pieces = this.#texture(gl.RGBA32F, 6 * ROW, this.tall); this.#plain(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 6 * ROW, this.tall, gl.RGBA, gl.FLOAT, rows); this.spare = new Float32Array(24);
    const lamps = place.lamps.flat(), deep = Math.ceil(place.lamps.length / 512) || 1, all = new Float32Array(512 * 8 * deep); all.set(lamps); this.lamps = this.#texture(gl.RGBA32F, 1024, deep); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, deep, gl.RGBA, gl.FLOAT, all);
    this.passes = {}; for (const k of ['main', 'near', 'far']) this.passes[k] = { list: this.#texture(gl.R32UI, 1024, 96), draws: this.#texture(gl.RGBA32F, 1024, 24), sets: [] };
    const shade = (n) => { const t = this.#texture(gl.DEPTH_COMPONENT24, n, n); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, n, at: [1e9, 0, 0], made: -1, see: new Float32Array(16) }; };
    const big = this.quality ? 2048 : 1024; this.shadows = { near: shade(big), far: shade(big), moves: shade(1024) };
    this.#cells();
    const files = ['colour', 'glow', 'surface', 'tones', 'sky-parts', 'galaxy-arms', 'earth']; let n = 0; const whole = parts.length + files.length * 12;
    const images = Promise.all(files.map((a) => this.#image(a).then(() => says((n += 12) / whole))));
    const base = new Promise((ok, no) => { const id = ++this.job; this.jobs.set(id, { ok, no, each: () => says(++n / whole) }); this.works[0].postMessage({ id, url: `${DATA}base.bin`, parts }); });
    for (const k of new Set(place.water.map((w) => w[0]))) if (this.levels[k].length > 1 && this.same[k][0] < 3) this.#fetch(k, this.same[k][0]);
    await Promise.all([images, base]);
  }

  // ---- the models: the coarse levels are always there, the finer ones of what is near come as you walk -------------------------
  #came({ id, what, c, f, done, failed }) {
    const j = this.jobs.get(id); if (!j) return; if (failed) { this.jobs.delete(id); j.no(new Error(failed)); return; } if (done) { this.jobs.delete(id); j.ok(); return; }
    const gl = this.gl, [k, i] = what, v = c.length / 16, n = f.length;
    if (v) {
      let at = -1, to = -1; for (let t = 0; t < 400; ++t) { at = this.vRoom.take(v); to = at < 0 ? -1 : this.iRoom.take(n); if (to >= 0) break; if (at >= 0) this.vRoom.give(at, v); if (!this.#drops()) { at = -1; break; } } if (at < 0 || to < 0) { j.each?.(); return; }
      for (let a = 0; a < n; ++a) f[a] += at; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 16 * at, c); gl.bindVertexArray(this.vao); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 4 * to, f); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); this.touched = true;
      this.slots[k][i] = { at, v, to, n, used: this.frame, stays: this.levels[k].length === 1 || i >= 3 };
    } else this.slots[k][i] = { at: 0, v: 0, to: 0, n: 0, used: 0, stays: true };
    ++this.made; j.each?.();
  }
  #drops() { let old = null, who = 0, l = 0; this.slots.forEach((s, k) => s.forEach((q, i) => { if (q && !q.stays && q.used < this.frame - 20 && (!old || q.used < old.used)) { old = q; who = k; l = i; } })); if (!old) return false; this.vRoom.give(old.at, old.v); this.iRoom.give(old.to, old.n); this.slots[who][l] = null; return true; }
  #fetch(k, l) { const key = k * LEVELS + l, id = ++this.job, [v, n] = this.levels[k][l]; if (!v) { this.slots[k][l] = { at: 0, v: 0, to: 0, n: 0, used: 0, stays: true }; return; } this.loading.add(key); const end = (bad) => { this.loading.delete(key); if (bad || !this.slots[k][l]) this.failed.set(key, this.frame + 600); }; this.jobs.set(id, { ok: () => end(false), no: () => end(true) }); this.works[id & 1].postMessage({ id, url: `${DATA}near/${k}-${l}.bin`, parts: [[[k, l], v, n]] }); }
  #wants(want) { if (this.loading.size > 11) return; const best = [...want].sort((a, b) => b[1] - a[1]); for (const [key] of best) { if (this.loading.size > 11) break; if (this.loading.has(key) || (this.failed.get(key) ?? 0) > this.frame) continue; this.#fetch(Math.floor(key / LEVELS), key % LEVELS); } }
  get waits() { return this.loading.size; }

  // ---- what is in view ------------------------------------------------------------------------------------------------------------
  #cells() {
    const { count: n, data: d, models } = this, { model } = this.land, half = models.map((m) => Math.hypot(...[0, 1, 2].map((i) => Math.max(Math.abs(m[3][i]), Math.abs(m[3][i + 3]))))), big = (this.big = new Float32Array(n + SPARE)), by = new Map();
    for (let i = 0; i < n; ++i) { const o = 24 * i; big[i] = half[model[i]] * Math.max(d[o + 8], d[o + 9], d[o + 10]) + 0.1; const key = big[i] > 24 ? `b${i}` : `${Math.floor(d[o] / CELL)},${Math.floor(d[o + 1] / CELL)},${Math.floor(d[o + 2] / CELL)}`; let c = by.get(key); if (!c) by.set(key, (c = [])); c.push(i); }
    this.cells = [...by.values()].map((list) => { const c = [0, 0, 0]; for (const i of list) for (let a = 0; a < 3; ++a) c[a] += d[24 * i + a] / list.length; let r = 0; for (const i of list) r = Math.max(r, Math.hypot(d[24 * i] - c[0], d[24 * i + 1] - c[1], d[24 * i + 2] - c[2]) + big[i]); return { c, r, list: Uint32Array.from(list) }; });
    const K = models.length * LEVELS; this.counts = new Uint32Array(K); this.starts = new Uint32Array(K); this.picked = new Uint32Array(1024 * 96); this.keys = new Uint16Array(1024 * 96); this.listed = new Uint32Array(1024 * 96);
    this.half = half; this.steps = models.map((m) => m[5]); this.ends = models.map((m) => m[6]); this.home = this.land.model;
  }
  /** Chooses the pieces of one pass. sees(x, y, z, r) says whether a ball is in view; fine makes far things coarser sooner; least: no finer than this. */
  #pick(pass, eye, sees, fine, least) {
    const { data: d, big, counts, picked, keys, steps, ends, same, slots, home } = this, most = picked.length, [ex, ey, ez] = eye, er = Math.hypot(ex, ey, ez + 160), low = 155.5, dip = Math.acos(Math.min(1, low / er)), want = new Map(), main = pass === 'main'; counts.fill(0); let n = 0;
    const take = (i, k) => { const o = 24 * i, x = d[o], y = d[o + 1], z = d[o + 2], r = big[i]; if (!(r > 0.1) || !sees(x, y, z, r)) return; const D = Math.hypot(x - ex, y - ey, z - ez); if (D > ends[k]) return; const s = D / (d[o + 8] * fine), T = steps[k]; let l = s < T[0] ? 0 : s < T[1] ? 1 : s < T[2] ? 2 : s < T[3] ? 3 : 4; if (l < least) l = least; l = same[k][l];
      if (!slots[k][l]) { if (main) { const key = k * LEVELS + l, v = r / (D + 0.5); if (!(want.get(key) > v)) want.set(key, v); } let m = l; while (m < LEVELS && !slots[k][same[k][m]]) ++m; if (m < LEVELS) l = same[k][m]; else return; }
      if (n < most) { const key = k * LEVELS + l; picked[n] = i; keys[n++] = key; counts[key]++; } };
    for (const c of this.cells) {
      const [x, y, z] = c.c; if (!sees(x, y, z, c.r)) continue;
      if (c.r < 60) { const cr = Math.hypot(x, y, z + 160), a = Math.acos(Math.max(-1, Math.min(1, (x * ex + y * ey + (z + 160) * (ez + 160)) / (cr * er)))); if (a > dip + Math.acos(Math.min(1, low / (cr + c.r))) + c.r / cr) continue; }
      const L = c.list; for (let j = 0; j < L.length; ++j) take(L[j], home[L[j]]);
    }
    for (let j = 0; j < this.loose.length; ++j) { const q = this.loose[j]; if (q.on) take(this.count + j, q.k); }
    let at = 0; for (let k = 0; k < counts.length; ++k) { this.starts[k] = at; at += counts[k]; } const to = this.starts.slice(); for (let i = 0; i < n; ++i) this.listed[to[keys[i]]++] = picked[i];
    this.#chosen(pass, n); if (main) this.#wants(want);
  }
  #chosen(pass, whole) {
    const gl = this.gl, q = this.passes[pass], { counts, starts } = this, sets = [[], [], []]; for (let key = 0; key < counts.length; ++key) if (counts[key]) sets[this.kind[Math.floor(key / LEVELS)]].push(key);
    const data = new Float32Array(8 * 1024 * 12); let n = 0, tris = 0;
    q.sets = sets.map((set) => { const at = n, c = [], o = [], w = []; for (const key of set) { const k = Math.floor(key / LEVELS), l = key % LEVELS, t = this.slots[k][l]; if (!t.n || n >= 12288) continue; t.used = this.frame; const L = this.levels[k][l]; data.set([L[2], L[3], L[4], L[5], starts[key], 0, 0, 0], 8 * n++); c.push(t.n); o.push(4 * t.to); w.push(counts[key]); tris += (t.n / 3) * counts[key]; } return { at, n: c.length, c: new Int32Array(c), o: new Int32Array(o), w: new Int32Array(w) }; });
    gl.activeTexture(gl.TEXTURE0 + 15); if (n) { gl.bindTexture(gl.TEXTURE_2D, q.draws); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, Math.min(24, Math.ceil((2 * n) / 1024)), gl.RGBA, gl.FLOAT, data); } if (whole) { gl.bindTexture(gl.TEXTURE_2D, q.list); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, Math.ceil(whole / 1024), gl.RED_INTEGER, gl.UNSIGNED_INT, this.listed); }
    if (pass === 'main') this.stats = { tris, pieces: whole, draws: n };
  }
  #many(pass, set, u) { const gl = this.gl, q = this.passes[pass], s = q.sets[set]; if (!s?.n) return; this.#bind('tList', q.list); this.#bind('tDraws', q.draws); gl.bindVertexArray(this.vao); if (this.many) { gl.uniform1i(u.uStep, s.at); this.many.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, s.c, 0, gl.UNSIGNED_INT, s.o, 0, s.w, 0, s.n); } else for (let i = 0; i < s.n; ++i) { gl.uniform1i(u.uStep, s.at + i); gl.drawElementsInstanced(gl.TRIANGLES, s.c[i], gl.UNSIGNED_INT, s.o[i], s.w[i]); } }

  // ---- things that move: a steady piece that swings, and loose ones that come and go ------------------------------------------------
  /** A handle on a steady piece: { at, turn, size } as they stood, and set({ at, turn, size }) to move it. */
  piece(i) { const o = 24 * i, d = this.data, first = { at: [...d.subarray(o, o + 3)], turn: [...d.subarray(o + 4, o + 8)], size: [...d.subarray(o + 8, o + 11)] }; return { ...first, set: ({ at, turn, size }) => { if (at) d.set(at, o); if (turn) d.set(turn, o + 4); if (size) { d.set(size, o + 8); this.big[i] = this.half[this.home[i]] * Math.max(...size) + (Math.max(...size) > 0 ? 0.1 : 0); } this.dirty.add(i); } }; }
  /** One loose piece of a model, by its number. Null when all of them are out. flags 16: it glows. */
  one(k, { at, turn = [0, 0, 0, 1], size = 1, flags = 16 }) {
    let j = this.loose.findIndex((q) => !q.on); if (j < 0) { if (this.loose.length >= SPARE) return null; j = this.loose.push({}) - 1; } const i = this.count + j, o = 24 * i, d = this.data, q = (this.loose[j] = { k, on: true });
    d.fill(0, o, o + 24); d.fill(-1, o + 16, o + 24); d[o + 3] = flags; d[o + 11] = 0.5; q.size = (s) => { d[o + 8] = d[o + 9] = d[o + 10] = s; this.big[i] = this.half[k] * s + 0.11; this.dirty.add(i); }; q.at = (p) => { d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; this.dirty.add(i); }; q.turn = (t) => { d.set(t, o + 4); this.dirty.add(i); }; q.gone = () => { q.on = false; }; q.at(at); q.turn(turn); q.size(size); return q;
  }
  #writes() { if (!this.dirty.size) return; const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, this.pieces); for (const i of this.dirty) gl.texSubImage2D(gl.TEXTURE_2D, 0, 6 * (i % ROW), Math.floor(i / ROW), 6, 1, gl.RGBA, gl.FLOAT, this.data.subarray(24 * i, 24 * i + 24)); this.dirty.clear(); }
  /** A ring runs over the water from here. */
  ripple(at, loud = 1) { this.turnOf = ((this.turnOf ?? 0) + 1) % 8; this.rings.set([...at, Math.floor(loud * 10) + 0.0001], 4 * this.turnOf); }

  // ---- light and shadow -----------------------------------------------------------------------------------------------------------
  #light(u) {
    const gl = this.gl, h = this.hour; gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uT, this.time); gl.uniform3fv(u.uSun, h.sun); gl.uniform3fv(u.uAir, h.air); gl.uniform3fv(u.uGround, h.ground); gl.uniform1f(u.uSky, h.sky); gl.uniform1f(u.uBright, h.bright); gl.uniform1f(u.uWarm, h.warm); gl.uniform3f(u.uHazeCool, 0.012 * h.haze, 0.04 * h.haze, 0.058 * h.haze); gl.uniform3f(u.uHazeWarm, 0.22 * h.haze, 0.105 * h.haze, 0.05 * h.haze);
    gl.uniformMatrix4fv(u.uNear, false, this.shadows.near.see); gl.uniformMatrix4fv(u.uFar, false, this.shadows.far.see); gl.uniformMatrix4fv(u.uMoves, false, this.shadows.moves.see); gl.uniform3fv(u.uGalaxy, this.galaxy ??= new Float32Array(GALAXY.flat())); gl.uniform4fv(u.uFeet, this.feet); gl.uniform1f(u.uZoom, this.H / 2 / this.tanY); gl.uniform4fv(u.uUp, this.up);
  }
  #look(k, at, half) { const s = this.shadows[k], step = (2 * half) / s.n, a = Math.round(dot(S1, at) / step) * step, b = Math.round(dot(S2, at) / step) * step, c = dot(SUN, at), D = k === 'far' ? 260 : 130; s.at = [...at]; for (let i = 0; i < 3; ++i) { s.see[4 * i] = S1[i] / half; s.see[4 * i + 1] = S2[i] / half; s.see[4 * i + 2] = -SUN[i] / D; s.see[4 * i + 3] = 0; } s.see[12] = -a / half; s.see[13] = -b / half; s.see[14] = c / D; s.see[15] = 1; return { s, a, b, c, D }; }
  #shadow(k, at, half, fine, least) {
    const gl = this.gl, { s, a, b, c, D } = this.#look(k, at, half); this.#pick(k, at, (x, y, z, r) => Math.abs(S1[0] * x + S1[1] * y + S1[2] * z - a) < half + r && Math.abs(S2[0] * x + S2[1] * y + S2[2] * z - b) < half + r && Math.abs(SUN[0] * x + SUN[1] * y + SUN[2] * z - c) < D + r, fine, least);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.n, s.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); const u = this.#use('dark'); gl.uniformMatrix4fv(u.uSee, false, s.see); gl.uniform1f(u.uT, this.time); gl.uniform3fv(u.uEye, this.eye); gl.uniform4fv(u.uFeet, this.feet); this.#many(k, 0, u); if (k === 'far') this.#many(k, 1, u); gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /**
   * One picture. view: { eye, ahead, side, top (Lull's axes), fov (upright, degrees) }; feet: who bends the grass.
   * people: { shade(shadow), draw(framebuffer, width, height) }, called in between so three.js can put people in.
   */
  draw(dt, view, feet, people) {
    const gl = this.gl; ++this.frame; if (!this.still) this.time = (this.time + dt) % 3600; for (let i = 3; i < 32; i += 4) if (this.rings[i] > 0) { const l = Math.floor(this.rings[i]), age = this.rings[i] - l + dt / 10; this.rings[i] = age >= 0.34 ? 0 : l + age; }
    const { eye, ahead: F, side: R, top: U } = view, tanY = (this.tanY = Math.tan((view.fov * Math.PI) / 360)), tanX = tanY * (this.wide / this.high), see = (this.see ??= new Float32Array(16)), za = (FAR + NEAR) / (FAR - NEAR), zb = (-2 * FAR * NEAR) / (FAR - NEAR); this.eye = eye; if (feet) for (let i = 0; i < 3; ++i) this.feet[i] = feet[i];
    const ox = view.shift?.[0] ?? 0, oy = view.shift?.[1] ?? 0; // (the picture moved over, so that a card covers nothing)
    for (let i = 0; i < 3; ++i) { see[4 * i] = R[i] / tanX - ox * F[i]; see[4 * i + 1] = U[i] / tanY - oy * F[i]; see[4 * i + 2] = F[i] * za; see[4 * i + 3] = F[i]; } const fe = dot(F, eye); see[12] = -dot(R, eye) / tanX + ox * fe; see[13] = -dot(U, eye) / tanY + oy * fe; see[14] = -fe * za + zb; see[15] = -fe;
    const mid = [eye[0], eye[1], eye[2] + 160], high = Math.hypot(...mid), up = unit(mid); this.up = [...up, high - 160]; this.hour = hourAt(dot(up, SUN));
    gl.bindVertexArray(null); this.#plain(); this.#writes(); const T = this.textures; for (const [n, t] of [['tPieces', this.pieces], ['tLamps', this.lamps], ['tColour', T.colour], ['tGlow', T.glow], ['tSurface', T.surface], ['tEarth', T.earth], ['tTones', T.tones], ['tParts', T['sky-parts']], ['tArms', T['galaxy-arms']], ['sNear', null], ['sFar', null], ['sMoves', null], ['tPicture', null], ['tDepth', null]]) this.#bind(n, t);
    for (let i = 0; i < 20; ++i) gl.bindSampler(i, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.clearDepth(1);
    const Q = this.shadows, far_ = (s, d) => Math.hypot(...s.at.map((q, i) => q - eye[i])) > d, old = this.frame - (this.shadowed ?? -99);
    if (far_(Q.near, 7) || (this.made !== Q.near.made && old > 20)) { Q.near.made = this.made; this.#shadow('near', eye, 30, 0.7, 1); this.shadowed = this.frame; } else if (far_(Q.far, 22) || (this.made !== Q.far.made && old > 90)) { Q.far.made = this.made; this.#shadow('far', eye, 125, 0.5, 2); this.shadowed = this.frame; }
    // people's own shadows
    this.#look('moves', feet ?? eye, 20); gl.bindFramebuffer(gl.FRAMEBUFFER, Q.moves.f); gl.viewport(0, 0, Q.moves.n, Q.moves.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // what stands in view: the four sides of the picture, leaning in from the eye
    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sy]) => { const lean = sx ? tanX * (1 + sx * ox) : tanY * (1 + sy * oy), A = sx ? R : U, s = sx || sy, n = unit(F.map((f, i) => f * lean - s * A[i])); return [...n, -dot(n, eye)]; });
    const inView = (x, y, z, r) => { for (const s of sides) if (s[0] * x + s[1] * y + s[2] * z + s[3] < -r) return false; return F[0] * x + F[1] * y + F[2] * z - fe > -r; };
    this.#pick('main', eye, inView, [0.6, 0.8, 1][this.quality] * (0.9 / Math.max(tanY, 0.2)) ** 0.5, 0);
    gl.bindVertexArray(null); people?.shade(Q.moves); const whole = [['tPieces', this.pieces], ['tLamps', this.lamps], ['tColour', T.colour], ['tGlow', T.glow], ['tSurface', T.surface], ['tEarth', T.earth], ['tTones', T.tones], ['tParts', T['sky-parts']], ['tArms', T['galaxy-arms']], ['sNear', Q.near.t], ['sFar', Q.far.t], ['sMoves', Q.moves.t]]; this.#again(...whole);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0.02, 0.02, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const [n, set] of [['piece', 0], ['land', 1]]) { const u = this.#use(n); gl.uniformMatrix4fv(u.uSee, false, see); this.#light(u); this.#many('main', set, u); }
    { const u = this.#use('sky'); this.#light(u); gl.uniform1f(u.uDeep, 1); gl.uniform3fv(u.uAhead, F.map((f, i) => f + R[i] * tanX * ox + U[i] * tanY * oy)); gl.uniform3fv(u.uSide, R.map((q) => q * tanX)); gl.uniform3fv(u.uTop, U.map((q) => q * tanY)); gl.bindVertexArray(this.none); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
    if (people) { gl.bindVertexArray(null); people.draw(this.ms, this.W, this.H); this.#again(...whole); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.W, this.H); }
    { const u = this.#use('glass'); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniformMatrix4fv(u.uSee, false, see); this.#light(u); this.#many('main', 2, u); gl.disable(gl.BLEND); gl.depthMask(true); }
    const all = [0, 0, this.W, this.H, 0, 0, this.W, this.H]; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); for (const t of [this.a, this.b]) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.f); gl.blitFramebuffer(...all, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); } gl.bindFramebuffer(gl.FRAMEBUFFER, this.b.f);
    { const u = this.#use('water'); this.#bind('tPicture', this.a.c); this.#bind('tDepth', this.a.d); gl.uniformMatrix4fv(u.uSee, false, see); this.#light(u); gl.uniform2f(u.uPlanes, NEAR, FAR); gl.uniform3fv(u.uDeepC, this.hour.deep); gl.uniform4fv(u.uRings, this.rings); gl.bindVertexArray(this.vao);
      for (const w of this.land.place.water) { const k = w[0], l = this.same[k][0], t = this.slots[k][l], L = this.levels[k][l]; if (!t?.n || !inView(w[1], w[2], w[3], this.half[k])) continue; gl.uniform4f(u.uLo, L[2], L[3], L[4], L[5]); gl.uniform3f(u.uAt, w[1], w[2], w[3] + (this.tide ?? 0) * (w === this.land.lake ? 1 : 0)); gl.uniform4f(u.uTurn, w[4], w[5], w[6], w[7]); gl.drawElements(gl.TRIANGLES, t.n, gl.UNSIGNED_INT, 4 * t.to); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.wide, this.high); gl.disable(gl.DEPTH_TEST); { const u = this.#use('last'); this.#bind('tPicture', this.b.c); gl.uniform1f(u.uDeep, 0); gl.uniform2f(u.uDot, 1 / this.W, 1 / this.H); gl.uniform1f(u.uSharp, 0.7); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); } this.#bind('tPicture', null); this.#bind('tDepth', null); gl.bindVertexArray(null);
  }
  #again(...list) { const gl = this.gl; gl.bindVertexArray(null); for (const [n, t] of list) this.#bind(n, t); for (let i = 0; i < 20; ++i) gl.bindSampler(i, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); }
}
