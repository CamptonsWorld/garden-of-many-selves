// The island's pictures, in stacks: many small sheets in one texture, so a whole place is one draw. tools/island lays the
// places' own paints out as sheets; the trees' and flowers' leaves are painted here and join the leaf stack.
import * as THREE from '../../vendor/three/three.module.js';
import { bloomTexture, leafTexture, rng, TAU } from '../places/kit.js';

async function sheets(url, wide, count, side, from) {
  const i = await new THREE.ImageLoader().loadAsync(url.href), c = document.createElement('canvas'), k = side / from;
  c.width = side * wide; c.height = Math.round(i.height * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
  const out = [];
  for (let n = 0; n < count; n++) out.push(g.getImageData((n % wide) * side, Math.floor(n / wide) * side, side, side).data);
  return out;
}
function stack(list, side, { cut = false } = {}) {
  const all = new Uint8Array(side * side * 4 * list.length);
  list.forEach((d, n) => {
    if (cut) {
      // (what is cut away takes the leaf's own colour, so its edge stays clean when it is small)
      let r = 0, g = 0, b = 0, w = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 128) { r += d[k]; g += d[k + 1]; b += d[k + 2]; w++; }
      if (w) for (let k = 0; k < d.length; k += 4) if (d[k + 3] < 90) { d[k] = r / w; d[k + 1] = g / w; d[k + 2] = b / w; }
    }
    all.set(d, n * side * side * 4);
  });
  const t = new THREE.DataArrayTexture(all, side, side, list.length);
  t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = cut ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---- leaves painted here ------------------------------------------------------------------------------------------------------------
const grey = (v) => { const k = Math.round(Math.min(255, Math.max(0, v))); return `rgb(${k},${k},${Math.round(k * 0.97)})`; };
/** One star leaf, its stalk at 0,0 and its middle tip up. */
function star(g, size, shade, r) {
  const tips = [[-2.1, 0.62], [-1.12, 0.9], [0, 1.12], [1.12, 0.9], [2.1, 0.62]], pts = [];
  tips.forEach(([a, l], i) => { a += r.in(-0.08, 0.08); l *= r.in(0.9, 1.08); if (i) { const m = (a + tips[i - 1][0]) / 2; pts.push([Math.sin(m) * 0.44, Math.cos(m) * 0.44]); } pts.push([Math.sin(a - 0.24) * l * 0.62, Math.cos(a - 0.24) * l * 0.62], [Math.sin(a) * l, Math.cos(a) * l], [Math.sin(a + 0.24) * l * 0.62, Math.cos(a + 0.24) * l * 0.62]); });
  const f = g.createLinearGradient(0, 0, 0, -size); f.addColorStop(0, grey(shade * 0.78)); f.addColorStop(1, grey(shade * 1.08));
  g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); for (const [x, y] of pts) g.lineTo(x * size, -(y + 0.12) * size); g.closePath(); g.fill();
  g.strokeStyle = grey(shade * 1.3); g.lineWidth = Math.max(1, size * 0.035); g.globalAlpha = 0.5;
  for (const [a, l] of tips) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * l * 0.8 * size, -(Math.cos(a) * l * 0.8 + 0.12) * size); g.stroke(); }
  g.globalAlpha = 1;
}
const DRAW = {
  /** A spray of star leaves, the maple's. */
  maple: (g, W) => { const r = rng(7); for (let i = 0; i < 17; i++) { const a = r() * TAU, d = Math.sqrt(r()) * W * 0.33, s = W * r.in(0.13, 0.2); g.save(); g.translate(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d); g.rotate(a + Math.PI / 2 + r.in(-0.7, 0.7)); star(g, s, 120 + (i / 17) * 118 + r.in(-14, 14), r); g.restore(); } },
  /** The same, looser, for the edge of a crown. */
  mapleOpen: (g, W) => { const r = rng(17); g.strokeStyle = grey(95); g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, W); g.quadraticCurveTo(W * 0.46, W * 0.6, W * 0.52, W * 0.14); g.stroke(); for (let i = 0; i < 11; i++) { const t = 0.12 + (i / 11) * 0.78, side = i % 2 ? 1 : -1, x = W * (0.5 - 0.03 * Math.sin(t * 3)) + side * W * r.in(0.03, 0.16), y = W * t + r.in(-8, 8); g.save(); g.translate(x, y); g.rotate(side * r.in(0.5, 1.3)); star(g, W * r.in(0.14, 0.2), 150 + r.in(-25, 85), r); g.restore(); } },
  /** A few great star leaves, as the painting draws them: the outside of every crown. */
  stars: (g, W) => { const r = rng(87), n = 7; for (let i = 0; i < n; i++) { const a = (i / (n - 1)) * TAU + r.in(-0.3, 0.3), d = i === n - 1 ? 0 : W * r.in(0.1, 0.17), s = W * r.in(0.2, 0.25); g.save(); g.translate(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d); g.rotate(a + Math.PI / 2 + r.in(-0.45, 0.45)); star(g, s, 128 + (i / n) * 108, r); g.restore(); } },
  /** Round leaves, close together: hedges, bushes. */
  round: (g, W) => { const r = rng(27); for (let i = 0; i < 74; i++) { const a = r() * TAU, d = Math.sqrt(r()) * W * 0.4, l = W * r.in(0.05, 0.085), x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = grey(96 + (i / 74) * 128 + r.in(-14, 20)); g.beginPath(); g.ellipse(0, 0, l * 0.62, l, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -l * 0.8); g.lineTo(0, l * 0.8); g.stroke(); g.restore(); } },
  /** Blossom in a bunch: small open stars, each petal notched and pale at its rim, dark leaves showing between. */
  blossom: (g, W) => { const r = rng(37), n = 58; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * W * 0.4, s = W * r.in(0.05, 0.078), x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d, v = 150 + (i / n) * 96; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.scale(1, r.in(0.72, 1));
    for (let q = 0; q < 5; q++) { g.rotate(TAU / 5); const f = g.createLinearGradient(0, 0, 0, -s * 1.15); f.addColorStop(0, `rgb(${v * 0.86 | 0},${v * 0.62 | 0},${v * 0.72 | 0})`); f.addColorStop(0.45, grey(v * 0.93)); f.addColorStop(1, grey(v * 1.1)); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-s * 0.52, -s * 0.35, -s * 0.44, -s * 1.02, -s * 0.1, -s * 1.06); g.lineTo(0, -s * 0.92); g.lineTo(s * 0.1, -s * 1.06); g.bezierCurveTo(s * 0.44, -s * 1.02, s * 0.52, -s * 0.35, 0, 0); g.fill(); }
    g.fillStyle = 'rgb(255,226,150)'; for (let q = 0; q < 5; q++) { g.rotate(TAU / 5); g.beginPath(); g.arc(0, -s * 0.2, s * 0.07, 0, TAU); g.fill(); } g.restore(); } },
  /** Small leaves on fine twigs: birch and young trees. */
  small: (g, W) => { const r = rng(47); g.strokeStyle = grey(110); g.lineWidth = 2; for (let b = 0; b < 5; b++) { const a = -Math.PI / 2 + (b - 2) * 0.46; g.beginPath(); g.moveTo(W / 2, W * 0.94); g.lineTo(W / 2 + Math.cos(a) * W * 0.42, W * 0.94 + Math.sin(a) * W * 0.82); g.stroke(); for (let i = 0; i < 12; i++) { const t = 0.2 + (i / 12) * 0.8, x = W / 2 + Math.cos(a) * W * 0.42 * t + r.in(-14, 14), y = W * 0.94 + Math.sin(a) * W * 0.82 * t + r.in(-12, 12), l = W * r.in(0.045, 0.07); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = grey(150 + r.in(-34, 88)); g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(l * 0.95, 0, 0, l); g.quadraticCurveTo(-l * 0.95, 0, 0, -l); g.fill(); g.restore(); } } },
  /** A tuft of long grass, bending over. */
  tuft: (g, W) => { const r = rng(57); for (let i = 0; i < 34; i++) { const x = W * (0.5 + r.in(-0.24, 0.24)), b = r.in(-0.34, 0.34) + (x / W - 0.5) * 0.9, h = W * r.in(0.45, 0.97), w = W * r.in(0.011, 0.022), tx = x + b * W * 0.62, ty = W - h; g.fillStyle = grey(118 + (i / 34) * 110 + r.in(-14, 14)); g.beginPath(); g.moveTo(x - w, W); g.quadraticCurveTo(x - w * 0.8 + b * W * 0.12, W - h * 0.62, tx, ty); g.quadraticCurveTo(x + w * 1.4 + b * W * 0.12, W - h * 0.6, x + w, W); g.fill(); } },
  /** One drift of small open flowers and their stems. */
  daisy: (g, W) => { const r = rng(67); for (let i = 0; i < 9; i++) { const x = W * r.in(0.14, 0.86), y = W * r.in(0.12, 0.55); g.strokeStyle = 'rgb(96,128,58)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 + (x - W / 2) * 0.35, W); g.quadraticCurveTo(W / 2 + (x - W / 2) * 0.7, W * 0.8, x, y); g.stroke(); const s = W * r.in(0.07, 0.105); g.save(); g.translate(x, y); g.scale(1, 0.8); g.rotate(r() * TAU); for (let q = 0; q < 7; q++) { g.rotate(TAU / 7); g.fillStyle = grey(222 + r.in(-14, 33)); g.beginPath(); g.ellipse(0, -s * 0.62, s * 0.3, s * 0.6, 0, 0, TAU); g.fill(); } g.fillStyle = 'rgb(238,186,70)'; g.beginPath(); g.arc(0, 0, s * 0.27, 0, TAU); g.fill(); g.restore(); } },
  /** A whole frond, and one bell of a foxglove: the places' own. */
  fern: (g, W) => g.drawImage(leafTexture('fern', 7).image, 0, 0, W, W),
  bell: (g, W) => g.drawImage(bloomTexture(4, '#f5d7f5', '#d9a9dc', '#f3e3b0', 0.8).image, 0, 0, W, W),
};
/** Which sheet each of them became, after the places' own. */
export const LEAF = {};

export async function loadStacks(base, count, { sharp = false } = {}) {
  const side = 256, floor = sharp ? 1024 : 512;
  const [a, b, c] = await Promise.all([sheets(new URL('paint.webp', base), 8, count.paint, side, 256), sheets(new URL('floor.webp', base), 4, count.floor, floor, 1024), sheets(new URL('leaf.webp', base), 8, count.leaf, side, 256)]);
  const more = Object.entries(DRAW).map(([name, draw], i) => { LEAF[name] = c.length + i; const k = document.createElement('canvas'); k.width = k.height = side; const g = k.getContext('2d', { willReadFrequently: true }); draw(g, side); return g.getImageData(0, 0, side, side).data; });
  return { tPaint: { value: stack(a, side) }, tFloor: { value: stack(b, floor) }, tLeaf: { value: stack([...c, ...more], side, { cut: true }) } };
}
