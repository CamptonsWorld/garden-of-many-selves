// The Garden's small creatures, as low-poly figures: each a few flat-faced limbs lofted from cross-sections, slim and
// angular, under a small painted skin. The skin is one little picture of the creature from the side, laid over it
// from the side (and, for the owl, a second from the front, for its face and breast), so an eye, a pale belly or a
// fawn's spots are paint, not shapes. A maker returns the creature's group and the parts that move.
// Origin at the feet, facing +z. The designs are the Garden's own.
import * as THREE from '../../vendor/three/three.module.js';

const TAU = Math.PI * 2, DARK = '#1e140e';
const css = (c) => '#' + c.toString(16).padStart(6, '0');
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

// ---- flat-faced shapes ------------------------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = (ps) => { const m = [0, 0, 0]; for (const p of ps) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; } return m.map((v) => v / ps.length); };
/** One triangle, turned to face away from `inside`. */
function face(out, a, b, c, inside) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, n) < 1e-14) return;
  if (inside && dot(n, sub(mean([a, b, c]), inside)) < 0) out.push(a, c, b); else out.push(a, b, c);
}
/** Flat faces from each cross-section to the next. A section drawn to a point makes a tip. `ends` says which ends are
 *  closed ('both', 'first', 'last' or 'none'): an end buried in the body needs no faces. */
function loft(out, rings, ends = 'both') {
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1], n = A.length, mid = mean([...A, ...B]);
    for (let k = 0; k < n; k++) { const a = A[k], b = A[(k + 1) % n], c = B[(k + 1) % n], d = B[k]; face(out, a, b, c, mid); face(out, a, c, d, mid); }
  }
  const cap = (R, other) => { const from = mean(other); for (let k = 1; k + 1 < R.length; k++) face(out, R[0], R[k], R[k + 1], from); };
  if (ends === 'both' || ends === 'first') cap(rings[0], rings[1]);
  if (ends === 'both' || ends === 'last') cap(rings.at(-1), rings.at(-2));
}
// cross-sections of a body that runs along z: a peaked back over a flat belly (five points), or a box (four)
const pent = (z, y, w, up, dn) => [[0, y + up, z], [w, y + up * 0.25, z], [w * 0.7, y - dn, z], [-w * 0.7, y - dn, z], [-w, y + up * 0.25, z]];
const box = (z, y, w, up, dn, x = 0) => [[x - w, y + up, z], [x + w, y + up, z], [x + w, y - dn, z], [x - w, y - dn, z]];
// a cross-section of a limb that runs up and down: n points round (x, y, z)
const round = (x, y, z, rx, rz = rx, n = 3, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]; });
/** A point that takes its colour from one spot of the skin, wherever it stands (antlers, a beak). */
const dab = (p, z, y) => Object.assign(p, { dab: [z, y] });

// ---- painted skins ---------------------------------------------------------------------------------------------------------------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A brush for one panel of a skin: places are given in the creature's own metres (along, up). */
function brush(g, x0, w, h, a0, a1, y0, y1) {
  const s = w / (a1 - a0), X = (a) => x0 + (a - a0) * s, Y = (y) => h - (y - y0) * (h / (y1 - y0));
  return {
    fill(c) { g.fillStyle = c; g.fillRect(x0, 0, w, h); },
    rect(aFrom, yFrom, aTo, yTo, c) { g.fillStyle = c; g.fillRect(X(aFrom), Y(yTo), (aTo - aFrom) * s, (yTo - yFrom) * (h / (y1 - y0))); },
    /** A soft-edged patch. */
    blob(a, y, ra, ry, c, soft = 0.7) {
      const rx = Math.max(1, ra * s);
      g.save(); g.translate(X(a), Y(y)); g.scale(1, Math.max(0.05, ry / ra));
      const k = g.createRadialGradient(0, 0, rx * (1 - soft), 0, 0, rx); k.addColorStop(0, c); k.addColorStop(1, c + '00');
      g.fillStyle = k; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
    },
    dot(a, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(X(a), Y(y), Math.max(0.9, r * s), 0, TAU); g.fill(); },
    /** Colour that deepens downward from one height to another (legs into hooves). */
    fade(yFrom, yTo, c) { const k = g.createLinearGradient(0, Y(yFrom), 0, Y(yTo)); k.addColorStop(0, c + '00'); k.addColorStop(1, c); g.fillStyle = k; g.fillRect(x0, Y(yFrom), w, Y(yTo) - Y(yFrom) + 1); g.fillStyle = c; g.fillRect(x0, Y(yTo), w, h); },
    line(aFrom, yFrom, aTo, yTo, c, wide = 1) { g.strokeStyle = c; g.lineWidth = wide; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(aFrom), Y(yFrom)); g.lineTo(X(aTo), Y(yTo)); g.stroke(); },
    /** Short strokes of the brush, lighter and darker, so the coat reads as painted. */
    strokes(seed, n, light, dark, alpha = 0.16, len = 0.06, lean = 0.25) {
      const r = rng(seed);
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * w, y = r() * h, a = (r() - 0.5) * 2 * lean * Math.PI, l = len * s * (0.5 + r());
        g.globalAlpha = alpha * (0.5 + r()); g.strokeStyle = r() < 0.5 ? light : dark; g.lineWidth = 1 + r() * 1.4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      g.globalAlpha = 1;
    },
  };
}

