// People sitting round the 3D campfire (gather.html): everyone in the voice, the chat and the notes as their own figure on a
// cushion, looking at whoever is talking. It only draws; gather.js keeps the room, and the names overhead are its own seats
// (`el`), which this moves to stand over each figure.
import * as THREE from '../../vendor/three/three.module.js';
import { calm, clamp, createFinish, glow, time } from '../places/kit.js';
import { cordPaint, tufted, velvet } from '../places/campfire-props.js';
import { createCampfire } from '../places/campfire-scene.js';
import { choice, policy } from '../lib/graphics-policy.js';
import { createPeople } from './people.js';

const TAU = Math.PI * 2, wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(-0.22, 1, 0.12), SEATED = 1.26, WEDGE = 0.85;

/** Where n people sit: [x, z] each, you first (nearest, on the left), then round behind the fire to the right. */
export function seatsRound(count, tall = false) {
  if (count < 1) return [];
  const n = count > 1 && count % 2 ? count + 1 : count; // (always an even ring, one place left free: nobody's face is behind the flames)
  const half = n === 1 ? 0.95 : Math.min(tall ? 2.2 : 1.95, 0.72 + n * 0.28) + Math.max(0, n - 14) * 0.035, r = Math.min(4.5, Math.max(1.95, ((n - 1) * 0.98) / (2 * half))), rx = r * (tall ? 0.72 : 1.1), rz = r * (tall ? 1.2 : 0.96);
  // (spaced along the ring, not by angle, so nobody is squeezed where it is flatter)
  const at = (a) => [Math.sin(a) * rx, -Math.cos(a) * rz], run = [0], N = 240;
  for (let i = 1; i <= N; i++) { const [x, z] = at(-half + ((i - 1) / N) * 2 * half), [u, v] = at(-half + (i / N) * 2 * half); run.push(run[i - 1] + Math.hypot(u - x, v - z)); }
  return Array.from({ length: count }, (_, k) => {
    if (n === 1) return at(-half);
    const want = (k / (n - 1)) * run[N], i = Math.max(1, run.findIndex((d) => d >= want - 1e-6)), f = (want - run[i - 1]) / (run[i] - run[i - 1] || 1);
    return at(-half + ((i - 1 + f) / N) * 2 * half);
  });
}

