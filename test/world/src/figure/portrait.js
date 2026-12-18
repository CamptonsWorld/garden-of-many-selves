// The two Lumina meshes were simplified after the paint was unwrapped. Adjacent
// edges of a UV seam no longer line up, particularly when the collar bones turn.
// Give the cut edges a small, recessed hem, carrying the same UV and skin weights.
// The original surface, silhouette and UV islands are left in place.
import * as THREE from '../../vendor/three/three.module.js';

export function finishPortrait(mesh, speech = false) {
  const geo = mesh.geometry;
  softenSeams(geo);
  const { position: p, normal: n } = geo.attributes;
  const size = p.count, old = geo.index.array;
  const light = size < 50000;
  const edges = new Map(), added = [], indices = [];
  const x = i => p.getX(i), y = i => p.getY(i), z = i => p.getZ(i);
  function edge(a, b) {
    if (y(a) < 1.17 || y(b) < 1.17 || z(a) < -0.09 || Math.abs(x(a) - 0.055) > 0.24) return;
    const key = Math.min(a, b) * size + Math.max(a, b);
    if (!edges.delete(key)) edges.set(key, [a, b]);
  }
  for (let i = 0; i < old.length; i += 3) {
    const a = old[i], b = old[i + 1], c = old[i + 2];
    edge(a, b); edge(b, c); edge(c, a);
  }
  const hems = new Map(), dir = new THREE.Vector3(), normal = new THREE.Vector3();
  for (const [a, b] of edges.values()) {
    dir.set(x(b) - x(a), y(b) - y(a), z(b) - z(a)).normalize();
    for (const i of [a, b]) {
      if (!hems.has(i)) hems.set(i, new THREE.Vector3());
      normal.fromBufferAttribute(n, i);
      hems.get(i).add(normal.cross(dir).negate());
    }
  }
  for (const [i, offset] of hems) {
    const face = y(i) > 1.57;
    const width = (light ? 1.8 : 1) * (face ? 0.0016 : 0.0036);
    offset.normalize().multiplyScalar(width).addScaledVector(normal.fromBufferAttribute(n, i), -width * 0.36);
    hems.set(i, size + added.length);
    added.push({ a: i, offset });
  }

  for (let i = 0; i < old.length; i++) indices.push(old[i]);
  for (const [a, b] of edges.values()) {
    const c = hems.get(a), d = hems.get(b);
    indices.push(b, a, c, b, c, d);
  }
  extend(geo, indices, added);
  if (speech) partLips(geo);
}

// Soften the facets where islands meet, leaving the shading of the painted
// creases and the independent hair chains intact.
function softenSeams(geo) {
  const { position: p, normal: n } = geo.attributes;
  const cell = 0.009, bins = new Map();
  const bin = (x, y, z) => x + 512 * y + 262144 * z;
  const ids = [];
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < -0.05 || p.getY(i) < 1.19 || Math.abs(p.getX(i) - 0.06) > 0.25) continue;
    ids.push(i);
    const k = bin(Math.floor(p.getX(i) / cell), Math.floor(p.getY(i) / cell), Math.floor(p.getZ(i) / cell));
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(i);
  }
  const prev = n.clone();
  const pos = new THREE.Vector3(), norm = new THREE.Vector3(), sum = new THREE.Vector3(), cur = new THREE.Vector3();
  for (const i of ids) {
    pos.fromBufferAttribute(p, i);
    norm.fromBufferAttribute(prev, i);
    sum.copy(norm).multiplyScalar(0.55);
    const ix = Math.floor(pos.x / cell), iy = Math.floor(pos.y / cell), iz = Math.floor(pos.z / cell);
    for (let x = ix - 1; x <= ix + 1; x++) for (let y = iy - 1; y <= iy + 1; y++) for (let z = iz - 1; z <= iz + 1; z++) {
      const near = bins.get(bin(x, y, z));
      if (!near) continue;
      for (const j of near) {
        const d = cur.fromBufferAttribute(p, j).distanceToSquared(pos) / (cell * cell);
        if (d >= 1 || j === i) continue;
        if (cur.fromBufferAttribute(prev, j).dot(norm) > 0.05) sum.addScaledVector(cur, 1 - d);
      }
    }
    sum.normalize();
    n.setXYZ(i, sum.x, sum.y, sum.z);
  }
}

function partLips(geo) {
  const p = geo.attributes.position, size = p.count, old = geo.index.array;
  const x = i => p.getX(i), y = i => p.getY(i), z = i => p.getZ(i);
  const added = [], indices = [];
  // Split only the triangles passing through the painted smile. Each new lip
  // edge shares its skinning with the inner mouth, right up to the corners.
  const cuts = new Map();
  const height = i => y(i) - 1.637 - (x(i) - 0.079) * 0.05;
  function cut(a, b) {
    if (a > b) [a, b] = [b, a];
    const key = a * size + b;
    if (cuts.has(key)) return cuts.get(key);
    const t = height(a) / (height(a) - height(b));
    const first = size + added.length;
    for (const side of [1, -1, 2, -2]) added.push({ a, b, t, side });
    cuts.set(key, first);
    return first;
  }
  for (let i = 0; i < old.length; i += 3) {
    const a = old[i], b = old[i + 1], c = old[i + 2];
    if (Math.max(z(a), z(b), z(c)) < 0.032 || Math.min(x(a), x(b), x(c)) > 0.12 || Math.max(x(a), x(b), x(c)) < 0.038 ||
        ((height(a) >= 0) === (height(b) >= 0) && (height(a) >= 0) === (height(c) >= 0))) {
      indices.push(a, b, c);
      continue;
    }
    const top = [], bottom = [], seam = [];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const up = height(u) >= 0;
      (up ? top : bottom).push(u);
      if (up !== (height(v) >= 0)) {
        const k = cut(u, v);
        top.push(k); bottom.push(k + 1); seam.push(k);
      }
    }
    for (const poly of [top, bottom]) {
      indices.push(poly[0], poly[1], poly[2]);
      if (poly.length === 4) indices.push(poly[0], poly[2], poly[3]);
    }
    const [l, r] = seam;
    indices.push(l + 2, r + 2, r + 3, l + 2, r + 3, l + 3);
  }
  extend(geo, indices, added);
  const side = new Float32Array(size + added.length);
  added.forEach((v, k) => { side[size + k] = v.side; });
  geo.setAttribute('lipSide', new THREE.BufferAttribute(side, 1));
}

