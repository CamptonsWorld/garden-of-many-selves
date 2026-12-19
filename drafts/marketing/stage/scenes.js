// The scenes that can be played on the filming stage (stage.html?scene=<id>). Plain data: a scene is who is in it,
// where they stand, what they do and when, and where the camera is. Add a scene here and it can be watched and filmed.
// How to write one, and the marks on the set, are in docs/marketing/FILMING.md.
//
// The set (metres; the fire is at 0, 0; the path comes in from +z, where the camera usually is; -x is screen left):
//   fire [0, 0] · log seats: 'log-left' [-1.75, -0.35], 'log-back' [0.15, -1.85], 'log-right' [1.8, -0.2]
//   lantern tree: its foot at [-3.6, -2.2], arching over the back of the clearing · path: [0.8, 14] to [0.2, 3.2]
//
// cast:   { id, look: a ready-made look from the Wardrobe (grove, herbs, moon, sun, tide, stars, lantern, library,
//           oracle, atlas, labyrinth, pool, gardener, fae) or avatar: {...} as the Wardrobe keeps it,
//           at: [x, z], face: [x, z] to look toward (or an id), acts: [...] }
//         { id, familiar: 'fox' | 'owl' | 'fawn' | 'cat' | 'hedgehog' | 'dragon' | 'duckling' | 'butterfly' | 'snail' | 'wisp',
//           with: id of who it keeps beside, side: metres to their right (negative: left), behind: metres, calls: [seconds] }
//         { id, lumina: true, at, face, acts: [{ t, do: 'welcome' | 'offer' | 'talk', for: seconds }] }
//           Lumina looks at the lens (eyes: 'away' lets her be); says: [[from, to, 'word'], ...] moves her lips
// acts:   { t, do: 'walk' | 'jog' | 'run', to: [x, z] } · { t, do: 'idle' | 'look' | 'sit' | 'stand' | 'jump' }
//         { t, do: 'wave' | 'cheer', for: seconds } · { t, do: 'face', to: [x, z] | id }
// sign:   { at: [x, z], face: [x, z], title, lines: [[seconds, 'text'], ...] } a wooden sign that fills in a line at a time
// camera: keys [{ t, at: [x, y, z], to: [x, y, z], fov }] eased from one to the next (two keys a hair apart make a cut); `at` and `to` may be
//         { actor: id, off: [x, y, z] } to go with someone. fov is top to bottom, in degrees (a phone held upright).
// Real people on the team are never played by a look here without their OK (docs/ART-STYLE.md).

