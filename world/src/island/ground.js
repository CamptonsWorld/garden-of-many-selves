// The island's ground: one height picture (made by tools/island), drawn as patches that are fine under your feet and
// coarse far away, painted with the ground picture and three close textures (earth, sand, rock); the paths' stones
// are laid by the paint itself, so no two are alike.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, fbm, rng, strokes, TAU } from '../places/kit.js';
import { fetchCrate } from './crate.js';
import { outline, paint } from './light.js';

const half = THREE.DataUtils.toHalfFloat;
/** What any shader needs to know where the ground is. */
export const GROUND = /* glsl */ `
uniform sampler2D tHeight, tMatter, tGround, tLamp; uniform vec4 uGrid, uGrid2;
/** The ground's height at x, z. (Two halves of one number, so a phone's half floats are fine enough.) */
float groundAt(vec2 p) { vec2 h = texture(tHeight, (p - uGrid.xy + 0.125) / uGrid.zw).rg; return h.r + h.g; }
vec4 matterAt(vec2 p) { return texture(tMatter, (p - uGrid2.xy + 0.25) / uGrid2.zw); }
vec3 lampAt(vec2 p) { vec3 l = texture(tLamp, (p - uGrid2.xy + 0.25) / uGrid2.zw).rgb; return l * l * 4.0; }
vec3 paintAt(vec2 p) { return texture(tGround, (p - uGrid.xy + 0.125) / uGrid.zw).rgb; }
`;

