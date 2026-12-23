import { roomRenderer } from '../lib/room-renderer.js';
// A walk through one summer valley, in first person. There is nothing to do here but walk and look: this file is
// the walker, the camera and the page. The grass comes from src/lib; the land, the sky, the clouds and the far
// country from the files beside this one. On Patch the page is a block's demo, and talks to the block's page
// through lib/patch-block.js.
import { patchBlock } from '../../lib/patch-block.js';
import { Animator } from '../figure/animator.js';
import { Follow } from '../figure/camera.js';
import { Input } from '../figure/input.js';
import { Player as Walker } from '../figure/player.js';
import RAPIER from '../figure/rapier/rapier.mjs';
import * as THREE from '../../vendor/three/three.module.js';
import { bakeGround, createField, createFrame, loadGroundTextures } from '../lib/index.js';
import { createFluff, createStones } from './dressing.js';
import { createFarWoods } from './farwoods.js';
import { createFloor, FLOOR, paintFloor } from './floor.js';
import { createHorizon } from './horizon.js';
import { createSky, createSkyParts, sunDirection, SUNSET } from './sky.js';
import { createSounds } from './sounds.js';
import { createStrokes } from './strokes.js';
import { createTrees } from './trees.js';
import { createWanderer } from './wanderer.js';
import { createLumina } from './lumina.js';
import { walkingAs } from '../places/self.js';
import { createTarn } from './water.js';
import { APPROACH, fromValley, heightAt, HERO, HOUR0, paint, START, tarnDistance, TREE, WAYS } from './world.js';
import { createTreeOfSelf } from '../garden/tree-of-self.js';
import { createFairyClearing } from '../garden/fairy-clearing.js';
import { stepThrough, warm } from '../places/step.js';
import { createGardenUI } from '../garden/ui.js';
import { createAirborne } from '../figure/flight/airborne.js';
import { MEADOW } from '../figure/flight/flight.js';
import { createSpeedLines } from '../figure/flight/lines.js';
import { gardenControls } from '../lib/controls.js';
import { gardenGuide } from '../lib/guide.js';

const params = new URLSearchParams(location.search);
// how long each part of getting ready took, ms: for tests
const timings = {};
let lap = performance.now();
const mark = (name) => {
  const now = performance.now();
  timings[name] = Math.round(now - lap);
  lap = now;
};
const stepped = params.has('step'); // a test drives the clock: nothing moves until it says
const $ = (id) => document.getElementById(id);

let loaded = false;
let shown = true;
const block = patchBlock({
  onVisible(visible) {
    shown = visible;
    if (loaded) run();
  },
});
/** Says how far along the loading is, and gives the browser a turn so the word gets out and the page stays alive. */
const stage = async (value, label) => {
  block.progress(value, label);
  $('loading-line').textContent = label;
  $('loading-bar').style.width = `${Math.round(value * 100)}%`;
  await new Promise((done) => setTimeout(done));
};
/**
 * One of the slow sums done on another thread (see bake.worker.js), so the page stays alive and the graphics card
 * can be given its own work meanwhile. Where a worker can't be had, `here` does it on this one.
 */
const offThread = (message, here) =>
  new Promise((done) => {
    let worker = null;
    let settled = false;
    const fallback = () => {
      if (settled) return;
      settled = true;
      worker?.terminate();
      Promise.resolve(here()).then(done);
    };
    try {
      worker = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        if (settled) return;
        settled = true;
        worker.terminate();
        done(e.data);
      };
      worker.onerror = fallback;
      worker.postMessage(message);
    } catch {
      fallback();
    }
  });
import {graphics} from '../lib/graphics.js';
const detail = graphics.profile;
const quality = detail.paint === 0 ? 'low' : detail.density<0.8 ? 'medium' : 'high';
const EXTENT = 1280;
const GROUND = { extent: EXTENT, extentRes: EXTENT, centre: [0, 0] };
const FLOOR_SIZE = quality === 'low' ? 1024 : 1536;
// the Garden's hour: late gold light, as the Tree of Self is painted
const hour0 = HOUR0;
const groundJob = offThread({ job: 'ground', ...GROUND }, () => bakeGround({ heightAt, paint, ...GROUND }));
const floorJob = offThread({ job: 'floor', size: FLOOR_SIZE }, () => ({ pixels: paintFloor(FLOOR_SIZE) }));
await stage(0.04, 'Painting the sky');
// Sound is made ready now, while the land is being made: opening the PC's audio can hold a page's thread for a
// second or more, and here nothing is waiting on it. It only starts playing on the first click.
const sounds = createSounds();
const soundsReady = params.has('nosound') ? null : sounds.load();

