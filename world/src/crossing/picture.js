// How the Crossing is drawn. What is near (the ship, the lights, the planet) is drawn into a picture of its own, with glow;
// what is far lies behind it as it is: Lull's own sky (places/crossing/sky.webp, its six sides in large dots), or a film made
// with the Garden's and Lull's own pictures. Those two are not toned again, so they look here exactly as they do there.
import * as THREE from '../../vendor/three/three.module.js';
const HERE = new URL('../../places/crossing/', import.meta.url).href;

/** The tone everything near is shown in, and its way back (for a surface that has to match a film). */
export const TONE = /* glsl */ `vec3 shown(vec3 x) { x = max(x, 0.0); return x / (x + 0.155) * 1.019; } vec3 unshown(vec3 y) { y = min(y, 0.97); return 0.155 * y / (1.019 - y); }`;
const SKY = /* glsl */ `
  vec3 sky(vec3 q) { vec3 a = abs(q); float f = 0.0; vec2 p;
    if (a.x >= a.y && a.x >= a.z) { f = q.x > 0.0 ? 0.0 : 2.0; p = vec2(q.y / q.x, -q.z / a.x); }
    else if (a.y >= a.z) { f = q.y > 0.0 ? 1.0 : 3.0; p = vec2(-q.x / q.y, -q.z / a.y); }
    else { f = q.z > 0.0 ? 4.0 : 5.0; p = vec2(q.y, q.z > 0.0 ? q.x : -q.x) / a.z; }
    p = clamp((p + 1.0) * 240.0, 0.5, 479.5); return texture2D(tSky, vec2(p.x / 480.0, 1.0 - (p.y + 480.0 * f) / 2880.0)).rgb; }`;

