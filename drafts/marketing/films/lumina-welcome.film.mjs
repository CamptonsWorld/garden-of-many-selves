// "Lumina's welcome": a 37.5 second vertical film in the hosted, old-console style (a low-poly host, big square pixels,
// numbered steps, one or two spoken words on screen at a time, a new pose for every sentence, a sign that fills in).
// Lumina speaks four of her own welcome lines from the site, in her own voice clips (ui/voice/, see its README), so
// nothing here is a new claim or a new line. The word times below are where each word falls in its clip, found by
// lining the text up against the sound (the script that did it is described in docs/marketing/FILMING.md).
//
//   node tools/film/film.mjs drafts/marketing/films/lumina-welcome.film.mjs
//
// A draft for the team to watch and listen to: Claude cannot hear it, so a person should check that the words on
// screen keep time with her voice.

// ---- her lines: the clip, where it starts in the film, the words as shown (in groups; *stars* are gold), and each
// word's [from, to] inside the clip
const LINES = [
  { clip: '6e642983', at: 0.30, // Welcome to the Garden of Many Selves. I'm Lumina, and I keep the lanterns lit.
    show: ['Welcome', 'to the *Garden*', 'of *Many Selves*', "I'm *Lumina*", 'and I keep', 'the *lanterns* lit'], count: [1, 3, 3, 2, 3, 3],
    times: [[0.00, 0.59], [0.59, 0.71], [0.71, 0.81], [0.81, 1.30], [1.30, 1.45], [1.45, 1.70], [1.70, 2.35], [3.40, 3.57], [3.57, 4.17], [4.88, 5.03], [5.03, 5.13], [5.13, 5.46], [5.46, 5.57], [5.57, 6.14], [6.14, 6.77]] },
  { clip: 'abbee79e', at: 7.40, // This is a place to rest, to reflect, and to play. Each light on the map is a room with something gentle to try.
    show: ['This is a place', 'to *rest*', 'to *reflect*', 'and to *play*', 'Each *light*', 'on the map', 'is a *room*', 'with something', '*gentle* to try'], count: [4, 2, 2, 3, 2, 3, 3, 2, 3],
    times: [[0.00, 0.35], [0.35, 0.57], [0.57, 0.62], [0.62, 1.08], [1.08, 1.19], [1.19, 1.79], [2.02, 2.15], [2.15, 2.84], [3.64, 3.82], [3.82, 3.91], [3.91, 4.48], [5.77, 6.09], [6.09, 6.56], [6.56, 6.70], [6.70, 6.76], [6.76, 7.22], [7.50, 7.67], [7.67, 7.75], [7.75, 8.31], [8.54, 8.75], [8.75, 9.25], [9.25, 9.76], [9.76, 9.89], [9.89, 10.49]] },
  { clip: 'c7822104', at: 18.15, // Nothing here is graded, and there's no wrong way to wander. What you keep stays on your own device, yours alone to tend.
    show: ['*Nothing* here', 'is graded', "and there's", '*no wrong way*', 'to wander', 'What you keep', 'stays on your', '*own device*', '*yours* alone', 'to tend'], count: [2, 2, 2, 3, 2, 3, 3, 2, 2, 2],
    times: [[0.00, 0.40], [0.40, 0.79], [0.79, 0.97], [0.97, 1.54], [2.34, 2.49], [2.49, 2.69], [2.69, 2.92], [2.92, 3.29], [3.29, 3.68], [3.68, 3.82], [3.82, 4.40], [5.75, 5.96], [5.96, 6.04], [6.04, 6.41], [6.41, 7.08], [7.08, 7.24], [7.24, 7.38], [7.38, 7.69], [7.69, 8.38], [9.12, 9.49], [9.49, 10.03], [10.03, 10.14], [10.14, 10.68]] },
  { clip: '78bab5d1', at: 29.10, // I'll walk with you the whole way. Choose your path at the arch, and come in.
    show: ["I'll *walk* with you", 'the whole way', 'Choose your *path*', 'at the arch', 'and *come in*'], count: [4, 3, 3, 3, 3],
    times: [[0.00, 0.21], [0.21, 0.60], [0.60, 0.77], [0.77, 1.07], [1.07, 1.18], [1.18, 1.44], [1.44, 1.90], [3.09, 3.44], [3.44, 3.54], [3.54, 3.95], [3.95, 4.03], [4.03, 4.18], [4.18, 4.78], [5.22, 5.36], [5.36, 5.62], [5.62, 6.00]] },
];

// every group of words as a caption on the film's clock: it stays until the next group begins, or a breath after it ends
const SPOKEN = LINES.flatMap((line) => {
  let i = 0;
  const groups = line.show.map((text, g) => { const from = line.times[i][0], to = line.times[i + line.count[g] - 1][1]; i += line.count[g]; return { text, from: line.at + from, to: line.at + to }; });
  return groups.map((g, k) => ({ ...g, to: groups[k + 1] && groups[k + 1].from - g.to < 0.35 ? groups[k + 1].from : g.to + 0.22 }));
});
/** The captions of one shot (which runs from `start` for `seconds` on the film's clock): her words, then any others. */
const words = (start, seconds, more = [], at) => [
  ...SPOKEN.filter((w) => w.from >= start - 0.01 && w.from < start + seconds).map((w) => ({ kind: 'word', at, text: w.text, from: +(w.from - start).toFixed(2), to: +Math.min(seconds, w.to - start).toFixed(2) })),
  ...more.map((c) => ({ ...c, from: +(c.from - start).toFixed(2), to: +Math.min(seconds, c.to - start).toFixed(2) })),
];
const step = (n, text, from, to) => ({ kind: 'step', n: n + '/6', text, from, to, type: 0.45 });