const canvas = $('view');
const renderer = roomRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: stepped }, '../map.html#room-self');
renderer.setPixelRatio(graphics.sharp());
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.12, 40000);
camera.rotation.order = 'YXZ';
// Listened for from the start, not once loaded: the page may go fullscreen while the valley is still being made.
// The frame's targets follow the renderer's size on their own, each time it draws.
function fitView() {
  renderer.setPixelRatio(graphics.sharp());
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', fitView);

const groundTextures = loadGroundTextures(renderer, './textures/');
// The sky's clouds and mountains need nothing from the land and are the graphics card's work, most of the wait on
// a fast PC: begun now, they are painted while the land is still being worked out.
const skyParts = createSkyParts(renderer, {
  cloudSize: detail.clouds,
  cloudSteps: detail.steps,
  liveClouds: quality !== 'low',
  backdropWidth: Math.min(detail.backdrop, renderer.capabilities.maxTextureSize),
});
const skyReady = (async () => {
  const from = performance.now();
  const lapse = (name) => {
    timings[name] = Math.round(performance.now() - from);
  };
  await skyParts.clouds.compile();
  await skyParts.backdrop.compile();
  lapse('skyShadersAt');
  skyParts.backdrop.paint();
  await gpuDone();
  lapse('mountainsAt');
  skyParts.light(hour0);
  await gpuDone();
  lapse('cloudsAt');
})();
mark('skyBegun');
await stage(0.12, 'Laying out the valley');
const baked = await groundJob;
mark('groundWait');
const field = createField({
  heightAt,
  paint,
  ...GROUND,
  // (the part that remembers your footsteps lies along the path down)
  size: 256,
  baked,
  textures: await groundTextures,
  density: detail.density,
  height: 0.5,
  seed: 3,
});
scene.add(field.group);
// (the wanderer is the biggest thing to fetch: asked for now, he arrives while the rest is made)
// Lumina herself walks the valley (?figure=drawn brings back the drawn figure made from the starter man), or the
// person's own figure, if they made one in the Wardrobe and chose to walk as it (./self.js); Lumina if it cannot come
const wandererComing = new URLSearchParams(location.search).get('figure') === 'drawn' ? createWanderer(field) : walkingAs().then((me) => {
  if (!me) return createLumina(field);
  return import('./self.js').then(({ createSelf }) => createSelf(me)).then((self) => {
    const who = document.querySelector('#start .eyebrow');
    if (who) who.textContent = 'You walk as yourself';
    return self;
  }).catch((e) => { console.warn('Your own figure could not come, so Lumina walks', e); return createLumina(field); });
});
const physicsComing = RAPIER.init();
mark('field');
field.uniforms.tFloor.value = createFloor(renderer, FLOOR_SIZE, (await floorJob).pixels);
mark('floorPaint');
field.uniforms.uFloor.value.set(HERO[0], HERO[1], FLOOR.u0, FLOOR.v0);
field.uniforms.uFloorInv.value = 1 / FLOOR.size;
field.uniforms.tStrokes.value = createStrokes(renderer);
mark('strokes');
{
  // the ground's slope, for the light on the meadow: taken over a few metres, so it is the lie of the land and
  // not every bump in it (a hummock lit on its own is a blotch)
  const RES = 512;
  const data = new Uint8Array(RES * RES * 2);
  const step = EXTENT / RES;
  const byte = (slope) => Math.round(255 * Math.min(1, Math.max(0, 0.5 + slope * 2)));
  for (let j = 0, k = 0; j < RES; j++) {
    const z = -EXTENT / 2 + (j + 0.5) * step;
    for (let i = 0; i < RES; i++) {
      const x = -EXTENT / 2 + (i + 0.5) * step;
      data[k++] = byte((field.heightAt(x + 24, z) - field.heightAt(x - 24, z)) / 48);
      data[k++] = byte((field.heightAt(x, z + 24) - field.heightAt(x, z - 24)) / 48);
    }
  }
  const slope = new THREE.DataTexture(data, RES, RES, THREE.RGFormat, THREE.UnsignedByteType);
  slope.minFilter = slope.magFilter = THREE.LinearFilter;
  slope.unpackAlignment = 1;
  slope.needsUpdate = true;
  field.uniforms.tSlope.value = slope;
  field.uniforms.uHeroEye.value.set(START[0], field.heightAt(START[0], START[1]) + 1.68, START[1]);
}
mark('floor');
await stage(0.3, 'Building the village');
const frame = createFrame(renderer, field, { samples: Math.min(detail.samples, renderer.capabilities.maxSamples), bloomLevels: detail.glow, bloom: 0.1 });
mark('frame');
const sky = createSky(renderer, field, { parts: skyParts });
mark('sky');
const trees = createTrees(field, { cards: detail.cards });
mark('trees');
const farWoods = createFarWoods(field);
mark('farWoods');
scene.add(sky.mesh, createHorizon(field, EXTENT / 2), trees.group, farWoods.group, createTarn(field, sky));
// the finish: the frame laid in as brush marks. ?paint=0 for none; P turns it on and off.
frame.paint = params.has('paint') ? Number(params.get('paint')) : detail.paint;
const paintWas = frame.paint || 3;
mark('build');
await stage(0.45, 'Planting trees');
const stones = createStones(field);
scene.add(stones.group);
// the Tree of Self: the great tree, with its fairy door turned to where the walk begins
// (how far out the bark is, toward the start, measured off the trunk itself at the door's height)
const SPAWN_FROM_TREE = params.has('out') ? 24 : 66; // ?out: you have just stepped out of the Tree
// You come to the tree with the evening sun behind it and a little to the right, as the Garden's painting of it is
// lit: the crown edged in gold, the door glowing in the shade of the trunk.
const towardStart = APPROACH;
const SPAWN = [TREE[0] + towardStart[0] * SPAWN_FROM_TREE, TREE[1] + towardStart[1] * SPAWN_FROM_TREE];
const trunkRadius = (() => {
  trees.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const far = 60;
  const g = field.heightAt(TREE[0], TREE[1]);
  const at = (h) => {
    ray.set(new THREE.Vector3(TREE[0] + towardStart[0] * far, g + h, TREE[1] + towardStart[1] * far), new THREE.Vector3(-towardStart[0], 0, -towardStart[1]));
    ray.far = far;
    const hit = ray.intersectObjects(trees.group.children, false)[0];
    return hit ? far - hit.distance : 9.7;
  };
  return Math.max(at(1.1), at(1.6));
})();
let entering = false;
const treeOfSelf = createTreeOfSelf(field, TREE, SPAWN, trunkRadius, 66);
scene.add(treeOfSelf.group);
// the clearing round it: arbours, flags, toadstools, signposts, fairies and the small creatures who live here
const clearing = createFairyClearing(field, TREE, towardStart, trunkRadius, WAYS);
scene.add(clearing.group);
const stillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (quality !== 'low' && params.get('seeds') !== '0') scene.add(createFluff(field, detail.seeds));
// time passes: the afternoon you start in is sunset twenty minutes later. ?drift=0 holds the hour; T and 1 to 4
// pick a time of day and hold it there, 0 lets it pass again, and , and . nudge it.
let drift = params.has('drift') ? Number(params.get('drift')) : 0; // the Garden holds its golden hour (0 lets time pass)
const TIMES = [
  { hour: 12.5, name: 'Noon' },
  { hour: 15.5, name: 'Afternoon' },
  { hour: 19, name: 'Golden hour' },
  { hour: 20.3, name: 'Sunset' },
];
const DRIFT = (SUNSET - 15.5) / (20 * 60);
let castAt = 0;
let clock = 0;

// ---- the walker ----------------------------------------------------------------------------------------------
const EYE = 1.68;
const REACH = EXTENT / 2 - 110; // metres from the middle you can walk
const WALK = 4.2;
const RUN = 6.3;
const player = {
  x: SPAWN[0],
  z: SPAWN[1],
  y: 0,
  vy: 0,
  vx: 0,
  vz: 0,
  yaw: Math.atan2(towardStart[0], towardStart[1]) + (params.has('out') ? Math.PI : 0), // facing the Tree of Self (or away, coming out of it)
  pitch: 0.04,
  onGround: true,
  walked: 0,
  stride: 0,
  foot: 1,
  bob: 0,
  dip: 0,
};
player.y = field.heightAt(player.x, player.z);
const keys = new Set();

function updatePlayer(dt) {
  const fx = -Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  const rx = -fz;
  const rz = fx;
  let mx = 0;
  let mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  const len = Math.hypot(mx, mz) || 1;
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK;
  const wantX = ((fx * mz + rx * mx) / len) * speed;
  const wantZ = ((fz * mz + rz * mx) / len) * speed;
  const grip = player.onGround ? 9 : 2;
  player.vx += (wantX - player.vx) * Math.min(1, dt * grip);
  player.vz += (wantZ - player.vz) * Math.min(1, dt * grip);
  const fromX = player.x;
  const fromZ = player.z;
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  // the tarn's edge is as far as you go: no wading
  if (tarnDistance(player.x, player.z) < 0.88 && tarnDistance(player.x, player.z) < tarnDistance(fromX, fromZ)) {
    player.x = fromX;
    player.z = fromZ;
    player.vx *= 0.5;
    player.vz *= 0.5;
  }
  // nor through a tree
  for (const [sx, sz, gap] of stones.solid) {
    const dx = player.x - sx;
    const dz = player.z - sz;
    const d = Math.hypot(dx, dz);
    if (d < gap && d > 1e-4) {
      player.x = sx + (dx / d) * gap;
      player.z = sz + (dz / d) * gap;
    }
  }
  for (const [tx, tz, kind, scale] of trees.trees) {
    if (kind > 3) break;
    const gap = (kind === 0 ? 1.75 : 0.6) * scale;
    const dx = player.x - tx;
    const dz = player.z - tz;
    const d = Math.hypot(dx, dz);
    if (d < gap && d > 1e-4) {
      player.x = tx + (dx / d) * gap;
      player.z = tz + (dz / d) * gap;
    }
  }
  // the valley goes on, but the walk doesn't: the ground turns you back gently at its edge
  const r = Math.hypot(player.x, player.z);
  if (r > REACH) {
    player.x *= REACH / r;
    player.z *= REACH / r;
  }
  const ground = field.heightAt(player.x, player.z);
  if (player.onGround) {
    player.y = ground;
    if (keys.has('Space')) {
      player.vy = 4.4;
      player.onGround = false;
    }
  } else {
    player.vy -= 12.5 * dt;
    player.y += player.vy * dt;
    if (player.y <= ground) {
      field.bend(player.x, player.z, 0.55, 0, 0, Math.min(1, -player.vy / 5));
      sounds.step(0.7);
      player.dip = Math.min(0.1, -player.vy * 0.016);
      player.y = ground;
      player.vy = 0;
      player.onGround = true;
    }
  }
  tread(dt, true);
}

/** What walking does to the meadow and, for a walker with no feet to be seen, what it sounds like. */
function tread(dt, heard) {
  const pace = Math.hypot(player.vx, player.vz);
  const moved = pace * dt;
  if (player.onGround && moved > 0) {
    player.walked += moved;
    player.stride += moved;
    // each foot presses the grass down the way it's going
    if (player.stride > 0.16 && pace > 0.05) {
      player.stride = 0;
      const side = player.foot * 0.12;
      field.bend(player.x - (player.vz / pace) * side, player.z + (player.vx / pace) * side, 0.27, player.vx, player.vz, 0.8);
    }
    // about a step a metre, soft
    if (player.walked > (pace > 5 ? 1.2 : 0.95)) {
      player.walked = 0;
      player.foot = -player.foot;
      if (heard) sounds.step(pace > 5 ? 0.42 : 0.28);
    }
    player.bob += moved * (Math.PI / 0.95);
  }
  player.dip *= Math.exp(-dt * 9);
  field.setPusher(0, player.x, player.y + 0.2, player.z, 0.17);
}

// ---- the wanderer: the same walk, seen from behind him --------------------------------------------------------
await physicsComing;
const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
{
  // the ground under him: the meadow's own heights a metre apart, as far as the walk goes, with the trees and the
  // big stones standing on it
  const half = REACH + 40;
  const cells = 2 * half;
  const heights = new Float32Array((cells + 1) * (cells + 1));
  for (let col = 0; col <= cells; col++) {
    for (let row = 0; row <= cells; row++) heights[row + col * (cells + 1)] = field.heightAt(-half + col, -half + row);
  }
  physics.createCollider(RAPIER.ColliderDesc.heightfield(cells, cells, heights, { x: 2 * half, y: 1, z: 2 * half }));
  for (const [sx, sz, gap] of stones.solid) physics.createCollider(RAPIER.ColliderDesc.cylinder(1, gap * 0.75).setTranslation(sx, field.heightAt(sx, sz), sz));
  for (const [tx, tz, kind, scale] of trees.trees) {
    if (kind > 3) break;
    physics.createCollider(RAPIER.ColliderDesc.cylinder(4, (kind === 0 ? 1.35 : 0.4) * scale).setTranslation(tx, field.heightAt(tx, tz) + 3, tz));
  }
}
const wanderer = await wandererComing;
scene.add(wanderer.group);
const animator = new Animator(wanderer.man);
const walker = new Walker({ RAPIER, world: physics, man: wanderer.man, animator, spawn: new THREE.Vector3(player.x, player.y, player.z), yaw: player.yaw + Math.PI });
const follow = new Follow(camera);
const input = new Input(canvas, { pads: !stepped && !params.has('nopad') });
// While the Tree speaks, the eye stands back beside her so she and the door sit above the text box.
const ui = createGardenUI({
  input,
  canvas,
  onPanel(which) {
    if (which !== 'talk') {
      follow.free = null;
      return;
    }
    const f = walker.feet;
    const door = treeOfSelf.door;
    const dx = door.x - f.x;
    const dz = door.z - f.z;
    const d = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / d, dz / d];
    const g = field.heightAt(f.x, f.z);
    follow.free = {
      position: new THREE.Vector3(f.x - ux * 5.2 - uz * 1.8, g + 1.9, f.z - uz * 5.2 + ux * 1.8),
      target: new THREE.Vector3(f.x + ux * d * 0.5, g + 0.15, f.z + uz * d * 0.5),
    };
  },
});
physics.step();
// Flight, as Flint Engine's character flies (figure/flight/): G, or Space twice quickly, takes off and stops; Space
// rises, C sinks, Shift is faster. She holds her height when the keys are let go, banks into her turns, and lands
// when she rests on the ground or C is held against it. Not over the tarn, and no further than the walk goes.
const wing = createAirborne({
  walker, animator, man: wanderer.man, physics,
  floorAt: (x, z) => field.heightAt(x, z),
  tuning: MEADOW,
  bounds: (nx, nz, f) => Math.hypot(nx, nz) > REACH && Math.hypot(nx, nz) > Math.hypot(f.x, f.z),
  canLand: (x, z) => tarnDistance(x, z) > 0.95,
  onChange(on) {
    window.GardenControls?.setAction('fly', { on });
    document.body.classList.toggle('flying', on);
  },
});
const streaks = createSpeedLines(scene, { color: 0xfff1d0 });
// her familiar, if one has been chosen on the character page, keeps her company out here too
let friend = null;
import('../places/companion.js').then(({ createCompanion }) => {
  friend = createCompanion({ scene, feet: () => walker.feet, yaw: () => walker.yaw, floorAt: (x, z) => field.heightAt(x, z), flying: () => wing.flying, flat: true });
}).catch(() => {});
const flew = new THREE.Vector3();
// (the Fly button shows, and Space twice counts, once something listens for it; the press itself is read with the keys)
gardenControls().then((gc) => gc?.on('fly', () => {}));
// V goes between the two walks; ?view=first begins in your own eyes
let third = params.get('view') !== 'first';
const UP = new THREE.Vector3(0, 1, 0);
const local = new THREE.Vector3();
const gaze = new THREE.Vector3();
const held = new THREE.Vector3();
const footUp = { l: false, r: false };
let sinceStep = 0;

