// The visitor's own ship as it stands somewhere else: on Lull, and in the crossing. It looks just as they have made it,
// seen from outside, with its windows lit. (The inside is world/ship.html.)
//
//   const ship = makeParkedShip({ few });   scene.add(ship.object);   each frame: ship.tick(seconds)
//   object  its nose points along +x, its ramp is on the +z side, and y = 0 is the ground (its legs reach 0.6 m below that,
//           for ground that falls away). Real size: about 30 metres from end to end.
//   size    { x, y, z } metres over all ·  ramp  { x, z, nx, nz } the foot of the ramp, and which way it faces
//   fly(on) folds the legs and the ramp away and lights the engines; fly(false) sets it down again
import { Build, clamp, dark, ease, THREE } from '../den/build.js';
import { HULL, makeHull } from './hulls.js';
import { ownShip, WIDTHS } from './own.js';
import { lit, pourPlain } from './plain.js';
import { openWindows, skinPaint } from './skin.js';

const DEEP = 0.6;
/** of: a ship's own fields (own.js), or nothing for the visitor's own. */
export function makeParkedShip({ few = false, of = ownShip() } = {}) {
  const made = makeHull(of.id, of, { outside: true, few }), up = -made.stands, W = WIDTHS[of.size] ?? 1, H = 1 + (W - 1) * 0.6, object = new THREE.Group(), body = new THREE.Group(), gear = new THREE.Group();
  openWindows(made);
  const skins = (list, holes) => { for (const { key, geo } of list) { const glow = key === 'glass', m = new THREE.Mesh(geo, glow ? skinPaint(key) : skinPaint(key, holes)); m.castShadow = !glow; m.receiveShadow = !glow; body.add(m); } };
  skins(made.shell.skins, 'side'); skins(made.roof.skins, 'roof');
  const still = (s) => ({ ...s, parts: s.trim ?? s.parts }), rest = pourPlain([still(made.shell), still(made.roof), made.body, ...made.arms]); body.add(rest);
  // longer feet and a longer ramp, for a small round world
  const more = new Build('#6a4329', '#6a4329', 3), q = made.hatch, trim = of.b || HULL[made.id ?? of.id]?.b || '#6a4329', foot = { x: q.x + q.nx * 4.5, z: q.z + q.nz * 4.5 };
  for (const x of [1, -1]) for (const z of [1, -1]) { const X = x * made.hull.A * 0.46, Z = z * (made.hull.half(X) * 0.62 + 0.95); more.rod('wood', 0.4, DEEP + 0.1, dark(trim, 0.1), [X * 1.1, made.stands - DEEP, Z]); }
  more.board(1.5, 0.1, 1.3, '#9a7448', [foot.x + q.nx * 0.45, made.stands - 0.27, foot.z + q.nz * 0.45], new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(q.nx, q.nz)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(up, 4.2)))).toArray().slice(0, 3));
  gear.add(pourPlain([made.gear, more.done()]));
  // the engines' light, unseen until it flies
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.9, 9, 20, 1, true).rotateZ(Math.PI / 2).translate(-4.5, 0, 0), new THREE.MeshBasicMaterial({ color: of.e || '#ffd48a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), plumes = [-2, 0, 2].map((z) => { const m = plume.clone(); m.position.set(-made.hull.half2(z) - 1.2, z ? 0.6 : 1.2, z); m.visible = false; body.add(m); return m; });
  for (const g of [body, gear]) { g.scale.set(W, H, W); g.position.y = up * H; object.add(g); }
  object.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  let going = false, k = 0, was = null;
  return {
    object, size: { x: size.x, y: size.y, z: size.z }, ramp: { x: foot.x * W, z: foot.z * W, nx: q.nx, nz: q.nz },
    tick(t) {
      const dt = was === null ? 0 : clamp(t - was, 0, 0.1); was = t; rest.userData.tick(t);
      k = clamp(k + (going ? dt : -dt) / 1.8);
      const f = ease(k); gear.scale.y = H * (1 - f * 0.97); gear.visible = k < 0.995; lit().color.setScalar(1 + 0.5 * f);
      plumes.forEach((m, i) => { m.visible = k > 0.02; m.scale.set(f * (1 + 0.12 * Math.sin(t * 11 + i * 2)), f, f); m.material.opacity = 0.4 * f; });
    },
    fly(on) { going = on; },
  };
}
