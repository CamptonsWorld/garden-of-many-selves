// The Garden's small places: paint, plants, stones, made things and the brush finish they share. Everything is
// drawn from a seed in the page (no model or texture files), after Flint Engine's world rules: see
// world/places/PLACES.md. Metres, y up.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries, mergeVertices } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';

export { mergeGeometries, mergeVertices };
export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  let s = (seed * 16807 + 11) % 2147483647;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  r.in = (a, b) => a + (b - a) * r();
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}
const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
/** Smooth value noise, 0 to 1. */
export function noise(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = ease(x - xi), v = ease(y - yi), w = ease(z - zi);
  const f = (a, b, c) => hash(xi + a, yi + b, zi + c);
  return lerp(
    lerp(lerp(f(0, 0, 0), f(1, 0, 0), u), lerp(f(0, 1, 0), f(1, 1, 0), u), v),
    lerp(lerp(f(0, 0, 1), f(1, 0, 1), u), lerp(f(0, 1, 1), f(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z = 0) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

// ---- shared clock: the wind and every moving paint read it -----------------------------------------------------
export const time = { value: 0 };
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('calm');

// ---- light through leaves -----------------------------------------------------------------------------------------
/**
 * The leaves overhead: the great light of a place reaches the ground through them, in soft pools that move as the boughs do.
 * x: how deep their shade is (0: open sky), y: metres across the light's own picture, z: the clock, w: how much light gets by.
 * It is worked out in every lit paint at once, so whatever stands in the wood is dappled together.
 */
export const overhead = { x: 0, y: 16, get z() { return time.value; }, w: 0.5 };
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (THREE.ShaderLib[k]) THREE.ShaderLib[k].uniforms.gardenLeaves = { value: overhead };
THREE.ShaderChunk.shadowmap_pars_fragment = /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform vec4 gardenLeaves;
  float leafHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float leafNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(leafHash(i), leafHash(i + vec2(1.0, 0.0)), f.x), mix(leafHash(i + vec2(0.0, 1.0)), leafHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float throughLeaves(vec2 at) {
    if (gardenLeaves.x <= 0.0) return 1.0;
    vec2 p = (at - 0.5) * gardenLeaves.y; float t = gardenLeaves.z;
    p += 0.07 * vec2(sin(t * 0.6 + p.y * 1.3), cos(t * 0.47 + p.x * 1.1));
    float light = leafNoise(p * 0.62 + 17.0) * 0.5 + leafNoise(p * 2.7 + 40.0) * 0.36 + leafNoise(p * 6.3 + 71.0) * 0.14;
    return mix(1.0, 0.1 + 1.4 * smoothstep(-0.1, 0.1, light - 1.0 + gardenLeaves.w), gardenLeaves.x);
  }
#endif
` + THREE.ShaderChunk.shadowmap_pars_fragment;
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) * throughLeaves( vDirectionalShadowCoord[ i ].xy ) : 1.0;');

// (a colour painted on the corners is read inside the triangle, not beyond its edge, where a small one runs below black and leaves a speck)
for (const k of ['color_pars_vertex', 'color_pars_fragment']) THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace('varying', 'centroid varying');

// ---- metal --------------------------------------------------------------------------------------------------------
// (there is no room around for metal to mirror, so brass and bronze carry the bands of light and dark a painter gives them)
THREE.ShaderChunk.opaque_fragment = /* glsl */ `
#ifdef STANDARD
  if (metalnessFactor > 0.3) {
    vec3 gleam = reflect(-normalize(vViewPosition), normal);
    float band = smoothstep(-0.25, 0.3, gleam.y) * (1.0 - 0.7 * smoothstep(0.42, 0.78, gleam.y)) + 0.35 * smoothstep(0.55, 0.9, abs(gleam.x));
    outgoingLight *= mix(1.0, 0.42 + 1.35 * band, smoothstep(0.3, 0.45, metalnessFactor));
  }
#endif
` + THREE.ShaderChunk.opaque_fragment;

// ---- painted textures -------------------------------------------------------------------------------------------
export function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
/** Lays `n` brush strokes over a canvas, wrapping at the edges so the paint tiles. */
export function strokes(g, w, h, r, n, colours, { len = [20, 60], wide = [2, 8], angle = 0, spread = 0.3, alpha = [0.08, 0.35] } = {}) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = angle + (r() - 0.5) * 2 * spread, l = r.in(...len);
    g.globalAlpha = r.in(...alpha);
    g.strokeStyle = r.pick(colours);
    g.lineWidth = r.in(...wide);
    const dx = Math.cos(a) * l, dy = Math.sin(a) * l, b = (r() - 0.5) * l * 0.2;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const x0 = Math.min(x, x + dx) + ox, x1 = Math.max(x, x + dx) + ox, y0 = Math.min(y, y + dy) + oy, y1 = Math.max(y, y + dy) + oy;
      if (x1 < -20 || x0 > w + 20 || y1 < -20 || y0 > h + 20) continue;
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + dx / 2 + b, y + oy + dy / 2 + b, x + ox + dx, y + oy + dy);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}
export const paints = {
  wood(seed = 1, base = '#6a4326', colours = ['#3c2413', '#4d2f1a', '#8a5c35', '#a87444', '#2b190d', '#7a4d2b']) {
    return canvasTexture(256, 512, (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 700, colours, { len: [60, 220], wide: [1, 6], angle: Math.PI / 2, spread: 0.05 });
      strokes(g, w, h, r, 120, ['#1d1008'], { len: [40, 160], wide: [0.6, 1.6], angle: Math.PI / 2, spread: 0.04, alpha: [0.3, 0.7] });
      for (let i = 0; i < 4; i++) {
        const x = r() * w, y = r() * h;
        for (let k = 5; k > 0; k--) {
          g.globalAlpha = 0.35;
          g.strokeStyle = k % 2 ? '#2b190d' : '#8a5c35';
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(x, y, k * 2.4, k * 5, 0, 0, TAU);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
  /** Bark in long uneven plates, each lit along one side with a dark cleft at the other, and lichen here and there. */
  bark(seed = 2) {
    return canvasTexture(256, 512, (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = '#5d4833';
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 420, ['#3a2b1e', '#7a6146', '#927657', '#4b3927', '#5f6238'], { len: [40, 130], wide: [3, 11], angle: Math.PI / 2, spread: 0.16, alpha: [0.15, 0.5] });
      g.lineCap = 'round';
      for (let i = 0; i < 86; i++) {
        const x = r() * w, y = r() * h, l = r.in(44, 140), t = r.in(6, 15), bow = r.in(-8, 8), wood = r.pick(['#6e553c', '#7d6246', '#604a34', '#85694a']);
        for (const ox of [-w, 0, w]) for (const oy of [-h, 0]) {
          if (x + ox < -20 || x + ox > w + 20 || y + oy + l < 0) continue;
          const plate = (dx, wide, colour, alpha) => { g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.moveTo(x + ox + dx, y + oy); g.quadraticCurveTo(x + ox + dx + bow, y + oy + l / 2, x + ox + dx + bow * 0.2, y + oy + l); g.stroke(); };
          plate(t * 0.62, t * 0.42, '#1c130b', 0.7); plate(0, t, wood, 0.55); plate(-t * 0.26, t * 0.36, '#a38560', 0.5); plate(-t * 0.42, 1.3, '#d2b688', 0.5);
        }
      }
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = r.in(4, 13); for (let k = 0; k < 12; k++) { const a = r() * TAU, d = s * Math.sqrt(r()); g.globalAlpha = r.in(0.1, 0.34); g.fillStyle = r.pick(['#b7bb98', '#9fa87c', '#cfcdb2']); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.4, r.in(1.2, 3.6), r.in(1, 3), a, 0, TAU); g.fill(); } }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
  /** Old bark, as the map paints the great Tree: long ropes of warm wood side by side, dark in the clefts between. */
  gnarl(seed = 8, tones = { deep: '#24160d', low: '#4d3120', mid: '#7a5233', high: '#a8784a', rim: '#d0a068' }) {
    return canvasTexture(256, 512, (g, w, h) => {
      const r = rng(seed), wave = (y, k) => 6 * Math.sin((y / h) * TAU + k) + 1.3 * Math.sin((y / h) * TAU * 3 + k * 2.3), ropes = 9, step = w / ropes;
      g.fillStyle = tones.low; g.fillRect(0, 0, w, h); g.lineCap = 'round';
      const line = (x, k, wide, colour, alpha) => { g.strokeStyle = colour; g.lineWidth = wide; g.globalAlpha = alpha; for (const o of [-w, 0, w]) { g.beginPath(); for (let y = -8; y <= h + 8; y += 8) g.lineTo(x + o + wave(y, k), y); g.stroke(); } };
      for (let i = 0; i < ropes; i++) {
        // each rope: shade at its sides, wood across it, one lit rim
        const x = (i + 0.5) * step, k = Math.sin((i / ropes) * TAU) * 1.1;
        line(x, k, step * 0.96, tones.mid, 0.55); line(x - step * 0.12, k, step * 0.5, tones.high, 0.42); line(x - step * 0.24, k, step * 0.13, tones.rim, 0.5); line(x + step * 0.5, k, step * 0.24, tones.deep, 0.85);
        for (let q = 0; q < 5; q++) line(x + r.in(-0.4, 0.4) * step, k + r.in(-0.05, 0.05), r.in(0.7, 1.8), r() < 0.5 ? tones.deep : tones.rim, r.in(0.14, 0.4));
      }
      g.globalAlpha = 1;
      strokes(g, w, h, r, 260, [tones.deep, tones.high, tones.low, '#5d5a33'], { len: [14, 60], wide: [1, 4], angle: Math.PI / 2, spread: 0.16, alpha: [0.12, 0.4] });
    }, { repeat: [1, 1] });
  },
  /** Old worked stone: stains, pits, hair cracks with one lit edge, and rosettes of lichen. */
  stone(seed = 3, base = '#b5aa9a', colours = ['#968b7c', '#c9bda9', '#ddd0b9', '#857b6e', '#a59b88', '#b4a9b8']) {
    return canvasTexture(512, 512, (g, w, h) => {
      const r = rng(seed), round = (x, y, s, draw) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -s && x + ox < w + s && y + oy > -s && y + oy < h + s) { g.save(); g.translate(x + ox, y + oy); draw(); g.restore(); } };
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 900, colours, { len: [10, 70], wide: [4, 18], angle: 0.4, spread: 1.4, alpha: [0.08, 0.3] });
      for (let i = 0; i < 34; i++) { const x = r() * w, y = r() * h, s = r.in(30, 95), dark = r() < 0.58, a = r.in(0.12, 0.34); round(x, y, s, () => { const f = g.createRadialGradient(0, 0, 0, 0, 0, s), c = dark ? '78,66,54' : '244,232,208'; f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(0.6, `rgba(${c},${a * 0.6})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(-s, -s, s * 2, s * 2); }); }
      for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = r.in(0.9, 3.2); round(x, y, 5, () => { g.globalAlpha = 0.5; g.fillStyle = '#5a4e42'; g.beginPath(); g.ellipse(0, 0, s, s * 0.8, 0, 0, TAU); g.fill(); g.globalAlpha = 0.45; g.fillStyle = '#fbf1dc'; g.beginPath(); g.ellipse(0.8, s * 0.8 + 0.6, s * 0.8, s * 0.35, 0, 0, TAU); g.fill(); }); }
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < 11; i++) {
        let x = r() * w, y = r() * h, a = r() * TAU; const pts = [[0, 0]], n = Math.floor(r.in(5, 13)); let u = 0, v = 0;
        for (let k = 0; k < n; k++) { a += r.in(-0.75, 0.75); u += Math.cos(a) * r.in(9, 26); v += Math.sin(a) * r.in(9, 26); pts.push([u, v]); }
        const line = (dx, dy, colour, wide, alpha) => round(x, y, 330, () => { g.globalAlpha = alpha; g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); pts.forEach(([p, q], k) => (k ? g.lineTo(p + dx, q + dy) : g.moveTo(p + dx, q + dy))); g.stroke(); });
        line(1.3, 1.6, '#fff3da', 1.4, 0.4); line(0, 0, '#3d332a', r.in(1.1, 2.4), 0.66);
      }
      for (let i = 0; i < 24; i++) { const x = r() * w, y = r() * h, s = r.in(7, 24), tone = r.pick([['#d5d6b4', '#bcc39a'], ['#d8bd6c', '#c39f4a'], ['#c8cbb8', '#a8b08e']]); for (let k = 0; k < 20; k++) { const a = r() * TAU, d = s * (0.45 + 0.55 * r()), t = r.in(1.2, 4.2), al = r.in(0.18, 0.5); round(x + Math.cos(a) * d, y + Math.sin(a) * d, 6, () => { g.globalAlpha = al; g.fillStyle = tone[k % 2]; g.beginPath(); g.ellipse(0, 0, t, t * 0.75, a, 0, TAU); g.fill(); }); } }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
  /** Living rock, as the map paints it: many-sided faces, each its own grey, dark cracks between them and one lit rim. */
  rock(seed = 6, tones = ['#a69e94', '#b4aca0', '#958f89', '#bfb6a8', '#9c989a', '#a9a296', '#8b8683']) {
    return canvasTexture(512, 512, (g, w, h) => {
      const r = rng(seed), S = 256, n = 5, step = S / n, at = [], small = document.createElement('canvas'), d = new ImageData(S, S), px = new Uint32Array(d.data.buffer), T = TAU / S, [s1, s2, s3, s4] = [r() * 6, r() * 6, r() * 6, r() * 6];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = new THREE.Color(r.pick(tones)).convertLinearToSRGB(); at.push({ x: (i + 0.5 + r.in(-0.36, 0.36)) * step, y: (j + 0.5 + r.in(-0.36, 0.36)) * step, c: [c.r, c.g, c.b].map((v) => v * 255), u: r.in(-0.5, 0.5), v: r.in(-0.5, 0.5) }); }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        // (the cracks wander: the spot asked about is moved a little first, in waves that meet at the picture's edges)
        const u = x + 5 * Math.sin((2 * y + x) * T + s1) + 2.4 * Math.sin((5 * y - 3 * x) * T + s2) + 1.2 * Math.sin((13 * y + 9 * x) * T + s3), v = y + 5 * Math.sin((2 * x - y) * T + s4) + 2.4 * Math.sin((5 * x + 3 * y) * T + s1) + 1.2 * Math.sin((12 * x - 10 * y) * T + s2), ci = Math.floor(u / step), cj = Math.floor(v / step);
        let a = 1e9, b = 1e9, id = at[0], ax = 0, ay = 0;
        for (let q = -1; q <= 1; q++) for (let k = -1; k <= 1; k++) {
          const s = at[((cj + q + 2 * n) % n) * n + ((ci + k + 2 * n) % n)];
          let dx = u - s.x, dy = v - s.y;
          if (dx > S / 2) dx -= S; else if (dx < -S / 2) dx += S;
          if (dy > S / 2) dy -= S; else if (dy < -S / 2) dy += S;
          const l = dx * dx + dy * dy;
          if (l < a) { b = a; a = l; id = s; ax = dx; ay = dy; } else if (l < b) b = l;
        }
        // (a crack opens here and closes there: only some of the edges between two faces are split)
        const edge = Math.sqrt(b) - Math.sqrt(a), open = ease((0.5 + 0.3 * Math.sin((2 * x + y) * T + s3) + 0.3 * Math.sin((3 * y - 2 * x) * T + s1) + 0.24 * Math.sin((7 * x + 4 * y) * T + s2) - 0.42) * 3.2), crack = (1 - ease(edge / 2.6)) * open, rim = ease((10 - edge) / 9) * (ay + ax * 0.4 < 0 ? 1 : -0.7), k = (1 + ((ax * id.u + ay * id.v) / step) * 0.46) * (1 + rim * 0.12) * (1 - crack * 0.46);
        px[y * S + x] = 0xff000000 | (Math.min(255, id.c[2] * k * (1 + crack * 0.06)) << 16) | (Math.min(255, id.c[1] * k) << 8) | Math.min(255, id.c[0] * k);
      }
      small.width = small.height = S; small.getContext('2d').putImageData(d, 0, 0);
      g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, w, h);
      strokes(g, w, h, r, 420, ['#8a7e72', '#cfc2ae', '#ded1bb', '#786d64', '#b1a49b'], { len: [10, 46], wide: [2, 9], angle: 0.3, spread: 1.2, alpha: [0.06, 0.24] });
      // lichen, in pale and gold spots
      for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = r.in(2, 8); g.globalAlpha = r.in(0.12, 0.4); g.fillStyle = r.pick(['#d9d6b8', '#c9b56a', '#a7b07c', '#e6dfcc']); g.beginPath(); g.ellipse(x, y, s, s * r.in(0.6, 1), r() * TAU, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
  /** Soil under trees: crumbs, small stones, old leaves lying about. The place gives it its colour. */
  ground(seed = 4) {
    return canvasTexture(512, 512, (g, w, h) => {
      const r = rng(seed), round = (x, y, s, draw) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -s && x + ox < w + s && y + oy > -s && y + oy < h + s) { g.save(); g.translate(x + ox, y + oy); draw(); g.restore(); } };
      g.fillStyle = '#b0ab9e';
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 2200, ['#8b8778', '#cfc8b4', '#e0d9c4', '#7b766a', '#d2cab4', '#a39f8b'], { len: [6, 26], wide: [2, 8], spread: 3.2, alpha: [0.12, 0.4] });
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, s = r.in(2.5, 7), a = r() * TAU, k = r.in(0.6, 0.9), tone = r.pick(['#c9c4b6', '#b5afa0', '#ded8c8']); round(x, y, 12, () => { g.globalAlpha = 0.45; g.fillStyle = '#5a554b'; g.beginPath(); g.ellipse(1.2, 1.8, s, s * k, a, 0, TAU); g.fill(); g.globalAlpha = 0.85; g.fillStyle = tone; g.beginPath(); g.ellipse(0, 0, s, s * k, a, 0, TAU); g.fill(); g.globalAlpha = 0.5; g.fillStyle = '#f7f1e2'; g.beginPath(); g.ellipse(-s * 0.25, -s * 0.3, s * 0.45, s * 0.28, a, 0, TAU); g.fill(); }); }
      for (let i = 0; i < 230; i++) { const x = r() * w, y = r() * h, s = r.in(6, 14), a = r() * TAU, k = r.in(0.26, 0.42), tone = r.pick(['#d8ceb2', '#968f7e', '#efe6cb', '#7d7667', '#c2b898']), o = r.in(0.35, 0.8); round(x, y, 18, () => { g.rotate(a); g.globalAlpha = o * 0.5; g.fillStyle = '#4e4a41'; g.beginPath(); g.ellipse(1, 2, s, s * k, 0, 0, TAU); g.fill(); g.globalAlpha = o; g.fillStyle = tone; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * k * 2, s, 0); g.quadraticCurveTo(0, s * k * 2, -s, 0); g.fill(); g.globalAlpha = o * 0.6; g.strokeStyle = '#6b6456'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s * 1.15, 0); g.stroke(); }); }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
  cloth(seed, base, colours, weave = 0.16) {
    return canvasTexture(512, 512, (g, w, h) => {
      const r = rng(seed);
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      strokes(g, w, h, r, 500, colours, { len: [30, 120], wide: [6, 20], spread: 3, alpha: [0.05, 0.16] });
      for (let i = 0; i < w; i += 4) {
        g.globalAlpha = weave * (0.4 + r());
        g.fillStyle = r.pick(colours);
        g.fillRect(i, 0, 2, h);
        g.globalAlpha = weave * (0.4 + r());
        g.fillStyle = r.pick(colours);
        g.fillRect(0, i, w, 2);
      }
      g.globalAlpha = 1;
    }, { repeat: [1, 1] });
  },
};

