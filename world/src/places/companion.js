// Your familiar keeps you company. The one chosen on the character page (GardenCharacter's familiar.kind) keeps at
// her side in a place: it lets her get a little ahead and trots after, hurries when she is far off, turns to
// look up at her when she stands, and the winged ones come up with her when she flies. Nobody is shown until a
// familiar has been chosen. The creature itself is familiar.js's.
import * as THREE from '../../vendor/three/three.module.js';
import { makeFamiliar } from './familiar.js';
import { character } from './self.js';

const FLIERS = new Set(['butterfly', 'owl', 'dragon']);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turnTo = (a, b, k) => wrap(a + wrap(b - a) * k);

/** The creature in plain colour, for a land painted that way (its own materials want lamps). A flat-faced figure
 *  (one made like the Garden's wild creatures) is given each face's light and shade as
 *  paint, as they are out there. `light(n)`: how bright a face turned toward `n` is, 0 to 1 (the creatures' own
 *  light unless said). */
const SUN = new THREE.Vector3(0.32, 0.8, 0.5).normalize();
const creatureLight = (n) => Math.min(1, 0.6 + 0.4 * Math.max(0, n.dot(SUN)) + (n.y < -0.35 ? -0.1 : 0));
export function flatten(root, light = creatureLight) {
  const made = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m?.isMeshStandardMaterial || o.userData.familiar) return;
    const geo = o.geometry, pos = geo.attributes.position, faceted = !!m.flatShading && !geo.index && pos.count % 3 === 0;
    if (faceted) {
      let col = geo.attributes.color;
      if (!col) { col = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3); geo.setAttribute('color', col); }
      for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
        const shade = light(b.sub(a).cross(c.sub(a)).normalize());
        for (let k = 0; k < 3; k++) col.setXYZ(i + k, shade, shade, shade);
      }
      col.needsUpdate = true;
    }
    // (a person's own figure is modelled smooth: each of its points has the light of the way it faces. Cloth that moves
    // keeps the light it had as it was made.)
    const shaped = !faceted && !!m.userData.shaped && !!geo.attributes.normal;
    if (shaped) {
      const nor = geo.attributes.normal, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) col.fill(light(a.fromBufferAttribute(nor, i).normalize()), i * 3, i * 3 + 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    if (!made.has(m)) {
      const color = m.color.clone();
      if (m.emissive.getHex() && m.emissiveIntensity > 0 && !m.emissiveMap) color.lerp(m.emissive, Math.min(1, m.emissiveIntensity)); // what glows, glows
      made.set(m, new THREE.MeshBasicMaterial({ color, map: m.map, vertexColors: faceted || shaped, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, depthWrite: m.depthWrite }));
    }
    o.material = made.get(m);
    o.castShadow = o.receiveShadow = false;
  });
}

/**
 * @param scene where it stands
 * @param feet () => where she stands (a Vector3)
 * @param yaw () => the way she faces (radians; forward is (sin, cos))
 * @param floorAt (x, z, near) => the height of the ground there, looked for from about `near`
 * @param flying () => is she in the air?
 * @param flat true where the land is painted in flat colour and has no lamps of its own (the meadow)
 * @param world a round one (lull/me.js `placing`): { carried, tilt } , so that it moves with the ground and stands on it
 * @param wear done to the creature once it is made or dressed again (Lull's light and shadows)
 */
export function createCompanion({ scene, feet, yaw, floorAt, flying = () => false, scale = 1.2, flat = false, world = null, wear = null }) {
  const holder = new THREE.Group(), at = new THREE.Vector3(), want = new THREE.Vector3(), d = new THREE.Vector3();
  let fam = null, kind = '', look = '', placed = false, facing = 0, pace = 0;
  holder.visible = false;
  scene.add(holder);
  world?.carried.push((move) => move(at));
  const worn = () => { const it = fam; if (wear && it) it.ready.then(() => { if (fam === it) wear(it.object); }); };
  function choose() {
    const G = window.GardenCharacter;
    let f = null;
    try { f = G?.exists?.() ? G.read().familiar : null; } catch {}
    const k = f?.kind && f.kind !== 'other' ? f.kind : '', style = f?.style ?? null, now = JSON.stringify(style);
    if (k === kind && now === look) return;
    look = now;
    if (k === kind) { fam?.dress(style); worn(); return; }
    fam?.dispose();
    kind = k; fam = null; placed = false;
    if (!k) { holder.visible = false; return; }
    fam = makeFamiliar(k, { style, flat });
    fam.object.scale.setScalar(scale);
    holder.add(fam.object);
    worn();
  }
  addEventListener('garden-character', choose);
  addEventListener('storage', (e) => { if (!e.key || e.key === 'garden-character-v1') choose(); });
  choose();
  // a place that has not loaded the character's code: bring it in, only for someone who has one
  try { if (!window.GardenCharacter && /"familiar"/.test(localStorage.getItem('garden-character-v1') ?? '')) character().then(choose); } catch { /* no storage here */ }
  return {
    get kind() { return kind; },
    get object() { return holder; },
    choose,
    /** A small trick, when she is asked to. */
    call() { fam?.call(); },
    update(dt, shown = true) {
      holder.visible = !!fam && shown;
      if (!fam || !shown) { placed = false; return; }
      const p = feet(), y = yaw(), up = flying(), wings = FLIERS.has(kind);
      // its place: at her left side, half a step back (beside her in the picture, never between her and the eye)
      want.set(p.x - Math.sin(y) * 0.25 + Math.cos(y) * 0.85, 0, p.z - Math.cos(y) * 0.25 - Math.sin(y) * 0.85);
      if (!placed) { at.copy(want); at.y = floorAt(at.x, at.z, p.y + 1); facing = y; placed = true; }
      d.set(want.x - at.x, 0, want.z - at.z);
      const far = d.length();
      if (far > 12) { at.x = want.x; at.z = want.z; }                                   // she was put somewhere else
      const go = far > (pace > 0.05 ? 0.12 : 0.55) ? Math.min(far * 2.6, up ? 14 : 6.5) : 0; // it waits until she is a little ahead
      pace += (go - pace) * Math.min(1, dt * 6);
      if (far > 1e-3 && pace > 0.02) {
        const step = Math.min(far, pace * dt);
        at.x += (d.x / far) * step; at.z += (d.z / far) * step;
        facing = turnTo(facing, Math.atan2(d.x, d.z), Math.min(1, dt * 9));
      } else facing = turnTo(facing, Math.atan2(p.x - at.x, p.z - at.z), Math.min(1, dt * 3));    // it turns to her
      const ground = floorAt(at.x, at.z, (up && !wings ? at.y : p.y) + 1);
      const height = up && wings ? Math.max(ground, p.y + 0.55) : ground;
      at.y += (height - at.y) * Math.min(1, dt * (up ? 3 : 10));
      holder.position.copy(at);
      if (world?.tilt) world.tilt(at, facing, holder.quaternion); else holder.rotation.y = facing;
      // its head turns to her
      const look = Math.atan2(p.x - at.x, p.z - at.z) - facing;
      fam.update(dt, THREE.MathUtils.clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.9, 0.9), { pace: far > 1e-3 ? Math.min(pace, far / Math.max(dt, 1e-3)) : 0, up: up && wings });
    },
  };
}
