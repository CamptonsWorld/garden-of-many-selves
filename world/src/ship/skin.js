// How a hull is painted. The den's own paints do the colour and the grain; this adds two things to a copy of them:
//   - windows: a skin is cut away wherever a window is, so that what is outside is really seen through it;
//   - the open view: whichever walls stand between the eye and the inside are left out, so a ship can be looked into and
//     decorated from any side, like a doll's house. cut.open says whether it is on.
// seen(hit) says the same for a pointer: a wall that is not drawn cannot be touched.
import { casts, paint, THREE } from '../den/build.js';
import { dress } from '../den/stage.js';

export const cut = { open: { value: 0 }, floor: { value: 0.16 }, low: { value: 1.15 } };
const MOST = 20, kept = new Map();
const HOLES = { side: [], roof: [] };
const uHoles = { side: { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, -99, 1, 1)) }, roof: { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 999, 1, 1)) } };

const VERT = 'attribute vec2 away; varying vec2 vAway; varying vec3 vAt, vIn; varying vec2 vRound;\n', FRAG = `uniform float uOpen, uFloor, uLow; varying vec2 vAway; varying vec3 vAt, vIn; varying vec2 vRound;
#ifdef HOLES
uniform vec4 uHoles[${MOST}];
#endif
void hull() {
  #ifndef DEPTH
  if (uOpen > 0.5) { if (vAway.x > 5.0) { if (vAt.y > uLow) discard; } else if (vAt.y > uFloor && dot(vAway, normalize(cameraPosition.xz - vAt.xz)) > -0.04) discard; }
  #endif
  #ifdef HOLES
  for (int i = 0; i < ${MOST}; i++) { vec4 h = uHoles[i]; vec2 q = abs((vRound - h.xy) / h.zw); if (q.x < 1.0 && q.y < 1.0 && pow(q.x, SHAPE) + pow(q.y, SHAPE) < 1.0) discard; }
  #endif
}
`;
function inject(s, holes) {
  Object.assign(s.uniforms, { uOpen: cut.open, uFloor: cut.floor, uLow: cut.low, ...(holes ? { uHoles: uHoles[holes] } : {}) });
  const head = holes ? `#define HOLES\n#define SHAPE ${holes === 'roof' ? '2.0' : '2.6'}\n` : '';
  s.vertexShader = s.vertexShader.replace('void main() {', `${VERT}void main() {\nvAway = away; vIn = position; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vRound = ${holes === 'roof' ? 'position.xz' : 'uv / 0.35'};\n`);
  s.fragmentShader = s.fragmentShader.replace('void main() {', `${head}${FRAG}void main() { hull();\n`);
}
/** A den paint that knows about windows and the open view. holes: 'side', 'roof' or ''. */
export function skinPaint(key, holes = '') {
  const k = `${key}|${holes}`; if (kept.has(k)) return kept.get(k);
  const from = paint(key), m = from.clone();
  m.onBeforeCompile = (s, r) => { from.onBeforeCompile?.(s, r); inject(s, holes); };
  m.customProgramCacheKey = () => `${key.includes('~') ? 'den-pattern' : key === 'glow' ? 'glow' : 'den'}|hull|${holes}`;
  if (key === 'glass') { m.opacity = 0.06; m.side = THREE.DoubleSide; }
  kept.set(k, m); return m;
}
export const shade = (holes) => { const k = `shade|${holes}`; if (!kept.has(k)) { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.defines = { DEPTH: 1 }; m.onBeforeCompile = (s) => { inject(s, holes); }; m.customProgramCacheKey = () => `hull-shade|${holes}`; kept.set(k, m); } return kept.get(k); };

/** Which way is out, for each point of something on the wall (9, 9 for a wall across the ship). */
function facing(geo, made) {
  if (geo.attributes.away) return geo;
  const p = geo.attributes.position, a = new Float32Array(p.count * 2), h = made.hull;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (made.flag(x, z)) { a[i * 2] = a[i * 2 + 1] = 9; continue; } const q = h.along(h.near(x, z)); a[i * 2] = q.nx; a[i * 2 + 1] = q.nz; }
  geo.setAttribute('away', new THREE.BufferAttribute(a, 2)); return geo;
}
const meshOf = (part, mat, name) => { const m = new THREE.Mesh(part.geo, mat); m.castShadow = casts(part.key.split('~')[0]); m.receiveShadow = !['glow', 'veil', 'glass'].includes(part.key); m.userData.key = part.key; m.name = name; return m; };
/** Says where the windows are: the paint cuts them. */
export function openWindows(made) {
  uHoles.side.value.forEach((v, i) => { const w = made.cuts[i]; w ? v.set(w.s, w.y, w.w, w.h) : v.set(0, -99, 1, 1); });
  uHoles.roof.value.forEach((v, i) => { const w = made.sky[i]; w ? v.set(w[0], w[1], w[2], w[3]) : v.set(0, 999, 1, 1); });
  HOLES.side = made.cuts; HOLES.roof = made.sky;
}
/** Stands a hull up: { shell, roof, floor, body, gear, arms: [left, right] }, each a group. */
export function dressHull(made) {
  openWindows(made);
  const shell = dress({ parts: [], lights: made.shell.lights, moves: made.shell.moves, box: made.shell.box }), roof = dress({ parts: made.roof.trim, lights: made.roof.lights, moves: made.roof.moves, box: made.roof.box });
  for (const p of made.shell.skins) { facing(p.geo, made); const m = meshOf(p, skinPaint(p.key, 'side'), 'skin'); m.customDepthMaterial = shade('side'); shell.add(m); }
  for (const p of made.shell.trim) { facing(p.geo, made); shell.add(meshOf(p, skinPaint(p.key), 'trim')); }
  for (const p of made.roof.skins) { facing(p.geo, made); const m = meshOf(p, skinPaint(p.key, p.key === 'glass' ? '' : 'roof'), 'skin'); if (p.key !== 'glass') m.customDepthMaterial = shade('roof'); roof.add(m); }
  return { shell, roof, floor: dress(made.floor), body: dress(made.body), gear: dress(made.gear), arms: made.arms.map(dress) };
}
const A = new THREE.Vector2();
/** Is what the pointer touched on the hull really drawn there? */
export function seen(hit, camera) {
  const g = hit.object.geometry, w = g?.attributes?.away; if (!w || !hit.face) return true;
  if (hit.object.name === 'skin' && hit.uv && HOLES.side.some((o) => (Math.abs(hit.uv.x / 0.35 - o.s) / o.w) ** 2.6 + (Math.abs(hit.uv.y / 0.35 - o.y) / o.h) ** 2.6 < 1)) return false;
  if (!cut.open.value || !camera) return true;
  A.set(w.getX(hit.face.a), w.getY(hit.face.a)); if (A.x > 5) return hit.point.y <= cut.low.value; if (hit.point.y <= cut.floor.value) return true;
  const dx = camera.position.x - hit.point.x, dz = camera.position.z - hit.point.z, d = Math.hypot(dx, dz) || 1;
  return (A.x * dx + A.y * dz) / d <= -0.04;
}
