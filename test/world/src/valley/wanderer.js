// The drawn wanderer: Patch's starter man dressed in paint as Lumina (lilac gown, silver hair). Lumina's own sculpted
// figure (lumina.js) walks the valley now; this one comes back with ?figure=drawn. The land is painted
// like a film's backgrounds, and he is drawn the way a film draws the people who walk in front of them: flat colour
// in two tones, light and shade, with a clean turn between them and an inked line round every part. The colour is
// here; the line is drawn by the frame's last pass (src/lib/frame.js), round whatever writes one of the small
// alphas below, which also tells the paint finish to leave him as he is.
import * as THREE from '../../vendor/three/three.module.js';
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
  // (her own colours hold in the evening light: the sun's warmth tints them but doesn't turn lilac to peach)
  vec3 sun = mix(uSunColor, vec3(dot(uSunColor, vec3(0.3333))), 0.5) * 0.42 + uSkyColor * 0.3;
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
  // Lumina, the Garden's guide: a lavender gown with a gilded hem and sash, bell sleeves, long silver hair.
  CLOAK: [[0.4, 0.5, 0.22], [0.15, 0.24, 0.17]],
  HAT: [[0.96, 0.94, 1.0], [0.62, 0.59, 0.8]],
  SHIRT: [[0.66, 0.56, 1.0], [0.38, 0.3, 0.68]],
  TROUSERS: [[0.58, 0.47, 0.96], [0.3, 0.23, 0.6]],
  SLEEVE: [[0.74, 0.66, 1.0], [0.42, 0.35, 0.7]],
  BELT: [[0.98, 0.8, 0.44], [0.64, 0.45, 0.27]],
  SKIN: [[1.0, 0.89, 0.84], [0.84, 0.68, 0.74]],
  BOOTS: [[0.62, 0.52, 0.78], [0.33, 0.27, 0.48]],
  HAIR: [[0.96, 0.94, 1.0], [0.62, 0.59, 0.8]],
  BROW: [[0.74, 0.7, 0.84], [0.5, 0.46, 0.64]],
  LASH: [[0.2, 0.15, 0.24], [0.14, 0.1, 0.18]],
  EYES: [[0.42, 0.52, 0.7], [0.3, 0.36, 0.55]],
};

