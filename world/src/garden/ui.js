// The Garden's layer over the walk: the Tree of Self's text box, the Living Map, the prompt to speak, and the
// links back into the rest of the site. Plain DOM, styled by world/garden.css.

import { PLACES } from '../places/list.js';
import { gardenControls } from '../lib/controls.js';

const $ = (id) => document.getElementById(id);
const SITE = '../';

/** What the Tree says. A node has text and either `next`, `choices` or `end`. */
const TALK = {
  hello: { text: 'Ah, Lumina. And you have brought a traveller with you.', next: 'hello2' },
  hello2: { text: 'I am the Tree of Self. Every path in this garden begins between my roots, and every one of them finds its way back here.', next: 'ask' },
  again: { text: 'Welcome back. The door is still open, and the light is still on.', next: 'ask' },
  ask: {
    text: 'What would you like to tend today?',
    choices: [
      { label: 'My garden plot', hint: 'plant or tend an intention', href: 'intentions.html#plots' },
      { label: 'Walk the Intention Garden', hint: 'view the English cottage garden', href: 'intention-walk.html' },
      { label: 'Open today’s Daily Tending', hint: 'a short prompt', href: 'tending.html' },
      { label: 'Go inside the Heart of the Tree', hint: 'a door to every place in the Garden', href: 'world/heart.html?walk' },
      { label: 'Fairy House (3D)', hint: 'a little house in 3D', href: 'world/fairy.html' },
      { label: 'Fairy House (painted)', hint: 'the clockmaker, the fairy and a tiny tea table', href: 'fairy-house.html?from=world' },
      { label: 'Where do the other paths lead?', go: 'paths' },
      { label: 'Just rest here a while', go: 'rest' },
    ],
  },
  paths: {
    text: 'Twelve places grow from here: the Reflection Pool and the Star Observatory, the Quiet Grove, the Moon Garden, the Oracle Nook, the Labyrinth and more. Open the map and choose one. I will keep the light on.',
    choices: [
      { label: 'Open the map', action: 'map' },
      { label: 'Ask something else', go: 'ask' },
    ],
  },
  rest: { text: 'Then rest. Nothing here needs you to hurry. Watch the fireflies come out as the light goes.', end: true },
};

