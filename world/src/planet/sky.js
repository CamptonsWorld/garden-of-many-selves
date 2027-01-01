// The sky past the telescope: violet clouds of stars drawn in square dots, a spiral galaxy, a banded neighbour, a ring of
// rocks, and the air, in the stepped bands of teal and gold of a pixel dusk.
// The far sky is drawn once into a cube of pictures when the page opens. It is fixed to the planet, so it turns as you walk.
import * as THREE from '../../vendor/three/three.module.js';
import { rng, V } from '../places/kit.js';
import { Cubes, planetPaint } from './cubes.js';
import { R, SUN } from './plan.js';

const GALAXY = V(0.34, 0.62, -0.7).normalize(), NEIGHBOUR = V(0.72, 0.3, -0.62).normalize(), GALAXY2 = V(-0.4, -0.5, 0.75).normalize();
const far = /* glsl */ `
varying vec3 vDir; uniform vec3 uGal, uGal2, uOther, uSun; uniform float uSize;
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int k = q.x + q.y * 4; int t[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(t[k]) + 0.5) / 16.0; }
vec3 galaxy(vec3 d, vec3 c, float size, float tilt, float dith) { vec3 a = normalize(cross(c, vec3(0.2, 1.0, 0.1))), b = cross(c, a); if (dot(d, c) < 0.5) return vec3(0.0);
  vec2 p = vec2(dot(d, a), dot(d, b)) / size; float s = sin(0.6), k = cos(0.6); p = mat2(k, -s, s, k) * p; p.y /= tilt; float r = length(p); if (r > 1.3) return vec3(0.0);
  float arm = 0.5 + 0.5 * cos(2.0 * atan(p.y, p.x) + 7.5 * log(r + 0.06)), v = exp(-r * 2.3) * (0.35 + 1.3 * arm) + 1.3 * exp(-r * r * 46.0) + 0.5 * exp(-r * r * 9.0); v *= smoothstep(1.3, 0.7, r);
  v = floor(v * 7.0 + dith) / 7.0; return v * mix(vec3(0.56, 0.28, 1.0), vec3(1.0, 0.93, 1.0), clamp(v * 0.95, 0.0, 1.0)) + 0.3 * vec3(1.0, 0.5, 0.25) * step(0.34, v) * (1.0 - step(0.62, v)) * step(r, 0.5); }
void main() { vec3 d = normalize(vDir), m = abs(d); vec2 f = m.x > m.y && m.x > m.z ? d.yz / m.x : m.y > m.z ? d.xz / m.y : d.xy / m.z; float side = m.x > m.y && m.x > m.z ? sign(d.x) : m.y > m.z ? 2.0 + sign(d.y) : 6.0 + sign(d.z);
  vec2 cell = floor((f * 0.5 + 0.5) * uSize); float dith = bayer(cell);
  vec3 q = d * 1.7 + 3.0; float warp = fbm(q * 1.3), n = fbm(q + 1.7 * vec3(warp, fbm(q.yzx * 1.2 + 9.0), warp * 0.6)); float cloud = smoothstep(0.44, 0.78, n); cloud = floor(cloud * 8.0 + dith) / 8.0;
  float n2 = smoothstep(0.5, 0.78, fbm(d * 2.4 + 20.0)); n2 = floor(n2 * 6.0 + dith) / 6.0;
  vec3 col = vec3(0.006, 0.006, 0.022) + cloud * mix(vec3(0.1, 0.03, 0.3), vec3(0.42, 0.22, 0.86), cloud) + n2 * vec3(0.015, 0.05, 0.15);
  col += pow(max(cloud - 0.6, 0.0) * 2.2, 2.0) * vec3(0.55, 0.4, 0.8);
  // stars: single dots, and a few big ones with four rays
  float s = h31(vec3(cell, side * 17.0)); col += step(0.9968, s) * (0.3 + 2.0 * fract(s * 7919.0)) * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.75), fract(s * 313.0));
  vec2 big = floor(cell / 30.0), at = cell - big * 30.0 - 15.0; float b = h31(vec3(big, side * 31.0 + 5.0)); if (b > 0.86) { float l = 3.0 + floor(fract(b * 91.0) * 4.0); float ray = (abs(at.x) < 0.6 && abs(at.y) < l) || (abs(at.y) < 0.6 && abs(at.x) < l) ? 1.0 - max(abs(at.x), abs(at.y)) / (l + 1.0) : 0.0; col += ray * vec3(0.9, 0.95, 1.15) * 1.3; }
  col += galaxy(d, uGal, 0.3, 0.52, dith) + galaxy(d, uGal2, 0.42, 0.62, dith);
  // the neighbour: a banded world lit by the same sun
  float size = 0.2, c = dot(d, uOther); if (c > cos(size * 1.25)) { vec3 a = normalize(cross(uOther, vec3(0.1, 1.0, 0.3))), e = cross(uOther, a); vec2 p = vec2(dot(d, a), dot(d, e)) / sin(size); float r = length(p);
    if (r < 1.0) { vec3 nn = normalize(a * p.x + e * p.y - uOther * sqrt(1.0 - r * r)); float l = clamp(dot(nn, uSun) * 1.3 + 0.18, 0.0, 1.0), band = fbm(vec3(p.y * 5.0 + p.x * 0.6, p.x * 0.7, 3.0)); l = floor(l * 6.0 + dith) / 6.0;
      vec3 base = mix(vec3(0.5, 0.34, 0.72), vec3(0.95, 0.72, 0.74), step(0.48, band + (dith - 0.5) * 0.08)); base = mix(base, vec3(0.99, 0.87, 0.72), step(0.6, band)); col = base * l * 1.05 + vec3(0.02, 0.015, 0.05); }
    float ring = length(vec2(p.x * 0.96 + p.y * 0.28, (p.y * 0.96 - p.x * 0.28) * 4.2)); if (ring > 1.32 && ring < 1.95 && (r >= 1.0 || p.y * 0.96 - p.x * 0.28 < 0.0)) col = mix(col, vec3(0.85, 0.72, 0.95) * (0.35 + 0.4 * step(0.5, fract(ring * 6.0))), 0.8); }
  gl_FragColor = vec4(col, 1.0); }`;