const UI = '.hud-top, #begin, #modes, #piles, .line, #garden-guide, .gg-chip, .compass, #loading, #start, #prompt, #note, .together, #together, #gc';
// the stage and the 3D places are drawn 270 pixels wide and shown in big square pixels; the stage also gets the wobble.
// (The real places are filmed at the wider `view`, as in the first sample: 720 wide at dpr 0.375 is the same 270 pixels.)
const stage = (scene) => `drafts/marketing/stage/stage.html?scene=${scene}&shot&dpr=0.75&retro`;
// someone who has made a figure in the Wardrobe and chose to walk as it (this is what the site keeps in the browser)
const wanderer = { 'garden-character-v1': { name: '', avatar: { outfit: 'wanderer', build: 'balanced', skin: '#c68a5e', hair: 'tousled', hairColor: '#3b2518', eyes: 'bright', eyeColor: '#4f7a4a', back: 'cloak' }, walker: 'self', familiar: { kind: 'fox', name: '' } } };
const shot = (id, start, seconds, rest) => ({ id, seconds, ...rest, captions: words(start, seconds, rest.captions ?? [], rest.wordsAt) });

export default {
  name: 'lumina-welcome', title: 'Lumina’s welcome (sample, draft)', fps: 30, size: [1080, 1920], view: [360, 640],
  music: 'drafts/marketing/music/lantern-walk-37.ogg', musicGain: "if(gt(t,35.3),min(0.7,0.24+(t-35.3)*0.6),0.24)",
  voice: LINES.map((l) => ({ file: `ui/voice/${l.clip}.mp3`, at: l.at, gain: 1.5 })),
  out: 'tools/film/out/lumina-welcome', crf: 20,
  shots: [
    // 1. hello: wide, close, then low with the lanterns behind her. The hook is the title, typed out.
    shot('hello', 0, 7.25, { url: stage('host-hello'), pixel: true, ready: 'window.__stageReady === true', fadeIn: 0.2,
      captions: [{ kind: 'title', text: 'A journal you can\n*walk around in*', from: 0.1, to: 7.1, type: 0.9 }] }),
    // 2. rest, reflect, play: a cut and a numbered step for each
    shot('three', 7.25, 5.65, { url: stage('three-ways'), pixel: true, ready: 'window.__stageReady === true',
      captions: [step(1, 'rest', 8.6, 9.5), step(2, 'reflect', 9.55, 11.2), step(3, 'play', 11.3, 12.88)] }),
    // 3. each light on the map: the real Living Map, as a phone shows it
    shot('map', 12.9, 1.9, { url: 'map.html', ready: 'document.readyState === "complete" && !!document.querySelector("canvas, .map, main")', wait: 60, hide: '#garden-guide, .gg-chip',
      frame: (t) => window.scrollTo(0, 60 + 30 * t) }),
    // 4. is a room: the Heart of the Tree and its doors
    shot('doors', 14.8, 3.2, { url: 'world/heart.html?dpr=0.375', view: [720, 1280], pixel: true, ready: 'document.body.classList.contains("ready") && !!window.__place', hide: UI,
      begin: () => window.__place.sit() }),
    // 5. nothing graded, no wrong way to wander: close on her, then the clearing from above
    shot('wander', 18.0, 4.9, { url: stage('no-wrong-way'), pixel: true, ready: 'window.__stageReady === true',
      captions: [step(4, 'nothing is graded', 18.3, 20.4), step(5, 'no wrong way to wander', 20.75, 22.88)] }),
    // 6. what you keep stays on your own device: the Quiet Grove, walked as a Wardrobe figure
    shot('grove', 22.9, 3.8, { url: 'world/grove.html?walk&dpr=0.375', view: [720, 1280], pixel: true, storage: wanderer, hide: UI,
      ready: 'document.body.classList.contains("ready") && !!window.__place && window.__place.state === "walk"',
      begin: () => { const p = window.__place; p.walk.go(p.camera.position.clone().set(0.75, 0, 3.6)); },
      captions: [step(6, 'it stays on your device', 24.5, 26.7)] }),
    // 7. yours alone to tend: by the fire with a fox
    shot('yours', 26.7, 2.3, { url: stage('yours-to-tend'), pixel: true, ready: 'window.__stageReady === true',
      captions: [{ kind: 'step', n: '6/6', text: 'it stays on your device', from: 26.7, to: 28.98 }] }),
    // 8. I'll walk with you
    shot('walk', 29.0, 3, { url: stage('walk-with-you'), pixel: true, ready: 'window.__stageReady === true' }),
    // 9. the sign fills in; the way in
    shot('sign', 32.0, 5.5, { url: stage('the-sign'), pixel: true, ready: 'window.__stageReady === true', fadeOut: 0.35, wordsAt: 'high',
      captions: [{ kind: 'title', text: 'Free to wander', from: 35.3, to: 37.5 }, { kind: 'step', text: '*gardenofmanyselves.com*', from: 35.6, to: 37.5, type: 0.5, size: 17, at: 'under' }] }),
  ],
};