export async function createPicture(renderer, { samples = 4 } = {}) {
  const sky = await new THREE.TextureLoader().loadAsync(HERE + 'sky.webp'); sky.minFilter = sky.magFilter = THREE.NearestFilter; sky.generateMipmaps = false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', off = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader };
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const u = {
    tNear: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tSky: { value: sky }, tPlate: { value: dark }, uPlate: { value: 0 }, uPlateFit: { value: new THREE.Vector4(1, 1, 0, 0) },
    uSky: { value: 1 }, uHush: { value: 0 }, uGlow: { value: 1 }, uFlash: { value: 0 }, uFade: { value: 0 }, uAhead: { value: new THREE.Vector3() }, uSide: { value: new THREE.Vector3() }, uTop: { value: new THREE.Vector3() }, uT: { value: 0 },
  };
  const last = new THREE.ShaderMaterial({ ...off, uniforms: u, fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tNear, tB0, tB1, tB2, tB3, tSky, tPlate; uniform float uPlate, uSky, uHush, uGlow, uFlash, uFade, uT; uniform vec4 uPlateFit; uniform vec3 uAhead, uSide, uTop; ${TONE} ${SKY}
    void main() {
      vec2 p = vUv * 2.0 - 1.0; vec4 near = texture2D(tNear, vUv); vec3 far = vec3(0.0);
      if (uPlate < 1.0) { far = sky(normalize(uAhead + uSide * p.x + uTop * p.y)); float l = dot(far, vec3(0.3, 0.59, 0.11)); far = mix(far, far * smoothstep(0.35, 0.8, l), uHush) * uSky; }
      if (uPlate > 0.0) far = mix(far, texture2D(tPlate, (vUv - 0.5) * uPlateFit.xy + 0.5 + uPlateFit.zw).rgb, uPlate);
      vec3 glow = texture2D(tB0, vUv).rgb * 0.5 + texture2D(tB1, vUv).rgb * 0.55 + texture2D(tB2, vUv).rgb * 0.6 + texture2D(tB3, vUv).rgb * 0.7;
      float a = clamp(near.a, 0.0, 1.0); vec3 light = near.rgb + glow * uGlow * 0.34;
      vec3 c = far * (1.0 - a); c = shown(unshown(c) + light);
      c *= 1.0 - 0.34 * smoothstep(0.55, 1.25, length(p * vec2(0.92, 0.8)));
      { vec2 q = (vUv - 0.5) * vec2(1.3, 1.0); c = mix(c, vec3(1.0, 0.93, 0.80), clamp(uFlash * (0.35 * uFlash + 1.25 * exp(-dot(q, q) * 9.0 / max(uFlash, 0.05))), 0.0, 1.0)); } c = mix(c, vec3(0.012, 0.010, 0.032), uFade);
      c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0); }` });
  const half = { tIn: { value: null }, uDot: { value: new THREE.Vector2() }, uCut: { value: 0 } };
  const down = new THREE.ShaderMaterial({ ...off, uniforms: half, fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uDot; uniform float uCut;
    void main() { vec3 s = vec3(0.0); float w = 0.0; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { float k = exp(-float(i * i + j * j) * 0.28); vec3 c = min(texture2D(tIn, vUv + vec2(float(i), float(j)) * uDot).rgb, vec3(12.0)); if (!(c.r >= 0.0)) c = vec3(0.0); s += c * k; w += k; } s /= w; float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(uCut > 0.0 ? s * smoothstep(uCut * 0.5, uCut * 2.0, l) : s, 1.0); }` });
  const size = new THREE.Vector2(); let near, steps = [];
  const fit = () => {
    renderer.getDrawingBufferSize(size); if (near && near.width === size.x && near.height === size.y) return;
    near?.dispose(); steps.forEach((t) => t.dispose()); near = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
    steps = [1, 2, 3, 4].map((k) => new THREE.WebGLRenderTarget(Math.max(2, size.x >> (k + 1)), Math.max(2, size.y >> (k + 1)), { type: THREE.HalfFloatType, depthBuffer: false }));
  };
  const clear = new THREE.Color(0), ahead = new THREE.Vector3(), side = new THREE.Vector3(), top = new THREE.Vector3();
  const turned = (v, out) => out.set(-v.z, v.x, v.y);       // (three.js's axes to Lull's: ahead, right, up)
  return {
    u,
    /** The film behind everything. It fills the picture, however that is shaped. */
    plate(texture, aspect) { u.tPlate.value = texture ?? dark; this.aspect = aspect; }, aspect: 16 / 9, drift: [0, 0], lookRoom: 0.97,
    /** layers: [[scene, camera], ...] from far to near; the first camera is the one that looks at the sky. skyTurn: how the sky lies. */
    render(layers, skyTurn) {
      fit(); const cam0 = layers[0][1], A = size.x / size.y, k = this.aspect;
      u.uPlateFit.value.set(A > k ? 1 : A / k, A > k ? k / A : 1, this.drift[0], this.drift[1]).multiplyScalar(1); u.uPlateFit.value.x *= this.lookRoom; u.uPlateFit.value.y *= this.lookRoom;
      cam0.updateMatrixWorld(); cam0.matrixWorld.extractBasis(side, top, ahead); ahead.negate(); const t = Math.tan(cam0.fov * Math.PI / 360); side.multiplyScalar(t * A); top.multiplyScalar(t);
      for (const [v, o] of [[ahead, u.uAhead], [side, u.uSide], [top, u.uTop]]) { if (skyTurn) v.applyQuaternion(skyTurn); turned(v, o.value); }
      renderer.setRenderTarget(near); renderer.setClearColor(clear, 0); renderer.clear();
      layers.forEach(([s, c], i) => { if (i) renderer.clearDepth(); renderer.render(s, c); });
      const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, cam); };
      let from = near; steps.forEach((to, i) => { half.tIn.value = from.texture; half.uDot.value.set(1 / from.width, 1 / from.height); half.uCut.value = i ? 0 : 0.55; pass(down, to); from = to; });
      u.tNear.value = near.texture; steps.forEach((s, i) => (u['tB' + i].value = s.texture)); pass(last, null);
    },
    async ready(layers) { fit(); renderer.setRenderTarget(near); const w = layers.map(([s, c]) => renderer.compileAsync(s, c)); renderer.setRenderTarget(null); await Promise.all(w); },
  };
}
