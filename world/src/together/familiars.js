// Familiars: small spirit creatures of light that keep beside their person. Each is drawn once into a canvas (a side
// view facing right, in its own colour, glowing), shown as a sprite that bobs, follows a little behind, faces the way
// it goes and sheds a few motes. Kinds come from the character sheet (window.GardenCharacter.FAMILIARS); a kind it
// doesn't know by name is a wisp. The nine the Garden has sculpted (../places/familiar.js) come as themselves, in the look their
// person gave them, and trot or fly along.
import * as THREE from '../../vendor/three/three.module.js';
import { FAMILIAR_KINDS, unpackStyle } from '../places/familiar-kinds.js';

const SIZE = 256;
// Each drawing is in a 100 x 100 box, facing right, standing on y = 88.
const DRAW = {
  fox(g) { // pointed ears, long snout, a brush of a tail
    g.moveTo(14, 58); g.bezierCurveTo(4, 40, 10, 26, 22, 30); g.bezierCurveTo(16, 40, 22, 50, 34, 52);
    g.bezierCurveTo(44, 46, 58, 46, 66, 50); g.lineTo(70, 34); g.lineTo(76, 44); g.lineTo(80, 33); g.lineTo(84, 46);
    g.bezierCurveTo(90, 48, 96, 52, 97, 55); g.bezierCurveTo(92, 58, 86, 58, 82, 59); g.bezierCurveTo(76, 64, 72, 68, 70, 72);
    g.lineTo(71, 88); g.lineTo(66, 88); g.lineTo(63, 74); g.bezierCurveTo(54, 76, 46, 76, 40, 74); g.lineTo(38, 88); g.lineTo(33, 88);
    g.lineTo(32, 72); g.bezierCurveTo(26, 68, 20, 64, 14, 58); g.closePath();
  },
  cat(g) {
    g.moveTo(20, 86); g.bezierCurveTo(10, 84, 6, 70, 12, 60); g.bezierCurveTo(16, 54, 20, 60, 18, 66); g.bezierCurveTo(16, 74, 22, 78, 28, 76);
    g.bezierCurveTo(30, 62, 40, 52, 56, 52); g.bezierCurveTo(62, 46, 66, 40, 68, 36); g.lineTo(70, 24); g.lineTo(77, 33); g.lineTo(84, 32); g.lineTo(88, 22);
    g.lineTo(90, 36); g.bezierCurveTo(94, 44, 92, 52, 84, 54); g.bezierCurveTo(78, 56, 74, 60, 72, 66); g.lineTo(73, 88); g.lineTo(67, 88); g.lineTo(64, 74);
    g.bezierCurveTo(54, 78, 44, 78, 38, 76); g.lineTo(36, 88); g.lineTo(30, 88); g.closePath();
  },
  wolf(g) {
    g.moveTo(10, 56); g.bezierCurveTo(14, 48, 22, 46, 30, 48); g.bezierCurveTo(44, 42, 58, 42, 66, 44); g.lineTo(70, 28); g.lineTo(76, 38); g.lineTo(80, 28);
    g.lineTo(83, 42); g.bezierCurveTo(90, 44, 98, 48, 98, 53); g.bezierCurveTo(92, 56, 86, 56, 82, 57); g.bezierCurveTo(76, 62, 72, 66, 71, 70);
    g.lineTo(72, 88); g.lineTo(66, 88); g.lineTo(63, 72); g.bezierCurveTo(54, 74, 44, 74, 38, 72); g.lineTo(37, 88); g.lineTo(31, 88); g.lineTo(30, 68);
    g.bezierCurveTo(22, 66, 14, 64, 10, 56); g.closePath();
  },
  hare(g) {
    g.moveTo(22, 86); g.bezierCurveTo(14, 84, 12, 72, 18, 64); g.bezierCurveTo(24, 52, 40, 48, 54, 52); g.bezierCurveTo(60, 50, 64, 46, 66, 42);
    g.bezierCurveTo(62, 26, 62, 10, 68, 8); g.bezierCurveTo(72, 14, 72, 30, 71, 40); g.bezierCurveTo(74, 28, 80, 14, 84, 16); g.bezierCurveTo(86, 24, 80, 36, 76, 44);
    g.bezierCurveTo(84, 46, 90, 52, 88, 58); g.bezierCurveTo(82, 62, 74, 62, 70, 64); g.bezierCurveTo(66, 72, 64, 80, 70, 86); g.lineTo(70, 88);
    g.lineTo(40, 88); g.bezierCurveTo(34, 88, 28, 88, 22, 86); g.closePath(); g.moveTo(18, 66); g.arc(14, 64, 6, 0, Math.PI * 2);
  },
  deer(g) {
    g.moveTo(24, 50); g.bezierCurveTo(36, 44, 56, 44, 66, 46); g.bezierCurveTo(68, 38, 70, 30, 72, 26); g.bezierCurveTo(74, 22, 80, 22, 84, 26);
    g.lineTo(92, 30); g.lineTo(90, 34); g.lineTo(82, 34); g.bezierCurveTo(78, 40, 74, 48, 72, 52); g.lineTo(72, 88); g.lineTo(68, 88); g.lineTo(66, 62);
    g.lineTo(62, 88); g.lineTo(58, 88); g.lineTo(58, 60); g.bezierCurveTo(46, 62, 38, 62, 32, 60); g.lineTo(30, 88); g.lineTo(26, 88); g.lineTo(26, 62);
    g.lineTo(22, 88); g.lineTo(18, 88); g.lineTo(20, 58); g.bezierCurveTo(16, 54, 18, 50, 24, 50); g.closePath();
    // antlers
    for (const s of [0, 1]) { const x = 74 + s * 6; g.moveTo(x, 26); g.lineTo(x - 4, 12); g.lineTo(x - 9, 6); g.moveTo(x - 4, 14); g.lineTo(x + 2, 6); g.moveTo(x - 2, 20); g.lineTo(x - 10, 16); }
  },
  owl(g) {
    g.moveTo(50, 90); g.bezierCurveTo(26, 90, 22, 66, 26, 48); g.bezierCurveTo(28, 36, 30, 26, 32, 18); g.lineTo(40, 28); g.bezierCurveTo(46, 26, 54, 26, 60, 28);
    g.lineTo(68, 18); g.bezierCurveTo(70, 26, 72, 36, 74, 48); g.bezierCurveTo(78, 66, 74, 90, 50, 90); g.closePath();
    g.moveTo(43, 44); g.arc(41, 44, 7, 0, Math.PI * 2); g.moveTo(66, 44); g.arc(59, 44, 7, 0, Math.PI * 2);
  },
  raven(g) {
    g.moveTo(8, 62); g.lineTo(26, 56); g.bezierCurveTo(36, 46, 52, 42, 64, 44); g.bezierCurveTo(70, 36, 80, 34, 86, 38); g.lineTo(98, 40); g.lineTo(88, 46);
    g.bezierCurveTo(84, 56, 76, 64, 62, 68); g.lineTo(60, 80); g.lineTo(64, 88); g.lineTo(56, 88); g.lineTo(54, 70); g.bezierCurveTo(42, 70, 32, 68, 24, 64);
    g.lineTo(8, 70); g.closePath();
  },
  moth(g) {
    g.moveTo(50, 50); g.bezierCurveTo(36, 22, 10, 20, 8, 36); g.bezierCurveTo(6, 52, 30, 56, 46, 54); g.bezierCurveTo(28, 62, 20, 80, 32, 84);
    g.bezierCurveTo(42, 86, 48, 70, 50, 58); g.bezierCurveTo(52, 70, 58, 86, 68, 84); g.bezierCurveTo(80, 80, 72, 62, 54, 54);
    g.bezierCurveTo(70, 56, 94, 52, 92, 36); g.bezierCurveTo(90, 20, 64, 22, 50, 50); g.closePath();
    g.moveTo(49, 40); g.bezierCurveTo(44, 30, 40, 24, 36, 20); g.moveTo(51, 40); g.bezierCurveTo(56, 30, 60, 24, 64, 20);
  },
  butterfly(g) {
    g.moveTo(50, 52); g.bezierCurveTo(40, 18, 6, 10, 8, 32); g.bezierCurveTo(10, 46, 30, 50, 44, 54); g.bezierCurveTo(22, 58, 16, 80, 30, 84);
    g.bezierCurveTo(42, 86, 48, 70, 50, 58); g.bezierCurveTo(52, 70, 58, 86, 70, 84); g.bezierCurveTo(84, 80, 78, 58, 56, 54);
    g.bezierCurveTo(70, 50, 90, 46, 92, 32); g.bezierCurveTo(94, 10, 60, 18, 50, 52); g.closePath();
  },
  toad(g) {
    g.moveTo(14, 82); g.bezierCurveTo(14, 64, 30, 56, 48, 56); g.bezierCurveTo(56, 48, 66, 46, 72, 50); g.bezierCurveTo(80, 50, 90, 58, 90, 70);
    g.bezierCurveTo(90, 78, 84, 82, 78, 82); g.lineTo(86, 88); g.lineTo(60, 88); g.lineTo(62, 82); g.lineTo(36, 84); g.lineTo(42, 88); g.lineTo(16, 88); g.closePath();
    g.moveTo(74, 54); g.arc(70, 54, 4, 0, Math.PI * 2);
  },
  hedgehog(g) {
    g.moveTo(14, 84); g.lineTo(10, 74); g.lineTo(16, 70); g.lineTo(12, 60); g.lineTo(20, 58); g.lineTo(18, 48); g.lineTo(28, 48); g.lineTo(28, 38); g.lineTo(38, 42);
    g.lineTo(42, 32); g.lineTo(50, 40); g.lineTo(58, 32); g.lineTo(62, 42); g.lineTo(70, 38); g.lineTo(70, 48); g.bezierCurveTo(80, 52, 90, 62, 94, 72);
    g.bezierCurveTo(88, 76, 82, 78, 76, 80); g.lineTo(76, 88); g.lineTo(68, 88); g.lineTo(66, 84); g.lineTo(32, 86); g.lineTo(30, 88); g.lineTo(22, 88); g.closePath();
  },
  snake(g) {
    g.moveTo(6, 82); g.bezierCurveTo(20, 66, 34, 92, 48, 80); g.bezierCurveTo(60, 70, 52, 56, 64, 48); g.bezierCurveTo(72, 42, 84, 40, 92, 44);
    g.bezierCurveTo(96, 48, 94, 54, 86, 54); g.bezierCurveTo(78, 54, 72, 56, 70, 62); g.bezierCurveTo(64, 76, 62, 92, 46, 90); g.bezierCurveTo(32, 90, 22, 80, 8, 88); g.closePath();
  },
  dragon(g) {
    g.moveTo(6, 70); g.bezierCurveTo(16, 60, 26, 58, 34, 60); g.bezierCurveTo(32, 40, 40, 20, 52, 14); g.bezierCurveTo(50, 28, 56, 40, 60, 46);
    g.bezierCurveTo(66, 40, 72, 34, 78, 32); g.lineTo(80, 24); g.lineTo(84, 32); g.bezierCurveTo(90, 34, 96, 38, 96, 42); g.lineTo(84, 44);
    g.bezierCurveTo(78, 52, 74, 60, 70, 66); g.lineTo(72, 88); g.lineTo(66, 88); g.lineTo(62, 72); g.lineTo(44, 72); g.lineTo(42, 88); g.lineTo(36, 88);
    g.lineTo(36, 70); g.bezierCurveTo(24, 70, 14, 76, 6, 70); g.closePath();
  },
  bear(g) {
    g.moveTo(14, 70); g.bezierCurveTo(14, 50, 30, 40, 50, 40); g.bezierCurveTo(60, 40, 66, 42, 70, 44); g.bezierCurveTo(72, 36, 78, 34, 82, 38);
    g.bezierCurveTo(88, 40, 94, 48, 94, 54); g.bezierCurveTo(90, 58, 84, 58, 80, 58); g.bezierCurveTo(78, 64, 76, 70, 76, 74); g.lineTo(78, 88); g.lineTo(66, 88);
    g.lineTo(64, 76); g.lineTo(36, 76); g.lineTo(34, 88); g.lineTo(22, 88); g.lineTo(20, 80); g.bezierCurveTo(16, 78, 14, 74, 14, 70); g.closePath();
  },
  wisp(g) {
    g.moveTo(66, 50); g.arc(50, 50, 16, 0, Math.PI * 2); g.moveTo(36, 58); g.bezierCurveTo(26, 70, 18, 72, 8, 70); g.bezierCurveTo(20, 66, 28, 58, 34, 50); g.closePath();
  },
};
const ALIAS = [[/fox/, 'fox'], [/cat|lynx|kitten|panther/, 'cat'], [/wolf|dog|hound|pup|coyote/, 'wolf'], [/hare|rabbit|bunny/, 'hare'], [/deer|stag|doe|fawn|elk/, 'deer'],
  [/owl/, 'owl'], [/raven|crow|bird|robin|wren|sparrow|magpie|jay|finch|dove|hawk|falcon|heron/, 'raven'], [/moth/, 'moth'], [/butterfl/, 'butterfly'],
  [/toad|frog/, 'toad'], [/hedgehog/, 'hedgehog'], [/snake|serpent|adder/, 'snake'], [/dragon|wyrm/, 'dragon'], [/bear/, 'bear']];
