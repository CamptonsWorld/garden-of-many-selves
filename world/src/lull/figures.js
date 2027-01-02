// People in the picture of Lull. three.js shares Lull's WebGL context: it puts the figures (and a landed ship, names' lights, coins)
// into the same picture, in the same light, under the same leaves' shadows, and their own shadows onto the grass.
import * as THREE from '../../vendor/three/three.module.js';
import { roomRenderer } from '../lib/room-renderer.js';
import { hourAt, SUN } from './picture.js';
import { page, rules } from './land.js';
import { MIDDLE as TOP } from './me.js';

const CAST = 3;      // (the layer of what throws a shadow)
const sunShade = { value: null }, shadeSee = { value: new THREE.Matrix4() };
const done = new WeakSet();
/** Lets what is under `root` be shaded by Lull's leaves and throw a shadow of its own. Ordinary lit materials only. */
export function inLull(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = [].concat(o.material); if (list.every((m) => !m.transparent && m.visible !== false) && !o.isSprite) o.layers.enable(CAST);
    for (const m of list) {
      if (done.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial)) continue; done.add(m);
      const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
      m.onBeforeCompile = (s, r) => {
        was?.call(m, s, r); if (s.uniforms.sLull) return; s.uniforms.sLull = sunShade; s.uniforms.uLullSee = shadeSee;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DShadow sLull; uniform mat4 uLullSee;')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ vec3 q = (uLullSee * vec4(-vViewPosition + normal * 0.03, 1.0)).xyz * 0.5 + 0.5; float k = all(greaterThan(q, vec3(0.01))) && all(lessThan(q, vec3(0.99))) ? texture(sLull, q) : 1.0; reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; }');
      };
      m.customProgramCacheKey = () => `${key()}|lull`; m.needsUpdate = true;
    }
  });
}

