// The sea round the island: clear over the sand and dark over the deep, with the sky and the sun lying on it, long lines
// of foam coming in, and a wash that slides up the beach and back. And the still and running water inland.
import * as THREE from '../../vendor/three/three.module.js';
import { paint } from './light.js';
import { GROUND } from './ground.js';

export const WATER = /* glsl */ `
/** Small waves: which way the water faces. k: how rough. */
vec3 ripple(vec2 p, float k, float t, float far) {
  vec2 e = vec2(0.09 + far * 0.004, 0.0); float s = t * 0.9;
  #define WV(q) (noise2((q) * 0.55 + vec2(s * 0.35, s * 0.2)) * 0.9 + noise2((q) * 1.7 - vec2(s * 0.5, -s * 0.42)) * 0.42 + noise2((q) * 4.6 + vec2(-s * 0.9, s * 0.8)) * 0.16)
  float a = WV(p); return normalize(vec3((a - WV(p + e)) / e.x * k, 1.0, (a - WV(p + e.yx)) / e.x * k));
}`;

export function createSea(land) {
  const g = new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2);
  g.scale(2200, 1, 2200);
  const m = paint({ transparent: true, uniforms: { ...land.uniforms, tSea: { value: land.tSea } }, vertex: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragment: /* glsl */ `varying vec3 vP; uniform sampler2D tSea; ${GROUND} ${WATER}
      void main() {
        vec2 p = vP.xz; vec3 v = cameraPosition - vP; float far = length(v); v /= far;
        vec2 q = (p - uGrid.xy + 0.5) / vec2(281.0, 233.0), e = abs(q - 0.5); float inside = step(max(e.x, e.y), 0.5), edge = smoothstep(0.5, 0.42, max(e.x, e.y));
        vec4 s = texture(tSea, clamp(q, 0.002, 0.998)); float shore = mix(-25.0, (s.r - 0.5) * 50.0, edge * inside), depth = mix(11.0, max(0.0, -groundAt(p)), edge * inside);
        if (inside > 0.5 && groundAt(p) > 0.35) discard;
        // the wash: the water's edge breathes in and out
        float out1 = -shore, wash = 0.13 * sin(uTime * 0.55 + p.x * 0.07 + p.y * 0.05) + 0.05; depth += wash * smoothstep(3.0, 0.0, out1); depth = max(depth, (out1 - 1.6) * 0.4);   // (a shelf of sand gives way to the deep without an edge)
        float calm = smoothstep(1.0, 14.0, out1); vec3 n = ripple(p, mix(0.2, 0.46, calm) * mix(1.0, 0.13, smoothstep(24.0, 300.0, far)), uTime, far);
        float face = clamp(dot(n, v), 0.0, 1.0), fres = (0.035 + 0.965 * pow(1.0 - face, 5.0)) * mix(1.0, 0.46, smoothstep(30.0, 500.0, far));
        float murk = 1.0 - exp(-depth * 0.42); vec3 body = mix(uShallow, uDeep, smoothstep(0.1, 0.95, murk)) * (uUpC * 1.75 + uSunC * 0.42 * max(uSunDir.y, 0.0) + 0.03) * 1.2;
        // lanes of wind over the open water, lighter and darker
        float lane = noise2(p * vec2(0.011, 0.03) + uTime * 0.006) * 0.6 + noise2(p * vec2(0.034, 0.09) - uTime * 0.011) * 0.4; body *= (0.72 + 0.56 * lane) * vec3(0.92, 1.07, 0.96);
        // light coming up through the backs of the waves
        body += uShallow * uSunC * (0.16 * pow(max(dot(-v, uSunDir), 0.0), 3.0) * smoothstep(0.6, 0.0, face));
        // (far off, only the waves' near faces are seen, and those lift their gaze to the higher, deeper sky)
        vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.01 + 0.34 * smoothstep(40.0, 500.0, far); vec3 sky = skyBase(normalize(r)); vec3 c = mix(body, mix(sky, sky * (uShallow * 0.8 + 0.42), 0.45), fres);
        // the sun's road: a thousand small mirrors
        vec3 h = normalize(uSunDir + v); vec3 n2 = ripple(p * 2.3 + 40.0, 0.62, uTime * 1.3, far); float sp = pow(max(dot(normalize(n + n2 * 0.6), h), 0.0), 340.0) * 5.0 + pow(max(dot(n, h), 0.0), 60.0) * 0.18; c += uSunC * sp * sunAt(vP, vec3(0.0, 1.0, 0.0));
        // foam: a lace at the edge, and lines coming in
        float w1 = noise2(p * 0.9 + uTime * 0.05), w2 = noise2(p * 3.1 - uTime * 0.09), lace = smoothstep(0.32, 0.02, depth) * smoothstep(3.4, 0.5, out1) * smoothstep(0.4, 0.66, w2 + (0.3 - depth) * 0.7);
        float roll = sin(out1 * 1.05 + uTime * 0.62 + w1 * 3.4), line = smoothstep(0.86, 0.99, roll) * smoothstep(8.5, 1.2, out1) * smoothstep(0.35, 0.7, w2 * 0.6 + w1 * 0.5) * step(0.0, out1);
        float foam = clamp(lace * 0.95 + line * 0.55, 0.0, 1.0); c = mix(c, (uUpC * 1.7 + uSunC * 0.55 + uFillC * 0.4), foam);
        float a = clamp(smoothstep(0.0, 0.16, depth) * mix(0.42, 1.0, murk) + fres * 0.7 * smoothstep(0.0, 0.1, depth) + foam, 0.0, 1.0);
        gl_FragColor = vec4(air(c, vP), a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.receiveShadow = true;
  return mesh;
}