/** Stands him at a place, facing a way (his yaw: 0 looks along +z), still. */
function standAt(x, z, yaw) {
  wing.stop(false, true);
  const y = field.heightAt(x, z);
  walker.body.setTranslation({ x, y: y + walker.t.radius + walker.halfHeight() + 0.05, z }, true);
  physics.propagateModifiedBodyPositionsToColliders();
  walker.feet.set(x, y, z);
  walker.prevFeet.copy(walker.feet);
  walker.visualY = y;
  walker.vel.set(0, 0, 0);
  walker.speed = 0;
  walker.mode = 'move';
  walker.grounded = true;
  walker.yaw = walker.lastYaw = yaw;
  animator.lock = null;
  animator.lockOff = null;
  animator.enter(animator.locoState({ strafe: false }), 0.05);
}

/** Third person or first. Either way you are where you were, looking where you looked. */
function setThird(on) {
  third = on;
  if (!on) wing.stop(false, true);
  wanderer.group.visible = on;
  camera.fov = on ? 52 : 68;
  camera.updateProjectionMatrix();
  if (on) {
    standAt(player.x, player.z, player.yaw + Math.PI);
    follow.yaw = player.yaw + Math.PI;
    follow.pitch = Math.min(0.5, Math.max(-0.3, 0.02 - player.pitch));
    follow.pivot.set(0, 0, 0);
    follow.distance = follow.want;
  } else {
    player.vx = player.vz = 0;
    field.uniforms.uWalker.value.w = 0;
  }
}

