// Many small things in one draw.
import * as THREE from '../../vendor/three/three.module.js';

/** `shape` ({ pos, idx, nor? }) drawn once for each entry of `list`, which holds its own numbers, four to each of `names`. */
export function swarm(names, list, shape, material) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3)); if (shape.nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(shape.nor, 3)); g.setIndex(shape.idx);
  names.forEach((name, k) => { const a = new Float32Array(list.length * 4); list.forEach((q, i) => a.set(q[k], i * 4)); g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 4)); });
  g.instanceCount = list.length; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = 6;
  return m;
}
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const QUAD = { pos: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], idx: [0, 1, 2, 0, 2, 3] };
/** Faces a card at the eye: `right` and `up` from the picture's own axes. */
export const FACE = 'vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';
