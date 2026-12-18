// Lumina's trails: what a guide made of a little light leaves behind her as she goes.
//   - motes: specks of gold shed from the ends of her hair and the hem of her robe, drifting up on the air and
//     going out. A few while she stands, more as she walks, a stream when she runs.
//   - footfalls: where a running foot comes down, a small burst of them kicked up off the ground (and a ring of
//     them when she lands from a jump).
//   - a wisp: a soft gold streak drawn behind the light at her throat while she sprints or is in the air.
// All of it is light laid over the picture: it adds to the colour and leaves the frame's alpha alone (which carries
// the inked lines), and it never writes depth, so it sits in the scene without cutting into anything.
import * as THREE from '../../vendor/three/three.module.js';

const MOTES = 320;
const WISP = 30;
const WISP_LIFE = 0.28; // seconds a point of the wisp lasts

// adds colour, keeps the frame's alpha (as the light at her throat does)
const LIGHT = {
  transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};

const moteVertex = /* glsl */ `
in float aSize;
in vec4 aColor;
uniform float uScale;
out vec4 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.5, aSize * uScale / max(0.2, -mv.z));
  vColor = aColor;
}
`;
const moteFragment = /* glsl */ `
in vec4 vColor;
layout(location = 0) out vec4 outC;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = 1.0 - smoothstep(0.0, 1.0, d);
  a *= a;
  // a hot middle, a soft halo
  vec3 c = vColor.rgb * (0.7 + 0.9 * smoothstep(0.55, 0.0, d));
  outC = vec4(c, a * vColor.a);
}
`;
const wispVertex = /* glsl */ `
in vec3 aDir;
in float aSide;
in float aFade;
uniform float uWidth;
out float vFade;
out float vSide;
void main() {
  vec3 c = (modelViewMatrix * vec4(position, 1.0)).xyz;
  vec3 d = (modelViewMatrix * vec4(aDir, 0.0)).xyz;
  vec3 side = cross(normalize(d + vec3(1e-5)), normalize(-c));
  float w = uWidth * aFade;
  c += normalize(side + vec3(1e-5)) * aSide * w;
  gl_Position = projectionMatrix * vec4(c, 1.0);
  vFade = aFade;
  vSide = aSide;
}
`;
const wispFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
in float vFade;
in float vSide;
layout(location = 0) out vec4 outC;
void main() {
  float edge = 1.0 - abs(vSide);
  float a = smoothstep(0.0, 1.0, edge) * vFade * vFade * uStrength;
  outC = vec4(uColor * (0.8 + 0.6 * edge), a);
}
`;

/**
 * @param man her figure (bones, object)
 * @param springs her hair and robe chains (their tips are where the motes come from)
 * @param heart the light at her throat
 */
export function createTrails(man, springs, heart) {
  const group = new THREE.Group();

  // --- motes ---
  const pos = new Float32Array(MOTES * 3), color = new Float32Array(MOTES * 4), size = new Float32Array(MOTES);
  const vel = new Float32Array(MOTES * 3), age = new Float32Array(MOTES).fill(1e9), life = new Float32Array(MOTES).fill(1), fall = new Float32Array(MOTES);
  const tint = new Float32Array(MOTES * 3), seed = new Float32Array(MOTES), base = new Float32Array(MOTES);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const moteMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: moteVertex, fragmentShader: moteFragment, uniforms: { uScale: { value: 600 } }, ...LIGHT });
  const motes = new THREE.Points(geo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 5;
  const _size = new THREE.Vector2();
  motes.onBeforeRender = (renderer, scene, camera) => {
    // a mote's size is in metres: in pixels, as far off as it is
    const rt = renderer.getRenderTarget();
    const h = rt ? rt.height : renderer.getDrawingBufferSize(_size).y;
    moteMat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad((camera.fov ?? 50) / 2)));
  };
  group.add(motes);
  let next = 0;
  const GOLD = [1.0, 0.66, 0.24], PALE = [1.0, 0.86, 0.55];
  function emit(x, y, z, vx, vy, vz, { l = 1.8, g = 0, s = 0.018, c = GOLD, b = 1 } = {}) {
    const i = next; next = (next + 1) % MOTES;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    age[i] = 0; life[i] = l; fall[i] = g; size[i] = s; base[i] = b; seed[i] = Math.random() * 6.28;
    tint[i * 3] = c[0]; tint[i * 3 + 1] = c[1]; tint[i * 3 + 2] = c[2];
  }

  // where they come from: the tips of her hair and the hem of her robe
  const sources = springs ? springs.joints.filter((j) => !springs.joints.some((o) => o.bone === j.child)) : [];
  const hair = sources.filter((j) => j.bone.name.startsWith('hair')), hem = sources.filter((j) => j.bone.name.startsWith('skirt'));

  // --- the wisp ---
  const wp = new Float32Array(WISP * 2 * 3), wd = new Float32Array(WISP * 2 * 3), ws = new Float32Array(WISP * 2), wf = new Float32Array(WISP * 2);
  for (let i = 0; i < WISP; i++) { ws[i * 2] = -1; ws[i * 2 + 1] = 1; }
  const widx = [];
  for (let i = 0; i < WISP - 1; i++) { const a = i * 2; widx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const wgeo = new THREE.BufferGeometry();
  wgeo.setAttribute('position', new THREE.BufferAttribute(wp, 3).setUsage(THREE.DynamicDrawUsage));
  wgeo.setAttribute('aDir', new THREE.BufferAttribute(wd, 3).setUsage(THREE.DynamicDrawUsage));
  wgeo.setAttribute('aSide', new THREE.BufferAttribute(ws, 1));
  wgeo.setAttribute('aFade', new THREE.BufferAttribute(wf, 1).setUsage(THREE.DynamicDrawUsage));
  wgeo.setIndex(widx);
  const wispMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: wispVertex, fragmentShader: wispFragment, side: THREE.DoubleSide,
    uniforms: { uWidth: { value: 0.04 }, uColor: { value: new THREE.Color(1.5, 1.02, 0.42) }, uStrength: { value: 0 } }, ...LIGHT,
  });
  const wisp = new THREE.Mesh(wgeo, wispMat);
  wisp.frustumCulled = false;
  wisp.renderOrder = 5;
  group.add(wisp);
  const trail = []; // { p: Vector3, t } newest first
  let strength = 0;

  // footfalls: a foot has landed when its ankle, having swung clear of the ground, is back down by it
  const up = { l: false, r: false };
  let airborne = 0;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), last = new THREE.Vector3(), velocity = new THREE.Vector3();
  let clock = 0, owe = 0, started = false;

  function burst(at, n, speed) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.55 * (0.6 + speed * 0.08);
      emit(at.x + Math.cos(a) * 0.04, at.y + 0.02, at.z + Math.sin(a) * 0.04, Math.cos(a) * r, 0.35 + Math.random() * 0.6, Math.sin(a) * r,
        { l: 0.55 + Math.random() * 0.5, g: 1.6, s: 0.025 + Math.random() * 0.02, c: Math.random() < 0.4 ? PALE : GOLD, b: 1.3 });
    }
  }

  return {
    group,
    /**
     * @param speed her speed over the ground (m/s)
     * @param grounded is she on the ground
     */
    update(dt, { speed = 0, grounded = true, air = null, heightAt = null } = {}) {
      if (!dt) return;
      clock += dt;
      man.object.getWorldPosition(v);
      if (!started || v.distanceTo(last) > 2.5) { started = true; last.copy(v); trail.length = 0; }
      velocity.subVectors(v, last).divideScalar(Math.max(dt, 1e-3));
      last.copy(v);

      // shed: a few a second standing, a stream as she runs (carried on a little the way she goes, so they gather
      // in a tail behind her rather than lying strewn along her path)
      owe += dt * (1.2 + speed * 3.2 + (grounded ? 0 : 6));
      while (owe >= 1 && (hair.length || hem.length)) {
        owe -= 1;
        const fromHair = Math.random() < 0.6 || !hem.length;
        const j = (fromHair ? hair : hem)[Math.floor(Math.random() * (fromHair ? hair : hem).length)];
        const p = j.tail;
        emit(p.x + (Math.random() - 0.5) * 0.08, p.y + (Math.random() - 0.5) * 0.06, p.z + (Math.random() - 0.5) * 0.08,
          (Math.random() - 0.5) * 0.12 + velocity.x * 0.45, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.12 + velocity.z * 0.45,
          { l: 1.3 + Math.random() * 1.1, g: -0.04, s: 0.045 + Math.random() * 0.035, b: 1.0 + Math.random() * 0.4 });
      }
      if (owe > 1) owe = 1;

      // footfalls
      if (heightAt) {
        for (const s of ['l', 'r']) {
          const foot = man.bones[`ball_${s}`] ?? man.bones[`foot_${s}`];
          if (!foot) continue;
          foot.getWorldPosition(w);
          const lift = w.y - heightAt(w.x, w.z);
          if (lift > 0.16) up[s] = true;
          else if (lift < 0.07 && up[s]) {
            up[s] = false;
            if (grounded && speed > 2.5) burst(w.set(w.x, heightAt(w.x, w.z), w.z), Math.round(3 + speed * 1.1), speed);
          }
        }
      }
      if (!grounded) airborne += dt;
      else {
        if (airborne > 0.35 && heightAt) burst(v.set(v.x, heightAt(v.x, v.z), v.z), 22, 5);
        airborne = 0;
      }

      // the motes move: drifting on the air, the kicked-up ones falling back
      for (let i = 0; i < MOTES; i++) {
        if (age[i] >= life[i]) { color[i * 4 + 3] = 0; continue; }
        age[i] += dt;
        vel[i * 3 + 1] -= fall[i] * dt;
        const damp = Math.exp(-dt * 1.4);
        vel[i * 3] *= damp; vel[i * 3 + 2] *= damp;
        let ax = 0, az = 0;
        if (air) { air(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], w); ax = w.x * 0.06; az = w.z * 0.06; }
        pos[i * 3] += (vel[i * 3] + ax) * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += (vel[i * 3 + 2] + az) * dt;
        const k = age[i] / life[i];
        const twinkle = 0.7 + 0.3 * Math.sin(clock * 9 + seed[i]);
        const a = Math.min(1, k * 25) * (1 - k * k) * twinkle * base[i];
        color[i * 4] = tint[i * 3] * 1.9; color[i * 4 + 1] = tint[i * 3 + 1] * 1.9; color[i * 4 + 2] = tint[i * 3 + 2] * 1.9; color[i * 4 + 3] = Math.min(1, a);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;

      // the wisp: drawn behind the light at her throat while she sprints or is off the ground
      const want = Math.min(1, Math.max(0, (speed - 5.6) / 1.2)) * 0.9 + (grounded ? 0 : 0.8);
      strength += (Math.min(1, want) - strength) * (1 - Math.exp(-dt * (want > strength ? 6 : 3)));
      heart.getWorldPosition(w);
      trail.unshift({ p: w.clone(), t: clock });
      while (trail.length > WISP || (trail.length && clock - trail[trail.length - 1].t > WISP_LIFE)) trail.pop();
      const n = trail.length;
      for (let i = 0; i < WISP; i++) {
        const e = trail[Math.min(i, n - 1)];
        const p = e ? e.p : w;
        const q = trail[Math.min(i + 1, n - 1)]?.p ?? p;
        const r = trail[Math.max(i - 1, 0)]?.p ?? p;
        const fade = e && i < n ? Math.max(0, 1 - (clock - e.t) / WISP_LIFE) * Math.min(1, i / 3) : 0;
        for (const k of [0, 1]) {
          const o = (i * 2 + k) * 3;
          wp[o] = p.x; wp[o + 1] = p.y; wp[o + 2] = p.z;
          wd[o] = r.x - q.x; wd[o + 1] = r.y - q.y; wd[o + 2] = r.z - q.z;
          wf[i * 2 + k] = fade;
        }
      }
      wgeo.attributes.position.needsUpdate = true;
      wgeo.attributes.aDir.needsUpdate = true;
      wgeo.attributes.aFade.needsUpdate = true;
      wispMat.uniforms.uStrength.value = strength;
      wisp.visible = strength > 0.01 && n > 2;
    },
  };
}
