// The same garden workshop and character rigs that power the 3D rooms.
import * as T from '../../world/vendor/three/three.module.js';
import { workshop } from '../../world/src/places/props.js';
import { V, rng, time, glowTexture, hewn } from '../../world/src/places/kit.js';
import { makeFamiliar, FAMILIAR_KINDS } from '../../world/src/places/familiar.js';
import { makeBody } from '../../world/src/places/avatar.js';
import { PRESETS } from '../../world/src/places/avatar-kinds.js';
import { loadMan } from '../../world/src/figure/man.js';

export function garden(container, walker, pet) {
  const phone = innerWidth < 750;
  const renderer = new T.WebGLRenderer({ antialias: !phone, alpha: false });
  let dirty = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  container.replaceChildren(renderer.domElement);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.05, 120);
  const w = workshop({ phone }),
    r = rng(842);
  scene.add(w.root);
  scene.fog = new T.FogExp2('#987477', 0.04);
  const sky = new T.HemisphereLight('#ffefd8', '#84647a', 1.45);
  const key = new T.DirectionalLight('#ffda8c', 2.2);
  key.position.set(-4, 7, -4);
  const fill = new T.DirectionalLight('#fff1d0', 1.25);
  fill.position.set(3, 5, 6);
  scene.add(key, sky, fill);
  const backdrop = w.sky({
    top: '#263458',
    mid: '#b47b84',
    low: '#ffc97b',
    clouds: '#ffe4c5',
    sun: V(0.23, 0.15, -1),
    stars: 0.4,
  });
  w.hills(
    [
      [39, 9, '#947483', 3],
      [30, 6, '#67586c', 5],
    ],
    { gap: (a) => 0.28 + 0.72 * Math.abs(Math.sin(a)) },
  );
  const bend = (z) => 0.64 * Math.sin((z + 7) * 0.46);
  const path = Array.from({ length: 19 }, (_, i) => [bend(i - 8), i - 8]);
  w.land({
    size: 15,
    paths: [path],
    width: 1.23,
    pathColor: '#c09870',
    rise: 0,
    shape: (x, z, y) => y - Math.max(0, -z - 7.55) * 1.25,
  });
  w.flags([-2, 2, -7.55, 9], (x, z, j) => Math.abs(x - bend(z)) < 0.87 + j * 0.28, {
    step: 0.51,
    size: [0.24, 0.32],
    lift: 0.018,
  });
  const bay = new T.Shape();
  bay.moveTo(-35, 7.5);
  bay.lineTo(35, 7.5);
  bay.lineTo(35, 32);
  bay.lineTo(-35, 32);
  bay.closePath();
  const sea = w.water(bay, { y: -0.24, plain: '#ffd3b2', deep: '#125769', shallow: '#66bfa9', bed: () => -2, amber: 0.25 });
  const seats = w.group([0, 0, -6.85]);
  // Reflect the sunset across the exposed bay. The shared clock also pauses these ripples in Step mode.
  const shimmer = new T.ShaderMaterial({
    uniforms: { t: time }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 shore;
      void main() {
        shore = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 shore;
      uniform float t;
      void main() {
        float x = shore.x, d = -shore.y;
        float ripple = sin(9.*d + 1.2*t + sin(2.*x - t)) + .65*sin(17.*d - .6*t + sin(4.*x + t));
        float light = 1. - smoothstep(0., 1. + .14*d, abs(x - .22*d + ripple));
        vec3 bay = mix(vec3(.11,.31,.36), vec3(.49,.44,.55), smoothstep(8.,32.,d));
        vec3 sun = vec3(1.,.72,.40) * (.25 + .8*smoothstep(.6,1.5,ripple));
        gl_FragColor = vec4(bay + .045*ripple + light*sun, .72);
      }`,
  });
  w.add(sea.mesh.geometry, shimmer, { at: [0, -0.23, 6.85], to: seats, cast: false, get: false, order: 2 });
  for (const sign of [-1, 1])
    w.chair([sign * 0.96, 0, 0], -sign * 0.72, { arms: true, to: seats, cushion: w.std({ color: '#307379' }) });
  // At the shore the stone doorway opens up. Give its wisteria and lanterns a wooden arbor.
  const drift = bend(-3.1);
  for (const side of [-1, 1]) {
    const x = side * 1.86;
    for (const [dx, z] of [[0, -0.35], [drift, 3.75]]) {
      w.add(hewn(0.16, 3.8, 0.16, 11), w.mats.dark, { at: [x + dx, 1.8, z], to: seats });
      w.add(hewn(0.14, 0.98, 0.13, 12), w.mats.wood, {
        at: [x + dx - side * 0.33, 3.25, z], turn: [0, 0, side * 0.78], to: seats,
      });
    }
    w.add(hewn(0.16, 0.16, 4.65, 13), w.mats.dark, {
      at: [x + drift / 2, 3.65, 1.7], turn: [0, Math.atan2(drift, 4.1), 0], to: seats,
    });
    w.add(hewn(0.08, 0.09, 0.42, 14, 0.006), w.mats.wood, { at: [x, 2.2, -0.19], to: seats });
  }
  for (const [dx, z] of [[0, -0.35], [drift, 3.75]]) {
    w.add(hewn(4.4, 0.18, 0.17, 15), w.mats.wood, { at: [dx, 3.6, z], to: seats });
  }
  const beds = [],
    ferns = [],
    rocks = [],
    spires = [],
    clusters = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 32; j++) {
      const z = r.in(-7.4, 9),
        x = bend(z) + side * r.in(1.2, 2.65);
      ferns.push([x, z, r.in(0.34, 0.9)]);
      beds.push([
        x,
        z,
        ['pink', 'lilac', 'gold', 'white', 'violet'][j % 5],
        { size: 0.125, count: 12, high: [0.14, 0.46] },
      ]);
      if (j % 3 === 0) spires.push([x, z, r.in(0.52, 0.98), 'lavender', 4]);
      if (j % 2 === 0) rocks.push([x, z, r.in(0.16, 0.46), j + 5]);
    }
    for (let n = 0; n < 9; n++) {
      const z = -7 + n * 1.95,
        x = side * (2.85 + r() * 2.6) + bend(z);
      w.tree(n % 3 ? 'oak' : 'birch', x, z, {
        seed: n,
        scale: r.in(0.65, 0.95),
        leaves: w.leaf('spray', r.pick(['#557344', '#5f8542', '#8e754a'])),
      });
      if (n % 2 === 0) w.tree('bush', x * 0.81, z, { seed: n, leaves: w.leaf('spray', '#43694a') });
      if (n % 2 === 0) clusters.push([side * 1.85 + bend(z), 3.65, z, r.in(0.64, 1.2)]);
    }
    for (const z of [-6, -1, 4, 9])
      w.crook(bend(z) + side * 1.5, z, 1.57, { side: -side, light: false, gold: true });
  }
  w.rocks(rocks);
  w.ferns(ferns);
  w.beds(beds);
  w.spires(spires);
  w.wisteria(clusters);
  w.grass({ count: 1500 });
  w.dust(
    [
      [-4, 0.1, -7],
      [4, 4, 8],
    ],
    { count: 450, size: 0.045 },
  );
  const gate = w.group([0, 0, -7.3]);
  w.add(w.arch({ r: 1.67, thick: 0.38, deep: 0.65, n: 17, key: 0.1 }), w.mats.stone, {
    at: [0, 2.1, 0],
    to: gate,
  });
  for (const side of [-1, 1]) {
    w.add(w.wall({ from: -0.2, to: 0.2, y0: -0.15, y1: 2.1, row: 0.36, long: 0.5, deep: 0.66 }), w.mats.stone, {
      at: [side * 1.86, 0, 0],
      to: gate,
    });
    w.lantern([side * 1.86, 1.85, -6.88], { light: false, gold: true });
  }
  const shape = new T.Shape();
  shape.moveTo(-1.7, 0);
  shape.lineTo(1.7, 0);
  shape.absarc(0, 2.1, 1.7, 0, Math.PI);
  shape.closePath();
  const arch = new T.ShapeGeometry(shape, 32),
    uv = arch.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / 6, uv.getY(i) / 3.8);
  const portal = w.add(arch, new T.MeshBasicMaterial({ fog: false }), { at: [0, -0.04, 0], to: gate });
  w.finish();
  const forest = w.root.children.filter(
    (m) =>
      m.material?.isMeshStandardMaterial &&
      m.position.length() > 2 &&
      m.position.y < 0.5 &&
      Math.abs(m.position.x) > 1.8,
  );
  const palette = {
    self: ['#fff2a9', '#566940'],
    grove: ['#dec7fc', '#776585'],
    pool: ['#f2adc7', '#4a627e'],
    intuition: ['#926cba', '#27204d'],
    sun: ['#ffcf7f', '#d88063'],
    moon: ['#9aa1f4', '#222357'],
    labyrinth: ['#b08bd6', '#412962'],
    oracle: ['#ffb179', '#a33c59'],
    water: ['#9de6eb', '#4d98a2'],
    crypt: ['#cb99df', '#5d365c'],
    campfire: ['#ffc378','#533b81'],
    atlas: ['#ffc894', '#89597c'],
    library: ['#ffdc80', '#ba6339'],
    cove: ['#ffdcaa', '#be8179'],
  };
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.8, 1.1),
    new T.MeshBasicMaterial({
      map: glowTexture,
      color: 0x160e15,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const model = window.GardenCharacter.read(),
    avatars = new Map(),
    familiars = new Map();
  const looks = [
    {
      id: 'shore',
      name: 'Cove lantern bearer',
      avatar: {
        ...PRESETS.find((p) => p.id === 'tide').avatar,
        main: '#125568',
        second: '#85c9b5',
        trim: '#ffcf74',
        held: 'lantern',
        hair: 'braid',
        glow: '#9fd0e8',
      },
    },
    {
      id: 'violet',
      name: 'Violet pathfinder',
      avatar: {
        ...PRESETS.find((p) => p.id === 'fae').avatar,
        main: '#5b397e',
        second: '#ca83bc',
        trim: '#ffe7a6',
        held: 'bouquet',
        glow: '#c3a3e8',
      },
    },
    ...PRESETS,
  ];
  const add = (select, id, name) => select.add(new Option(name, id));
  add(walker, 'self', 'My Wardrobe figure');
  add(walker, 'lumina', 'Lumina');
  for (const p of looks) add(walker, p.id, p.name);
  walker.value = model.avatar && model.walker === 'self' ? 'self' : 'shore';
  add(pet, 'none', 'No companion');
  for (const k of FAMILIAR_KINDS)
    add(pet, k, k === 'dragon' ? 'Sparky · golden dragon' : k[0].toUpperCase() + k.slice(1));
  pet.value = FAMILIAR_KINDS.includes(model.familiar?.kind) ? model.familiar.kind : 'dragon';
  let actor,
    friend,
    selection = 0;
  async function choose() {
    const id = walker.value,
      order = ++selection;
    if (!avatars.has(id)) {
      const man = await loadMan({
        base: 'world/figure/',
        man: id === 'lumina' ? 'lumina.glb' : 'starter-man.glb',
      });
      let body;
      if (id !== 'lumina') {
        man.meshes.forEach((m) => (m.visible = false));
        body = makeBody(id === 'self' ? model : looks.find((p) => p.id === id).avatar, man.meshes[0].skeleton);
        man.object.add(body.object);
      }
      const mixer = new T.AnimationMixer(man.object);
      const idle = mixer.clipAction(man.clips.Idle).play(),
        walk = mixer.clipAction(man.clips.Walk).play();
      avatars.set(id, { man, body, mixer, idle, walk });
    }
    if (order !== selection) return;
    if (actor) scene.remove(actor.man.object);
    dirty = true;
    actor = avatars.get(id);
    scene.add(actor.man.object);
  }
  const buddy = new T.Group();
  scene.add(buddy);
  function companion() {
    const id = pet.value;
    if (id !== 'none' && !familiars.has(id)) {
      // (your own kind comes in the look you gave it)
      const own = model.familiar?.kind === id ? model.familiar.style : null, made = makeFamiliar(id, { style: own });
      familiars.set(id, made);
      made.ready.then(() => (dirty = true));
    }
    dirty = true;
    friend = familiars.get(id);
    buddy.clear();
    if (friend) {
      buddy.add(friend.object);
      friend.call();
    }
  }
  companion();
  pet.onchange = companion;
  const loader = new T.TextureLoader();
  let ticket = 0;
  async function destination(p) {
    dirty = true;
    const request = ++ticket;
    const night = ['campfire', 'moon', 'labyrinth', 'intuition', 'crypt'].includes(p.id);
    const water = ['water', 'pool', 'cove'].includes(p.id);
    key.color.set(night ? '#bbc1ff' : water ? '#ffdbb5' : '#ffcf80');
    sky.color.set(night ? '#a994e3' : water ? '#a3eae6' : '#ffe8bf');
    scene.fog.color.set(night ? '#504679' : water ? '#588b91' : '#aa7561');
    const [low, mid] = palette[p.id],
      u = backdrop.uniforms;
    u.uLow.value.set(low);
    u.uMid.value.set(mid);
    u.uCloud.value.set(mid);
    u.uHasSun.value = night ? 0 : 1;
    u.uMoon.value.copy(V(0.25, 0.16, -1).normalize());
    u.uMoonR.value = night ? 0.061 : 0;
    u.uStars.value = night ? 1 : 0;
    forest.forEach((m, i) => {
      m.visible = p.id !== 'cove' || m.position.z > -3 || i % 3 === 0;
    });
    seats.visible = p.id === 'cove';
    gate.visible = p.id !== 'cove';
    if (!gate.visible) return;
    const tex = await loader.loadAsync(p.stages[1]);
    if (request !== ticket) {
      tex.dispose();
      return;
    }
    tex.colorSpace = T.SRGBColorSpace;
    portal.material.map?.dispose();
    portal.material.map = tex;
    portal.material.needsUpdate = true;
  }
  function resize() {
    const x = container.clientWidth,
      y = container.clientHeight;
    if (!x || !y) return;
    dirty = true;
    renderer.setSize(x, y, false);
    cam.aspect = x / y;
    cam.fov = x / y < 0.85 ? 61 : 48;
    cam.updateProjectionMatrix();
    w.setView(renderer.domElement.height);
  }
  new ResizeObserver(resize).observe(container);
  resize();
  let lastView,
    slowFrames = 0;
  function render(f, dt, moving, portrait = false) {
    // Keep input responsive if the device struggles to render the foliage.
    if (dt >= 0.095 && ++slowFrames === 4) {
      renderer.setPixelRatio(Math.min(0.8, 640 / container.clientWidth));
      resize();
    }
    const key = f + (portrait ? 2 : 0);
    if ((!dt || portrait || slowFrames >= 4) && !dirty && lastView === key && !moving) return;
    dirty = false;
    lastView = key;
    if (!actor) return;
    time.value += dt;
    const z = 6 - 11.4 * f,
      x = bend(z),
      heading = Math.atan2(bend(z - 0.1) - x, -0.1);
    const { man, body, mixer, idle, walk } = actor;
    const weight = T.MathUtils.damp(walk.weight, moving ? 1 : 0, 12, dt || 1);
    idle.weight = 1 - weight;
    walk.weight = weight;
    walk.timeScale = 1.42 / (man.motion.Walk.speed || 1.42);
    mixer.update(dt);
    body?.update(dt);
    man.object.position.set(x, 0.05, z);
    man.object.rotation.y = portrait ? 0.32 : heading;
    shadow.position.set(x, 0.069, z);
    buddy.position.set(x + 0.67, 0.07, z + 0.13);
    buddy.rotation.y = portrait ? -0.3 : heading;
    friend?.update(dt, portrait ? -0.4 : 0.4);
    cam.position.set(x + (portrait ? 0 : 0.56), portrait ? 1.32 : 2.35, z + (portrait ? 3.45 : 4.55));
    cam.lookAt(x * 0.53, portrait ? (cam.aspect < 0.85 ? 0.38 : 1) : 1.04, z - (portrait ? 0 : 1.35));
    w.update(dt);
    w.before(renderer, scene, cam);
    renderer.render(scene, cam);
  }
  return { render, choose, destination, resize };
}