/** The wind where the cloak is: the valley's, in gusts. */
function air(x, y, z, out) {
  const cx = Math.cos(wind.angle);
  const cz = Math.sin(wind.angle);
  const along = x * cx + z * cz;
  const gust = 0.5 + 0.5 * Math.sin((along - clock * 5) / 9) * Math.sin(clock * 0.37 + z / 23);
  const speed = wind.speed * (0.25 + 0.75 * gust * gust);
  return out.set(cx * speed, 0.2 * Math.sin(clock * 2.3 + x) * gust, cz * speed);
}

function updateWanderer(dt) {
  const inp = input.read(dt);
  if (inp.fly) wing.toggle();
  held.copy(walker.feet);
  const bodyWas = walker.body.translation();
  const f = walker.feet;
  if (wing.flying) {
    // keys in the camera's frame: forward (sin, cos), right (-cos, sin)
    const m = inp.move;
    const cy = follow.yaw;
    wing.move(dt, { dirX: Math.sin(cy) * m.y - Math.cos(cy) * m.x, dirZ: Math.cos(cy) * m.y + Math.sin(cy) * m.x, up: inp.up, down: inp.down, sprint: inp.sprint });
  } else {
    walker.update(dt, inp, follow.yaw);
    // the tarn's edge and the end of the walk are as far as he goes
    if ((tarnDistance(f.x, f.z) < 0.88 && tarnDistance(f.x, f.z) < tarnDistance(held.x, held.z)) || (Math.hypot(f.x, f.z) > REACH && Math.hypot(f.x, f.z) > Math.hypot(held.x, held.z))) {
      walker.body.setTranslation(bodyWas, true);
      physics.propagateModifiedBodyPositionsToColliders();
      walker.feet.copy(held);
      walker.speed *= 0.5;
    }
  }
  const at = wing.flying ? flew.copy(f) : walker.visualRoot(dt);
  const man = wanderer.man.object;
  // (her place and her lean: upright on her feet, or lying into the air as she flies)
  const posed = wing.pose(dt, at, walker.yaw);
  const onGround = !wing.flying && walker.grounded && walker.mode !== 'jump' && walker.mode !== 'air';
  local.copy(walker.vel).applyAxisAngle(UP, -walker.yaw);
  animator.update(dt, { speed: walker.mode === 'move' ? walker.speed : Math.hypot(local.x, local.z), moveAngle: walker.moveAngle, grounded: walker.grounded });
  animator.relaxHands(walker.speed);
  animator.uprightTrunk(dt, walker.speed, onGround ? 1 : posed ? 0 : 0.3); // (lying flat in flight is meant)
  const looking = walker.mode === 'move' || walker.mode === 'idleExtra' ? Math.min(1, Math.max(0, 1 - (walker.speed - 1.5) / 2)) : 0;
  animator.lookToward(dt, camera.getWorldDirection(gaze), looking);
  animator.armClearance(dt);
  if (walker.mode === 'move' && !walker.strafe) animator.leanInto(dt, walker.turnRate, walker.speed, walker.accelF);
  else animator.leanInto(dt, 0, 0, 0);
  animator.placeFeet(dt, (x, z, from) => walker.ground(x, z, from, 1.4), at.y, onGround ? 1 : 0);
  wing.apply(); // the flight clips over her own pose, with the bank, dive and climb layers
  man.updateMatrixWorld(true);
  // a step is heard when a foot of his comes down, and at no other time: louder the faster he goes
  // (a foot has landed when its ankle, having swung clear of the ground, is back down by it: the ground under that
  // foot, not under the hips, or on a slope across the way the uphill foot never seems to land)
  sinceStep += dt;
  for (const side of ['l', 'r']) {
    const ankle = animator.bones[`foot_${side}`].getWorldPosition(gaze);
    const under = walker.ground(ankle.x, ankle.z, ankle.y + 0.5, 1.4);
    const lift = ankle.y - (under ? under.y : at.y);
    if (lift > 0.2) footUp[side] = true;
    else if (lift < 0.125 && footUp[side]) {
      footUp[side] = false;
      if (onGround && walker.speed > 0.5 && sinceStep > 0.15) {
        sounds.step(walker.speed > 6 ? 0.42 : walker.speed > 3 ? 0.32 : 0.22);
        sinceStep = 0;
      }
    }
  }
  wanderer.update(dt, wing.breeze(air), field.heightAt, walker.speed, onGround);
  friend?.update(dt, true);

  // the valley knows the walker by where he stands: the grass under him, the sounds round him
  const landed = onGround && !player.onGround;
  Object.assign(player, { x: at.x, y: at.y, z: at.z, vx: walker.vel.x, vz: walker.vel.z, onGround });
  if (landed) {
    field.bend(player.x, player.z, 0.55, 0, 0, 0.7);
    sounds.step(0.7);
  }
  tread(dt, false);
  // his shadow: longer as the sun comes down
  const flat = Math.hypot(sky.sunDir.x, sky.sunDir.z);
  // (it thins away as she climbs)
  const high = wing.flying ? Math.max(0, 1 - (at.y - field.heightAt(at.x, at.z)) / 14) : 1;
  field.uniforms.uWalker.value.set(at.x, at.z, 0.72, high * Math.min(9, (1.75 * flat) / Math.max(0.05, sky.sunDir.y)));

  // speed widens the view and drops the eye back; streaks of air pass at boost speed
  const air3 = wing.view(dt);
  follow.want += air3.pull;
  const fov = (third ? 52 : 68) + air3.fov;
  if (!window.__tg?.view && Math.abs(camera.fov - fov) > 0.02) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  if (!window.__tg?.view) {
    follow.update(dt, at, inp.look, inp.zoom, () => null, (x, z) => field.heightAt(x, z) + 0.5);
    streaks.update(dt, camera, air3.velocity, third ? air3.lines : 0);
    camera.updateMatrixWorld();
    // (should you step into your own eyes, you look the way the camera did)
    player.yaw = follow.yaw - Math.PI;
    player.pitch = -follow.pitch;
  }
}