// ---- leaf paint ---------------------------------------------------------------------------------------------------
function leafShape(g, l, w, kind) {
  g.beginPath();
  g.moveTo(0, 0);
  if (kind === 'ivy') {
    // five lobes: two small ones at the stalk, two at the sides, and the long one at the tip
    const half = [[-0.24, 0, -0.6, 0], [-0.98, 0.04, -1.02, 0.22], [-0.74, 0.25, -0.62, 0.34], [-0.9, 0.4, -0.98, 0.56], [-0.6, 0.53, -0.42, 0.63], [-0.24, 0.86, 0, 1]];
    g.moveTo(0, l * 0.13);
    for (const [a, b, c, d] of half) g.quadraticCurveTo(a * w, b * l, c * w, d * l);
    for (let i = half.length - 1; i >= 0; i--) { const [a, b] = half[i], [c, d] = i ? half[i - 1].slice(2) : [0, 0.13]; g.quadraticCurveTo(-a * w, b * l, -c * w, d * l); }
  } else {
    g.bezierCurveTo(-w, l * 0.25, -w * 0.8, l * 0.75, 0, l);
    g.bezierCurveTo(w * 0.8, l * 0.75, w, l * 0.25, 0, 0);
  }
  g.closePath();
}
/** One card of leaves, cut out, in greys to be tinted: 'spray' (tree), 'ivy', 'fern' (a whole frond), 'grass'. */
export function leafTexture(kind, seed = 5) {
  return canvasTexture(256, 256, (g) => {
    const r = rng(seed);
    const shade = (k) => { const v = Math.round(255 * Math.min(1, k)); return `rgb(${v},${v},${v})`; };
    const leaf = (x, y, a, l, wide, k, kn) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      leafShape(g, l, wide, kn);
      g.fillStyle = shade(k);
      g.fill();
      // one side of the leaf lighter, and its rib
      g.clip();
      g.fillStyle = shade(k * 1.2);
      g.globalAlpha = 0.6;
      g.fillRect(0, 0, wide * 2, l);
      g.globalAlpha = 0.5;
      g.strokeStyle = shade(k * 0.62);
      g.lineWidth = Math.max(1, l * 0.035);
      if (kn === 'ivy') {
        // dark between its veins, which are pale and run out into each lobe
        const d = g.createRadialGradient(0, l * 0.34, l * 0.04, 0, l * 0.4, l * 0.62); d.addColorStop(0, shade(k * 0.7)); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(-wide * 1.2, 0, wide * 2.4, l);
        g.strokeStyle = shade(k * 1.45); g.lineWidth = l * 0.014; g.globalAlpha = 0.75;
        for (const [x, y] of [[0, 0.97], [-0.92, 0.55], [0.92, 0.55], [-0.94, 0.2], [0.94, 0.2]]) { g.beginPath(); g.moveTo(0, l * 0.13); g.quadraticCurveTo(x * wide * 0.4, l * (0.13 + (y - 0.13) * 0.62), x * wide, l * y); g.stroke(); }
        g.lineWidth = l * 0.007; for (const s of [-1, 1]) for (const q of [0.4, 0.55, 0.7]) { g.beginPath(); g.moveTo(0, l * q); g.lineTo(s * wide * 0.3, l * (q + 0.12)); g.stroke(); }
        g.restore();
        return;
      }
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, l);
      g.stroke();
      g.restore();
    };
    if (kind === 'spray') {
      for (let i = 0; i < 34; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 82;
        leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a - Math.PI / 2 + (r() - 0.5) * 1.5, r.in(34, 56), r.in(9, 15), r.in(0.55, 0.9), 'oak');
      }
    } else if (kind === 'ivy') {
      leaf(128, 18, 0, 226, 108, 0.78, 'ivy');
    } else if (kind === 'fern') {
      g.strokeStyle = shade(0.5);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(128, 256);
      g.lineTo(128, 6);
      g.stroke();
      for (let i = 0; i < 24; i++) {
        const k = i / 24, y = 244 - k * 236, l = 118 * Math.sin(Math.PI * (0.16 + 0.84 * (1 - k))) ** 0.8 * (1 - k * 0.55) + 4;
        for (const s of [-1, 1]) leaf(128, y, Math.PI + s * (Math.PI / 2 - 0.34), l, 5.6 + 4 * (1 - k), 0.66 + 0.26 * r(), 'oak');
      }
    } else if (kind === 'grass') {
      for (let i = 0; i < 26; i++) {
        const x = r.in(60, 196), top = r.in(8, 130), lean = (x - 128) * 0.9 + (r() - 0.5) * 50, wide = r.in(4, 8);
        g.fillStyle = shade(r.in(0.5, 0.95));
        g.beginPath();
        g.moveTo(x - wide, 256);
        g.quadraticCurveTo(x, (top + 256) / 2, x + lean, top);
        g.quadraticCurveTo(x + wide * 0.6, (top + 256) / 2, x + wide, 256);
        g.fill();
      }
    }
  });
}
/** One petal along the canvas's down, `l` long: full towards its tip, and a little notched there. */
function petal(g, l, inner, outer, round) {
  const shade = new THREE.Color(outer).multiplyScalar(0.62).getStyle(), f = g.createLinearGradient(0, 0, 0, l);
  f.addColorStop(0, inner); f.addColorStop(1, outer);
  g.save();
  g.fillStyle = f; g.beginPath(); g.moveTo(0, l * 0.06); g.bezierCurveTo(-l * round, l * 0.32, -l * 0.8 * round, l * 0.98, -l * 0.1, l); g.quadraticCurveTo(0, l * 0.86, l * 0.1, l); g.bezierCurveTo(l * 0.8 * round, l * 0.98, l * round, l * 0.32, 0, l * 0.06); g.fill(); g.clip();
  // shade along one side and at its foot, and the veins
  g.fillStyle = shade; g.globalAlpha = 0.3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-l * 0.1, l * 0.6, -l * 0.02, l * 1.1); g.lineTo(-l, l * 1.1); g.lineTo(-l, 0); g.fill();
  const d = g.createLinearGradient(0, 0, 0, l * 0.5); d.addColorStop(0, shade); d.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.5; g.fillStyle = d; g.fillRect(-l, 0, l * 2, l * 0.5);
  g.globalAlpha = 0.24; g.strokeStyle = shade; g.lineWidth = Math.max(0.8, l * 0.016); for (const k of [-0.5, -0.2, 0.12, 0.42]) { g.beginPath(); g.moveTo(0, l * 0.1); g.quadraticCurveTo(k * l * round * 0.8, l * 0.5, k * l * round, l * 0.92); g.stroke(); }
  g.restore();
}
/** A flower's face in its own colours, cut out. */
export function bloomTexture(petals, inner, outer, heart, round = 0.5) {
  return canvasTexture(128, 128, (g) => {
    g.translate(64, 64);
    for (let i = 0; i < petals; i++) { g.save(); g.rotate((i / petals) * TAU); petal(g, 61, inner, outer, round * 0.98); g.restore(); }
    const f = g.createRadialGradient(-2, -2, 0, 0, 0, 9); f.addColorStop(0, '#fff3c4'); f.addColorStop(0.5, heart); f.addColorStop(1, new THREE.Color(heart).multiplyScalar(0.55).getStyle());
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, 8.5, 0, TAU); g.fill();
  });
}
/** A single petal that has dropped, cut out. */
export const petalTexture = (inner, outer, round = 0.55) => canvasTexture(64, 64, (g) => { g.translate(32, 1); petal(g, 61, inner, outer, Math.min(0.5, round * 0.8)); });

