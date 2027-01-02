// The Star Fire: a heap of glowing shards in the middle of the mushroom ring, with small lights rising from it. It burns there as
// you walk past (main.js), and friends sit round it in gather.html?sky=lull, which is the Garden Party in a place of its own:
// the same seats, voices and notes (gather.js, ../together/fireside.js), with Lull round them instead of the campfire's glade.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, V } from '../places/kit.js';
import { createFigures, inLull } from './figures.js';
import { readLand, rules } from './land.js';
import { Picture } from './picture.js';
import { frameAt } from './me.js';
import { BY } from './places.js';

const TAU = Math.PI * 2, UP = V(0, 1, 0), STANDS = BY.fire.face, TURN = 0;
/** Puts the fire's light on the ground, the grass and the mushrooms round it. Before picture.load. */
export function lightFire(land) {
  const way = land.way(...STANDS), at = rules(V().copy(way).multiplyScalar(160 + land.heightAt(way) + 1.3)), far = 11, n = land.place.lamps.length, d = land.rows; land.place.lamps.push([...at, far, 5.4, 3.3, 2.5, 0]);
  for (let i = 0; i < land.count; i++) { const o = 24 * i, q = land.models[land.model[i]][3], r = Math.max(...q.map(Math.abs)) * Math.max(d[o + 8], d[o + 9], d[o + 10]); if (Math.hypot(d[o] - at[0], d[o + 1] - at[1], d[o + 2] - at[2]) - r > far) continue; for (let k = 16; k < 24; k++) if (d[o + k] < 0) { d[o + k] = n; break; } }
  return way;
}
const soft = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.25, 'rgba(255,255,255,.45)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
/** The fire itself, standing at 0, 0, 0. tick(t, more): more, 0 to 1, makes it leap. */
export function makeStarFire() {
  const object = new THREE.Group(), shards = [], r = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); }, c = new THREE.Color(), map = soft();
  for (let i = 0; i < 21; i++) {
    const tall = i < 3 ? 1.15 - i * 0.16 : 0.34 + r(i, 1) * 0.5, g = new THREE.OctahedronGeometry(1, 0), col = []; for (let f = 0; f < 8; f++) { c.set((i % 4 === 3 ? ['#f1ddff', '#dcb6ff', '#c696ff'] : ['#fffbea', '#ffeebb', '#ffd98c', '#ffc876'])[Math.floor(r(i, f + 3) * (i % 4 === 3 ? 3 : 4))]); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })), a = i * 2.4, d = i < 3 ? 0.13 * i : 0.18 + r(i, 9) * 0.34; m.scale.set(0.07 + tall * 0.075, tall * 0.56, 0.07 + tall * 0.075);
    m.position.set(Math.cos(a) * d, tall * 0.42, Math.sin(a) * d); m.rotation.set(Math.sin(a) * d * 0.9, r(i, 5) * 3, -Math.cos(a) * d * 0.9); object.add(m); shards.push({ m, tall, phase: r(i, 6) * TAU });
  }
  const stone = new THREE.MeshStandardMaterial({ color: '#4c4859', roughness: 0.95, flatShading: true }); for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + r(i, 2) * 0.05, 0), stone); m.position.set(Math.cos(a) * 0.85, 0.03, Math.sin(a) * 0.85); m.rotation.set(r(i, 3) * 3, r(i, 4) * 3, 0); m.scale.y = 0.72; object.add(m); }
  const halo = (size, color, k, y) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: k, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.position.y = y; object.add(s); return s; }, halos = [halo(2.9, '#ffcf7e', 0.75, 0.6), halo(6, '#b07cff', 0.24, 1)];
  const sparks = Array.from({ length: 34 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: i % 3 ? '#ffe3a0' : '#e2b8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); object.add(s); return { s, a: r(i, 1) * TAU, d: 0.1 + r(i, 2) * 0.5, off: r(i, 3), quick: 0.09 + r(i, 4) * 0.1, size: 0.07 + r(i, 5) * 0.1 }; });
  let at = 0, was = null;
  return { object, tick(t, more = 0) {
    const dt = was === null ? 0 : Math.min(0.1, Math.max(0, t - was)); was = t; at += dt * (1 + more * 2); const beat = calm ? 1 : 1 + 0.05 * Math.sin(t * 5.1) * Math.sin(t * 3.3) + more * 0.25;
    for (const s of shards) { s.m.scale.y = s.tall * 0.56 * (calm ? 1 : 1 + 0.07 * Math.sin(t * 2.3 + s.phase)) * (1 + more * 0.25); }
    halos[0].material.opacity = 0.75 * beat; halos[1].material.opacity = 0.24 * beat;
    for (const q of sparks) { const k = (q.off + (calm ? 0 : at * q.quick)) % 1, a = q.a + k * 2.2, d = q.d + k * 0.7; q.s.position.set(Math.cos(a) * d, 0.5 + k * 3.6, Math.sin(a) * d); q.s.scale.setScalar(q.size * (1 - k * 0.6)); q.s.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.95; }
  } };
}

/** What fireside.js asks for when its fire is this one: a renderer, a scene and a world, with Lull drawn under it all. */
export async function starPlace({ canvas, phone, lean }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
  const land = await readLand(), way = lightFire(land), middle = V(0, -160 - land.heightAt(way), 0), figures = createFigures({ canvas, gl, middle }), picture = new Picture(gl, lean ? 0 : phone ? 1 : 2), { renderer, scene, camera, lit } = figures; picture.still = calm; picture.size(64, 36); await picture.load(land); figures.begin(picture);
  const fire = makeStarFire(), lamp = new THREE.PointLight('#ffc07a', 2.4, 12, 1.8), turn = frameAt(way).invert().premultiply(new THREE.Quaternion().setFromAxisAngle(UP, Number(new URLSearchParams(location.search).get('turn') ?? TURN))); lamp.position.y = 1.2; scene.add(fire.object, lamp); inLull(fire.object);
  let t = 0, more = 0, last = 0;
  return {
    renderer, scene, camera, wear: inLull, picture, land, fit: () => picture.size(canvas.width, canvas.height),
    world: { lit: { ...lit, lamp: V(0, 1, 0), lampMost: 1.1 }, w: { before() {} }, company() {}, setView() {}, leap() { more = 1; }, update(dt) { t += dt; last = dt; more = Math.max(0, more - dt * 0.55); fire.tick(t, more); lamp.intensity = 2.4 * (calm ? 1 : 1 + 0.06 * Math.sin(t * 6.1) * Math.sin(t * 3.7)) * (1 + more * 0.4); } },
    finish: { async ready() { for (let i = 0; i < 60 && (i < 3 || picture.waits); i++) { this.render(); await new Promise((d) => setTimeout(d, 30)); } }, render() { const v = camera.view, W = v?.enabled ? v.fullWidth : 1, H = v?.enabled ? v.fullHeight : 1, shift = v?.enabled ? [(2 * v.offsetX) / W, (-2 * v.offsetY) / H] : [0, 0]; figures.feet = rules(V().copy(way).multiplyScalar(160 + land.heightAt(way))); const view = figures.view(turn, shift); picture.draw(last, view, figures.feet, figures.pass); lit.lampColor.set('#ffb877').multiplyScalar(0.5); } },
  };
}