function placeCamera() {
  // a test or a film can take the camera off the walker: __tg.view = { x, y, z, yaw, pitch }, y above the ground
  const view = window.__tg?.view;
  if (view) {
    camera.position.set(view.x, field.heightAt(view.x, view.z) + (view.y ?? EYE), view.z);
    camera.rotation.set(view.pitch ?? 0, view.yaw ?? 0, 0);
    if (view.fov && view.fov !== camera.fov) {
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    return;
  }
  if (third) return;
  const pace = Math.min(1, Math.hypot(player.vx, player.vz) / RUN);
  const bob = player.onGround ? Math.sin(player.bob) * 0.022 * pace : 0;
  camera.position.set(player.x, player.y + EYE + bob - player.dip, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld();
}

// ---- the page ------------------------------------------------------------------------------------------------
const wind = { angle: Math.atan2(HERO[1], HERO[0]) + 0.9, speed: 4.5 };

function setHour(hour) {
  sky.setHour(Math.min(SUNSET, Math.max(12, hour)));
  trees.cast(sky.sunDir);
  castAt = sky.hour;
}
let noteTimer = 0;
/** A word or two at the top of the screen, gone in a moment. */
function note(text) {
  const el = $('note');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('on'), 1400);
}
/** Goes to one of the times of day and holds it there. */
function pickTime(index) {
  const time = TIMES[(index + TIMES.length) % TIMES.length];
  drift = 0;
  setHour(time.hour);
  note(time.name);
}
function setWind(speed) {
  wind.speed = Math.min(12, Math.max(0, speed));
  field.setWind(wind.angle, wind.speed);
}

// the music button shows what the music is doing; N or a click turns it (a click also lets sound begin)
const musicBtn = $('btn-music');
function showMusic() {
  musicBtn.setAttribute('aria-pressed', String(sounds.music));
  musicBtn.classList.toggle('quiet', !sounds.music);
}
function toggleMusic() {
  if (!sounds.hasMusic) return;
  sounds.setMusic(!sounds.music);
  sounds.start();
  showMusic();
  note(sounds.music ? 'Music on' : 'Music off');
}
musicBtn.onclick = (e) => {
  e.currentTarget.blur();
  toggleMusic();
};

canvas.addEventListener('click', () => {
  sounds.start();
  if (ui.open) return;
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock()?.catch?.(() => {});
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  document.body.classList.toggle('playing', locked);
  if (locked) document.body.classList.add('begun');
  if (locked) sounds.start();
  else keys.clear();
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * 0.0021;
  player.pitch = Math.min(1.45, Math.max(-1.45, player.pitch - e.movementY * 0.0021));
});
document.addEventListener('keydown', (e) => {
  keys.add(e.code);
  // (after the last of them, round to the first again)
  if (e.code === 'KeyT') pickTime(Math.max(0, TIMES.findIndex((time) => time.hour > sky.hour + 0.05)));
  for (let i = 0; i < TIMES.length; i++) if (e.code === `Digit${i + 1}`) pickTime(i);
  if (e.code === 'Digit0') {
    drift = 1;
    note('Time passing');
  }
  if (e.code === 'Comma') setHour(sky.hour - 0.25);
  if (e.code === 'Period') setHour(sky.hour + 0.25);
  if (e.code === 'KeyP') frame.paint = frame.paint ? 0 : paintWas;
  if (e.code === 'KeyN' && !e.repeat) toggleMusic();
  if (ui.open) return;
  if (e.code === 'KeyV') {
    setThird(!third);
    note(third ? 'Third person' : 'First person');
  }
  if (e.code === 'Space') e.preventDefault();
});
document.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

/** Resolves once the GPU has done everything asked of it so far, without holding the page up while it does. */
function gpuDone() {
  const gl = renderer.getContext();
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((done) => {
    const check = () => {
      const state = gl.clientWaitSync(sync, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED) return void setTimeout(check, 2);
      gl.deleteSync(sync);
      done();
    };
    check();
  });
}

// ---- the loop ------------------------------------------------------------------------------------------------
let previousScale;
function tick(dt) {
  if (third) updateWanderer(dt);
  else {
    input.read(dt);
    updatePlayer(dt);
  }
  placeCamera();
  if (graphics.scale !== previousScale) {
    previousScale = graphics.scale;
    field.setDensity(detail.density * Math.min(1, previousScale*previousScale));
  }
  trees.detail(camera, (graphics.light ? 86 : 230 * detail.cards) * graphics.scale);
  field.update(dt, camera);
  farWoods.update(dt, wind.speed);
  frame.update(dt, camera);
  clock += dt;
  if (drift > 0 && sky.hour < SUNSET && !window.__tg?.view) {
    sky.setHour(Math.min(SUNSET, sky.hour + dt * drift * DRIFT), true);
    if (Math.abs(sky.hour - castAt) > 0.04) {
      trees.cast(sky.sunDir);
      castAt = sky.hour;
    }
  }
  // what you hear depends on where you stand: leaves under a tree, water by the tarn, crickets as the light goes
  let tree = 0;
  for (const [tx, tz, kind, scale] of trees.trees) {
    if (kind > 3) break;
    const reach = (kind === 0 ? 11.5 : 5.6) * scale;
    const d = Math.hypot(player.x - tx, player.z - tz);
    tree = Math.max(tree, 1 - Math.min(1, Math.max(0, (d - reach * 0.8) / (reach * 2.2))));
  }
  const tarn = 1 - Math.min(1, Math.max(0, (tarnDistance(player.x, player.z) - 1) / 1.6));
  const gust = 0.5 + 0.5 * Math.sin(clock * 0.23) * Math.sin(clock * 0.37 + 1);
  sounds.update(dt, { wind: wind.speed, gust, tree, tarn, dusk: Math.min(1, Math.max(0, (sky.hour - 18.8) / 1.4)) });
  const toTree = treeOfSelf.distance(player.x, player.z);
  clearing.update(dt, Math.min(1, Math.max(0, (sky.hour - 16.5) / 3.2)), stillness, camera.position, graphics.light);
  const toBark = Math.max(0, toTree - trunkRadius);
  ui.setDistance(toBark);
  treeOfSelf.update(dt, Math.min(1, Math.max(0, (sky.hour - 16.5) / 3.2)), Math.max(0, 1 - toBark / 9));
  // walking in at the opening takes you inside, to the hall of doors
  // the gateway: near it, the hall is fetched ahead; in it, the hall's own picture comes up and you are through
  const toDoor = Math.hypot(player.x - treeOfSelf.door.x, player.z - treeOfSelf.door.z);
  if (toDoor < 34) warm('./fairy.html?walk&via=meadow', './places/vistas/fairy.webp');
  if (!entering && !ui.open && toDoor < Math.max(2.4, treeOfSelf.door.wide * 0.62)) { entering = true; stepThrough('./fairy.html?walk&via=meadow', ['./places/vistas/fairy.webp', '../art/self-room.webp']); }
  sky.update(dt, camera);
  frame.exposure = sky.exposure;
  const brush = frame.paint;
  if (graphics.light && !params.has('paint')) frame.paint = 0;
  frame.render(scene, camera);
  frame.paint = brush;
}

mark('land');
await stage(0.5, 'Painting the mountains');
await skyReady;
mark('skyWait');
await stage(0.64, 'Painting the clouds');
setHour(hour0);
setWind(params.has('wind') ? Number(params.get('wind')) : 4.5);
setThird(third);
if (third) updateWanderer(1 / 60);
placeCamera();
field.update(0, camera);
sky.update(0, camera);
await gpuDone();
mark('clouds');
await stage(0.78, 'Mixing paint');
await Promise.all([frame.compile(scene, camera), soundsReady]);
musicBtn.hidden = !sounds.hasMusic;
showMusic();
mark('sceneShaders');
await stage(0.9, 'Warming up');
// Warm a few real frames. The sky already received its full initial painting.
{
  const [x0, z0] = [player.x, player.z];
  keys.add('KeyW');
  input.keys.add('KeyW');
  for (let i = 0; i < detail.warm; i++) {
    tick(1 / 30);
    await gpuDone();
    if (i % 4 === 3) await stage(0.9 + 0.08 * ((i+1) / detail.warm), 'Warming up');
  }
  keys.clear();
  input.keys.clear();
  Object.assign(player, { x: x0, z: z0, vx: 0, vz: 0, walked: 0, stride: 0, bob: 0, yaw: Math.atan2(towardStart[0], towardStart[1]) + (params.has('out') ? Math.PI : 0), pitch: 0.04 });
  if (third) setThird(true);
  field.reset();
  clock = 0;
  setHour(hour0);
  tick(1 / 60);
  await gpuDone();
}
mark('warm');

// for tests and filming: everything the page is made of, and a clock to drive by hand
window.__tg = { wing, sounds, walker, follow, input, wanderer, animator, setThird, standAt, pickTime, timings, view: null, wind, THREE, renderer, scene, camera, field, frame, sky, trees, farWoods, stones, player, keys, tick, setHour, setWind, fromValley, ready: true };

// ---- the loop's switch ----------------------------------------------------------------------------------------
let last = 0;
let running = false;
/** Draws while the page says the demo can be seen, and not at all while it can't. */
function run() {
  const want = shown && !stepped && !document.hidden;
  if (want === running) return;
  running = want;
  last = performance.now();
  renderer.setAnimationLoop(
    want
      ? (now) => {
          const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
          last = now;
          graphics.tick(now);
          if (!graphics.paused) tick(dt);
        }
      : null,
  );
}

document.addEventListener('visibilitychange',run);
fitView();
loaded = true;
graphics.begin(renderer, fitView);
run();
$('loading').classList.add('gone');
setTimeout(() => $('loading').remove(), 1000);
document.body.classList.add('ready');
gardenGuide('meadow').then((g) => g?.needs().then(() => friend?.choose()));
addEventListener('pageshow', (e) => { if (e.persisted) entering = false; });
if (params.has('via')) {
  // (stepped out of the Tree: no need to be asked to begin again)
  document.body.classList.add('begun');
  setTimeout(() => document.documentElement.classList.remove('arriving'), 1200);
}
if (params.has('shot')) {
  // (?shot: the meadow alone, without her, for tools/shots)
  document.documentElement.classList.add('shot');
  wanderer.group.visible = false;
  setTimeout(() => (window.__shotReady = true), 5000);
}
block.ready();
// for the measuring tools
window.__block = { ready: true, block, timings };