/**
 * Paint for leaves: cards cut out of a texture, lit by the (puffed) normal they carry and not flipped on their
 * backs, so a crown reads as soft masses. Light behind them comes through. They sway, `sway` metres at the tips.
 */
export function leafMaterial(map, { color = 0xffffff, sway = 0.02, all = false, glow = 0.5, cut = 0.42 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: cut, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      { vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        float gust = 0.55 + 0.45 * sin(uTime * 0.5 + wp.x * 0.35 + wp.z * 0.2);
        float k = ${all ? '1.0' : 'uv.y * uv.y'} * ${sway.toFixed(4)} * gust;
        transformed.x += k * sin(uTime * 1.7 + wp.x * 2.3 + wp.y * 1.9);
        transformed.z += k * cos(uTime * 1.4 + wp.z * 2.1 + wp.y * 1.3); }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', /* glsl */ `
      #if NUM_DIR_LIGHTS > 0
        float thru = pow(clamp(dot(normalize(-vViewPosition), directionalLights[0].direction) * 0.5 + 0.5, 0.0, 1.0), 3.0);
        outgoingLight += diffuseColor.rgb * directionalLights[0].color * thru * ${(glow * 0.2).toFixed(4)};
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `leaf-${sway}-${all}-${glow}`;
  return m;
}

/** Collects cut-out cards into one mesh. */
export class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  /** A quad: the middle of its foot `at`, up along `up`, across along `side`, with one normal and a tint. */
  add(at, up, side, normal, tint) {
    const k = this.p.length / 3;
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
      this.p.push(at.x + side.x * a + up.x * b, at.y + side.y * a + up.y * b, at.z + side.z * a + up.z * b);
      this.n.push(normal.x, normal.y, normal.z);
      this.u.push(a + 0.5, b);
      this.c.push(tint.r, tint.g, tint.b);
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A curved strip through points, for fronds. */
  strip(points, side, wide, normal, tint) {
    const k = this.p.length / 3, n = points.length - 1;
    points.forEach((q, j) => {
      for (const a of [-0.5, 0.5]) {
        this.p.push(q.x + side.x * a * wide, q.y + side.y * a * wide, q.z + side.z * a * wide);
        this.n.push(normal.x, normal.y, normal.z);
        this.u.push(a + 0.5, j / n);
        this.c.push(tint.r, tint.g, tint.b);
      }
      if (j < n) this.i.push(k + j * 2, k + j * 2 + 1, k + j * 2 + 3, k + j * 2, k + j * 2 + 3, k + j * 2 + 2);
    });
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
const basis = (dir, roll) => {
  const d = dir.clone().normalize();
  return [d, V().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize().applyAxisAngle(d, roll)];
};

// ---- built shapes -------------------------------------------------------------------------------------------------
/** A tube along points whose radius changes from end to end (radii: a list, or a function of 0..1). */
export function taperTube(points, radii, { seg = 24, round = 10, bump = 0, seed = 1, uvLen = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const rad = typeof radii === 'function' ? radii : (t) => { const k = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(k)); return lerp(radii[i], radii[i + 1], k - i); };
  const frames = curve.computeFrenetFrames(seg, false);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), r0 = rad(t), n = frames.normals[i], b = frames.binormals[i];
    for (let j = 0; j <= round; j++) {
      const a = (j / round) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const r = bump ? r0 * (1 + bump * (fbm(ca * 1.6 + seed, sa * 1.6, t * seg * 0.3) - 0.5) * 2) : r0;
      pos.push(p.x + (n.x * ca + b.x * sa) * r, p.y + (n.y * ca + b.y * sa) * r, p.z + (n.z * ca + b.z * sa) * r);
      uv.push(j / round, t * uvLen);
      if (i < seg && j < round) { const k = i * (round + 1) + j; idx.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the two sides of the seam share their normals, so no line shows down the tube
  const nn = g.attributes.normal;
  for (let i = 0; i <= seg; i++) {
    const a = i * (round + 1), b = a + round;
    const n = V(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize();
    nn.setXYZ(a, n.x, n.y, n.z);
    nn.setXYZ(b, n.x, n.y, n.z);
  }
  return g;
}
/** Turned things: [radius, height] pairs, from the foot up, smoothed through. */
export function turned(profile, round = 32, smooth = 4) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const line = smooth ? new THREE.SplineCurve(pts).getPoints(profile.length * smooth) : pts;
  for (const p of line) p.x = Math.max(0, p.x);
  return new THREE.LatheGeometry(line, round);
}
/** A hewn beam or board, its edges worn and its faces a little uneven, the grain along its longest side. */
export function hewn(w, h, d, seed = 1, wear = 0.02) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 0.12)), Math.max(2, Math.round(h / 0.16)), Math.max(2, Math.round(d / 0.12)));
  const p = g.attributes.position, uv = g.attributes.uv, long = Math.max(w, h, d);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const on = [Math.abs(x) > w * 0.49, Math.abs(y) > h * 0.49, Math.abs(z) > d * 0.49];
    const k = (fbm(x * 5 + seed * 3.1, y * 5, z * 5) - 0.5) * wear * 1.6 + (on.filter(Boolean).length > 1 ? wear * 0.6 : 0);
    p.setXYZ(i, x - Math.sign(x) * (on[0] ? k : 0), y - Math.sign(y) * (on[1] ? k : 0), z - Math.sign(z) * (on[2] ? k : 0));
    if (long === h) uv.setXY(i, (x + z) * 1.4 + seed * 0.37, y * 0.7 + seed * 0.21);
    else if (long === w) uv.setXY(i, (y + z) * 1.4 + seed * 0.37, x * 0.7 + seed * 0.21);
    else uv.setXY(i, (x + y) * 1.4 + seed * 0.37, z * 0.7 + seed * 0.21);
  }
  g.computeVertexNormals();
  return g;
}
/** Puts a vertex colour on a geometry from a function of position and normal. */
export function tinted(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), q = V(), m = V(), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    fn(q.fromBufferAttribute(p, i), m.fromBufferAttribute(n, i), col);
    col.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const STONE = new THREE.Color('#e9e1d6'), DARK = new THREE.Color('#8d857f'), MOSS = new THREE.Color('#6f9440'), MOSS2 = new THREE.Color('#a3b860');
