// A person's familiar in 3D, after the painted medallions in art/sheets/fam-*.webp: a fox, an owl, a fawn, a black cat, a
// hedgehog, a little gold dragon, a teacup duckling, a star butterfly or a snail, built from soft shapes and painted
// colour, with a breath, a look about and a small trick when called. Origin at its feet, facing +z, about 0.3 to 0.5 m.
// makeFamiliar(kind) → { object, update(dt, t), call(), kind }. Used by world/character.html; other places and the
// people you walk with can use it the same way (the kind is GardenCharacter's familiar.kind).
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, glow, taperTube, TAU, V } from './kit.js';

const SPHERE = new THREE.SphereGeometry(1, 28, 18), CONE = new THREE.ConeGeometry(1, 1, 18, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const mats = new Map();
const mat = (color, o = {}) => { const k = color + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o })); return mats.get(k); };
const glowing = (color, k = 0.6) => mat(color, { emissive: color, emissiveIntensity: k, roughness: 0.5 });
function mesh(geo, material, { at = [0, 0, 0], scale = [1, 1, 1], turn = [0, 0, 0], to } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...at); m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale])); m.rotation.set(...turn);
  m.castShadow = true; m.receiveShadow = true;
  to?.add(m);
  return m;
}
const ell = (to, color, at, r, turn, material) => mesh(SPHERE, material ?? mat(color), { at, scale: r, turn, to });
const cone = (to, color, at, r, h, turn, material) => mesh(CONE, material ?? mat(color), { at, scale: [r, h, r], turn, to });
const stick = (to, color, a, b, r, material) => { const A = V(...a), B = V(...b), m = mesh(CYL, material ?? mat(color), { to }); m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(r, A.distanceTo(B), r); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); return m; };
const tube = (to, color, pts, radii, material) => { const m = new THREE.Mesh(taperTube(pts.map((p) => V(...p)), radii, { seg: 32, round: 12 }), material ?? mat(color)); m.castShadow = true; to.add(m); return m; };
const eyes = (to, x, y, z, r, color = '#1a120c', shine = true) => [-1, 1].map((s) => { const e = ell(to, color, [s * x, y, z], [r, r, r * 0.8], [0, 0, 0], color === '#1a120c' ? mat(color, { roughness: 0.2 }) : glowing(color, 0.8)); if (shine) ell(e, '#fff', [0.35, 0.35, 0.8], [0.25, 0.25, 0.25], [0, 0, 0], glowing('#ffffff', 1)); return e; });

/** Bat-like wings for the dragon, and a star butterfly's painted wings. */
function wingShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'bat') { s.moveTo(0, 0); s.quadraticCurveTo(0.08, 0.16, 0.2, 0.2); s.quadraticCurveTo(0.17, 0.12, 0.2, 0.06); s.quadraticCurveTo(0.14, 0.05, 0.15, -0.01); s.quadraticCurveTo(0.08, 0.0, 0.06, -0.05); s.quadraticCurveTo(0.03, -0.01, 0, 0); }
  else if (kind === 'upper') { s.moveTo(0, 0); s.bezierCurveTo(0.05, 0.16, 0.22, 0.24, 0.26, 0.14); s.bezierCurveTo(0.28, 0.06, 0.16, 0.0, 0, 0); }
  else { s.moveTo(0, 0); s.bezierCurveTo(0.06, -0.02, 0.2, -0.04, 0.18, -0.14); s.bezierCurveTo(0.14, -0.2, 0.04, -0.12, 0, 0); }
  const g = new THREE.ShapeGeometry(s, 16), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.28, (p.getY(i) + 0.2) / 0.44);
  return g;
}
let starWing = null;
const starPaint = () => (starWing ??= canvasTexture(256, 256, (g, W, H) => {
  g.clearRect(0, 0, W, H);
  const f = g.createRadialGradient(20, H * 0.45, 4, 20, H * 0.45, W); f.addColorStop(0, 'rgba(255,240,190,.95)'); f.addColorStop(0.5, 'rgba(120,150,230,.55)'); f.addColorStop(1, 'rgba(40,60,140,.35)');
  g.fillStyle = f; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,230,150,.95)'; g.lineWidth = 3;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(10, H * 0.45); g.quadraticCurveTo(W * 0.4, H * (0.1 + i * 0.12), W * 0.95, H * (0.05 + i * 0.14)); g.stroke(); }
  g.fillStyle = '#fff6d8'; for (let i = 0; i < 40; i++) { g.globalAlpha = 0.5 + (i % 3) * 0.2; g.beginPath(); g.arc((i * 53) % W, (i * 97) % H, 1.5 + (i % 4), 0, TAU); g.fill(); }
}));

