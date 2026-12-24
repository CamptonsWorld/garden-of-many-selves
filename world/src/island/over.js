// What lies over the island: a round map in the corner, the painted map that flies you anywhere, a sign over each place
// while you are in the air, its name as you arrive, the tour's captions, and what the great Tree says. Plain elements,
// dressed by world/island.css; the island tells it where things are, and it says what was asked for.
import { V } from '../places/kit.js';
import { h, quietFocus } from '../places/page.js';
import { PLACES as PAGES } from '../places/list.js';
import { TALK } from '../garden/talk.js';
import { onMap, OWN, pinOf, PLACES } from './plan.js';

const $ = (id) => document.getElementById(id), trail = window.GardenTrail, told = new Map((window.gardenPlaces ?? []).map((p) => [p[0], p]));
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICON = {
  wing: svg('<path d="M3 13.5c4.5.3 7-1.7 8.5-5.5C13 4.8 16.5 3.5 21 4c-.7 2-2 3.1-3.8 3.5 1.3.3 2 .8 2.3 1.5-1.3 1.5-2.9 2.1-4.7 2 .9.6 1.3 1.3 1.2 2.2-1.9 1.1-3.7 1.2-5.3.5C9 16.5 6.5 17.8 3 17.5"/>'),
  map: svg('<path d="M3.5 6.2 9 4l6 2.3L20.5 4v13.8L15 20l-6-2.3-5.5 2.3zM9 4v13.7M15 6.3V20"/>'),
  walk: svg('<path d="M8.3 4.5c1.6-.3 2.7.9 2.8 2.9.1 1.7-.6 3.1-.7 4.6l-3.3.4c-.6-1.7-1.5-2.9-1.6-4.7 0-1.7 1-2.9 2.8-3.2zM7.4 14.6l3-.4c.3 1.6-.3 2.7-1.3 2.8-.9.1-1.6-.8-1.7-2.4zM15.7 7.5c1.8.3 2.7 1.6 2.5 3.3-.2 1.7-1.1 2.9-1.8 4.5l-3.2-.6c0-1.5-.5-2.9-.4-4.5.2-1.9 1.3-3 2.9-2.7zM13.1 16.9l2.9.6c-.2 1.5-1 2.4-1.9 2.2-.9-.1-1.4-1.2-1-2.8z"/>'),
  den: svg('<path d="M4 11.5 12 4l8 7.5M6 10v9.5h12V10M10 19.5v-4.3a2 2 0 0 1 4 0v4.3"/>'),
  fairy: svg('<path d="M4 12c0-4.7 3.6-8 8-8s8 3.3 8 8c0 .7-3.6 1.2-8 1.2S4 12.7 4 12zM9.5 13.2c.3 2.7-.2 4.6-1 6.8h7c-.8-2.2-1.3-4.1-1-6.8M8.5 8.8h.01M13 7.2h.01M16 9.8h.01"/>'),
  hold: svg('<path d="M9 6v12M15 6v12"/>'), go: svg('<path d="M8 5.5v13l10-6.5z"/>'), next: svg('<path d="M6 5.5v13l8.5-6.5zM17.5 6v12"/>'), land: svg('<path d="M12 3.5V15M7 10.5l5 5 5-5M5 20h14"/>'), step: svg('<path d="M6 20V8.5a6 6 0 0 1 12 0V20M4 20h16M12 11v5M9.8 13.8 12 16l2.2-2.2"/>'),
};