/** Lays a flat paint on a shape from whichever of its six sides each face looks to; corners are split where sides meet. */
export function boxUV(g, size = 1) {
  const p = g.attributes.position, n = g.attributes.normal, src = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), seen = new Map(), idx = new Uint32Array(src.length), from = [], uv = [], a = V(), b = V(), c = V();
  for (let i = 0; i < src.length; i += 3) {
    a.fromBufferAttribute(p, src[i]); b.fromBufferAttribute(p, src[i + 1]).sub(a); c.fromBufferAttribute(p, src[i + 2]).sub(a); b.cross(c);
    const x = Math.abs(b.x), y = Math.abs(b.y) * 1.15, z = Math.abs(b.z), side = y > x && y > z ? 1 : x > z ? 0 : 2;
    for (let j = 0; j < 3; j++) {
      const v = src[i + j], key = v * 3 + side;
      let k = seen.get(key);
      if (k === undefined) { k = from.length; seen.set(key, k); from.push(v); const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v); uv.push(...(side === 1 ? [X, Z] : side === 0 ? [Z + 0.37, Y] : [X + 0.71, Y]).map((q) => q / size)); }
      idx[i + j] = k;
    }
  }
  const o = new THREE.BufferGeometry();
  for (const [name, at] of [['position', p], ['normal', n]]) { const d = new Float32Array(from.length * 3); from.forEach((v, i) => { d[i * 3] = at.getX(v); d[i * 3 + 1] = at.getY(v); d[i * 3 + 2] = at.getZ(v); }); o.setAttribute(name, new THREE.BufferAttribute(d, 3)); }
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  o.setIndex(new THREE.BufferAttribute(idx, 1));
  return o;
}
/** A boulder: faces split flat, ledges and clefts between them, moss lying where it can. Sink it when you place it. */
export function boulder(seed, moss = 0.7, detail = 12) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, q = V(), r = rng(seed), deep = new Float32Array(p.count);
  const flats = Array.from({ length: 10 }, () => [V(r() - 0.5, (r() - 0.35) * 0.85, r() - 0.5).normalize(), r.in(0.64, 0.92)]), lay = V(r.in(-0.4, 0.4), 1, r.in(-0.4, 0.4)).normalize(), tall = r.in(0.3, 0.46), cleft = V(r() - 0.5, r.in(-0.2, 0.2), r() - 0.5).normalize(), off = r.in(-0.25, 0.25);
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    let k = 0.84 + 0.36 * fbm(q.x * 1.3 + seed, q.y * 1.3, q.z * 1.3) + 0.05 * (fbm(q.x * 6, q.y * 6 + seed, q.z * 6) - 0.5);
    for (const [n, d] of flats) { const a = q.dot(n) * k; if (a > d) k *= lerp(1, d / a, 0.9); }
    // ledges, where one layer of the stone has worn back from the next; and one cleft down it
    const h = (q.dot(lay) * k) / tall + 0.6 * noise(q.x * 1.7 + seed, q.z * 1.7), f = h - Math.floor(h), ledge = Math.exp(-((f - 0.5) ** 2) / 0.006), split = Math.exp(-((q.dot(cleft) * k - off + 0.12 * (noise(q.x * 3 + seed, q.y * 3, q.z * 3) - 0.5)) ** 2) / 0.0016) * clamp(1.2 - Math.abs(q.y));
    deep[i] = Math.max(ledge * 0.7, split);
    k *= 1 - 0.05 * ledge - 0.09 * split;
    p.setXYZ(i, q.x * k, q.y * k, q.z * k);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = n.getY(i), f = fbm(x * 3 + seed, y * 3, z * 3), e = noise(x * 9 + seed, y * 9, z * 9);
    c.copy(DARK).lerp(STONE, clamp(0.42 + up * 0.32 + f * 0.5)).multiplyScalar(1 - deep[i] * 0.45);
    c.lerp(f + e * 0.3 > 0.62 ? MOSS2 : MOSS, ease((up * 1.05 + (f - 0.5) * 1.5 + (e - 0.5) * 0.7 + deep[i] * 0.25 + moss - 1.02) * 4.2) * 0.94);
    c.toArray(col, i * 3);
  }
  // (each corner's number travels with it when the paint is laid on)
  const at = new Map(); for (let i = 0; i < p.count; i++) at.set(`${p.getX(i)},${p.getY(i)},${p.getZ(i)}`, i);
  const o = boxUV(g, 2.1), P = o.attributes.position, colour = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { const k = at.get(`${P.getX(i)},${P.getY(i)},${P.getZ(i)}`) * 3; colour[i * 3] = col[k]; colour[i * 3 + 1] = col[k + 1]; colour[i * 3 + 2] = col[k + 2]; }
  o.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return o;
}
/** A flagstone: split stone, uneven on top and chipped along its edge, a little proud of the soil, with moss creeping in from the joints. */
export function flagstone(seed, rx, rz) {
  const r = rng(seed), n = 5 + Math.floor(r() * 3), pts = [];
  for (let i = 0; i < n; i++) { const a = ((i + (r() - 0.5) * 0.62) / n) * TAU, k = r.in(0.84, 1.12); pts.push(V(Math.cos(a) * rx * k, 0, Math.sin(a) * rz * k)); }
  const ring = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.2).getPoints(34).slice(0, -1), m = ring.length, tip = [r.in(-0.05, 0.05), r.in(-0.05, 0.05)];
  const pos = [0, 0.03, 0], uv = [seed * 0.13, seed * 0.29], idx = [];
  [[0.4, 0.034], [0.72, 0.033], [0.9, 0.029], [0.97, 0.014], [1.01, -0.07]].forEach(([k, y], j) => ring.forEach((q, i) => {
    const e = noise(q.x * 14 + seed, q.z * 14, 3) - 0.5, x = q.x * (k + (j > 1 && j < 4 ? e * 0.07 : 0)), z = q.z * (k + (j > 1 && j < 4 ? e * 0.07 : 0));
    pos.push(x, y + (j < 3 ? (noise(x * 7 + seed, z * 7) - 0.5) * 0.024 + x * tip[0] + z * tip[1] : j === 3 ? e * 0.02 : 0), z);
    uv.push(x * 0.9 + seed * 0.13, z * 0.9 + seed * 0.29);
    const a = 1 + j * m + i, b = 1 + j * m + ((i + 1) % m);
    if (j === 0) idx.push(0, b, a);
    else idx.push(a - m, b - m, a, b - m, b, a);
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const tone = r.in(0.72, 1.14), warm = r(), old = r.in(0.62, 0.95);
  return tinted(g, (a, nn, c) => {
    const f = fbm(a.x * 5 + seed, a.z * 5, seed), l = Math.hypot(a.x / rx, a.z / rz);
    c.setRGB(0.72 * tone * (1 + warm * 0.08), 0.66 * tone, 0.57 * tone * (1.06 - warm * 0.1)).multiplyScalar(0.74 + f * 0.52);
    c.lerp(f > 0.55 ? MOSS2 : MOSS, ease((l - old + (noise(a.x * 11, a.z * 11, seed) - 0.5) * 0.62) * 3.4) * 0.85);
  });
}

/** A rounded card or slab shape. */
export function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
export const fitUV = (g, w, h) => {
  const p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
};
/** A grid of points from a function of two numbers 0..1, as one sheet. */
export function sheet(nu, nv, fn, uvFn) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, u = g.attributes.uv, q = V();
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    fn(i / nu, j / nv, q);
    p.setXYZ(k, q.x, q.y, q.z);
    if (uvFn) { const [a, b] = uvFn(i / nu, j / nv); u.setXY(k, a, b); }
  }
  g.computeVertexNormals();
  return g;
}
/** A stuffed cushion, standing on its edge, facing z. */
export function pillow(w, h, d) {
  const face = (s) => sheet(16, 16, (u, v, q) => {
    const x = u * 2 - 1, y = v * 2 - 1, puff = (1 - x ** 4) * (1 - y ** 4);
    const pinch = 1 - 0.07 * (1 - x * x * y * y);
    q.set(s * x * w * 0.5 * (Math.abs(x) > 0.9 ? pinch + 0.03 : 1), -y * h * 0.5, s * d * 0.5 * Math.sqrt(puff));
  }, (u, v) => [u * 0.8, v * 0.8]);
  return mergeGeometries([face(1), face(-1)]);
}