const FLIERS = new Set(['owl', 'raven', 'moth', 'butterfly', 'wisp', 'dragon']);
/** The drawing for a kind (an id from the character sheet, or words like "a silver fox"). */
export function shapeFor(kind = '', name = '') {
  const k = String(kind).toLowerCase(), n = String(name).toLowerCase();
  if (DRAW[k]) return k;
  for (const [re, s] of ALIAS) if (re.test(k) || re.test(n)) return s;
  return 'wisp';
}

const cache = new Map();
/** A canvas texture of a familiar, glowing in its colour. */
export function familiarTexture(kind, color = '#ffd27a') {
  const key = kind + color;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d'), s = SIZE / 100 * 0.78, o = SIZE * 0.11;
  const col = new THREE.Color(color), hi = col.clone().lerp(new THREE.Color('#fffbe8'), 0.6), deep = col.clone().multiplyScalar(0.55);
  const path = new Path2D(), pen = { moveTo: (x, y) => path.moveTo(x * s + o, y * s + o), lineTo: (x, y) => path.lineTo(x * s + o, y * s + o),
    bezierCurveTo: (a, b, c2, d, e, f) => path.bezierCurveTo(a * s + o, b * s + o, c2 * s + o, d * s + o, e * s + o, f * s + o),
    arc: (x, y, r, a, b) => { path.moveTo((x + r) * s + o, y * s + o); path.arc(x * s + o, y * s + o, r * s, a, b); }, closePath: () => path.closePath() };
  (DRAW[kind] || DRAW.wisp)(pen);
  // the halo
  const halo = g.createRadialGradient(SIZE / 2, SIZE * 0.55, 4, SIZE / 2, SIZE * 0.55, SIZE * 0.5);
  halo.addColorStop(0, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},.34)`); halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.fillRect(0, 0, SIZE, SIZE);
  // the body of light
  const fill = g.createLinearGradient(0, SIZE * 0.15, 0, SIZE * 0.85);
  fill.addColorStop(0, '#' + hi.getHexString()); fill.addColorStop(0.55, '#' + col.getHexString()); fill.addColorStop(1, '#' + deep.getHexString());
  g.save(); g.shadowColor = '#' + col.getHexString(); g.shadowBlur = 26; g.globalAlpha = 0.92; g.fillStyle = fill; g.fill(path, 'evenodd'); g.restore();
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,250,228,.9)'; g.lineWidth = 2.2; g.stroke(path);
  // a bright eye
  g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(SIZE * 0.72, SIZE * 0.42, 2.4, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** A familiar to keep beside someone: call update(dt, where, facing) each frame with the person's feet. */
export function createFamiliar(fam, { flat = false, world = null, wear = null } = {}) {
  if (FAMILIAR_KINDS.includes(fam?.kind)) return sculpted(fam, flat, world, wear);
  const kind = shapeFor(fam?.kind, fam?.name), color = /^#[0-9a-f]{6}$/i.test(fam?.color || '') ? fam.color : '#ffd27a';
  const flies = FLIERS.has(kind), size = flies ? 0.42 : kind === 'deer' || kind === 'bear' || kind === 'wolf' ? 0.62 : 0.5;
  const mat = new THREE.SpriteMaterial({ map: familiarTexture(kind, color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  sprite.center.set(0.5, 0.12);
  sprite.renderOrder = 3;
  // motes it sheds
  const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  const N = 14, pos = new Float32Array(N * 3), life = new Float32Array(N);
  motes.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  motes.frustumCulled = false;
  const group = new THREE.Group();
  group.add(sprite, motes);
  const at = new THREE.Vector3(), want = new THREE.Vector3(), side = new THREE.Vector3();
  let clock = Math.random() * 10, facing = 1, placed = false, next = 0;
  return {
    group, kind,
    update(dt, feet, yaw, moving) {
      clock += dt;
      // a little behind and to the left of the person, closer when they stop
      side.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.55);
      want.set(feet.x - Math.sin(yaw) * (moving ? 0.7 : 0.35), feet.y, feet.z - Math.cos(yaw) * (moving ? 0.7 : 0.35)).add(side);
      if (!placed) { at.copy(want); placed = true; }
      const before = at.x * Math.cos(yaw) - at.z * Math.sin(yaw);
      at.lerp(want, 1 - Math.exp(-dt * (moving ? 3.2 : 1.4)));
      const lift = flies ? 1.25 + 0.12 * Math.sin(clock * 2.1) : 0.02 + 0.03 * Math.abs(Math.sin(clock * (moving ? 7 : 1.6)));
      sprite.position.set(at.x, at.y + lift, at.z);
      // faces the way it goes across the screen
      const across = at.x * Math.cos(yaw) - at.z * Math.sin(yaw) - before;
      if (Math.abs(across) > 0.002) facing = across > 0 ? -1 : 1;
      const flap = flies ? 0.82 + 0.18 * Math.abs(Math.sin(clock * (kind === 'owl' || kind === 'dragon' ? 4 : 11))) : 1;
      sprite.scale.set(size * facing * flap, size * (flies ? 1 : 1 + 0.02 * Math.sin(clock * 2)), 1);
      mat.opacity = 0.82 + 0.13 * Math.sin(clock * 1.7);
      // motes
      next -= dt;
      for (let i = 0; i < N; i++) {
        life[i] -= dt;
        if (life[i] <= 0 && next <= 0) { life[i] = 1.4 + Math.random(); next = 0.12; pos[i * 3] = sprite.position.x + (Math.random() - 0.5) * 0.2; pos[i * 3 + 1] = sprite.position.y + size * 0.4 * Math.random(); pos[i * 3 + 2] = sprite.position.z + (Math.random() - 0.5) * 0.2; }
        else if (life[i] > 0) pos[i * 3 + 1] += dt * 0.18;
        else pos[i * 3 + 1] = -999;
      }
      motes.geometry.attributes.position.needsUpdate = true;
    },
    /** The ground itself turned (a planet): everything of its moves along. */
    carry(move) { move(at); for (let i = 0; i < N; i++) { move(want.fromArray(pos, i * 3)); want.toArray(pos, i * 3); } },
    dispose() { mat.dispose(); motes.geometry.dispose(); motes.material.dispose(); },
  };
}

/** One of the nine, beside a friend: it waits until they are a little ahead, then trots after; the winged ones fly when they fly. */
function sculpted(fam, flat, world, wear) {
  const group = new THREE.Group(), at = new THREE.Vector3(), want = new THREE.Vector3(), wings = ['butterfly', 'owl', 'dragon'].includes(fam.kind);
  let it = null, gone = false, placed = false, pace = 0, facing = 0;
  import('../places/familiar.js').then(({ makeFamiliar }) => {
    if (gone) return;
    it = makeFamiliar(fam.kind, { style: unpackStyle(fam.style), flat, fine: 0.5 });
    it.object.scale.setScalar(1.2);
    group.add(it.object);
    if (wear) it.ready.then(() => { if (!gone) wear(it.object); });
  }).catch((e) => console.warn('[together] familiar', e));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    group, kind: fam.kind,
    call() { it?.call(); },
    update(dt, feet, yaw, moving, up = false) {
      want.set(feet.x - Math.sin(yaw) * 0.25 + Math.cos(yaw) * 0.85, feet.y, feet.z - Math.cos(yaw) * 0.25 - Math.sin(yaw) * 0.85);
      if (!placed) { at.copy(want); facing = yaw; placed = true; }
      const dx = want.x - at.x, dz = want.z - at.z, far = Math.hypot(dx, dz);
      if (far > 12) { at.x = want.x; at.z = want.z; }
      pace += ((far > (pace > 0.05 ? 0.12 : 0.5) ? Math.min(far * 2.6, up ? 30 : 6.5) : 0) - pace) * Math.min(1, dt * 6);
      const step = Math.min(far, pace * dt);
      if (far > 1e-3 && pace > 0.02) { at.x += (dx / far) * step; at.z += (dz / far) * step; facing += wrap(Math.atan2(dx, dz) - facing) * Math.min(1, dt * 9); }
      else facing += wrap(Math.atan2(feet.x - at.x, feet.z - at.z) - facing) * Math.min(1, dt * 3);
      at.y += (feet.y + (up ? 0.55 : 0) - at.y) * Math.min(1, dt * (up ? 3 : 10));
      group.position.copy(at); if (world?.tilt) world.tilt(at, facing, group.quaternion); else group.rotation.y = facing;
      // (one without wings waits below while its person is in the air)
      group.visible = wings || !up;
      it?.update(dt, THREE.MathUtils.clamp(wrap(Math.atan2(feet.x - at.x, feet.z - at.z) - facing), -0.9, 0.9), { pace: dt > 0 ? step / dt : 0, up: up && wings });
    },
    /** The ground itself turned (a planet): it moves along. */
    carry(move) { move(at); },
    dispose() { gone = true; it?.dispose(); },
  };
}