export async function loadGround(base) {
  const [land, picture] = await Promise.all([fetchCrate(new URL('land.bin', base)), new THREE.TextureLoader().loadAsync(new URL('ground.webp', base).href)]);
  const { nx, nz, cell, x0, z0 } = land.note.grid, N = nx * nz, h = new Float32Array(N), split = new Uint16Array(N * 2);
  for (let i = 0; i < N; i++) { const y = land.height[i] / 200, a = Math.round(y * 8) / 8; h[i] = y; split[i * 2] = half(a); split[i * 2 + 1] = half(y - a); }
  const tHeight = new THREE.DataTexture(split, nx, nz, THREE.RGFormat, THREE.HalfFloatType);
  tHeight.minFilter = tHeight.magFilter = THREE.LinearFilter; tHeight.needsUpdate = true;
  // which way the ground faces, worked out once
  const face = new Uint8Array(N * 4);
  for (let b = 0, k = 0; b < nz; b++) for (let a = 0; a < nx; a++, k++) {
    const l = h[a ? k - 1 : k], r = h[a < nx - 1 ? k + 1 : k], u = h[b ? k - nx : k], d = h[b < nz - 1 ? k + nx : k], sx = (l - r) / (2 * cell), sz = (u - d) / (2 * cell), q = 1 / Math.hypot(sx, 1, sz);
    face[k * 4] = (sx * q * 0.5 + 0.5) * 255; face[k * 4 + 1] = (sz * q * 0.5 + 0.5) * 255; face[k * 4 + 2] = q * 255; face[k * 4 + 3] = 255;
  }
  const data = (d, w, tall, format, mips = true) => { const t = new THREE.DataTexture(d, w, tall, format, THREE.UnsignedByteType); t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t; };
  const tFace = data(face, nx, nz, THREE.RGBAFormat), M = { nx: 561, nz: 465, cell: 0.5 }, tMatter = data(land.matter, M.nx, M.nz, THREE.RGBAFormat);
  const four = new Uint8Array(M.nx * M.nz * 4); for (let i = 0; i < M.nx * M.nz; i++) four.set(land.lamp.subarray(i * 3, i * 3 + 3), i * 4);
  const tLamp = data(four, M.nx, M.nz, THREE.RGBAFormat), shore = new Uint8Array(281 * 233 * 4); for (let i = 0; i < 281 * 233; i++) { shore[i * 4] = land.sea[i * 2]; shore[i * 4 + 1] = land.sea[i * 2 + 1]; }
  const tSea = data(shore, 281, 233, THREE.RGBAFormat, false);
  picture.colorSpace = THREE.SRGBColorSpace; picture.flipY = false; picture.anisotropy = 4;
  const uniforms = { tHeight: { value: tHeight }, tMatter: { value: tMatter }, tGround: { value: picture }, tLamp: { value: tLamp }, uGrid: { value: new THREE.Vector4(x0, z0, nx * cell, nz * cell) }, uGrid2: { value: new THREE.Vector4(x0, z0, M.nx * M.cell, M.nz * M.cell) } };
  /** The height at a point, smoothly; far out at sea, the sea's floor. */
  const heightAt = (x, z) => {
    const a = clamp((x - x0) / cell, 0, nx - 1.001), b = clamp((z - z0) / cell, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * nx + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
  };
  const matterOf = (x, z, o) => { const a = clamp(Math.round((x - x0) / M.cell), 0, M.nx - 1), b = clamp(Math.round((z - z0) / M.cell), 0, M.nz - 1); return land.matter[(b * M.nx + a) * 4 + o] / 255; };
  const lampOf = (x, z) => { const a = clamp(Math.round((x - x0) / M.cell), 0, M.nx - 1), b = clamp(Math.round((z - z0) / M.cell), 0, M.nz - 1), k = (b * M.nx + a) * 3; return [0, 1, 2].map((o) => (land.lamp[k + o] / 255) ** 2 * 4); };
  // the painted colour at a point, as light; and the slow drifts in which grass grows longer and paler
  const c = document.createElement('canvas'); c.width = nx; c.height = nz; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(picture.image, 0, 0); const pixels = g.getImageData(0, 0, nx, nz).data, linear = Float32Array.from({ length: 256 }, (_, i) => THREE.MathUtils.clamp(new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r, 0, 1)), rgb = [0, 0, 0];
  const paintOf = (x, z) => { const a = clamp(Math.round((x - x0) / cell), 0, nx - 1), b = clamp(Math.round((z - z0) / cell), 0, nz - 1), k = (b * nx + a) * 4; rgb[0] = linear[pixels[k]]; rgb[1] = linear[pixels[k + 1]]; rgb[2] = linear[pixels[k + 2]]; return rgb; };
  const drift = (x, z) => clamp((fbm(x * 0.16 + 40, z * 0.16) - 0.3) * 2.2);
  return { h, paintOf, drift, grid: land.note.grid, heightAt, matterOf, lampOf, uniforms, tFace, tSea, slopeAt: (x, z, d = 0.5) => Math.hypot(heightAt(x + d, z) - heightAt(x - d, z), heightAt(x, z + d) - heightAt(x, z - d)) / (2 * d) };
}

// ---- close textures: colour as a tint about the middle grey, and how high each speck stands -----------------------------------------------
const SIDE = 512;
function closeTextures() {
  const sheets = [
    // earth and moss: crumbs, stems, small leaves
    (g, W, relief) => { const r = rng(4); g.fillStyle = relief ? '#6a6a6a' : '#7d7a72'; g.fillRect(0, 0, W, W);
      const dab = (n, cols, len, wide, a) => { for (let i = 0; i < n; i++) { const x = r() * W, y = r() * W, l = r.in(...len), t = r.in(...wide), q = r() * TAU, k = r(); g.globalAlpha = r.in(...a); g.fillStyle = relief ? `rgb(${[k, k, k].map((v) => Math.round(70 + v * 150)).join()})` : r.pick(cols); for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { if (x + ox < -40 || x + ox > W + 40 || y + oy < -40 || y + oy > W + 40) continue; g.beginPath(); g.ellipse(x + ox, y + oy, l, t, q, 0, TAU); g.fill(); } } };
      dab(900, ['#5c574c', '#8f8b7c', '#a39d8a', '#6d6a52'], [6, 22], [4, 14], [0.12, 0.35]); dab(2600, ['#4f4a40', '#b3ad96', '#c4bd9f', '#8b9063', '#73784f'], [2, 9], [0.8, 2.6], [0.3, 0.8]); dab(260, ['#d3cbb2', '#a98d62', '#8c6f4a'], [3, 8], [2, 5], [0.5, 0.95]); },
    // sand: ripples and grains
    (g, W, relief) => { const d = g.createImageData(W, W), q = rng(8), s = Float32Array.from({ length: 65536 }, () => q()); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = x / W * TAU, v = y / W * TAU, w = Math.sin(v * 9 + Math.sin(u * 2) * 1.6 + Math.sin(u * 3 + v) * 0.9) * 0.5 + 0.5, n = s[((y & 255) << 8) | (x & 255)], k = (y * W + x) * 4, t = relief ? 90 + w * 90 + n * 34 : 118 + w * 12 + n * 18; d.data.set([t, t * (relief ? 1 : 0.985), t * (relief ? 1 : 0.95), 255], k); } g.putImageData(d, 0, 0); },
    // rock: broken faces and cracks
    (g, W, relief) => { const r = rng(12); g.fillStyle = relief ? '#808080' : '#807c78'; g.fillRect(0, 0, W, W);
      for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * W, s = r.in(14, 70), a = r() * TAU, k = r(), pts = Array.from({ length: 5 }, (_, j) => { const q = (j / 5) * TAU + r.in(-0.4, 0.4); return [Math.cos(q) * s * r.in(0.6, 1), Math.sin(q) * s * 0.55 * r.in(0.6, 1)]; }); g.globalAlpha = r.in(0.12, 0.4); g.fillStyle = relief ? (k > 0.5 ? '#c8c8c8' : '#4a4a4a') : r.pick(['#9d968d', '#6a645f', '#8a8580', '#a59c94', '#5d5853', '#8f857f']); for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { g.save(); g.translate(x + ox, y + oy); g.rotate(a * 0.18); g.beginPath(); pts.forEach(([u, v], j) => (j ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); g.fill(); g.restore(); } }
      strokes(g, W, W, r, 70, [relief ? '#202020' : '#3f3a37'], { len: [30, 120], wide: [1, 3], angle: 0.5, spread: 1.4, alpha: [0.4, 0.8] }); },
  ];
  const n = sheets.length, colour = new Uint8Array(SIDE * SIDE * 4 * n), c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d', { willReadFrequently: true });
  sheets.forEach((draw, i) => {
    const o = i * SIDE * SIDE * 4;
    g.globalAlpha = 1; draw(g, SIDE, false); const a = g.getImageData(0, 0, SIDE, SIDE).data;
    g.globalAlpha = 1; draw(g, SIDE, true); const b = g.getImageData(0, 0, SIDE, SIDE).data;
    for (let k = 0; k < a.length; k += 4) { colour[o + k] = a[k]; colour[o + k + 1] = a[k + 1]; colour[o + k + 2] = a[k + 2]; colour[o + k + 3] = b[k]; }
  });
  const t = new THREE.DataArrayTexture(colour, SIDE, SIDE, n);
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---- the patches -----------------------------------------------------------------------------------------------------------------------------
const CELLS = 16, LEAF = 4, TOP = 6;
export function createGround(land, { reach = 11.6, fine = true } = {}) {
  const { h, grid } = land, most = 420, node = new Float32Array(most * 4), g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
  for (let j = 0; j <= CELLS; j++) for (let i = 0; i <= CELLS; i++) pos.push(i, 0, j);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = j * (CELLS + 1) + i; idx.push(a, a + CELLS + 1, a + 1, a + 1, a + CELLS + 1, a + CELLS + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const slots = new THREE.InstancedBufferAttribute(node, 4); slots.setUsage(THREE.DynamicDrawUsage); g.setAttribute('node', slots);
  // the lowest and highest ground in every square, so patches out of sight are not drawn
  const levels = [], w0 = Math.ceil((grid.nx * grid.cell) / LEAF), d0 = Math.ceil((grid.nz * grid.cell) / LEAF), step = LEAF / grid.cell;
  for (let l = 0; l <= TOP; l++) {
    const w = Math.ceil(w0 / 2 ** l), d = Math.ceil(d0 / 2 ** l), lo = new Float32Array(w * d).fill(99), hi = new Float32Array(w * d).fill(-99);
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!l) for (let b = j * step; b <= Math.min(grid.nz - 1, (j + 1) * step); b += 2) for (let a = i * step; a <= Math.min(grid.nx - 1, (i + 1) * step); a += 2) { const y = h[b * grid.nx + a]; if (y < lo[k]) lo[k] = y; if (y > hi[k]) hi[k] = y; }
      else { const p = levels[l - 1]; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const x = i * 2 + a, z = j * 2 + b; if (x < p.w && z < p.d) { lo[k] = Math.min(lo[k], p.lo[z * p.w + x]); hi[k] = Math.max(hi[k], p.hi[z * p.w + x]); } } }
    }
    levels.push({ w, d, lo, hi });
  }
  const shape = /* glsl */ `attribute vec4 node; varying vec3 vP; uniform float uHigh;
    ${GROUND}
    float ease1(vec2 q, float k) { vec2 w = node.xy + q * node.z; return clamp((length(vec3(w.x - uEye.x, uHigh, w.y - uEye.z)) / (node.w * k) - 0.7) / 0.24, 0.0, 1.0); }
    void main() {
      // every other corner slides onto its neighbour as it nears the edge of this fineness; one that has slid all the way
      // goes on as a corner of the next, so a fine patch and a coarse one always meet
      vec2 q = position.xz; float m = ease1(q, 1.0); q -= fract(q * 0.5) * 2.0 * m; if (m >= 1.0) q -= fract(q * 0.25) * 4.0 * ease1(q, 2.0);
      vec2 w = node.xy + q * node.z; vP = vec3(w.x, groundAt(w), w.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`;
  // (how high the eye is above the ground: with how far off a spot lies across it, this decides how fine the ground is there.
  //  One measure for whole patches and for single corners, or gaps would open between a fine patch and a coarse one)
  const uHigh = { value: 0 }, uniforms = { ...land.uniforms, uHigh, tFace: { value: land.tFace }, tClose: { value: closeTextures() } };
  const mat = paint({ uniforms, vertex: shape, defines: fine ? { FINE: 1 } : {}, fragment: /* glsl */ `
    varying vec3 vP; uniform sampler2D tFace; uniform highp sampler2DArray tClose; ${GROUND}
    /** One close texture: its tint, and a slope from how high its specks stand. */
    vec4 close(vec2 p, float i) { return texture(tClose, vec3(p, i)); }
    /** Fitted stones: how far inside its stone a spot is (metres to the joint), the stone's own number, and its middle. */
    vec4 stones(vec2 p, float size) {
      vec2 q = p / size, c = floor(q), mid = q, id = c; float a = 9.0, b = 9.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(i, j), o = g + 0.5 + (vec2(hash2(g), hash2(g + 71.7)) - 0.5) * 0.76, d = o - q; float l = dot(d, d); if (l < a) { b = a; a = l; mid = o; id = g; } else if (l < b) b = l; }
      return vec4((sqrt(b) - sqrt(a)) * size * 0.5, hash2(id + 13.1), mid * size);
    }
    void main() {
      vec2 p = vP.xz; vec4 f = texture(tFace, (p - uGrid.xy + 0.125) / uGrid.zw), m = matterAt(p); vec3 n = normalize(vec3(f.x * 2.0 - 1.0, max(f.z, 0.02), f.y * 2.0 - 1.0));
      vec3 base = paintAt(p); float far = distance(vP, cameraPosition), near = 1.0 - smoothstep(14.0, 60.0, far);
      float wob = noise2(p * 2.3) - 0.5, path = 0.0, sand = m.y, steep = smoothstep(0.72, 0.5, n.y + wob * 0.12);
      vec4 a = close(p * 0.42, 0.0), b = close(p.yx * 0.171 + 0.37, 0.0); vec4 t = mix(a, b, 0.42);
      if (sand > 0.01) t = mix(t, close(p * 0.36, 1.0), sand);
      if (steep > 0.01) { vec3 w = abs(n); vec4 s = close(vP.zy * 0.13, 2.0) * w.x + close(vP.xy * 0.13, 2.0) * w.z + close(p * 0.13, 2.0) * w.y; s /= w.x + w.y + w.z; t = mix(t, s, steep); }
      vec3 c = base * mix(vec3(1.0), t.rgb * 2.05, mix(0.55, 1.0, near));
      // a cliff: great blocks, cracked apart, each its own grey
      if (steep > 0.05) {
        vec2 q = abs(n.x + (noise2(vP.xz * 1.7) - 0.5) * 0.2) > abs(n.z) ? vP.zy : vP.xy; q += (vec2(noise2(q * 1.1), noise2(q * 1.1 + 40.0)) - 0.5) * 0.5; q.y *= 1.12;
        vec4 b = stones(q, 1.45), e = stones(q + 17.0, 0.52); float crack = smoothstep(0.005, 0.05 + fwidth(b.x), b.x), small = smoothstep(0.0, 0.02 + fwidth(e.x), e.x), rim = smoothstep(0.3, 0.05, b.x);
        c = mix(c, c * mix(0.72, 1.3, b.y) * mix(mix(0.46, 0.92, noise2(q * 0.7 + 9.0)), 1.0, crack) * mix(0.8, 1.0, mix(1.0, small, near)) * (1.0 + rim * 0.16), steep); t.a = mix(t.a, 0.25 + 0.5 * smoothstep(0.0, 0.3, b.x) + 0.12 * small + (t.a - 0.5) * 0.3, steep);
      }
      // the path: whole stones as far as its edge, moss and earth in the joints
      if (m.x > 0.3 && sand < 0.7) {
        vec4 s = stones(p + (noise2(p * 5.0) - 0.5) * 0.06, 0.66); float on = step(0.47 + (s.y - 0.5) * 0.07, matterAt(s.zw).x) * (1.0 - smoothstep(0.35, 0.7, sand)), soft = max(fwidth(s.x), 0.002), in1 = smoothstep(0.02 - soft, 0.032 + soft, s.x) * on;
        vec3 stone = paintAt(s.zw) * mix(0.8, 1.32, s.y) * mix(vec3(1.0, 0.985, 1.0), vec3(1.05, 0.98, 0.9), fract(s.y * 7.3)); float grain = close(p * 0.7 + s.y * 9.0, 0.0).a - 0.5, lie = dot(p - s.zw, vec2(fract(s.y * 31.7), fract(s.y * 57.3)) - 0.5);
        stone *= 1.0 + grain * 0.34 + lie * 0.5; stone = mix(stone, vec3(dot(stone, vec3(0.34))), 0.18);
        path = in1; c = mix(c * mix(1.0, 0.62, on), stone, in1 * mix(0.75, 1.0, near)); t.a = mix(t.a, 0.42 + 0.36 * smoothstep(0.0, 0.1, s.x) + grain * 0.22 + lie * 0.6, in1);
      }
      #ifdef FINE
        // the specks catch the light: the slope of how high they stand, straight from the picture's own change across the screen
        if (near > 0.02) { vec3 dx = dFdx(vP), dy = dFdy(vP); float hx = dFdx(t.a), hy = dFdy(t.a); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2); gr = abs(det) * n - gr * 0.05 * near * (1.0 + path * 0.6 + steep * 3.0); if (dot(gr, gr) > 0.0) n = normalize(gr); }
      #endif
      float wet = smoothstep(0.42, 0.02, vP.y - 0.05 * sin(uTime * 0.7 + p.x * 0.2) ) * step(-0.8, vP.y);
      c *= mix(1.0, 0.62, wet);
      // sunlight wandering over the floor of the shallows
      if (vP.y < 0.05) { vec2 q = p * 0.55; float w1 = noise2(q + uTime * 0.11), w2 = noise2(q * 1.9 - uTime * 0.13); float k = pow(max(1.0 - abs(w1 + w2 - 1.0), 0.0), 7.0); c *= 1.0 + k * 1.1 * smoothstep(-5.0, -0.2, vP.y); }
      float open = m.w * mix(1.0, 0.72 + 0.5 * t.a, near);
      vec3 o = lit(c, n, vP, open, lampAt(p), 0.0, wet * 0.55);
      gl_FragColor = vec4(air(o, vP), 1.0);
    }` });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = true;
  mesh.customDepthMaterial = outline({ uniforms: { ...land.uniforms, uHigh }, vertex: shape });
  const frustum = new THREE.Frustum(), M = new THREE.Matrix4(), box = new THREE.Box3(), eye = new THREE.Vector3();
  return {
    mesh, material: mat,
    /** Chooses the patches for this eye. */
    update(camera, scale = 1) {
      frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); eye.setFromMatrixPosition(camera.matrixWorld);
      let n = 0; const r0 = reach * Math.max(1, scale), high = (uHigh.value = Math.max(0, eye.y - Math.max(0, land.heightAt(eye.x, eye.z))));
      const visit = (l, i, j) => {
        const { w, d, lo, hi } = levels[l];
        if (i >= w || j >= d || n >= most) return;
        const k = j * w + i, size = LEAF * 2 ** l, x = grid.x0 + i * size, z = grid.z0 + j * size;
        if (hi[k] < -7) return;
        box.min.set(x, lo[k], z); box.max.set(x + size, hi[k], z + size);
        if (!frustum.intersectsBox(box)) return;
        const dx = Math.max(x - eye.x, 0, eye.x - x - size), dz = Math.max(z - eye.z, 0, eye.z - z - size);
        if (l && Math.sqrt(dx * dx + dz * dz + high * high) < r0 * 2 ** (l - 1)) { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) visit(l - 1, i * 2 + a, j * 2 + b); return; }
        node.set([x, z, size / CELLS, r0 * 2 ** l], n * 4); n++;
      };
      const t = levels[TOP]; for (let j = 0; j < t.d; j++) for (let i = 0; i < t.w; i++) visit(TOP, i, j);
      g.instanceCount = n; slots.clearUpdateRanges(); slots.addUpdateRange(0, n * 4); slots.needsUpdate = true;
      return n;
    },
  };
}
