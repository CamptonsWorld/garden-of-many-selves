// The Mirror Bower: a person's character in 3D, after art/sheets/character-family.webp and tending-dawn.webp. The rules
// it keeps: world/places/character/design.md. It reads and writes the same things as character.html (GardenCharacter,
// in ../ui/character-model.js) and tending.html (garden-daily-tending-v1, through keep.js).
import * as THREE from '../../vendor/three/three.module.js';
import { calm, canvasTexture, clamp, ease, fbm, glow, noise, taperTube, TAU, time, tinted, turned, V } from './kit.js';
import { visit } from './visit.js';
import { nice, tending } from './rites.js';
import { ritual, rituals, today } from './keep.js';
import { makeFamiliar } from './familiar.js';
import { loadMan } from '../figure/man.js';
import { makeBody } from './avatar.js';

const G = globalThis.GardenCharacter;
const MIRROR = V(0, 1.38, -1.75), STONE = V(-1.55, 0, -0.85), TABLE = V(1.55, 0, -0.7), SUN = V(-6, 4.4, -9);
const GX = 0.43, GY = 0.66; // the mirror glass, half its width and height
const me = () => G?.read() ?? { look: {}, familiar: {} };
const phaseNow = () => (new Date().getHours() < 12 ? 'dawn' : 'dusk');
const ASK = { dawn: 'What do you need to feel supported today?', dusk: 'What did today teach you? What can you set down before rest?' };

/** Draws an SVG string onto a 2D canvas context, fitted into the box. */
async function drawSVG(g, svg, x, y, wide, tall) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  try { await img.decode(); } catch { return false; }
  g.drawImage(img, x, y, wide, tall);
  return true;
}
const blob = (g, x, y, r, color, a = 1) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, color); f.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };

/** The mirror's picture: a soft reflected garden behind, the person's cameo in front, in their own glow (cameo: false paints
 *  only the garden, for the living mirror to stand the person's own figure in). */
async function paintMirror(texture, model, cameo = true) {
  const c = texture.image, g = c.getContext('2d'), W = c.width, H = c.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f3d9b0'); sky.addColorStop(0.42, '#e7b9a6'); sky.addColorStop(0.7, '#8c8a5a'); sky.addColorStop(1, '#4e5a34');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // the garden behind you, out of focus
  for (let i = 0; i < 70; i++) { const x = (i * 97) % W, y = H * 0.55 + ((i * 53) % (H * 0.45)); blob(g, x, y, 40 + (i % 5) * 14, i % 4 ? '#5f7a3a' : '#9a7ab8', 0.35); }
  for (let i = 0; i < 26; i++) blob(g, (i * 131) % W, H * 0.2 + ((i * 71) % (H * 0.4)), 30 + (i % 3) * 20, '#fff1c8', 0.22);
  blob(g, W * 0.5, H * 0.4, W * 0.5, model.look?.glow || '#f4c96b', 0.32);
  if (G && cameo) await drawSVG(g, G.portraitSVG(model, { label: false, frame: false }), W * 0.0, H * 0.1, W, W * 1.25);
  // the old silvering at the edges
  const edge = g.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, W * 0.75);
  edge.addColorStop(0, 'rgba(255,240,210,0)'); edge.addColorStop(1, 'rgba(90,70,60,.55)');
  g.fillStyle = edge; g.fillRect(0, 0, W, H);
  texture.needsUpdate = true;
}

/**
 * The living mirror: once someone has dressed their own figure in the Wardrobe (world/wardrobe.html), it stands in the
 * glass instead of the painted cameo, breathing and now and then looking about, in the soft garden of the mirror.
 * Drawn each frame into a small picture of its own (the place's renderer, before the place is drawn).
 */
function livingMirror(glass, painted) {
  const W = 384, H = 592, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 20);
  cam.position.set(0, 1.42, 3.4); cam.lookAt(0, 1.3, 0);
  scene.add(new THREE.HemisphereLight(0xffe8cc, 0x5a4632, 1.35));
  const key = new THREE.DirectionalLight(0xffe0b4, 2.2); key.position.set(-1.6, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb070, 1.1); rim.position.set(2, 2.5, -2.5); scene.add(rim);
  const back = canvasTexture(W, H, (g, w, h) => { g.fillStyle = '#e7c9a8'; g.fillRect(0, 0, w, h); });
  scene.background = back;
  let man = null, coming = null, body = null, mixer = null, idle = null, about = null, shown = '', wait = 9;
  const use = (map) => { glass.material.map = map; glass.material.emissiveMap = map; glass.material.needsUpdate = true; };
  return {
    get on() { return !!body; },
    async show(model) {
      const k = model?.avatar ? JSON.stringify(model.avatar) : '';
      if (k === shown) return; shown = k;
      if (!k) { body?.dispose(); body = null; use(painted); return; }
      await paintMirror(back, model, false);
      { const g = back.image.getContext('2d'), f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, 'rgba(70,52,60,.28)'); f.addColorStop(0.6, 'rgba(60,70,40,.18)'); f.addColorStop(1, 'rgba(30,40,20,.35)'); g.fillStyle = f; g.fillRect(0, 0, W, H); back.needsUpdate = true; }
      coming ??= loadMan({ base: new URL('../../figure/', import.meta.url).href }).catch(() => null);
      const m = await coming;
      if (!m || shown !== k) return;
      if (!man) {
        man = m; for (const x of man.meshes) x.visible = false;
        man.object.rotation.y = 0.16; scene.add(man.object);
        mixer = new THREE.AnimationMixer(man.object);
        idle = mixer.clipAction(man.clips.Idle); idle.play();
        about = man.clips.Idle_LookAround ? mixer.clipAction(man.clips.Idle_LookAround) : null;
        about?.setLoop(THREE.LoopOnce, 1);
        mixer.addEventListener('finished', (e) => { if (e.action === about) idle.reset().crossFadeFrom(about, 0.6, false).play(); });
      }
      body?.dispose(); body = makeBody(model, man.meshes[0].skeleton); man.object.add(body.object);
      use(rt.texture);
    },
    update(dt) {
      if (!body) return;
      wait -= dt;
      // now and then they look about, then settle back to breathing
      if (wait < 0 && about && !calm) { wait = 11 + Math.random() * 8; about.reset().crossFadeFrom(idle, 0.6, false).play(); }
      mixer.update(calm ? 0 : dt); body.update(dt);
    },
    draw(renderer) {
      if (!body) return;
      const was = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
      renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was);
      renderer.shadowMap.needsUpdate = shadows; // (the place's own shadows are still to be drawn this frame)
    },
  };
}

