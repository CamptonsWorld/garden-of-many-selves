import { fabric, robeTint } from '../world/src/figure/wardrobe.js';
// Lumina, alive in her bubble: the same figure that walks the 3D valley (a lighter copy of her, 26k triangles and
// smaller textures, about 2.5 MB with her clips), standing in the round portrait on the home page and in the guide
// button on every page. Her hair and robe swing on their springs, a few gold motes drift off her, and she does
// things: waves hello, talks while her words are up, lays a hand on her heart when you open her guide, looks
// toward your pointer, thinks while you choose, cheers, and grows sleepy when nothing happens for a while.
//
//   const lumina = await mountLumina3D();           // loads her (after the page) and starts the loop
//   lumina.mount(buttonEl, { frame: 'face' });       // a view of her inside an element (its <img> stays under it)
//   lumina.mount(portraitEl, { frame: 'bust' });
//   lumina.act('wave');                              // wave | talk | heart | joy | think | nod | bow | arrive
//
// Nothing here is needed for the page to work: if WebGL or the files aren't there, the picture stays.
import * as THREE from '../world/vendor/three/three.module.js';
import { finishPortrait, lipUniforms, moveLips, shadeMouth } from '../world/src/figure/portrait.js';
import { loadMan } from '../world/src/figure/man.js';
import { createSprings } from '../world/src/figure/springs.js';
import { BODY, ROBE, HAIR } from '../world/src/figure/lumina-body.js';
import { createTrails } from '../world/src/valley/trails.js';

