// The Tree of Self, dressed for the Garden of Many Selves: the valley's great tree, with the fairy door between its
// roots, two lanterns on the path, worn stepping stones, violets round its feet and fireflies in its crown.
// Everything here is plain flat colour (the paint finish rounds it into strokes like the rest of the valley).
import * as THREE from '../../vendor/three/three.module.js';

const TAU = Math.PI * 2;

export function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.3, outer);
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// light added over the picture, leaving the frame's alpha (the paint finish and the inked lines read it) alone
export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const flat = (hex) => new THREE.MeshBasicMaterial({ color: hex });

/**
 * @param field   the valley's meadow (heightAt)
 * @param tree    [x, z] of the great tree
 * @param toward  [x, z] the door faces (the start of the walk)
 * @param girth   how far from the tree's middle its bark is at the door's height, metres
 * @param walk    how far from the tree the walk begins, metres (the stepping stones run that far)
 */
export function createTreeOfSelf(field, tree, toward, girth = 2.4, walk = 30) {
  const group = new THREE.Group();
  const [tx, tz] = tree;
  const face = Math.atan2(toward[0] - tx, toward[1] - tz); // yaw that looks from the tree to the start
  const dir = new THREE.Vector2(Math.sin(face), Math.cos(face));
  const ground = (x, z) => field.heightAt(x, z);
  const glow = glowTexture('rgba(255,248,220,1)', 'rgba(255,196,110,0.55)');
  const glows = [];
  const addGlow = (pos, size, color = 0xffd08a, strength = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, depthWrite: false, transparent: true, opacity: strength, ...ADD }));
    s.position.copy(pos);
    s.scale.setScalar(size);
    s.userData = { base: strength, size, seed: Math.random() * TAU };
    group.add(s);
    glows.push(s);
    return s;
  };

  // ---- roots: the great tree's foot spread wide, as it is painted, leaving the door clear ------------------------
  const bark = flat(0x463627);
  const barkHi = flat(0x5d4a35);
  for (let i = 0; i < 11; i++) {
    // (the two either side of the door rise highest, so it sits between them as in the painting)
    const a = face + 0.5 + (i / 10) * (TAU - 1.0) + Math.sin(i * 5.1) * 0.1;
    const big = Math.max(1, girth / 2.4), len = (4 + 2.6 * Math.abs(Math.sin(i * 2.3))) * big;
    const thick = (0.75 + 0.25 * Math.sin(i * 1.7) + (i === 0 || i === 10 ? 0.35 : 0)) * big;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, thick, len, 8), i % 2 ? bark : barkHi);
    // lying outward from the trunk and down into the ground
    const mid = girth * 0.62 + len * 0.42;
    const rx = tx + Math.sin(a) * mid;
    const rz = tz + Math.cos(a) * mid;
    root.position.set(rx, ground(rx, rz) + 0.18, rz);
    root.rotation.order = 'YXZ';
    root.rotation.y = a;
    root.rotation.x = Math.PI / 2 + 0.2;
    group.add(root);
  }

  // ---- the fairy door ------------------------------------------------------------------------------------------
  const door = new THREE.Group();
  // as tall as Lumina, with room over her head
  const W = 1.15;
  const H = 2.2;
  const arch = (w, h) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(-w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
    s.lineTo(w / 2, 0);
    s.lineTo(-w / 2, 0);
    return s;
  };
  // the frame: pale stone set into the bark
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(W + 0.36, H + 0.22), { depth: 0.7, bevelEnabled: false, curveSegments: 20 }), flat(0xb9ab92));
  frame.position.z = -0.66;
  // the light inside, where the door stands ajar
  const hall = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 448;
    const g = c.getContext('2d');
    g.fillStyle = '#2a1708'; g.fillRect(0, 0, 256, 448);
    let grad = g.createRadialGradient(128, 150, 0, 128, 150, 240);
    grad.addColorStop(0, '#fff0c4'); grad.addColorStop(0.16, '#ffcf7c'); grad.addColorStop(0.5, '#a8642a'); grad.addColorStop(1, 'rgba(42,23,8,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 448);
    // the floor's round of light, and the far doorways
    grad = g.createRadialGradient(128, 400, 0, 128, 400, 170);
    grad.addColorStop(0, 'rgba(255,214,140,.9)'); grad.addColorStop(1, 'rgba(120,70,30,0)');
    g.save(); g.scale(1, 0.32); g.fillStyle = grad; g.beginPath(); g.arc(128, 400 / 0.32, 170, 0, TAU); g.fill(); g.restore();
    [[46, '#c9b6ff'], [100, '#ffe9b0'], [156, '#bfe6c4'], [210, '#ffc6d6']].forEach(([x, col], i) => {
      const h0 = 46 + (i === 1 || i === 2 ? 8 : 0);
      g.fillStyle = '#5b4128'; g.beginPath(); g.moveTo(x - 17, 356); g.lineTo(x - 17, 356 - h0); g.arc(x, 356 - h0, 17, Math.PI, 0); g.lineTo(x + 17, 356); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(x - 12, 356); g.lineTo(x - 12, 356 - h0); g.arc(x, 356 - h0, 12, Math.PI, 0); g.lineTo(x + 12, 356); g.fill();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const insideGeo = new THREE.ShapeGeometry(arch(W, H), 18);
  { const p = insideGeo.attributes.position, uv = insideGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H); }
  const inside = new THREE.Mesh(insideGeo, new THREE.MeshBasicMaterial({ map: hall }));
  inside.position.z = 0.045;
  // the door itself, planks of warm wood, swung a little open on its left hinge
  const leaf = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(W, H), { depth: 0.06, bevelEnabled: false, curveSegments: 18 }), flat(0x7a4a2a));
  panel.position.x = W / 2;
  const planks = new THREE.Group();
  for (let i = 1; i < 4; i++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.018, H - 0.25), flat(0x4b2c1a));
    line.position.set(-W / 2 + (i * W) / 4 + W / 2, (H - 0.25) / 2 + 0.02, 0.065);
    planks.add(line);
  }
  const window_ = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), flat(0xffe3a0));
  window_.position.set(W / 2, H - 0.55, 0.066);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), flat(0xe9c983));
  knob.position.set(W * 0.85, H * 0.45, 0.09);
  leaf.add(panel, planks, window_, knob);
  leaf.position.set(-W / 2, 0, 0.06);
  leaf.rotation.y = -1.95; // thrown wide: the way in stands open
  door.add(frame, inside, leaf);
  // two stone steps up to it
  for (let i = 0; i < 2; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7 - i * 0.3, 0.16, 0.5), flat(i ? 0xaea38f : 0x9c927f));
    step.position.set(0, -0.04 + i * 0.13, 0.62 - i * 0.36);
    door.add(step);
  }
  // the opening grows with the tree: on the great trunk it is a gateway Lumina walks straight into
  const gate = Math.max(1, girth / 2.3);
  door.scale.setScalar(gate);
  for (const c of door.children) if (c.geometry?.type === 'BoxGeometry') { c.scale.y = 1.4 / gate; c.position.y = -0.02 + (c.position.y > 0 ? 0.1 / gate : 0); }
  const doorX = tx + dir.x * (girth + 0.05 * gate);
  const doorZ = tz + dir.y * (girth + 0.05 * gate);
  door.position.set(doorX, ground(doorX, doorZ) + 0.04, doorZ);
  door.rotation.y = face;
  group.add(door);
  const doorGlowAt = new THREE.Vector3(0, H * 0.45, 0.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(door.position);
  const doorGlow = addGlow(doorGlowAt.clone().sub(door.position).multiplyScalar(gate).add(door.position), 4.2 * gate, 0xffc36e, 0.6);

  // ---- the lanterns on the path ---------------------------------------------------------------------------------
  const side = new THREE.Vector2(dir.y, -dir.x);
  const lanterns = [];
  for (const s of [-1, 1]) {
    const lx = tx + dir.x * (girth + 3.4 + gate) + side.x * s * (1.2 + 0.75 * gate);
    const lz = tz + dir.y * (girth + 3.4 + gate) + side.y * s * (1.2 + 0.75 * gate);
    const ly = ground(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 8), flat(0x3b2a1d));
    post.position.set(lx, ly + 0.95, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), flat(0x3b2a1d));
    arm.position.set(lx - side.x * s * 0.18, ly + 1.86, lz - side.y * s * 0.18);
    arm.rotation.y = Math.atan2(side.x, side.y) + Math.PI / 2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), flat(0xffd98c));
    const hx = lx - side.x * s * 0.36;
    const hz = lz - side.y * s * 0.36;
    box.position.set(hx, ly + 1.66, hz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), flat(0x2e2219));
    roof.position.set(hx, ly + 1.86, hz);
    roof.rotation.y = Math.PI / 4;
    group.add(post, arm, box, roof);
    lanterns.push(addGlow(new THREE.Vector3(hx, ly + 1.66, hz), 1.7, 0xffc878, 0.9));
  }

  // ---- stepping stones from the start up to the door ------------------------------------------------------------
  const stoneMat = flat(0xc8bda6);
  for (let i = 0, n = Math.floor((walk - girth - 3) / 1.15); i < n; i++) {
    const d = girth + 1.6 + i * 1.15;
    const wob = Math.sin(i * 1.9) * 0.35;
    const sx = tx + dir.x * d + side.x * wob;
    const sz = tz + dir.y * d + side.y * wob;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42 + 0.08 * Math.sin(i * 3.1), 0.46, 0.08, 9), stoneMat);
    stone.position.set(sx, ground(sx, sz) + 0.07, sz);
    stone.rotation.y = i * 0.7;
    stone.scale.set(1.15, 1, 0.85);
    group.add(stone);
  }

  // ---- violets and white star-flowers round the roots ----------------------------------------------------------
  const bloom = new THREE.IcosahedronGeometry(0.05, 0);
  const violets = new THREE.InstancedMesh(bloom, flat(0xa77fd6), 260);
  const whites = new THREE.InstancedMesh(bloom, flat(0xf4efe2), 120);
  const m = new THREE.Matrix4();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const scatter = (mesh, count, near, far) => {
    for (let i = 0; i < count; i++) {
      // in clumps, kept off the stepping stones
      const a = rnd() * TAU;
      if (Math.abs(((a - face + Math.PI * 3) % TAU) - Math.PI) < 0.3) {
        i--;
        continue;
      }
      const r = near + (far - near) * Math.sqrt(rnd());
      const x = tx + Math.sin(a) * r + (rnd() - 0.5) * 0.4;
      const z = tz + Math.cos(a) * r + (rnd() - 0.5) * 0.4;
      const s = 0.7 + rnd() * 0.9;
      m.compose(new THREE.Vector3(x, ground(x, z) + 0.22 + rnd() * 0.18, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  };
  scatter(violets, 260, girth + 0.6, girth + 9);
  scatter(whites, 120, girth + 1, girth + 11);

  // ---- fireflies in the crown and over the roots -----------------------------------------------------------------
  const FLIES = 140;
  const flyPos = new Float32Array(FLIES * 3);
  const flyHome = [];
  for (let i = 0; i < FLIES; i++) {
    const a = rnd() * TAU;
    const r = girth + rnd() * 16;
    const y = ground(tx, tz) + 0.6 + rnd() * (i % 3 === 0 ? 18 : 4);
    flyHome.push([tx + Math.sin(a) * r, y, tz + Math.cos(a) * r, rnd() * TAU]);
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3).setUsage(THREE.DynamicDrawUsage));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ map: glow, color: 0xffe9a6, size: 0.55, sizeAttenuation: true, depthWrite: false, transparent: true, ...ADD }));
  flies.frustumCulled = false;
  group.add(flies);

  let clock = 0;
  return {
    group,
    /** Where the door stands and the way it faces, for the camera and the talk. */
    door: { x: doorX, z: doorZ, face, wide: W * gate },
    /** How far a point is from the tree's middle, metres. */
    distance: (x, z) => Math.hypot(x - tx, z - tz),
    /** `dusk` 0 by day to 1 at sunset: the lights grow as the light goes; `near` 0..1 how close the walker is. */
    update(dt, dusk = 0.5, near = 0) {
      clock += dt;
      for (const g of glows) {
        const flicker = 0.9 + 0.1 * Math.sin(clock * 7.3 + g.userData.seed) * Math.sin(clock * 3.1 + g.userData.seed * 2);
        g.material.opacity = g.userData.base * (0.45 + 0.55 * dusk) * flicker;
      }
      doorGlow.material.opacity *= 1 + near * 0.6;
      doorGlow.scale.setScalar(doorGlow.userData.size * (1 + near * 0.25));
      for (let i = 0; i < FLIES; i++) {
        const [hx, hy, hz, p] = flyHome[i];
        flyPos[i * 3] = hx + Math.sin(clock * 0.31 + p) * 0.9;
        flyPos[i * 3 + 1] = hy + Math.sin(clock * 0.53 + p * 2) * 0.45;
        flyPos[i * 3 + 2] = hz + Math.cos(clock * 0.27 + p) * 0.9;
      }
      flyGeo.attributes.position.needsUpdate = true;
      flies.material.opacity = (0.35 + 0.65 * dusk) * (0.75 + 0.25 * Math.sin(clock * 2));
    },
  };
}
