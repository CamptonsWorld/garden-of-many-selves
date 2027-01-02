// The Garden Planet, seen from above: the real island, photographed from straight over it (places/crossing/island.webp), on a
// small painted sea of its own. Its first picture is the last picture of the lift-off film. Units: ten metres.
import * as THREE from '../../vendor/three/three.module.js';
import { TONE } from './picture.js';
export const R = 60, OVER = 42, WIDE = 15.29;      // (the photograph is WIDE to each side of its middle, seen from OVER)
const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;
const vertexShader = 'varying vec3 vP, vW, vN; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';

export async function makePlanet() {
  const isle = await new THREE.TextureLoader().loadAsync(new URL('../../places/crossing/island.webp', import.meta.url).href); isle.anisotropy = 8;
  const u = { tIsle: { value: isle }, uSun: { value: new THREE.Vector3(0.62, 0.52, 0.58).normalize() }, uT: { value: 0 }, uAir: { value: 0 } };
  const ground = new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader, fragmentShader: /* glsl */ `
    varying vec3 vP, vW, vN; uniform sampler2D tIsle; uniform vec3 uSun; uniform float uT, uAir; ${TONE} ${NOISE}
    void main() {
      vec3 n = normalize(vP), N = normalize(vN), eye = normalize(cameraPosition - vW); float day = dot(N, uSun), lit = smoothstep(-0.12, 0.4, day);
      // the sea, in the film's own blue, in long soft strokes
      float deep = fbm(n * 5.0 + 3.0), stroke = noise(vec3(n.x * 14.0, n.y * 60.0, n.z * 14.0)); vec3 c = mix(vec3(0.150, 0.300, 0.400), vec3(0.235, 0.400, 0.505), smoothstep(0.3, 0.7, deep) * 0.7 + stroke * 0.22);
      // other small islands, for the eye to wonder about
      float land = fbm(n * 6.5 + vec3(4.1, 9.7, 2.3)) - 0.04 * fbm(n * 40.0), far = smoothstep(0.30, 0.42, length(n.xz) + step(n.y, 0.0)); float isleNear = smoothstep(0.585, 0.60, land) * far, shore = smoothstep(0.562, 0.59, land) * far;
      vec3 wood = mix(vec3(0.33, 0.42, 0.16), vec3(0.62, 0.55, 0.22), smoothstep(0.4, 0.7, noise(n * 90.0))); wood = mix(wood, vec3(0.62, 0.42, 0.56), step(0.80, noise(n * 130.0 + 5.0)) * 0.7);
      c = mix(c, vec3(0.36, 0.62, 0.64), shore * 0.8); c = mix(c, mix(vec3(0.80, 0.70, 0.52), wood, smoothstep(0.59, 0.612, land)), isleNear);
      // the Garden's island, from the photograph: where a line from the camera that took it would meet it
      if (n.y > 0.5) { vec2 q = vP.xz * ${OVER.toFixed(1)} / (${(OVER + R).toFixed(1)} - vP.y) / ${WIDE.toFixed(2)}; vec2 s = vec2(q.x, -q.y) * 0.5 + 0.5; float in_ = 1.0 - smoothstep(0.76, 0.97, max(length(q * vec2(0.94, 0.98)), max(abs(q.x), abs(q.y)) * 0.98)); if (in_ > 0.0) c = mix(c, texture2D(tIsle, s).rgb, in_); }
      // clouds, and their shade
      vec3 drift = n * 4.2 + vec3(uT * 0.008, 0.0, uT * 0.004); float w = fbm(drift + 0.9 * fbm(drift * 1.7)), open = smoothstep(0.20, 0.42, length(n.xz) + step(n.y, 0.0)); float cloud = smoothstep(0.54, 0.74, w) * uAir * open; float shade = smoothstep(0.52, 0.72, fbm(drift + 0.9 * fbm(drift * 1.7) * 1.0 + uSun * 0.05)) * uAir * open;
      c *= 1.0 - 0.3 * shade * (1.0 - cloud); c = mix(c, vec3(0.96, 0.90, 0.86), cloud * 0.9);
      // evening comes round the edge, and the lanterns with it
      vec3 dusk = mix(vec3(0.10, 0.08, 0.20), vec3(1.0, 0.74, 0.55), smoothstep(-0.16, 0.16, day)); c *= mix(mix(dusk, vec3(1.0), lit), vec3(1.0), 1.0 - uAir);
      vec3 light = unshown(c); float night = (1.0 - smoothstep(-0.15, 0.06, day)) * uAir; vec3 cell = floor(n * 62.0); float lamp = step(0.955, hash(cell)) * smoothstep(0.42, 0.06, length(fract(n * 62.0) - 0.5)); light += vec3(1.0, 0.62, 0.24) * lamp * night * smoothstep(0.50, 0.58, land) * 2.2;
      vec3 h = normalize(uSun + eye); light += vec3(1.0, 0.72, 0.42) * (pow(max(dot(N, h), 0.0), 420.0) + 0.22 * pow(max(dot(N, h), 0.0), 40.0)) * (1.0 - isleNear) * (1.0 - cloud) * 0.5 * uAir * lit;
      float rim = pow(1.0 - max(dot(N, eye), 0.0), 3.0); light += mix(vec3(0.42, 0.30, 0.75), vec3(1.0, 0.72, 0.50), smoothstep(0.1, 0.9, day)) * rim * (0.15 + 0.85 * smoothstep(-0.3, 0.3, day)) * 0.55 * uAir;
      gl_FragColor = vec4(light, 1.0); }` });
  const air = new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader, fragmentShader: /* glsl */ `
    varying vec3 vP, vW, vN; uniform vec3 uSun; uniform float uAir; void main() { vec3 N = normalize(vN), eye = normalize(cameraPosition - vW); float k = pow(clamp(-dot(N, eye) * 2.1, 0.0, 1.0), 3.2), day = smoothstep(-0.45, 0.55, dot(N, uSun)); gl_FragColor = vec4(mix(vec3(0.30, 0.22, 0.66), vec3(1.0, 0.70, 0.48), day * day) * k * (0.08 + day) * 0.55 * uAir, 0.0); }` });
  const group = new THREE.Group(), ball = new THREE.SphereGeometry(R, 160, 100); group.add(new THREE.Mesh(ball, ground), new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 96, 64), air)); group.position.y = -R;
  return { group, u };
}
