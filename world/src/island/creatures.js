// The creatures of the island: butterflies over the flowers, gulls that turn above the shore and keep you company in the
// air, and the whale out at sea. The graphics card moves them all from the clock; each kind is one draw, or two.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, ease, lerp, rng, taperTube, TAU, V } from '../places/kit.js';
import { paint, U } from './light.js';
import { FACE, QUAD, swarm } from './swarm.js';

/** Where a list of [when, how much] stands at `t`. */
const along = (list, t) => { for (let i = 1; i < list.length; i++) if (t <= list[i][0]) return lerp(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0]))); return list.at(-1)[1]; };

// ---- butterflies ---------------------------------------------------------------------------------------------------------
/** Each keeps to its own flowers. A wing is a flat card; the fore wing, the hind wing and their marks are painted on it. */
export function butterflies(plants, many) {
  const r = rng(91), homes = [], list = [], c = new THREE.Color(), C = ['#f4b43c', '#f07c34', '#6f9cf0', '#f6f0e6', '#e87fb0', '#a884ea'];
  for (const g of plants.groups) if (['flowers', 'lilac'].includes(g.name)) for (let i = 0; i < g.n; i++) homes.push(g.at.subarray(i * 4, i * 4 + 3));
  for (let i = 0; i < many && homes.length; i++) { const h = homes[Math.floor(r() * homes.length)]; c.set(r.pick(C)); list.push([[h[0], h[1], h[2], r() * TAU], [c.r, c.g, c.b, r.in(0.1, 0.16)]]); }
  // (x: how far from the body, z: along it; the body itself is told apart by 4 more in z)
  const pos = [], idx = [], strip = (rows) => { const k = pos.length / 3; for (const [a, b] of rows) pos.push(...a, ...b); for (let i = 0; i < rows.length - 1; i++) { const j = k + i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } };
  for (const s of [-1, 1]) strip([0, 0.5, 1.08].map((x) => [[s * x, 0, 0.86], [s * x, 0, -0.8]]));
  const slim = [[0.36, 0.012], [0.2, 0.05], [-0.05, 0.05], [-0.42, 0.01]]; strip(slim.map(([z, w]) => [[-w, 0.02, z + 4], [w, 0.02, z + 4]])); strip(slim.map(([z, w]) => [[0, 0.02 - w, z + 4], [0, 0.02 + w, z + 4]]));
  return swarm(['home', 'tone'], list, { pos, idx }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 home, tone; varying vec3 vP, vN, vC; varying vec3 vW; varying float vK;
    vec3 way(float t) { float k = home.w; return home.xyz + vec3(sin(t * 0.5 + k) * 1.7 + sin(t * 1.3 + k * 3.0) * 0.6, 0.75 + sin(t * 0.9 + k * 2.0) * 0.35 + sin(t * 2.6 + k) * 0.12, cos(t * 0.43 + k) * 1.7 + cos(t * 1.1 + k * 2.0) * 0.6); }
    void main() { float t = uTime * 1.1 + home.w * 9.0, far, body = step(2.0, position.z); vec3 p = way(t), d = way(t + 0.12) - p; float a = atan(d.x, d.z), s = sign(position.x), w = abs(position.x);
      // (a burst of beats, then a glide with the wings held up a little; the tips come after)
      float glide = smoothstep(0.35, 0.8, sin(uTime * 0.9 + home.w * 5.0)), turn = uTime * 13.0 + home.w * 7.0, f = mix(0.1 + 1.15 * (0.5 + 0.5 * sin(turn)), 0.36 + 0.07 * sin(uTime * 3.0 + home.w), glide) - 0.3 * max(0.0, w - 0.4) * cos(turn) * (1.0 - glide);
      vec3 q = body > 0.5 ? position - vec3(0.0, 0.0, 4.0) : vec3(s * w * cos(f), w * sin(f), position.z), n = body > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(-s * sin(f), cos(f), 0.0);
      q = vec3(q.x * cos(a) + q.z * sin(a), q.y, q.z * cos(a) - q.x * sin(a)); far = distance(p, uEye); vK = 1.0 - smoothstep(38.0, 56.0, far);
      // (far off a little larger, or nobody would see them; right before the eye they fold away)
      vP = p + q * tone.w * (1.0 + smoothstep(8.0, 40.0, far)) * step(0.001, vK) * smoothstep(0.5, 1.1, far); vW = vec3(w, position.z, body); vN = vec3(n.x * cos(a), n.y, -n.x * sin(a)); vC = tone.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec3 vP, vN, vC; varying vec3 vW; varying float vK;
    vec2 lobe(vec2 p, vec2 c, float a, vec2 r) { p -= c; p = vec2(p.x * cos(a) + p.y * sin(a), p.y * cos(a) - p.x * sin(a)); p.y /= 1.0 + 0.42 * p.x / r.x; return p / r; }
    void main() { fade(vK); vec3 c = vec3(0.03, 0.02, 0.022);
      if (vW.z < 0.5) {
        vec2 f = lobe(vW.xy, vec2(0.52, 0.34), 0.6, vec2(0.6, 0.25)), h = lobe(vW.xy, vec2(0.36, -0.27), -0.72, vec2(0.47, 0.27)); float round = atan(h.y, h.x), df = length(f), dh = length(h) + 0.05 * cos(round * 9.0) * smoothstep(-0.2, 0.5, h.x), e = min(df, dh); if (e > 1.0) discard;
        float close = smoothstep(15.0, 4.0, distance(vP, cameraPosition)); vec2 q = df < dh ? f : h; float vein = smoothstep(0.82, 1.0, cos(atan(vW.y - 0.03, vW.x + 0.04) * 21.0)), dot1 = length((q - vec2(0.3, 0.05)) * vec2(1.0, 0.8));
        c = vC * mix(0.5, 1.12, smoothstep(-0.95, 0.35, q.x)); c = mix(c, c * 0.3, close * vein * 0.65); c = mix(c, vec3(0.022, 0.015, 0.02), smoothstep(0.64, 0.8, e));
        c = mix(c, vec3(0.022, 0.015, 0.02), smoothstep(0.24, 0.2, dot1) * (df < dh ? 0.9 : 0.55)); c = mix(c, vec3(0.95, 0.88, 0.74), smoothstep(0.1, 0.07, dot1) * 0.9);
        c = mix(c, vec3(0.95, 0.88, 0.76), close * smoothstep(0.075, 0.035, abs(e - 0.88)) * smoothstep(0.25, 0.7, cos(atan(q.y, q.x) * 12.0)));
      }
      vec3 n = normalize(vN); if (dot(n, cameraPosition - vP) < 0.0) n = -n; gl_FragColor = vec4(air(lit(c, n, vP, 1.0, vec3(0.0), 0.6, 0.0), vP), 1.0); }` }));
}

// ---- gulls ---------------------------------------------------------------------------------------------------------------------
/** Rings of them over the shore and the great Tree. White, a grey back, black at the wing tips, and long still glides. */
export function gulls() {
  const r = rng(101), list = [], ring = (x, z, y, rad, n, speed) => { for (let i = 0; i < n; i++) list.push([[x, y + r.in(-3, 4), z, rad * r.in(0.75, 1.25)], [(i / n) * TAU + r.in(-0.3, 0.3), speed * r.in(0.92, 1.1), r.in(0.8, 1.1), r() * TAU]]); };
  ring(96, -40, 34, 30, 9, 0.16); ring(100, 72, 17, 21, 7, -0.24); ring(-50, 60, 30, 46, 8, 0.12); ring(-24, -24, 44, 34, 6, 0.17); ring(10, -90, 26, 30, 7, -0.18);
  const pos = [], nor = [], idx = [], put = (g) => { const k = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...[...g.index.array].map((i) => i + k)); };
  const sheet = (rows, up) => { const k = pos.length / 3, n = rows[0].length; for (const row of rows) for (const p of row) { pos.push(...p); nor.push(0, up, 0); } for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = k + i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } };
  const girth = [0.012, 0.05, 0.085, 0.11, 0.118, 0.105, 0.08, 0.074, 0.076, 0.05, 0.022];
  put(taperTube([V(0, 0.03, -0.56), V(0, 0.015, -0.25), V(0, 0, 0.05), V(0, 0.03, 0.36), V(0, 0.055, 0.62)], girth, { seg: 16, round: 9 })); put(taperTube([V(0, 0.052, 0.6), V(0, 0.05, 0.68), V(0, 0.026, 0.745)], [0.024, 0.018, 0.004], { seg: 3, round: 6 }));
  sheet([-1, -0.5, 0, 0.5, 1].map((a) => [[a * 0.05, 0.03, -0.42], [Math.sin(a * 0.42) * 0.36, 0.025, -0.42 - Math.cos(a * 0.42) * 0.36]]), 2);
  // (a wing: out from the shoulder, forward to the wrist, then swept back to the tip; three points across it)
  const lead = [[0, 0.2], [0.3, 0.27], [0.62, 0.36], [0.95, 0.27], [1.25, 0.1], [1.56, -0.16]], back = [[0, -0.2], [0.3, -0.12], [0.62, -0.06], [0.95, -0.1], [1.25, -0.17], [1.56, -0.21]];
  for (const s of [-1, 1]) sheet([0.04, 0.2, 0.36, 0.5, 0.62, 0.78, 0.95, 1.12, 1.28, 1.42, 1.56].map((x) => { const a = along(lead, x), b = along(back, x); return [[s * x, 0.03, a], [s * x, 0.05, lerp(a, b, 0.35)], [s * x, 0.02, b]]; }), 2);
  return swarm(['round', 'how'], list, { pos, nor, idx }, paint({ side: THREE.DoubleSide, vertex: `attribute vec4 round, how; varying vec3 vP, vN, vQ; varying float vPart;
    void main() { float a = how.x + uTime * how.y, rest = smoothstep(-0.45, 0.25, sin(uTime * 0.37 + how.w)), beat = uTime * 7.4 + how.w * 3.0, f = sin(beat) * mix(0.6, 0.04, rest) + 0.12, g = f * 1.5 - 0.34 - 0.5 * cos(beat) * (1.0 - rest), wing = step(1.5, normal.y) * step(-0.4, position.z), s = sign(position.x), w = max(abs(position.x) - 0.05, 0.0) * wing;
      vec3 q = position; float slope = w > 0.6 ? g : f; q.x = s * (abs(position.x) - w + (w > 0.6 ? 0.6 * cos(f) + (w - 0.6) * cos(g) : w * cos(f))); q.y += w > 0.6 ? 0.6 * sin(f) + (w - 0.6) * sin(g) : w * sin(f);
      vec3 n = wing > 0.5 ? vec3(-s * sin(slope), cos(slope), -0.12) : normalize(normal);
      q *= how.z; float dir = sign(how.y), bank = 0.3 * dir, cb = cos(bank), sb = sin(bank); q = vec3(q.x * cb + q.y * sb, q.y * cb - q.x * sb, q.z); n = vec3(n.x * cb + n.y * sb, n.y * cb - n.x * sb, n.z);
      float rad = round.w * (1.0 + 0.12 * sin(uTime * 0.11 + how.w)); vec3 c = round.xyz + vec3(cos(a) * rad, sin(uTime * 0.19 + how.w * 2.0) * 2.4, sin(a) * rad), fwd = vec3(-sin(a), 0.0, cos(a)) * dir, side = vec3(fwd.z, 0.0, -fwd.x);
      vP = c + side * q.x + vec3(0.0, q.y, 0.0) + fwd * q.z; vN = side * n.x + vec3(0.0, n.y, 0.0) + fwd * n.z; vQ = position; vPart = step(1.5, normal.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: `varying vec3 vP, vN, vQ; varying float vPart;
    void main() { vec3 n = normalize(vN), white = vec3(0.86, 0.86, 0.87), grey = vec3(0.36, 0.41, 0.5), c = white; bool under = dot(n, cameraPosition - vP) < 0.0; if (under) n = -n; float w = abs(vQ.x), close = smoothstep(46.0, 12.0, distance(vP, cameraPosition));
      if (vPart > 0.5) { // wings and tail: grey above with a white edge behind, black to the tips with a white mark in it
        if (vQ.z > -0.42) { float edge = mix(-0.17, -0.09, smoothstep(0.0, 0.55, w)) - 0.09 * smoothstep(0.7, 1.4, w), behind = vQ.z - edge; c = under ? white * 0.92 : mix(white, grey, smoothstep(0.0, 0.05, behind)); float tip = smoothstep(1.16, 1.3, w + 0.25 * vQ.z); c = mix(c, under ? vec3(0.16) : vec3(0.025, 0.026, 0.03), tip); c = mix(c, white, smoothstep(0.06, 0.035, length(vec2(w - 1.44, (vQ.z + 0.12) * 1.3))));
          c *= 1.0 - close * 0.3 * smoothstep(0.12, 0.0, abs(fract(w * 13.0 + vQ.z * 1.4) - 0.5)) * smoothstep(0.16, 0.02, behind); }
        else c *= 1.0 - close * 0.22 * smoothstep(0.14, 0.0, abs(fract(atan(vQ.x, -vQ.z - 0.4) * 5.2) - 0.5));
      } else { c = mix(white, grey, smoothstep(0.035, 0.075, vQ.y) * smoothstep(0.26, 0.16, vQ.z) * smoothstep(-0.44, -0.36, vQ.z)); c = mix(c, vec3(0.9, 0.5, 0.06), smoothstep(0.612, 0.618, vQ.z)); c = mix(c, vec3(0.02), smoothstep(0.019, 0.014, length(vQ.zy - vec2(0.53, 0.075)))); }
      gl_FragColor = vec4(air(lit(c, n, vP, 1.0, vec3(0.0), vPart * 0.3, 0.0), vP), 1.0); }` }));
}

// ---- the whale ------------------------------------------------------------------------------------------------------------------
const LONG = 11, WHERE = [[150, 40], [-60, 128], [146, -78], [20, -138], [-162, 10], [60, 132]], EVERY = 44, OUT = 3.5, SIZE = 1.3;
/**
 * Once every three quarters of a minute, somewhere new around the shore: it rolls, blows and shows its tail, and every other
 * time it leaps, whole, and falls back in its own spray. It can also be asked to leap (`leap`), for whoever comes in over
 * the water.
 */
export function whale() {
  const deep = (t) => 1.42 * Math.sin(Math.min(1, t * 1.9 + 0.07) * Math.PI * 0.5) * (1 - clamp((t - 0.34) / 0.66) ** 1.35) + 0.12, p = [], n = [], idx = [], part = [];
  const put = (g, k, scale = [1, 1, 1], at = [0, 0, 0], turn = null) => { if (turn) g.rotateY(turn); g.scale(...scale); g.translate(...at); g.computeVertexNormals(); const b = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); idx.push(...[...g.index.array].map((i) => i + b)); for (let i = 0; i < g.attributes.position.count; i++) part.push(k); };
  put(taperTube([V(0, -0.1, LONG * 0.5), V(0, 0.05, LONG * 0.4), V(0, 0.16, LONG * 0.2), V(0, 0.1, 0), V(0, 0.02, -LONG * 0.25), V(0, 0, -LONG * 0.5)], deep, { seg: 48, round: 22 }), 0);
  for (const s of [-1, 1]) {
    put(taperTube([V(0, 0, 0), V(s * 1.1, 0, 0.12), V(s * 2.3, 0, -0.45), V(s * 3.5, 0, -1.45)], (t) => 0.5 * (1 - t * 0.72) + 0.03, { seg: 14, round: 8 }), 1, [1, 0.24, 1], [s * 1.0, -0.62, LONG * 0.2]); // a long flipper
    put(taperTube([V(0, 0, 0.2), V(s * 0.8, 0, -0.02), V(s * 1.7, 0, -0.42), V(s * 2.4, 0, -0.95)], (t) => 0.5 * (1 - t * 0.86) + 0.02, { seg: 12, round: 8 }), 2, [1, 0.16, 1], [0, 0, -LONG * 0.5]); // half a tail
  }
  put(taperTube([V(0, 0, 0), V(0, 0.34, -0.22), V(0, 0.62, -0.62)], (t) => 0.42 * (1 - t * 0.92), { seg: 8, round: 8 }), 0, [0.3, 1, 1], [0, 1.02, -LONG * 0.13]);
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['part', part, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx);
  const uDive = { value: 0 }, uArch = { value: 1 }, body = new THREE.Mesh(g, paint({ side: THREE.DoubleSide, uniforms: { uDive, uArch }, vertex: 'attribute float part; varying vec3 vP, vN, vQ; varying float vPart; uniform float uDive, uArch; void main() { vec3 q = position; float a = sin(uTime * 1.3 - q.z * 0.3) * 0.02 * max(0.0, -q.z); q.y += a - q.z * q.z * 0.028 * uArch; q.y += max(0.0, -q.z - 2.6) * max(0.0, uDive) * 0.72; if (part > 0.5 && part < 1.5) { float w = abs(q.x) - 1.0; q.y += w * (0.22 * sin(uTime * 1.1) - 0.1 + 0.34 * (1.0 - uArch)); } vQ = position; vPart = part; vec4 w = modelMatrix * vec4(q, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * (normal + vec3(0.0, 0.0, q.z * 0.05 * normal.y * uArch))); gl_Position = projectionMatrix * viewMatrix * w; }', fragment: `varying vec3 vP, vN, vQ; varying float vPart;
    void main() { if (vP.y < -0.4) discard; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float spots = noise2(vQ.xz * 2.4), fine = noise2(vQ.zx * 9.0 + vQ.y * 5.0);
      // (a dark back; under the chin and the chest white, folded into long pleats; the flippers white below, like the tail)
      float belly = vPart > 0.5 ? smoothstep(0.2, -0.3, n.y) * (0.6 + 0.4 * smoothstep(0.35, 0.6, spots)) : smoothstep(-0.1, -0.5, vQ.y + 0.35 * (spots - 0.5)) * smoothstep(-3.8, -2.2, vQ.z), pleat = vPart > 0.5 ? 1.0 : 0.62 + 0.38 * smoothstep(-0.5, 0.5, cos(atan(vQ.x, -vQ.y) * 34.0));
      vec3 c = mix(vec3(0.03, 0.05, 0.085), vec3(0.56, 0.58, 0.58) * pleat, belly); c *= 0.72 + 0.56 * spots; c = mix(c, vec3(0.5, 0.5, 0.46), smoothstep(0.78, 0.86, fine) * smoothstep(2.6, 4.6, vQ.z) * 0.6);
      float shut = smoothstep(0.05, 0.0, abs(vQ.y + 0.34 - 0.05 * (vQ.z - 3.0))) * smoothstep(2.6, 3.0, vQ.z) * step(vPart, 0.5); c *= 1.0 - 0.7 * shut; c = mix(c, vec3(0.01), smoothstep(0.09, 0.06, length(vec2(vQ.z - 2.7, vQ.y + 0.3))) * step(vPart, 0.5));
      gl_FragColor = vec4(air(lit(c, normalize(n + (fine - 0.5) * 0.16), vP, 1.0, vec3(0.0), 0.0, 0.16 + 0.34 * spots * spots), vP), 1.0); }` }));
  // breath, the white water at its sides, and what flies up when it leaps; and the foam that is left lying
  const r = rng(131), own = { uBlow: { value: 0 }, uFoam: { value: 0 }, uUp: { value: 99 }, uDown: { value: 99 }, uOut: { value: new THREE.Vector3() }, uIn: { value: new THREE.Vector3() }, uHead: { value: new THREE.Vector3(0, 0, 1) } }, kinds = [[0, 46], [1, 40], [2, 60], [3, 190]];
  const drops = swarm(['one'], kinds.flatMap(([k, many]) => Array.from({ length: many }, () => [[r() * TAU, r(), r.in(0.6, 1.2), k + r() * 0.98]])), QUAD, paint({ transparent: true, depthWrite: false, uniforms: own, vertex: `attribute vec4 one; uniform float uBlow, uFoam, uUp, uDown; uniform vec3 uOut, uIn, uHead; varying vec2 vQ; varying float vK, vR; varying vec3 vP;
    void main() { ${FACE} float kind = floor(one.w), e = fract(one.w), s = 1.0; vec3 c = modelMatrix[3].xyz, ring = vec3(cos(one.x), 0.0, sin(one.x)), p; vK = 0.0; vR = e; bool flat1 = false;
      if (kind < 0.5) { float t = clamp(uBlow * 1.3 - one.y * 0.3, 0.0, 1.0); p = c + uHead * 4.7 + ring * (0.15 + t * 1.4 * one.y) + vec3(0.0, 1.4 + (t * 12.0 - t * t * 8.0) * one.z, 0.0) + vec3(0.7, 0.0, 0.3) * t * t; vK = uBlow > 0.0 ? smoothstep(0.0, 0.1, t) * (1.0 - t) * 0.5 : 0.0; s = 0.35 + t * 1.5; }
      else if (kind < 1.5) { p = c + uHead * (one.y - 0.5) * 14.0 + ring * (1.9 + one.z); p.y = 0.13; vK = uFoam * 0.5; s = 1.7 * one.z; flat1 = true; }
      else { bool up = kind < 2.5; float t = up ? uUp : uDown, vy = (up ? 5.2 : 7.6) * (0.5 + one.y) * one.z, live = vy / 4.9; vec3 from = up ? uOut : uIn; p = from + ring * ((up ? 1.5 : 2.4) + (up ? 1.8 : 5.0) * e * t) + uHead * (one.y - 0.5) * (up ? 2.6 : 9.0) + vec3(0.0, vy * t - 4.9 * t * t, 0.0); float a = t / live; vK = t > 0.0 && a < 1.0 ? smoothstep(0.0, 0.08, a) * (1.0 - a * a) * 0.62 : 0.0; s = (0.5 + 1.4 * a) * (up ? 0.9 : 1.3) * one.z; }
      vK *= smoothstep(1.0, 7.0, distance(p, cameraPosition)); vQ = position.xy * 2.0; vP = p + (flat1 ? vec3(position.x, 0.0, position.y) : right * position.x + up * position.y) * s * 1.6 * step(0.001, vK); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragment: 'varying vec2 vQ; varying float vK, vR; varying vec3 vP; void main() { float r = length(vQ); float k = smoothstep(1.05, -0.1, r + (noise2(vQ * 2.2 + vR * 40.0) * 0.5 + noise2(vQ * 6.0 + vR * 90.0) * 0.5 - 0.35) * 0.8) * vK; if (k < 0.01) discard; gl_FragColor = vec4(air((uSunC * 0.42 + uUpC) * 0.95, vP), k); }' }));
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint({ transparent: true, depthWrite: false, uniforms: { uDown: own.uDown, uIn: own.uIn }, vertex: 'varying vec2 vQ; varying vec3 vP; uniform float uDown; uniform vec3 uIn; void main() { vQ = position.xz * 2.0; vP = vec3(uIn.x, 0.1, uIn.z) + position * (8.0 + 15.0 * sqrt(max(uDown, 0.0))); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragment: 'varying vec2 vQ; varying vec3 vP; uniform float uDown; void main() { float r = length(vQ); if (r > 1.0 || uDown <= 0.0) discard; float lace = noise2(vP.xz * 1.1 + uDown * 0.2) * 0.55 + noise2(vP.xz * 3.4 - uDown * 0.15) * 0.45, k = smoothstep(0.35 + uDown * 0.055, 0.62 + uDown * 0.05, lace + 0.34 * (1.0 - r)) * smoothstep(1.0, 0.7, r) * smoothstep(8.5, 3.0, uDown); if (k < 0.01) discard; gl_FragColor = vec4(air((uSunC * 0.42 + uUpC) * 0.92, vP), k * 0.8); }' }));
  const root = new THREE.Group(), it = new THREE.Group(); it.scale.setScalar(SIZE); it.add(body, drops); root.add(it, wash); for (const m of [body, drops, wash]) m.frustumCulled = false; drops.renderOrder = 7; wash.renderOrder = 5;
  let asked = null; const now = () => U.uTime.value;
  return { root, /** Leaps at x, z, heading `away` (radians, like a yaw), breaking the water `soon` seconds from now; `side`: 1 or -1, which way it turns over. */
    leap(x, z, away, soon = 1, side = 1) { asked = { x, z, away, side, from: now() + soon - OUT }; },
    /** Where a leap that was asked for is to be seen just now ([x, y, z]), from a moment before it until the splash has fallen. */
    seen() { const at = asked ? now() - asked.from : -1; return at > OUT - 1.3 && at < OUT + 4 ? [asked.x, 2.5, asked.z] : null; }, tick(t) {
    if (asked && t - asked.from > 17) asked = null;
    const k = Math.floor(t / EVERY), at = t - (asked?.from ?? k * EVERY), [x, z] = asked ? [asked.x, asked.z] : WHERE[((k * 5) % 6 + 6) % 6], away = asked?.away ?? k * 1.7, S = Math.sin(away), C = Math.cos(away), leaps = asked || ((k % 2) + 2) % 2 === 1;
    root.visible = at < 17; if (!root.visible) return; body.visible = true; own.uHead.value.set(S, 0, C); own.uBlow.value = own.uFoam.value = uDive.value = 0; own.uUp.value = own.uDown.value = 99; uArch.value = 1;
    if (!leaps) { // a slow roll: the back, the breath, and then the tail, held up while it goes down
      const s = clamp(at / 16), go = lerp(-9, 7, ease(s * 0.9) / ease(0.9)), y = along([[0, -3.6], [0.2, -0.3], [0.36, 0.2], [0.56, -0.2], [0.72, -1.7], [0.88, -3.3], [1, -9]], s);
      it.position.set(x + S * go * SIZE, y * SIZE, z + C * go * SIZE); it.rotation.set(along([[0, -0.18], [0.36, 0], [0.56, 0.16], [0.72, 0.62], [0.88, 1.05], [1, 1.3]], s), away, 0, 'YXZ'); uArch.value = lerp(1, 0.35, ease((s - 0.6) / 0.3)); uDive.value = 0.3 * ease((s - 0.56) / 0.16) * (1 - ease((s - 0.76) / 0.16));
      own.uBlow.value = clamp((s - 0.24) / 0.32); own.uFoam.value = ease(s * 5) * (1 - ease((s - 0.6) / 0.2)); return;
    }
    // the leap: out at a steep slant, turning over as it goes, and down on its side
    const s = clamp((at - 3) / 3.9), go = lerp(-7, 6, s), y = -8.4 + 13.6 * Math.sin(Math.PI * (0.06 + 0.9 * s)) ** 0.85; it.position.set(x + S * go * SIZE, y * SIZE, z + C * go * SIZE); it.rotation.set(-lerp(1.12, -0.42, ease(s)), away, 2.1 * (asked?.side ?? 1) * ease(clamp((s - 0.16) / 0.8)), 'YXZ'); uArch.value = lerp(0.1, -0.55, s);
    own.uOut.value.set(x - S * 5.7, 0, z - C * 5.7); own.uIn.value.set(x + S * 7, 0, z + C * 7); own.uUp.value = at - OUT; own.uDown.value = at - 6.15; body.visible = s > 0 && s < 1;
  } };
}