export function makeSky(renderer, size = 512) {
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const room = new THREE.Scene(), ball = new THREE.BoxGeometry(2, 2, 2);
  room.add(new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, toneMapped: false, uniforms: { uGal: { value: GALAXY }, uGal2: { value: GALAXY2 }, uOther: { value: NEIGHBOUR }, uSun: { value: SUN }, uSize: { value: size } }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: far })));
  const cam = new THREE.CubeCamera(0.1, 10, target); room.add(cam);
  cam.update(renderer, room);
  const U = { tFar: { value: target.texture }, uTurn: { value: new THREE.Matrix3() }, uSunWay: { value: V() }, uMiddle: { value: V() }, uLow: { value: 1 }, uDot: { value: 3 } };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vDir; uniform samplerCube tFar; uniform mat3 uTurn; uniform vec3 uSunWay, uMiddle; uniform float uLow, uDot;
      float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int k = q.x + q.y * 4; int t[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(t[k]) + 0.5) / 16.0; }
      void main() { vec3 d = normalize(vDir), o = uTurn * d; vec3 col = textureCube(tFar, o).rgb; float dith = bayer(floor(gl_FragCoord.xy / uDot));
        // how far over the edge of the ground this line of sight passes: metres from afar, a share of the sky from the ground
        vec3 c = cameraPosition - uMiddle; float r = length(c), edge = asin(min(1.0, ${R.toFixed(1)} / r)), over = acos(clamp(dot(d, -c / r), -1.0, 1.0)) - edge;
        float t = mix(sin(max(over, 0.0)) * r / 17.0, over / 0.62, uLow); vec3 touch = normalize(c + d * max(0.0, -dot(c, d))); float day = mix(dot(touch, uSunWay), dot(c / r, uSunWay) * 0.45 + dot(normalize(d - c / r * dot(d, c / r)), uSunWay) * 0.72, uLow);
        float k = floor(clamp(t, 0.0, 1.2) * 6.0 + (dith - 0.5) * 0.9 + 0.5); float fade = clamp(1.0 - k / 6.5, 0.0, 1.0);
        vec3 teal = mix(vec3(0.01, 0.05, 0.13), vec3(0.1, 0.48, 0.45), fade * fade), gold = mix(vec3(0.16, 0.05, 0.12), mix(vec3(0.95, 0.36, 0.12), vec3(1.25, 0.82, 0.4), fade), fade), dark = mix(vec3(0.01, 0.01, 0.05), vec3(0.07, 0.08, 0.3), fade * fade);
        float g = smoothstep(0.28, 0.8, day + (dith - 0.5) * 0.14), night = smoothstep(0.0, -0.45, day + (dith - 0.5) * 0.12); vec3 air = mix(mix(teal, gold, g), dark, night);
        col = mix(col, air, fade * (0.96 - 0.3 * night));
        // the sun: a square-edged disc low over the rim
        float s = dot(d, uSunWay); if (s > 0.9985 && over > 0.0) col = vec3(3.2, 2.5, 1.5); else col += vec3(1.0, 0.5, 0.2) * pow(max(s, 0.0), 90.0) * 0.8 * step(0.0, over);
        gl_FragColor = vec4(col, 1.0); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, U, dispose() { target.dispose(); } };
}

/** A broad, slow ring of rocks. */
export function makeRing(count) {
  const c = new Cubes(50), r = c.r;
  c.ball(0, 0, 0, 1.6, 1.3, 1.6, () => ['#c9a9a4', '#dcbcb0', '#b2938f'][Math.floor(r() * 3)], { hollow: false, rough: 0.3 });
  const mesh = new THREE.InstancedMesh(c.shape(0.42, { floor: true }), planetPaint(), count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), rr = rng(51), group = new THREE.Group();
  for (let i = 0; i < count; i++) { const a = rr() * 6.283, lane = rr(), d = 61 + (lane < 0.62 ? rr() * 4.5 : 7 + rr() * 3), s = Math.pow(rr(), 2.4) * 1.5 + 0.28; q.setFromEuler(new THREE.Euler(rr() * 6, rr() * 6, rr() * 6)); m.compose(V(Math.cos(a) * d, (rr() - 0.5) * 1.6, Math.sin(a) * d), q, V(s, s, s)); mesh.setMatrixAt(i, m); }
  mesh.frustumCulled = false;
  group.add(mesh); group.rotation.set(0.5, 0, -0.62);
  return { group, turn(dt) { mesh.rotation.y += dt * 0.006; } };
}
