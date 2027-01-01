// The ball itself: ground cut into cubes, the lake whose cubes ride on people's breath, the water that comes down the peak,
// and the bridge of light. Everything here lies in the planet's own axes.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, noise, rng, V } from '../places/kit.js';
import { planetPaint, Shell } from './cubes.js';
import { apart, CELLS, cellOf, dayAt, FALL, FARPOND, frameAt, gridWay, HOUSES, ISLE_R, LAKE, LAMPS, PEAK, R, RISE, SEA, wayOf } from './plan.js';

const C = (...hex) => hex.map((h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; });
const GRASS = C('#5fa64c', '#519648', '#70b455', '#478945'), DUSK = C('#3f7f6a', '#387362', '#4a8c74', '#33695d'), NIGHT = C('#4f7482', '#466876', '#5b808c', '#5a6690'), CLOVER = C('#c98bb4', '#d9a0bd', '#b57bb0', '#e0b27c'), MOSS = C('#8a6aa0', '#9c78b0');
const DIRT = C('#7a5a48', '#6b4d41', '#8a6752'), ROCK = C('#857f9a', '#767090', '#938da8', '#6b6586'), SAND = C('#d8c39a', '#cbb58c'), STONE = C('#b3a9c0', '#a39ab4', '#c0b7cc'), SNOW = C('#e6e2f6', '#d6d2ee'), BED = C('#2c5a86', '#26507a');
const of = (list, k) => list[Math.floor(clamp(k, 0, 0.999) * list.length)];

