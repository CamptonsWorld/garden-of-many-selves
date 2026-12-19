// Flint motion: speed lines. Thin streaks of air that pass the camera when you fly fast: the cheapest honest way
// to make 26 m/s read as fast over open ground (the FOV widening and the camera pull-back do the rest).
// One LineSegments, 64 streaks, written on the CPU only while they show; nothing is drawn below strength 0.02.
//
//   const lines = createSpeedLines(scene);
//   lines.update(dt, camera, velocity {x,y,z} (world, m/s), strength 0..1)
//   lines.dispose()
import * as THREE from '../../../vendor/three/three.module.js';

const N = 64;
export function createSpeedLines(scene, opts = {}) {
  const pos = new Float32Array(N * 6), seed = new Float32Array(N * 4);
  let s = 987654321;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const NEAR = 3, FAR = 46;
  // each streak: an angle round the view axis, a distance from it, and how far ahead it is
  for (let i = 0; i < N; i++) { seed[i * 4] = rnd() * Math.PI * 2; seed[i * 4 + 1] = 2.6 + rnd() * 6; seed[i * 4 + 2] = NEAR + rnd() * (FAR - NEAR); seed[i * 4 + 3] = 0.6 + rnd() * 0.8; }
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  const mat = new THREE.LineBasicMaterial({ color: opts.color ?? 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
  const mesh = new THREE.LineSegments(geo, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 17; mesh.raycast = () => {};

  scene.add(mesh);
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
  let shown = 0;
  return {
    mesh,
    get strength() { return shown; },
    update(dt, camera, vel, strength) {
      shown += ((strength || 0) - shown) * Math.min(1, dt * 5);
      if (shown < 0.02) { if (mesh.visible) { mesh.visible = false; mat.opacity = 0; } return false; }
      mesh.visible = true;
      mat.opacity = Math.min(0.42, shown * 0.45);
      mesh.position.copy(camera.position); mesh.quaternion.copy(camera.quaternion);
      // the air's motion as the camera sees it: the opposite of ours
      _v.set(-vel.x, -vel.y, -vel.z).applyQuaternion(_q.copy(camera.quaternion).invert());
      const sp = _v.length() || 1;
      const len = Math.min(7, sp * 0.085) * (0.4 + shown);
      const dx = _v.x / sp, dy = _v.y / sp, dz = _v.z / sp;
      for (let i = 0; i < N; i++) {
        let d = seed[i * 4 + 2] - (-_v.z) * dt * seed[i * 4 + 3];   // ahead is -Z in camera space
        if (d < NEAR) d += FAR - NEAR; else if (d > FAR) d -= FAR - NEAR;
        seed[i * 4 + 2] = d;
        const a = seed[i * 4], r = seed[i * 4 + 1];
        const x = Math.cos(a) * r, y = Math.sin(a) * r, z = -d;
        const k = i * 6, l = len * seed[i * 4 + 3];
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        pos[k + 3] = x - dx * l; pos[k + 4] = y - dy * l; pos[k + 5] = z - dz * l;
      }
      attr.needsUpdate = true;
      return true;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