export const SCENES = {
  // 1. The hook: someone comes up the lantern path with a light, a fox at their heel. The camera backs away, low.
  'lantern-walk': {
    title: 'The lantern walk', seconds: 6,
    cast: [
      { id: 'seer', look: 'moon', at: [0.75, 10.2], face: [0.3, 5], acts: [{ t: 0, do: 'walk', to: [0.55, 7.6] }, { t: 2.2, do: 'walk', to: [0.3, 4.4] }, { t: 5.4, do: 'look' }] },
      { id: 'fox', familiar: 'fox', with: 'seer', side: -0.55, behind: 0.15, calls: [4.6] },
    ],
    camera: { keys: [
      { t: 0, at: { actor: 'seer', off: [-0.5, 0.75, -3.1] }, to: { actor: 'seer', off: [0, 1.22, 0] }, fov: 46 },
      { t: 6, at: { actor: 'seer', off: [-0.9, 1.0, -3.9] }, to: { actor: 'seer', off: [0, 1.3, 0] }, fov: 50 },
    ] },
  },

  // 2. By the fire: two already by the fire, a third arrives and is waved in. A slow turn round the fire.
  'fireside': {
    title: 'By the fire', seconds: 8,
    cast: [
      { id: 'reader', look: 'library', at: [-1.75, -0.35], face: [0, 0], acts: [{ t: 0, do: 'sit' }] },
      { id: 'dancer', look: 'sun', at: [1.8, -0.2], face: [0, 0], acts: [{ t: 0, do: 'sit' }, { t: 2.4, do: 'face', to: 'gardener' }, { t: 2.6, do: 'wave', for: 2.4 }] },
      { id: 'oracle', look: 'oracle', at: [0.15, -1.85], face: [0, 0], acts: [{ t: 0, do: 'look' }] },
      { id: 'gardener', look: 'gardener', at: [0.9, 6.2], face: [0.5, 2.6], acts: [{ t: 0.4, do: 'walk', to: [0.6, 2.5] }, { t: 4.6, do: 'wave', for: 2 }] },
      { id: 'sparks', familiar: 'dragon', at: [-0.75, 0.95], face: [0, 0], calls: [3.4] },
      { id: 'duck', familiar: 'duckling', with: 'gardener', side: 0.45, behind: 0.3 },
    ],
    camera: { orbit: { round: [0, 0.95, 0], far: 6.6, high: 1.75, from: 22, to: -16, fov: 50, lift: 0.5 } },
  },

  // 3. The parade: five looks side by side on the path, the camera walking past them. For "dress your own figure".
  'wardrobe-parade': {
    title: 'The Wardrobe parade', seconds: 6,
    cast: [
      { id: 'a', look: 'grove', at: [-2.0, 3.0], face: [-1.2, 9], acts: [{ t: 0.3, do: 'look' }] },
      { id: 'b', look: 'herbs', at: [-1.0, 2.75], face: [-0.5, 9], acts: [{ t: 1.2, do: 'wave', for: 1.6 }] },
      { id: 'c', look: 'stars', at: [0.0, 2.6], face: [0, 9], acts: [{ t: 0, do: 'idle' }] },
      { id: 'd', look: 'tide', at: [1.0, 2.75], face: [0.5, 9], acts: [{ t: 2.8, do: 'look' }] },
      { id: 'e', look: 'fae', at: [2.0, 3.0], face: [1.2, 9], acts: [{ t: 3.8, do: 'wave', for: 1.8 }] },
      { id: 'owl', familiar: 'owl', at: [0.5, 3.35], face: [0.4, 9] },
    ],
    camera: { keys: [
      { t: 0, at: [-2.3, 1.25, 7.4], to: [-1.5, 1.0, 3.0], fov: 38 },
      { t: 6, at: [2.3, 1.25, 7.4], to: [1.5, 1.0, 3.0], fov: 38, ease: 'linear' },
    ] },
  },

  // 4. Lumina's welcome: she puts a hand to her heart, then speaks. The camera comes in slowly.
  'lumina-welcome': {
    title: 'Lumina’s welcome', seconds: 6,
    cast: [
      { id: 'lumina', lumina: true, at: [0.25, 3.1], face: [0.2, 9], acts: [{ t: 0.3, do: 'welcome', for: 2.6 }, { t: 3.1, do: 'talk', for: 2.6 }] },
      { id: 'wisp', familiar: 'butterfly', at: [0.95, 3.3], face: [0.3, 9] },
    ],
    camera: { keys: [
      { t: 0, at: [0.75, 1.42, 6.4], to: [0.25, 1.24, 3.1], fov: 40 },
      { t: 6, at: [0.5, 1.45, 5.3], to: [0.25, 1.32, 3.1], fov: 36 },
    ] },
  },

  // 5. Two friends walk in to the fire together; the camera lifts behind them into the lantern tree. An ending.
  'walk-in-together': {
    title: 'Walking in together', seconds: 7,
    cast: [
      { id: 'left', look: 'lantern', at: [0.15, 8.6], face: [0, 3], acts: [{ t: 0, do: 'walk', to: [-0.35, 2.7] }] },
      { id: 'right', look: 'pool', at: [0.95, 8.4], face: [0.6, 3], acts: [{ t: 0.15, do: 'walk', to: [0.75, 2.6] }] },
      { id: 'cat', familiar: 'cat', with: 'right', side: 0.5, behind: 0.4 },
      { id: 'host', look: 'atlas', at: [-1.75, -0.35], face: [0, 0], acts: [{ t: 0, do: 'sit' }, { t: 3.6, do: 'wave', for: 2.6 }] },
    ],
    camera: { keys: [
      { t: 0, at: [0.7, 1.15, 11.6], to: [0.35, 1.2, 6], fov: 48 },
      { t: 7, at: [0.9, 3.4, 10.4], to: [0.1, 1.5, 0], fov: 52 },
    ] },
  },

  // ---- Lumina hosts: six scenes for a film she speaks (drafts/marketing/films/lumina-welcome.film.mjs). The times in
  // `says` are where her words fall in her voice clips (ui/voice/), moved to each scene's own clock.

  // 6. She says hello: wide, then close, then low with the lanterns behind her.
  'host-hello': {
    title: 'Lumina says hello', seconds: 7.25,
    cast: [
      { id: 'lumina', lumina: true, at: [0.25, 3.1], face: [0.3, 9], acts: [{ t: 0.15, do: 'welcome', for: 2.7 }, { t: 3.5, do: 'talk', for: 1.2 }, { t: 5.0, do: 'offer', for: 2.3 }],
        says: [[0.30, 0.89, "Welcome"], [0.89, 1.01, "to"], [1.01, 1.11, "the"], [1.11, 1.60, "Garden"], [1.60, 1.75, "of"], [1.75, 2.00, "Many"], [2.00, 2.65, "Selves"], [3.70, 3.87, "I'm"], [3.87, 4.47, "Lumina"], [5.18, 5.33, "and"], [5.33, 5.43, "I"], [5.43, 5.76, "keep"], [5.76, 5.87, "the"], [5.87, 6.44, "lanterns"], [6.44, 7.07, "lit"]] },
      { id: 'wisp', familiar: 'butterfly', at: [0.95, 3.3], face: [0.3, 9] },
    ],
    camera: { keys: [
      { t: 0, at: [0.95, 1.3, 7.4], to: [0.25, 1.2, 3.1], fov: 42 }, { t: 2.945, at: [0.8, 1.32, 6.7], to: [0.25, 1.22, 3.1], fov: 42, ease: 'linear' },
      { t: 2.95, at: [0.62, 1.5, 4.8], to: [0.25, 1.44, 3.1], fov: 30 }, { t: 4.745, at: [0.56, 1.5, 4.65], to: [0.25, 1.44, 3.1], fov: 30, ease: 'linear' },
      { t: 4.75, at: [1.15, 0.85, 5.5], to: [0.1, 1.85, 0.6], fov: 46 }, { t: 7.25, at: [1.0, 0.9, 5.2], to: [0.1, 1.95, 0.6], fov: 46, ease: 'linear' },
    ] },
  },

  // 7. Rest, reflect, play: three people, a cut for each.
  'three-ways': {
    title: 'Rest, reflect, play', seconds: 5.65,
    cast: [
      { id: 'rester', look: 'library', at: 'log-left', face: [0, 0], acts: [{ t: 0, do: 'sit' }] },
      { id: 'cat', familiar: 'cat', at: [-1.1, 0.75], face: [0, 0] },
      { id: 'thinker', look: 'moon', at: [2.0, 1.2], face: [0, 0], acts: [{ t: 0, do: 'look' }] },
      { id: 'owl', familiar: 'owl', at: [2.55, 0.75], face: [0, 0] },
      { id: 'player', look: 'sun', at: [-0.4, 5.2], face: [0.4, 9], acts: [{ t: 3.75, do: 'jump' }, { t: 3.8, do: 'cheer', for: 1.7 }] },
      { id: 'fox', familiar: 'fox', at: [0.5, 5.5], face: [-0.4, 5.2], calls: [4.0] },
    ],
    camera: { keys: [
      { t: 0, at: [0.1, 1.05, 2.5], to: [-1.6, 0.8, -0.3], fov: 40 }, { t: 2.045, at: [-0.1, 1.0, 2.2], to: [-1.6, 0.8, -0.3], fov: 40, ease: 'linear' },
      { t: 2.05, at: [0.25, 1.4, -1.0], to: [2.0, 1.4, 1.2], fov: 38 }, { t: 3.645, at: [0.4, 1.4, -0.85], to: [2.0, 1.42, 1.2], fov: 38, ease: 'linear' },
      { t: 3.65, at: [0.5, 1.0, 8.3], to: [-0.2, 1.15, 5.2], fov: 42 }, { t: 5.65, at: [0.4, 1.05, 8.0], to: [-0.2, 1.2, 5.2], fov: 42, ease: 'linear' },
    ] },
  },

  // 8. Nothing is graded, no wrong way to wander: close on her, then the clearing from above with people going their own ways.
  'no-wrong-way': {
    title: 'No wrong way to wander', seconds: 4.9,
    cast: [
      { id: 'lumina', lumina: true, at: [-0.9, 3.0], face: [-0.4, 9], acts: [{ t: 0.1, do: 'talk', for: 2.1 }, { t: 2.4, do: 'offer', for: 2.5 }],
        says: [[0.15, 0.55, "Nothing"], [0.55, 0.94, "here"], [0.94, 1.12, "is"], [1.12, 1.69, "graded"], [2.49, 2.64, "and"], [2.64, 2.84, "there's"], [2.84, 3.07, "no"], [3.07, 3.44, "wrong"], [3.44, 3.83, "way"], [3.83, 3.97, "to"], [3.97, 4.55, "wander"]] },
      { id: 'one', look: 'tide', at: [-2.6, 1.6], face: [2.6, 1.9], acts: [{ t: 0, do: 'walk', to: [2.9, 2.1] }] },
      { id: 'two', look: 'gardener', at: [1.5, 6.4], face: [1.2, -2], acts: [{ t: 0, do: 'walk', to: [2.6, -1.9] }] },
      { id: 'duck', familiar: 'duckling', with: 'two', side: 0.45, behind: 0.5 },
      { id: 'three', look: 'fae', at: [2.9, -2.6], face: [-3, -1], acts: [{ t: 0.3, do: 'walk', to: [-2.9, -1.6] }] },
    ],
    camera: { keys: [
      { t: 0, at: [-0.45, 1.5, 4.9], to: [-0.9, 1.42, 3.0], fov: 32 }, { t: 2.295, at: [-0.5, 1.5, 4.75], to: [-0.9, 1.42, 3.0], fov: 32, ease: 'linear' },
      { t: 2.3, at: [1.2, 4.6, 9.2], to: [0, 0.6, 0.6], fov: 46 }, { t: 4.9, at: [0.8, 4.9, 8.8], to: [0, 0.6, 0.4], fov: 46, ease: 'linear' },
    ] },
  },

  // 9. Yours alone to tend: the wanderer by the fire with a fox, the camera drawing in.
  'yours-to-tend': {
    title: 'Yours to tend', seconds: 2.3,
    cast: [
      { id: 'wanderer', look: 'grove', at: 'log-right', face: [0, 0], acts: [{ t: 0, do: 'sit' }] },
      { id: 'fox', familiar: 'fox', at: [1.25, 0.75], face: [0, 0] },
    ],
    camera: { keys: [
      { t: 0, at: [0.2, 1.0, 2.9], to: [1.5, 0.8, -0.1], fov: 40 }, { t: 2.3, at: [0.35, 0.98, 2.6], to: [1.5, 0.82, -0.1], fov: 38, ease: 'linear' },
    ] },
  },

  // 10. I'll walk with you: the wanderer comes up the path to where she waits, the camera at their shoulder.
  'walk-with-you': {
    title: 'I’ll walk with you', seconds: 3,
    cast: [
      { id: 'lumina', lumina: true, at: [0.95, 3.2], face: [0.6, 9], eyes: 'away', acts: [{ t: 0.2, do: 'welcome', for: 2.8 }] },
      { id: 'wanderer', look: 'grove', at: [0.75, 8.6], face: [0.4, 4], acts: [{ t: 0, do: 'walk', to: [0.3, 4.4] }] },
      { id: 'fox', familiar: 'fox', with: 'wanderer', side: 0.55, behind: 0.2 },
    ],
    camera: { keys: [
      { t: 0, at: { actor: 'wanderer', off: [1.6, 1.7, 3.3] }, to: { actor: 'wanderer', off: [-0.45, 1.1, -3.2] }, fov: 44 },
      { t: 3, at: { actor: 'wanderer', off: [1.5, 1.65, 3.0] }, to: { actor: 'wanderer', off: [-0.45, 1.15, -3.2] }, fov: 44, ease: 'linear' },
    ] },
  },

  // 11. The sign fills in, the wanderer arrives and cheers: the end.
  'the-sign': {
    title: 'The sign', seconds: 5.5,
    sign: { at: [0.5, 3.7], face: [0.4, 9], wide: 1.1, high: 1.3, title: 'In the Garden', lines: [[0.3, 'rest'], [0.6, 'reflect'], [0.9, 'play'], [1.2, 'nothing graded'], [1.5, 'no wrong way'], [1.8, 'yours to tend']] },
    cast: [
      { id: 'lumina', lumina: true, at: [-0.42, 3.0], face: [0.1, 9], acts: [{ t: 0.1, do: 'offer', for: 2.2 }, { t: 2.4, do: 'welcome', for: 3 }],
        says: [[0.19, 0.54, "Choose"], [0.54, 0.64, "your"], [0.64, 1.05, "path"], [1.05, 1.13, "at"], [1.13, 1.28, "the"], [1.28, 1.88, "arch"], [2.32, 2.46, "and"], [2.46, 2.72, "come"], [2.72, 3.10, "in"]] },
      { id: 'fox', familiar: 'fox', at: [0.75, 4.5], face: [0.3, 9], calls: [2.6] },
    ],
    camera: { keys: [
      { t: 0, at: [0.35, 1.3, 7.9], to: [0.2, 1.22, 3.4], fov: 40 }, { t: 5.5, at: [0.3, 1.32, 7.5], to: [0.2, 1.25, 3.4], fov: 40 },
    ] },
  },
};
