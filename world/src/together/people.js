// The other people in a place: each one walks as their own figure, with their familiar beside them, their name above, and
// what they say for a moment over it. Someone who dressed their figure in the Wardrobe walks as it (their card's `fig`,
// read with GardenProfile.figureOf; its pieces load only when someone like that is here); anyone else walks as Lumina's
// body on the same skeleton, in their own cloak and hair colours.
// Movement arrives about eight times a second and is eased between; gestures and poses are laid over the clips.
import * as THREE from '../../vendor/three/three.module.js';
import { clone as cloneSkinned } from '../../vendor/three/addons/utils/SkeletonUtils.js';
import { figure } from '../places/lumina.js';
import { createSprings } from '../figure/springs.js';
import { BODY, ROBE, HAIR } from '../figure/lumina-body.js';
import { loadClipLibrary } from '../figure/flight/character.js';
import { createAloft } from './aloft.js';
import { createFamiliar } from './familiars.js';
import { poser, poseStack } from './poses.js';

const HAIR_TINT = /* glsl */ `
  if (uHairMix > 0.0 && vClothPos.y > 0.95) {
    float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b));
    float silver = (1.0 - smoothstep(0.05, 0.14, mx - mn)) * smoothstep(0.2, 0.45, mx);
    float lum = dot(base, vec3(0.3, 0.59, 0.11));
    base = mix(base, uHair * (0.3 + lum * 1.35), silver * uHairMix);
  }
`;
const linear = (hex) => new THREE.Color(hex);
/** A cloak colour as the robe dye the figure's shader expects (see figure/wardrobe.js). */
function cloakDye(hex) { const c = linear(hex); return new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(2.3).addScalar(0.08); }
/** The robe colour someone wears: their look's cloak, or else their profile colour. */
const cloakOf = (card) => [card?.look?.cloak, card?.color].find((c) => /^#[0-9a-f]{6}$/i.test(c || '')) || '';
const GESTURE_TIME = { wave: 2.6, bow: 2.4, heart: 2.4, joy: 1.9, nod: 1.3, think: 3, clap: 2.4, namaste: 3, stretch: 3.2 };
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// world: for a place whose ground turns under whoever walks (world/src/planet/me.js, placing()): it says where a place on
// the planet is in the picture now, which way is up there, and what carries over as it turns. wear(p): more to put on a figure.
export function createPeople({ scene, camera, lit, layer, onPick, photoOf = () => '', flat = false, sight = 28, flight, pose, world = null, wear }) {
  const people = new Map(); // s -> person
  let template = null, loading = null, failed = false, clock = 0;
  let own = null, ownLoading = null, ownFailed = false; // (the Wardrobe's figures: the starter man, dressed by makeBody)
  const DEFAULT_LIT = { sun: new THREE.Vector3(0.4, 0.6, -0.7).normalize(), sunColor: new THREE.Color('#ffc890').multiplyScalar(1.5), sky: new THREE.Color('#9fb3c4'), lamp: new THREE.Vector3(0, 3, 0), lampColor: new THREE.Color('#ffdcb0') };

  function loadTemplate() {
    if (!loading) loading = figure(lit || DEFAULT_LIT, 'starter-man-clips.glb').then((f) => { template = f; return f; }).catch((e) => { failed = true; console.warn('[together] figures', e); return null; });
    return loading;
  }

  // (flat: a place without lamps, the meadow, where the Wardrobe's figures are given their light and shade as paint)
  function loadOwn() {
    ownLoading ??= Promise.all([import('../figure/man.js'), import('../places/avatar.js'), flat ? import('../places/companion.js').catch(() => ({})) : {}])
      .then(async ([M, A, C]) => (own = { makeBody: A.makeBody, flatten: typeof C.flatten === 'function' ? C.flatten : null, man: await M.loadMan({ base: new URL('../../figure/', import.meta.url).href }) }))
      .catch((e) => { ownFailed = true; console.warn('[together] own figures', e); return null; });
    return ownLoading;
  }
  const figureOf = (card) => window.GardenProfile?.figureOf?.(card) || null;
  /** Which figure someone should walk as: their card's fig, or '' for Lumina's body. */
  const wanted = (card) => (!ownFailed && figureOf(card) ? card.fig : '');

  /** Someone's own figure from the Wardrobe, on a copy of the starter man (whose clips are the same as hers). */
  function makeOwn(fig) {
    const body = cloneSkinned(own.man.object), bones = {}, meshes = [];
    body.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });
    for (const m of meshes) m.visible = false;
    const dress = own.makeBody(fig, meshes[0].skeleton, { fine: 0.5 });
    body.add(dress.object);
    if (flat && own.flatten) {
      own.flatten(body);
      // (a light they carry is laid over the picture without touching the frame's alpha, as for your own figure there:
      // valley/self.js)
      body.traverse((o) => {
        if (!o.isSprite) return;
        Object.assign(o.material, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
        o.material.needsUpdate = true;
      });
    }
    const mixer = new THREE.AnimationMixer(body), clips = own.man.clips, actions = {};
    for (const [name, clip] of [['idle', clips.Idle], ['walk', clips.Walk], ['run', clips.Jog || clips.Run], ['jump', clips.Jump_Loop]]) if (clip) actions[name] = mixer.clipAction(clip);
    actions.idle?.play();
    const P = poser(body, bones);
    return { body, bones, mat: null, dress, springs: null, mixer, actions, motion: own.man.motion, fit: own.man.pelvisFit, air: null, poser: P, poses: poseStack(P) };
  }

  /** Puts someone in the figure their card asks for (again, when that changed). */
  async function dress(p) {
    let want = wanted(p.card);
    if (p.body && p.dressed === want) return;
    if (want && !own) await loadOwn();
    if (!template && !failed && !(want && own)) await loadTemplate();
    if (people.get(p.s) !== p) return; // left while loading
    want = wanted(p.card); // (their card may have changed meanwhile)
    if (p.body && p.dressed === want) return;
    const next = want && own ? makeOwn(figureOf(p.card)) : template ? makeBody(p.card) : null;
    if (!next) return;
    undress(p);
    Object.assign(p, next, { dressed: want && own ? want : '', playing: 'idle' });
    wear?.(p);
    p.body.position.copy(p.pos); p.body.rotation.y = p.yaw;
    scene.add(p.body);
    p.springs?.reset?.();
    if (p.target?.a === 'fly') wings(p);
  }
  function undress(p) {
    if (!p.body) return;
    scene.remove(p.body); p.mixer.stopAllAction(); p.mat?.dispose(); p.dress?.dispose();
    p.body = p.mat = p.dress = p.air = null;
  }

  function makeBody(card) {
    const t = template, body = cloneSkinned(t.man.object), bones = {}, meshes = [];
    body.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });
    const base = t.man.meshes[0].material, mat = base.clone();
    // (share the painting and the place's light; only the dyes are this person's)
    for (const k of Object.keys(base.uniforms)) if (k !== 'uCloth' && k !== 'uVoice' && k !== 'uRound') mat.uniforms[k] = base.uniforms[k];
    mat.uniforms.uVoice = { value: 0 }; mat.uniforms.uRound = { value: 0 };
    mat.uniforms.uCloth = { value: cloakOf(card) ? cloakDye(cloakOf(card)) : new THREE.Vector3().fromArray(base.uniforms.uCloth.value) };
    mat.uniforms.uHair = { value: new THREE.Vector3(1, 1, 1) }; mat.uniforms.uHairMix = { value: 0 };
    mat.fragmentShader = 'uniform vec3 uHair; uniform float uHairMix;\n' + base.fragmentShader.replace('float hi = max(base.r', HAIR_TINT + '\n  float hi = max(base.r');
    if (card.look?.hair) { const c = linear(card.look.hair); mat.uniforms.uHair.value.set(c.r, c.g, c.b); mat.uniforms.uHairMix.value = 0.85; }
    for (const m of meshes) { m.material = mat; m.frustumCulled = false; m.castShadow = true; }
    let chains = null;
    body.traverse((o) => { if (o.userData?.chains) chains = o.userData.chains; });
    const springs = chains ? createSprings(body, bones, [...(chains.robe ?? []).map((names) => ({ names, ...ROBE })), ...(chains.hair ?? []).map((names) => ({ names, ...HAIR }))], BODY) : null;
    const mixer = new THREE.AnimationMixer(body), clips = t.man.clips, motion = t.man.motion;
    const actions = {};
    for (const [name, clip] of [['idle', clips.Idle], ['walk', clips.Walk], ['run', clips.Jog || clips.Run], ['jump', clips.Jump_Loop]]) if (clip) actions[name] = mixer.clipAction(clip);
    actions.idle?.play();
    const P = poser(body, bones);
    return { body, bones, mat, springs, mixer, actions, motion, fit: t.man.pelvisFit, air: null, poser: P, poses: poseStack(P) };
  }

  function tag(p) {
    const el = document.createElement('div');
    el.className = 'tg-tag';
    el.tabIndex = -1;
    const row = document.createElement('span'), face = document.createElement('span'), name = document.createElement('b'), sub = document.createElement('small'), say = document.createElement('p');
    row.className = 'tg-tag-row'; face.className = 'tg-tag-face';
    row.append(face, name);
    el.append(row, sub, say);
    el.addEventListener('click', () => onPick?.(p.s));
    layer.append(el);
    return { el, face, name, sub, say, sayUntil: 0 };
  }
  function paintTag(p) {
    p.tag.name.textContent = p.card.name || p.card.id;
    p.tag.name.style.color = /^#[0-9a-f]{6}$/i.test(p.card.color || '') ? p.card.color : '';
    const fam = p.card.familiar;
    p.tag.sub.textContent = [p.card.pronouns, fam?.name ? `with ${fam.name}` : ''].filter(Boolean).join(' · ');
    const av = window.GardenProfile?.avatar?.({ card: p.card, pub: p.pub, photo: photoOf(p.pub), size: 26 });
    p.tag.face.replaceChildren(...(av ? [av] : []));
  }

  async function add({ s, pub, card, at }) {
    if (people.has(s)) return update(s, { card, ...(at || {}) });
    const p = { s, pub, card, target: at ? { go: [0, 0, 0], spin: 0, ...at } : null, pos: new THREE.Vector3(), yaw: 0, anim: 'idle', playing: 'idle', gesture: null, ready: false };
    people.set(s, p);
    p.tag = tag(p); paintTag(p);
    p.familiar = createFamiliar(card.familiar || { kind: 'wisp', color: card.look?.glow || '#ffd27a' }, { flat, world, wear: wear && ((body) => wear({ body })) });
    scene.add(p.familiar.group);
    if (at?.p) { if (world) { world.at(at.p, p.pos); p.yaw = world.yaw(at.p, at.r || 0); } else { p.pos.fromArray(at.p); p.yaw = at.r || 0; } }
    await dress(p);
    p.ready = true;
  }
  function update(s, { card, p: at, r, a, k, v }) {
    const p = people.get(s);
    if (!p) return;
    if (card) {
      const dyed = JSON.stringify(card.look || {}) !== JSON.stringify(p.card.look || {}) || card.color !== p.card.color, fam = JSON.stringify(card.familiar || {}) !== JSON.stringify(p.card.familiar || {});
      p.card = card; paintTag(p);
      if (p.ready) dress(p);
      if (dyed && p.mat) { p.mat.uniforms.uCloth.value.copy(cloakOf(card) ? cloakDye(cloakOf(card)) : new THREE.Vector3(1, 1, 1)); if (card.look?.hair) { const c = linear(card.look.hair); p.mat.uniforms.uHair.value.set(c.r, c.g, c.b); p.mat.uniforms.uHairMix.value = 0.85; } else p.mat.uniforms.uHairMix.value = 0; }
      if (fam) { scene.remove(p.familiar.group); p.familiar.dispose(); p.familiar = createFamiliar(card.familiar || { kind: 'wisp' }, { flat, world, wear: wear && ((body) => wear({ body })) }); scene.add(p.familiar.group); }
    }
    if (at) {
      // (in the air someone covers metres between two words from the room: how fast they go and turn says where they are meanwhile)
      const was = p.target, gap = was?.t ? clock - was.t : 0, known = a === 'fly' && was?.a === 'fly' && gap > 0.04 && gap < 1.5;
      p.target = { p: at, r: r ?? 0, a: a || 'idle', k: k || null, v: v || 0, t: clock, go: known ? at.map((x, i) => (x - was.p[i]) / gap) : [0, 0, 0], spin: known ? wrap((r ?? 0) - was.r) / gap : 0 };
      if (a === 'fly') wings(p);
    }
  }
  function remove(s) {
    const p = people.get(s);
    if (!p) return;
    people.delete(s);
    p.tag.el.remove();
    scene.remove(p.familiar.group); p.familiar.dispose();
    undress(p);
  }
  function gesture(s, name) { const p = people.get(s); if (p && GESTURE_TIME[name]) p.gesture = { name, t: 0, dur: GESTURE_TIME[name] }; }
  function say(s, text) { const p = people.get(s); if (!p) return; p.tag.say.textContent = text; p.tag.sayUntil = performance.now() / 1000 + Math.min(9, 3.5 + text.length * 0.06); p.tag.el.classList.add('saying'); }

  /** The flight clips, fetched the first time someone here takes off. */
  async function wings(p) {
    if (p.air || !p.body) return;
    const { body, fit } = p, lib = await loadClipLibrary();
    if (p.body === body) p.air ??= createAloft(body, lib, { pelvisFit: fit, tuning: flight });
  }

  world?.carried.push((move) => { for (const p of people.values()) { move(p.pos); p.familiar?.carry?.(move); } });
  const head = new THREE.Vector3(), upward = new THREE.Vector3(), gone = new THREE.Vector3(), still = { flying: false, go: [0, 0, 0], spin: 0 }, hover = { ...still, flying: true };
  /** Each frame, before the picture is drawn. */
  function tick(dt, { see = true } = {}) {
    clock += dt;
    const near = [...people.values()].filter((p) => p.body).map((p) => [p, p.pos.distanceToSquared(camera.position)]).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([p]) => p);
    for (const p of people.values()) {
      const t = p.target, age = t?.t ? clock - t.t : 9;
      if (t) {
        const want = THREE.MathUtils.clamp(dt * 9, 0, 1), since = age < 0.3 ? age : Math.max(0, 0.6 - age);   // (no word for a while: they are where they last said)
        if (world) world.at(t.p, head); else head.fromArray(t.p);
        if (since) head.addScaledVector(gone.fromArray(t.go), since);
        if (p.pos.distanceTo(head) > (t.a === 'fly' ? 45 : 6)) p.pos.copy(head); else p.pos.lerp(head, want);
        p.yaw += wrap((world ? world.yaw(t.p, t.r) : t.r) + (t.spin ?? 0) * since - p.yaw) * want;
        p.anim = t.a;
      }
      const flying = p.anim === 'fly', moving = flying || p.anim === 'walk' || p.anim === 'run';
      p.familiar.update(dt, p.pos, p.yaw, moving, flying);
      if (!p.body) { continue; }
      // the clip under everything
      const want = p.anim === 'run' ? 'run' : p.anim === 'walk' ? 'walk' : p.anim === 'jump' || flying ? 'jump' : 'idle';
      if (want !== p.playing && p.actions[want]) { const next = p.actions[want].reset().play(); p.actions[p.playing]?.crossFadeTo(next, 0.25, false); p.playing = want; }
      if (want === 'walk' && p.actions.walk) p.actions.walk.timeScale = THREE.MathUtils.clamp((t?.v || 1.3) / (p.motion.Walk?.speed || 1.3), 0.5, 1.6);
      if (want === 'run' && p.actions.run) p.actions.run.timeScale = THREE.MathUtils.clamp((t?.v || 3) / ((p.motion.Jog || p.motion.Run)?.speed || 3), 0.6, 1.5);
      p.mixer.update(dt);
      p.air?.update(dt, !flying ? still : age < 0.4 ? { flying, go: t.go, spin: t.spin } : hover);
      if (p.air?.on) p.air.place(p.pos, p.yaw);
      else { p.body.position.copy(p.pos); if (world) world.tilt(p.pos, p.yaw, p.body.quaternion); else p.body.rotation.set(0, p.yaw, 0); p.body.updateMatrixWorld(true); }
      p.dress?.update(dt); // (what a Wardrobe figure carries: the lantern hangs straight, wings flutter)
      // a pose held (sitting, yoga) or the way they fly, and a gesture over it
      const drop = p.poses.apply(t?.k || (p.anim === 'sit' ? 'sit' : null), dt, clock);
      p.air?.apply();
      if (p.gesture) {
        const g = p.gesture; g.t += dt;
        const k = Math.min(ease(g.t / 0.45), ease((g.dur - g.t) / 0.5));
        p.poser.apply(g.name, k, g.t);
        if (g.t >= g.dur) p.gesture = null;
      }
      pose?.(p, dt); // (what a page lays over the rest: a look toward whoever talks, a raised hand)
      if (drop) { if (world) p.body.position.addScaledVector(world.up(p.pos, upward), -drop); else p.body.position.y -= drop; p.body.updateMatrixWorld(true); }
      // (two people arriving at a place's door stand in one spot: nobody's view opens inside someone else's head)
      const up = camera.position.y - p.pos.y;
      p.body.visible = up < -0.3 || up > 2.3 || Math.hypot(camera.position.x - p.pos.x, camera.position.z - p.pos.z) > 0.8;
      if (near.includes(p)) p.springs?.update(dt, p.air?.on ? p.air.breeze : null, () => p.pos.y);
    }
    // the names
    const w = innerWidth, h = innerHeight;
    for (const p of people.values()) {
      const el = p.tag.el;
      if (p.tag.sayUntil && performance.now() / 1000 > p.tag.sayUntil) { p.tag.sayUntil = 0; el.classList.remove('saying'); }
      head.copy(p.pos); const tall = p.body ? 1.95 - p.poses.drop : 1.4; if (world) head.addScaledVector(world.up(p.pos, upward), tall); else head.y += tall;
      const d = head.distanceTo(camera.position);
      const hidden = !!world && !world.seen(head, camera.position);
      head.project(camera);
      const show = see && !hidden && head.z < 1 && d < sight && Math.abs(head.x) < 1.15 && Math.abs(head.y) < 1.15;
      el.hidden = !show;
      if (!show) continue;
      el.style.transform = `translate(${((head.x + 1) / 2) * w}px, ${((1 - head.y) / 2) * h}px) translate(-50%, -100%) scale(${THREE.MathUtils.clamp(6 / d, 0.62, 1)})`;
      el.style.opacity = String(THREE.MathUtils.clamp((sight - d) / 8, 0, 1));
    }
  }

  return {
    people, add, update, remove, gesture, say, tick, loadTemplate,
    /** Someone's picture arrived or changed. */
    repaint(pub) { for (const p of people.values()) if (p.pub === pub) paintTag(p); },
    clear() { for (const s of [...people.keys()]) remove(s); },
    get count() { return people.size; },
  };
}
