// A fox asleep in a curl, its tail over its nose. It breathes; with reduced motion it only sleeps.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, mergeGeometries, rng, strokes, taperTube, time, tinted, V } from './kit.js';

const coat = () => canvasTexture(256, 256, (g, W, H) => {
  const r = rng(63); g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, W, H);
  strokes(g, W, H, r, 900, ['#ffffff', '#a8a8a8', '#e9e9e9', '#8f8f8f'], { len: [8, 26], wide: [1, 3], angle: 1.5, spread: 0.5, alpha: [0.12, 0.4] });
}, { repeat: [2, 2] });

const RED = new THREE.Color('#cf8748'), DEEP = new THREE.Color('#9c5c30'), CREAM = new THREE.Color('#f6e4cc'), DARK = new THREE.Color('#2f1d18');
/** Fur: rust above, cream below, with its own small unevenness. */
const fur = (extra) => (p, n, c) => { c.copy(RED).lerp(DEEP, clamp(0.25 + 0.75 * (fbm(p.x * 9, p.y * 9, p.z * 9) - 0.35))).lerp(CREAM, ease(clamp(-n.y * 0.9 - 0.05)) * 0.7); extra?.(p, c); };
const ball = (x, y, z, sx, sy, sz, turn = [0, 0, 0]) => { const g = new THREE.SphereGeometry(1, 22, 16); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(sx, sy, sz))); return g.toNonIndexed(); };
const horn = (x, y, z, r, h, turn) => { const g = new THREE.ConeGeometry(r, h, 14, 4).translate(0, h / 2, 0); g.scale(1, 1, 0.55); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))); return g.toNonIndexed(); };

/** `w` is a place's workshop. The fox lies about 0.6 m across, its face towards +z. */
export function sleepingFox(w, at, yaw = 0, { scale = 1, to } = {}) {
  const fox = w.group(at, yaw, to), ring = (a, r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r * 0.86);
  fox.scale.setScalar(scale);
  // the back in a curl, from the shoulders round to the haunch
  const back = Array.from({ length: 7 }, (_, i) => ring(-0.9 - i * 0.62, 0.145, 0.105 + 0.02 * Math.sin((i / 6) * Math.PI)));
  const body = tinted(mergeGeometries([taperTube(back, [0.055, 0.1, 0.112, 0.108, 0.118, 0.12, 0.06], { seg: 34, round: 20, bump: 0.08, seed: 4, uvLen: 3 }).toNonIndexed(), ball(0.1, 0.1, -0.02, 0.12, 0.115, 0.13)]), fur());
  // the brush, laid forward over the paws, with its pale end
  const brush = Array.from({ length: 7 }, (_, i) => ring(1.75 - i * 0.44, 0.222 + 0.012 * Math.sin(i), 0.062)), tip = brush[6].clone();
  const tail = tinted(taperTube(brush, [0.03, 0.06, 0.074, 0.078, 0.07, 0.05, 0.008], { seg: 32, round: 18, bump: 0.16, seed: 9, uvLen: 3 }).toNonIndexed(), fur((p, c) => c.lerp(CREAM, ease(clamp((0.21 - p.distanceTo(tip)) / 0.1)))));
  // the head, resting: cheeks, muzzle, ears
  const head = mergeGeometries([ball(-0.085, 0.125, 0.115, 0.078, 0.066, 0.076), ball(-0.052, 0.103, 0.176, 0.036, 0.031, 0.06, [0.3, 0.45, 0]), ball(-0.12, 0.1, 0.13, 0.046, 0.04, 0.05), ball(-0.045, 0.1, 0.12, 0.046, 0.04, 0.05)]);
  const face = tinted(head, fur((p, c) => c.lerp(CREAM, ease(clamp((0.115 - p.y) / 0.03 + (p.z - 0.17) * 5)) * 0.95)));
  const ears = tinted(mergeGeometries([horn(-0.132, 0.165, 0.092, 0.034, 0.085, [-0.35, -0.2, 0.34]), horn(-0.052, 0.172, 0.082, 0.034, 0.085, [-0.35, 0.3, -0.22])]), fur((p, c) => c.lerp(DARK, ease(clamp((p.y - 0.205) / 0.03)))));
  const skin = w.once('foxfur', () => w.std({ map: coat(), vertexColors: true, roughness: 1 })), ink = w.once('foxink', () => w.std({ color: '#2a1a16', roughness: 0.5 }));
  w.add(w.join([body, tail, face, ears].map((g) => (g.index ? g.toNonIndexed() : g))), skin, { to: fox });
  // a nose, and two closed eyes
  const lid = (x, y, z, k) => taperTube([V(x - 0.016, y + 0.003, z - 0.005 * k), V(x, y - 0.005, z + 0.003), V(x + 0.016, y + 0.003, z - 0.008 * k)], () => 0.0026, { seg: 8, round: 6 }).toNonIndexed();
  w.add(w.join([ball(-0.029, 0.104, 0.231, 0.011, 0.009, 0.01), lid(-0.115, 0.137, 0.186, 1), lid(-0.05, 0.141, 0.187, -1)]), ink, { to: fox, cast: false });
  if (!calm) w.each(() => { const k = Math.sin(time.value * 1.5); fox.scale.set(scale * (1 + k * 0.006), scale * (1 + k * 0.022), scale * (1 + k * 0.006)); });
  return fox;
}