export async function createFireside({ stage, photoOf, onLost }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gp-view'; canvas.setAttribute('aria-hidden', 'true');
  const phone = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  let saved = null; try { saved = localStorage.getItem('garden.graphics.v1'); } catch {}
  const query = new URLSearchParams(location.search), governor = policy(choice(query, saved), phone, Number(query.get('dpr')));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); // (throws where there is no 3D)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); onLost?.(); });

  const world = await createCampfire({ phone, dense: clamp(governor.profile.density * 1.1, 0.4, 1) });
  renderer.toneMappingExposure = world.exposure;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
  scene.background = new THREE.Color(world.background); scene.fog = new THREE.FogExp2(...world.fog); scene.add(world.root);

  // ---- who sits where ---------------------------------------------------------------------------------------------------------
  const chairs = new Map(); // s -> { el, talk, hand, quiet, cushion, ring, at, face, look }
  const layer = document.createElement('div'); // (people.js would hang its own names here: gather.js has them already)
  const people = createPeople({ scene, camera, lit: world.lit, layer, photoOf, sight: 60, pose });
  const cushionShape = tufted(0.42, 0.15), ringShape = new THREE.RingGeometry(0.42, 0.6, 56).rotateX(-Math.PI / 2);
  const speakers = () => [...chairs].filter(([, c]) => c.talk && !c.quiet);
  let order = '';

  function chair(card) {
    const own = [card?.look?.cloak, card?.color].find((c) => /^#[0-9a-f]{6}$/i.test(c || '')) || '#7a3650', color = new THREE.Color(own);
    const hsl = {}; color.getHSL(hsl); color.setHSL(hsl.h, Math.min(0.62, hsl.s), clamp(hsl.l, 0.2, 0.42));
    const cushion = new THREE.Mesh(cushionShape.velvet, velvet(`#${color.getHexString()}`, { gold: phone ? 0 : 0.5, seed: 5 + chairs.size })); cushion.receiveShadow = true; cushion.add(new THREE.Mesh(cushionShape.cord, cordPaint()));
    const ring = new THREE.Mesh(ringShape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; uniform float uK; void main() { float l = (length(vP.xz) - 0.42) / 0.18; gl_FragColor = vec4(vec3(0.32, 1.0, 0.46) * uK * pow(max(1.0 - l, 0.0), 1.6), 1.0); }' }));
    const aura = glow(new THREE.Vector3(), 2.1, '#7dffa0', 0);
    scene.add(cushion, ring, aura);
    return { cushion, ring, aura, talk: false, hand: false, quiet: false, k: 0, up: 0, turn: 0, nod: 0, at: null, look: 0, color: own };
  }
  /** Everyone here, you first: [{ s, pub, card, el, talk, hand, quiet }]. */
  function seat(list) {
    for (const [s, c] of chairs) if (!list.some((x) => x.s === s)) { scene.remove(c.cushion, c.ring, c.aura); c.cushion.material.map.dispose(); c.cushion.material.dispose(); c.ring.material.dispose(); chairs.delete(s); people.remove(s); }
    const tall = innerHeight > innerWidth * 1.15, at = seatsRound(list.length, tall), now = list.map((x) => x.s).join() + tall;
    list.forEach((x, i) => {
      let c = chairs.get(x.s); const fresh = !c;
      if (fresh) { chairs.set(x.s, (c = chair(x.card))); if (started) world.leap(); }
      Object.assign(c, { el: x.el, talk: x.talk, hand: x.hand, quiet: x.quiet, mine: i === 0 });
      const [px, pz] = at[i], face = Math.atan2(-px, -pz), where = { p: [px, 0.1, pz], r: face, a: 'sit' };
      c.goal = [px, pz]; c.face = face; if (!c.at) c.at = new THREE.Vector3(px, 0, pz);
      const print = JSON.stringify([x.card?.name, x.card?.fig, x.card?.look, x.card?.color, x.card?.familiar]);
      if (fresh) people.add({ s: x.s, pub: x.pub, card: x.card || {}, at: where });
      else people.update(x.s, { ...(print !== c.print ? { card: x.card || {} } : {}), ...where });
      c.print = print;
    });
    if (now !== order) { order = now; reach = Math.max(tall ? 1.5 : 1.95, ...at.map(([x]) => Math.abs(x))); depth = Math.max(1.6, ...at.map(([, z]) => Math.abs(z))); world.company(reach, depth); }
  }
  /** Laid over how someone sits: a hand held up, a look toward whoever is talking, a little life while they talk. */
  function pose(p, dt) {
    const c = chairs.get(p.s); if (!c) return;
    const P = p.poser, t = time.value, ease = Math.min(1, dt * 3.2);
    c.up += ((c.hand ? 1 : 0) - c.up) * Math.min(1, dt * 5);
    if (c.up > 0.01) { P.aim('upperarm_r', 'lowerarm_r', UP, c.up); P.aim('lowerarm_r', 'hand_r', UP, c.up); }
    const others = speakers().filter(([s]) => s !== p.s), to = others.length === 1 ? others[0][1].at : null;
    const want = to ? clamp(wrap(Math.atan2(to.x - p.pos.x, to.z - p.pos.z) - p.yaw), -1.15, 1.15) : calm ? 0 : 0.16 * Math.sin(t * 0.21 + p.pos.x * 3);
    c.turn += (want - c.turn) * ease;
    c.nod += ((c.talk && !c.quiet && !calm ? 1 : 0) - c.nod) * ease;
    P.turn('spine_03', Y, c.turn * 0.16); P.turn('neck_01', Y, c.turn * 0.34); P.turn('Head', Y, c.turn * 0.42);
    if (c.nod > 0.01) { P.turn('Head', X, 0.055 * c.nod * Math.sin(t * 5.1 + p.pos.z)); P.turn('spine_02', X, 0.025 * c.nod * Math.sin(t * 2.3)); }
    // (down onto the cushion: a Wardrobe figure's legs are longer than hers)
    p.body.position.y -= (c.sunk = (p.dressed ? 0.21 : 0.13) * (p.poses.drop / 0.62));
  }

  // ---- the eye: over your shoulder, turned by dragging, nearer and further with the wheel or two fingers -------------------------
  const eye = { yaw: 0, pitch: 0, zoom: 1, tyaw: 0, tpitch: 0, tzoom: 1, dist: 0 }, held = new Map();
  let reach = 1.95, depth = 1.9, moved = 0, spread = 0;
  const free = (e) => !e.target.closest?.('.gp-head,.gp-toast,a,input');
  const down = (e) => { if (!running || !free(e)) return; held.set(e.pointerId, [e.clientX, e.clientY]); if (held.size === 1) moved = 0; else { moved = 99; spread = 0; } };
  const move = (e) => {
    const was = held.get(e.pointerId); if (!was) return;
    const dx = e.clientX - was[0], dy = e.clientY - was[1]; held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size > 1) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) zoom(spread / d); spread = d; return; }
    moved += Math.hypot(dx, dy); if (moved < 6) return;
    eye.tyaw = clamp(eye.tyaw - (dx / stage.clientWidth) * 2.2, -WEDGE, WEDGE); eye.tpitch = clamp(eye.tpitch + (dy / stage.clientHeight) * 1.1, -0.2, 0.5);
  };
  const lift = (e) => { held.delete(e.pointerId); spread = 0; };
  const zoom = (k) => { eye.tzoom = clamp(eye.tzoom * k, 0.5, 1.3); };
  stage.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  stage.addEventListener('wheel', (e) => { if (running && free(e)) { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -80, 80) * 0.0022)); } }, { passive: false });
  // (a drag that began on someone doesn't open them)
  stage.addEventListener('click', (e) => { if (running && moved >= 6 && free(e)) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
  const aim = new THREE.Vector3();
  // (the bar and the notes lie over the picture: the fire stays in the middle of what they leave free)
  const over = { right: 0, below: 0, tr: 0, tb: 0, seen: 0 }, room = stage.parentElement;
  function measure() {
    const S = stage.getBoundingClientRect(), lap = (q) => { const el = room?.querySelector(q); return el && !el.hidden ? el.getBoundingClientRect() : null; }, bar = lap('.gp-bar'), panel = lap('.gp-panel');
    over.tb = bar ? clamp(S.bottom - bar.top, 0, S.height * 0.3) : 0; over.tr = panel && panel.width < S.width * 0.6 ? clamp(S.right - panel.left, 0, S.width * 0.6) : 0;
  }
  function placeCamera(dt) {
    if (!dt || over.seen++ % 4 === 0) measure();
    const W = stage.clientWidth || 1, H = stage.clientHeight || 1, k = dt ? Math.min(1, dt * 5) : 1; over.right += (over.tr - over.right) * k; over.below += (over.tb - over.below) * k;
    const free = W - over.right, tall = H - over.below, aspect = free / tall;
    camera.aspect = W / H; camera.setViewOffset(W, H, over.right / 2, over.below / 2, W, H); camera.fov = aspect < 0.8 ? 54 : 40;
    const v = Math.tan((camera.fov * Math.PI) / 360), tilt = aspect < 0.8 ? 0.33 : 0.15 + Math.min(0.12, chairs.size * 0.01);
    // (far enough for the whole ring to fit across, the nearest being the widest, and from front to back)
    const fit = Math.max((reach + 0.42) / ((v * free) / H) + depth * (aspect < 0.8 ? 0.1 : 0.42), (depth * Math.sin(tilt) + 1.05) / ((v * tall) / H) + depth * 0.5, 4.6);
    for (const n of ['yaw', 'pitch', 'zoom']) eye[n] += (eye['t' + n] - eye[n]) * k;
    eye.dist += (fit * eye.zoom - eye.dist) * k;
    const sway = calm ? 0 : Math.sin(time.value * 0.13) * 0.025, yaw = eye.yaw + sway, pitch = clamp(tilt + eye.pitch, 0.08, 0.85), d = Math.min(eye.dist, 15);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, 0.72 + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    aim.set(0, aspect < 0.8 ? 1.75 : 1.32, 0); camera.lookAt(aim); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  // ---- names over heads ---------------------------------------------------------------------------------------------------------
  const top = new THREE.Vector3(), foot = new THREE.Vector3();
  function placeNames() {
    const W = stage.clientWidth, H = stage.clientHeight, rows = [];
    for (const [s, c] of chairs) {
      const p = people.people.get(s); if (!p || !c.el) continue;
      const stood = p.body ? (p.dressed ? 1.98 : 1.86) - p.poses.drop - (c.sunk || 0) : SEATED;
      top.set(p.pos.x, p.pos.y + stood, p.pos.z); foot.set(p.pos.x, 0, p.pos.z);
      const z = top.distanceTo(camera.position); top.project(camera); foot.project(camera);
      const x = ((top.x + 1) / 2) * W, y = ((1 - top.y) / 2) * H, low = ((1 - foot.y) / 2) * H;
      c.el.classList.toggle('there', !!p.body);
      rows.push({ el: c.el, x, y, z, high: Math.max(30, low - y), wide: c.wide });
      if (!c.wide || c.name !== c.el.firstChild.textContent) { c.name = c.el.firstChild.textContent; c.wide = c.el.firstChild.offsetWidth; }
    }
    // (nearest first; a name that would lie on another steps up over it)
    rows.sort((a, b) => a.z - b.z);
    const laid = [];
    rows.forEach((r, i) => {
      const half = (r.wide || 60) / 2, x = clamp(r.x, half + 6, W - over.right - half - 6); let y = Math.max(112, r.y);
      for (let n = 0; n < 6; n++) { const hit = laid.find((q) => Math.abs(q.x - x) < q.half + half + 3 && y < q.y + 25 && y > q.y - q.high + 3); if (!hit) break; y = hit.y - hit.high + 2; }
      laid.push({ x, y, half, high: r.el.querySelector('.gp-raised') ? 64 : 28, r });
      const st = r.el.style; st.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; st.zIndex = String(30 - i);
      st.setProperty('--bw', `${Math.round(r.high * 0.8)}px`); st.setProperty('--bh', `${Math.round(r.high)}px`); st.setProperty('--by', `${(r.y - y).toFixed(1)}px`); st.setProperty('--bx', `${(r.x - x).toFixed(1)}px`);
    });
    // (what someone wrote stays inside the picture, and above any name or hand it would cover)
    for (const q of laid) {
      const word = q.r.el.querySelector('.gp-word'); if (!word) continue;
      const w = word.offsetWidth / 2, h = word.offsetHeight, x = clamp(q.x, w + 8, Math.max(w + 8, W - over.right - w - 10)); let low = q.y - q.high - 6;
      for (let n = 0; n < 4; n++) { const hit = laid.find((o) => o !== q && Math.abs(o.x - x) < o.half + w && o.y > low - h && o.y - o.high < low); if (!hit) break; low = hit.y - hit.high - 4; }
      low = Math.max(low, h + 74); word.style.setProperty('--wx', `${(x - q.x).toFixed(1)}px`); word.style.bottom = `${(q.y - low).toFixed(1)}px`;
    }
  }

  // ---- the loop -------------------------------------------------------------------------------------------------------------------
  const finish = createFinish(renderer, world.finish);
  function fit() {
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, governor.ratio(devicePixelRatio || 1, W, H) * (governor.adaptive ? (phone ? 1.5 : 1.3) : 1))); renderer.setSize(W, H, false); world.setView(renderer.domElement.height);
  }
  let running = false, started = false, last = 0, frames = 0, ask = 0;
  function tick(dt) {
    if (!calm) time.value += dt;
    placeCamera(dt); world.update(dt);
    people.tick(dt, { see: false });
    for (const [s, c] of chairs) {
      const p = people.people.get(s); if (!p) continue;
      c.at.copy(p.pos); c.cushion.position.set(p.pos.x, 0, p.pos.z); c.ring.position.set(p.pos.x, 0.02, p.pos.z); c.aura.position.set(p.pos.x, 0.75, p.pos.z);
      c.k += ((c.talk && !c.quiet ? 1 : 0) - c.k) * Math.min(1, dt * 8);
      c.ring.visible = c.aura.visible = c.k > 0.01; c.ring.material.uniforms.uK.value = c.k * (calm ? 1 : 0.85 + 0.15 * Math.sin(time.value * 6)); c.aura.material.opacity = c.k * 0.2;
    }
    if (frames < 3 || frames % (governor.lean ? 12 : phone ? 8 : chairs.size > 8 ? 8 : 4) === 0) renderer.shadowMap.needsUpdate = true;
    world.w.before(renderer, scene, camera);
    finish.render(scene, camera); placeNames(); frames++;
  }
  function loop(now) {
    if (!running) return;
    ask = requestAnimationFrame(loop);
    if (document.hidden) { last = now; return; }
    const ms = now - last; last = now;
    if (governor.sample(ms)) fit();
    tick(Math.min(0.1, ms / 1000));
  }
  function stop() { running = false; cancelAnimationFrame(ask); held.clear(); canvas.remove(); }
  const seen = new ResizeObserver(() => { if (running) { fit(); if (started) tick(0); } }); seen.observe(stage);
  return {
    seat, stop, people, world, camera, renderer, eye, tick,
    get running() { return running; },
    talk(s, on) { const c = chairs.get(s); if (c) c.talk = on; },
    gesture(s, name) { people.gesture(s, name); if (name === 'joy') world.leap(); },
    /** The picture goes up behind the names once its first frame is ready. */
    async start() {
      stage.prepend(canvas); running = true; fit(); placeCamera(0);
      await Promise.race([people.loadTemplate(), new Promise((r) => setTimeout(r, 9000))]);
      if (!started) await finish.ready(scene, camera);
      if (!running) return false;
      tick(0.016); tick(0.016); started = true;
      last = performance.now(); ask = requestAnimationFrame(loop);
      return true;
    },
    clear() { seat([]); },
  };
}