// ---- trees ----------------------------------------------------------------------------------------------------------
/**
 * A woodland tree: a bent, flared trunk with roots, forked limbs and a crown of leaf cards in clumps.
 * Returns { wood, leaves } geometries with the tree's foot at the origin.
 */
export function growTree(seed, { height = 9, girth = 0.32, crown = 3, limbs = 7, cards = 620, lean = 0.5, size = 0.95, from = 0.42 } = {}) {
  const r = rng(seed), wood = [], leaves = new Cards();
  const bend = [V(0, -0.35, 0), V(r.in(-0.1, 0.1), height * 0.14, r.in(-0.1, 0.1)), V(r.in(-lean, lean) * 0.6, height * 0.42, r.in(-lean, lean) * 0.6), V(r.in(-lean, lean), height * 0.72, r.in(-lean, lean)), V(r.in(-lean, lean) * 1.4, height * 0.95, r.in(-lean, lean) * 1.4)];
  const trunk = new THREE.CatmullRomCurve3(bend);
  wood.push(taperTube(bend, (t) => girth * (1 - t * 0.82) * (1 + 1.3 * Math.exp(-t * 17)), { seg: 26, round: 14, bump: 0.2, seed, uvLen: height * 0.35 }));
  for (let i = 0, n = 5 + Math.floor(r() * 3); i < n; i++) {
    const a = (i / n) * TAU + r.in(-0.3, 0.3), l = girth * r.in(3, 5.4), c = Math.cos(a), s = Math.sin(a), w = r.in(-0.5, 0.5);
    wood.push(taperTube([V(c * girth * 0.5, girth * 1.5, s * girth * 0.5), V(c * girth * 1.5, girth * 0.42, s * girth * 1.5), V(c * l * 0.66 - s * w * 0.3, girth * 0.05, s * l * 0.66 + c * w * 0.3), V(c * l - s * w, -0.14, s * l + c * w)], [girth * 0.5, girth * 0.42, girth * 0.24, girth * 0.07], { seg: 12, round: 8, bump: 0.25, seed: seed + i, uvLen: 0.9 }));
  }
  const clumps = [];
  for (let i = 0; i < limbs; i++) {
    const t = lerp(from, 0.96, i / (limbs - 1)), at = trunk.getPointAt(t), a = i * 2.4 + r.in(-0.4, 0.4), out = crown * (1.05 - 0.55 * Math.abs(t - 0.66) * 2) * r.in(0.65, 1);
    const tip = V(at.x + Math.cos(a) * out, at.y + crown * r.in(0.1, 0.42), at.z + Math.sin(a) * out);
    const mid = at.clone().lerp(tip, 0.5).add(V(0, r.in(-0.05, 0.25) * crown * 0.4, 0));
    wood.push(taperTube([at, mid, tip], [girth * (0.5 - t * 0.28), girth * 0.2, girth * 0.04], { seg: 10, round: 7, bump: 0.2, seed: seed + i * 3, uvLen: 1.6 }));
    clumps.push([tip, crown * r.in(0.34, 0.5)], [mid.clone().add(V(r.in(-0.3, 0.3), crown * 0.16, r.in(-0.3, 0.3))), crown * r.in(0.26, 0.4)]);
  }
  clumps.push([trunk.getPointAt(1), crown * 0.5]);
  const tint = new THREE.Color(), n = V(), d = V(), tones = clumps.map(() => r.in(0.82, 1.14));
  for (let i = 0; i < cards; i++) {
    const k = Math.floor(r() * clumps.length), [c, rad] = clumps[k];
    d.set(r() - 0.5, (r() - 0.42) * 0.85, r() - 0.5).normalize();
    const at = c.clone().addScaledVector(d, rad * (0.35 + 0.65 * Math.sqrt(r())));
    n.copy(d).lerp(V(0, 1, 0), 0.22).normalize();
    const [up, side] = basis(V(r() - 0.5, r() * 0.5 - 0.35, r() - 0.5).addScaledVector(d, 0.5), r() * TAU), s = size * r.in(0.7, 1.2);
    tint.setScalar(tones[k] * (0.72 + 0.3 * (d.y * 0.5 + 0.5)));
    leaves.add(at.addScaledVector(up, -s / 2), up.multiplyScalar(s), side.multiplyScalar(s), n, tint);
  }
  return { wood: mergeGeometries(wood), leaves: leaves.geometry() };
}

