// The Garden as a small planet, drawn in white on black: thin lines of height and breadth, coasts as one line, and the Garden's own
// island in dots, like an old print. The dots are the real island, photographed from straight over it (places/crossing/island.webp).
// Units: ten metres. The top of the planet is at 0.
import * as THREE from '../../vendor/three/three.module.js';
export const R = 60, OVER = 42, WIDE = 15.29;      // (the photograph is WIDE to each side of its middle, seen from OVER)

export async function makePlanet() {
  const isle = await new THREE.TextureLoader().loadAsync(new URL('../../places/crossing/island.webp', import.meta.url).href); isle.anisotropy = 4;
  const u = { tIsle: { value: isle }, uShow: { value: 0 }, uDot: { value: 1 } };
  const ground = new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec3 vP, vW, vN; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: /* glsl */ `
    varying vec3 vP, vW, vN; uniform sampler2D tIsle; uniform float uShow, uDot;
    float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    float line(float v, float w0, float wide) { float w = w0 * uDot; return 1.0 - smoothstep(wide * w * 0.5, wide * w * 0.5 + w / uDot, abs(v)); }
    void main() {
      vec3 n = normalize(vP), N = normalize(vN), eye = normalize(cameraPosition - vW); float face = max(dot(N, eye), 0.0), c = 0.0;
      float polar = length(n.xz), lat = asin(clamp(n.y, -1.0, 1.0)) * 12.0 / 3.14159265, lon = atan(n.z, n.x) * 12.0 / 3.14159265, lonB = atan(-n.z, -n.x) * 12.0 / 3.14159265, wLat = fwidth(lat), wLon = min(fwidth(lon), fwidth(lonB)); if (abs(lon) > 11.0) lon = lonB;
      float open = smoothstep(0.24, 0.30, polar + step(n.y, 0.0));
      c = max(c, 0.20 * open * max(line(fract(lat + 0.5) - 0.5, wLat, 1.4), line(fract(lon + 0.5) - 0.5, wLon, 1.4) * smoothstep(0.05, 0.2, polar)));
      float far = smoothstep(0.30, 0.42, polar + step(n.y, 0.0)), land = (fbm(n * 6.5 + vec3(4.1, 9.7, 2.3)) - 0.535) * far - (1.0 - far) * 0.2;
      if (land > 0.0) c *= 0.25; c = max(c, 0.85 * line(land, fwidth(land), 1.5)); c = max(c, 0.30 * line(land - 0.045, fwidth(land), 1.4));
      if (n.y > 0.5) {
        vec2 q = vP.xz * ${OVER.toFixed(1)} / (${(OVER + R).toFixed(1)} - vP.y) / ${WIDE.toFixed(2)}; float in_ = 1.0 - smoothstep(0.80, 0.90, max(length(q * vec2(0.94, 0.98)) * 0.94, max(abs(q.x), abs(q.y))));
        if (in_ > 0.0) {
          vec2 g = vec2(q.x + q.y, q.x - q.y) * 58.0, cell = floor(g) + 0.5, at = vec2(cell.x + cell.y, cell.x - cell.y) / 116.0; vec3 t = textureLod(tIsle, vec2(at.x, -at.y) * 0.5 + 0.5, 2.0).rgb;
          float isLand = smoothstep(-0.06, 0.04, t.r - t.b), l = dot(t, vec3(0.45, 0.5, 0.05)), r = mix(0.0, 0.10 + 0.52 * smoothstep(0.22, 0.72, l), isLand), d = length(g - cell), w = fwidth(g.x) * 0.9, dots = 1.0 - smoothstep(r - w, r + w, d), even = 3.14 * r * r;
          c = mix(c, mix(dots, even, smoothstep(0.35, 0.9, w)) * step(0.02, r), in_ * step(0.02, isLand)); }
      }
      c *= smoothstep(0.0, 0.25, face); float rimW = fwidth(face); c = max(c, 1.0 - smoothstep(0.10, 0.16, face));
      gl_FragColor = vec4(vec3(c * uShow), 1.0); }` });
  const group = new THREE.Group(); group.add(new THREE.Mesh(new THREE.SphereGeometry(R, 200, 120), ground)); group.position.y = -R;
  return { group, u };
}
