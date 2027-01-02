// How the Crossing is drawn: white on black, and nothing else. Everything is drawn into a picture of its own so that lines can be
// smooth; the film of Lull can stand behind it, in black and white too until uColour lets its own colours in. Values are what the
// screen shows, from 0 (black) to 1 (white): there is no glow and no tone.
import * as THREE from '../../vendor/three/three.module.js';

export function createPicture(renderer, { samples = 4 } = {}) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const u = { tNear: { value: null }, tPlate: { value: dark }, uPlate: { value: 0 }, uPlateFit: { value: new THREE.Vector4(1, 1, 0, 0) }, uColour: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 0 } };
  quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tNear, tPlate; uniform float uPlate, uColour, uFlash, uFade; uniform vec4 uPlateFit;
    void main() {
      vec4 near = texture2D(tNear, vUv); vec3 far = vec3(0.0);
      if (uPlate > 0.0) { vec3 f = texture2D(tPlate, (vUv - 0.5) * uPlateFit.xy + 0.5 + uPlateFit.zw).rgb; float l = dot(f, vec3(0.34, 0.54, 0.12)); far = mix(vec3(smoothstep(0.05, 0.92, l)), f, uColour) * uPlate; }
      vec3 c = far * (1.0 - clamp(near.a, 0.0, 1.0)) + vec3(min(max(near.r, 0.0), 1.0)); c = mix(c, vec3(1.0), uFlash); gl_FragColor = vec4(c * (1.0 - uFade), 1.0); }` });
  const size = new THREE.Vector2(), none = new THREE.Color(0); let near;
  const fit = () => { renderer.getDrawingBufferSize(size); if (near && near.width === size.x && near.height === size.y) return; near?.dispose(); near = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples }); };
  return {
    u, aspect: 16 / 9, drift: [0, 0],
    /** The film behind everything. It fills the picture, however that is shaped. */
    plate(texture, aspect) { u.tPlate.value = texture ?? dark; this.aspect = aspect; },
    render(scene, camera) {
      fit(); const A = size.x / size.y, k = this.aspect; u.uPlateFit.value.set((A > k ? 1 : A / k) * 0.97, (A > k ? k / A : 1) * 0.97, this.drift[0], this.drift[1]);
      renderer.setRenderTarget(near); renderer.setClearColor(none, 0); renderer.clear(); renderer.render(scene, camera); u.tNear.value = near.texture; renderer.setRenderTarget(null); renderer.render(flat, cam);
    },
    async ready(scene, camera) { fit(); renderer.setRenderTarget(near); const w = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await w; },
  };
}