/** The ground in 96 pieces, so what lies behind the curve is never drawn. */
export function makeGround(ground) {
  const group = new THREE.Group(), paint = planetPaint(), step = CELLS / 4, r = rng(5), { high, info } = ground;
  const a = V(), w = V(), corner = (f, i, j, h) => { gridWay(f, i, j, a).multiplyScalar(R + h); return [a.x, a.y, a.z]; };
  const warm = [...LAMPS.map((l) => [l.way, 3.4, 0.85]), ...HOUSES.map((h) => [h.way, 5, 0.6]), [LAKE.way, 7.5, 0.34]].map(([c, d, k]) => [c, d / R, k, Math.cos(d / R)]);
  for (let f = 0; f < 6; f++) for (let bj = 0; bj < 4; bj++) for (let bi = 0; bi < 4; bi++) {
    const s = new Shell();
    for (let j = bj * step; j < (bj + 1) * step; j++) for (let i = bi * step; i < (bi + 1) * step; i++) {
      const k = f * CELLS * CELLS + j * CELLS + i, h = high[k], at = info[k];
      gridWay(f, i + 0.5, j + 0.5, w);
      const day = dayAt(w), q = r(), n2 = (noise(w.x * 6 + 20, w.y * 6, w.z * 6) - 0.5) * 2.2;
      const near = (di, dj) => { const x = i + di, y = j + dj; return high[x >= 0 && y >= 0 && x < CELLS && y < CELLS ? f * CELLS * CELLS + y * CELLS + x : cellOf(gridWay(f, x + 0.5, y + 0.5, a))]; };
      const N = [near(1, 0), near(-1, 0), near(0, 1), near(0, -1)];
      // what the top is made of
      let top;
      if (h < SEA) top = of(h < -0.9 ? BED : SAND, q);
      else if (at.dPath < 0.85 && apart(w, wayOf(0, 0)) < 14) top = of(STONE, q);
      else if (at.dRoad < 0.8) top = of(STONE, q * 0.99);
      else if (at.dF < 0.9) top = of(C('#4f9ccc', '#458fc2'), q);
      else if (h < SEA + 0.5 && at.dP > PEAK.r * 0.8) top = of(SAND, q);
      else if (at.dP < PEAK.r && h > 6.4 + n2) top = of(SNOW, q);
      else if (at.dP < PEAK.r && (h > 3.4 + n2 * 2 || Math.max(...N) - h > 0.8)) top = of(ROCK, q);
      else { const q2 = (q * 37.7) % 1, t = day + n2 * 0.16 + (q2 - 0.5) * 0.14; top = of(t > 0.02 ? GRASS : t > -0.36 ? DUSK : NIGHT, q); if (day > 0 && n2 + (q2 - 0.5) * 0.3 < -0.34) top = of(CLOVER, q); if (n2 + (q2 - 0.5) * 0.3 > 0.42 && day < 0.1) top = of(MOSS, q); }
      const k2 = 0.93 + q * 0.12, col = top.map((x) => x * k2);
      let glow = 0;
      for (const [c, d, b, cos] of warm) { const e = w.dot(c); if (e > cos) glow = Math.max(glow, b * Math.pow(1 - Math.acos(Math.min(1, e)) / d, 1.3)); }
      glow = Math.min(0.49, glow * 0.5);
      if (at.dF < 0.9) glow = 0.53;
      // shade in the corners where the ground beside it is higher
      const up = (v) => (v > h + 0.01 ? 1 : 0), e = [up(near(-1, -1)), up(near(1, -1)), up(near(1, 1)), up(near(-1, 1))], [px, mx, py, my] = N.map(up), shade = (s1, s2, c) => [1, 0.84, 0.68, 0.55][s1 && s2 ? 3 : s1 + s2 + c];
      s.quad(corner(f, i, j, h), corner(f, i + 1, j, h), corner(f, i + 1, j + 1, h), corner(f, i, j + 1, h), w.toArray(), col, glow, [shade(mx, my, e[0]), shade(px, my, e[1]), shade(px, py, e[2]), shade(mx, py, e[3])]);
      // and its sides, down to the ground beside it
      const ends = [[i + 1, j, i + 1, j + 1], [i, j + 1, i, j], [i + 1, j + 1, i, j + 1], [i, j, i + 1, j]];
      for (let m = 0; m < 4; m++) {
        if (N[m] >= h) continue;
        const [i0, j0, i1, j1] = ends[m], p = gridWay(f, (i0 + i1) / 2, (j0 + j1) / 2, V()).sub(w).normalize(), stony = at.dP < PEAK.r * 0.8 || h - N[m] > 1.2;
        for (let y = h; y > N[m] + 1e-3; y -= RISE * 2) { const low = Math.max(N[m], y - RISE * 2), first = y === h && !stony, c = (first ? top : of(stony ? ROCK : DIRT, r())).map((x) => x * (first ? 0.86 : 0.95 - (h - y) * 0.03)); s.quad(corner(f, i0, j0, low), corner(f, i1, j1, low), corner(f, i1, j1, y), corner(f, i0, j0, y), p.toArray(), c, at.dF < 1.3 && at.dF < 90 ? 0.52 : glow * 0.8, [0.72, 0.72, 1, 1]); }
      }
    }
    if (s.empty) continue;
    const m = new THREE.Mesh(s.make(), paint);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

/** How long the lake remembers a breath, as it travels out: BEATS values, BEAT seconds apart. */
export const BEATS = 48, BEAT = 0.25;
const PACE = 1.35;   // metres a second the breath travels over the water
/**
 * The lake (and the pond on the night side). Every cube of water rides as high as the breath that is passing under it:
 * yours goes out in gold from where you sit, a friend's in pale blue from where they do.
 */
export function makeWater(ground) {
  const U = { uMine: { value: new Float32Array(BEATS) }, uTheirs: { value: new Float32Array(BEATS) }, uFromMe: { value: V(0, 1, 0) }, uFromThem: { value: V(0, 1, 0) }, uBlend: { value: 0 }, uTide: { value: 0 }, uStill: { value: 1 }, uBeat: { value: 0 } };
  const s = new Shell(), a = V(), w = V(), r = rng(8), mids = [], deep = C('#1f5f96', '#24699f', '#1b5588'), low = C('#3f9dbd', '#4aacc6');
  for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++, k++) {
    const h = ground.high[k];
    if (h >= 0.3) continue;
    gridWay(f, i + 0.5, j + 0.5, w);
    const lake = apart(w, LAKE.way) < 18; if (!lake && apart(w, FARPOND.way) > 13) continue;
    if (h >= SEA && !lake) continue;
    const col = of(h > -0.95 ? low : deep, r()).map((x) => x * (0.9 + r() * 0.2)), c = (x, y, up) => { gridWay(f, x, y, a).multiplyScalar(R + SEA + up); return [a.x, a.y, a.z]; }, was = s.p.length / 3;
    s.quad(c(i - 0.03, j - 0.03, 0), c(i + 1.03, j - 0.03, 0), c(i + 1.03, j + 1.03, 0), c(i - 0.03, j + 1.03, 0), w.toArray(), col);   // (a hair over its edges, so no light shows between)
    for (const [i0, j0, i1, j1] of [[i + 1, j, i + 1, j + 1], [i, j + 1, i, j], [i + 1, j + 1, i, j + 1], [i, j, i + 1, j]]) { const p = gridWay(f, (i0 + i1) / 2, (j0 + j1) / 2, V()).sub(w).normalize(); s.quad(c(i0, j0, -0.7), c(i1, j1, -0.7), c(i1, j1, 0), c(i0, j0, 0), p.toArray(), col.map((x) => x * 0.8)); }
    for (let q = was; q < s.p.length / 3; q++) mids.push(w.x, w.y, w.z, r());
  }
  const g = s.make();
  g.setAttribute('aMid', new THREE.Float32BufferAttribute(mids, 4));
  const head = `attribute vec4 aMid; centroid varying vec4 vTide; uniform float uMine[${BEATS}], uTheirs[${BEATS}]; uniform vec3 uFromMe, uFromThem; uniform float uBlend, uTide, uStill, uBeat;`;
  const wave = `{ vec3 mid = aMid.xyz; float dm = acos(clamp(dot(mid, uFromMe), -1.0, 1.0)) * ${R.toFixed(1)}, dt = acos(clamp(dot(mid, uFromThem), -1.0, 1.0)) * ${R.toFixed(1)};
    float km = clamp(1.0 - uBeat + dm / ${(PACE * BEAT).toFixed(4)}, 0.0, ${(BEATS - 2).toFixed(1)}), kt = clamp(1.0 - uBeat + dt / ${(PACE * BEAT).toFixed(4)}, 0.0, ${(BEATS - 2).toFixed(1)}); int im = int(km), it = int(kt);
    float mine = mix(uMine[im], uMine[im + 1], fract(km)) * smoothstep(17.0, 6.0, dm), theirs = mix(uTheirs[it], uTheirs[it + 1], fract(kt)) * smoothstep(17.0, 6.0, dt);
    float lap = 0.05 * uStill * sin(uTime * 1.1 + aMid.w * 6.3) + 0.04 * uStill * sin(uTime * 0.7 + mid.x * 60.0 + mid.z * 41.0);
    float lift = lap + uTide + (mine + theirs) * 0.3; lift = floor(lift * 24.0 + 0.5) / 24.0;
    transformed += mid * lift; vTide = vec4(mine, theirs, lift, uStill * step(0.985, fract(aMid.w * 7.31 + floor(uTime * 1.5 + aMid.w * 9.0) * 0.377))); }`;
  const tint = `{ float crest = smoothstep(0.35, 0.95, max(vTide.x, vTide.y)); vec3 gold = vec3(1.0, 0.58, 0.16), blue = vec3(0.2, 0.75, 1.0);
    vec3 hue = (gold * vTide.x + blue * vTide.y) / max(vTide.x + vTide.y, 0.001); hue = mix(hue, vec3(1.0, 0.72, 0.62), uBlend * min(vTide.x, vTide.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, hue, crest * 0.5); diffuseColor.rgb += step(0.5, vTide.w) * vec3(0.22, 0.3, 0.38); }`;
  const paint = planetPaint({ head, wave, tint, uniforms: U }), mesh = new THREE.Mesh(g, paint);
  // (a breath glows a little as it goes out, so it is seen at dusk too)
  const was = paint.onBeforeCompile;
  paint.onBeforeCompile = (sh) => { was(sh); sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.directDiffuse *= lit;', 'reflectedLight.directDiffuse *= lit; totalEmissiveRadiance += diffuseColor.rgb * (0.08 + 0.2 * smoothstep(0.4, 1.0, max(vTide.x, vTide.y)));'); };
  mesh.receiveShadow = true;
  return { mesh, U };
}

/** The water coming down the peak: cubes that keep to the ground as it steps down, all the way to the lake. */
export function makeFall(ground, count = 300) {
  const box = new Shell(), c = [0.5, 0.74, 0.95]; const h = 0.5;
  for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) { const p = (a, b) => [0, 1, 2].map((k) => (n[k] + u[k] * a + v[k] * b) * h); box.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), n, c, 0.6); }
  const mesh = new THREE.InstancedMesh(box.make(), planetPaint(), count), r = rng(6), drops = Array.from({ length: count }, () => ({ k: r(), side: (r() - 0.5) * 1.5, size: 0.14 + r() * 0.26, pace: 0.75 + r() * 0.5 }));
  const w = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), scale = V(), across = FALL[0].clone().cross(FALL[59]).normalize(), long = apart(FALL[0], FALL[59]);
  mesh.frustumCulled = false;
  const update = (dt) => {
    drops.forEach((d, i) => {
      d.k += (dt * 3.4 * d.pace) / long; if (d.k >= 1) d.k -= 1;
      w.lerpVectors(FALL[0], FALL[59], d.k).addScaledVector(across, d.side / R).normalize();
      const g = Math.max(SEA, ground.heightAt(w)), fall = d.y === undefined || d.k < 0.02 ? g : Math.max(g, d.y - dt * 7); d.y = fall;
      p.copy(w).multiplyScalar(R + fall + d.size * 0.35); m.compose(p, frameAt(w, q), scale.setScalar(d.size * Math.min(1, d.k * 12)).setY(d.size * (1 + Math.min(3, (fall - g) * 2)))); mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

/** The bridge from the shore to the tree's island. `rows` of it stand; each row comes up out of the water by itself. */
export function makeBridge(ground) {
  let from = 10; while (ground.heightAt(wayOf(0, -from)) > 0.1 && from < 20) from += 0.1;
  let to = -LAKE.z - ISLE_R - 1.5; while (ground.heightAt(wayOf(0, -to)) < 0.3 && to < 26) to += 0.1;
  const LONG = 0.5, n = Math.ceil((to - from) / LONG) + 1, ACROSS = 4, top = 0.34, box = new Shell(), h = 0.5;
  for (const [nn, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) { const p = (a, b) => [0, 1, 2].map((k) => (nn[k] + u[k] * a + v[k] * b) * h * 0.94); box.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), nn, [0.8, 0.95, 1], 0.58); }
  const mesh = new THREE.InstancedMesh(box.make(), planetPaint(), n * (ACROSS + 2)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V(), w = V(), gold = new THREE.Color(), up = new Float32Array(n);
  mesh.frustumCulled = false; mesh.visible = false;
  let want = 0, clock = 0;
  const draw = () => { for (let i = 0, k = 0; i < n; i++) for (let a = 0; a < ACROSS + 2; a++, k++) { const post = a >= ACROSS, x = post ? (a === ACROSS ? -1.2 : 1.2) : (a - 1.5) * 0.5; w.copy(wayOf(x, -(from + i * LONG))); const e = up[i], arch = 0.5 * Math.sin((i / (n - 1)) * Math.PI), y = top + arch - (1 - e) * 1.2 + 0.03 * Math.sin(clock * 1.7 + i * 0.7), size = post ? (i % 2 ? 0 : 0.22) : 0.5; p.copy(w).multiplyScalar(R + y - (post ? -0.14 : size / 2)); m.compose(p, frameAt(w, q), s.setScalar(size * e)); mesh.setMatrixAt(k, m); mesh.setColorAt(k, gold.set(post ? '#ffe7ad' : (i + a) & 1 ? '#8fdcf0' : '#a9c4ff').multiplyScalar(0.55 + 0.45 * e)); } mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; };
  return {
    mesh, rows: n, from, to, top,
    get want() { return want; }, set want(k) { want = clamp(k, 0, n); },
    get whole() { return want >= n; },
    /** The height of the bridge at a place, or null where none of it stands. */
    heightAt(x, z) { const i = Math.round((-z - from) / LONG); if (i < 0 || i >= n || Math.abs(x) > 1.1 || up[i] < 0.9) return null; return top + 0.5 * Math.sin((i / (n - 1)) * Math.PI); },
    update(dt) { if (!want) return; clock += dt; mesh.visible = true; for (let i = 0; i < n; i++) up[i] += ((i < want ? 1 : 0) - up[i]) * Math.min(1, dt * 2.6); draw(); },
  };
}
