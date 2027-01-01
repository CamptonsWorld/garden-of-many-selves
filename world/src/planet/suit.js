// "Garden glass": the first suit. It goes over whatever someone wears: a glass bell for the head with leaves growing at its
// rim, a small garden in a glass pack, and bands of light at wrists, belt and boots. The glass folds back on the ground.
import * as THREE from '../../vendor/three/three.module.js';
import { V } from '../places/kit.js';

let kit = null;
function parts() {
  if (kit) return kit;
  const metal = new THREE.MeshStandardMaterial({ color: '#cfc8e2', roughness: 0.42, metalness: 0.35, emissive: '#4a4478', emissiveIntensity: 0.35 }), shine = new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffbe62', emissiveIntensity: 1.5 });
  const leaf = new THREE.MeshStandardMaterial({ color: '#6fbf5a', roughness: 0.8, emissive: '#1c4a22', emissiveIntensity: 0.6, side: THREE.DoubleSide }), bloom = new THREE.MeshStandardMaterial({ color: '#ff9ccb', emissive: '#a83a78', emissiveIntensity: 0.6 });
  // glass that is clear where you look through it and bright at its rim
  const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vV; void main() { vec3 n = normalize(vN), v = normalize(vV); float rim = pow(1.0 - abs(dot(n, v)), 2.4), spot = pow(max(dot(reflect(-v, gl_FrontFacing ? n : -n), normalize(vec3(-0.5, 0.75, 0.45))), 0.0), 40.0); gl_FragColor = vec4(mix(vec3(0.5, 0.85, 1.0), vec3(1.0, 0.97, 0.9), spot), 0.05 + rim * 0.55 + spot * 0.7); }' });
  return (kit = { metal, shine, leaf, bloom, glass, box: new THREE.BoxGeometry(1, 1, 1), ring: new THREE.TorusGeometry(1, 0.16, 8, 40), dome: new THREE.SphereGeometry(1, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.78), tank: new THREE.CapsuleGeometry(0.075, 0.17, 6, 16) });
}
function sprig(K, at, size, turn) { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(K.box, K.leaf); l.scale.set(size * 0.35, size * 1.3, size * 0.1); l.position.y = size * 0.5; const s = new THREE.Group(); s.add(l); s.rotation.set(0.5, (i / 5) * 6.28 + turn, 0); g.add(s); } const b = new THREE.Mesh(K.box, K.bloom); b.scale.setScalar(size * 0.42); b.position.y = size * 0.9; g.add(b); g.position.copy(at); return g; }

/**
 * Puts the suit on a figure. `body` is its root, `bones` its bones by name; it must stand in its rest pose or any pose near
 * it, since each piece is placed in the figure's own space and then given to its bone.
 */
export function wearSuit(body, bones) {
  const K = parts(), pieces = [], inv = new THREE.Matrix4();
  const where = (name) => bones[name].getWorldPosition(V()).applyMatrix4(inv), holder = new THREE.Group();
  body.updateMatrixWorld(true); inv.copy(body.matrixWorld).invert(); body.add(holder);
  const give = (bone, o) => { holder.add(o); holder.updateMatrixWorld(true); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.material !== K.glass; m.frustumCulled = false; } }); bones[bone].attach(o); pieces.push(o); return o; };
  const mesh = (g, m, s, p) => { const o = new THREE.Mesh(g, m); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); if (p) o.position.copy(p); return o; };
  const head = where('Head'), neck = where('neck_01'), chest = where('spine_03'), hips = where('pelvis');
  // the collar
  const collar = new THREE.Group(); collar.position.set(0, neck.y + 0.012, neck.z + 0.012);
  const c1 = mesh(K.ring, K.metal, [0.15, 0.135, 0.2]); c1.rotation.x = Math.PI / 2 - 0.16; const c2 = mesh(K.ring, K.shine, [0.158, 0.143, 0.06]); c2.rotation.x = Math.PI / 2 - 0.16; c2.position.y = 0.03; collar.add(c1, c2); give('spine_03', collar);
  // the glass: it turns on a hinge behind the neck
  const hinge = new THREE.Group(); hinge.position.set(0, neck.y + 0.03, neck.z - 0.13);
  const dome = mesh(K.dome, K.glass, [0.215, 0.235, 0.225]); dome.position.set(0, head.y + 0.085 - hinge.position.y, 0.15 + (head.z - neck.z) * 0.5); dome.renderOrder = 4; hinge.add(dome);
  for (const a of [-2.2, 2.2, Math.PI]) hinge.add(sprig(K, V(Math.sin(a) * 0.15, 0.0, 0.135 + Math.cos(a) * 0.13), 0.05, a));
  give('spine_03', hinge);
  const shut = hinge.quaternion.clone(), axis = V(1, 0, 0), back = new THREE.Quaternion();
  // the pack
  const pack = new THREE.Group(); pack.position.set(0, chest.y + 0.03, chest.z - 0.175);
  pack.add(mesh(K.box, K.metal, [0.25, 0.3, 0.085]), mesh(K.box, K.shine, [0.19, 0.02, 0.095], V(0, -0.11, 0)));
  for (const s of [-1, 1]) { const t = mesh(K.tank, K.glass, 1, V(s * 0.085, 0.02, -0.075)); t.renderOrder = 4; pack.add(t, sprig(K, V(s * 0.085, -0.07, -0.075), 0.06, s), mesh(K.box, K.shine, [0.05, 0.035, 0.05], V(s * 0.085, -0.19, -0.02))); }
  give('spine_03', pack);
  // bands of light
  const along = (a, b, k, bone, size, m = K.shine, deep = 0.12) => { const p = where(a), q = where(b), g = mesh(K.ring, m, [size, size, size * deep * 10]); g.position.lerpVectors(p, q, k); g.quaternion.setFromUnitVectors(V(0, 0, 1), q.sub(p).normalize()); give(bone, g); };
  for (const s of ['l', 'r']) { along(`lowerarm_${s}`, `hand_${s}`, 0.82, `lowerarm_${s}`, 0.047, K.metal, 0.2); along(`lowerarm_${s}`, `hand_${s}`, 0.7, `lowerarm_${s}`, 0.05); along(`calf_${s}`, `foot_${s}`, 0.62, `calf_${s}`, 0.072, K.metal, 0.2); along(`calf_${s}`, `foot_${s}`, 0.54, `calf_${s}`, 0.076); }
  void hips; holder.removeFromParent();
  let open = 0;
  const pose = (k) => { open = k; hinge.quaternion.copy(shut).multiply(back.setFromAxisAngle(axis, -2.05 * k)); dome.visible = true; };
  let want = 1; pose(0);
  return {
    /** Is the glass back (true) or over the head (false)? It moves there by itself. */
    set open(on) { want = on ? 1 : 0; }, get open() { return want === 1; },
    now() { pose(want); },
    update(dt) { if (Math.abs(open - want) > 0.002) pose(open + (want - open) * Math.min(1, dt * 4)); },
    show(on) { for (const p of pieces) p.visible = on; },
    dispose() { for (const p of pieces) p.removeFromParent(); },
  };
}