/**
 * @param skin (map) => a material that carries that picture (lit paint in a place with lamps, plain paint in the meadow)
 * @param baked true where nothing is lit: each face is then given its own light and shade, so the facets still read
 */
export function makeCritters(skin, { baked = false } = {}) {
  const figures = new Map(), SUN = (() => { const v = [0.32, 0.8, 0.5], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const body = () => { const g = new THREE.Group(); g.userData.pass = true; return g; }; // (nothing here is walked into)

  /** A creature's skin, and where each of its points lies on it. side: [z0, z1, y0, y1]; front: [x0, x1] or null. */
  function figure(key, side, front, paint) {
    if (figures.has(key)) return figures.get(key);
    const [z0, z1, y0, y1] = side, ws = 128, h = Math.max(24, Math.round((ws * (y1 - y0)) / (z1 - z0))), wf = front ? Math.round((h * (front[1] - front[0])) / (y1 - y0)) : 0, w = ws + wf;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    g.save(); g.beginPath(); g.rect(0, 0, ws, h); g.clip();
    const S = brush(g, 0, ws, h, z0, z1, y0, y1);
    let F = null;
    paint(S, null);
    g.restore();
    if (front) { g.save(); g.beginPath(); g.rect(ws, 0, wf, h); g.clip(); F = brush(g, ws, wf, h, front[0], front[1], y0, y1); paint(null, F); g.restore(); }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter;
    const clamp01 = (v) => Math.min(0.995, Math.max(0.005, v));
    const fig = {
      material: skin(map),
      /** (point, the face's normal) → where on the skin */
      uv(p, n) {
        const v = clamp01(((p.dab ? p.dab[1] : p[1]) - y0) / (y1 - y0));
        if (front && !p.dab && n[2] > 0.5) return [(ws + clamp01((p[0] - front[0]) / (front[1] - front[0])) * wf) / w, v];
        return [(clamp01(((p.dab ? p.dab[0] : p[2]) - z0) / (z1 - z0)) * ws) / w, v];
      },
    };
    figures.set(key, fig);
    return fig;
  }
  /** The faces as a mesh. With a pivot they come in a group that stands at the pivot, to be turned about it. */
  function limb(to, fig, tris, pivot = null) {
    const n = tris.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), o = pivot ?? [0, 0, 0];
    for (let i = 0; i < n; i += 3) {
      const a = tris[i], b = tris[i + 1], c = tris[i + 2], m = cross(sub(b, a), sub(c, a)), l = Math.hypot(...m) || 1, nrm = m.map((x) => x / l);
      const shade = baked ? Math.min(1, 0.6 + 0.4 * Math.max(0, dot(nrm, SUN)) + (nrm[1] < -0.35 ? -0.1 : 0)) : 1;
      for (let k = 0; k < 3; k++) {
        const p = tris[i + k], j = i + k, t = fig.uv(p, nrm);
        pos[j * 3] = p[0] - o[0]; pos[j * 3 + 1] = p[1] - o[1]; pos[j * 3 + 2] = p[2] - o[2];
        uv[j * 2] = t[0]; uv[j * 2 + 1] = t[1];
        col[j * 3] = col[j * 3 + 1] = col[j * 3 + 2] = shade;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, fig.material);
    if (!pivot) { to.add(mesh); return mesh; }
    const hold = new THREE.Group(); hold.position.set(...pivot); hold.add(mesh); to.add(hold);
    return hold;
  }

  return {
    /** The tools themselves, for creatures made elsewhere in the same way (the familiars, world/src/places/familiar.js). */
    kit: { figure, limb, body },
    rabbit(fur = 0xb89a7a) {
      const g = body(), pale = mix(fur, 0xfaf3e6, 0.7), deep = mix(fur, 0x2a1a10, 0.4);
      const fig = figure('rabbit' + fur, [-0.36, 0.44, 0, 0.76], null, (s) => {
        s.fill(css(fur));
        s.blob(-0.05, 0.33, 0.25, 0.05, deep);                   // a darker back
        s.blob(0.0, 0.03, 0.3, 0.08, pale);                      // pale underneath
        s.blob(0.17, 0.2, 0.05, 0.1, pale);                      // and at the breast
        s.blob(-0.265, 0.185, 0.07, 0.07, '#fbf6ea', 0.5);       // the scut
        s.blob(0.3, 0.35, 0.065, 0.04, pale);                    // muzzle
        s.blob(0.165, 0.59, 0.016, 0.11, '#e0b3a4', 0.5);        // the inside of the ear
        s.strokes(11, 150, pale, deep, 0.2, 0.05);
        s.dot(0.232, 0.405, 0.017, DARK); s.dot(0.238, 0.411, 0.005, '#ffffff');
        s.dot(0.338, 0.362, 0.011, '#c58c84');
      });
      // a hare's outline: high haunches, a narrow chest, the head carried up and forward
      const T = [];
      loft(T, [pent(-0.2, 0.13, 0.045, 0.07, 0.1), pent(-0.1, 0.17, 0.09, 0.15, 0.16), pent(0.03, 0.2, 0.066, 0.12, 0.15), pent(0.13, 0.24, 0.054, 0.1, 0.14), pent(0.19, 0.3, 0.032, 0.07, 0.09)], 'first');
      loft(T, [pent(0.12, 0.38, 0.042, 0.055, 0.06), pent(0.22, 0.39, 0.056, 0.065, 0.058), pent(0.345, 0.362, 0.015, 0.02, 0.026)]);        // head: cheeks, then down to the nose
      loft(T, [box(-0.19, 0.17, 0.038, 0.042, 0.04), box(-0.295, 0.19, 0.004, 0.004, 0.004)], 'none');                                    // scut
      for (const k of [-1, 1]) {
        loft(T, [round(k * 0.04, 0.16, 0.14, 0.026), round(k * 0.042, 0, 0.195, 0.018)], 'last');                                         // a fore leg
        loft(T, [box(-0.13, 0.03, 0.022, 0.035, 0.03, k * 0.082), box(0.07, 0.018, 0.017, 0.02, 0.018, k * 0.09)], 'last');               // a long hind foot
      }
      limb(g, fig, T);
      const ears = [-1, 1].map((k) => {
        const base = [k * 0.036, 0.44, 0.165], a = [k * 0.02, 0.45, 0.18], b = [k * 0.054, 0.45, 0.16], out = [k * 0.09, 0.585, 0.155], inn = [k * 0.016, 0.6, 0.187], tip = [k * 0.05, 0.735, 0.155];
        const e = limb(g, fig, [a, b, out, a, out, inn, inn, out, tip], base);
        e.rotation.x = -0.2;
        return e;
      });
      return { g, ears };
    },
    deer(small = false) {
      const g = body(), coat = small ? 0xb98556 : 0xa8754a, pale = mix(coat, 0xf8eedb, 0.78), deep = mix(coat, 0x2c1b10, 0.5);
      const fig = figure('deer' + small, [-0.86, 1.18, 0, 2.16], null, (s) => {
        s.fill(css(coat));
        s.blob(-0.03, 1.19, 0.72, 0.08, deep);                   // a darker line down the back
        s.blob(0, 0.72, 0.55, 0.12, pale);                       // pale belly
        s.blob(-0.66, 0.95, 0.13, 0.22, '#faf2e2', 0.5);         // the white of the rump
        s.blob(0.66, 1.16, 0.09, 0.26, pale);                    // and of the throat
        s.fade(0.56, 0.1, mix(coat, 0x24160c, 0.8));             // legs darken down to the hooves
        s.rect(-0.86, 0, 1.18, 0.075, '#1c120a');
        s.blob(1.0, 1.42, 0.1, 0.06, pale);                      // muzzle
        s.blob(0.68, 1.63, 0.05, 0.035, deep);                   // the inside of the ear
        if (small) { const r = rng(7); for (let i = 0; i < 11; i++) s.dot(-0.46 + i * 0.085 + (r() - 0.5) * 0.04, 1.02 + (i % 2) * 0.08 + (r() - 0.5) * 0.03, 0.021, '#fbf4e4'); }
        s.strokes(small ? 5 : 3, 240, pale, deep, 0.16, 0.09, 0.3);
        s.rect(-0.86, 1.92, -0.56, 2.16, '#5b4029');             // antler (taken from here, wherever the tines stand)
        s.dot(0.835, 1.528, 0.022, DARK); s.dot(0.843, 1.536, 0.006, '#ffffff');
        s.dot(1.066, 1.42, 0.025, DARK);
      });
      const T = [];
      loft(T, [pent(-0.62, 0.97, 0.06, 0.1, 0.1), pent(-0.4, 0.95, 0.19, 0.21, 0.2), pent(0.02, 0.93, 0.16, 0.18, 0.15), pent(0.36, 0.95, 0.185, 0.22, 0.22), pent(0.57, 1.0, 0.08, 0.14, 0.16)]);
      for (const k of [-1, 1]) {
        loft(T, [round(k * 0.11, 0.84, 0.36, 0.065, 0.09), round(k * 0.11, 0.45, 0.39, 0.036), round(k * 0.11, 0, 0.365, 0.031)], 'last');          // a fore leg
        loft(T, [round(k * 0.125, 0.88, -0.38, 0.07, 0.125), round(k * 0.13, 0.46, -0.52, 0.038), round(k * 0.13, 0, -0.43, 0.032)], 'last');     // a hind leg, bent at the hock
      }
      loft(T, [round(0, 1.06, -0.62, 0.04), round(0, 0.88, -0.74, 0.004)], 'none');                                                                 // the scut
      limb(g, fig, T);
      // the neck and the head turn and lower together
      const N = [];
      loft(N, [round(0, 0.96, 0.44, 0.11, 0.16, 4), round(0, 1.22, 0.64, 0.068, 0.09, 4), round(0, 1.44, 0.76, 0.052, 0.062, 4)], 'none');
      loft(N, [box(0.67, 1.5, 0.064, 0.078, 0.075), box(0.85, 1.5, 0.056, 0.066, 0.062), box(1.07, 1.42, 0.027, 0.03, 0.036)]);
      for (const k of [-1, 1]) {
        N.push([k * 0.052, 1.56, 0.75], [k * 0.056, 1.54, 0.67], [k * 0.21, 1.67, 0.66]);                                                           // an ear
        if (small) continue;
        const A = (x, y, z) => dab([k * x, y, z], -0.71, 2.04);
        N.push(A(0.035, 1.57, 0.73), A(0.072, 1.57, 0.69), A(0.21, 2.0, 0.61));                                                                     // the beam of an antler
        N.push(A(0.098, 1.74, 0.69), A(0.128, 1.83, 0.67), A(0.1, 1.93, 0.83));                                                                     // and its tines
        N.push(A(0.155, 1.86, 0.645), A(0.185, 1.93, 0.63), A(0.32, 1.97, 0.7));
      }
      const neck = limb(g, fig, N, [0, 1.0, 0.48]);
      g.scale.setScalar(small ? 0.62 : 1);
      return { g, neck };
    },
    squirrel(fur = 0xb5582e) {
      const g = body(), pale = mix(fur, 0xfbf0dc, 0.75), deep = mix(fur, 0x2a160c, 0.45), brush2 = mix(fur, 0xf0a060, 0.5);
      const fig = figure('squirrel' + fur, [-0.26, 0.24, 0, 0.56], null, (s) => {
        s.fill(css(fur));
        s.blob(0.0, 0.25, 0.14, 0.04, deep);                     // back
        s.blob(0.07, 0.1, 0.07, 0.1, pale);                      // pale breast and belly
        s.blob(0.18, 0.255, 0.05, 0.03, pale);                   // muzzle
        s.blob(-0.17, 0.33, 0.1, 0.24, brush2, 0.6);             // the brush of the tail, lighter
        s.strokes(23, 110, brush2, deep, 0.22, 0.045, 0.5);
        s.dot(0.158, 0.285, 0.012, DARK); s.dot(0.162, 0.289, 0.004, '#ffffff');
        s.dot(0.214, 0.252, 0.008, DARK);
      });
      const T = [];
      loft(T, [pent(-0.1, 0.09, 0.05, 0.07, 0.08), pent(0.0, 0.13, 0.068, 0.1, 0.12), pent(0.1, 0.19, 0.042, 0.07, 0.085)]);
      loft(T, [box(0.07, 0.275, 0.044, 0.05, 0.045), box(0.15, 0.27, 0.038, 0.044, 0.04), box(0.218, 0.252, 0.012, 0.016, 0.018)]);
      for (const k of [-1, 1]) {
        T.push([k * 0.022, 0.318, 0.1], [k * 0.04, 0.312, 0.07], [k * 0.042, 0.385, 0.08]);                                         // ear
        loft(T, [round(k * 0.035, 0.15, 0.1, 0.018), round(k * 0.03, 0.03, 0.14, 0.012)], 'last');                                          // fore paw
      }
      limb(g, fig, T);
      const B = [], at = [0, 0.1, -0.1];
      loft(B, [round(0, 0.1, -0.1, 0.02, 0.02, 4), round(0, 0.2, -0.16, 0.05, 0.055, 4), round(0, 0.36, -0.17, 0.06, 0.062, 4), round(0, 0.47, -0.11, 0.035, 0.04, 4), round(0, 0.51, -0.06, 0.003, 0.003, 4)], 'none');
      const tail = limb(g, fig, B, at);
      tail.rotation.x = -0.35;
      return { g, tail };
    },
    mouse(fur = 0x9a8876) {
      const g = body(), pale = mix(fur, 0xfaf0e2, 0.7), deep = mix(fur, 0x241812, 0.45), pink = '#d9a9a0';
      const fig = figure('mouse' + fur, [-0.27, 0.17, 0, 0.15], null, (s) => {
        s.fill(css(fur));
        s.blob(0, 0.1, 0.12, 0.02, deep);
        s.blob(0.02, 0.005, 0.12, 0.03, pale);
        s.rect(-0.27, 0, -0.085, 0.15, pink);                    // the tail
        s.blob(0.06, 0.115, 0.03, 0.03, pink, 0.4);              // the ears
        s.strokes(31, 60, pale, deep, 0.2, 0.03);
        s.dot(0.095, 0.062, 0.007, DARK);
        s.dot(0.138, 0.042, 0.006, '#b98078');
      });
      const T = [];
      loft(T, [pent(-0.08, 0.04, 0.024, 0.03, 0.035), pent(-0.01, 0.05, 0.044, 0.05, 0.045), pent(0.07, 0.05, 0.034, 0.04, 0.04), pent(0.142, 0.04, 0.005, 0.007, 0.007)]);
      for (const k of [-1, 1]) T.push([k * 0.016, 0.085, 0.06], [k * 0.05, 0.1, 0.045], [k * 0.034, 0.135, 0.055]);
      limb(g, fig, T);
      const B = [], at = [0, 0.035, -0.08];
      loft(B, [round(0, 0.035, -0.08, 0.008), round(0.012, 0.03, -0.17, 0.005), round(-0.012, 0.012, -0.25, 0.001)].map((r) => r.map(([x, y, z]) => [x, y + (z + 0.08) * 0.05, z])), 'none');
      const tail = limb(g, fig, B, at);
      return { g, tail };
    },
    owl(feather = 0x8a7358) {
      const g = body(), pale = mix(feather, 0xf6ead2, 0.72), deep = mix(feather, 0x20140c, 0.5), turn = Math.PI / 6;
      const fig = figure('owl' + feather, [-0.26, 0.24, 0, 0.82], [-0.28, 0.28], (s, f) => {
        if (s) {
          s.fill(mix(feather, 0x20140c, 0.18));
          for (let i = 0; i < 5; i++) s.line(-0.17, 0.08 + i * 0.062, 0.1, 0.12 + i * 0.062, deep, 2);   // the bars of the wing
          s.blob(-0.02, 0.6, 0.22, 0.1, css(feather));
          s.strokes(41, 90, pale, deep, 0.2, 0.05, 0.4);
          s.rect(0.16, 0.46, 0.24, 0.64, '#d9a03c');             // beak (taken from here)
        } else {
          f.fill(css(feather));
          f.blob(0, 0.22, 0.125, 0.22, pale, 0.5);               // the pale breast
          const r = rng(3);
          for (let row = 0; row < 4; row++) for (let i = -2; i <= 2; i++) { const x = i * 0.046 + (row % 2) * 0.023 + (r() - 0.5) * 0.01, y = 0.08 + row * 0.078; if (Math.abs(x) > 0.11) continue; f.line(x - 0.014, y + 0.016, x, y, deep, 1.5); f.line(x + 0.014, y + 0.016, x, y, deep, 1.5); }
          for (const k of [-1, 1]) {
            f.blob(k * 0.066, 0.555, 0.074, 0.074, pale, 0.35);  // the discs of the face
            f.line(0.004 * k, 0.6, k * 0.145, 0.662, deep, 2.4);  // brow
            f.dot(k * 0.066, 0.558, 0.034, '#f6c85a'); f.dot(k * 0.066, 0.558, 0.017, '#1a110b'); f.dot(k * 0.059, 0.567, 0.006, '#ffffff');
          }
          f.strokes(43, 70, pale, deep, 0.14, 0.04, 0.5);
        }
      });
      const T = [];
      loft(T, [round(0, 0.02, 0, 0.06, 0.05, 6, turn), round(0, 0.17, 0, 0.15, 0.125, 6, turn), round(0, 0.38, 0, 0.145, 0.118, 6, turn), round(0, 0.48, 0.008, 0.1, 0.085, 6, turn)], 'first');
      for (const k of [-1, 1]) {
        const top = [k * 0.152, 0.4, 0.01], back = [k * 0.166, 0.25, -0.115], fore = [k * 0.168, 0.24, 0.045], tip = [k * 0.105, 0.05, -0.125];
        T.push(top, fore, back, fore, tip, back);                                                                                   // a folded wing
      }
      T.push([-0.06, 0.13, -0.1], [0.06, 0.13, -0.1], [0, 0.01, -0.19]);                                                            // tail
      limb(g, fig, T);
      const H = [], at = [0, 0.53, 0], mid = [0, 0.56, 0];
      loft(H, [round(0, 0.45, 0.008, 0.095, 0.08, 6, turn), round(0, 0.545, 0.012, 0.162, 0.124, 6, turn), round(0, 0.655, 0.008, 0.136, 0.104, 6, turn), round(0, 0.705, 0, 0.045, 0.038, 6, turn)]);
      const B = (x, y, z) => dab([x, y, z], 0.2, 0.55), b = [B(-0.026, 0.552, 0.118), B(0.026, 0.552, 0.118), B(0, 0.582, 0.122)], nib = B(0, 0.505, 0.172);
      face(H, b[0], b[1], nib, mid); face(H, b[1], b[2], nib, mid); face(H, b[2], b[0], nib, mid);
      for (const k of [-1, 1]) H.push([k * 0.08, 0.672, 0.035], [k * 0.132, 0.65, 0], [k * 0.152, 0.79, 0]);                         // ear tufts
      const head = limb(g, fig, H, at);
      return { g, head };
    },
  };
}

// the shapes and paint helpers, for the familiars (world/src/places/familiar.js)
export { loft, face, pent, box, round, dab, mix, css, rng, DARK };
