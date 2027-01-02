// A ship's parts as ordinary three.js meshes, for places that are not the den: still parts poured together by paint, and
// the den's one unusual paint (its glow) swapped for a plain one, so they stand in any scene and need no lights of their own.
import { casts, paint, THREE } from '../den/build.js';
import { mergeGeometries } from '../places/kit.js';
import { dress } from '../den/stage.js';

let light = null;
/** Something lit, in an ordinary paint. */
export const lit = () => (light ??= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
const plain = (key) => (key === 'glow' ? lit() : paint(key));
/** Several shapes (build.js) as one group, with as few meshes as their paints allow. userData.tick(t) moves what moves. */
export function pourPlain(shapes) {
  const root = new THREE.Group(), by = new Map(), ticks = [];
  for (const s of shapes) for (const { key, geo } of s.parts) { if (!by.has(key)) by.set(key, []); by.get(key).push(geo); }
  for (const [key, list] of by) {
    const names = Object.keys(list[0].attributes).filter((n) => list.every((g) => g.attributes[n])), even = list.map((g) => { const k = (g.index && list.some((x) => !x.index) ? g.toNonIndexed() : g.clone()); for (const n of Object.keys(k.attributes)) if (!names.includes(n)) k.deleteAttribute(n); return k; });
    const geo = even.length > 1 ? mergeGeometries(even) : even[0], m = new THREE.Mesh(geo, plain(key)); m.castShadow = casts(key.split('~')[0]); m.receiveShadow = !['glow', 'veil', 'glass'].includes(key); m.userData.key = key; root.add(m);
  }
  for (const s of shapes) if (s.moves.length || s.lights.length) { const g = dress({ parts: [], lights: s.lights, moves: s.moves, box: s.box }); g.traverse((o) => { if (o.isMesh && o.userData.key === 'glow') o.material = lit(); }); root.add(g); if (g.userData.tick) ticks.push(g.userData.tick); }
  root.userData.tick = (t) => { for (const f of ticks) f(t); };
  return root;
}
