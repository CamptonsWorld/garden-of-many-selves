// Putting pieces on the ground: the meshes for one piece, and everything about it that moves.
import { casts, paint, TAU, THREE } from './build.js';

const haloMap = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,255,255,.62)'); f.addColorStop(0.18, 'rgba(255,255,255,.3)'); f.addColorStop(0.5, 'rgba(255,255,255,.08)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); t = new THREE.CanvasTexture(c); return t; }; })();
/** How strongly lamps bloom: less by day, full at night. den.js sets it. */
export const lampGlow = { value: 0.5 };
const haloPaint = new Map();
const haloOf = (c) => { if (!haloPaint.has(c)) haloPaint.set(c, new THREE.SpriteMaterial({ map: haloMap(), color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: lampGlow.value })); return haloPaint.get(c); };
export const setLampGlow = (v) => { lampGlow.value = v; for (const m of haloPaint.values()) m.opacity = v; };

const wave = (t, o, f = 1) => Math.sin(t * (o.speed ?? 1) * f + (o.phase ?? 0));
/** How each kind of moving part goes: (its group, its options, the time, where it rests). */
const GO = {
  spin: (g, o, t) => { g.rotation[o.axis ?? 'y'] = t * (o.speed ?? 1) + (o.phase ?? 0); },
  bob: (g, o, t, y) => { g.position.y = y + wave(t, o) * (o.amp ?? 0.05); },
  swing: (g, o, t) => { g.rotation[o.axis ?? 'x'] = wave(t, o) * (o.amp ?? 0.1); },
  sway: (g, o, t) => { g.rotation.y = (wave(t, o) + 0.4 * wave(t, o, 2.3)) * (o.amp ?? 0.4); },
  flap: (g, o, t) => { g.rotation.z = (o.side ?? 1) * (0.25 + 0.95 * Math.abs(Math.sin(t * (o.speed ?? 7) + (o.phase ?? 0)))); },
  orbit: (g, o, t, y, x, z) => { const a = t * (o.speed ?? 0.5) + (o.phase ?? 0); g.position.set(x + Math.cos(a) * o.r, y + Math.sin(a * 2.3) * 0.02, z + Math.sin(a) * o.r); g.rotation.y = -a; },
  flame: (g, o, t) => { const k = o.phase ?? 0; g.scale.set(1 + 0.12 * Math.sin(t * 9 + k), 1 + 0.2 * Math.sin(t * 7.3 + k * 2) + 0.1 * Math.sin(t * 17 + k), 1 + 0.12 * Math.cos(t * 8 + k)); g.rotation.z = 0.09 * Math.sin(t * 5 + k); },
  door: (g) => { g.rotation.y = -1.75 * (g.parent?.userData.open ?? 0); },   // (den.js says how far open it stands)
  rise: (g, o, t, y, x, z) => { const k = (t * 0.32 + (o.phase ?? 0)) % 1, w = o.wide ?? 0.04; g.position.set(x + Math.sin(k * 9 + (o.phase ?? 0) * TAU) * w, y + k * o.h, z + Math.cos(k * 7) * w); g.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI))); },
  drift: (g, o, t, y, x, z) => { const k = o.phase ?? 0; g.position.set(x + Math.sin(t * 0.7 + k) * o.r, y + Math.sin(t * 0.9 + k * 2) * o.r, z + Math.cos(t * 0.6 + k) * o.r); },
  flit: (g, o, t, y, x, z) => {
    const s = t * (o.speed ?? 0.6), k = o.phase ?? 0, f = (q) => [Math.sin(q + k) + 0.5 * Math.sin(q * 2.3 + k * 3), 0.5 * Math.sin(q * 1.7 + k * 2), Math.cos(q * 0.9 + k) + 0.5 * Math.cos(q * 2.1 + k)];
    const [a, b, c] = f(s), [d, , e] = f(s + 0.08);
    g.position.set(x + a * o.r, y + b * o.r, z + c * o.r); g.rotation.y = Math.atan2(d - a, e - c);
  },
  fall: (g, o, t, y, x, z) => { const k = (t * 0.7 + (o.phase ?? 0)) % 1; g.position.set(x + (o.dx ?? 0) * k, y - (o.drop ?? 1) * k * k, z + (o.dz ?? 0) * k); g.scale.setScalar(0.6 + 0.4 * Math.sin(k * Math.PI)); },
};
const mesh = ({ key, geo }) => { const m = new THREE.Mesh(geo, paint(key)); m.castShadow = casts(key); m.receiveShadow = !['glow', 'veil', 'glass', 'water'].includes(key); m.userData.key = key; return m; };

/** One piece, ready to stand somewhere. Its still parts come first; `userData.tick(t)` moves the rest. */
export function dress(shape) {
  const root = new THREE.Group(), going = [];
  const still = new THREE.Group(); still.name = 'still';
  const fill = (into, s, first) => {
    for (const p of s.parts) (first ? still : into).add(mesh(p));
    for (const { at, c, halo } of s.lights) if (halo) { const h = new THREE.Sprite(haloOf(c)); h.position.set(...at); h.scale.setScalar(halo * 1.7); h.raycast = () => {}; into.add(h); }
    for (const { kind, at, o, built } of s.moves) { const g = new THREE.Group(); g.position.set(...at); fill(g, built); into.add(g); going.push([GO[kind], g, o, at]); }
  };
  root.add(still); fill(root, shape, true);
  const tick = (t) => { for (const [go, g, o, at] of going) go(g, o, t, at[1], at[0], at[2]); };
  if (going.length) root.userData.tick = tick;
  tick(0.6);
  root.userData.lights = shape.lights;
  return root;
}