/** The journal's two pages: the date and the site's own question on the left, the day's marks on the right. */
function paintJournal(left, right, phase) {
  const e = ritual(phase), lines = (g, W, H) => { g.fillStyle = '#f4e8cc'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,96,150,.22)'; g.lineWidth = 2; for (let y = 120; y < H - 30; y += 34) { g.beginPath(); g.moveTo(30, y); g.lineTo(W - 30, y); g.stroke(); } };
  const wrap = (g, text, x, y, wide, step) => { let line = '', yy = y; for (const word of text.split(' ')) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > wide && line) { g.fillText(line, x, yy); line = word; yy += step; } else line = t; } g.fillText(line, x, yy); return yy; };
  for (const [tex, draw] of [[left, (g, W, H) => {
    lines(g, W, H);
    g.fillStyle = '#6a4a7a'; g.font = 'italic 30px Georgia, serif'; g.fillText(phase === 'dawn' ? '☀ Dawn' : '☾ Dusk', 34, 62);
    g.fillStyle = '#8a6a3a'; g.font = '22px Georgia, serif'; g.fillText(nice(today()), 34, 96);
    g.fillStyle = '#3c2a1e'; g.font = 'italic 27px Georgia, serif'; wrap(g, ASK[phase], 34, 150, W - 68, 34);
  }], [right, (g, W, H) => {
    lines(g, W, H);
    g.fillStyle = '#3c2a1e'; g.font = 'italic 24px Georgia, serif';
    const kept = e.savedAt, marks = [e.mood && 'a feeling named', e.spoons && 'spoons counted', e.card && 'a card drawn', e.dream && 'a dream kept', e.practice && 'a practice', e.notes && 'a few words'].filter(Boolean);
    g.fillText(kept ? 'Kept today:' : 'Nothing kept yet,', 34, 62);
    g.fillText(kept ? '' : 'and that is fine.', 34, 96);
    marks.forEach((m, i) => { g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(44, 146 + i * 34, 6, 0, TAU); g.fill(); g.fillStyle = '#3c2a1e'; g.fillText(m, 62, 154 + i * 34); });
    // a pressed violet in the corner
    g.save(); g.translate(W - 80, H - 90); for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.fillStyle = 'rgba(122,82,170,.75)'; g.beginPath(); g.ellipse(0, -18, 11, 18, 0, 0, TAU); g.fill(); } g.fillStyle = '#e8b840'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); g.restore();
  }]]) { const c = tex.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height); tex.needsUpdate = true; }
}

