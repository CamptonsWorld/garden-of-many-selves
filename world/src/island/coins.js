// Gold coins hidden over the island: seven of these places each day, the same seven for everyone, most of them only to be
// reached by flying. A thin light stands over each, so it can be seen from far off. ui/garden-coins.js keeps the purse.
import * as THREE from '../../vendor/three/three.module.js';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { rng, TAU, tinted, V } from '../places/kit.js';
import { tone } from '../den/tones.js';
import { paint } from './light.js';
import { ADD, FACE, QUAD, swarm } from './swarm.js';
import { at } from './plan.js';

const A_DAY = 7;
/** [name, across, down, how high, over what]: 'top' the treetops and roofs, 'land' the ground, 'sea' the water; a near one is easily met on foot. */
const PLACES = [
  ['arch', 47.95, 88.2, 2.5, 'land', 'near'], ['crossing', 42.4, 54.2, 2.9, 'land', 'near'], ['bridge', 70.5, 80.9, 2.1, 'land', 'near'], ['stairs', 70.8, 41, 2.5, 'land', 'near'], ['north-way', 60.9, 35, 2.3, 'land', 'near'], ['west-way', 35, 54.6, 2.4, 'land', 'near'], ['east-way', 71, 61.2, 2.3, 'land', 'near'],
  ['west-beach', 9.2, 57.8, 1.1, 'land', 'near'], ['south-beach', 33.4, 92.4, 1.1, 'land', 'near'], ['east-beach', 61, 92.4, 1.1, 'land', 'near'], ['far-beach', 11.4, 17.4, 1.1, 'land', 'near'], ['cove-sand', 77, 81.4, 1.2, 'land', 'near'],
  ['crown', 40.56, 38.87, 2.2, 'top'], ['sea-arch', 89.4, 84.6, 3.4, 'sea'], ['bay', 82.6, 86.4, 1.5, 'sea'], ['falls', 90.6, 30.9, 10, 'sea'], ['terrace', 84.6, 9.6, 2.4, 'top'], ['stars', 50.72, 12.89, 2.2, 'top'], ['maze', 63.15, 36.6, 2.6, 'land'],
  ['creek', 71.6, 93.6, 1.6, 'sea'], ['fire-cliff', 98.2, 47.6, 6, 'sea'], ['library-roof', 20.05, 63.4, 1.6, 'top'], ['north-rocks', 40.4, -0.6, 6.5, 'sea'], ['green-rocks', 62.4, 3.4, 7.5, 'sea'], ['east-rocks', 97.4, 62.4, 5.5, 'sea'], ['west-rocks', 2.8, 55.6, 5, 'sea'],
  ['cloud', 56, 44, 66, 'sea'], ['high-west', 24, 70, 56, 'sea'], ['pool', 24.67, 17.6, 11, 'land'], ['grove', 16.28, 39.6, 12, 'land'], ['crypt-hill', 40.82, 62.4, 2, 'top'], ['spring', 63.02, 63.6, 6, 'land'], ['den-roof', 35.6, 49.9, 2, 'top'], ['gulls', 86.4, 30.8, 34, 'sea'], ['north-cliff', 57, 1.4, 11, 'sea'], ['whale-water', 104.5, 66, 3, 'sea'],
];

function coin() {
  const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };
  const star = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.075 : i % 4 ? 0.13 : 0.22; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const parts = [[new THREE.CylinderGeometry(0.33, 0.33, 0.05, 40).rotateX(Math.PI / 2), '#e8b23c'], [new THREE.TorusGeometry(0.33, 0.035, 10, 44), '#ffd66e']];
  for (const s of [0, Math.PI]) parts.push([new THREE.ExtrudeGeometry(star, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, 0.022).rotateY(s), '#ffe79c']);
  return mergeGeometries(parts.map(([g, c]) => tinted(plain(g), (a, n, o) => o.set(c))));
}

