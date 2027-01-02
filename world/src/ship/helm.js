// The view from the wheel, for the crossing: the inside of the visitor's own ship, its bow windows open to whatever the
// scene puts beyond them.
//
//   const helm = makeHelm({ few });   scene.add(helm.object);   each frame: helm.tick(seconds)
//   object  the ship faces +x, and its floor is a little above y = 0
//   seat    { x, y, z, r } where the one steering stands, and which way they face ·  eye  { x, y, z } behind and above them
import { Build, THREE } from '../den/build.js';
import { HIGH, makeHull } from './hulls.js';
import { ownShip, WIDTHS } from './own.js';
import { pourPlain } from './plain.js';
import { openWindows, skinPaint } from './skin.js';
import { wheel } from './wheel.js';

export function makeHelm({ few = false, of = ownShip() } = {}) {
  const made = makeHull(of.id, of, { few }), W = WIDTHS[of.size] ?? 1, H = 1 + (W - 1) * 0.6, object = new THREE.Group(), ship = new THREE.Group();
  openWindows(made);
  for (const [list, holes] of [[made.shell.skins, 'side'], [made.roof.skins, 'roof']]) for (const { key, geo } of list) { const m = new THREE.Mesh(geo, skinPaint(key, key === 'glass' ? '' : holes)); m.receiveShadow = key !== 'glass'; ship.add(m); }
  // (no panes: the windows are open)
  const open = (s) => ({ ...s, parts: s.trim.filter((p) => p.key !== 'glass') }), rest = pourPlain([open(made.shell), open(made.roof), made.floor]); ship.add(rest); ship.scale.set(W, H, W);
  const b = new Build('#7a5234', '#d8a94e', 5); wheel(b); const at = new THREE.Group(), stand = pourPlain([b.done()]), x = made.hull.A * 0.74, y = HIGH + made.level(x); at.add(stand); at.position.set(x * W, y * H, 0); at.rotation.y = -Math.PI / 2;
  object.add(ship, at);
  return { object, seat: { x: (x - 0.85) * W, y: y * H, z: 0, r: Math.PI / 2 }, eye: { x: (x - 3.1) * W, y: y * H + 1.9, z: 0.35 }, tick(t) { rest.userData.tick(t); stand.userData.tick(t); } };
}
