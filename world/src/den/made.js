// What the visitor has made on the site, living in their den. Nothing here is bought or placed for them to earn: a flower
// pressed in the Herbarium stands in the bed, a moment left in the pool is a light on the water, a dream hangs in the
// dream tree. It is read from this browser each time and never leaves it (a den link carries none of it: state.js).
//
//   madeThings()                  what there is of each kind: [{ id, name, count, line, more: [words, link] }]
//   buildMade(id)                 { object, marks: [{ at, r, title, note, when, svg, href }], solid, top }
import { Build, mix, pale, TAU, THREE, V } from './build.js';
import { dress } from './stage.js';
import { canvasTexture } from '../places/kit.js';
import { flowerArt, flowerName, flowers, moments, quests } from '../places/keep.js';
import { beenTo, days, dreams, friends, planted, starNotes } from './kept.js';
export { madeName, madeStamp, madeThings } from './kept.js';

const when = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d ?? '')), t = m && String(d).length === 10 ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(d); return d && !isNaN(t) ? t.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };

// ---- small paints ------------------------------------------------------------------------------------------------------------
const faces = new Map();
/** One of the site's flower drawings as a card that turns to the eye. */
function face(id) {
  if (!faces.has(id)) {
    const t = canvasTexture(160, 160, () => {}), m = new THREE.SpriteMaterial({ map: t, alphaTest: 0.2, transparent: true, fog: true });
    faces.set(id, m);
    const svg = new DOMParser().parseFromString(flowerArt(id) || '<i></i>', 'text/html').querySelector('svg');
    if (svg) {
      const [, , w, h] = (svg.getAttribute('viewBox') || '0 0 96 96').split(/[\s,]+/).map(Number), k = 160 / Math.max(w, h);
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', w * k); svg.setAttribute('height', h * k);
      const img = new Image();
      img.onload = () => { t.image.getContext('2d').drawImage(img, (160 - w * k) / 2, 160 - h * k, w * k, h * k); t.needsUpdate = true; dispatchEvent(new CustomEvent('den-draw')); };
      img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    }
  }
  return faces.get(id);
}
/** How bright the hour is on them (they are drawings, so they are not lit). */
export const lightFaces = (c) => { for (const m of faces.values()) m.color.copy(c); };
function words(text, w, h, { size = 44, ink = '#4a2f1a' } = {}) {
  const t = canvasTexture(512, Math.round((512 * h) / w), (g, W, H) => { g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = size; do { g.font = `600 ${s}px "EB Garamond", Georgia, serif`; s -= 2; } while (g.measureText(text).width > W * 0.88 && s > 14); g.fillText(text, W / 2, H / 2 + 2); });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
}
const clip = (s, n = 400) => (typeof s === 'string' ? s.trim().slice(0, n) : '');

