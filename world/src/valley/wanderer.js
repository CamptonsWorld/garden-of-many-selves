// The wanderer in the valley: Patch's starter man under a wide straw hat and a long blue cloak. The land is painted
// like a film's backgrounds, and he is drawn the way a film draws the people who walk in front of them: flat colour
// in two tones, light and shade, with a clean turn between them and an inked line round every part. The colour is
// here; the line is drawn by the frame's last pass (src/lib/frame.js), round whatever writes one of the small
// alphas below, which also tells the paint finish to leave him as he is.
import * as THREE from '../../vendor/three/three.module.js';
import { Cloak } from '../figure/cloak.js';
import { loadMan } from '../figure/man.js';
import { COMMON } from '../lib/index.js';

const fragment = /* glsl */ `
${COMMON}
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uLit2;
uniform vec3 uShade2;
uniform float uSplit;
uniform vec2 uInk;
uniform float uInside;
in vec3 vWorld;
in vec3 vN;
in vec3 vBind;
in float vFold;
in vec2 vCloth;
uniform vec3 uTrim;
layout(location = 0) out vec4 outC;
void main() {
  vec3 N = normalize(vN);
  // (which side is seen is asked of the normal, not of the triangle: the hat and the cloth are wound as they come)
  bool back = dot(N, uCamPos - vWorld) < 0.0;
  if (back) N = -N;
  bool lower = vBind.y < uSplit;
  // in the light or out of it, and nothing between: a figure in a film is two tones
  // (the shade of trees and clouds, but not his own shadow on the ground, which he stands in the middle of)
  float open = smoothstep(0.35, 0.6, openAt(vWorld.xz));
  float lit = smoothstep(0.0, 0.035, dot(N, uSunDir) + 0.06) * open;
  // the inside of a cloak is always in its own shade
  if (back && uInside > 0.5) lit = 0.0;
  // The folds of hanging cloth, as they are drawn: a few wedges of deeper colour rising from the hem, and the
  // bottom of whatever fold the wind or his walking has really put in it.
  float deep = 0.0;
  if (uInside > 0.5) {
    float across = vCloth.x * 5.0 + 0.2 * sin(vCloth.x * 23.0);
    float wedge = abs(fract(across) - 0.5);
    float rise = smoothstep(0.28, 1.0, vCloth.y);
    deep = (1.0 - smoothstep(0.13 * rise, 0.13 * rise + 0.012, wedge)) * step(0.3, vCloth.y);
    deep = max(deep, smoothstep(0.011, 0.014, back ? -vFold : vFold));
  }
  vec3 litPaint = lower ? uLit2 : uLit;
  vec3 shadePaint = lower ? uShade2 : uShade;
  // a band of another colour along the hem
  if (uInside > 0.5 && !back && vCloth.y > 0.935) {
    litPaint = uTrim;
    shadePaint = uTrim * vec3(0.66, 0.6, 0.7);
  }
  vec3 sun = uSunColor * 0.42 + uSkyColor * 0.3;
  // (the shade's light is nearly without colour: a shade colour is mixed as it should look, as cel paint is)
  float grey = dot(uSkyColor, vec3(0.333));
  vec3 sky = mix(uSkyColor, vec3(grey), 0.8) * 1.15 + 0.2;
  // three tones in all: in the light, in the shade, and the deep of a fold
  vec3 col = mix(shadePaint * sky, litPaint * sun, lit * (1.0 - deep));
  col = mix(col, shadePaint * sky * vec3(0.64, 0.64, 0.8), deep * (1.0 - lit));
  outC = vec4(applyFog(col, vWorld), lower ? uInk.y : uInk.x);
}
`;

const skinnedVertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
out vec3 vWorld;
out vec3 vN;
out vec3 vBind;
out float vFold;
out vec2 vCloth;
void main() {
  vFold = 0.0;
  vCloth = vec2(0.0);
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vBind = position;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const plainVertex = /* glsl */ `
in float aFold;
out vec3 vWorld;
out vec3 vN;
out vec3 vBind;
out float vFold;
out vec2 vCloth;
void main() {
  vFold = aFold;
  vCloth = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vBind = vec3(0.0, 10.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// What he wears: [in the light, in the shade], as paint. The shade is a colour of its own, cooler and deeper, not
// the light one made darker.
export const CLOTHES = {
  // Lumina, the Garden's guide: a moss shawl over a pale lavender gown, silver hair, a gilded hem.
  CLOAK: [[0.4, 0.5, 0.22], [0.15, 0.24, 0.17]],
  HAT: [[0.95, 0.93, 0.99], [0.63, 0.61, 0.8]],
  SHIRT: [[0.82, 0.76, 0.93], [0.45, 0.4, 0.68]],
  TROUSERS: [[0.58, 0.53, 0.88], [0.3, 0.26, 0.6]],
  BELT: [[0.96, 0.78, 0.42], [0.62, 0.44, 0.26]],
  SKIN: [[0.99, 0.87, 0.8], [0.72, 0.58, 0.68]],
  BOOTS: [[0.36, 0.3, 0.22], [0.17, 0.14, 0.13]],
  HAIR: [[0.95, 0.93, 0.99], [0.63, 0.61, 0.8]],
  EYES: [[0.2, 0.26, 0.4], [0.12, 0.14, 0.24]],
};

// The alpha each part writes: its number for the line. Two parts with different numbers get a line between them;
// all of them are below anything else in the valley, so the line is only ever round him.
const INK = { BELT: 0.105, CLOAK: 0.03, HAT: 0.06, HAIR: 0.09, BOOTS: 0.12, TROUSERS: 0.15, SHIRT: 0.18, SKIN: 0.21, EYES: 0.09 };

/**
 * @param field the valley's meadow: its uniforms are the light he stands in
 * @param onProgress 0 to 1 as his files arrive
 * @param clothes any of CLOTHES, to dress him otherwise
 */
export async function createWanderer(field, onProgress, clothes = {}) {
  const palette = { ...CLOTHES, ...clothes };
  const paint = (upper, { skinned = false, lower = upper, split = -10, inside = 0 } = {}) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.DoubleSide,
      uniforms: {
        ...field.uniforms,
        uLit: { value: new THREE.Color(...palette[upper][0]) },
        uShade: { value: new THREE.Color(...palette[upper][1]) },
        uLit2: { value: new THREE.Color(...palette[lower][0]) },
        uShade2: { value: new THREE.Color(...palette[lower][1]) },
        uSplit: { value: split },
        uInk: { value: new THREE.Vector2(INK[upper], INK[lower]) },
        uInside: { value: inside },
        uTrim: { value: new THREE.Color(0.95, 0.78, 0.4) },
      },
      vertexShader: skinned ? skinnedVertex : plainVertex,
      fragmentShader: fragment,
    });

  const man = await loadMan({ base: './figure/', onProgress });
  for (const mesh of man.meshes) {
    const name = `${mesh.name} ${mesh.material?.name ?? ''}`;
    if (/eyebrow|eyelash/.test(name)) {
      mesh.visible = false;
      continue;
    }
    mesh.material = /casualsuit/.test(name)
      ? paint('SHIRT', { skinned: true, lower: 'TROUSERS', split: 0.98 })
      : /shoes/.test(name)
        ? paint('BOOTS', { skinned: true })
        : /short01/.test(name)
          ? paint('HAIR', { skinned: true })
          : /high-poly/.test(name)
            ? paint('EYES', { skinned: true })
            : paint('SKIN', { skinned: true });
    mesh.frustumCulled = false;
  }

  // her hair: silver, a soft cap over the crown, a fall down her back, and loose strands that lift in the wind
  // (set on while she still stands in the pose she was made in, then carried by the head)
  man.object.updateMatrixWorld(true);
  const hairPaint = paint('HAIR');
  const hat = new THREE.Group();
  hat.position.set(0, 1.705, -0.012);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 24, 14, 0, Math.PI * 2, 0, 1.32), hairPaint);
  cap.scale.set(1.06, 1.05, 1.12);
  cap.position.set(0, 0.03, -0.012);
  cap.rotation.x = -0.18;
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16, Math.PI, Math.PI, 0, 2.5), hairPaint);
  back.scale.set(0.98, 1.3, 1.12);
  back.position.set(0, 0.0, -0.03);
  hat.add(cap, back);
  const strands = [];
  const strandCount = 13;
  for (let i = 0; i < strandCount; i++) {
    const t = i / (strandCount - 1) - 0.5; // -0.5 left to 0.5 right
    const side = Math.sign(t) || 1;
    const out = Math.abs(t);
    const len = 0.42 + 0.22 * Math.cos(t * 2.6) + 0.06 * Math.sin(i * 7.3);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(t * 0.2, 0.05, -0.05 - 0.06 * (1 - out)),
      new THREE.Vector3(t * 0.3 + side * out * 0.06, -0.12, -0.13),
      new THREE.Vector3(t * 0.36 + side * out * 0.16, -len * 0.62, -0.17),
      new THREE.Vector3(t * 0.3 + side * out * 0.26, -len, -0.13 + 0.05 * Math.sin(i)),
    ]);
    const tube = new THREE.TubeGeometry(curve, 14, 0.034 - 0.01 * out, 6, false);
    // taper to a point at the tip
    const pos = tube.attributes.position;
    const pts = curve.getSpacedPoints(14);
    for (let v = 0; v < pos.count; v++) {
      const ring = Math.floor(v / 7);
      const c = pts[Math.min(ring, 14)];
      const k = 1 - 0.85 * (ring / 14);
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * k, c.y + (pos.getY(v) - c.y) * k, c.z + (pos.getZ(v) - c.z) * k);
    }
    const strand = new THREE.Mesh(tube, hairPaint);
    strand.userData = { phase: i * 1.7, out, side };
    hat.add(strand);
    strands.push(strand);
  }
  // and two locks each side that fall forward over her shoulders, framing the face
  for (const [x, drop, lean] of [[-0.11, 0.5, -0.05], [-0.085, 0.36, -0.02], [0.085, 0.38, 0.02], [0.11, 0.52, 0.05]]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x * 0.9, 0.08, 0.02),
      new THREE.Vector3(x * 1.25, -0.06, 0.06),
      new THREE.Vector3(x * 1.45 + lean, -drop * 0.55, 0.1),
      new THREE.Vector3(x * 1.6 + lean * 2, -drop, 0.13),
    ]);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.026, 6, false), hairPaint);
    lock.userData = { phase: x * 40, out: 0.2, side: Math.sign(x) };
    hat.add(lock);
  }
  // the light at her heart: a small gold flame that glows through the gown
  const flameTex = (() => {
    // a small teardrop of flame: white at its core, gold, then a soft halo
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const halo = g.createRadialGradient(64, 72, 0, 64, 72, 62);
    halo.addColorStop(0, 'rgba(255,214,130,0.85)');
    halo.addColorStop(0.35, 'rgba(255,190,90,0.35)');
    halo.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 128, 128);
    const drop = (w, h, col) => {
      g.beginPath();
      g.moveTo(64, 72 - h);
      g.bezierCurveTo(64 + w * 0.2, 72 - h * 0.55, 64 + w, 72 - h * 0.1, 64, 72 + w * 0.9);
      g.bezierCurveTo(64 - w, 72 - h * 0.1, 64 - w * 0.2, 72 - h * 0.55, 64, 72 - h);
      g.fillStyle = col;
      g.fill();
    };
    drop(17, 40, '#f0a53c');
    drop(11, 28, '#ffd27a');
    drop(5, 15, '#fff8e6');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // (laid over the picture without touching the frame's alpha, which draws her inked line)
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  heart.scale.setScalar(0.2);
  heart.position.set(0, 1.36, 0.2);
  // her gown falls from the hips in a bell, over the legs
  const skirt = new THREE.Mesh(
    new THREE.LatheGeometry([[0.0, 0.06], [0.16, 0.05], [0.185, 0.0], [0.22, -0.18], [0.27, -0.4], [0.31, -0.6], [0.315, -0.63]].map(([r, y]) => new THREE.Vector2(r, y)), 28),
    paint('TROUSERS'),
  );
  skirt.position.set(0, 1.0, 0);
  // a gilded sash where it is gathered
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.028, 8, 28), paint('BELT'));
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.04;
  skirt.add(sash);
  man.object.add(skirt);
  skirt.updateMatrixWorld(true);
  (man.bones.pelvis ?? man.bones.Hips ?? man.bones.Head).attach(skirt);
  man.object.add(hat, heart);
  hat.updateMatrixWorld(true);
  heart.updateMatrixWorld(true);
  man.bones.Head.attach(hat);
  (man.bones.spine_03 ?? man.bones.Head).attach(heart);
  let hairClock = 0;

  // the cloak: cloth, moved by his walking and the valley's wind
  const cloak = new Cloak(man.bones);
  const { cols, rows } = cloak;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(cloak.p, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(cloak.normals, 3).setUsage(THREE.DynamicDrawUsage));
  const index = [];
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      const k = i + j * cols;
      index.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
    }
  }
  geometry.setIndex(index);
  // (where on the cloth: 0 to 1 round it, 0 at the collar to 1 at the hem)
  const where = new Float32Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) where.set([i / (cols - 1), j / (rows - 1)], (i + j * cols) * 2);
  geometry.setAttribute('uv', new THREE.BufferAttribute(where, 2));
  // how deep in a fold each point of the cloth is: what a painter would shade
  const folds = new Float32Array(cols * rows);
  geometry.setAttribute('aFold', new THREE.BufferAttribute(folds, 1).setUsage(THREE.DynamicDrawUsage));
  const cloakMesh = new THREE.Mesh(geometry, paint('CLOAK', { inside: 1 }));
  cloakMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(man.object, cloakMesh);
  return {
    man,
    hat,
    cloak,
    group,
    /** After he has moved: the cloth. `air(x, y, z, out)` is the wind there, `ground(x, z)` the land's height. */
    update(dt, air, ground, pace = 0) {
      cloak.update(dt, air, ground);
      hairClock += dt;
      for (const strand of strands) {
        const { phase, out, side } = strand.userData;
        const lift = Math.min(1, pace / 6);
        strand.rotation.x = -0.12 - 0.55 * lift + 0.07 * Math.sin(hairClock * 2.1 + phase);
        strand.rotation.z = side * (0.04 + 0.22 * out * (0.4 + lift)) + 0.06 * Math.sin(hairClock * 1.3 + phase * 0.7);
      }
      heart.material.opacity = 0.75 + 0.25 * Math.sin(hairClock * 2.4);
      // a fold's bottom is where the cloth to either side stands out from it, the way its outside faces
      const { p, normals } = cloak;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = (i + j * cols) * 3;
          const l = (Math.max(i - 1, 0) + j * cols) * 3;
          const r = (Math.min(i + 1, cols - 1) + j * cols) * 3;
          folds[i + j * cols] = (p[l] + p[r] - 2 * p[k]) * normals[k] + (p[l + 1] + p[r + 1] - 2 * p[k + 1]) * normals[k + 1] + (p[l + 2] + p[r + 2] - 2 * p[k + 2]) * normals[k + 2];
        }
      }
      geometry.attributes.aFold.needsUpdate = true;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.normal.needsUpdate = true;
    },
  };
}