const page = (id) => PAGES.find(([q]) => q === id)?.[2];
/** A place's name inside a sentence: "the Tree of Self", "your den". */
export const inWords = (name) => (/^Your /.test(name) ? name.replace('Your ', 'your ') : `the ${name.replace(/^The /, '')}`);
/** Everything on the map: id, name, a line, its picture, where stepping in leads, and the pictures shown on the way. */
export const SIGHTS = [...Object.keys(PLACES).map((id) => {
  const [, name = id, , hint = ''] = told.get(id) ?? [], room = `../art/${id}-room.webp`;
  return { id, name, line: trail?.invitation[id] ?? hint, icon: trail?.icon(id) ?? '', image: `../ui/thumbs/${id}-path.webp`,
    ...(id === 'self' ? { into: 'Step inside the Tree', href: './heart.html?walk&via=world', pictures: ['./places/vistas/heart.webp', room] }
      : id === 'campfire' ? { into: 'Open the Campfire', href: '../campfire.html?from=world-index', pictures: ['../art/campfire-room.webp'] }
        : { into: `Step into ${inWords(name)}`, href: `${page(id)}?walk&via=world`, pictures: [`./places/vistas/${id}.webp`, room] }) };
}),
{ id: 'den', name: 'Your den', line: 'A home of your own to decorate', icon: ICON.den, image: '../art/den/lantern-wood-small.webp', into: 'Go in to your den', href: './den.html?walk&via=world', pictures: ['../art/den/lantern-wood-small.webp'] },
{ id: 'fairy', name: 'Fairy House', line: 'The clockmaker, the fairy and a tiny tea table', icon: ICON.fairy, image: './places/vistas/fairy.webp', into: 'Step into the Fairy House', href: './fairy.html?via=world', pictures: ['./places/vistas/fairy.webp'] }];
export const sight = (id) => SIGHTS.find((s) => s.id === id);

/**
 * @param ask  what the page does when something is chosen: { go(id), enter(id), tour(), wander(), hold(), next(), landHere(), endTour(), panel(on) }
 */