async function build(w) {
  const { root, add, std, mats, leaf } = w;
  w.land({ paths: [[[0.6, 14], [0.1, 10], [0.5, 7], [0.1, 4.4], [0, 2.4]]], width: 0.85, clear: [[0, -0.6, 2.9]], size: 48, rise: 1.8, rough: 0.5, seed: 17, soil: '#6a5040', moss: '#6a7a34', deep: '#43522c', litter: '#8a6a44', pathColor: '#8a7656',
    tint: (x, z, d, c) => { if (d < 1.2) c.lerp(new THREE.Color('#77863a'), ease((fbm(x * 1.3 + 4, z * 1.3) - 0.42) * 5) * 0.6); } });
  const y0 = w.ground(0, -0.6);

  // ---- the bower floor: worn flags in a ring of low stones ----------------------------------------------------------------
  add(new THREE.CircleGeometry(2.35, 72).rotateX(-Math.PI / 2), w.paving({ size: 4.8, step: 0.58, seed: 12, moss: 0.55, tones: ['#d6bfa0', '#cdb28e', '#e0cbad', '#c7aa86'], gap: '#6f5a3e' }), { at: [0, y0 + 0.014, -0.6], cast: false });
  w.flags([-1, 2.2, 1, 12], (x, z, j) => w.pathDistance(x, z) < 0.5 + j * 0.25, { step: 0.5, size: [0.22, 0.3], tone: '#dcc6a6' });
  const ring = [];
  for (let i = 0; i < 17; i++) { const a = -2.45 + (i / 16) * 4.9 + Math.PI, r = 2.6 + Math.sin(i * 2.7) * 0.08; ring.push([Math.sin(a) * r, -0.6 + Math.cos(a) * r, 0.24 + ((i * 7) % 5) * 0.035, 40 + i]); }
  w.rocks(ring);

  // ---- the gilded mirror ------------------------------------------------------------------------------------------------------
  const mirror = w.group(MIRROR, 0);
  const oval = (rx, ry, n = 72, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU + Math.PI / 2; return V(Math.cos(a) * rx, Math.sin(a) * ry, z); });
  add(taperTube(oval(GX + 0.045, GY + 0.045), () => 0.042, { seg: 160, round: 14 }), mats.brass, { to: mirror });
  add(taperTube(oval(GX + 0.1, GY + 0.1, 72, -0.01), () => 0.014, { seg: 160, round: 8 }), mats.brass, { to: mirror });
  // beads round the frame, and leaves at the crown and the foot
  const bead = new THREE.SphereGeometry(0.016, 10, 8);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; add(bead, mats.brass, { to: mirror, at: [Math.cos(a) * (GX + 0.1), Math.sin(a) * (GY + 0.1), 0.01] }); }
  const leafGeo = new THREE.SphereGeometry(1, 14, 8).scale(0.035, 0.075, 0.012);
  for (const [y, s] of [[GY + 0.13, 1], [-GY - 0.13, -1]]) for (let i = -3; i <= 3; i++) { const a = i * 0.32; add(leafGeo, mats.brass, { to: mirror, at: [Math.sin(a) * 0.12, y + s * Math.cos(a) * 0.05 - s * 0.04, 0.02], turn: [0, 0, -a * 1.4 + (s < 0 ? Math.PI : 0)] }); }
  add(new THREE.OctahedronGeometry(0.06, 0).scale(0.8, 1.2, 0.5), std({ color: '#ffe3a0', emissive: '#ffc860', emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.3 }), { to: mirror, at: [0, GY + 0.27, 0.02] });
  const crown = glow(MIRROR.clone().add(V(0, GY + 0.27, 0.06)), 0.5, '#ffd88a', 0.55); root.add(crown);
  // the glass, and the person in it
  const picture = canvasTexture(512, 788, (g, W, H) => { g.fillStyle = '#e7c9a8'; g.fillRect(0, 0, W, H); });
  const glass = add(new THREE.CircleGeometry(1, 80).scale(GX + 0.01, GY + 0.01, 1), std({ map: picture, emissiveMap: picture, emissive: '#ffffff', emissiveIntensity: 0.48, roughness: 0.62, metalness: 0 }), { to: mirror, at: [0, 0, 0.004], cast: false });
  const sheen = canvasTexture(256, 256, (g, W, H) => { g.clearRect(0, 0, W, H); const f = g.createLinearGradient(0, 0, W, H); f.addColorStop(0.25, 'rgba(255,255,255,0)'); f.addColorStop(0.38, 'rgba(255,255,255,.55)'); f.addColorStop(0.45, 'rgba(255,255,255,0)'); f.addColorStop(0.62, 'rgba(255,255,255,0)'); f.addColorStop(0.66, 'rgba(255,255,255,.3)'); f.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); });
  add(new THREE.CircleGeometry(1, 80).scale(GX, GY, 1), new THREE.MeshBasicMaterial({ map: sheen, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), { to: mirror, at: [0, 0, 0.012], cast: false, get: false });
  add(new THREE.CircleGeometry(1, 60).scale(GX + 0.06, GY + 0.06, 1), mats.dark, { to: mirror, at: [0, 0, -0.03], turn: [0, Math.PI, 0] });
  // its stand: two turned legs and a cross foot
  for (const s of [-1, 1]) {
    add(taperTube([V(s * 0.62, -MIRROR.y + y0, 0.18), V(s * 0.6, -0.6, 0.05), V(s * (GX + 0.13), 0, -0.02), V(s * (GX + 0.1), 0.2, -0.02)], [0.03, 0.026, 0.022, 0.018], { seg: 30, round: 10 }), mats.dark, { to: mirror });
    add(taperTube([V(s * 0.62, -MIRROR.y + y0 + 0.02, -0.3), V(s * 0.62, -MIRROR.y + y0 + 0.04, 0), V(s * 0.62, -MIRROR.y + y0 + 0.02, 0.36)], () => 0.028, { seg: 12, round: 8 }), mats.dark, { to: mirror });
    add(new THREE.SphereGeometry(0.035, 12, 10), mats.brass, { to: mirror, at: [s * (GX + 0.12), 0, 0] });
  }
  const mirrorLight = new THREE.PointLight('#ffd9a8', 1.4, 3.2, 2); mirrorLight.position.copy(MIRROR).add(V(0.6, 0.9, 0.9)); root.add(mirrorLight);

  // ---- the timber arch behind, hung with wisteria and roses -------------------------------------------------------------------------
  const ARCH = -2.35;
  for (const s of [-1, 1]) add(taperTube([V(s * 1.25, y0 - 0.2, ARCH), V(s * 1.22, 1.4, ARCH), V(s * 1.2, 2.55, ARCH)], [0.075, 0.07, 0.065], { seg: 18, round: 10, bump: 0.01 }), mats.bark);
  add(taperTube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = Math.PI * (1 - t); return V(Math.cos(a) * 1.3, 2.5 + Math.sin(a) * 0.55, ARCH); }), () => 0.07, { seg: 60, round: 10 }), mats.bark);
  for (let i = 0; i < 5; i++) add(taperTube([V(-1.35 + i * 0.67, 2.62 + Math.sin((i / 4) * Math.PI) * 0.5, ARCH + 0.35), V(-1.35 + i * 0.67, 2.6 + Math.sin((i / 4) * Math.PI) * 0.52, ARCH - 0.35)], () => 0.035, { seg: 4, round: 8 }), mats.bark);
  w.wisteria([[-1.15, 2.6, ARCH + 0.1, 0.75], [-0.75, 2.95, ARCH + 0.05, 0.6], [-0.25, 3.05, ARCH + 0.12, 0.45], [0.3, 3.05, ARCH + 0.08, 0.5], [0.8, 2.92, ARCH + 0.1, 0.62], [1.2, 2.6, ARCH + 0.05, 0.8], [-1.3, 2.3, ARCH + 0.2, 0.5], [1.32, 2.2, ARCH + 0.18, 0.55]]);
  w.climb(71, [[-1.25, 0.05, ARCH + 0.08], [-1.22, 1.0, ARCH + 0.1], [-1.2, 2.0, ARCH + 0.1], [-0.9, 2.75, ARCH + 0.1]], () => V(0.2, 0, 1), { size: 0.13, every: 0.02, spread: 0.14 });
  w.climb(72, [[1.25, 0.05, ARCH + 0.08], [1.23, 1.1, ARCH + 0.1], [1.2, 2.1, ARCH + 0.1], [0.8, 2.85, ARCH + 0.1]], () => V(-0.2, 0, 1), { size: 0.13, every: 0.02, spread: 0.14 });
  w.blooms([[-1.16, 0.6, ARCH + 0.16, 0.13], [-1.14, 1.5, ARCH + 0.16, 0.14], [-1.1, 2.15, ARCH + 0.16, 0.12], [1.16, 0.9, ARCH + 0.16, 0.13], [1.12, 1.8, ARCH + 0.16, 0.14], [-0.6, 2.95, ARCH + 0.16, 0.12], [0.5, 3.0, ARCH + 0.16, 0.12], [0.95, 2.7, ARCH + 0.16, 0.12]], 'pink');

  // ---- the familiar's stone -------------------------------------------------------------------------------------------------------------------
  const boulder = new THREE.SphereGeometry(0.4, 40, 24), bp = boulder.attributes.position;
  for (let i = 0; i < bp.count; i++) { const v = V().fromBufferAttribute(bp, i), k = 1 + (noise(v.x * 4 + 3, v.y * 4, v.z * 4) - 0.5) * 0.3; v.multiplyScalar(k); v.y = Math.min(v.y, 0.24 + (noise(v.x * 9, v.z * 9) - 0.5) * 0.02); bp.setXYZ(i, v.x * 1.15, v.y * 0.7, v.z); }
  boulder.computeVertexNormals();
  const stoneY = w.ground(STONE.x, STONE.z);
  add(tinted(boulder, w.stoneTint('#b7a990', 0.95, 4)), mats.stone, { at: [STONE.x, stoneY + 0.1, STONE.z] });
  const seatY = stoneY + 0.1 + 0.24 * 0.7;
  add(new THREE.SphereGeometry(0.26, 24, 10).scale(1, 0.12, 0.85), std({ color: '#6f8a34', roughness: 1 }), { at: [STONE.x, seatY - 0.005, STONE.z] });
  w.ferns([[STONE.x - 0.45, STONE.z + 0.2, 0.55], [STONE.x + 0.35, STONE.z - 0.35, 0.45], [STONE.x - 0.2, STONE.z - 0.5, 0.5]], '#8aa243');
  let fam = null, famKind = '', famLook = '';
  const famSeat = w.group([STONE.x, seatY, STONE.z], 0.45);
  const famHalo = glow(V(STONE.x, seatY + 0.3, STONE.z), 1.1, '#ffe0a0', 0.18); root.add(famHalo);
  const setFamiliar = (kind, style = null) => {
    const look = JSON.stringify(style);
    if (fam && famKind === kind) { if (look !== famLook) fam.dress(style); famLook = look; return; }
    fam?.dispose();
    fam = makeFamiliar(kind || '', { style }); famKind = kind; famLook = look;
    fam.object.scale.setScalar(1.7);
    famSeat.add(fam.object);
  };

  // ---- the tending table -------------------------------------------------------------------------------------------------------------------
  const ty = w.ground(TABLE.x, TABLE.z), table = w.group([TABLE.x, ty, TABLE.z], -0.35), TOP = 0.74;
  table.updateMatrixWorld(true);
  add(turned([[0.2, 0], [0.22, 0.03], [0.12, 0.08], [0.06, 0.14], [0.05, 0.3], [0.075, 0.42], [0.045, 0.55], [0.06, 0.68], [0.1, 0.71], [0, 0.71]], 28), mats.dark, { to: table });
  add(new THREE.CylinderGeometry(0.52, 0.5, 0.035, 48), mats.wood, { to: table, at: [0, TOP - 0.018, 0] });
  // a lace cloth over it
  const lace = canvasTexture(256, 256, (g, W) => { g.clearRect(0, 0, W, W); g.strokeStyle = 'rgba(255,248,232,.95)'; g.lineWidth = 2; for (let r = 20; r < 128; r += 14) { g.beginPath(); g.arc(128, 128, r, 0, TAU); g.stroke(); } for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); g.stroke(); g.beginPath(); g.arc(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118, 7, 0, TAU); g.stroke(); } });
  add(new THREE.CircleGeometry(0.42, 48).rotateX(-Math.PI / 2), std({ map: lace, transparent: true, alphaTest: 0.2, roughness: 1, side: THREE.DoubleSide }), { to: table, at: [0, TOP + 0.002, 0], cast: false });
  const pageL = canvasTexture(512, 640, () => {}), pageR = canvasTexture(512, 640, () => {});
  const book = w.openBook([0, TOP + 0.003, 0.08], 0.05, { w: 0.2, d: 0.26, high: 0.03, left: pageL, right: pageR, cover: '#5a3a5e', to: table });
  w.candle(table.localToWorld(V(0.28, TOP, -0.2)), { high: 0.14, r: 0.026, strength: 0.9, reach: 3.2 });
  // the spoon jar: a glass jar with as many spoons as today's entry counted (no more than fourteen)
  const jarAt = V(-0.27, TOP, -0.2);
  add(turned([[0.06, 0], [0.068, 0.01], [0.07, 0.12], [0.06, 0.15], [0.052, 0.16], [0.056, 0.175]], 30), new THREE.MeshPhysicalMaterial({ color: '#dff0ea', roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }), { to: table, at: jarAt, cast: false });
  const spoonGeo = (() => { const h = new THREE.CylinderGeometry(0.0035, 0.0045, 0.2, 6).translate(0, 0.1, 0), b = new THREE.SphereGeometry(0.014, 10, 8).scale(1, 1.4, 0.45).translate(0, 0.215, 0); return [h, b]; })();
  const spoons = Array.from({ length: 14 }, (_, i) => {
    const s = new THREE.Group(), a = (i / 14) * TAU * 2.3, r = 0.018 + (i % 3) * 0.012;
    s.position.copy(jarAt).add(V(Math.cos(a) * r, 0.01, Math.sin(a) * r)); s.rotation.set(Math.sin(a) * 0.22, a, Math.cos(a) * 0.22);
    for (const g of spoonGeo) add(g, mats.brass, { to: s, cast: false });
    s.visible = false; table.add(s); return s;
  });
  // the card of the day, leaning on the jar
  const cardTex = canvasTexture(240, 380, (g, W, H) => { g.fillStyle = '#3a2a4e'; g.fillRect(0, 0, W, H); });
  const card = add(new THREE.PlaneGeometry(0.075, 0.118), std({ map: cardTex, roughness: 0.6, side: THREE.DoubleSide }), { to: table, at: [0.2, TOP + 0.06, 0.2], turn: [-0.35, -0.5, 0] });
  // the herb in a jug at the table's foot, and a chair drawn up
  w.jug(table.localToWorld(V(0.48, 0, 0.36)).setY(ty), { scale: 1.25, kinds: ['lavender', 'violet'], seed: 31, high: [0.3, 0.5] });
  w.chair(table.localToWorld(V(0.05, 0, -0.66)).setY(ty), 0.2, { arms: true, scale: 1, cushion: w.knit('#5a3a5e', '#8a5f8e', '#3a2448') });

  // ---- the three stars ----------------------------------------------------------------------------------------------------------------------------
  const STARS = [['sun', '#ffd27a'], ['moon', '#d8e2ff'], ['rising', '#ffb7cf']].map(([k, color], i) => {
    const core = add(new THREE.OctahedronGeometry(0.045, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6) }), { cast: false, get: false });
    const halo = glow(V(), 0.55, color, 0.6); root.add(halo);
    const light = new THREE.PointLight(color, 0, 2.2, 2); root.add(light);
    return { k, core, halo, light, phase: (i / 3) * TAU, on: 0 };
  });
  // the element, as a soft light in a stone bowl at the mirror's foot
  const bowlAt = V(0, w.ground(0, -1.2), -1.2);
  add(tinted(turned([[0.0, 0], [0.18, 0.0], [0.2, 0.05], [0.16, 0.08], [0.2, 0.14], [0.22, 0.17], [0.19, 0.17], [0.16, 0.12], [0, 0.11]], 32), w.stoneTint('#cdbb9c', 0.35, 5)), mats.stone, { at: bowlAt });
  const pool = add(new THREE.CircleGeometry(0.17, 32).rotateX(-Math.PI / 2), std({ color: '#f4c96b', emissive: '#f4c96b', emissiveIntensity: 0.6, roughness: 0.2 }), { at: bowlAt.clone().add(V(0, 0.145, 0)), cast: false });
  const elementGlow = glow(bowlAt.clone().add(V(0, 0.25, 0)), 0.9, '#f4c96b', 0.4); root.add(elementGlow);
  const elementMotes = [];
  for (let i = 0; i < 18; i++) { const s = glow(bowlAt.clone(), 0.06, '#fff2c8', 0.8); root.add(s); elementMotes.push(s); }

  // ---- the garden round it ---------------------------------------------------------------------------------------------------------------------
  const green = leaf('spray', '#85a03c', { glow: 2 }), young = leaf('spray', '#a3b04c', { glow: 2.2 }), cool = leaf('spray', '#667a4c', { glow: 1.6 });
  w.oldTree(81, [[-3.6, -0.2, -2.6], [-3.4, 1.4, -2.5], [-2.9, 2.8, -2.2], [-1.9, 3.7, -2.0], [-0.6, 4.1, -2.1]], [0.5, 0.4, 0.3, 0.18, 0.05], { leaves: green, size: 0.5, roots: 7, moss: 0.7,
    limbs: [[0.4, [-1.4, 1.4, 0.6], 0.14], [0.62, [0.6, 1.1, 0.9], 0.09]], clumps: [[-3.8, 4.2, -2.2, 1.2, 130], [-2.3, 4.3, -1.6, 1, 110], [-0.8, 4.5, -2.0, 0.9, 100], [-4.4, 3.3, -1.0, 0.8, 70]] });
  w.oldTree(83, [[3.8, -0.2, -2.2], [3.7, 1.3, -2.1], [3.2, 2.6, -1.9], [2.3, 3.5, -1.8], [1.2, 3.9, -2.0]], [0.42, 0.34, 0.25, 0.15, 0.04], { leaves: young, size: 0.45, roots: 6, moss: 0.75,
    limbs: [[0.45, [1.2, 1.3, 0.5], 0.1]], clumps: [[4.1, 3.8, -1.8, 1.0, 110], [2.6, 4.1, -1.4, 0.95, 100], [1.3, 4.3, -2.0, 0.8, 80]] });
  for (const [x, z, s, n] of [[-4.6, 1.8, 1, 1], [-5.2, -0.6, 1.1, 2], [4.8, 1.4, 1, 3], [5.4, -1.5, 1.05, 4], [-2.4, -5.2, 1, 5], [2.2, -5.6, 1, 6], [-5.8, 5.2, 1, 7], [5.6, 5.8, 1.1, 8]]) w.tree('birch', x, z, { leaves: young, scale: s, seed: n });
  w.woods({ seed: 19, count: 60, from: 6.5, to: 24, apart: 1.9, avoid: (x, z) => z > 2 && Math.abs(x) < 2.4, mix: [['birch', young, 5], ['oak', cool, 2], ['young', green, 2]] });
  w.farWoods({ sky: ['#4a3f74', '#a8708c', '#e39a68', '#584a78'], layers: [['#7a6590', '#c08f70', '#5e5282'], ['#4e4a68', '#8a8040', '#403b62'], ['#38403c', '#6a7834', '#2c2946']], mist: '#6b5584', flowers: ['#d9b4f0', '#f0c8e0', '#f6ead0'], sun: SUN, sunColor: ['rgba(255,214,140,1)', 'rgba(240,160,110,.55)', 'rgba(140,90,110,0)'], birch: 0.4 });
  w.mist([[-4, 0.8, -5, 7], [2, 0.8, -6.5, 9], [5, 0.9, -3, 6], [-6, 0.9, 1, 6], [6, 0.9, 4, 5], [0, 1.3, -11, 13]], '#c79ab4', 0.12);
  w.rays([[-2.6, 2.9, -3.0, 1.0, 0.32, 0.5, 8], [-1.5, 2.9, -3.3, 0.6, 0.28, 0.45, 8], [-3.6, 3.0, -2.9, 1.2, 0.24, 0.5, 8], [0.4, 3.0, -3.4, 0.8, 0.4, 0.42, 8], [1.8, 2.8, -2.4, 0.9, 0.3, 0.5, 8]], '#ffc67c');
  w.beds([[-2.2, 0.6, 'violet'], [-2.0, -1.6, 'lilac'], [2.3, 0.7, 'violet'], [2.2, -1.7, 'lilac'], [-1.6, 1.8, 'lilac'], [1.7, 1.9, 'violet'], [-0.9, -2.5, 'violet'], [0.9, -2.6, 'violet'], [-3.0, 2.6, 'lilac'], [3.1, 2.8, 'lilac'], [-1.05, 2.4, 'violet', { count: 9, spread: 0.25 }], [1.0, 2.5, 'violet', { count: 9, spread: 0.25 }]], '#7d9440');
  w.spires([[-2.7, -0.6, 0.7, 'lupin', 7], [2.75, -0.4, 0.65, 'lupin', 7], [-2.5, 1.6, 0.55, 'white', 5], [2.6, 1.5, 0.55, 'white', 5], [-1.9, -2.4, 0.7, 'lupin', 8], [1.9, -2.5, 0.7, 'lupin', 8], [-3.4, 4.0, 0.75, 'lupin', 6], [3.3, 4.2, 0.75, 'lupin', 6]], '#7d8a44');
  w.ferns([[-2.9, 0.1, 0.7], [2.9, 0.2, 0.7], [-3.2, -1.4, 0.8], [3.3, -1.3, 0.8], [-1.9, 3.4, 0.6], [2.0, 3.6, 0.6], [-0.4, -3.1, 0.6], [0.6, -3.2, 0.6]], '#93a544');
  w.grass({ count: 9000, reach: 12, color: '#82963f', gap: 0.5, size: [0.08, 0.22], avoid: (x, z) => Math.hypot(x, z + 0.6) < 2.75 });
  w.fallen(91, 110, (r) => { const a = r() * TAU, d = 2.3 * Math.sqrt(r()); return [Math.cos(a) * d, undefined, -0.6 + Math.sin(a) * d]; }, w.bloom('lilac'), [0.02, 0.04]);
  const lampL = w.crook(-2.15, 0.2, 1.3, { side: 1, strength: 1.6, reach: 4 }), lampR = w.crook(2.45, 0.45, 1.25, { side: -1, strength: 1.4, reach: 4 });

  // ---- light ---------------------------------------------------------------------------------------------------------------------------------------
  w.sunlight({ from: SUN.toArray(), color: '#ffb868', strength: 7, reach: 7.5, at: [0, 0, -0.5], leaves: 0.72, open: 0.53 });
  w.soft({ sky: '#b49ad0', earth: '#5c4636', strength: 1.0, fill: '#ffcfa4', fillStrength: 1.45, from: [3, 4, 7] });
  w.petals([-4, 0.02, -4], [4, 4, 7], ['#e8b84e', '#e9c8f4', '#f6dcec'], { count: 84, size: 0.055, light: '#ffe2ac', shade: '#8a7598' });
  w.butterflies([[-2.3, 0.9, 0.7], [2.3, 1, 0.5], [-1.9, 1, -2.2], [1.9, 0.8, 1.9], [0.7, 0.9, 3.6]], ['#f3b24e', '#c7a4f4', '#fbe6b4'], { size: 0.08 });
  w.dust([[-3, 0.2, -3], [3, 3, 3]], { count: 170, color: '#ffe0a8', size: 0.02 });

  // ---- what changes with the person ------------------------------------------------------------------------------------------------------------
  let phase = phaseNow(), model = me(), calling = 0;
  const showSpoons = () => {
    const e = ritual(phase), other = ritual(phase === 'dawn' ? 'dusk' : 'dawn'), n = clamp(Math.round(Number(e.spoons ?? other.spoons) || 0), 0, 14);
    spoons.forEach((s, i) => (s.visible = i < n));
  };
  const showCard = async () => {
    const e = ritual(phase), dawn = ritual('dawn'), name = [e.card, dawn.card, model.tarot].map((x) => String(x || '').trim()).find((x) => x && G?.TAROT?.some((t) => x.toLowerCase().startsWith(t.toLowerCase())));
    const g = cardTex.image.getContext('2d'), W = cardTex.image.width, H = cardTex.image.height;
    g.fillStyle = '#3a2a4e'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d8b25a'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
    if (name && G) { const t = G.TAROT.find((x) => name.toLowerCase().startsWith(x.toLowerCase())); await drawSVG(g, G.tarotSVG(t), 0, 0, W, H); if (/revers/i.test(name)) { const c = document.createElement('canvas'); c.width = W; c.height = H; const k = c.getContext('2d'); k.translate(W, H); k.rotate(Math.PI); k.drawImage(cardTex.image, 0, 0); g.clearRect(0, 0, W, H); g.drawImage(c, 0, 0); } }
    else { g.fillStyle = '#d8b25a'; g.save(); g.translate(W / 2, H / 2); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(8, -14); g.lineTo(0, -60); g.lineTo(-8, -14); g.fill(); } g.restore(); }
    cardTex.needsUpdate = true;
  };
  const showStars = () => STARS.forEach((s) => (s.want = model[s.k] ? 1 : 0.12));
  const showElement = () => { const e = G?.ELEMENTS?.find((x) => x.id === model.element); elementGlow.material.color.set(e?.color ?? '#f4c96b'); pool.material.color.set(e?.color ?? '#f4c96b'); pool.material.emissive.set(e?.color ?? '#f4c96b'); elementMotes.forEach((m) => m.material.color.set(e?.color ?? '#fff2c8')); };
  const reflection = livingMirror(glass, picture);
  const refresh = async () => {
    model = me();
    reflection.show(model);
    setFamiliar(model.familiar?.kind === 'other' ? '' : model.familiar?.kind || 'fox', model.familiar?.style);
    famHalo.material.color.set(G?.FAMILIARS?.find((f) => f.id === model.familiar?.kind)?.color ?? '#ffe0a0');
    showStars(); showElement(); showSpoons(); paintJournal(pageL, pageR, phase);
    await Promise.all([paintMirror(picture, model), showCard()]);
  };
  await refresh();
  addEventListener('garden-character', () => refresh());
  addEventListener('storage', (e) => { if (!e.key || e.key === G?.KEY || e.key === 'garden-daily-tending-v1') refresh(); });

  let wantTending = location.hash === '#tending', glowK = 0.48;
  return {
    mirror, glass, book, lamps: [lampL, lampR],
    get phase() { return phase; },
    turn(p) { phase = p; showSpoons(); showCard(); paintJournal(pageL, pageR, phase); },
    kept() { showSpoons(); showCard(); paintJournal(pageL, pageR, phase); },
    refresh,
    call() { fam?.call(); calling = 2.4; },
    brighten(on) { glowK = on ? 0.62 : 0.48; },
    before(renderer) { reflection.draw(renderer); },
    update(dt, ctx) {
      const t = calm ? 0 : time.value;
      reflection.update(dt);
      // the familiar looks toward you
      if (fam) { const p = ctx.camera.position, local = Math.atan2(p.x - STONE.x, p.z - STONE.z) - 0.45; fam.update(dt, clamp(local, -0.9, 0.9)); }
      calling = Math.max(0, calling - dt);
      famHalo.material.opacity = 0.16 + calling * 0.2 + 0.04 * Math.sin(t * 1.3);
      // the stars go round the mirror's crown
      STARS.forEach((s, i) => {
        s.on += ((s.want ?? 0.12) - s.on) * Math.min(1, dt * 2);
        const a = s.phase + t * 0.16, p = V(MIRROR.x + Math.cos(a) * 0.95, MIRROR.y + GY + 0.42 + Math.sin(a * 2 + i) * 0.08, MIRROR.z + Math.sin(a) * 0.38);
        s.core.position.copy(p); s.core.rotation.y = t * 0.8 + i; s.core.scale.setScalar(0.6 + s.on * 0.6);
        s.halo.position.copy(p); s.halo.material.opacity = s.on * (0.5 + 0.15 * Math.sin(t * 1.7 + i * 2));
        s.light.position.copy(p); s.light.intensity = s.on * 0.9;
      });
      const shine = reflection.on ? glowK + 0.12 : glowK; // (the figure is lit in its own glass; it needs a little more)
      glass.material.emissiveIntensity += (shine - glass.material.emissiveIntensity) * Math.min(1, dt * 2);
      crown.material.opacity = 0.45 + 0.15 * Math.sin(t * 1.1);
      elementGlow.material.opacity = 0.32 + 0.1 * Math.sin(t * 0.9);
      elementMotes.forEach((m, i) => { const k = (t * 0.12 + i / elementMotes.length) % 1, a = i * 2.4 + t * 0.3; m.position.set(bowlAt.x + Math.cos(a) * 0.12 * (1 - k), bowlAt.y + 0.15 + k * 0.9, bowlAt.z + Math.sin(a) * 0.12 * (1 - k)); m.material.opacity = Math.sin(k * Math.PI) * 0.8; });
      // arrived from "Tend it in 3D": take the seat and open the table
      if (wantTending) {
        if (ctx.state === 'path') document.getElementById('sit')?.click();
        else if (ctx.state === 'here') { wantTending = false; ctx.open('tending'); }
      }
    },
  };
}