/** middle: where the planet's middle is in the picture; as me.js has it unless the ground itself has to be at 0. */
export function createFigures({ canvas, gl, painted = '../map.html', middle: MIDDLE = TOP }) {
  const renderer = roomRenderer({ canvas, context: gl, antialias: false }, painted, 'Open the map');
  renderer.autoClear = false; renderer.toneMapping = THREE.LinearToneMapping; renderer.shadowMap.enabled = false; renderer.info.autoReset = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.08, 1400), sun = new THREE.DirectionalLight('#ffffff', 1), sky = new THREE.HemisphereLight('#ffffff', '#ffffff', 1), lamp = new THREE.AmbientLight('#ffffff', 1), planet = new THREE.Group();
  planet.position.copy(MIDDLE); scene.add(sun, sun.target, sky, lamp, planet);
  // (made by hand: the picture's own frame, written in the way a screen shows colour)
  const target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true }); target.isXRRenderTarget = true; target.texture.colorSpace = THREE.SRGBColorSpace;
  const shadeTarget = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true }); let boundTo = null, boundShade = null;
  const shader = new THREE.Camera(), dark = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); shader.layers.set(CAST); shader.matrixAutoUpdate = false; shader.matrixWorldAutoUpdate = false;
  const toLull = new THREE.Matrix4(), axes = new THREE.Matrix4().set(0, 0, -1, 0, 1, 0, 0, 0, 0, 1, 0, -160, 0, 0, 0, 1), m = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Color(), lit = { sun: new THREE.Vector3(), sunColor: new THREE.Color(), sky: new THREE.Color(), lamp: new THREE.Vector3(0, 3, 0), lampColor: new THREE.Color() };
  const sunWay = new THREE.Vector3(SUN[1], SUN[2], -SUN[0]), UP = [0.0415, 0.0395, 0.1049]; let picture = null, turn = new THREE.Quaternion(), lamps = [];
  const api = {
    renderer, scene, camera, planet, lit,
    begin(p) { picture = p; lamps = p.land.place.lamps; sunShade.value = new THREE.ExternalTexture(p.shadows.near.t); },
    /** Before each picture: how the planet lies now. Gives the view for picture.js. */
    view(q, shift) {
      turn.copy(q); const back = turn.clone().invert(); planet.quaternion.copy(turn); planet.updateMatrixWorld();
      toLull.copy(axes).multiply(m.makeRotationFromQuaternion(back)).multiply(new THREE.Matrix4().makeTranslation(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z));
      const W = picture.wide, H = picture.high; camera.aspect = W / H; camera.near = 0.08; camera.far = 1400; if (shift && (shift[0] || shift[1])) camera.setViewOffset(W, H, (shift[0] / 2) * W, (-shift[1] / 2) * H, W, H); else camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const way = (x, y, z) => { v.set(x, y, z).applyQuaternion(camera.quaternion).applyQuaternion(back); return [-v.z, v.x, v.y]; }, eye = rules(v.copy(camera.position).sub(MIDDLE).applyQuaternion(back));
      const view = { eye, ahead: way(0, 0, -1), side: way(1, 0, 0), top: way(0, 1, 0), fov: camera.fov, shift };
      // the light where you stand
      const at = api.feet ?? eye, n = Math.hypot(at[0], at[1], at[2] + 160), h = hourAt((at[0] * SUN[0] + at[1] * SUN[1] + (at[2] + 160) * SUN[2]) / n); v.copy(sunWay).applyQuaternion(turn); sun.position.copy(v).multiplyScalar(50); sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
      sun.color.setRGB(...h.sun, THREE.LinearSRGBColorSpace); sun.intensity = Math.PI; sky.color.setRGB(...h.air.map((q_, i) => q_ + UP[i] * h.sky), THREE.LinearSRGBColorSpace); sky.groundColor.setRGB(...h.ground.map((q_, i) => q_ + 0.03 * h.sky * [0.6, 0.35, 1][i]), THREE.LinearSRGBColorSpace); sky.intensity = Math.PI; renderer.toneMappingExposure = h.bright;
      const near = [0, 0, 0]; for (const l of lamps) { const d2 = (l[0] - at[0]) ** 2 + (l[1] - at[1]) ** 2 + (l[2] - at[2] - 1.2) ** 2, k = 1 - (d2 * d2) / l[3] ** 4; if (k > 0) for (let i = 0; i < 3; ++i) near[i] += (l[4 + i] * k * k * 0.5) / (d2 + 0.3); } lamp.color.setRGB(...near, THREE.LinearSRGBColorSpace); lamp.intensity = Math.PI;
      const sunUp = Math.max(0, v.y); lit.sun.copy(v); lit.sunColor.copy(sun.color).multiplyScalar(sunUp > 0 ? 1 : 0.2); { const g = (sky.color.r + sky.color.g + sky.color.b) / 3; lit.sky.setRGB(g, g, g, THREE.LinearSRGBColorSpace).lerp(sky.color, 0.45).multiplyScalar(2.6); } lit.lampColor.copy(lamp.color);
      return view;
    },
    /** What picture.js calls in between. */
    pass: {
      shade(s) { renderer.resetState(); if (boundShade !== s.f) { shadeTarget.setSize(s.n, s.n); renderer.setRenderTargetFramebuffer(shadeTarget, s.f); boundShade = s.f; } shader.projectionMatrix.fromArray(s.see).multiply(toLull); shader.projectionMatrixInverse.copy(shader.projectionMatrix).invert(); renderer.setRenderTarget(shadeTarget); scene.overrideMaterial = dark; const f = scene.onBeforeRender; scene.onBeforeRender = () => {}; renderer.render(scene, shader); scene.onBeforeRender = f; scene.overrideMaterial = null; renderer.setRenderTarget(null); renderer.resetState(); },
      draw(f, W, H) { renderer.resetState(); if (boundTo !== f || target.width !== W || target.height !== H) { target.setSize(W, H); renderer.setRenderTargetFramebuffer(target, f); boundTo = f; } shadeSee.value.fromArray(picture.shadows.near.see).multiply(toLull).multiply(camera.matrixWorld); renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.resetState(); },
    },
    /** A place on Lull (its way and how high) as picture.js counts. */
    place: (way, high) => rules(v.copy(way).multiplyScalar(160 + high)),
    /** Where a place on Lull is on the screen now: [x, y, distance], or null behind you or behind the planet. */
    onScreen(way, high) { v.copy(way).multiplyScalar(160 + high).applyQuaternion(turn).add(MIDDLE); const d = v.distanceTo(camera.position); w.copy(v).sub(camera.position).divideScalar(d); const o = camera.position.clone().sub(MIDDLE), t = -o.dot(w); if (t > 0 && t < d && o.addScaledVector(w, t).length() < 159.4) return null; v.project(camera); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 ? [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight, d] : null; },
    page,
  };
  return api;
}
