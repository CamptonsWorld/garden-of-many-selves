// Lumina, the Garden's guide, as the one who walks the valley: her own sculpted figure (silver hair, a moss-green
// robe in tatters, bare feet, a gold light at her throat), rigged on the same skeleton as Patch's starter man so
// every clip he has, walk, run, jump, turn, plays on her.
//
// She is painted the way the valley paints the people who walk in front of it: her own colours, read from her
// texture, laid on in two tones of light with a soft turn between them, and an inked line drawn by the frame's
// last pass round her and between her hair, skin and robe (each writes its own small alpha, below anything else
// in the valley, which also tells the paint finish to leave her as she is).
import * as THREE from '../../vendor/three/three.module.js';
import { loadMan } from '../figure/man.js';
import { createSprings } from '../figure/springs.js';
import { createTrails } from './trails.js';
import { COMMON } from '../lib/index.js';

// the alpha for the line: hair, skin and robe each have their own, so the line falls between them
// (hair and skin share one: no line drawn across her face where her hair falls over it)
const INK = { HAIR: 0.21, SKIN: 0.21, ROBE: 0.15, GOLD: 0.105 };

// her body, as the hair and robe meet it: spheres and capsules on her bones (offsets in the bone's own space,
// where +Y runs down the bone to the next joint), a little fuller than her body for the cloth over it
const BODY = {
  head: { from: 'Head', offset: [0, 0.1, 0], r: 0.1 },
  neck: { from: 'neck_01', to: 'Head', r: 0.055 },
  back: { from: 'spine_03', to: 'neck_01', r: 0.12 },
  chest: { from: 'spine_01', to: 'spine_03', r: 0.14 },
};
for (const s of ['l', 'r']) {
  Object.assign(BODY, {
    [`shoulder_${s}`]: { from: `clavicle_${s}`, to: `upperarm_${s}`, r: 0.06 },
    [`upperarm_${s}`]: { from: `upperarm_${s}`, to: `lowerarm_${s}`, r: 0.065 },
    [`lowerarm_${s}`]: { from: `lowerarm_${s}`, to: `hand_${s}`, r: 0.05 },
    [`thigh_${s}`]: { from: `thigh_${s}`, to: `calf_${s}`, r: 0.09 },
    [`calf_${s}`]: { from: `calf_${s}`, to: `foot_${s}`, r: 0.065 },
    [`foot_${s}`]: { from: `foot_${s}`, to: `ball_${s}`, r: 0.045 },
  });
}
const LEGS = Object.keys(BODY).filter((n) => /^(thigh|calf|foot)_/.test(n));
const UPPER = Object.keys(BODY).filter((n) => !/^(thigh|calf|foot|lowerarm)_/.test(n));
// how each swings: a robe is heavier and stiffer than hair; both are carried most of the way with her as she
// travels, so a run trails them back a little and a turn swings them out
const ROBE = { stiffness: 1.3, drag: 0.25, gravity: 0.6, wind: 0.08, carry: 0.9, radius: 0.015, colliders: LEGS, around: 'pelvis', ring: 'robe' };
const HAIR = { stiffness: 1.1, drag: 0.3, gravity: 0.5, wind: 0.1, carry: 0.85, radius: 0.015, colliders: UPPER };

const vertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
out vec3 vWorld;
out vec3 vN;
out vec2 vUv;
out float vRestY;
void main() {
  vUv = uv;
  vRestY = position.y; // how high on her this point is, as sculpted (her soles at 0)
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
${COMMON}
uniform sampler2D uMap;
uniform vec4 uInk;
in vec3 vWorld;
in vec3 vN;
in vec2 vUv;
in float vRestY;
uniform vec3 uSole;
layout(location = 0) out vec4 outC;
void main() {
  vec3 N = normalize(vN);
  bool back = dot(N, uCamPos - vWorld) < 0.0;
  if (back) N = -N;
  // her colours, a little softened (a coarser level of the texture), as a painter would lay them
  vec3 base = texture(uMap, vUv, 0.8).rgb;
  // (what a part is, hair, skin or robe, is read from a blurred look at the texture, so the line between them is
  // drawn along the real edge and not round every fleck of moss)
  vec3 broad = texture(uMap, vUv, 4.5).rgb;
  float hi = max(broad.r, max(broad.g, broad.b));
  float sat = (hi - min(broad.r, min(broad.g, broad.b))) / max(hi, 1e-3);
  // the display base she was sculpted on left its pale stone in the texture under her feet: up there it is her
  // silver hair, down here it is the sole of her foot
  bool stone = vRestY < 0.16 && hi > 0.5 && sat < 0.13;
  if (stone) { base = uSole; broad = uSole; hi = max(uSole.r, max(uSole.g, uSole.b)); sat = 0.25; }
  bool hair = hi > 0.62 && sat < 0.13;
  float bhi = max(base.r, max(base.g, base.b));
  bool gold = base.r > 0.55 && base.g > 0.45 && base.b < base.g * 0.7 && (bhi - base.b) / bhi > 0.35;
  bool skin = !hair && broad.r > broad.g + 0.05 && broad.r > broad.b && hi > 0.42;
  // in the light or out of it, with a short soft turn: the shade of trees and clouds counts, her own doesn't
  float open = smoothstep(0.35, 0.6, openAt(vWorld.xz));
  float lit = smoothstep(-0.02, 0.16, dot(N, uSunDir) + 0.08) * open;
  // the inside of the robe, seen through its rents, is in its own shade
  if (back) lit *= 0.25;
  vec3 sun = mix(uSunColor, vec3(dot(uSunColor, vec3(0.3333))), 0.45) * 0.55 + uSkyColor * 0.36;
  float grey = dot(uSkyColor, vec3(0.333));
  vec3 sky = mix(uSkyColor, vec3(grey), 0.7) * 1.25 + 0.26;
  // the shade is cooler and a touch deeper in colour, not just darker
  vec3 shadeTint = mix(vec3(0.78, 0.8, 1.0), vec3(1.0), 0.25);
  vec3 litCol = base * sun * 1.12;
  vec3 shadeCol = pow(base, vec3(1.12)) * sky * shadeTint * 0.92;
  vec3 col = mix(shadeCol, litCol, lit);
  // a rim of the low sun round her edge when she stands against it
  float rim = pow(1.0 - max(dot(N, normalize(uCamPos - vWorld)), 0.0), 3.0) * max(dot(-normalize(uCamPos - vWorld), uSunDir), 0.0);
  col += uSunColor * base * rim * 0.35 * open;
  // the light at her throat glows on its own
  if (gold) col = max(col, base * vec3(1.25, 1.1, 0.8));
  float ink = hair ? uInk.x : skin ? uInk.y : uInk.z;
  outC = vec4(applyFog(col, vWorld), ink);
}
`;

/**
 * @param field the valley's meadow: its uniforms are the light she stands in
 * @param onProgress 0 to 1 as her files arrive
 */
export async function createLumina(field, onProgress) {
  const man = await loadMan({ base: './figure/', man: 'lumina.glb', onProgress });
  const map = man.meshes[0]?.material?.map;
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  const paint = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: {
      ...field.uniforms,
      uMap: { value: map },
      uInk: { value: new THREE.Vector4(INK.HAIR, INK.SKIN, INK.ROBE, INK.GOLD) },
      // the skin of her feet (the texture's own, linear), for the soles
      uSole: { value: new THREE.Vector3(0.69, 0.45, 0.38) },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  for (const mesh of man.meshes) {
    mesh.material = paint;
    mesh.frustumCulled = false;
  }

  // the gold light at her throat, glowing a little in the dusk
  // (laid over the picture without touching the frame's alpha, which draws her inked line)
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,236,170,1)');
    r.addColorStop(0.3, 'rgba(255,200,110,0.5)');
    r.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  heart.scale.setScalar(0.11);
  heart.position.set(0.072, 1.452, 0.095);
  man.object.add(heart);
  man.object.updateMatrixWorld(true);
  (man.bones.spine_03 ?? man.bones.Head).attach(heart);

  // her hair and robe hang from chains of their own (the rig lists them), swung with springs after the clips
  let chains = null;
  man.object.traverse((o) => { if (o.userData?.chains) chains = o.userData.chains; });
  const springs = chains ? createSprings(man.object, man.bones, [
    ...(chains.robe ?? []).map((names) => ({ names, ...ROBE })),
    ...(chains.hair ?? []).map((names) => ({ names, ...HAIR })),
  ], BODY) : null;

  let clock = 0;
  const group = new THREE.Group();
  group.add(man.object);
  // and the light she leaves behind her: motes from her hair and hem, bursts where her feet land, a wisp at speed
  const trails = createTrails(man, springs, heart);
  group.add(trails.group);
  return {
    man,
    group,
    springs,
    trails,
    update(dt, air, heightAt, speed = 0, grounded = true) {
      clock += dt;
      if (group.visible) {
        springs?.update(dt, air, heightAt);
        trails.update(dt, { speed, grounded, air, heightAt });
      }
      heart.material.opacity = 0.55 + 0.25 * Math.sin(clock * 2.4);
    },
  };
}
