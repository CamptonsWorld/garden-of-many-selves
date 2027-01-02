// A ship, as the den's engine (den/den.js) lives in it: standing the hull up, what of it is drawn (the near wall is left
// out while it is looked into), keeping things inside it, where the eye goes, and what can be walked on. The den hands in
// what it owns and asks here wherever a ship is not a house in a garden.
import { THREE, V } from '../den/build.js';
import { HIGH } from './hulls.js';
import { cut, dressHull, seen } from './skin.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SOLID = ['wood', 'stone', 'cloth', 'plain', 'glaze', 'metal', 'thatch'];
/** E: { house, camera, scale() -> [W, H], made() -> the hull, land(), things(), mode(), fresh() } */
export function createAboard(E) {
  let up = null, open = true, side = 0;
  const all = (made) => [made.shell, made.roof, made.floor, made.body, made.gear, ...made.arms], bin = (s) => { for (const p of [...(s?.skins ?? []), ...(s?.parts ?? [])]) p.geo.dispose(); for (const m of s?.moves ?? []) bin(m.built); };
  const api = {
    cut, seen: (hit, any) => seen(hit, any ? null : E.camera), HIGH,
    get open() { return open; },
    /** Stands a hull up in the house, and lets go of the one before. */
    raise(made, before) {
      if (before && before !== made) for (const s of all(before)) bin(s);
      up = dressHull(made); E.house.add(up.shell, up.roof, up.floor, up.body, up.gear, ...up.arms); return up;
    },
    /** Open (looked into from outside) or whole. */
    show(now) {
      open = now; const [, H] = E.scale(); cut.open.value = now ? 1 : 0; cut.floor.value = 0.16 * H; cut.low.value = 1.15 * H;
      up.roof.visible = !now; up.gear.visible = !!E.land()?.rests; side = 9; api.turn(); E.fresh();
    },
    /** As the eye goes round: the wing on the near side, and what hangs on a wall that is not drawn, are left out too. */
    turn() {
      const d = Math.abs(E.camera.position.z) < 2 ? 0 : Math.sign(E.camera.position.z);
      if (d !== side) { side = d; up.arms.forEach((a, i) => { a.visible = !open || (i ? 1 : -1) !== d; }); }
      for (const t of E.things()) if (t.p.wall) t.obj.visible = !open || !t.onWall || (E.camera.position.x - t.q.x) * Math.sin(t.q.r) + (E.camera.position.z - t.q.z) * Math.cos(t.q.r) > 0;
    },
    tick(t) { for (const o of [up.shell, up.roof, up.body, up.gear, ...up.arms]) if (o.visible) o.userData.tick?.(t); },
    /** Moves a thing that is past the hull back inside it. */
    keepIn(q, p) {
      const made = E.made(), [W] = E.scale(), h = made.hull, edge = p?.wall ? 0.03 : clamp((p?.solid ?? 0.25) * (q.s ?? 1) * (p?.pass || p?.flat ? 0.4 : 0.6), 0.12, 1.3) / W;
      let x = q.x / W, z = q.z / W; if (h.inside(x, z, edge)) return;
      for (let i = 0; i < 14 && !h.inside(x, z, edge); i++) { const a = h.along(h.near(x, z)), deep = (a.x - x) * a.nx + (a.z - z) * a.nz; const go = Math.max(0.05, edge + 0.04 - deep); x -= a.nx * go; z -= a.nz * go; }
      q.x = x * W; q.z = z * W;
    },
    /** The heights of its decks, and how high the ceiling is over a point. */
    floors() { const [, H] = E.scale(); return E.made().levels.map((y) => (y + HIGH) * H); },
    under: (x, z) => { const [W, H] = E.scale(), h = E.made().hull; return h.inside(x / W, z / W, 0.3) ? h.over(x / W, z / W) * H : 2.4 * H; },
    /** Places along the middle to look for a clear stretch of wall from, nearest first: [x, which side] */
    *along(at) { const [W] = E.scale(), A = E.made().reach * 0.86 * W, far = E.camera.position.z > 0 ? -1 : 1; for (let i = 0; i < 40; i++) { const x = at.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55; if (Math.abs(x) > A) continue; yield [x, far]; yield [x, -far]; } },
    /** Where the eye begins. On an upright screen the ship stands on its stern. */
    best(tall, W) { return tall ? { yaw: Math.PI / 2, pitch: 0.92, dist: 33 * W, at: V(2.2 * W, 0.4, 0) } : { yaw: 0.34, pitch: 0.68, dist: (innerWidth > innerHeight * 1.5 ? 30 : 33) * W, at: V(-0.3 * W, 0, 0.6) }; },
    most: (tall, W) => 46 * W,
    hatch() { const { hatch: h } = E.made(), [W, H] = E.scale(); return { x: h.x * W, z: h.z * W, nx: h.nx, nz: h.nz, y: HIGH * H }; },
    /** What a walker stands on and bumps into, in the ship's own measure. */
    solid(mat) {
      const made = E.made(), g = new THREE.Group(), put = (p) => { if (SOLID.includes(p.key.split('~')[0])) g.add(new THREE.Mesh(p.geo, mat)); };
      if (made.shell.skins[0]) put(made.shell.skins[0]); for (const p of [...made.shell.trim, ...made.floor.parts]) put(p); for (const p of made.roof.skins) g.add(new THREE.Mesh(p.geo, mat));
      return g;
    },
  };
  return api;
}
