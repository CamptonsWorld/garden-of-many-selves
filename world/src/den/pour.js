// A den can hold hundreds of things, each of a few meshes. Everything that is standing still is poured together into a few
// large meshes, in lots, so that one thing can be taken up without pouring the whole den again: lift(t) takes it out of its
// lot and shows it by itself, settle(list) pours what is loose into a new lot.
import { mergeGeometries } from '../places/kit.js';
import { casts, paint, THREE } from './build.js';

const still = (t) => t.obj.getObjectByName('still');
export function createPour(into) {
  const lots = new Set();
  const can = (t) => !t.fam && !t.marks && !t.home && !!still(t)?.children.length;
  function fill(lot) {
    for (const m of lot.meshes) { m.geometry.dispose(); into.remove(m); }
    lot.meshes = [];
    const by = new Map();
    for (const t of lot.things) for (const m of still(t).children) { const k = m.userData.key; if (!by.has(k)) by.set(k, []); by.get(k).push(m.geometry.clone().applyMatrix4(m.matrixWorld)); }
    for (const [k, list] of by) {
      const g = list.length > 1 ? mergeGeometries(list) : list[0];
      if (list.length > 1) for (const x of list) x.dispose();
      if (!g) continue;
      const m = new THREE.Mesh(g, paint(k)); m.castShadow = casts(k); m.receiveShadow = !['glow', 'veil', 'glass', 'water'].includes(k); m.raycast = () => {}; into.add(m); lot.meshes.push(m);
    }
  }
  const api = {
    /** Takes things out of what was poured: they show by themselves again. */
    lift(...list) { const again = new Set(); for (const t of list) { const lot = t.lot; if (!lot) continue; lot.things.delete(t); t.lot = null; const s = still(t); if (s) s.visible = true; again.add(lot); } for (const lot of again) { fill(lot); if (!lot.things.size) lots.delete(lot); } },
    /** Pours whatever in the list is loose, `size` things to a lot, neighbours together. */
    settle(list, size = 40) {
      const loose = list.filter((t) => !t.lot && can(t)).sort((a, b) => Math.atan2(a.q.x, a.q.z) - Math.atan2(b.q.x, b.q.z));
      for (let i = 0; i < loose.length; i += size) { const lot = { things: new Set(loose.slice(i, i + size)), meshes: [] }; for (const t of lot.things) { t.lot = lot; t.obj.updateMatrixWorld(true); } fill(lot); for (const t of lot.things) still(t).visible = false; lots.add(lot); }
    },
    clear() { for (const lot of lots) { for (const t of lot.things) { t.lot = null; const s = still(t); if (s) s.visible = true; } lot.things.clear(); fill(lot); } lots.clear(); },
    loose: (list) => list.filter((t) => !t.lot && can(t)).length,
  };
  return api;
}
