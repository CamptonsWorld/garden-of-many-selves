// Things made of small cubes, and the one paint everything on the planet wears. The paint knows where on the ball a point is:
// the sun only reaches the day side, and lamps, windows and glowing caps take over on the night side.
import * as THREE from '../../vendor/three/three.module.js';
import { rng, V } from '../places/kit.js';
import { R } from './plan.js';

const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => {
  const u = n[0] ? [0, 0, -n[0]] : n[1] ? [1, 0, 0] : [n[2], 0, 0], v = n[1] ? [0, 0, -n[1]] : [0, 1, 0];
  return { n, u, v };
});
const key = (x, y, z) => x + 512 + (y + 512) * 1024 + (z + 512) * 1048576, tmp = new THREE.Color(), hexes = new Map();
const rgb = (hex) => { let c = hexes.get(hex); if (!c) { tmp.set(hex); hexes.set(hex, (c = [tmp.r, tmp.g, tmp.b])); } return c; };

/** Points, ways they face and colours, gathered and then made into one shape. Colour's fourth number: below a half it is
 *  lamplight falling on it, above a half it glows by itself. */
export class Shell {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, col, glow = 0, ao = [1, 1, 1, 1]) {
    const k = this.p.length / 3, g = Math.round(Math.min(1, glow) * 255);
    for (const q of [a, b, c, d]) this.p.push(q[0] ?? q.x, q[1] ?? q.y, q[2] ?? q.z);
    for (let q = 0; q < 4; q++) { this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); for (let e = 0; e < 3; e++) this.c.push(Math.min(255, Math.sqrt(Math.max(0, col[e] * ao[q])) * 255)); this.c.push(g); }
    // (the fold runs between the darker corners, so shade in a corner lies evenly)
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k + 1, k + 2, k + 3, k + 1, k + 3, k);
  }
  get empty() { return !this.i.length; }
  make() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(Uint8Array.from(this.c), 4, true));
    g.setIndex(this.i.length && this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** A thing built cube by cube, in whole numbers: y 0 is the ground. */
export class Cubes {
  constructor(seed = 1) { this.at = new Map(); this.r = rng(seed); }
  put(x, y, z, hex, glow = 0) { this.at.set(key(x, y, z), [x, y, z, hex, glow]); return this; }
  has(x, y, z) { return this.at.has(key(x, y, z)); }
  cut(x, y, z) { this.at.delete(key(x, y, z)); return this; }
  box(x0, y0, z0, x1, y1, z1, hex, glow = 0) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.put(x, y, z, typeof hex === 'function' ? hex(x, y, z) : hex, glow); return this; }
  /** A rounded lump; `hex` may be a colour or (x, y, z, how near the rim) => colour or [colour, glow] or null. */
  ball(cx, cy, cz, rx, ry, rz, hex, { rough = 0.12, hollow = true } = {}) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
      if (d > 1 - rough * this.r() || (hollow && d < 0.55)) continue;
      const c = typeof hex === 'function' ? hex(x, y, z, d) : hex;
      if (c) Array.isArray(c) ? this.put(x, y, z, c[0], c[1]) : this.put(x, y, z, c);
    }
    return this;
  }
  /** One shape of it, each cube `size` metres. */
  shape(size, { shade = 0.1, floor = false } = {}) {
    const s = new Shell(), h = size / 2;
    for (const [x, y, z, hex, glow] of this.at.values()) {
      const base = rgb(hex), k = glow > 0.5 ? 1 : 1 - shade / 2 + this.r() * shade, col = [base[0] * k, base[1] * k, base[2] * k];
      for (const { n, u, v } of FACES) {
        if (this.has(x + n[0], y + n[1], z + n[2]) || (!floor && y === 0 && n[1] < 0)) continue;
        const c = [x * size + n[0] * h, y * size + h + n[1] * h, z * size + n[2] * h], ao = [];
        const corner = (a, b) => {
          const q = (i, j) => (this.has(x + n[0] + u[0] * i + v[0] * j, y + n[1] + u[1] * i + v[1] * j, z + n[2] + u[2] * i + v[2] * j) ? 1 : 0), e = q(a, 0), f = q(0, b);
          ao.push(glow > 0.5 ? 1 : [1, 0.8, 0.62, 0.46][e && f ? 3 : e + f + q(a, b)]);
          return [c[0] + (u[0] * a + v[0] * b) * h, c[1] + (u[1] * a + v[1] * b) * h, c[2] + (u[2] * a + v[2] * b) * h];
        };
        s.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), n, col, glow, ao);
      }
    }
    return s.make();
  }
}

/** What the light is doing now, shared by every paint on the planet (all in the picture's own axes, renewed each frame). */
export const light = {
  uMiddle: { value: V(0, -R, 0) }, uSunWay: { value: V(0, 1, 0) }, uDay: { value: new THREE.Color('#a3aee0').multiplyScalar(1.05) }, uNight: { value: new THREE.Color('#4a5596').multiplyScalar(1.05) },
  uAir: { value: new THREE.Color('#3a4a9a') }, uHaze: { value: 0 }, uLamp: { value: new THREE.Color('#ffb35c').multiplyScalar(2.2) }, uGlow: { value: 1.55 }, uTime: { value: 0 },
};
/** The planet's paint. `wave`: a piece of vertex code that may move `transformed` (the lake uses it). */
export function planetPaint({ head = '', wave = '', tint = '', uniforms = {}, ...more } = {}) {
  const m = new THREE.MeshLambertMaterial({ shadowSide: THREE.DoubleSide, ...more });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aCol; centroid varying vec4 vCol; centroid varying vec3 vAt; uniform float uTime;\n${head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCol = aCol;\n${wave}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvAt = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec4 vCol; centroid varying vec3 vAt; uniform vec3 uMiddle, uSunWay, uDay, uNight, uAir, uLamp; uniform float uHaze, uGlow, uTime;\n${head.replace(/attribute[^;]*;/g, '')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= vCol.rgb * vCol.rgb;\n${tint}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 way = normalize(vAt - uMiddle), faceW = inverseTransformDirection(normal, viewMatrix); float day = dot(way, uSunWay), lit = smoothstep(-0.05, 0.16, day);
        reflectedLight.directDiffuse *= lit;
        float up = dot(faceW, way) * 0.5 + 0.5;
        reflectedLight.indirectDiffuse = diffuseColor.rgb * mix(uNight, uDay, smoothstep(-0.35, 0.35, day)) * mix(0.5, 1.0, up) * (0.9 + 0.1 * faceW.x);
        float lampOn = min(vCol.a * 2.0, 1.0) * step(vCol.a, 0.5), own = max(vCol.a * 2.0 - 1.0, 0.0);
        totalEmissiveRadiance += diffuseColor.rgb * uLamp * lampOn * mix(1.0, 0.45, lit) + vCol.rgb * vCol.rgb * own * uGlow;`)
      .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, uAir, uHaze * (1.0 - exp(-max(length(vAt - cameraPosition) - 9.0, 0.0) * 0.017)) * (1.0 - 0.8 * max(vCol.a * 2.0 - 1.0, 0.0)));\n#include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => head + wave + tint;
  return m;
}
