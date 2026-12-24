// The sky over the island: its colours come from the hour (light.js), with painted cloud, stars and a moon; and real
// clouds that hang among the hills, soft enough to fly through.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp, rng, TAU } from '../places/kit.js';
import { paint, SHADE, U } from './light.js';

export function createSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `${SHADE}
      varying vec3 vD;
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm3(vec3 p) { return n3(p) * 0.5 + n3(p * 2.1) * 0.27 + n3(p * 4.3) * 0.15 + n3(p * 8.7) * 0.08; }
      void main() { vec3 d = normalize(vD); float y = d.y; vec3 c = skyBase(d); float clear = 1.0, s = max(dot(d, uSunDir), 0.0);
        if (y > -0.05) {
          // long brushed cloud, lit from the sun's side
          vec3 q = vec3(d.x, y * 3.2, d.z) * 2.6 + vec3(uTime * 0.0035, 0.0, uTime * 0.001); float w = fbm3(q * 0.7), f = fbm3(q + w * 0.9), e = fbm3(q + w * 0.9 + uSunDir * 0.22);
          float k = smoothstep(1.0 - uCloudK, 1.22 - uCloudK * 0.7, f + 0.22) * smoothstep(0.85, 0.12, y) * smoothstep(-0.05, 0.05, y), rim = clamp((f - e) * 4.0 + 0.55, 0.0, 1.4);
          vec3 cloud = uCloudC * (0.55 + 0.55 * rim) + uGlow * (pow(s, 5.0) * 0.4 * rim); c = mix(c, cloud, k * 0.86); clear = 1.0 - k;
        }
        c += uGlow * (pow(s, 1400.0) * 9.0 * (1.0 - uMoonK) + pow(s, 220.0) * 0.8 * (1.0 - uMoonK)) * clear;
        if (uStars > 0.01 && y > 0.0) {
          float up = smoothstep(0.02, 0.3, y) * clear, band = 0.0;
          if (uMilky > 0.01) { float b = dot(d, normalize(vec3(0.62, 0.42, -0.35))); band = exp(-b * b * 26.0); float dust = fbm3(d * 7.0); c += (vec3(0.36, 0.26, 0.6) * band * (0.35 + dust) + vec3(0.9, 0.75, 0.95) * pow(band, 3.0) * smoothstep(0.45, 0.8, dust) * 0.35) * uMilky * up; }
          for (int i = 0; i < 2; i++) { float sc = i == 0 ? 75.0 : 170.0; vec3 g = d * sc, id = floor(g); float r = h3(id + float(i) * 7.0), on = step(1.0 - (i == 0 ? 0.035 : 0.05 + band * 0.2 * uMilky), r);
            vec3 ce = fract(g) - 0.5 - (vec3(h3(id + 3.0), h3(id + 5.0), h3(id + 9.0)) - 0.5) * 0.5; float st = exp(-dot(ce, ce) * (i == 0 ? 46.0 : 34.0)), tw = 0.65 + 0.35 * sin(uTime * (1.0 + r * 60.0 - 57.0) + r * 900.0);
            c += mix(vec3(0.75, 0.83, 1.0), vec3(1.0, 0.88, 0.7), h3(id + 11.0)) * on * st * tw * (i == 0 ? 2.6 : 1.1) * uStars * up; }
        }
        if (uMoonK > 0.01) { float a = acos(clamp(dot(d, uMoon), -1.0, 1.0)), R = 0.036; vec3 t = d - uMoon; float face = 0.86 + 0.14 * fbm3(t * 73.0 + 4.0) * 2.0 - 0.1; vec3 mc = vec3(1.0, 0.86, 0.62); c = mix(c, mc * 2.1 * face, smoothstep(R, R * 0.93, a) * uMoonK); c += mc * (exp(-a * 9.0) * 0.22 + exp(-a / R * 0.8) * 0.3) * uMoonK; }
        gl_FragColor = vec4(c, 1.0); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

/** Clouds as drifts of soft puffs. They ride slowly on the wind and thin away as you come close, so you pass through light. */
export function createClouds({ count = 26, puffs = 13, seed = 5 } = {}) {
  const r = rng(seed), n = count * puffs, home = new Float32Array(n * 4), kind = new Float32Array(n * 2);
  let k = 0;
  for (let i = 0; i < count; i++) {
    // a ring of them round the island and a few over it, low enough to look down on
    const a = (i / count) * TAU + r.in(-0.2, 0.2), out = i % 4 === 3 ? r.in(20, 90) : r.in(120, 330), cx = Math.cos(a) * out * 1.15, cz = Math.sin(a) * out, y = i % 4 === 3 ? r.in(46, 66) : r.in(26, 72), wide = r.in(12, 26) * (out > 200 ? 1.6 : 1);
    for (let j = 0; j < puffs; j++, k++) { const q = r() * TAU, d = Math.sqrt(r()) * wide, e = 1 - d / wide; home.set([cx + Math.cos(q) * d * 1.5, y + e * r.in(0, 0.34) * wide, cz + Math.sin(q) * d * 0.7, r.in(0.5, 0.95) * wide * (0.45 + 0.5 * e)], k * 4); kind.set([r() * 40, i * 0.37], k * 2); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(home.slice(), 4), kd = new THREE.InstancedBufferAttribute(kind, 2); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('kind', kd); g.instanceCount = n;
  const m = paint({ transparent: true, depthWrite: false, vertex: /* glsl */ `attribute vec4 at; attribute vec2 kind; varying vec2 vUv; varying vec3 vC, vP; varying float vK, vS;
      void main() { vec3 c = at.xyz; vec3 v = c - cameraPosition; float l = length(v); vec3 f = v / max(l, 0.01), s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(s, f);
        vUv = position.xy; vC = c; vS = kind.x; vP = c + (s * position.x + u * position.y * 0.72) * at.w; vK = smoothstep(2.0, 20.0, l) * smoothstep(620.0, 330.0, l); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragment: /* glsl */ `varying vec2 vUv; varying vec3 vC, vP; varying float vK, vS;
      void main() { float d = length(vUv); if (d > 1.0) discard; float a = noise2(vUv * 2.6 + vS + uTime * 0.012) * 0.6 + noise2(vUv * 6.3 - vS) * 0.4; float k = smoothstep(1.0, 0.15, d + (a - 0.5) * 0.85); k *= k * vK * 0.5;
        vec3 v = normalize(vP - cameraPosition), r = normalize(cross(v, vec3(0.0, 1.0, 0.0))), u = cross(r, v), n = normalize(r * vUv.x + u * vUv.y - v * sqrt(max(0.0, 1.0 - d * d)) + (a - 0.5));
        float w = dot(n, uSunDir) * 0.5 + 0.5, through = pow(max(dot(v, uSunDir), 0.0), 5.0);
        vec3 c = uUpC * 1.9 * (0.65 + 0.35 * n.y) + uSunC * (w * w * 0.62 + through * 0.5) + uFillC * 0.35;
        gl_FragColor = vec4(mix(c, skyBase(normalize(vec3(v.x, max(v.y, 0.02), v.z))), 0.18 + 0.4 * smoothstep(120.0, 480.0, distance(vC, cameraPosition))), k); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  const order = Array.from({ length: n }, (_, i) => i), far = new Float32Array(n), eye = new THREE.Vector3();
  let drift = 0, last = -1;
  return {
    mesh,
    /** The furthest first, so they lie over each other rightly. */
    update(camera, dt) {
      drift += dt * 0.35; eye.setFromMatrixPosition(camera.matrixWorld);
      if (performance.now() - last < 90) return;
      last = performance.now();
      for (let i = 0; i < n; i++) { const x = ((home[i * 4] + drift + 380) % 760) - 380; far[i] = (x - eye.x) ** 2 + (home[i * 4 + 1] - eye.y) ** 2 + (home[i * 4 + 2] - eye.z) ** 2; }
      order.sort((a, b) => far[b] - far[a]);
      order.forEach((i, j) => { at.array[j * 4] = ((home[i * 4] + drift + 380) % 760) - 380; at.array[j * 4 + 1] = home[i * 4 + 1]; at.array[j * 4 + 2] = home[i * 4 + 2]; at.array[j * 4 + 3] = home[i * 4 + 3]; kd.array[j * 2] = kind[i * 2]; });
      at.needsUpdate = true;
    },
    clamp,
  };
}