/** The look choices the mirror offers. Everything else is in the painted dressing room. */
function swatches(h, label, list, current, pick) {
  const box = h('div.swatches', { role: 'group', 'aria-label': label });
  list.forEach((c, i) => {
    const b = h('button.swatch', { type: 'button', style: `--c:${c}`, 'aria-label': `${label} ${i + 1}`, 'aria-pressed': String(c.toLowerCase() === String(current).toLowerCase()) });
    b.onclick = () => { for (const x of box.children) x.setAttribute('aria-pressed', String(x === b)); pick(c); };
    box.append(b);
  });
  return h('div.swatch-row', h('span', label), box);
}

visit({
  id: 'character', name: 'The Mirror Bower', short: 'the bower', painted: '../character.html', sit: 'Step into the bower', hello: 'Your mirror, your familiar, your stars. Nothing here needs finishing.',
  lines: ['Polishing the old mirror', 'Waking your familiar'], background: '#6a5584', fog: ['#74608c', 0.022], exposure: 1.06, finish: { warmth: 0.08, saturation: 1.1 }, build,
  lumina: { at: [-1.02, null, -1.78], toward: [0.4, 3], sun: [-6, 4.4, -9], sunColor: '#ffc584', sky: '#c9a9c9', lamp: [-1.0, 1.0, -0.4], lampStrength: 2.2 },
  roam: { from: [0.4, 8.4], face: [0, 0], at: [0, 1.6], reach: 7.2 },
  views: {
    far: { at: [0.5, 1.7, 11.5], to: [0, 1.3, -1], wide: 58 }, path: { at: [0.3, 1.6, 7.6], to: [0, 1.25, -1], wide: 60 },
    seat: { at: [0.05, 1.5, 2.55], to: [0, 1.1, -1.1], wide: 68 },
    mirror: { at: [0, 1.45, 1.15], to: [0, 1.4, -1.75], wide: 58 }, familiar: { at: [-0.9, 0.98, 1.2], to: [-1.5, 0.55, -0.85], wide: 52, tall: 0.6 },
    table: { at: [1.0, 1.5, 0.45], to: [1.55, 0.74, -0.7], wide: 56 }, stars: { at: [0, 1.25, 1.4], to: [0, 2.3, -1.75], wide: 64 },
    satchel: { at: [1.6, 1.0, 0.7], to: [1.85, 0.45, -0.25], wide: 50 },
  },
  spots: ({ world, h, button, link, row, choices }) => [
    { id: 'mirror', label: 'The gilded mirror', hint: 'See yourself', at: [0, 0.62, -1.62], hit: [0, 1.38, -1.75], size: [1.0, 1.45, 0.2], aura: 1.8, view: 'mirror', title: 'Every part of you belongs here',
      open(body) {
        world.brighten(true);
        const G0 = globalThis.GardenCharacter, m = G0?.read(), who = h('div');
        const say = () => { const x = G0.read(); who.replaceChildren(h('h3', x.name || 'Your character'), h('p', x.chapter || 'Your story so far is yours to name.'), x.familiar?.kind ? h('p.soft', `With ${G0.familiarName(x)}${x.sun ? `, a ${x.sun} sun` : ''}${x.moon ? `, a ${x.moon} moon` : ''}${x.rising ? `, ${x.rising} rising` : ''}.`) : null); };
        if (!G0) { body.append(h('p', 'The mirror is resting. Open your painted character page instead.'), row(link('My character', '../character.html'))); return () => world.brighten(false); }
        say();
        const status = h('p.reader-status', { role: 'status' });
        const put = (k, v) => { const x = G0.read(), ok = G0.write({ look: { ...x.look, [k]: v } }); status.textContent = ok ? 'Kept on this device.' : 'This browser couldn’t keep it.'; say(); };
        body.append(who,
          swatches(h, 'Cloak', G0.PALETTE.cloak, m.look.cloak, (c) => put('cloak', c)),
          swatches(h, 'Scarf', G0.PALETTE.scarf, m.look.scarf, (c) => put('scarf', c)),
          swatches(h, 'Hair', G0.PALETTE.hair, m.look.hair, (c) => put('hair', c)),
          swatches(h, 'Glow', G0.PALETTE.glow, m.look.glow, (c) => put('glow', c)),
          choices('Hair style', G0.HAIR_STYLES, (v) => put('hairStyle', v), m.look.hairStyle),
          status, row(link(m.avatar ? 'Change my figure in the Wardrobe' : 'Dress my own figure', './wardrobe.html', ''), link('The full dressing room', '../character.html#edit-profile')),
          h('p.reader-note', 'A change here is kept as soon as you choose it, in this browser only. Nothing is sent anywhere.'));
        return () => world.brighten(false);
      } },
    { id: 'familiar', label: 'Your familiar', hint: 'Call them by name', at: [-1.55, 0.2, -0.7], hit: [-1.55, 0.55, -0.85], size: [0.7, 0.7, 0.7], aura: 1.2, view: 'familiar', title: 'Your companion',
      open(body) {
        const G0 = globalThis.GardenCharacter;
        if (!G0) { body.append(row(link('My character', '../character.html'))); return; }
        const m = G0.read(), f = G0.FAMILIARS.find((x) => x.id === m.familiar.kind), name = h('input', { type: 'text', maxlength: 38, value: m.familiar.name || '', placeholder: f ? `Name your ${f.name.toLowerCase()}` : 'A name, if you like' }), line = h('p'), status = h('p.reader-status', { role: 'status' });
        const medal = h('img.fam-medal', { alt: '', width: 120, height: 120 });
        const show = () => { const x = G0.read(), k = G0.FAMILIARS.find((y) => y.id === x.familiar.kind); line.textContent = k ? k.line : 'A small light keeps you company until you choose.'; medal.src = k ? G0.familiarArt(k.id, '../') : '../art/sheets/fam-fox.webp'; medal.hidden = !k; };
        show();
        world.call();
        body.append(h('div.fam-top', medal, line),
          row(button(`Call ${G0.familiarName(m) || 'them'}`, () => { world.call(); status.textContent = `${G0.familiarName(G0.read()) || 'Your familiar'} heard you.`; })),
          choices('Choose a familiar', G0.FAMILIARS.map((x) => [x.id, x.name]), (id) => { const x = G0.read(); G0.write({ familiar: { ...x.familiar, kind: id } }); show(); world.call(); status.textContent = 'Kept on this device.'; }, m.familiar.kind),
          h('label.field', 'Their name (optional)', name), row(button('Keep this name', () => { const x = G0.read(), ok = G0.write({ familiar: { ...x.familiar, name: name.value.trim() } }); status.textContent = ok ? 'Kept on this device.' : 'This browser couldn’t keep it.'; world.call(); })), status,
          h('p.reader-note', 'The painted medallions and the story of each familiar are on your character sheet.'), row(link('Dress your familiar', './familiar-look.html'), link('My character sheet', '../character.html')));
      } },
    { id: 'tending', label: 'The tending table', hint: 'Dawn and dusk', at: [1.55, 0.3, -0.5], hit: [1.55, 0.82, -0.7], size: [1.05, 0.3, 1.05], aura: 1.4, view: 'table', title: 'Daily Tending',
      open(body) {
        const t = tending(body, { kept: () => world.kept(), turned: (p) => world.turn(p) });
        world.turn(t.phase);
        body.append(row(link('The painted Daily Tending page', '../tending.html', '')));
        const past = rituals().slice(0, 4);
        if (past.length) body.append(h('h3', 'Pages kept'), h('ul.kept', ...past.map((x) => h('li', h('time', nice(x.date)), h('b', h(x.ritual === 'dawn' ? 'i.i-sun' : 'i.i-moon', { 'aria-hidden': 'true' }), x.ritual === 'dawn' ? ' Dawn' : ' Dusk'), x.mood ? h('p', x.mood) : null))));
      } },
    { id: 'stars', label: 'Three stars', hint: 'Sun, moon and rising', at: [0.84, 1.66, -1.6], hit: [0, 2.42, -1.75], size: [2.0, 0.45, 0.8], aura: 1.6, color: '#ffe2a8', view: 'stars', title: 'The sky you were born under',
      open(body) {
        const G0 = globalThis.GardenCharacter, m = G0?.read();
        if (!G0) return;
        const any = m.sun || m.moon || m.rising;
        body.append(h('div.wheel', { html: G0.wheelSVG(m) }),
          any ? h('p', [['Sun', m.sun], ['Moon', m.moon], ['Rising', m.rising]].filter(([, v]) => v).map(([a, b]) => `${a} in ${b}`).join(' · ')) : h('p', 'No stars chosen yet. They are only a story you can borrow, if it helps.'),
          h('p.soft', 'Only the stars you chose are lit. Change them on your character sheet.'), row(link('Choose my stars', '../character.html#edit-profile', ''), link('The Star Observatory', './observatory.html')));
      } },
    { id: 'satchel', label: 'Herb and card', hint: 'What you carry', at: [1.9, 0.15, -0.25], hit: [1.85, 0.4, -0.25], size: [0.45, 0.6, 0.45], aura: 0.9, color: '#d9c0ff', view: 'satchel', title: 'Your satchel',
      open(body) {
        const G0 = globalThis.GardenCharacter, m = G0?.read();
        if (!G0) return;
        const herb = m.herb ? h('figure.carry', h('div', { html: G0.herbSVG(m.herb) }), h('figcaption', m.herb)) : null, card = m.tarot ? h('figure.carry', h('div', { html: G0.tarotSVG(m.tarot) }), h('figcaption', m.tarot)) : null;
        body.append(herb || card ? h('div.carry-row', herb, card) : h('p', 'Nothing chosen yet. A herb and a card are small things to carry, and both are optional.'),
          h('p.soft', 'The card on the tending table is today’s card if you named one from the deck, or your own card.'), row(link('Choose them', '../character.html#edit-profile', ''), link('The Wisdom Library', './library.html')));
      } },
  ],
});