export function createCoins({ scene, land, top, purse = window.GardenCoins }) {
  const day = new Date(), date = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-'), r = rng(day.getFullYear() * 400 + day.getMonth() * 31 + day.getDate());
  // (two that can be met on foot, the others in the air)
  const shuffled = PLACES.map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p), near = shuffled.filter((p) => p[5]).slice(0, 2), all = [...near, ...shuffled.filter((p) => !p[5]).slice(0, A_DAY - near.length)];
  const list = all.map(([name, px, py, high, over]) => { const [x, z] = at(px, py), g = Math.max(0, land.heightAt(x, z)), y = high + (over === 'top' ? Math.max(g, top(x, z), top(x + 2, z), top(x - 2, z), top(x, z + 2), top(x, z - 2)) : over === 'land' ? Math.max(g, 0) : 0); return { id: `world-${name}-${date}`, at: V(x, y, z) }; }).filter((c) => purse && !purse.found(c.id));
  let got = A_DAY - list.length; if (!purse) return { root: new THREE.Group(), list: [], a: A_DAY, got: 0, update: () => null };

  const g = coin(), spin = 'float a = uTime * 1.5 + spot.x; float bob = sin(uTime * 1.2 + spot.z) * 0.09;', rows = list.map((c) => [[...c.at.toArray(), 1]]);
  const discs = swarm(['spot'], rows, { pos: [...g.attributes.position.array], idx: [...Array(g.attributes.position.count).keys()] }, paint({ vertex: `attribute vec4 spot; attribute vec3 normal2, tone; varying vec3 vP, vN, vC; void main() { ${spin} float c = cos(a), s = sin(a); vec3 q = position * (0.5 + 0.5 * spot.w) * step(0.01, spot.w) * (1.0 + 0.5 * smoothstep(12.0, 60.0, distance(spot.xyz, cameraPosition))); vP = spot.xyz + vec3(q.x * c + q.z * s, q.y + bob, q.z * c - q.x * s); vN = vec3(normal2.x * c + normal2.z * s, normal2.y, normal2.z * c - normal2.x * s); vC = tone; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragment: 'varying vec3 vP, vN, vC; void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vP); vec3 c = lit(vC, n, vP, 1.0, vec3(0.32, 0.24, 0.1), 0.0, 0.9) + vC * skyBase(reflect(-v, n)) * 0.75 + vC * vC * 0.3; gl_FragColor = vec4(air(c, vP), 1.0); }' }));
  discs.geometry.setAttribute('normal2', new THREE.BufferAttribute(g.attributes.normal.array, 3)); discs.geometry.setAttribute('tone', new THREE.BufferAttribute(g.attributes.color.array, 3));
  // the light it stands in: a soft round about it, and a thin shaft that shows from far away
  const halo = swarm(['spot'], rows, QUAD, paint({ ...ADD, vertex: `attribute vec4 spot; varying vec2 vQ; varying float vK; void main() { ${FACE} vQ = position.xy * 2.0; float far = distance(spot.xyz, cameraPosition); vK = spot.w * (0.75 + 0.25 * sin(uTime * 2.0 + spot.x)); gl_Position = projectionMatrix * viewMatrix * vec4(spot.xyz + (right * position.x + up * position.y) * (2.0 + smoothstep(20.0, 160.0, far) * 4.0) * step(0.01, spot.w), 1.0); }`, fragment: 'varying vec2 vQ; varying float vK; void main() { float r = length(vQ); if (r > 1.0) discard; float ray = pow(max(0.0, 1.0 - abs(vQ.x) * 7.0), 2.0) * (1.0 - abs(vQ.y)) + pow(max(0.0, 1.0 - abs(vQ.y) * 7.0), 2.0) * (1.0 - abs(vQ.x)); gl_FragColor = vec4(vec3(1.0, 0.68, 0.22) * vK * (pow(1.0 - r, 2.6) * 0.75 + ray * 0.4), 1.0); }' }));
  const shaft = swarm(['spot'], rows, { pos: [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], idx: QUAD.idx }, paint({ ...ADD, side: THREE.DoubleSide, vertex: 'attribute vec4 spot; varying vec2 vQ; varying float vK; void main() { vec3 v = cameraPosition - spot.xyz; float far = length(v.xz); vec3 s = normalize(vec3(v.z, 0.0, -v.x)); vQ = vec2(position.x * 2.0, position.y); vK = spot.w * smoothstep(9.0, 34.0, far) * smoothstep(260.0, 150.0, far); gl_Position = projectionMatrix * viewMatrix * vec4(spot.xyz + s * position.x * (0.5 + far * 0.007) + vec3(0.0, position.y * 17.0, 0.0), 1.0); }', fragment: 'varying vec2 vQ; varying float vK; void main() { float k = 1.0 - abs(vQ.x); gl_FragColor = vec4(vec3(1.0, 0.7, 0.3) * vK * k * k * pow(max(1.0 - vQ.y, 0.0), 1.5) * 0.42, 1.0); }' }));
  const root = new THREE.Group(); root.add(discs, halo, shaft); scene.add(root);
  const spots = [discs, halo, shaft].map((m) => m.geometry.attributes.spot);
  return {
    root, list, a: A_DAY, get got() { return got; },
    /** Each frame: `p` is where her feet are. Gives back the coin she has just flown (or walked) into. */
    update(p, dt) {
      let took = null;
      list.forEach((c, i) => {
        if (c.gone !== undefined) { if (c.gone > 0) { c.gone = Math.max(0, c.gone - dt * 3.4); for (const s of spots) { s.setW(i, c.gone); s.needsUpdate = true; } } return; }
        const dx = c.at.x - p.x, dy = c.at.y - (p.y + 1), dz = c.at.z - p.z;
        if (dx * dx + dy * dy * 0.7 + dz * dz > 3.6) return;
        c.gone = 1; got++; took = c; purse.find(c.id); tone('coin');
      });
      return took;
    },
  };
}
