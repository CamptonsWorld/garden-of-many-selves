// Your own figure in the valley: whoever made one in the Wardrobe and chose to walk as it (../places/self.js) walks
// here in Lumina's place, on the same skeleton and with the same clips, so the walk, the jump and the flight are hers.
//
// The valley has no lamps: like the creatures out there, each of the figure's flat faces is given its light and
// shade as paint. A walker is mostly seen from behind, so a second, softer light comes from behind them, or their
// whole back would be one flat tone.
import * as THREE from '../../vendor/three/three.module.js';
import { ownFigure } from '../places/self.js';
import { flatten } from '../places/companion.js';

const SUN = new THREE.Vector3(0.32, 0.8, 0.5).normalize(), BACK = new THREE.Vector3(-0.45, 0.35, -0.82).normalize();
const light = (n) => Math.min(1, 0.6 + 0.36 * Math.max(0, n.dot(SUN)) + 0.2 * Math.max(0, n.dot(BACK)) + 0.05 * n.y);

/**
 * @param model the saved character (walkingAs())
 * @param onProgress 0 to 1 as the figure's files arrive
 * @returns what the valley asks of whoever walks it: { man, group, update(dt) }
 */
export async function createSelf(model, onProgress) {
  const { man, body } = await ownFigure(model, { onProgress });
  flatten(man.object, light);
  // (a light they carry is laid over the picture without touching the frame's alpha, which the last pass draws its
  // lines from: as with the light at Lumina's throat)
  man.object.traverse((o) => {
    if (!o.isSprite) return;
    Object.assign(o.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    o.material.needsUpdate = true;
  });
  const group = new THREE.Group();
  group.add(man.object);
  return { man, group, body, update(dt) { if (group.visible) body.update(dt); } };
}
