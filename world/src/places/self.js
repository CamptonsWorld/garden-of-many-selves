// Walking as yourself. Someone who has made a figure in the Wardrobe (world/wardrobe.html) and ticked "Walk the 3D
// Garden as this figure" walks, sits and flies as it, in the places and in the valley: the starter man's skeleton and
// his clips (the ones Lumina is rigged on, so every move she has is theirs too) under a body of their own
// (avatar.js). Lumina walks for everyone else, and whenever the figure cannot be made.
//
//   const me = await walkingAs();                 the saved character, or null for Lumina
//   const { man, body } = await ownFigure(me);    man: as loadMan gives it; body: avatar.js's (update, show, dispose)
//   each frame: body.update(dt)
const KEY = 'garden-character-v1';
let coming = null;

/** The saved character's own code (ui/character-model.js), brought in if the page has not loaded it yet. */
export function character() {
  if (window.GardenCharacter) return Promise.resolve(window.GardenCharacter);
  return (coming ??= new Promise((done) => {
    const s = document.createElement('script');
    s.src = new URL('../../../ui/character-model.js', import.meta.url).href;
    s.onload = s.onerror = () => done(window.GardenCharacter ?? null);
    document.head.append(s);
  }));
}

/**
 * The character to walk as, or null where Lumina walks. Nobody waits on this who has not asked for it: what is kept
 * is looked at first, and the character's code is fetched only for someone who chose to walk as themselves.
 */
export async function walkingAs() {
  try {
    if (!/"walker"\s*:\s*"self"/.test(localStorage.getItem(KEY) ?? '')) return null;
    const G = await character(), model = G?.exists() ? G.read() : null;
    return model?.walker === 'self' ? model : null;
  } catch {
    return null;
  }
}

/**
 * The person's own figure, standing on the starter man's skeleton and ready for an Animator.
 * @param model the saved character (walkingAs())
 * @returns {{ man, body }} man's own meshes are hidden; body.object is in man.object, so it comes and goes with it
 */
export async function ownFigure(model, { base = './figure/', onProgress } = {}) {
  const [{ loadMan }, { makeBody }] = await Promise.all([import('../figure/man.js'), import('./avatar.js')]);
  const man = await loadMan({ base, man: 'starter-man.glb', clips: 'starter-man-clips.glb', onProgress });
  // (a phone's small screen shows a figure half as finely modelled just as well)
  const body = makeBody(model, man.meshes[0].skeleton, { fine: matchMedia('(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)').matches ? 0.6 : 1 });
  man.object.add(body.object);
  for (const m of man.meshes) m.visible = false;
  return { man, body };
}

/** What the buttons and notices say, for whoever walks. */
export const walkWords = (own) => (own
  ? { walkIn: 'Walk in as yourself', walk: 'Walk as yourself', ready: 'Getting your figure ready', readyLive: 'Your figure is getting ready to walk.', cannot: 'You can’t walk here just now', water: 'You can’t come down over the water. Fly to the bank first.' }
  : { walkIn: 'Walk in as Lumina', walk: 'Walk as Lumina', ready: 'Lumina is getting ready', readyLive: 'Lumina is getting ready to walk.', cannot: 'She can’t walk here just now', water: 'She can’t come down over the water. Fly to the bank first.' });