// The alpha each part writes: its number for the line. Two parts with different numbers get a line between them;
// all of them are below anything else in the valley, so the line is only ever round him.
const INK = { BELT: 0.105, SLEEVE: 0.165, BROW: 0.075, LASH: 0.135, CLOAK: 0.03, HAT: 0.06, HAIR: 0.09, BOOTS: 0.12, TROUSERS: 0.15, SHIRT: 0.18, SKIN: 0.21, EYES: 0.09 };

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
    // (her brows are kept, drawn in silver; the lashes are left out, as a film leaves them on a figure this size)
    if (/eyelash/.test(name)) {
      mesh.visible = false;
      continue;
    }
    if (/eyebrow/.test(name)) {
      mesh.material = paint('BROW', { skinned: true });
      mesh.frustumCulled = false;
      continue;
    }
    mesh.material = /casualsuit/.test(name)
      ? paint('SHIRT', { skinned: true, lower: 'TROUSERS', split: 1.12 })
      : /shoes/.test(name)
        ? paint('BOOTS', { skinned: true })
        : /short01/.test(name)
          ? paint('HAIR', { skinned: true })
          : /high-poly/.test(name)
            ? paint('EYES', { skinned: true })
            : paint('SKIN', { skinned: true });
    mesh.frustumCulled = false;
  }

  // her hair: silver, a close cap over the crown, a long fall down her back to the waist, loose strands laid over
  // it, locks that fall forward over her shoulders, and a few wild wisps that lift in the air
  // (set on while she still stands in the pose she was made in, then carried by the head)
  man.object.updateMatrixWorld(true);
  const hairPaint = paint('HAIR');
  const hat = new THREE.Group();
  hat.position.set(0, 1.705, -0.012);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.124, 28, 16, 0, Math.PI * 2, 0, 1.28), hairPaint);
  cap.scale.set(1.05, 1.03, 1.1);
  cap.position.set(0, 0.032, -0.014);
  cap.rotation.x = -0.24;
  hat.add(cap);
  // the fall: a sheet that hangs from the crown behind, wider and wavier toward the ends
  {
    const U = 26;
    const V = 18;
    const L = 0.62;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let j = 0; j <= V; j++) {
      const v = j / V;
      for (let i = 0; i <= U; i++) {
        const u = i / U;
        const a = Math.PI + (u - 0.5) * (1.9 - 0.5 * v); // round the back of the head, gathering toward the ends
        const r = 0.13 + 0.03 * Math.sin(Math.min(1, v * 3) * Math.PI * 0.5);
        const wave = 0.012 * Math.sin(u * 31 + v * 4) + 0.02 * v * Math.sin(u * 9 + v * 7);
        const y = 0.06 - v * L - (j === V ? 0.04 * Math.sin(u * 23) : 0);
        pos.push(-Math.sin(a) * (r + wave), y, Math.cos(a) * (r + wave) - 0.01 - 0.06 * Math.min(1, v * 2.5));
        uv.push(u, v);
      }
    }
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < U; i++) {
        const k = i + j * (U + 1);
        idx.push(k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    var fall = new THREE.Mesh(g, hairPaint);
    hat.add(fall);
  }
  // a lock of hair: a flat ribbon along a curve, turned to face out from the head, tapering to a point
  const strand = (points, radius, data) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const N = 18;
    const pos = [];
    const idx = [];
    const width = radius * 2.6;
    for (let j = 0; j <= N; j++) {
      const t = j / N;
      const c = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const radial = new THREE.Vector3(c.x, 0, c.z);
      if (radial.lengthSq() < 1e-6) radial.set(0, 0, -1);
      radial.normalize();
      const across = new THREE.Vector3().crossVectors(tan, radial).normalize();
      const w = width * (1 - 0.92 * t ** 1.4) * (0.7 + 0.3 * Math.sin(Math.min(1, t * 4) * Math.PI * 0.5));
      pos.push(c.x + across.x * w, c.y + across.y * w, c.z + across.z * w, c.x - across.x * w, c.y - across.y * w, c.z - across.z * w);
      if (j < N) idx.push(2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, hairPaint);
    mesh.userData = data;
    hat.add(mesh);
    return mesh;
  };
  const strands = [];
  // strands laid over the fall, so it reads as hair and moves as hair
  for (let i = 0; i < 18; i++) {
    const t = i / 17 - 0.5;
    const side = Math.sign(t) || 1;
    const out = Math.abs(t);
    const len = 0.52 + 0.14 * Math.cos(t * 2.4) + 0.07 * Math.sin(i * 7.3);
    const a = Math.PI + t * 1.7;
    const r0 = 0.145;
    strands.push(
      strand(
        [
          new THREE.Vector3(-Math.sin(a) * r0 * 0.8, 0.07, Math.cos(a) * r0 * 0.8 - 0.01),
          new THREE.Vector3(-Math.sin(a) * (r0 + 0.03), -0.1, Math.cos(a) * (r0 + 0.03) - 0.03),
          new THREE.Vector3(-Math.sin(a) * (r0 + 0.04) + side * out * 0.03, -len * 0.55, Math.cos(a) * (r0 + 0.05) - 0.07),
          new THREE.Vector3(-Math.sin(a) * (r0 + 0.02) + side * out * 0.06, -len, Math.cos(a) * (r0 + 0.04) - 0.08 + 0.03 * Math.sin(i)),
        ],
        0.019,
        { phase: i * 1.7, out, side, sway: 1 },
      ),
    );
  }
  // locks that fall forward over her shoulders, framing the face
  for (const [x, drop, lean] of [[-0.12, 0.56, -0.04], [-0.095, 0.42, -0.015], [0.095, 0.44, 0.015], [0.12, 0.58, 0.04]]) {
    strands.push(
      strand(
        [
          new THREE.Vector3(x * 0.75, 0.1, 0.03),
          new THREE.Vector3(x * 1.12, -0.03, 0.065),
          new THREE.Vector3(x * 1.35 + lean, -drop * 0.5, 0.1),
          new THREE.Vector3(x * 1.55 + lean * 2, -drop, 0.13),
        ],
        0.017,
        { phase: x * 40, out: 0.15, side: Math.sign(x), sway: 0.35 },
      ),
    );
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
  // her gown falls from the hips to her ankles in a bell, with folds rising from a gilded hem
  const skirtGeometry = new THREE.LatheGeometry(
    [[0.0, 0.15], [0.16, 0.145], [0.172, 0.1], [0.188, 0.04], [0.225, -0.1], [0.27, -0.34], [0.32, -0.6], [0.365, -0.8], [0.405, -0.955]].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  {
    // a soft wave in the hem, as cloth falls
    const p = skirtGeometry.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v);
      const z = p.getZ(v);
      const y = p.getY(v);
      const r = Math.hypot(x, z);
      if (r < 1e-4) continue;
      const a = Math.atan2(z, x);
      const k = 1 + Math.max(0, -y - 0.3) * 0.08 * Math.sin(a * 7);
      p.setXYZ(v, x * k, y, z * k);
    }
    skirtGeometry.setAttribute('aFold', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    skirtGeometry.computeVertexNormals();
  }
  const skirt = new THREE.Mesh(skirtGeometry, paint('TROUSERS', { inside: 1 }));
  skirt.position.set(0, 0.99, 0);
  const skirtRest = Float32Array.from(skirtGeometry.attributes.position.array);
  // a gilded sash where it is gathered
  const belt = paint('BELT');
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 32), belt);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.12;
  skirt.add(sash);
  man.object.add(skirt);
  skirt.updateMatrixWorld(true);
  (man.bones.pelvis ?? man.bones.Head).attach(skirt);
  // bell sleeves, from the elbow flaring past the wrist
  const sleevePaint = paint('SLEEVE', { inside: 1 });
  for (const s of ['l', 'r']) {
    const elbow = man.bones[`lowerarm_${s}`];
    const hand = man.bones[`hand_${s}`];
    if (!elbow || !hand) continue;
    const from = elbow.getWorldPosition(new THREE.Vector3());
    const to = hand.getWorldPosition(new THREE.Vector3());
    const along = to.clone().sub(from);
    const len = along.length();
    const g = new THREE.LatheGeometry([[0.05, 0], [0.056, -0.3], [0.074, -0.75], [0.1, -1.04], [0.096, -1.1]].map(([r, y]) => new THREE.Vector2(r, y * len)), 24);
    g.setAttribute('aFold', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const sleeve = new THREE.Mesh(g, sleevePaint);
    sleeve.position.copy(from);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), along.normalize());
    man.object.add(sleeve);
    sleeve.updateMatrixWorld(true);
    elbow.attach(sleeve);
  }
  man.object.add(hat, heart);
  hat.updateMatrixWorld(true);
  heart.updateMatrixWorld(true);
  man.bones.Head.attach(hat);
  // a finer head than the starter figure's, under all that hair
  man.bones.Head.scale.set(0.9, 0.93, 0.92);
  (man.bones.spine_03 ?? man.bones.Head).attach(heart);
  let hairClock = 0;

  const group = new THREE.Group();
  group.add(man.object);
  return {
    man,
    hat,
    group,
    /** After he has moved: the cloth. `air(x, y, z, out)` is the wind there, `ground(x, z)` the land's height. */
    update(dt, air, ground, pace = 0) {
      hairClock += dt;
      const lift = Math.min(1, pace / 6);
      for (const strand of strands) {
        const { phase, out, side, sway } = strand.userData;
        strand.rotation.x = (-0.08 - 0.5 * lift + 0.06 * Math.sin(hairClock * 2.1 + phase)) * sway;
        strand.rotation.z = (side * (0.03 + 0.18 * out * (0.4 + lift)) + 0.05 * Math.sin(hairClock * 1.3 + phase * 0.7)) * sway;
      }
      fall.rotation.x = -0.05 - 0.38 * lift + 0.03 * Math.sin(hairClock * 1.7);
      heart.material.opacity = 0.78 + 0.22 * Math.sin(hairClock * 2.4);
      // the gown's lower half swings behind her as she goes, and ripples
      const p = skirtGeometry.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const y = skirtRest[v * 3 + 1];
        const below = Math.max(0, -y - 0.15) / 0.8;
        const x = skirtRest[v * 3];
        const z = skirtRest[v * 3 + 2];
        const a = Math.atan2(z, x);
        const ripple = 0.012 * below * Math.sin(a * 6 + hairClock * (3 + 5 * lift));
        p.setXYZ(v, x * (1 + ripple * 3), y + Math.abs(ripple) * 0.5, z * (1 + ripple * 3) - 0.16 * lift * below * below);
      }
      p.needsUpdate = true;
    },
  };
}