// ---- each of them ----------------------------------------------------------------------------------------------------------------
const MAKE = {
  flowers(b, group, marks) {
    const all = flowers().slice(0, 42), n = all.length, wide = Math.min(3.6, 1.1 + n * 0.12), deep = Math.min(1.5, 0.8 + n * 0.025);
    b.add('plain', new THREE.SphereGeometry(1, 34, 8, 0, TAU, 0, Math.PI / 2), '#5a4030', [0, -0.02, 0], null, [wide / 2 + 0.12, 0.1, deep / 2 + 0.12], { vary: 0.35, foot: false });
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; b.rock(i + 3, b.r.in(0.08, 0.13), '#b3a898', [Math.cos(a) * (wide / 2 + 0.14), 0, Math.sin(a) * (deep / 2 + 0.14)], 0.3, 0.8); }
    all.forEach((f, i) => {
      const rows = n > 14 ? 3 : n > 5 ? 2 : 1, row = i % rows, per = Math.ceil(n / rows), k = Math.floor(i / rows), x = (per < 2 ? 0 : (k / (per - 1) - 0.5) * wide * 0.84) + (row % 2) * 0.08, z = (rows < 2 ? 0 : (row / (rows - 1) - 0.5) * deep * 0.62), h = 0.4 + (rows - 1 - row) * 0.1 + b.r.in(-0.04, 0.05);
      b.tuft([x, 0.03, z], 0.2, '#6f8f3c', { n: 2, wide: 0.9 });
      b.tube('plain', [[x, 0.02, z], [x + 0.01, h * 0.55, z], [x, h, z]], [0.012, 0.008], '#5d7a34', { seg: 4, round: 5 });
      const s = new THREE.Sprite(face(f.flower)); s.center.set(0.5, 0.42); s.position.set(x, h, z); s.scale.setScalar(0.4); s.userData.flower = true; group.add(s);
      marks.push({ at: [x, h, z], r: 0.2, title: flowerName(f.flower), line: clip(f.title, 90), note: clip(f.note), when: when(f.date), svg: flowerArt(f.flower) });
    });
    return { solid: 0 };
  },
  moments(b, group, marks) {
    const all = moments().slice(0, 44), R = Math.min(1.55, 0.95 + all.length * 0.02);
    b.pool(R, '#3d7f9a', 0.06);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; b.rock(i + 9, b.r.in(0.15, 0.22), mix('#a89e92', '#7a7168', b.r() * 0.5), [Math.cos(a) * (R + 0.08), 0, Math.sin(a) * (R + 0.08)], 0.4, 0.75); }
    for (let i = 0; i < 9; i++) { const a = b.r() * TAU, d = R * b.r.in(0.5, 0.86); b.add('plain', new THREE.CircleGeometry(b.r.in(0.1, 0.17), 16, 0.3, TAU - 0.6).rotateX(-Math.PI / 2), '#6f9a4a', [Math.cos(a) * d, 0.075, Math.sin(a) * d], [0, b.r() * 6, 0], 1, { foot: false }); }
    for (let i = 0; i < 10; i++) { const a = b.r.in(3.4, 5.6); b.tuft([Math.cos(a) * (R + 0.2), 0, Math.sin(a) * (R + 0.2)], b.r.in(0.4, 0.75), '#7f9a3e', { n: 1, wide: 0.5 }); }
    all.forEach((m, i) => { const a = i * 2.4, d = R * 0.86 * Math.sqrt((i + 0.5) / all.length), x = Math.cos(a) * d, z = Math.sin(a) * d, c = ['#ffe2a0', '#bfe0ff', '#f7c9dc', '#c9f0d0'][i % 4]; b.move('bob', [x, 0.13, z], { amp: 0.018, speed: 1 + (i % 5) * 0.16, phase: i }, (k) => { k.ball('glow', 0.048, c, [0, 0, 0], 1, 9); k.bloom('bloom8', [0, -0.045, 0], 0.2, pale(c, 0.5), [0, 1, 0]); k.light([0, 0, 0], c, 0, 0, 0.24); }); marks.push({ at: [x, 0.14, z], r: 0.13, title: clip(m.title, 90), note: clip(m.note), when: when(m.date) }); });
    if (all.length) b.light([0, 0.4, 0], '#ffe2b0', 1.1, 3.8, 0);
    return { solid: R * 0.92 };
  },
  dreams(b, group, marks) {
    const all = dreams().slice(0, 30);
    b.tree(53, { height: 3.3, girth: 0.17, crown: 1.7, limbs: 8, cards: 210, size: 0.4, lean: 0.7, from: 0.36 }, '#c9bfd0', '#b9b4e0');
    all.forEach((d, i) => { const a = i * 2.4, r = 0.55 + 1.1 * Math.sqrt((i + 0.5) / Math.max(8, all.length)), x = Math.cos(a) * r, z = Math.sin(a) * r, y = 1.3 + (i % 4) * 0.22, c = ['#e6dcff', '#fff0c0', '#cfe8ff'][i % 3]; b.move('swing', [x, y + 0.7, z], { amp: 0.05, speed: 0.8 + (i % 4) * 0.12, phase: i, axis: i % 2 ? 'x' : 'z' }, (k) => { k.rod('metal', 0.0025, 0.62, '#b9a070', [0, -0.62, 0], null, 0.0025, 4); k.star('glow', 0.085, c, [0, -0.7, 0], [0, i, 0], 0.03); k.light([0, -0.7, 0], c, 0, 0, 0.3); }); marks.push({ at: [x, y, z], r: 0.17, title: 'A dream', note: clip(d.dream), when: when(d.date) }); });
    if (all.length) b.light([0, 1.7, 0.4], '#d9d0ff', 1.6, 5, 0);
    return { solid: 0.3 };
  },
  days(b, group, marks) {
    const all = days().slice(0, 40);
    all.forEach((d, i) => {
      // the newest lies in the middle and the older ones wind out from it
      const t = i * 0.82 + 0.4, r = i ? 0.24 + 0.092 * t : 0, x = Math.cos(t) * r, z = Math.sin(t) * r, dawn = d.ritual === 'dawn', o = b.r() * TAU;
      b.add('stone', new THREE.CylinderGeometry(0.125, 0.14, 0.07, 9), dawn ? '#d9c8a4' : '#8f94a8', [x, 0.02, z], [0, o, 0], [1, 1, b.r.in(0.86, 1)], { foot: false });
      if (dawn) { b.disc('metal', 0, 0.042, '#f0b84a', 0.0575, [x, z], 18); for (let j = 0; j < 8; j++) { const h = (j / 8) * TAU; b.board(0.011, 0.004, 0.026, '#f0b84a', [x + Math.sin(h) * 0.066, 0.057, z + Math.cos(h) * 0.066], [0, h, 0], 'metal'); } } else { const s = new THREE.Shape(); s.absarc(0, 0, 0.066, 0.7, 5.3, false); s.absarc(0.027, 0.004, 0.052, 5.1, 0.95, true); b.add('metal', new THREE.ShapeGeometry(s, 14).rotateX(-Math.PI / 2), '#e8eefb', [x, 0.058, z], [0, o, 0], 1, { foot: false }); }
      const line = [clip(d.mood, 60) && `Feeling ${clip(d.mood, 60).toLowerCase()}`, clip(d.practice, 90)].filter(Boolean).join('. ');
      marks.push({ at: [x, 0.05, z], r: 0.15, title: dawn ? 'Dawn' : 'Dusk', line, note: clip(d.notes), when: when(d.date) });
    });
    for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.2, r = 0.4 + 0.092 * (all.length * 0.82); b.tuft([Math.cos(a) * r, 0, Math.sin(a) * r], 0.14, '#7f9a3e', { n: 2 }); }
    return { solid: 0, flat: true };
  },
  plots(b, group, marks) {
    const all = planted(), beds = all.filter((x) => !x.kept).slice(0, 3), kept = all.filter((x) => x.kept).slice(0, 8);
    const grow = (x, z, type, stage, s = 1) => {
      const c = { violet: '#9d78cf', calendula: '#f08a3c', fern: '#a9c7b4' }[type] ?? '#9d78cf', P = (px, py, pz) => [x + px * s, 0.2 + py * s, z + pz * s];
      if (stage === 0) { b.ball('plain', 0.05 * s, '#c9a876', P(0, 0.02, 0), [1, 0.8, 1.4], 8); return; }
      if (stage === 1) { b.tube('plain', [P(0, 0, 0), P(0.01, 0.1, 0), P(0, 0.16, 0)], 0.011 * s, '#8fae4a', { seg: 5, round: 6 }); for (const q of [-1, 1]) b.add('plain', new THREE.SphereGeometry(0.05 * s, 9, 6), '#9cc055', P(q * 0.045, 0.18, 0), [0, 0, q * 0.6], [1.2, 0.3, 0.7], { foot: false }); return; }
      if (type === 'fern') { b.fronds(P(0, 0, 0), (stage === 3 ? 0.52 : 0.3) * s, stage === 3 ? 14 : 8, c, { up: 0.75 }); return; }
      b.fronds(P(0, 0, 0), 0.22 * s, 9, '#7f9a3e', { key: 'ivy', wide: 0.6, up: 0.6 }); b.puff(P(0, 0.1, 0), 0.13 * s, 14, '#7f9a3e', { size: 0.13 * s });
      if (stage === 3) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.17 * Math.sqrt(i / 9) * s, h = b.r.in(0.26, 0.38) * s, t = [x + Math.cos(a) * d, 0.2 + h, z + Math.sin(a) * d]; b.tube('plain', [P(0, 0.05, 0), t], 0.006, '#6f8f3c', { seg: 3, round: 4 }); b.bloom(type === 'violet' ? 'bloom5' : 'full', t, 0.14 * s, c, [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4 + 0.4]); }
    };
    const bed = [0, 1, 2].map((i) => [-0.78 + i * 0.78, i === 1 ? -0.12 : 0.06]);
    bed.forEach(([x, z], i) => { b.lathe('wood', [[0.32, 0], [0.34, 0.2], [0.29, 0.2]], '#9a6c42', [x, 0, z], null, 1, 22, 0); b.ring('metal', 0.345, 0.012, '#5a4a3a', [x, 0.07, z], [Math.PI / 2, 0, 0]); b.disc('plain', 0, 0.31, '#4e3626', 0.185, [x, z], 24); const p = beds[i]; if (p) { grow(x, z, p.type, p.stage); marks.push({ at: [x, 0.38, z], r: 0.3, title: clip(p.name, 160), line: ['A seed, resting', 'A first sprout', 'New leaves', 'In bloom'][p.stage] ?? '' }); } });
    if (kept.length) { b.lathe('thatch', [[0.2, 0], [0.28, 0.2], [0.25, 0.2]], '#b8864e', [0, 0, 0.62], null, 1, 20, 0); b.tube('thatch', Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return [Math.cos(t) * 0.27, 0.19 + Math.sin(t) * 0.26, 0.62]; }), 0.015, '#a5703a', { seg: 18, round: 6 }); kept.forEach((p, i) => { const a = i * 2.4, d = 0.17 * Math.sqrt((i + 0.4) / 8), x = Math.cos(a) * d, z = 0.62 + Math.sin(a) * d; grow(x, z, p.type, 3, 0.62); marks.push({ at: [x, 0.36, z], r: 0.11, title: clip(p.name, 160), line: 'Bloomed, and kept in your basket' }); }); }
    return { solid: 0.9 };
  },
  quests(b, group, marks) {
    const all = quests().slice(0, 12), w = 1.5, h = 0.98, few = all.length < 5, big = few ? 1.5 : 1;
    for (const s of [-1, 1]) { b.rod('wood', 0.045, 1.72, '#7a5638', [s * (w / 2 + 0.03), 0, 0]); b.ball('wood', 0.065, '#7a5638', [s * (w / 2 + 0.03), 1.74, 0], 1, 9); }
    for (let i = 0; i < 5; i++) b.board(w, h / 5 - 0.008, 0.04, mix('#b98a5c', '#8a6038', b.r() * 0.5), [0, 0.68 + (i * h) / 5, 0]);
    for (const s of [-1, 1]) b.board(w + 0.34, 0.035, 0.34, '#8f5a3a', [0, 1.8, s * 0.13], [s * 0.55, 0, 0]);
    b.puff([-w / 2, 1.8, 0.05], 0.16, 14, '#7f9a3e', { size: 0.15, key: 'ivy' });
    all.forEach((q, i) => {
      // (a few papers are pinned up large; many share the board)
      const x = few ? (i - (all.length - 1) / 2) * (all.length > 3 ? 0.36 : 0.46) : -0.54 + (i % 4) * 0.36 + b.r.in(-0.02, 0.02), y = few ? 1.18 + b.r.in(-0.05, 0.05) : 1.44 - Math.floor(i / 4) * 0.31, t = b.r.in(-0.09, 0.09), done = q.status === 'done', k = few && all.length < 4 ? big : 1;
      b.board(0.27 * k, 0.25 * k * (few ? 1.25 : 1), 0.006, q.kind === 'Note' ? '#dfeadd' : '#fbf1d8', [x, y, 0.028], [0, 0, t], 'plain');
      for (let j = 0; j < 3; j++) b.board((0.18 - (j === 2 ? 0.07 : 0)) * k, 0.008 * k, 0.002, '#b09a78', [x - (j === 2 ? 0.035 * k : 0), y + (0.035 - j * 0.045) * k, 0.033], [0, 0, t], 'plain');
      b.ball('metal', 0.014 * k, '#c8523f', [x, y + 0.1 * k * (few ? 1.2 : 1), 0.038], 1, 6); if (done) b.star('metal', 0.055 * k, '#e8b84e', [x + 0.09 * k, y - 0.075 * k, 0.04], [0, 0, t], 0.012);
      marks.push({ at: [x, y, 0.04], r: 0.14 * k, title: clip(q.title, 100), line: q.kind === 'Note' ? 'A note' : done ? 'Finished' : 'Still going, in its own time', note: clip(q.note), when: when(q.completed || q.updated || q.created) });
    });
    return { solid: 0.5 };
  },
  stars(b, group, marks) {
    const all = starNotes().slice(0, 26);
    b.lathe('stone', [[0.24, 0], [0.22, 0.06], [0.08, 0.14], [0.07, 0.62], [0.2, 0.76], [0.36, 0.82], [0.35, 0.86], [0.2, 0.8], [0, 0.78]], '#b9b2c4', null, null, 1, 26, 3); b.pool(0.31, '#26386e', 0.83); for (let i = 0; i < 9; i++) b.ball('glow', 0.008, '#fff6d8', [Math.cos(i * 2.4) * 0.08 * Math.sqrt(i), 0.838, Math.sin(i * 2.4) * 0.08 * Math.sqrt(i)], 1, 4);
    all.forEach((s, i) => { const a = i * 2.4, u = (i + 0.5) / Math.max(9, all.length), r = 0.85 * Math.sin(u * 1.9 + 0.35), x = Math.cos(a) * r, z = Math.sin(a) * r, y = 2.35 - u * 1.05, c = i % 3 ? '#fff0b8' : '#cfe0ff'; b.move('drift', [x, y, z], { r: 0.03, phase: i }, (k) => { k.star('glow', 0.075, c, [0, 0, 0], [0.2, i, 0], 0.03, i % 2 ? 5 : 4); k.light([0, 0, 0], c, 0, 0, 0.34); }); marks.push({ at: [x, y, z], r: 0.14, title: 'A note to the stars', note: clip(s.text), when: when(s.date) }); });
    if (all.length) b.light([0, 1.5, 0], '#dfe4ff', 1.3, 4.5, 0);
    return { solid: 0.32 };
  },
  places(b, group, marks) {
    const all = beenTo().slice(0, 16), high = Math.max(1.5, 0.85 + all.length * 0.175);
    b.rod('wood', 0.055, high + 0.2, '#7a5638', [0, 0, 0], null, 0.045); b.ball('metal', 0.07, '#d8a94e', [0, high + 0.25, 0], 1, 10); b.rock(4, 0.2, '#a89e92', [0.12, 0, 0.06], 0.5); b.rock(7, 0.15, '#a89e92', [-0.13, 0, 0.09], 0.5); b.tuft([0.05, 0, 0.2], 0.24, '#7f9a3e', { n: 3 });
    all.forEach((p, i) => { const y = high - i * 0.175, s = i % 2 ? -1 : 1, t = [0.35, -0.42, 0.1, -0.2, 0.5][i % 5] * s, L = 0.86, c = ['#d9b98a', '#c9a876', '#e4cfa4'][i % 3]; const g = new THREE.Group(); g.position.set(0, y, 0.055); g.rotation.y = t; const k = new Build(c, c, i + 2); k.cut('wood', [[-0.1, -0.07], [L - 0.12, -0.07], [L, 0], [L - 0.12, 0.07], [-0.1, 0.07]].map(([x, q]) => [s * x, q]), 0.028, c, [0, 0, 0]); g.add(dress(k.done())); const w = words(p.name, 0.78, 0.13, { size: 62 }); w.position.set(s * 0.36, 0, 0.017); g.add(w); group.add(g); marks.push({ at: [s * Math.cos(t) * 0.4, y, 0.1], r: 0.12, title: p.name, line: 'You have been here', href: `../map.html#room-${p.id}`, go: 'Go there again' }); });
    return { solid: 0.12 };
  },
  friends(b, group, marks) {
    const all = friends().slice(0, 12), w = Math.max(0.9, all.length * 0.21), sag = (x) => 2.0 - 0.3 * (1 - (x / w) ** 2);
    for (const s of [-1, 1]) b.rod('wood', 0.035, 2.05, '#8a6a4c', [s * w, 0, 0]);
    b.tube('cloth', Array.from({ length: 13 }, (_, i) => { const x = -w + (i / 12) * 2 * w; return [x, sag(x), 0]; }), 0.007, '#3a332c', { seg: 26, round: 4 });
    all.forEach((f, i) => { const x = -w + ((i + 0.5) / all.length) * 2 * w, c = /^#[0-9a-f]{6}$/i.test(f.card?.color ?? '') ? f.card.color : '#f4b860'; b.move('swing', [x, sag(x), 0], { amp: 0.06, speed: 1 + i * 0.09, axis: 'z' }, (k) => { k.rod('metal', 0.003, 0.09, '#3a332c', [0, -0.09, 0], null, 0.003, 4); k.ball('glow', 0.105, mix(c, '#fff0c8', 0.3), [0, -0.19, 0], [1, 1.15, 1], 12); k.ring('metal', 0.05, 0.007, '#6a5638', [0, -0.08, 0], [Math.PI / 2, 0, 0]); k.ring('metal', 0.05, 0.007, '#6a5638', [0, -0.3, 0], [Math.PI / 2, 0, 0]); k.light([0, -0.19, 0], c, 0, 0, 0.5); }); marks.push({ at: [x, sag(x) - 0.19, 0], r: 0.14, title: clip(f.card?.name || f.handle, 40) || 'A garden friend', line: 'A lantern for a friend' }); });
    if (all.length) b.light([0, 1.7, 0.15], '#ffd09a', 1.7, 4.5, 0);
    return { solid: 0 };
  },
};
/** Builds one of them from what is kept now. */
export function buildMade(id) {
  const b = new Build('#8a6a4c', '#e8c35a', 5), extra = new THREE.Group(), marks = [], o = MAKE[id](b, extra, marks), object = dress(b.done());
  object.add(extra);
  for (const m of marks) m.at = V(...m.at);
  return { object, marks, ...o };
}
/** Something that changes when what is kept does. */
