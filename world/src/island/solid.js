// What can be stood on and bumped into on the island, for the walker (places/walk.js calls `first` through roam.solid).
// The land is one field of heights, the same numbers it is drawn from. Each place has its bare shapes in walk.bin
// (tools/island makes them: floors, steps, walls and furniture, without paint). Trunks are columns, rocks are their own
// hulls. The land and the ground you start on are there from the first step; the rest comes a few at a time.
import { fetchCrate } from './crate.js';

/**
 * @param base  where world/island/ is
 * @returns {{ first(physics, RAPIER, x, z): void, more(ms): boolean }} `more` puts in shapes for so many milliseconds; true once all are in
 */
export async function loadSolids(base, { land, places, plants, tree, bits, folk }) {
  const shapes = await fetchCrate(new URL('walk.bin', base)), jobs = [];
  let R = null, world = null;
  const put = (desc) => world.createCollider(desc.setFriction(0));
  const mesh = (points, index, [x, y, z]) => put(R.ColliderDesc.trimesh(points, index, R.TriMeshFlags?.FIX_INTERNAL_EDGES).setTranslation(x, y, z));
  /** A piece made in the page: its own shape as it stands (or what of it lies below `top`, metres over its foot). */
  const made = (geometry, at, top = 1e9) => {
    const P = geometry.attributes.position.array, all = geometry.index ? geometry.index.array : Uint32Array.from({ length: P.length / 3 }, (_, i) => i), to = new Int32Array(P.length / 3).fill(-1), points = [], index = [];
    for (let k = 0; k < all.length; k += 3) {
      if (Math.min(P[all[k] * 3 + 1], P[all[k + 1] * 3 + 1], P[all[k + 2] * 3 + 1]) > top) continue;
      for (let j = 0; j < 3; j++) { const a = all[k + j]; if (to[a] < 0) { to[a] = points.length / 3; points.push(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); } index.push(to[a]); }
    }
    if (index.length) mesh(Float32Array.from(points), Uint32Array.from(index), at);
  };

  for (const p of Object.values(places.list)) jobs.push({ x: p.x, z: p.z, r: 20, run() {
    const from = shapes[`${p.id}.pos`], points = new Float32Array(from.length);
    for (let i = 0; i < from.length; i++) points[i] = from[i] / 1024;
    mesh(points, Uint32Array.from(shapes[`${p.id}.idx`]), [p.x, p.y, p.z]);
  } });
  if (tree) jobs.push({ x: tree.at[0], z: tree.at[2], r: 14, run() { made(tree.solid(), tree.at); } });
  if (folk) jobs.push({ x: folk.at[0], z: folk.at[2], r: 30, run() { made(folk.solid(), folk.at); } });
  for (const [id, shape] of Object.entries(bits?.solids ?? {})) { const o = bits.made[id].position; jobs.push({ x: o.x, z: o.z, r: 6, run() { made(shape(), o.toArray()); } }); }

  // ---- what is planted and laid ------------------------------------------------------------------------------------------------
  const hulls = new Map();
  /** The corners of a rock's shape, each once. */
  const corners = (g) => {
    if (hulls.has(g)) return hulls.get(g);
    const p = g.draws[1].out[0].geometry.attributes.position, seen = new Set(), out = [];
    for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) { seen.add(k); out.push(p.getX(i), p.getY(i), p.getZ(i)); } }
    hulls.set(g, out);
    return out;
  };
  for (const g of plants.groups) {
    const rock = g.name === 'crag' || g.name === 'boulder';
    if (!rock && !g.trunk && g.name !== 'step' && g.name !== 'lamp') continue;
    for (let i = 0; i < g.n; i++) {
      const [x, y, z, s] = g.at.subarray(i * 4, i * 4 + 4), c = g.how[i * 4], d = g.how[i * 4 + 1], lean = g.how[i * 4 + 3];
      jobs.push({ x, z, r: 0, run() {
        if (rock) {
          const from = corners(g), points = new Float32Array(from.length);
          for (let k = 0; k < from.length; k += 3) { const b = from[k + 1] * s, a = from[k] * s + b * lean, e = from[k + 2] * s; points[k] = a * c + e * d + x; points[k + 1] = b + y; points[k + 2] = e * c - a * d + z; }
          const hull = R.ColliderDesc.convexHull(points);
          if (hull) put(hull);
        } else if (g.name === 'step') { const turn = Math.atan2(d, c) / 2; put(R.ColliderDesc.cuboid(1.14 * s, 0.15 * s, 0.3 * s).setRotation({ x: 0, y: Math.sin(turn), z: 0, w: Math.cos(turn) }).setTranslation(x, y - 0.13 * s, z)); }
        else { const r = g.trunk ? g.trunk * 1.15 * s : 0.06; put(R.ColliderDesc.cylinder(1.9, r).setTranslation(x, y + 1.5, z)); }
      } });
    }
  }

  return {
    first(physics, RAPIER, x, z) {
      world = physics; R = RAPIER;
      const { nx, nz, cell, x0, z0 } = land.grid, heights = new Float32Array(nx * nz);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) heights[i * nz + j] = land.h[j * nx + i];
      const wide = (nx - 1) * cell, deep = (nz - 1) * cell;
      put(R.ColliderDesc.heightfield(nz - 1, nx - 1, heights, { x: wide, y: 1, z: deep }).setTranslation(x0 + wide / 2, 0, z0 + deep / 2));
      const far = (q) => Math.max(0, Math.hypot(q.x - x, q.z - z) - q.r);
      jobs.sort((a, b) => far(b) - far(a));
      while (jobs.length && far(jobs.at(-1)) < 12) jobs.pop().run();
    },
    more(ms) {
      if (!jobs.length) return true;
      const end = performance.now() + ms;
      while (jobs.length && performance.now() < end) jobs.pop().run();
      // (new shapes are felt once the world has turned)
      world.step();
      return !jobs.length;
    },
  };
}
