// "Walk the Garden": the first sample vertical film, 30 seconds, filmed from the site itself.
// Cut to the music's bars (96 beats a minute: a bar is 2.5 s). Every caption is the site's own claim, kept honest:
// free to wander, nothing graded, what you keep stays on your device, human-led and AI-assisted.
// A DRAFT for the team: nothing here is posted until a person has watched it and said yes.
//   node tools/film/film.mjs drafts/marketing/films/walk-the-garden.film.mjs
// The script, beat by beat, with hook variants to test: docs/marketing/FILMING.md.

const UI = '.hud-top, #begin, #modes, #piles, .line, #garden-guide, .compass, #loading, #start, #prompt, #note, .together, #together, #gc';
const stage = (scene, from = 0) => `drafts/marketing/stage/stage.html?scene=${scene}&shot&dpr=1.5${from ? `&t=${from}` : ''}`;
// someone who has made a figure in the Wardrobe and chose to walk as it (this is what the site keeps in the browser)
const wanderer = { 'garden-character-v1': { name: '', avatar: { outfit: 'wanderer', build: 'balanced', skin: '#c68a5e', hair: 'tousled', hairColor: '#3b2518', eyes: 'bright', eyeColor: '#4f7a4a', back: 'cloak' }, walker: 'self', familiar: { kind: 'fox', name: '' } } };

export default {
  name: 'walk-the-garden', title: 'Walk the Garden (sample, draft)', fps: 30, size: [1080, 1920], view: [360, 640],
  music: 'drafts/marketing/music/lantern-walk.ogg',
  out: 'tools/film/out/walk-the-garden',
  shots: [
    // 1. the hook: someone comes up the lantern path. On the stage (drafts/marketing/stage), with the Wardrobe's Moon seer.
    { id: 'hook', url: stage('lantern-walk'), view: [720, 1280], seconds: 5, ready: 'window.__stageReady === true', fadeIn: 0.25,
      captions: [{ from: 0.1, to: 2.45, text: 'A journal you can walk around in.', kind: 'hook' }, { from: 2.6, to: 4.9, text: 'No scores. No wrong way to wander.', kind: 'hook' }] },

    // 2. the real 3D Garden: Heart of the Tree (world/heart.html), gliding in from the doorway to the seat.
    { id: 'heart', url: 'world/heart.html?dpr=1.5', view: [720, 1280], seconds: 5, ready: 'document.body.classList.contains("ready") && !!window.__place', hide: UI,
      begin: () => { window.__place.sit(); },
      captions: [{ from: 0.1, to: 2.4, text: 'This is the Garden of Many Selves.', kind: 'line', at: 'top' }, { from: 2.55, to: 4.9, text: 'Twelve doorways. Each one a place to tend a part of you.', kind: 'line', at: 'top' }] },

    // 3. the Quiet Grove (world/grove.html), walked as your own Wardrobe figure, a fox familiar at your side.
    { id: 'grove', url: 'world/grove.html?walk&dpr=1.5', view: [720, 1280], seconds: 5, storage: wanderer, hide: UI, wait: 300,
      ready: 'document.body.classList.contains("ready") && !!window.__place && window.__place.state === "walk"',
      begin: () => { const p = window.__place; p.walk.go(p.camera.position.clone().set(0.75, 0, 3.6)); },
      captions: [{ from: 0.1, to: 2.4, text: 'Rest on the bench. Breathe with the lantern.', kind: 'line', at: 'top' }, { from: 2.55, to: 4.9, text: 'What you keep stays on your device.', kind: 'line', at: 'top' }] },

    // 4. the painted site, as it is on a phone: the Living Map (map.html), scrolled.
    { id: 'painted', url: 'map.html', seconds: 2.5, ready: 'document.readyState === "complete" && !!document.querySelector("canvas, .map, main")', wait: 60,
      hide: '#garden-guide, .gg-chip',
      frame: (t) => { const k = Math.min(1, Math.max(0, (t - 0.5) / 1.9)), e = k * k * (3 - 2 * k); window.scrollTo(0, e * 300); },
      captions: [{ from: 0.1, to: 2.4, text: 'Painted places. Human‑led, AI‑assisted.', kind: 'line', at: 'low' }] },

    // 5. the Wardrobe (world/wardrobe.html), as it is on a phone: four ready-made looks tried on, then a walk.
    { id: 'wardrobe', url: 'world/wardrobe.html?dpr=2', seconds: 5, ready: 'document.body.classList.contains("ready") || !!document.querySelector(".cards .card")', wait: 120,
      hide: '#loading, #garden-guide, .gg-chip',
      at: [[0.9, () => document.querySelectorAll('.cards:not(.outfits) .card')[2].click()], [1.8, () => document.querySelectorAll('.cards:not(.outfits) .card')[3].click()],
        [2.7, () => document.querySelectorAll('.cards:not(.outfits) .card')[8].click()], [3.5, () => document.querySelector('[data-pose="Walk"]').click()], [3.9, () => document.querySelectorAll('.cards:not(.outfits) .card')[13].click()]],
      captions: [{ from: 0.1, to: 2.4, text: 'Dress your own figure.', kind: 'hook', at: 'low' }, { from: 2.55, to: 4.9, text: 'Then walk the Garden as yourself.', kind: 'hook', at: 'low' }] },

    // 6. the campfire circle, on the stage: a friend is waved in.
    { id: 'campfire', url: stage('campfire-circle', 1.2), view: [720, 1280], seconds: 5, ready: 'window.__stageReady === true',
      captions: [{ from: 0.1, to: 2.4, text: 'Bring a friend. Or a familiar.', kind: 'line', at: 'top' }, { from: 2.55, to: 4.9, text: 'Free to wander.\nNo email, no password.', kind: 'line', at: 'top' }] },

    // 7. the end card: two walk in together, the camera lifts into the lantern tree. It cuts back to shot 1 cleanly (a loop).
    { id: 'end', url: stage('walk-in-together', 2.6), view: [720, 1280], seconds: 2.5, ready: 'window.__stageReady === true', fadeOut: 0.3,
      captions: [{ from: 0.15, to: 2.5, text: 'The Garden of Many Selves|Free to wander. Nothing graded.|gardenofmanyselves.com', kind: 'end' }] },
  ],
};
