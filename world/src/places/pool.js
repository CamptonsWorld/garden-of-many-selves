// Reflection Pool, after art/pool-room.webp and pool-path.webp. The rules it keeps: world/places/pool/design.md.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, ease, fbm, glow, lerp, rng, sheet, TAU, time, V } from './kit.js';
import { visit } from './visit.js';
import { keepsake, nice, writing } from './rites.js';
import { flowers, flowerName, moments } from './keep.js';

const LEVEL = -0.1, RX = 4.7, RZ = 3.5, SHELF = 40;
/** 1 at the water's edge, less inside. */
const shore = (x, z) => Math.hypot(x / RX, z / RZ) * (1 + 0.16 * (fbm(Math.atan2(z, x) * 1.3 + 8, 2.5) - 0.5) * 2);

async function build(w) {
  const { root, add, leaf } = w, sun = V(2.5, 3.2, -9);
  w.land({ paths: [[[0.5, 13], [-0.3, 10], [0.4, 7.4], [0.1, 5.2], [-0.35, 4]], [[0.3, -4.4], [0.8, -5.6], [1.6, -8]]], width: 0.62, clear: [[0.5, 6, 0.7], [0.7, -5.1, 0.6]], soil: '#5c4a3e', moss: '#5c6f34', deep: '#33472d', litter: '#7b5a3c', pathColor: '#6d5645', rise: 2.6,
    shape: (x, z, y) => { const e = shore(x, z), bank = Math.max(y, -0.03) + 0.04; return e < 1 ? lerp(-0.9, -0.14, ease((e - 0.35) / 0.6)) : lerp(-0.14, bank, ease((e - 1) / 0.14)); },
    tint: (x, z, d, c) => { const e = shore(x, z); if (e < 1.08) c.lerp(new THREE.Color('#2c3226'), ease((1.08 - e) * 6)); else if (d < 1.4) c.lerp(new THREE.Color('#5c6b30'), ease((fbm(x * 1.4 + 4, z * 1.4) - 0.4) * 5) * 0.7); } });
  const outline = new THREE.Shape(Array.from({ length: 90 }, (_, i) => { const a = (i / 90) * TAU, k = 1.14 / (shore(Math.cos(a) * RX, Math.sin(a) * RZ)); return new THREE.Vector2(Math.cos(a) * RX * k, -Math.sin(a) * RZ * k); }));
  const water = w.water(outline, { y: LEVEL, deep: '#0a2029', shallow: '#3c5a4c', mirror: 0.94, chop: calm ? 0.1 : 0.17, flow: [0.006, 0.004], tint: '#a3b4c4', amber: 1.3, murk: 0.3, res: 0.6 });

  // ---- stones ---------------------------------------------------------------------------------------------------------------
  for (const [x, z, a, b, n] of [[-0.85, 2.85, 0.34, 0.3, 1], [-0.4, 3.75, 0.36, 0.33, 2], [0.0, 4.5, 0.37, 0.34, 3], [0.15, 5.1, 0.36, 0.36, 4], [0.0, 5.75, 0.35, 0.33, 5], [0.25, 6.4, 0.34, 0.33, 6], [0.05, 7.05, 0.36, 0.33, 7], [0.4, 7.7, 0.34, 0.36, 8], [0.1, 8.35, 0.37, 0.34, 9], [-0.2, 9.0, 0.35, 0.34, 10], [-0.15, 9.7, 0.36, 0.35, 11], [-0.4, 10.4, 0.35, 0.35, 12]]) w.flags([x - 0.01, x, z - 0.01, z], () => true, { step: 1, size: [a, a * 1.02], seed: 60 + n, lift: Math.max(0, LEVEL + 0.05 - w.ground(x, z)) });
  // the flat sitting stone: a boulder with its top worn level
  const seat = add(sheet(48, 30, (u, v, q) => {
    const a = u * TAU, t = v, r = (t < 0.4 ? t / 0.4 : 1) * (1 + 0.16 * (fbm(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5) - 0.5) * 2) * (t > 0.4 ? 1 + 0.1 * Math.sin((t - 0.4) * 4) : 0.97), k = t > 0.4 ? (t - 0.4) / 0.6 : 0;
    q.set(Math.cos(a) * r * 0.95, 0.5 - k * 0.78 - 0.04 * ease((t - 0.28) / 0.16) + (fbm(Math.cos(a) * r * 2.5, Math.sin(a) * r * 2.5 + k * 3) - 0.5) * 0.09, Math.sin(a) * r * 0.6);
  }, (u, v) => [u * 2, v * 1.3]), w.mats.stone, { at: [2.15, 0, 4.25], turn: [0, -0.22, 0] });
  { const g = seat.geometry, p = g.attributes.position, n = g.attributes.normal, t = w.stoneTint('#c9bfb2', 0.2, 8), c = new Float32Array(p.count * 3), col = new THREE.Color(), q = V(), m = V(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i); t(q, m, col); const side = ease((0.42 - q.y) * 5) * ease((fbm(q.x * 3, q.y * 3, q.z * 3) - 0.38) * 6); col.lerp(new THREE.Color('#6f8236'), side * 0.8); col.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  for (const [x, z, s] of [[1.15, 5.15, 0.13], [1.32, 5.25, 0.11]]) add(new THREE.SphereGeometry(1, 20, 14), w.once('pebble', () => w.std({ color: '#a89c90', roughness: 0.75 })), { at: [x, w.ground(x, z) + s * 0.35, z], scale: [s, s * 0.55, s * 0.8], turn: [0, x * 9, 0] });
  w.rocks([[-2.5, 4.4, 0.5, 5], [4.5, 5.9, 0.7, 9], [-1.75, 5.7, 0.5, 12], [4.6, 2.4, 0.55, 14], [5.2, 0.6, 0.5, 17], [-5.2, 0.8, 0.5, 21], [-4.6, -2.2, 0.45, 25], [-1.8, -4.1, 0.45, 31], [2.6, -3.9, 0.5, 33], [4.9, -1.9, 0.4, 35], [2.3, 7.6, 0.7, 37], [-2.7, 8, 0.6, 41], [0.0, -4.0, 0.2, 43]]);
  // the far bank's little bench
  const b = w.group([1.5, w.ground(1.5, -5.4), -5.4], -0.16), st = { color: '#b9ae9c', moss: 0.7 };
  add(w.join([w.block(1.5, 0.12, 0.44, 3, st).translate(0, 0.47, 0), w.block(0.2, 0.46, 0.36, 4, st).translate(-0.52, 0.2, 0), w.block(0.2, 0.46, 0.36, 5, st).translate(0.52, 0.2, 0)]), w.mats.stone, { to: b });

  // ---- trees ------------------------------------------------------------------------------------------------------------------------
  const spring = leaf('spray', '#a9bb4c', { glow: 2.2 }), dim = leaf('spray', '#5f7350', { glow: 1.2 }), plum = leaf('spray', '#8a7490', { glow: 1.2 });
  w.oldTree(47, [[-3.9, -0.2, 4.4], [-3.75, 0.9, 4.25], [-3.2, 2.1, 3.7], [-2.2, 3.0, 2.9], [-0.6, 3.5, 2.2], [1.5, 3.7, 1.8]], [0.5, 0.4, 0.32, 0.2, 0.1, 0.03], { leaves: spring, size: 0.34, roots: 8, moss: 0.55, color: '#d9cfc4', limbs: [[0.34, [-1.3, 1.7, 0.3], 0.16], [0.56, [0.2, 0.5, -1.3], 0.07], [0.72, [0.9, -0.15, 0.9], 0.05]],
    clumps: [[-4.4, 4.3, 4.2, 1, 90], [-2.2, 3.7, 3, 0.8, 60], [-0.6, 3.75, 2.3, 0.75, 50], [1.0, 3.75, 1.9, 0.75, 46], [-0.4, 3.25, 2.9, 0.4, 22], [-1.9, 3.6, 1.7, 0.6, 36]] });
  const lamp = w.lantern([-2.35, 1.62, 2.75], { scale: 1.4, hang: 0.78, strength: 2.6, reach: 6 });
  for (const [x, z, s, n] of [[-3.1, -4.6, 0.9, 1], [-2.5, -5.2, 0.95, 2], [-0.7, -5.0, 0.9, 3], [2.9, -4.9, 1, 4], [3.4, -5.4, 1, 5], [5.1, -1.6, 1.05, 7], [5.6, -0.7, 1.05, 8], [-5.6, -1.6, 0.9, 10], [0.1, -7.4, 1, 11], [5.6, 4.6, 1, 13]]) w.tree('birch', x, z, { leaves: spring, scale: s, seed: n });
  w.woods({ seed: 41, count: 54, from: 6.4, to: 23, apart: 2, avoid: (x, z) => shore(x, z) < 1.3 || (z > 3 && Math.abs(x) < 4.4), mix: [['birch', spring, 5], ['oak', dim, 3], ['young', spring, 2], ['young', plum, 1]] });
  w.farWoods({ sky: ['#1f283a', '#4a4866', '#7c6270', '#2c3040'], layers: [['#4f5468', '#9a7a5e', '#3e4459'], ['#3d4a45', '#857a40', '#2f384a'], ['#2c3d28', '#667634', '#212833']], mist: '#3b4258', sun, sunColor: ['rgba(255,190,100,1)', 'rgba(214,128,66,.6)', 'rgba(90,70,90,0)'], sunSize: 400, birch: 0.45, seed: 8, flowers: ['#f2ead8', '#cbb0ee'] });
  w.mist([[-3, 0.35, -2.4, 6], [2, 0.3, -1.6, 6], [0, 0.8, -8, 11], [6, 0.8, -6, 7], [-7, 0.8, -4, 7]], '#a9a9c4', 0.13);
  w.rays([[2.2, 3.2, -6.2, 1, 0.34, -0.25, 8], [3.6, 3.2, -6.6, 0.7, 0.3, -0.3, 8], [1.1, 3.4, -7, 0.8, 0.28, -0.2, 8], [3.2, 2.8, -2.6, 0.8, 0.2, -0.28, 7], [-1.4, 3, -4.6, 0.9, 0.16, -0.2, 8]], '#ffc27c');

  // ---- what grows ------------------------------------------------------------------------------------------------------------------------
  const dry = (x, z) => shore(x, z) < 1.12;
  w.ferns([[-2.9, 5.5, 0.75], [-2.2, 6.2, 0.55], [-3.4, 3.3, 0.5], [3.3, 6.5, 0.8], [2.9, 7.4, 0.6], [-1.9, 7.4, 0.6], [-5, 2.4, 0.7], [4.9, 1.6, 0.6], [5.1, 3.3, 0.7], [-3.6, -4, 0.6], [3.9, -4.2, 0.6], [-1.6, -4.7, 0.5]], '#86a046');
  w.beds([[-1.5, 5.15, 'violet'], [-1.15, 4.6, 'white'], [-1.95, 4.75, 'white'], [1.0, 5.6, 'violet', { count: 8, spread: 0.2 }], [3.1, 5.2, 'violet', { count: 20, size: 0.09 }], [2.55, 5.6, 'violet'], [1.75, 6.3, 'white'], [-1.6, 6.6, 'violet'], [-0.85, 6.9, 'white'], [1.4, 7.5, 'violet'], [-3.6, -3.7, 'lilac'], [-2.6, -4.2, 'white'], [-1, -4.3, 'lilac'], [2.2, -4.5, 'white'], [3.4, -4, 'lilac'], [4.4, -3.2, 'white'], [5, 2.4, 'lilac'], [-4.9, 1.9, 'violet'], [4.4, -1.9, 'violet'], [-5, -1.4, 'white'], [0.2, -6.2, 'lilac'], [2.9, -6.1, 'white', { count: 24, spread: 0.9 }], [-3.6, -6, 'white', { count: 24, spread: 0.9 }], [5.6, -4, 'lilac', { count: 26, spread: 0.9 }]], '#7d9444');
  w.grass({ count: 10000, reach: 11.5, from: 2.8, color: '#76904a', gap: 0.5, size: [0.08, 0.2], avoid: dry });
  const maple = leaf('ivy', '#c8742c', { sway: 0.001, glow: 0.4 });
  w.fallen(51, 70, (r) => { const x = r.in(-4.2, 0.4), z = r.in(-1.8, 3.1); return shore(x, z) < 0.96 && r() < 1.1 - (x + 4.2) / 4.6 ? [x, LEVEL + 0.012, z] : null; }, maple, [0.07, 0.14], ['#ffffff', '#ffce8a', '#e08a6a']);
  w.fallen(52, 130, (r) => { const x = r.in(-2.6, 2.4), z = r.in(4.2, 12.5); return shore(x, z) > 1.15 ? [x, undefined, z] : null; }, maple, [0.06, 0.12], ['#ffffff', '#c9a58a', '#a5785c']);

  w.sunlight({ from: [6.4, 5.4, -5.6], color: '#ffb46e', strength: 5.6, reach: 8.5, at: [0, 0, 1], leaves: 0.7, open: 0.54 });
  w.soft({ sky: '#959ac8', earth: '#4a4038', strength: 1.35, fill: '#f0dccf', fillStrength: 1.6, from: [2, 5, 8] });
  // maple leaves come down on the water, a few at a time
  w.petals([-5.5, LEVEL + 0.02, -4], [4.5, 4.4, 8], ['#c8742c', '#e29a3e', '#b9552a', '#b7b34a'], { count: 64, size: 0.085, long: 1, light: '#ffdcae', shade: '#7d7690' });
  w.butterflies([[-1.4, 0.7, 4.9], [2.9, 0.7, 5.6], [-4.7, 0.8, 1.8]], ['#f4e2b4', '#b9a2ec', '#e8a24c'], { size: 0.075 });
  w.dust([[-4, 0.1, -3], [4, 2.2, 5]], { count: 90, color: '#ffd58c', size: 0.024, reach: 0.4 });

  // ---- one light on the water for each moment already kept ------------------------------------------------------------------------------------
  const lights = [], shape = w.once('cup', () => { const g = []; for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) { const a = ((i + ring * 0.5) / 8) * TAU, s = ring ? 0.8 : 1; g.push(sheet(4, 5, (u, v, q) => { const x = (u - 0.5) * 0.075 * Math.sin(Math.PI * (0.15 + v * 0.8)) * s, l = (0.02 + v * 0.085) * s, y = v * v * (ring ? 0.07 : 0.035) + 0.008; q.set(Math.cos(a) * l - Math.sin(a) * x, y, Math.sin(a) * l + Math.cos(a) * x); })); } return w.join(g); });
  const cup = w.once('cupMat', () => w.std({ color: '#f6dfe8', side: THREE.DoubleSide, emissive: '#e8a06a', emissiveIntensity: 0.55, roughness: 0.6 })), ball = new THREE.SphereGeometry(0.2, 8, 6), none = new THREE.MeshBasicMaterial({ visible: false });
  try {
  const portrait = await new THREE.TextureLoader().loadAsync(new URL('../../../art/mira-bank.webp', import.meta.url).href);
  portrait.colorSpace = THREE.SRGBColorSpace;
  const mira = new THREE.Sprite(new THREE.SpriteMaterial({map:portrait,alphaTest:0.1,toneMapped:false}));
  mira.scale.set(1.14,1.28,1);
  mira.position.set(-2.1,0.52,2.5);
  mira.userData.picture = 'art/mira-bank.webp';
  root.add(mira);
  } catch { /* The guardian’s labelled interaction stays available even if the sprite fails. */ }
  const lotus = w.group([0,LEVEL,1.64],0);
  add(shape,cup,{to:lotus,scale:3.6,cast:false});
  lotus.add(glow(V(0,0.18,0),0.72,'#ffd982',0.65));
  const colors=['#ffcfe6','#e0bbff','#ffbda6','#fff5c9','#c6eaff'].map(color=>w.std({color,side:THREE.DoubleSide,emissive:color,emissiveIntensity:0.25}));
  function float(m, i, fresh) {
    const r = rng(i * 13 + 5), a = i * 2.4 + 0.6, d = Math.sqrt((i + 0.6) / 20), x = i===0 ? 0.88 : Math.cos(a) * d * 2.7 - 0.1, z = i===0 ? 1.1 : Math.sin(a) * d * 1.6 + 0.2, g = w.group([x, LEVEL, z], r() * 6), halo = glow(V(0, 0.07, 0), 0.5, '#ffc277', 0.6);
    const code = [...String(m.id)].reduce((n,c)=>n+c.charCodeAt(0),0);
    add(shape, colors[code%colors.length], { to: g, scale: 1.6+(code%4)*0.11, cast: false });
    g.add(halo, new THREE.Mesh(ball, none));
    lights.push({ m, g, halo, x, z, born: fresh ? time.value : -9, p: r() * 9 });
    if (fresh) water.ripple(x, z, 1.4);
  }
  function sync(fresh=false){
    for(const l of lights){l.g.removeFromParent();l.halo.material.dispose()}
    lights.length=0;
    moments().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,SHELF).forEach((m,i)=>float(m,i,fresh&&i===0));
  }
  sync();
  const plane = new THREE.Plane(V(0, 1, 0), -LEVEL), hit = V();
  let picked = null, next = 2, show = null;
  return {
    lights, water, lamp,
    pick(m) { picked = m; },
    /** A new moment: its flower comes up on the water. */
    rise() { sync(true); },
    sync,
    onpick(f) { show = f; },
    flowerTap(ray) {
      const hits=ray.intersectObjects(lights.map(q=>q.g.children.find(c=>c.geometry===ball)),false);
      if(!hits.length)return false;
      const m=lights.find(q=>q.g===hits[0].object.parent).m;
      window.PoolBlooms.review(m,()=>{ sync(); show?.(null); });
      return true;
    },
    tap(ray, ctx) {
      if(ctx.state==='panel' && show && this.flowerTap(ray))return;
      if (ray.ray.intersectPlane(plane, hit) && shore(hit.x, hit.z) < 0.98) water.ripple(hit.x, hit.z, 0.8);
    },
    get picked() { return picked; },
    update(dt) {
      const t = time.value;
      for (const l of lights) {
        const k = calm ? 1 : ease((t - l.born) / 3), on = picked === l.m ? 1 : 0;
        l.g.scale.setScalar(0.2 + 0.8 * k);
        l.g.position.set(l.x + Math.sin(t * 0.11 + l.p) * 0.06, LEVEL - 0.004 + Math.sin(t * 0.8 + l.p) * 0.004 - (1 - k) * 0.05, l.z + Math.cos(t * 0.09 + l.p) * 0.06);
        l.halo.material.opacity = (0.42 + 0.14 * Math.sin(t * 1.1 + l.p) + on * 0.45) * k;
        l.halo.scale.setScalar(0.5 + on * 0.35);
      }
      // now and then something touches the water
      if (!calm && t > next) { const r = rng(Math.floor(t * 100) + 3); water.ripple(r.in(-3, 3), r.in(-1.6, 2), 0.35); next = t + r.in(4, 9); }
    },
  };
}