function extend(geo, indices, added) {
  const p = geo.attributes.position, size = p.count;
  // Interpolate by bone index, since the two ends may have differently ordered influences.
  const { skinIndex, skinWeight } = geo.attributes;
  for (const v of added) {
    if (v.b === undefined) continue;
    const weights = new Map();
    for (const [i, scale] of [[v.a, 1 - v.t], [v.b, v.t]]) {
      for (let j = 0; j < 4; j++) {
        const bone = skinIndex.getComponent(i, j);
        weights.set(bone, (weights.get(bone) || 0) + scale * skinWeight.getComponent(i, j));
      }
    }
    v.influences = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    v.total = v.influences.reduce((sum, pair) => sum + pair[1], 0);
  }
  for (const [key, attr] of Object.entries(geo.attributes)) {
    // The light model uses byte weights. Rounding the four weights separately
    // at a new vertex can shift it 6 mm, enough to tear both lips apart.
    const ArrayType = key === 'skinWeight' && attr.normalized ? Float32Array : attr.array.constructor;
    const data = new ArrayType((size + added.length) * attr.itemSize);
    if (ArrayType === attr.array.constructor) data.set(attr.array);
    else for (let i = 0; i < size; i++) for (let j = 0; j < 4; j++) data[i * 4 + j] = attr.getComponent(i, j);
    const copy = new THREE.BufferAttribute(data, attr.itemSize, attr.normalized && ArrayType !== Float32Array);
    added.forEach(({ a, b, t, offset, influences, total }, k) => {
      const i = size + k;
      if (offset) {
        for (let j = 0; j < attr.itemSize; j++) copy.setComponent(i, j, attr.getComponent(a, j));
        if (key === 'position') copy.setXYZ(i, p.getX(a) + offset.x, p.getY(a) + offset.y, p.getZ(a) + offset.z);
      } else {
        for (let j = 0; j < attr.itemSize; j++) {
          const value = key === 'skinIndex' ? influences[j]?.[0] || 0 :
            key === 'skinWeight' ? (influences[j]?.[1] || 0) / total :
            attr.getComponent(a, j) * (1 - t) + attr.getComponent(b, j) * t;
          copy.setComponent(i, j, value);
        }
      }
    });
    geo.setAttribute(key, copy);
  }
  geo.setIndex(indices);
}

// Use the same smile on the porch and in the smaller 3D rooms.
export const lipUniforms = /* glsl */ `
uniform float uVoice;
uniform float uRound;
varying vec2 vInside;
`;
export const moveLips = /* glsl */ `
  // Move the jaw and both edges of the smile in rest space, before posing her head.
  vInside = vec2(0.0);
  vec3 q = position - vec3(0.079, 1.637, 0.0);
  if (q.z > 0.015 && abs(q.x) < 0.070 && abs(q.y) < 0.085) {
    float h = q.y - q.x * 0.05;
    // Keep the opening rounded on the smaller, coarser portrait too.
    if (lipSide != 0.0) {
      float shape = max(0.0, 1.0 - pow(min(abs(q.x) / 0.030, 1.0), 2.0));
      transformed.z = mix(transformed.z, 0.062 + shape * 0.0155, shape);
    }
    float across = 1.0 - smoothstep(0.009, 0.046, abs(q.x));
    float gape = 1.0 - smoothstep(0.005, 0.028, abs(q.x));
    float front = smoothstep(0.015, 0.046, q.z);
    float jaw = across * (1.0 - smoothstep(0.041, 0.071, -h));
    float lip = gape * (1.0 - smoothstep(0.002, 0.024, abs(h)));
    bool upper = lipSide != 0.0 ? lipSide > 0.0 : h > 0.0;
    float drop = mix(lip, jaw, 0.53 * smoothstep(0.001, 0.023, -h));
    transformed.y += front * uVoice * (upper ? 0.0026 * lip : -0.0098 * drop);
    transformed.z += front * (uRound * 0.003 * lip - (upper ? 0.0 : 0.002 * drop * uVoice));
    transformed.x -= front * uRound * across * q.x * 0.30 * (1.0 - smoothstep(0.004, 0.026, abs(h)));
    if (abs(lipSide) > 1.5) vInside = vec2(1.0, upper ? 0.0 : 1.0);
  }
`;
export const shadeMouth = /* glsl */ `
  if (vInside.x > 0.5) {
    float depth = vInside.y;
    vec3 mouth = mix(vec3(0.039, 0.006, 0.014), vec3(0.19, 0.042, 0.047), smoothstep(0.50, 1.0, depth));
    float light = (1.0 - smoothstep(0.11, 0.36, depth)) * smoothstep(0.32, 0.84, uVoice);
    col = mix(mouth, vec3(0.72, 0.50, 0.38), light * (0.76 - 0.45 * uRound));
  }
`;