export function createOver({ calm, ask, base }) {
  let open = null, node = null, typing = 0, back = null;
  const layer = h('div', { id: 'over' }), live = h('p.sr', { role: 'status' });
  document.body.append(layer, live);

  // ---- the round map in the corner -------------------------------------------------------------------------------------------------
  const paper = h('i.mini-paper'), arrow = h('i.mini-you'), mini = h('button', { id: 'mini', type: 'button', title: 'Open the map', 'aria-label': 'Open the map', onclick: () => openMap() }, paper, arrow);
  paper.style.backgroundImage = `url("${new URL('mini.webp', base).href}")`;
  layer.append(mini);
  const purse = h('p', { id: 'purse', title: 'Gold coins hidden over the island today' }), dots = []; layer.append(purse);

  // ---- a sign over every place, while you fly -------------------------------------------------------------------------------------------
  const signs = SIGHTS.map((s) => {
    const el = h('button.sign', { type: 'button', tabindex: '-1', 'aria-label': `Fly to ${inWords(s.name)}`, onclick: () => ask.go(s.id) }, h('i', { html: s.icon }), h('span', s.name)), [x, z] = pinOf(s.id);
    layer.append(el);
    return { ...s, el, at: V(x, 0, z), shown: 0, wide: 0 };
  });
  const spot = V();

  // ---- where you are, as you arrive ---------------------------------------------------------------------------------------------------------
  const hereIcon = h('i'), hereName = h('b'), hereLine = h('span'), here = h('div', { id: 'here', 'aria-hidden': 'true' }, hereIcon, hereName, hereLine);
  layer.append(here);
  let hereOff = 0;

  // ---- how to begin ------------------------------------------------------------------------------------------------------------------------------
  const thumbs = matchMedia('(pointer: coarse)').matches;
  const keys = thumbs ? [['Left thumb', 'walk'], ['Drag', 'look round'], ['Fly button', 'up you go']] : [['W A S D', 'walk'], ['G', 'fly'], ['Drag', 'look round'], ['M', 'map']];
  const choice = (icon, label, run, gold) => h(`button.gbtn${gold ? '' : '.quiet'}`, { type: 'button', onclick: run }, h('i.ico', { html: icon }), label);
  const begin = h('section.isle-card', { id: 'begin', hidden: true, 'aria-label': 'How to begin' },
    h('div.isle-row', choice(ICON.wing, 'Fly the tour', () => ask.tour(), true), choice(ICON.map, 'Choose a place', () => openMap()), choice(ICON.walk, 'Wander', () => ask.wander())),
    h('p.isle-keys', ...keys.map(([k, what]) => h('span', thumbs ? h('b', k) : h('kbd', k), ` ${what}`))));
  layer.append(begin);

  // ---- the tour -------------------------------------------------------------------------------------------------------------------------------------
  const tourIcon = h('i.ico'), tourName = h('b'), tourLine = h('span'), hold = h('button.gbtn.quiet.round', { type: 'button', title: 'Pause', 'aria-label': 'Pause', html: ICON.hold, onclick: () => ask.hold() });
  const bar = h('section.isle-card', { id: 'tour', hidden: true, 'aria-label': 'The flying tour' }, h('div.tour-say', tourIcon, h('p', tourName, tourLine)),
    h('div.isle-row', hold, h('button.gbtn.quiet.round', { type: 'button', title: 'Next place', 'aria-label': 'Next place', html: ICON.next, onclick: () => ask.next() }), h('button.gbtn', { type: 'button', onclick: () => ask.landHere() }, h('i.ico', { html: ICON.land }), 'Land here'), h('button.gbtn.quiet.round', { type: 'button', title: 'End the tour', 'aria-label': 'End the tour', onclick: () => ask.endTour() }, h('i.i-close', { 'aria-hidden': 'true' }))));
  layer.append(bar);

  // ---- a small card: sitting by the fire -----------------------------------------------------------------------------------------------------------------
  const card = h('section.isle-card', { id: 'card', hidden: true });
  layer.append(card);

  // ---- panels ------------------------------------------------------------------------------------------------------------------------------------------------
  function setOpen(which) {
    open = which;
    document.body.classList.toggle('panel', !!which);
    if (which && document.pointerLockElement) document.exitPointerLock();
    ask.panel(!!which);
  }

  // ---- the painted map ------------------------------------------------------------------------------------------------------------------------------------------
  const map = $('map'), pins = $('map-pins'), pick = $('map-pick'), you = h('i.map-you');
  let chosen = 'self';
  for (const s of SIGHTS) {
    const [x, y] = (PLACES[s.id] ?? OWN[s.id]).pin;
    s.pin = h(`button.map-pin${OWN[s.id] ? `.small.${s.id}` : ''}`, { type: 'button', style: `left:${x}%;top:${y}%`, 'aria-label': s.name, onclick: () => (chosen === s.id && s.pin.classList.contains('on') ? (closeMap(), ask.go(s.id)) : choose(s.id)) }, h('i', { html: s.icon }), h('span', { 'aria-hidden': 'true' }, s.name));
    pins.append(s.pin);
  }
  pins.append(you);
  function choose(id, focus = true) {
    const s = sight(id); chosen = id; friend = null;
    for (const q of SIGHTS) { q.pin.classList.toggle('on', q === s); q.pin.setAttribute('aria-pressed', String(q === s)); }
    const fly = h('button.gbtn', { type: 'button', onclick: () => { closeMap(); ask.go(id); } }, h('i.ico', { html: ICON.wing }), 'Fly there');
    pick.replaceChildren(h('img', { src: s.image, alt: '', width: 280, height: 175 }), h('div', h('h3', s.name), h('p', s.line), h('div.isle-row', fly, h('button.gbtn.quiet', { type: 'button', onclick: () => ask.enter(id) }, h('i.ico', { html: ICON.step }), 'Step inside'))));
    if (focus) quietFocus(fly);
  }
  // ---- friends: whoever walks here with you, on the corner map as a light of their colour and on the painted one as themselves -------------------------
  const folk = new Map();
  let friend = null;
  /** Someone picked on the map: who they are, near what, and a way to them. */
  function pickFriend(key) {
    const q = folk.get(key); if (!q) return;
    friend = key; for (const s of SIGHTS) { s.pin.classList.remove('on'); s.pin.setAttribute('aria-pressed', 'false'); }
    const near = signs.map((s) => [s, Math.hypot(s.at.x - q.f.x, s.at.z - q.f.z)]).sort((a, b) => a[1] - b[1])[0][0];
    const fly = h('button.gbtn', { type: 'button', onclick: () => { closeMap(); ask.meet(key); } }, h('i.ico', { html: ICON.wing }), `Fly to ${q.f.name}`);
    pick.replaceChildren(h('div.map-face', q.f.face?.(96) ?? ''), h('div', h('h3', q.f.name), h('p', `Here with you, near ${inWords(near.name)}`), h('div.isle-row', fly)));
    quietFocus(fly);
  }
  function friends(all) {
    const here = new Set(all.map((f) => f.key));
    for (const [key, q] of folk) if (!here.has(key)) { q.dot.remove(); q.pin.remove(); folk.delete(key); if (friend === key && open === 'map') choose(chosen, false); }
    for (const f of all) {
      let q = folk.get(f.key);
      if (!q) { q = { dot: h('i.mini-friend'), pin: h('button.map-friend', { type: 'button', onclick: () => pickFriend(f.key) }) }; folk.set(f.key, q); paper.append(q.dot); pins.append(q.pin); }
      const [px, py] = onMap(f.x, f.z);
      for (const e of [q.dot, q.pin]) { e.style.left = `${px.toFixed(2)}%`; e.style.top = `${py.toFixed(2)}%`; }
      if (q.f?.look !== f.look) { const c = /^#[0-9a-f]{6}$/i.test(f.color ?? '') ? f.color : '#ffe2a0'; q.dot.style.setProperty('--c', c); q.pin.style.setProperty('--c', c); q.pin.setAttribute('aria-label', f.name); q.pin.replaceChildren(f.face?.(34) ?? '', h('span.map-name', { 'aria-hidden': 'true' }, f.name)); }
      q.f = f;
    }
  }
  function openMap(id = null) {
    if (open === 'map') return;
    begin.hidden = true;
    back = document.activeElement;
    const img = map.querySelector('img[data-src]');
    if (img) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
    map.hidden = false; setOpen('map');
    choose(id ?? ask.nearest() ?? 'self');
  }
  function closeMap() { if (open !== 'map') return; map.hidden = true; setOpen(null); back?.focus?.({ preventScroll: true }); }
  $('map-close').onclick = closeMap;
  $('map-tour').onclick = () => { closeMap(); ask.tour(); };
  map.addEventListener('click', (e) => { if (e.target === map) closeMap(); });

  // ---- what the Tree says ------------------------------------------------------------------------------------------------------------------------------------------
  const talk = $('talk'), text = $('talk-text'), list = $('talk-choices'), hint = $('talk-hint');
  let met = false; try { met = localStorage.getItem('garden-3d-met-tree') === '1'; } catch { /* asked as if for the first time */ }
  function say(id) {
    node = TALK[id]; list.replaceChildren(); hint.hidden = true; clearInterval(typing); let i = 0;
    if (calm) return spoken();
    text.textContent = '';
    typing = setInterval(() => { text.textContent = node.text.slice(0, i += 2); if (i >= node.text.length) spoken(); }, 32);
  }
  function spoken() {
    clearInterval(typing); typing = 0; text.textContent = node.text;
    if (!node.choices) { hint.hidden = false; return; }
    node.choices.forEach((c, k) => list.append(h('li', h('button', { type: 'button', onclick: (e) => { e.stopPropagation(); answer(k); } }, h('kbd', String(k + 1)), h('span', c.label), c.hint ? h('small', c.hint) : null))));
    list.querySelector('button')?.focus({ preventScroll: true });
  }
  function answer(k) {
    const c = node?.choices?.[k]; if (!c) return;
    if (c.href) { if (/heart\.html/.test(c.href)) { closeTalk(); return ask.enter('self'); } return ask.leave(`../${c.href}`); }
    if (c.go) return say(c.go);
    if (c.action === 'map') { closeTalk(); openMap(); }
  }
  const on = () => { if (typing) return spoken(); if (node.choices) return; if (node.end) return closeTalk(); say(node.next); };
  function openTalk() { talk.hidden = false; setOpen('talk'); say(met ? 'again' : 'hello'); met = true; try { localStorage.setItem('garden-3d-met-tree', '1'); } catch { /* said again next time */ } }
  function closeTalk() { clearInterval(typing); typing = 0; talk.hidden = true; setOpen(null); }
  talk.addEventListener('click', on);

  let noteOff = 0;
  return {
    get open() { return open; },
    openMap, closeMap, openTalk, friends,
    close() { if (open === 'map') closeMap(); else if (open === 'talk') closeTalk(); },
    /** A key while a panel is open. True if it was the panel's. */
    key(e) {
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (e.code === 'Escape' || (e.code === 'KeyM' && open === 'map')) this.close();
      else if (open === 'talk' && digit) answer(Number(digit[1]) - 1);
      else if (open === 'talk' && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && !(node?.choices && !typing)) on();
      else return false;
      return true;
    },
    /** Each frame: the corner map turns under you, and you on the painted one. */
    follow(x, z, yaw) {
      const [px, py] = onMap(x, z);
      paper.style.transform = `translate(${(-px * 3.4).toFixed(1)}px,${(-py * 2.68).toFixed(1)}px)`;
      arrow.style.transform = `rotate(${(Math.PI - yaw).toFixed(3)}rad)`;
      if (open === 'map') { you.style.left = `${px.toFixed(2)}%`; you.style.top = `${py.toFixed(2)}%`; you.style.transform = `translate(-50%,-50%) rotate(${(Math.PI - yaw).toFixed(3)}rad)`; }
    },
    /** Each frame: the signs, where the places are in the picture. `k`: how much they show (nought on the ground). `heights`: id to metres. */
    signs(camera, k, heights, wide, high) {
      const placed = [], right = wide > 640 ? 170 : 108, list2 = signs.map((s) => { spot.copy(s.at); spot.y = heights(s.id); const far = spot.distanceTo(camera.position); spot.project(camera); return [s, far, spot.x, spot.y, spot.z]; }).sort((a, b) => a[1] - b[1]);
      for (const [s, far, x, y, z] of list2) {
        const px = (x * 0.5 + 0.5) * wide, py = (0.5 - y * 0.5) * high, seen = z < 1 && px > 8 && px < wide - 8 && py > 116 && py < high - 60 && !(px > wide - right - 60 && py < (wide > 640 ? 330 : 250)), size = Math.max(0.72, Math.min(1.06, 1.16 - far / 420));
        s.wide ||= s.el.offsetWidth;
        const w = (s.wide * size) / 2 + 4, clash = placed.some(([qx, qy, qw]) => Math.abs(qx - px) < qw + w && Math.abs(qy - py) < 46), show = seen && !clash && far > 16 ? k * Math.min(1, (far - 16) / 14) : 0;
        if (show > 0.02) { placed.push([px, py, w]); s.el.style.transform = `translate(-50%,-100%) translate(${px.toFixed(1)}px,${py.toFixed(1)}px) scale(${size.toFixed(3)})`; }
        if (Math.abs(show - s.shown) > 0.01 || (show === 0) !== (s.shown === 0)) { s.shown = show; s.el.style.opacity = show.toFixed(2); s.el.classList.toggle('on', show > 0.3); }
      }
    },
    /** The name of the place you have come to. */
    here(id) {
      const s = sight(id); clearTimeout(hereOff); $('note').classList.remove('on');
      if (!s) { here.classList.remove('on'); return; }
      hereIcon.innerHTML = s.icon; hereName.textContent = s.name; hereLine.textContent = s.line; here.classList.add('on'); live.textContent = `${s.name}. ${s.line}`;
      hereOff = setTimeout(() => here.classList.remove('on'), 4200);
    },
    /** Today's gold coins: how many have been found, of how many, and where the others are (points on the corner map). */
    coins(got, all, left) {
      purse.hidden = !left.length && !got; purse.innerHTML = window.GardenCoins?.COIN ?? ''; purse.append(h('span', { 'aria-label': `${got} of ${all} gold coins found today` }, `${got} of ${all}`));
      while (dots.length) dots.pop().remove();
      for (const p of left) { const [px, py] = onMap(p.x, p.z), d = h('i.mini-coin', { style: `left:${px}%;top:${py}%` }); paper.append(d); dots.push(d); }
    },
    begin(show) { begin.hidden = !show; if (show) quietFocus(begin.querySelector('button')); },
    get beginning() { return !begin.hidden; },
    /** The tour's bar: null puts it away. */
    tour(id, held = false) {
      const s = sight(id); bar.hidden = !id;
      if (s && tourName.textContent !== s.name) { tourIcon.innerHTML = s.icon; tourName.textContent = s.name; tourLine.textContent = s.line; bar.querySelector('.tour-say').animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: calm ? 0 : 420, easing: 'ease-out' }); live.textContent = `${s.name}. ${s.line}`; }
      hold.innerHTML = held ? ICON.go : ICON.hold; hold.title = held ? 'Go on' : 'Pause'; hold.setAttribute('aria-label', hold.title);
    },
    card(kids) { card.hidden = !kids; if (kids) { card.replaceChildren(...kids); quietFocus(card.querySelector('a,button')); } },
    choice,
    note(words) { const el = $('note'); el.textContent = words; el.classList.add('on'); live.textContent = words; clearTimeout(noteOff); noteOff = setTimeout(() => el.classList.remove('on'), 2200); },
  };
}