const KINDS = ['Other experience', 'Rest', 'Meditation', 'Dream reflection', 'Card reading', 'Breathwork', 'Yoga / qigong'];
visit({
  id: 'pool', name: 'Reflection Pool', short: 'the pool', painted: '../explore.html#pool', sit: 'Sit by the water', hello: 'Still water shows what’s already in you. Sit a moment, then write what rises.',
  lines: ['Walking down to the water', 'Waiting for the water to settle'], background: '#3f475c', fog: ['#424a60', 0.03], exposure: 1.12, finish: { warmth: 0.06, saturation: 1.12 }, build,
  lumina: { at: [3.55, null, -2.95], toward: [0.6, 6], sun: [2.5, 3.2, -9], sunColor: '#ffb980', sky: '#8d90ac', lamp: [2.5, 1.9, -1.2], lampColor: '#ffcf9a', lampStrength: 2.4 },
  roam: { from: [0.1, 9], face: [0.1, 0], at: [0, 1.2], reach: 8.2, level: -0.24 },
  views: {
    far: { at: [0.2, 1.8, 12.6], to: [0, 0.6, 0], wide: 62 }, path: { at: [0.1, 1.65, 10.2], to: [0.1, 0.55, 0], wide: 64 },
    seat: { at: [0.25, 1.42, 6.9], to: [0.25, 0.28, 0], wide: 70 }, water: { at: [0.1, 1.35, 4.6], to: [0, -0.1, 0.6], wide: 66 }, lights: { at: [0, 1.75, 4.3], to: [0, -0.1, 0.5], wide: 62 }, violets: { at: [2.5, 0.95, 6.75], to: [2.95, 0.22, 5.1], wide: 56 },
  },
  spots: ({ world, h, button, link, row, choices, close }) => [
    { id: 'water', label: 'Lotus', hint: 'Leave a reflection', at: [0, -0.32, 2.55], hit: [0, -0.15, 0], size: [8, 0.1, 5.4], aura: 1.5, view: 'water', title: 'Keep a moment',
      open(body) {
        let kind = KINDS[0];
        body.append(h('p', 'What would you like to remember?'), choices('What kind of moment', KINDS.map((k) => [k, k]), (k) => (kind = k), kind));
        writing(body, { kind: () => kind, label: 'Optional reflection', kept: () => world.rise(), saveLabel: 'Leave a reflection on this device', note: 'Only entries you choose to keep are stored, in this browser. Local browser storage is not encrypted; do not save sensitive material on shared devices.' });
      } },
    { id: 'lights', label: 'Flowers on the water', hint: 'Revisit what you kept', at: [1.65, 0.89, 0.2], hit: [1.35, 0, 0.2], size: [0.01, 0.01, 0.01], foot: [-0.8, 2.85], near: 0.6, aura: 1.2, view: 'lights', title: 'Your saved journey',
      open(body) {
        const list = h('ul.kept'), all = moments(), more = button('Show more', () => { n += 12; fill(); }, 'quiet');
        let n = 12;
        const fill = () => { list.replaceChildren(...all.slice(0, n).map((m) => { const li = h('li', { tabindex: '-1' }, h('time', { datetime: m.date }, nice(m.date)), h('b', m.title), m.note ? h('p', m.note) : null); li.append(button('Review reflection',()=>window.PoolBlooms.review(m,()=>{world.sync();close()}),'quiet')); li.onpointerenter = () => world.pick(world.lights.find((l) => l.m.id === m.id)?.m); li.m = m; return li; })); more.hidden = all.length <= n; };
        const show = (m) => { if (!m) { close(); return; } world.pick(m); n = Math.max(n, all.findIndex((x) => x.id === m.id) + 1); fill(); [...list.children].find((li) => li.m.id === m.id)?.scrollIntoView({ block: 'nearest' }); for (const li of list.children) li.style.borderColor = li.m.id === m.id ? 'var(--gold-hi)' : ''; };
        body.append(all.length ? h('p.soft', 'Each flower on the water is a moment you kept. Choose one to find it here.') : h('p', 'Nothing is floating yet. When you keep a moment, its flower comes up on the water.'), list, row(more, button('See everything you have kept', () => window.GardenGuide?.open('all'), 'quiet'), link('Open the full pool page', '../explore.html?from=pool#pool')));
        fill();
        if (world.picked) show(world.picked);
        world.onpick(show);
        return () => { world.pick(null); world.onpick(null); };
      } },
    { id:'mira',label:'Mira',hint:'Meet the Pool guardian',at:[-2.1,1.53,2.5],hit:[-2.1,0.52,2.5],size:[1,1.27,0.45],foot:[-2.1,3.5],href:'../mira.html?from=3d' },
    { id: 'violets', label: 'Violets by the stone', hint: 'Press a flower', at: [2.95, 0.22, 5.35], hit: [2.95, 0.2, 5.3], size: [0.9, 0.4, 0.8], aura: 1.1, color: '#cdb0ff', view: 'violets', title: 'A flower for a reflection',
      open(body) {
        keepsake(body, { flower: 'wild-violet', kind: 'reflection', say: ['Some moments are worth pressing between the pages.'] });
        const kept = flowers().slice(0, 4);
        if (kept.length) body.append(h('p.soft', `Lately in your Herbarium: ${kept.map((f) => f.title || flowerName(f.flower)).join(', ')}.`));
      } },
  ],
});