// ---- growing things ---------------------------------------------------------------------------------------------------
/** Ivy along a line of points, its leaves lying outward from `away(point, r)`; returns { stem, leaves }. */
export function ivy(seed, points, away, { every = 0.045, size = 0.13, spread = 0.08, hang = 0.35, stem = 0.007, tint = [0.75, 1.1] } = {}) {
  const r = rng(seed), curve = new THREE.CatmullRomCurve3(points), len = curve.getLength(), cards = new Cards(), col = new THREE.Color();
  for (let i = 0, n = Math.round(len / every); i < n; i++) {
    // (older leaves lie close and dark; the young ones stand out over them, pale)
    const p = curve.getPointAt(r()), out = away(p, r).normalize(), old = r() < 0.5;
    p.add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(spread * 2)).addScaledVector(out, old ? r.in(0, 0.02) : r.in(0.025, 0.07));
    // a leaf hangs from its stalk, the tip down and out
    const down = V((r() - 0.5) * 1.3, -1, (r() - 0.5) * 1.3).addScaledVector(out, hang * r.in(0.3, 1.8)).normalize();
    const side = V().crossVectors(down, out).normalize().applyAxisAngle(down, r.in(-0.5, 0.5)), s = size * (old ? r.in(0.8, 1.3) : r.in(0.45, 1.1)), k = r.in(...tint) * (old ? 0.62 : 1.12);
    col.setRGB(k * r.in(0.88, 1.16), k, k * r.in(0.75, 1));
    // (the card's foot is the leaf's stalk, and the texture's leaf points down the canvas)
    cards.add(p.clone().addScaledVector(down, s), down.clone().multiplyScalar(-s), side.multiplyScalar(s), out.clone().lerp(V(0, 1, 0), 0.25).normalize(), col);
  }
  return { stem: taperTube(points, () => stem, { seg: Math.max(12, Math.round(len * 8)), round: 5 }), leaves: cards.geometry() };
}
/** A fern: fronds arching out from a crown. Adds to a Cards. */
export function fern(cards, seed, at, size = 0.7, fronds = 11) {
  const r = rng(seed), col = new THREE.Color();
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + r.in(-0.25, 0.25), l = size * r.in(0.7, 1.1), c = Math.cos(a), s = Math.sin(a), lift = r.in(0.5, 0.95), k = r.in(0.75, 1.1);
    const pts = Array.from({ length: 7 }, (_, j) => { const t = j / 6; return V(at.x + c * l * t * 0.95, at.y + l * (lift * t * 1.25 - t * t * (0.5 + lift * 0.6)), at.z + s * l * t * 0.95); });
    col.setRGB(k, k, k * 0.95);
    cards.strip(pts, V(-s, 0, c), l * 0.36, V(c * 0.35, 1, s * 0.35).normalize(), col);
  }
}
/** Flowers on stems in a drift: blooms go to `blooms`, leaves to `greens` (two Cards). */
export function drift(blooms, greens, seed, at, ground, { count = 14, spread = 0.5, high = [0.1, 0.24], size = 0.07 } = {}) {
  const r = rng(seed), white = new THREE.Color(1, 1, 1), g = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = r() * TAU, d = spread * Math.sqrt(r()), x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, y = ground(x, z), h = r.in(...high);
    const face = V((r() - 0.5) * 0.9, r.in(0.35, 1), r.in(0, 0.9)).normalize(), [, s1] = basis(face, r() * TAU), s2 = V().crossVectors(face, s1), s = size * r.in(0.7, 1.25);
    blooms.add(V(x, y + h, z).addScaledVector(s2, -s / 2), s2.clone().multiplyScalar(s), s1.multiplyScalar(s), face, white);
    const k = r.in(0.6, 0.95), t = r() * Math.PI;
    g.setRGB(k, k, k);
    greens.add(V(x, y - 0.02, z), V(0, h * 1.02, 0), V(Math.cos(t) * 0.12, 0, Math.sin(t) * 0.12), V(0, 1, 0.2).normalize(), g);
  }
}

