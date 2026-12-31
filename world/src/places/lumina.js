import { fabric, robeTint } from '../figure/wardrobe.js';
// Lumina standing in one of the small places: her lighter figure (the one in her bubble on the site), breathing,
// her hair and robe on their springs, looking at what you look at, with a welcome and a hand that talks.
import * as THREE from '../../vendor/three/three.module.js';
import { finishPortrait, lipUniforms, moveLips, shadeMouth } from '../figure/portrait.js';
import { loadMan } from '../figure/man.js';
import { createSprings } from '../figure/springs.js';
import { BODY, ROBE, HAIR } from '../figure/lumina-body.js';
import { ease, glow } from './kit.js';

const vertex = /* glsl */ `
attribute float lipSide;
${lipUniforms}
varying vec3 vClothPos;
uniform vec3 uCloth;
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() { vUv = uv; vClothPos = position;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  ${moveLips}
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const fragment = /* glsl */ `
${lipUniforms}
varying vec3 vClothPos;
uniform vec3 uCloth;
uniform sampler2D uMap; uniform vec3 uSun, uSunColor, uSky, uLamp, uLampColor; uniform float uLampMost; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() { vec3 N = normalize(vN), Vw = normalize(cameraPosition - vW); bool back = dot(N, Vw) < 0.0; if (back) N = -N;
  vec3 base = texture2D(uMap, vUv, 0.4).rgb; ${fabric}
  float hi = max(base.r, max(base.g, base.b));
  bool gold = base.r > 0.55 && base.g > 0.45 && base.b < base.g * 0.7 && (hi - base.b) / hi > 0.35;
  vec3 toLamp = uLamp - vW; float d2 = dot(toLamp, toLamp);
  float lamp = smoothstep(-0.2, 0.5, dot(N, normalize(toLamp))) / (0.5 + d2 * 0.45), sun = smoothstep(0.0, 0.35, dot(N, uSun));
  if (back) { lamp *= 0.35; sun *= 0.2; }
  lamp = min(lamp, uLampMost);
  vec3 col = base * (uSky * (0.75 + 0.25 * N.y) + uLampColor * lamp + uSunColor * sun * 0.5);
  float rim = pow(clamp(1.0 - dot(N, Vw), 0.0, 1.0), 3.0) * smoothstep(-0.4, 0.6, dot(-Vw, uSun)); col += uSunColor * base * rim * 1.1;
  if (gold) col = max(col, base * vec3(1.6, 1.3, 0.8));
  ${shadeMouth}
  gl_FragColor = vec4(col, 1.0); }`;

/**
 * Her figure, painted for the light of the place (`lit`: sun, sunColor, sky, lamp, lampColor), standing at the origin, with
 * her hair and robe on their springs and the light at her throat. `clips`: the file of her moves.
 */
export async function figure({ sun, sunColor, sky, lamp, lampColor, lampMost = 2 }, clips = 'bubble-clips.glb', onProgress) {
  const man = await loadMan({ base: new URL('../../figure/', import.meta.url).href, man: 'lumina-bubble.glb', clips, onProgress });
  const map = man.meshes[0].material.map;
  map.colorSpace = THREE.SRGBColorSpace;
  const paint = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: fragment, uniforms: {
    uCloth: { value: robeTint() }, uVoice: { value: 0 }, uRound: { value: 0 },
    uMap: { value: map }, uSun: { value: sun }, uSunColor: { value: sunColor }, uSky: { value: sky }, uLamp: { value: lamp }, uLampColor: { value: lampColor }, uLampMost: { value: lampMost } } });
  for (const m of man.meshes) { finishPortrait(m, true); m.material = paint; m.frustumCulled = false; m.receiveShadow = false; }
  const body = man.object, bones = man.bones;
  // (at rest, at the origin: the springs and the light at her throat take their places from it)
  const heart = glow(new THREE.Vector3(0.072, 1.452, 0.095), 0.14, '#ffd27a', 0.7);
  body.add(heart);
  body.updateMatrixWorld(true);
  (bones.spine_03 ?? bones.Head).attach(heart);
  let chains = null;
  body.traverse((o) => { if (o.userData?.chains) chains = o.userData.chains; });
  const springs = chains ? createSprings(body, bones, [...(chains.robe ?? []).map((names) => ({ names, ...ROBE })), ...(chains.hair ?? []).map((names) => ({ names, ...HAIR }))], BODY) : null;
  return { man, heart, springs, lips: paint.uniforms };
}

export async function standIn({ at, face, ...lit }) {
  const { man, heart, springs, lips } = await figure(lit), body = man.object, bones = man.bones;
  body.position.copy(at);
  body.rotation.y = face;
  const mixer = new THREE.AnimationMixer(body);
  mixer.clipAction(man.clips.Idle).play();

  const UP = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  const own = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, body.rotation.y);
  const set = (bone, w) => { bone.parent.getWorldQuaternion(pq).invert(); bone.quaternion.copy(pq.multiply(w)); bone.updateMatrixWorld(true); };
  const aim = (n, c, dir, w) => {
    bones[n].getWorldPosition(a);
    bones[c].getWorldPosition(b);
    q.setFromUnitVectors(b.sub(a).normalize(), dir.normalize());
    set(bones[n], bones[n].getWorldQuaternion(wq).premultiply(q2.identity().slerp(q, w)));
  };
  const turn = (n, axis, angle) => set(bones[n], bones[n].getWorldQuaternion(wq).premultiply(q2.setFromAxisAngle(axis, angle)));
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  let act = null, t = 0, clock = 0, sound = '';
  const want = new THREE.Vector3(0, 1.5, 4), look = want.clone();
  const air = (x, y, z, out) => out.set(0.3 + 0.25 * Math.sin(clock * 0.6), 0, 0.12 * Math.sin(clock * 0.43));
  return {
    object: body,
    /** 'welcome' (a hand to her heart), 'offer' (an open hand toward the table) or 'talk' */
    act(name, seconds = 3) { act = { name, seconds }; t = 0; },
    // These rooms have silent captions. Follow the exact letters as they
    // appear and let the lips come together at spaces and punctuation.
    caption(letter) { sound = letter || ''; },
    lookAt(p) { want.copy(p); },
    update(dt) {
      clock += dt;
      const open = /[aeiy]/i.test(sound) ? .72 : /[ou]/i.test(sound) ? .5 : /[cdfghjklnqrstvxz]/i.test(sound) ? .24 : 0;
      lips.uVoice.value = THREE.MathUtils.damp(lips.uVoice.value, open, 25, dt);
      lips.uRound.value = THREE.MathUtils.damp(lips.uRound.value, /[ouw]/i.test(sound) ? .74 : 0, 21, dt);
      mixer.update(dt);
      body.updateMatrixWorld(true);
      if (act) {
        t += dt;
        const k = Math.min(ease(t / 0.5), ease((act.seconds - t) / 0.6));
        if (act.name === 'welcome') {
          aim('upperarm_r', 'lowerarm_r', own(-0.3, -0.75, 0.55), k);
          bones.lowerarm_r.getWorldPosition(b);
          aim('lowerarm_r', 'hand_r', own(-0.02, 1.36, 0.16).add(body.position).sub(b), k);
          turn('Head', own(1, 0, 0), 0.14 * k);
        } else {
          aim('upperarm_r', 'lowerarm_r', own(-0.35, -0.72, 0.5), k);
          aim('lowerarm_r', 'hand_r', own(-0.35, 0.1 + 0.1 * Math.sin(t * 3), 0.9), k);
          if (act.name === 'talk') turn('Head', own(1, 0, 0), 0.05 * k * Math.sin(t * 4.4));
        }
        if (t >= act.seconds) act = null;
      }
      look.lerp(want, Math.min(1, dt * 2.5));
      bones.Head.getWorldPosition(a);
      const d = b.copy(look).sub(a);
      const yaw = THREE.MathUtils.clamp(wrap(Math.atan2(d.x, d.z) - body.rotation.y), -0.9, 0.9);
      const pitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.3, 0.5);
      turn('neck_01', UP, yaw * 0.4);
      turn('Head', UP, yaw * 0.5);
      turn('Head', own(1, 0, 0), pitch * 0.6);
      springs?.update(dt, air, () => at.y);
      heart.material.opacity = 0.5 + 0.2 * Math.sin(clock * 2.4);
    },
  };
}