const FIGURE = new URL('../world/figure/', import.meta.url).href;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// her paint, as in the valley but in a light of her own: a low warm sun from the front left, a lilac sky in the
// shade, a gold rim from behind, and the light at her throat glowing on its own
const vertex = /* glsl */ `
attribute float lipSide;
#include <common>
#include <skinning_pars_vertex>
${lipUniforms}
varying vec3 vClothPos;
uniform vec3 uCloth;
varying vec3 vN;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vUv = uv; vClothPos = position;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  ${moveLips}
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vView = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const fragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uSky;
${lipUniforms}
varying vec3 vClothPos;
uniform vec3 uCloth;
varying vec3 vN;
varying vec3 vView;
varying vec2 vUv;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(vView);
  bool back = dot(N, V) < 0.0;
  if (back) N = -N;
  vec3 base = texture2D(uMap, vUv, 0.6).rgb;
  ${fabric}
  float hi = max(base.r, max(base.g, base.b));
  bool gold = base.r > 0.55 && base.g > 0.45 && base.b < base.g * 0.7 && (hi - base.b) / hi > 0.35;
  float lit = smoothstep(-0.42, 0.55, dot(N, uSun));
  if (back) lit *= 0.63;
  vec3 litCol = base * uSunColor * 1.05;
  vec3 shadeCol = pow(base, vec3(1.1)) * uSky;
  vec3 col = mix(shadeCol, litCol, lit);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vec3(1.0, 0.78, 0.45) * base * rim * 0.48;
  if (gold) col = max(col, base * vec3(1.3, 1.12, 0.8));
  ${shadeMouth}
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// what each view shows: her face and shoulders in the small guide button, head to thigh in the portrait
const FRAMES = {
  face: { fov: 28, height: 0.0, distance: 1.2, side: 0.18, follow: 'Head', look: [0, -0.07, 0] },
  // close in (head to knee) in her guide, beside her speech bubble
  // in her guide panel: head to knee, standing on the panel itself (no backdrop of her own)
  guide: { fov: 26, height: 0.0, distance: 1.32, side: 0.1, follow: 'Head', look: [0.03, -0.01, 0], clear: true },
  // standing, head to toe, in the guide panel that opens when you click her
  stand: { fov: 30, height: 0.92, distance: 3.75, side: -0.35, follow: null, look: [-0.25, 0.92, 0] },
  bust: { fov: 30, height: 1.3, distance: 1.95, side: -0.3, follow: null, look: [0, 1.3, 0] },
  // the welcome on the home page: the whole screen, close on her head and shoulders, facing you, in the grove (no
  // backdrop of her own); on a tall phone screen the camera steps back until she's at least this wide (metres);
  // sharper than the small views (more pixels allowed)
  // just beyond the arch, on the map page: head to hem, standing on the woodland painting (no backdrop of her own)
  walk: { fov: 30, height: 1.1, distance: 2.75, side: 0.45, follow: null, look: [0, 1.1, 0], clear: true, maxPixels: 3.2e6 },
  welcome: { fov: 28, height: 1.47, distance: 1.55, side: 0, follow: null, look: [0, 1.47, 0], clear: true, minWidth: 0.46, maxPixels: 4.6e6 },
};

function backdrop() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(150, 92, 10, 128, 128, 190);
  r.addColorStop(0, '#f6d8a4');
  r.addColorStop(0.35, '#b99ac9');
  r.addColorStop(0.75, '#3d3a5c');
  r.addColorStop(1, '#141a24');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,236,170,1)');
  r.addColorStop(0.3, 'rgba(255,200,110,0.5)');
  r.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// in, held, out: 0 to 1 and back over a gesture's length
const envelope = (t, dur, inn = 0.35, out = 0.45) => Math.min(ease(t / inn), ease((dur - t) / out));

// detail: her full figure (lumina.glb: 90k triangles and full-size paint, about 7 MB) instead of the light copy, for
// her welcome, where she fills the screen; the same skeleton, so the same clips play on both
export async function mountLumina3D({ detail = false } = {}) {
  if (!window.WebGL2RenderingContext || navigator.connection?.saveData) throw new Error('no 3D here');
  // Probe the real drawing surface before fetching models. Some browsers
  // expose WebGL2RenderingContext but cannot allocate a context.
  const surface = document.createElement('canvas');
  const context = surface.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!context) throw new Error('WebGL 2 unavailable');
  const man = await loadMan({ base: FIGURE, man: detail ? 'lumina.glb' : 'lumina-bubble.glb', clips: 'bubble-clips.glb' });
  const map = man.meshes[0]?.material?.map;
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  const paint = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uCloth: { value: robeTint() }, uVoice: { value: 0 }, uRound: { value: 0 },
      uSun: { value: new THREE.Vector3(0.55, 0.45, 0.7).normalize() },
      uSunColor: { value: new THREE.Color(1.13, 1.01, 0.90) },
      uSky: { value: new THREE.Color(0.60, 0.55, 0.79) },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const changeLook = () => { paint.uniforms.uCloth.value = robeTint(); };
  addEventListener('garden:look',changeLook);
  addEventListener('hashchange',changeLook);
  for (const m of man.meshes) { finishPortrait(m, true); m.material = paint; m.frustumCulled = false; }

  const scene = new THREE.Scene();
  scene.background = backdrop();
  const body = man.object;
  scene.add(body);
  const bones = man.bones;

  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  heart.scale.setScalar(0.11);
  heart.position.set(0.072, 1.452, 0.095);
  body.add(heart);
  body.updateMatrixWorld(true);
  (bones.spine_03 ?? bones.Head).attach(heart);

  let chains = null;
  body.traverse((o) => { if (o.userData?.chains) chains = o.userData.chains; });
  const springs = chains ? createSprings(body, bones, [
    ...(chains.robe ?? []).map((names) => ({ names, ...ROBE })),
    ...(chains.hair ?? []).map((names) => ({ names, ...HAIR, drag: 0.54, wind: 0.045, carry: 0.95 })),
  ], BODY) : null;
  const trails = createTrails(man, springs, heart);
  scene.add(trails.group);
  // a breath of air, so her hair lifts now and then
  const air = (x, y, z, out) => out.set(0.25 + 0.2 * Math.sin(clock * 0.7), 0, 0.1 * Math.sin(clock * 0.43));

  // --- her clips: idle under everything, and a few whole moves the clips already have ---
  const mixer = new THREE.AnimationMixer(body);
  const clip = (n) => man.clips[n] && mixer.clipAction(man.clips[n]);
  const idle = clip('Idle');
  idle?.play();
  let playing = idle;
  function crossTo(action, fade = 0.5, once = false) {
    if (!action || action === playing) return;
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.play();
    playing?.crossFadeTo(action, fade, false);
    playing = action;
  }
  mixer.addEventListener('finished', (e) => { if (e.action === playing && playing !== idle) { idle.reset().play(); playing.crossFadeTo(idle, 0.6, false); playing = idle; } });

  // --- gestures laid over the clips: each turns a few bones toward where they should point (in her own space:
  // she faces +Z, her right hand is on -X), blended in and out ---
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  function setWorld(bone, q) {
    bone.parent.getWorldQuaternion(_pq).invert();
    bone.quaternion.copy(_pq.multiply(q));
    bone.updateMatrixWorld(true);
  }
  function aim(name, childName, dir, w) {
    const bone = bones[name], child = bones[childName];
    if (!bone || !child || w <= 0.001) return;
    bone.getWorldPosition(_a); child.getWorldPosition(_b);
    _q.setFromUnitVectors(_b.sub(_a).normalize(), _d.copy(dir).normalize());
    _q2.identity().slerp(_q, w);
    setWorld(bone, bone.getWorldQuaternion(_wq).premultiply(_q2));
  }
  function toward(name, childName, point, w) {
    const bone = bones[name];
    if (!bone || w <= 0.001) return;
    bone.getWorldPosition(_a);
    aim(name, childName, _d.copy(point).sub(_a), w);
  }
  function turn(name, axis, angle) {
    const bone = bones[name];
    if (!bone || Math.abs(angle) < 1e-4) return;
    _q2.setFromAxisAngle(axis, angle);
    setWorld(bone, bone.getWorldQuaternion(_wq).premultiply(_q2));
  }
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  // Sample the recorded or captioned phrase once per frame across all views.
  let voiceLevel = null, lvSmooth = 0, speaking = false;
  function articulate(dt) {
    const sample = voiceLevel?.();
    speaking = !!sample;
    const open = sample?.open ?? 0;
    const voice = paint.uniforms.uVoice, round = paint.uniforms.uRound;
    // Read the clip even while waving, bowing or pausing between lines.
    voice.value = THREE.MathUtils.damp(voice.value, open, open > voice.value ? 39 : 30, dt);
    round.value = THREE.MathUtils.damp(round.value, sample?.round ?? 0, 22, dt);
    lvSmooth = THREE.MathUtils.damp(lvSmooth, open, 11, dt);
  }
  const CHEST = v(-0.02, 1.36, 0.16), CHIN = v(0.0, 1.5, 0.12);
  const GESTURES = {
    // a wave of her right hand, forearm up and swinging
    wave: { dur: 2.6, pose(t, k) {
      aim('upperarm_r', 'lowerarm_r', v(-0.5, 0.08, 0.62), k);
      aim('lowerarm_r', 'hand_r', v(-0.08 + 0.32 * Math.sin(t * 9), 1, 0.35), k);
      turn('Head', Z, -0.08 * k);
    } },
    // talking: an open hand, small nods and tilts (with her voice, when one is playing: her head dips on each
    // syllable, as far as it's loud)
    talk: { dur: 3.6, pose(t, k) {
      const lv = speaking ? lvSmooth : -1;
      aim('upperarm_l', 'lowerarm_l', v(0.4, -0.78, 0.4), k);
      aim('lowerarm_l', 'hand_l', v(0.5, 0.18 + 0.12 * Math.sin(t * 3.1) + 0.1 * lv, 0.9), k);
      turn('Head', X, k * (lv >= 0 ? 0.03 * Math.sin(t * 2.3) + 0.075 * lv : 0.07 * Math.sin(t * 4.6)));
      turn('Head', Z, 0.06 * k * Math.sin(t * 1.7));
    } },
    // a hand on her heart and a small bow, when you open her guide
    heart: { dur: 2.4, pose(t, k) {
      for (const s of ['spine_01', 'spine_02', 'spine_03']) turn(s, X, 0.07 * k);
      turn('Head', X, 0.14 * k);
      aim('upperarm_r', 'lowerarm_r', v(-0.3, -0.75, 0.55), k);
      toward('lowerarm_r', 'hand_r', CHEST, k);
    } },
    bow: { dur: 2.2, pose(t, k) {
      for (const s of ['spine_01', 'spine_02', 'spine_03']) turn(s, X, 0.12 * k);
      turn('Head', X, 0.2 * k);
    } },
    // a cheer: both arms up and a little hop, twice
    joy: { dur: 1.9, pose(t, k) {
      for (const [s, x] of [['l', 1], ['r', -1]]) {
        aim(`upperarm_${s}`, `lowerarm_${s}`, v(0.62 * x, 0.5, 0.35), k);
        aim(`lowerarm_${s}`, `hand_${s}`, v(0.12 * x, 1, 0.3), k);
      }
      turn('Head', X, -0.12 * k);
      body.position.y = 0.06 * Math.abs(Math.sin(Math.min(t, 1.4) * Math.PI / 0.7)) * k;
    } },
    // thinking: a hand to her chin, her head tipped
    think: { dur: 3.0, pose(t, k) {
      aim('upperarm_l', 'lowerarm_l', v(0.22, -0.85, 0.5), k);
      toward('lowerarm_l', 'hand_l', CHIN, k);
      turn('Head', Z, 0.14 * k);
      turn('Head', X, -0.08 * k);
    } },
    // come with me: her right hand out, palm up, curling in toward her twice
    beckon: { dur: 3.4, pose(t, k) {
      const curl = Math.max(0, Math.sin(t * 4.2));
      aim('upperarm_r', 'lowerarm_r', v(-0.42, -0.8, 0.42), k);
      aim('lowerarm_r', 'hand_r', v(-0.45 + 0.3 * curl, -0.1 + 0.6 * curl, 0.9 - 0.25 * curl), k);
      turn('Head', Z, -0.1 * k);
      turn('spine_03', Y, -0.1 * k);
    } },
    // yes: two nods
    nod: { dur: 1.3, pose(t, k) {
      turn('neck_01', X, 0.1 * k * Math.max(0, Math.sin(t * 9.5)));
      turn('Head', X, 0.12 * k * Math.max(0, Math.sin(t * 9.5)));
    } },
  };

  // --- what she is doing ---
  let gesture = null, gt = 0, gdur = 0, clock = 0, quiet = 0, nextFlourish = 8 + Math.random() * 6, sleepy = false;
  let arrive = null; // { t, dur }: walking in from the side
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  // a move by name; `seconds` holds one for as long as it's wanted (she talks while her words are written out)
  function act(name, seconds) {
    if (name === 'arrive') { arrive = { t: 0, dur: 2.2 }; crossTo(clip('Walk'), 0.2); return; }
    if (name === 'lookaround') { crossTo(clip('Idle_LookAround'), 0.5, true); return; }
    if (!GESTURES[name]) return;
    wake();
    gesture = GESTURES[name]; gt = 0; gdur = seconds ?? gesture.dur;
  }
  function wake() {
    quiet = 0;
    if (sleepy) { sleepy = false; crossTo(idle, 0.8); }
  }

  // --- views ---
  // One WebGL renderer draws every view, each into a corner of its own off-page canvas, and each view's canvas on
  // the page copies its picture from there. (A renderer per view meant a WebGL context per view: opening each one
  // froze the page for most of a second, and each held its own copy of her textures and shaders.)
  const gl = new THREE.WebGLRenderer({ canvas: surface, context, alpha: true });
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.setPixelRatio(1);
  gl.setScissorTest(true);
  let glW = 0, glH = 0;
  function fitBuffer() {
    // big enough for the largest view on the page now (it shrinks again once a big view is gone)
    const w = Math.max(1, ...views.map((x) => x.w)), h = Math.max(1, ...views.map((x) => x.h));
    if (w !== glW || h !== glH) { gl.setSize(w, h, false); glW = w; glH = h; }
  }
  const views = [];
  surface.addEventListener('webglcontextlost', () => {
    stop();
    for (const view of views) {
      view.ready = false;
      view.host.classList.remove('lumi3d-on');
      if (view.f === FRAMES.walk) view.host.classList.add('painted');
    }
  });
  surface.addEventListener('webglcontextrestored', () => {
    views.forEach(view => render(view, true));
    start();
  });
  function mount(host, { frame = 'face', active = null } = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'lumi3d';
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    const ctx = canvas.getContext('2d');
    const f = FRAMES[frame] ?? FRAMES.face;
    const camera = new THREE.PerspectiveCamera(f.fov, 1, 0.05, 20);
    // zoom and pan: a view's owner can move its camera in or across (eased there)
    const view = { host, canvas, ctx, camera, f, on: true, active, w: 0, h: 0, ready: false, at: new THREE.Vector3(), zoom: 1, pan: 0, z: 1, x: 0 };
    view.io = new IntersectionObserver(([e]) => { view.on = e.isIntersecting; });
    view.io.observe(host);
    views.push(view);
    render(view, true);
    return view;
  }
  // a view that is no longer wanted (its element is leaving the page)
  function unmount(view) {
    const i = views.indexOf(view);
    if (i < 0) return;
    views.splice(i, 1);
    view.io.disconnect();
    view.canvas.remove();
    fitBuffer();
  }
  const _h = new THREE.Vector3(), _p = new THREE.Vector3();
  function render(view, now = false) {
    if (context.isContextLost()) return;
    const r = view.canvas.getBoundingClientRect(); // (the canvas's own size: in the guide panel it fills only a corner)
    if (r.width < 1 || r.height < 1) return;
    // sharp on high-density screens, but no more than about two million pixels for a big view (or the frame's own
    // allowance)
    const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt((view.f.maxPixels || 2.1e6) / (r.width * r.height)));
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (w !== view.w || h !== view.h) { view.canvas.width = w; view.canvas.height = h; view.camera.aspect = w / h; view.camera.updateProjectionMatrix(); view.w = w; view.h = h; fitBuffer(); }
    const f = view.f;
    // the button follows her face; the portrait holds still
    if (f.follow && bones[f.follow]) bones[f.follow].getWorldPosition(_h).add(_a.fromArray(f.look));
    else _h.fromArray(f.look);
    view.at.lerp(_h, now ? 1 : 0.12);
    view.z += (view.zoom - view.z) * (now ? 1 : 0.025);
    view.x += (view.pan - view.x) * (now ? 1 : 0.025);
    let dist = f.distance * view.z;
    if (f.minWidth) dist = Math.max(dist, f.minWidth / 2 / (Math.tan(THREE.MathUtils.degToRad(f.fov / 2)) * view.camera.aspect));
    _p.copy(view.at).x += view.x;
    view.camera.position.set(_p.x + f.side, _p.y + 0.04, _p.z + dist);
    view.camera.lookAt(_p);
    const bg = scene.background;
    if (f.clear) scene.background = null;
    // drawn into the bottom-left corner of the shared buffer (WebGL counts rows from the bottom), then copied over
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, view.camera);
    scene.background = bg;
    view.ctx.clearRect(0, 0, w, h);
    view.ctx.drawImage(gl.domElement, 0, glH - h, w, h, 0, 0, w, h);
    if (!view.ready && !context.isContextLost()) {
      view.ready = true;
      if (view.f === FRAMES.walk) view.host.classList.remove('painted');
      view.host.classList.add('lumi3d-on');
    }
  }

  // --- the loop: 30 frames a second while a view is on screen and the page is in front ---
  const LOOK_X = new THREE.Vector3(1, 0, 0);
  function pose(dt) {
    clock += dt;
    articulate(dt);
    quiet += dt;
    body.position.y = 0;
    if (arrive) {
      arrive.t += dt;
      const k = ease(arrive.t / arrive.dur);
      body.position.x = -0.9 * (1 - k);
      body.rotation.y = (Math.PI / 2) * (1 - ease((arrive.t - arrive.dur * 0.55) / (arrive.dur * 0.45)));
      if (arrive.t >= arrive.dur) { arrive = null; body.position.x = 0; body.rotation.y = 0; crossTo(idle, 0.4); act('wave'); }
    }
    mixer.update(dt);
    body.updateMatrixWorld(true);
    // a flourish now and then, and sleepy when nothing has happened for a long while
    if (!gesture && !arrive && !sleepy) {
      nextFlourish -= dt;
      if (nextFlourish <= 0) { nextFlourish = 12 + Math.random() * 10; act(Math.random() < 0.6 ? 'lookaround' : 'nod'); }
      if (quiet > 50 && playing === idle) { sleepy = true; crossTo(clip('Idle_Tired') ?? idle, 1.2); }
    }
    if (gesture) {
      gt += dt;
      const k = envelope(gt, gdur);
      gesture.pose(gt, k);
      if (gt >= gdur) gesture = null;
    }
    // she looks toward your pointer (a little, and not while sleepy)
    look.x += (look.tx - look.x) * Math.min(1, dt * 4);
    look.y += (look.ty - look.y) * Math.min(1, dt * 4);
    const lk = sleepy ? 0.3 : 1;
    turn('neck_01', Y, look.x * 0.25 * lk);
    turn('Head', Y, look.x * 0.4 * lk);
    turn('Head', LOOK_X, look.y * 0.25 * lk);
    springs?.update(dt, air, () => 0);
    trails.update(dt, { speed: 0, grounded: body.position.y < 0.02, air, heightAt: () => 0 });
    heart.material.opacity = 0.36 + 0.1 * Math.sin(clock * 1.7);
  }
  let last = performance.now(), acc = 0, raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc < 1 / 31) return;
    const step = Math.min(acc, 0.1);
    acc = 0;
    const shown = views.filter((x) => x.on && (!x.active || x.active()));
    if (!shown.length || document.hidden) return;
    pose(step);
    for (const x of shown) render(x);
  }
  function start() { if (!raf && !reduce.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  // still, for those who'd rather nothing moved: her idle pose, drawn once
  pose(1 / 30);
  start();
  reduce.addEventListener?.('change', () => (reduce.matches ? stop() : start()));
  // looking toward the pointer from the biggest view on screen
  addEventListener('pointermove', (e) => {
    const view = views.filter((x) => x.on && (!x.active || x.active())).sort((p, q) => q.w - p.w)[0];
    if (!view) return;
    const r = view.host.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(innerWidth, 1);
    const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(innerHeight, 1);
    // her own left is +X; a pointer to the viewer's right is to her left
    look.tx = THREE.MathUtils.clamp(dx * 1.6, -0.6, 0.6);
    look.ty = THREE.MathUtils.clamp(dy * 1.2, -0.4, 0.5);
    wake();
  }, { passive: true });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('keydown', wake);
  // stop talking (when the panel closes before her words are done)
  function hush() { if (gesture === GESTURES.talk) gdur = Math.min(gdur, gt + 0.45); }
  // where a bone is on the page, for a view: in page pixels, a point `lift` metres above it (her face sits about
  // 7 cm above her head bone, which is at the top of her neck) and the size of a 0.16 m circle round it
  const _s = new THREE.Vector3();
  function screen(view, name = 'Head', lift = 0.07) {
    const r = view.canvas.getBoundingClientRect(), bone = bones[name];
    if (!bone) return null;
    bone.getWorldPosition(_s).y += lift;
    const d = _s.distanceTo(view.camera.position);
    _s.project(view.camera);
    const px = r.height / 2 / Math.tan(THREE.MathUtils.degToRad(view.camera.fov / 2)) / d;
    return { x: r.left + (_s.x + 1) / 2 * r.width, y: r.top + (1 - _s.y) / 2 * r.height, r: 0.16 * px };
  }
  return { mount, unmount, act, hush, views, screen, voice: (fn) => { voiceLevel = fn; }, render: () => views.forEach((x) => render(x, true)) };
}