// ---- light and air -----------------------------------------------------------------------------------------------------
export const glowTexture = canvasTexture(128, 128, (g) => {
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, 'rgba(255,255,255,1)');
  d.addColorStop(0.18, 'rgba(255,255,255,.55)');
  d.addColorStop(0.5, 'rgba(255,255,255,.14)');
  d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
});
export function glow(at, size, color, strength = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color, transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.position.copy(at);
  s.scale.setScalar(size);
  s.userData.base = strength;
  return s;
}
/** Dust and fireflies drifting in a box. */
export function motes(seed, count, box, { color = '#ffd98a', size = 0.02, drift: reach = 0.25 } = {}) {
  const r = rng(seed), pos = [], rnd = [];
  for (let i = 0; i < count; i++) { pos.push(r.in(box.min.x, box.max.x), r.in(box.min.y, box.max.y), r.in(box.min.z, box.max.z)); rnd.push(r(), r()); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uView: { value: 800 } },
    vertexShader: /* glsl */ `attribute vec2 rnd; uniform float uTime, uSize, uView; varying float vK;
      void main() { vec3 p = position; float t = uTime * (0.15 + rnd.x * 0.25) + rnd.y * 40.0;
        p += vec3(sin(t), sin(t * 0.7 + 1.0) * 0.6, cos(t * 0.9)) * ${reach.toFixed(3)};
        vK = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.6 + rnd.x) + rnd.y * 30.0), 2.0);
        vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0);
        gl_PointSize = min(40.0, uSize * (0.5 + rnd.x) * uView / -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vK; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * vK; gl_FragColor = vec4(uColor * 1.6, a); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

// ---- the finish: Flint's painterly pass (Kuwahara patches, colour bleed, a warm and blue-green grade) ---------------------
// (one pixel darker than black, or no number at all, would be a black blot once its neighbours are mixed with it)
const CLEAN = /* glsl */ `vec3 clean(vec3 c, float most) { return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))) ? vec3(0.0) : clamp(c, 0.0, most); }`;
export function createFinish(renderer, over = {}) {
  const P = { radius: 2, bleed: 0.12, exposure: 1, saturation: 1.12, warmth: 0.07, strength: 0.75, mid: 0.94, vignette: 0.5, lift: 0.012, ...over };
  const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  scene.add(quad);
  const uniforms = { tScene: { value: null }, tBloom: { value: null }, uTexel: { value: new THREE.Vector2() } };
  for (const k of Object.keys(P)) uniforms[k] = { value: P[k] };
  const off = { depthTest: false, depthWrite: false };
  const paint = new THREE.ShaderMaterial({ ...off, vertexShader: vert, uniforms, fragmentShader: /* glsl */ `
    uniform sampler2D tScene, tBloom; uniform vec2 uTexel; uniform float radius, bleed, exposure, saturation, warmth, strength, mid, vignette, lift; varying vec2 vUv;
    const vec3 L = vec3(0.2126, 0.7152, 0.0722);
    ${CLEAN}
    void quad(vec2 d, out vec3 m, out float v) { vec3 s = vec3(0.0), q = vec3(0.0);
      for (int i = 0; i <= 2; i++) for (int j = 0; j <= 2; j++) { vec3 c = clean(texture2D(tScene, vUv + vec2(float(i) * d.x, float(j) * d.y) * uTexel * radius * 0.5).rgb, 8.0); s += c; q += c * c; }
      m = s / 9.0; v = dot(q / 9.0 - m * m, L); }
    void main() {
      vec3 src = clean(texture2D(tScene, vUv).rgb, 8.0); vec3 a, b, c, d; float va, vb, vc, vd;
      quad(vec2(-1.0, -1.0), a, va); quad(vec2(1.0, -1.0), b, vb); quad(vec2(-1.0, 1.0), c, vc); quad(vec2(1.0, 1.0), d, vd);
      vec3 p = a; float best = va; if (vb < best) { best = vb; p = b; } if (vc < best) { best = vc; p = c; } if (vd < best) p = d;
      vec3 col = mix(mix(src, p, strength), (a + b + c + d) * 0.25, bleed) + texture2D(tBloom, vUv).rgb * 0.5;
      col *= exposure; float l = dot(col, L); col = max(mix(vec3(l), col, saturation), 0.0);
      float lo = 1.0 - smoothstep(0.02, 0.3, l), hi = smoothstep(0.35, 1.2, l);
      col = mix(col, col * vec3(0.94, 1.0, 1.02) + lift * vec3(0.8, 1.0, 1.05), lo);
      col = mix(col, col * vec3(1.0 + warmth, 1.0 + warmth * 0.35, 1.0 - warmth), hi);
      col = pow(max(col, 0.0), vec3(mid)); vec2 q = (vUv - 0.5) * vec2(1.0, 0.9); col *= 1.0 - vignette * smoothstep(0.3, 0.85, length(q));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const pick = new THREE.ShaderMaterial({ ...off, vertexShader: vert, uniforms: { tScene: uniforms.tScene, uTexel: uniforms.uTexel }, toneMapped: false, fragmentShader: /* glsl */ `
    uniform sampler2D tScene; uniform vec2 uTexel; varying vec2 vUv; ${CLEAN}
    void main() { vec3 s = vec3(0.0); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += clean(texture2D(tScene, vUv + vec2(float(i), float(j)) * uTexel * 2.6).rgb, 6.0);
      s /= 9.0; float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s * smoothstep(0.9, 2.2, l), 1.0); }` });
  const blurU = { tIn: { value: null }, uDir: { value: new THREE.Vector2() } };
  const blur = new THREE.ShaderMaterial({ ...off, vertexShader: vert, uniforms: blurU, toneMapped: false, fragmentShader: /* glsl */ `
    uniform sampler2D tIn; uniform vec2 uDir; varying vec2 vUv;
    void main() { vec3 s = vec3(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 12.0); s += texture2D(tIn, vUv + uDir * float(i)).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }` });
  let rt, b1, b2;
  const size = new THREE.Vector2();
  const fit = () => {
    renderer.getDrawingBufferSize(size);
    if (!rt || rt.width !== size.x || rt.height !== size.y) {
      for (const t of [rt, b1, b2]) t?.dispose();
      rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
      const half = { type: THREE.HalfFloatType, depthBuffer: false };
      b1 = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 3), Math.max(1, size.y >> 3), half);
      b2 = new THREE.WebGLRenderTarget(b1.width, b1.height, half);
      uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      uniforms.radius.value = P.radius * clamp(size.y / 900, 0.7, 1.6);
    }
  };
  return {
    uniforms,
    /** Readies every paint off the main thread, for the target it will be drawn to, before the first picture. */
    async ready(world, camera) {
      fit();
      renderer.setRenderTarget(rt);
      const done = renderer.compileAsync(world, camera);
      renderer.setRenderTarget(null);
      await done;
    },
    render(world, camera) {
      fit();
      const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
      renderer.setRenderTarget(rt);
      renderer.render(world, camera);
      uniforms.tScene.value = rt.texture;
      pass(pick, b1);
      blurU.tIn.value = b1.texture; blurU.uDir.value.set(1.3 / b1.width, 0); pass(blur, b2);
      blurU.tIn.value = b2.texture; blurU.uDir.value.set(0, 1.3 / b1.height); pass(blur, b1);
      uniforms.tBloom.value = b1.texture;
      pass(paint, null);
    },
  };
}