export function createGardenUI({ input, canvas, onPanel = () => {} }) {
  const talkEl = $('talk');
  const textEl = $('talk-text');
  const choicesEl = $('talk-choices');
  const hintEl = $('talk-hint');
  const promptEl = $('prompt');
  const mapEl = $('map');
  let open = null; // 'talk' | 'map' | null
  let node = null;
  let typing = null;
  let shown = '';
  let near = false;
  let met = false;
  try {
    met = localStorage.getItem('garden-3d-met-tree') === '1';
  } catch {}

  const idle = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' });

  function setPanel(which) {
    open = which;
    document.body.classList.toggle('panel', !!which);
    if (which) {
      input.override = idle;
      input.lockable = false;
      input.keys.clear();
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      input.override = null;
      input.lockable = true;
    }
    promptEl.hidden = !!which || !near;
    controls?.enable(!which);
    onPanel(which);
  }

  const go = (href) => leave(SITE + href);
  function leave(href) {
    document.body.style.transition = 'opacity .5s';
    document.body.style.opacity = '0';
    setTimeout(() => (location.href = href), 420);
  }

  // ---- the text box ----------------------------------------------------------------------------------------------
  function say(id) {
    node = TALK[id];
    choicesEl.innerHTML = '';
    hintEl.hidden = true;
    shown = node.text;
    textEl.textContent = '';
    clearInterval(typing);
    let i = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) finishLine();
    else
      typing = setInterval(() => {
        i += 2;
        textEl.textContent = shown.slice(0, i);
        if (i >= shown.length) finishLine();
      }, 32);
  }
  function finishLine() {
    clearInterval(typing);
    typing = null;
    textEl.textContent = shown;
    if (node.choices) {
      node.choices.forEach((c, k) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = `<kbd>${k + 1}</kbd><span></span>${c.hint ? '<small></small>' : ''}`;
        b.querySelector('span').textContent = c.label;
        if (c.hint) b.querySelector('small').textContent = c.hint;
        b.onclick = (e) => {
          e.stopPropagation();
          choose(k);
        };
        li.append(b);
        choicesEl.append(li);
      });
      choicesEl.querySelector('button')?.focus({ preventScroll: true });
    } else hintEl.hidden = false;
  }
  function choose(k) {
    const c = node?.choices?.[k];
    if (!c) return;
    if (c.href) go(c.href);
    else if (c.go) say(c.go);
    else if (c.action === 'map') {
      closeTalk();
      openMap();
    }
  }
  /** Click or E: finish the line, or go on to the next one. */
  function advance() {
    if (typing) return finishLine();
    if (node.choices) return;
    if (node.end) return closeTalk();
    say(node.next);
  }
  function openTalk() {
    talkEl.hidden = false;
    setPanel('talk');
    say(met ? 'again' : 'hello');
    met = true;
    try {
      localStorage.setItem('garden-3d-met-tree', '1');
    } catch {}
  }
  function closeTalk() {
    clearInterval(typing);
    typing = null;
    talkEl.hidden = true;
    setPanel(null);
  }
  talkEl.addEventListener('click', () => advance());

  // ---- the map ---------------------------------------------------------------------------------------------------
  const pins = $('map-pins');
  const key = document.createElement('nav');
  key.className = 'gmap-key';
  key.setAttribute('aria-label', 'Garden destinations');
  pins.parentElement.after(key);
  const places = new Map(window.gardenPlaces.map(p => [p[0], p]));
  const route = window.GardenTrail?.loop ?? [...places.keys()];
  function addStop(id, number, name, x, y, way, hint) {
    const here = id === 'self';
    const link = document.createElement('a');
    link.href = here ? '#' : way;
    link.title = hint;
    if (here) link.setAttribute('aria-current', 'location');
    link.onclick = (e) => {
      e.preventDefault();
      if (here) closeMap();
      else leave(way);
    };
    const pin = link.cloneNode(false);
    pin.onclick = link.onclick;
    pin.className = 'pin' + (here ? ' here' : '') + (id === 'campfire' ? ' fire' : '');
    pin.style.left = x + '%';
    pin.style.top = y + '%';
    pin.setAttribute('aria-label', name);
    pin.textContent = number;
    pins.append(pin);
    const badge = document.createElement('b');
    badge.textContent = number;
    link.append(badge, document.createTextNode(name));
    key.append(link);
  }
  route.forEach((id, i) => {
    const place = places.get(id);
    const [, name, , hint] = place;
    const [x, y] = place.slice(-2);
    const way = id==="campfire" ? "../campfire.html?from=world-index" : PLACES.find(([q]) => q === id)?.[2] ?? `${SITE}map.html#arrive-${id}`;
    addStop(id, i + 1, name, x, y, way, id === 'self' ? 'You are here' : hint);
  });
  const atlas=document.createElement("a");
  atlas.href="../atlas.html?from=map";
  atlas.innerHTML='<b aria-hidden="true"><i class="i-book"></i></b>Painted Atlas';
  key.append(atlas);
  function openMap() {
    mapEl.hidden = false;
    setPanel('map');
  }
  function closeMap() {
    mapEl.hidden = true;
    setPanel(null);
  }
  $('btn-map').onclick = () => (open === 'map' ? closeMap() : openMap());
  $('map-close').onclick = closeMap;
  mapEl.addEventListener('click', (e) => {
    if (e.target === mapEl) closeMap();
  });

  // ---- keys: first in line, so the valley's own keys (1 to 4 pick a time of day) wait while a panel is open ---------
  addEventListener(
    'keydown',
    (e) => {
      if (open) {
        const digit = /^Digit([1-9])$/.exec(e.code);
        if (e.code === 'Escape') open === 'map' ? closeMap() : closeTalk();
        else if (open === 'talk' && digit) choose(Number(digit[1]) - 1);
        else if (open === 'talk' && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && !(node?.choices && !typing && e.code === 'Enter')) advance();
        else if (e.code === 'KeyM' && open === 'map') closeMap();
        else return; // let Tab and arrow keys move focus among the choices
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.code === 'KeyE' && near) {
        e.stopImmediatePropagation();
        openTalk();
      } else if (e.code === 'KeyM') {
        e.stopImmediatePropagation();
        openMap();
      }
    },
    true,
  );
  promptEl.addEventListener('click', () => near && openTalk());

  // ---- the shared controls (ui/garden-controls.js): the thumb stick, a drag to look, and the action buttons ----------
  let controls = null;
  const speak = { label: 'Speak with the Tree', run: () => openTalk(), key: false }; // (E is this page's own, above)
  gardenControls().then((gc) => {
    if (!gc) return;
    controls = gc.mount({ surface: canvas, actions: ['jump', 'fly', 'view'] });
    document.body.classList.add('gc-on');
    gc.on('map', () => (open === 'map' ? closeMap() : openMap()));
    // V is the valley's own key for first or third person: the button presses it
    gc.on('view', () => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyV', key: 'v' })));
    gc.setInteract(near && !open ? speak : null);
    gc.enable(!open);
    // a phone has no mouse to lock: the first touch on the picture or the stick is the beginning
    const begin = (e) => { if (e.pointerType !== 'mouse') document.body.classList.add('begun'); };
    canvas.addEventListener('pointerdown', begin);
    document.querySelector('.gc-zone')?.addEventListener('pointerdown', begin);
  });

  return {
    get open() {
      return open;
    },
    /** Called each frame: how far the walker is from the Tree, metres. */
    go,
    setDistance(d) {
      const now = d < 9;
      if (now !== near) {
        near = now;
        promptEl.hidden = !near || !!open;
        controls?.setInteract(near ? speak : null);
      }
    },
    openTalk,
    openMap,
  };
}