// ---- the bodies ---------------------------------------------------------------------------------------------------------------------
const BUILD = {
  /** foxes, cats and the little dragon sit the same way */
  sitter(root, { coat, belly, dark, ears = 1, snout = 1, tail, eye = '#1a120c', ribbon, wings, horns, glow: shine = 0 }) {
    const coatMat = shine ? glowing(coat, shine) : mat(coat), bellyMat = belly ? (shine ? glowing(belly, shine) : mat(belly)) : coatMat;
    const body = new THREE.Group(); root.add(body);
    ell(body, coat, [0, 0.085, -0.05], [0.12, 0.09, 0.13], [0, 0, 0], coatMat);
    ell(body, coat, [0, 0.17, -0.01], [0.095, 0.14, 0.1], [-0.28, 0, 0], coatMat);
    if (belly) ell(body, belly, [0, 0.19, 0.06], [0.062, 0.1, 0.045], [-0.2, 0, 0], bellyMat);
    for (const s of [-1, 1]) { stick(body, dark, [s * 0.045, 0.2, 0.05], [s * 0.045, 0.02, 0.08], 0.019, shine ? glowing(dark, shine * 0.6) : null); ell(body, dark, [s * 0.045, 0.014, 0.095], [0.024, 0.016, 0.034]); ell(body, coat, [s * 0.085, 0.05, -0.02], [0.04, 0.05, 0.07], [0, 0, 0], coatMat); }
    if (ribbon) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 24), mat(ribbon, { roughness: 0.4 })); r.position.set(0, 0.255, 0.02); r.rotation.x = Math.PI / 2 - 0.3; body.add(r); for (const s of [-1, 1]) ell(body, ribbon, [s * 0.025, 0.25, 0.08], [0.025, 0.014, 0.008], [0, 0, s * 0.5], mat(ribbon, { roughness: 0.4 })); }
    const head = new THREE.Group(); head.position.set(0, 0.315, 0.04); body.add(head);
    ell(head, coat, [0, 0, 0], [0.075, 0.068, 0.072], [0, 0, 0], coatMat);
    if (belly) ell(head, belly, [0, -0.03, 0.045], [0.055, 0.035, 0.045], [0, 0, 0], bellyMat);
    cone(head, coat, [0, -0.018, 0.06 + 0.04 * snout], 0.034 * Math.min(1, snout + 0.3), 0.09 * snout, [Math.PI / 2, 0, 0], coatMat);
    ell(head, '#1a120c', [0, -0.016, 0.06 + 0.085 * snout], [0.013, 0.011, 0.011], [0, 0, 0], mat('#1a120c', { roughness: 0.25 }));
    const earL = [];
    for (const s of [-1, 1]) { const e = cone(head, coat, [s * 0.045, 0.065 * ears, -0.01], 0.03 * ears, 0.085 * ears, [0, 0, -s * 0.28], coatMat); cone(e, dark, [0, -0.06, 0.25], 0.6, 0.7, [0, 0, 0], mat(dark)); earL.push(e); }
    eyes(head, 0.032, 0.012, 0.058, 0.012, eye);
    if (horns) for (const s of [-1, 1]) cone(head, horns, [s * 0.03, 0.07, -0.04], 0.012, 0.08, [-0.6, 0, -s * 0.2], glowing(horns, 0.5));
    const tailPts = tail === 'up' ? [[0, 0.05, -0.15], [0.03, 0.14, -0.22], [0.01, 0.3, -0.21], [0.06, 0.38, -0.16]] : tail === 'spike' ? [[0, 0.04, -0.15], [0.14, 0.03, -0.18], [0.22, 0.03, -0.02], [0.16, 0.03, 0.12], [0.08, 0.04, 0.16]] : [[0, 0.05, -0.15], [0.12, 0.04, -0.14], [0.18, 0.035, 0.0], [0.12, 0.03, 0.12]];
    const tailG = new THREE.Group(); tailG.position.set(0, 0, 0); body.add(tailG);
    tube(tailG, coat, tailPts, tail === 'up' ? [0.022, 0.02, 0.016, 0.012] : tail === 'spike' ? [0.03, 0.026, 0.02, 0.012, 0.004] : [0.04, 0.058, 0.05, 0.02], coatMat);
    if (!tail) ell(tailG, belly ?? '#f4ead8', [0.115, 0.032, 0.13], [0.028, 0.026, 0.04], [0, 0.6, 0], belly ? bellyMat : null);
    if (tail === 'spike') cone(tailG, horns ?? coat, [0.08, 0.04, 0.17], 0.018, 0.05, [Math.PI / 2, 0, 0.4], glowing(horns ?? coat, 0.6));
    const wingG = [];
    if (wings) for (const s of [-1, 1]) { const w = new THREE.Mesh(wingShape('bat'), glowing(wings, 0.5)); w.material.side = THREE.DoubleSide; w.material.transparent = true; w.material.opacity = 0.92; const g = new THREE.Group(); g.position.set(s * 0.04, 0.24, -0.05); g.rotation.set(0.2, s * 0.6, 0); w.scale.set(s * 1.1, 1.1, 1); g.add(w); body.add(g); wingG.push(g); }
    return {
      update(t, k) {
        body.scale.y = 1 + Math.sin(t * 2.1) * 0.012;
        head.rotation.z = Math.sin(t * 0.45) * 0.12 + k.tilt;
        head.rotation.y = Math.sin(t * 0.3 + 1) * 0.25 + k.look;
        tailG.rotation.y = Math.sin(t * 1.3) * 0.12;
        earL.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 0.8 + i * 3) - 0.92) * 3));
        wingG.forEach((g, i) => (g.rotation.z = (i ? -1 : 1) * (0.1 + Math.sin(t * (k.excite ? 14 : 1.4)) * (k.excite ? 0.6 : 0.08))));
      },
    };
  },
  fawn(root) {
    const coat = '#c78a52', light = '#f3e3cc', dark = '#3a2418', body = new THREE.Group(); root.add(body);
    ell(body, coat, [0, 0.32, 0], [0.09, 0.085, 0.17]);
    ell(body, light, [0, 0.27, 0.02], [0.06, 0.05, 0.13]);
    for (let i = 0; i < 9; i++) ell(body, light, [((i * 37) % 7 - 3) * 0.018, 0.39 + (i % 2) * 0.01, -0.12 + i * 0.026], [0.012, 0.006, 0.012]);
    const legs = [];
    for (const [x, z] of [[-0.05, 0.11], [0.05, 0.11], [-0.05, -0.11], [0.05, -0.11]]) { legs.push(stick(body, coat, [x, 0.3, z], [x, 0.0, z], 0.014)); ell(body, dark, [x, 0.012, z + 0.005], [0.016, 0.014, 0.02]); }
    stick(body, coat, [0, 0.36, 0.13], [0, 0.5, 0.17], 0.035);
    const head = new THREE.Group(); head.position.set(0, 0.52, 0.18); body.add(head);
    ell(head, coat, [0, 0, 0], [0.05, 0.05, 0.06]);
    ell(head, coat, [0, -0.02, 0.06], [0.032, 0.03, 0.055]);
    ell(head, dark, [0, -0.015, 0.112], [0.014, 0.012, 0.01], [0, 0, 0], mat(dark, { roughness: 0.25 }));
    eyes(head, 0.034, 0.012, 0.035, 0.013);
    const ears = [-1, 1].map((s) => { const e = ell(head, coat, [s * 0.06, 0.04, -0.02], [0.022, 0.06, 0.012], [0, 0, -s * 0.9]); ell(e, '#e8c6a8', [0, 0, 0.5], [0.7, 0.8, 0.5]); return e; });
    ell(body, light, [0, 0.36, -0.17], [0.02, 0.03, 0.015]);
    return { update(t, k) { body.scale.y = 1 + Math.sin(t * 2) * 0.01; head.rotation.x = Math.sin(t * 0.4) * 0.12 - k.tilt * 0.5; head.rotation.y = Math.sin(t * 0.27) * 0.35 + k.look; ears.forEach((e, i) => (e.rotation.x = Math.max(0, Math.sin(t * 0.9 + i * 2.4) - 0.9) * 4)); } };
  },
  hedgehog(root) {
    const body = new THREE.Group(); root.add(body);
    ell(body, '#7a5a3a', [0, 0.06, 0], [0.12, 0.085, 0.15]);
    const spikes = [], g = new THREE.ConeGeometry(0.012, 0.07, 5).translate(0, 0.035, 0);
    const m = new THREE.InstancedMesh(g, mat('#8a6e52'), 170), tip = new THREE.InstancedMesh(new THREE.SphereGeometry(0.006, 6, 4), mat('#e9dcc4'), 170), o = new THREE.Object3D();
    for (let i = 0; i < 170; i++) { const a = i * 2.39996, y = 1 - (i / 170) * 0.9, r = Math.sqrt(1 - y * y), n = V(Math.cos(a) * r, y, Math.sin(a) * r); if (n.z > 0.65) n.z = 0.65 - (n.z - 0.65); o.position.set(n.x * 0.12, 0.05 + n.y * 0.085, n.z * 0.15 - 0.02); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(n.x, n.y + 0.3, n.z - 0.4).normalize()); o.updateMatrix(); m.setMatrixAt(i, o.matrix); o.translateY(0.072); o.updateMatrix(); tip.setMatrixAt(i, o.matrix); spikes.push(o.matrix.clone()); }
    m.castShadow = true; body.add(m, tip);
    const head = new THREE.Group(); head.position.set(0, 0.06, 0.13); body.add(head);
    ell(head, '#d8c0a0', [0, 0, 0], [0.06, 0.05, 0.05]);
    cone(head, '#d8c0a0', [0, -0.005, 0.06], 0.03, 0.07, [Math.PI / 2, 0, 0]);
    ell(head, '#1a120c', [0, -0.005, 0.098], [0.013, 0.011, 0.011], [0, 0, 0], mat('#1a120c', { roughness: 0.2 }));
    eyes(head, 0.03, 0.018, 0.035, 0.009);
    for (const s of [-1, 1]) ell(head, '#b08a6a', [s * 0.04, 0.045, 0.0], [0.014, 0.014, 0.006]);
    for (const [x, z] of [[-0.06, 0.08], [0.06, 0.08], [-0.06, -0.08], [0.06, -0.08]]) ell(body, '#5a3a24', [x, 0.01, z], [0.02, 0.012, 0.024]);
    return { update(t, k) { body.scale.setScalar(1 + Math.sin(t * 2.6) * 0.012); head.rotation.y = Math.sin(t * 0.5) * 0.3 + k.look; head.rotation.x = Math.sin(t * 3.1) * 0.05 * (1 + k.excite * 3); body.position.y = k.excite * Math.abs(Math.sin(t * 10)) * 0.03; } };
  },
  owl(root) {
    const brown = '#9a7650', light = '#e8d4b0', body = new THREE.Group(); root.add(body);
    ell(body, brown, [0, 0.16, 0], [0.11, 0.15, 0.1]);
    ell(body, light, [0, 0.14, 0.05], [0.075, 0.1, 0.06]);
    for (let i = 0; i < 12; i++) ell(body, '#7a5a3a', [((i % 4) - 1.5) * 0.03, 0.08 + Math.floor(i / 4) * 0.04, 0.103], [0.009, 0.006, 0.004]);
    const wings = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.095, 0.22, -0.01); ell(g, '#7a5a3a', [0, -0.07, 0], [0.04, 0.11, 0.08], [0, 0, s * 0.12]); body.add(g); return g; });
    const head = new THREE.Group(); head.position.set(0, 0.32, 0.01); body.add(head);
    ell(head, brown, [0, 0, 0], [0.1, 0.085, 0.09]);
    for (const s of [-1, 1]) { ell(head, light, [s * 0.037, 0.0, 0.06], [0.038, 0.04, 0.02]); cone(head, brown, [s * 0.06, 0.08, -0.01], 0.022, 0.06, [0, 0, -s * 0.4]); }
    const lids = [];
    for (const s of [-1, 1]) { const e = ell(head, '#f2b52e', [s * 0.037, 0.004, 0.075], [0.024, 0.024, 0.012], [0, 0, 0], glowing('#f2b52e', 0.35)); ell(e, '#120a06', [0, 0, 0.6], [0.5, 0.5, 0.5], [0, 0, 0], mat('#120a06', { roughness: 0.1 })); ell(e, '#fff', [0.25, 0.25, 1], [0.18, 0.18, 0.18], [0, 0, 0], glowing('#ffffff', 1)); const lid = ell(head, brown, [s * 0.037, 0.004, 0.076], [0.026, 0.026, 0.014]); lid.scale.y = 0.001; lids.push(lid); }
    cone(head, '#d8a040', [0, -0.025, 0.088], 0.012, 0.03, [Math.PI * 0.7, 0, 0]);
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) cone(body, '#d8a040', [s * 0.04 + i * 0.012, 0.01, 0.06], 0.006, 0.03, [Math.PI / 2 + 0.3, 0, 0]);
    let blink = 0;
    return { update(t, k, dt) {
      body.scale.y = 1 + Math.sin(t * 1.8) * 0.012;
      head.rotation.y = Math.sin(t * 0.22) * 0.7 + k.look; head.rotation.z = k.tilt * 1.5 + Math.sin(t * 0.5) * 0.05;
      blink = Math.max(0, blink - dt * 6); if (Math.sin(t * 0.9) > 0.995 && blink === 0) blink = 1;
      lids.forEach((l) => (l.scale.y = 0.001 + Math.sin(Math.min(1, blink) * Math.PI) * 0.026));
      wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (k.excite ? 0.3 + Math.sin(t * 22) * 0.5 : 0)));
    } };
  },
  duckling(root) {
    const y = '#f6d24c', body = new THREE.Group(); root.add(body);
    ell(body, y, [0, 0.085, 0], [0.09, 0.075, 0.1]);
    ell(body, y, [0, 0.09, -0.08], [0.04, 0.035, 0.05], [0.6, 0, 0]);
    const wings = [-1, 1].map((s) => ell(body, '#f0c23a', [s * 0.085, 0.1, -0.01], [0.022, 0.04, 0.06], [0, 0, s * 0.3]));
    const head = new THREE.Group(); head.position.set(0, 0.2, 0.05); body.add(head);
    ell(head, y, [0, 0, 0], [0.062, 0.06, 0.06]);
    ell(head, '#f8a640', [0, -0.012, 0.065], [0.036, 0.012, 0.034], [0.15, 0, 0], mat('#f8a640', { roughness: 0.5 }));
    eyes(head, 0.032, 0.012, 0.045, 0.01);
    ell(head, y, [0, 0.06, -0.005], [0.012, 0.02, 0.012], [0.3, 0, 0]);
    for (const s of [-1, 1]) ell(body, '#f8a640', [s * 0.035, 0.008, 0.03], [0.025, 0.008, 0.03]);
    return { update(t, k) { body.rotation.z = Math.sin(t * 1.6) * 0.06; head.rotation.x = Math.sin(t * 1.1) * 0.12; head.rotation.y = Math.sin(t * 0.4) * 0.3 + k.look; body.position.y = k.excite * Math.abs(Math.sin(t * 8)) * 0.06; wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.3 + (k.excite ? Math.sin(t * 25) * 0.5 : 0)))); } };
  },
  butterfly(root) {
    const g = new THREE.Group(); g.position.y = 0.32; root.add(g);
    stick(g, '#3a3050', [0, 0, -0.05], [0, 0, 0.05], 0.008, glowing('#fff0b0', 0.8));
    ell(g, '#fff0b0', [0, 0, 0.06], [0.012, 0.012, 0.012], [0, 0, 0], glowing('#fff0b0', 1));
    for (const s of [-1, 1]) cone(g, '#fff0b0', [s * 0.012, 0.025, 0.07], 0.002, 0.05, [0.5, 0, -s * 0.5], glowing('#fff0b0', 1));
    const wm = new THREE.MeshStandardMaterial({ map: starPaint(), emissiveMap: starPaint(), emissive: '#ffe6a0', emissiveIntensity: 0.9, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.5 });
    const wings = [-1, 1].map((s) => { const h = new THREE.Group(); g.add(h); for (const kind of ['upper', 'lower']) { const m = new THREE.Mesh(wingShape(kind), wm); m.rotation.x = -Math.PI / 2; m.scale.set(s * 0.9, 0.9, 0.9); h.add(m); } return h; });
    const light = glow(V(0, 0, 0), 0.6, '#ffe6a0', 0.45); g.add(light);
    return { update(t, k) {
      const flap = Math.sin(t * (k.excite ? 18 : 7));
      wings.forEach((h, i) => (h.rotation.z = (i ? -1 : 1) * (0.25 + flap * 0.55)));
      g.position.set(Math.sin(t * 0.5) * 0.06 + (k.excite ? Math.cos(t * 3) * 0.25 : 0), 0.32 + Math.sin(t * 1.3) * 0.04 + (k.excite ? Math.sin(t * 3) * 0.12 + 0.1 : 0), Math.cos(t * 0.4) * 0.05);
      g.rotation.y = Math.sin(t * 0.3) * 0.5 + (k.excite ? t * 3 : 0);
    } };
  },
  snail(root) {
    const body = new THREE.Group(); root.add(body);
    const skin = mat('#d8b890', { roughness: 0.4 });
    tube(body, '#d8b890', [[0, 0.012, -0.12], [0, 0.016, -0.02], [0, 0.025, 0.08], [0, 0.07, 0.14], [0, 0.1, 0.16]], [0.016, 0.03, 0.032, 0.03, 0.024], skin);
    const stalks = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.012, 0.11, 0.16); stick(g, '#d8b890', [0, 0, 0], [s * 0.02, 0.07, 0.02], 0.005, skin); ell(g, '#3a2418', [s * 0.02, 0.075, 0.02], [0.009, 0.009, 0.009], [0, 0, 0], mat('#3a2418', { roughness: 0.2 })); body.add(g); return g; });
    const pts = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 2.4, r = 0.085 * Math.exp(-a * 0.16); pts.push([0.004 * a, 0.11 + Math.sin(a) * r, -0.02 - Math.cos(a) * r]); }
    tube(body, '#9a5a32', pts.reverse(), (t) => 0.055 * Math.exp(-(1 - t) * 2.4 * 2 * 0.16 * Math.PI) * (0.25 + 0.75 * t ** 0.3) + 0.003, mat('#9a5a32', { roughness: 0.35 }));
    ell(body, '#9a7ad0', [0.01, 0.205, -0.03], [0.04, 0.008, 0.025], [0.1, 0.5, 0.3], glowing('#9a7ad0', 0.25));
    return { update(t, k) { stalks.forEach((g, i) => (g.rotation.z = Math.sin(t * 1.2 + i) * 0.2 - k.tilt)); body.scale.z = 1 + Math.sin(t * 0.8) * 0.02; body.position.z = Math.sin(t * 0.25) * 0.02 + k.excite * Math.sin(t * 2) * 0.03; } };
  },
  wisp(root) {
    const g = new THREE.Group(); g.position.y = 0.22; root.add(g);
    ell(g, '#fff0c0', [0, 0, 0], [0.05, 0.05, 0.05], [0, 0, 0], glowing('#fff0c0', 1.4));
    const halo = glow(V(0, 0, 0), 0.7, '#ffd98a', 0.6); g.add(halo);
    return { update(t, k) { g.position.y = 0.22 + Math.sin(t * 1.4) * 0.04 + k.excite * 0.15; halo.material.opacity = 0.45 + Math.sin(t * 2) * 0.15; } };
  },
};
const KINDS = {
  fox: (r) => BUILD.sitter(r, { coat: '#d9762e', belly: '#f4ead8', dark: '#3a2418' }),
  cat: (r) => BUILD.sitter(r, { coat: '#26222b', dark: '#1a171e', ears: 0.75, snout: 0.45, tail: 'up', eye: '#d8c040', ribbon: '#2fa08a' }),
  dragon: (r) => BUILD.sitter(r, { coat: '#e8b444', belly: '#ffe39a', dark: '#c08a2a', ears: 0.7, snout: 0.8, tail: 'spike', eye: '#fff4b8', wings: '#f4c860', horns: '#fff0b8', glow: 0.35 }),
  fawn: BUILD.fawn, hedgehog: BUILD.hedgehog, owl: BUILD.owl, duckling: BUILD.duckling, butterfly: BUILD.butterfly, snail: BUILD.snail,
};

export function makeFamiliar(kind) {
  const object = new THREE.Group(), make = KINDS[kind] ?? BUILD.wisp, it = make(object);
  object.add(glow(V(0, 0.03, 0), 0.8, '#ffe2a0', 0.25));
  const k = { look: 0, tilt: 0, excite: 0 };
  let t = Math.random() * 10, called = 0;
  return {
    object, kind: KINDS[kind] ? kind : 'wisp',
    /** k.look: turn its head toward something (radians); dt in seconds. */
    update(dt, look = 0) {
      if (calm) { if (!object.userData.still) { it.update(0, k, 0); object.userData.still = true; } return; }
      t += dt; called = Math.max(0, called - dt);
      k.look += (look - k.look) * Math.min(1, dt * 2);
      k.excite = called > 0 ? Math.min(1, called) : 0;
      k.tilt = called > 0 ? Math.sin(called * 6) * 0.25 : 0;
      it.update(t, k, dt);
      // a little happy wiggle while it answers
      object.rotation.y = called > 0 && kind !== 'butterfly' ? Math.sin(called * 3) * 0.3 : 0;
    },
    /** A small trick when called by name. */
    call() { called = 2.2; },
  };
}
export const FAMILIAR_KINDS = Object.keys(KINDS);
