// The Garden's small creatures, each a few rounded shapes, made in whatever paint the scene uses (flat colour in the
// meadow, lit paint in the places). A maker returns the creature's group and the parts that move.
import * as THREE from '../../vendor/three/three.module.js';

const ball = new THREE.SphereGeometry(1, 10, 8), cone = new THREE.ConeGeometry(1, 1, 6), leg = new THREE.CylinderGeometry(1, 0.8, 1, 6).translate(0, -0.5, 0);

/** @param paint (hex) => a material of that colour */
export function makeCritters(paint) {
  const made = new Map(), mat = (c) => { if (!made.has(c)) made.set(c, paint(c)); return made.get(c); };
  const part = (to, geo, c, x, y, z, sx, sy, sz, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, 0, rz); to.add(m); return m; };
  const body = () => { const g = new THREE.Group(); g.userData.pass = true; return g; }; // (nothing here is walked into)
  const DARK = 0x241812;
  return {
    rabbit(fur = 0xb89a7a) {
      const g = body();
      part(g, ball, fur, 0, 0.2, 0, 0.16, 0.17, 0.25);
      part(g, ball, fur, 0, 0.36, 0.2, 0.11, 0.11, 0.13);
      const ears = [part(g, ball, fur, -0.05, 0.56, 0.17, 0.03, 0.13, 0.045, -0.2), part(g, ball, fur, 0.05, 0.56, 0.17, 0.03, 0.13, 0.045, -0.2)];
      part(g, ball, 0xf1e9dc, 0, 0.22, -0.24, 0.07, 0.07, 0.07);
      part(g, ball, DARK, -0.07, 0.39, 0.29, 0.018, 0.018, 0.018); part(g, ball, DARK, 0.07, 0.39, 0.29, 0.018, 0.018, 0.018);
      return { g, ears };
    },
    deer(small = false) {
      const g = body(), coat = small ? 0xb98556 : 0xa8754a, dark = 0x5a3d28, pale = 0xf1e4cf;
      part(g, ball, coat, 0, 1.0, 0, 0.3, 0.3, 0.62);
      for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]]) part(g, leg, dark, x, 0.82, z, 0.055, 0.84, 0.055);
      const neck = new THREE.Group(); neck.position.set(0, 1.12, 0.5); g.add(neck);
      part(neck, ball, coat, 0, 0.3, 0.12, 0.13, 0.36, 0.14, 0.5);
      part(neck, ball, coat, 0, 0.62, 0.34, 0.11, 0.12, 0.2);
      part(neck, ball, dark, 0, 0.6, 0.53, 0.035, 0.035, 0.035);
      part(neck, ball, coat, -0.13, 0.76, 0.26, 0.035, 0.1, 0.06, 0, 0.5); part(neck, ball, coat, 0.13, 0.76, 0.26, 0.035, 0.1, 0.06, 0, -0.5);
      if (!small) for (const s of [-1, 1]) { part(neck, leg, dark, s * 0.07, 1.1, 0.26, 0.018, 0.34, 0.018, 0, -s * 0.35); part(neck, leg, dark, s * 0.2, 1.05, 0.26, 0.014, 0.2, 0.014, 0, -s * 0.9); }
      part(g, ball, pale, 0, 1.1, -0.62, 0.08, 0.1, 0.06);
      if (small) for (let i = 0; i < 5; i++) part(g, ball, pale, Math.sin(i * 2.4) * 0.15, 1.23 + 0.03 * Math.cos(i * 5), Math.cos(i * 1.7) * 0.35, 0.03, 0.02, 0.03);
      g.scale.setScalar(small ? 0.62 : 1);
      return { g, neck };
    },
    squirrel(fur = 0xb5582e) {
      const g = body();
      part(g, ball, fur, 0, 0.14, 0, 0.08, 0.1, 0.13);
      part(g, ball, fur, 0, 0.26, 0.11, 0.06, 0.06, 0.07);
      const tail = part(g, ball, 0xc9703c, 0, 0.3, -0.16, 0.07, 0.19, 0.08, -0.35);
      part(g, cone, fur, -0.035, 0.34, 0.1, 0.02, 0.05, 0.02); part(g, cone, fur, 0.035, 0.34, 0.1, 0.02, 0.05, 0.02);
      part(g, ball, DARK, -0.04, 0.28, 0.165, 0.012, 0.012, 0.012); part(g, ball, DARK, 0.04, 0.28, 0.165, 0.012, 0.012, 0.012);
      return { g, tail };
    },
    mouse(fur = 0x9a8876) {
      const g = body();
      part(g, ball, fur, 0, 0.055, 0, 0.05, 0.05, 0.085);
      part(g, ball, fur, 0, 0.075, 0.085, 0.035, 0.035, 0.05);
      part(g, ball, 0xd9a9a0, -0.035, 0.115, 0.07, 0.022, 0.022, 0.008); part(g, ball, 0xd9a9a0, 0.035, 0.115, 0.07, 0.022, 0.022, 0.008);
      part(g, ball, DARK, 0, 0.07, 0.135, 0.009, 0.009, 0.009);
      const tail = part(g, leg, 0xd9a9a0, 0, 0.04, -0.07, 0.006, 0.16, 0.006, -1.45);
      return { g, tail };
    },
    owl(feather = 0x8a7358) {
      const g = body();
      part(g, ball, feather, 0, 0.3, 0, 0.19, 0.3, 0.17);
      const head = new THREE.Group(); head.position.y = 0.62; g.add(head);
      part(head, ball, 0x9c8566, 0, 0, 0, 0.19, 0.16, 0.16);
      for (const s of [-1, 1]) { part(head, ball, 0xffe9a8, s * 0.075, 0.02, 0.135, 0.05, 0.05, 0.02); part(head, ball, 0x1c130d, s * 0.075, 0.02, 0.152, 0.022, 0.022, 0.012); part(head, cone, feather, s * 0.12, 0.17, 0, 0.04, 0.1, 0.04); }
      part(head, cone, 0xd9a03c, 0, -0.03, 0.16, 0.025, 0.06, 0.025, Math.PI / 2);
      part(g, ball, 0xcbb793, 0, 0.26, 0.1, 0.13, 0.2, 0.09);
      return { g, head };
    },
  };
}
