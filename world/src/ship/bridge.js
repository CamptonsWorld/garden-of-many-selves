// What a ship asks of the basket and the sheets that a den does not: the Ship and View parts of the basket, the wheel (where
// to be), and the hatch (where to go). den/panel.js lays them out with its own cells, chips and colours.
import { DECKS, DRIVES, FLOORS, HOME, HOMES, HOURS, LANDS, PROWS, ROOMS, SIZES, WEATHERS, WINGS } from '../den/place.js';
import { SOUNDS } from '../den/sounds.js';
import { patterns } from '../den/look.js';
import { ICON } from '../den/icons.js';
import { own } from '../den/words.js';

/** A line about each view, for the wheel. */
const LINES = { lull: 'Down in the grass, among the gourds', stars: 'Small worlds, a long way from anywhere', ringed: 'Close enough to count the rings', nebula: 'Blossoms as big as houses', hush: 'Low over pale hills', comet: 'Keeping pace with the long tail', lamps: 'Somebody lit every one', above: 'Morning, over the Tree of Self' };

export function createBridge(den, P) {
  const { h, cell, chips, fold, attempt, sheetUp, say, commit } = P;
  const out = () => den.roof(false), into = () => { if (!den.roofOff) den.roof(true); };
  /** What is on the outside is tried with the ship whole, so that it can be seen. */
  const pick = (key, call = (n) => n, outside = false) => (id, name, cost) => { const old = den.den.home[key]; outside ? out() : into(); attempt(key, id, call(name), cost, () => den.home({ [key]: id }), () => den.home({ [key]: old })); };
  const set = (k, outside) => (c) => { outside ? out() : into(); den.home({ [k]: c }); commit(); };

  function hull(list) {
    const { home } = den.den, K = HOME[home.id];
    list.push(h('div.den-grid.wide', HOMES.map((x) => cell({ id: `ship:${x.id}`, name: x.name, cost: x.price, own: den.owns('home', x.id), on: home.id === x.id, small: x.hint, run: () => { const old = { ...den.den.home }; out(); attempt('home', x.id, x.name, x.price, () => den.home({ id: x.id, a: '', b: '', c: '', d: '', e: '', f: '', floor: x.floor, wing: x.wing, drive: x.drive, prow: x.prow }), () => den.home(old)); } }))));
    list.push(chips('How big', SIZES, home.size, pick('size', (n) => `A ${n.toLowerCase()} ship`), 'size'));
    list.push(h('h3.ship-part', 'Inside'));
    list.push(chips('Rooms', ROOMS, home.rooms, pick('rooms'), 'rooms'), chips('Decks', DECKS, home.deck, pick('deck'), 'deck'), chips('Floor', FLOORS, home.floor, (id) => { into(); den.home({ floor: id }); commit(); }, 'floor'));
    list.push(h('h3', 'Wallpaper'), patterns(home.paper, home.c || K.c, home.ink || '#a9764a', (id) => { into(); den.home({ paper: id }); commit(); }, 'None'));
    list.push(fold('Inside walls', home.c, set('c')), ...(home.paper ? [fold('Wallpaper colour', home.ink, set('ink'))] : []), fold('Floor colour', home.f, set('f')), fold('Its lights', home.e, set('e')));
    list.push(h('h3.ship-part', 'Outside'));
    // (a wing that came with a ship is not charged for while it is on that ship)
    const some = (key, label, L) => chips(label, L.map(([id, name, cost]) => [id, name, id === K[key] ? 0 : cost]), home[key], (id, name, cost) => (id === K[key] ? (() => { out(); den.home({ [key]: id }); commit(); })() : pick(key, undefined, true)(id, name, cost)), key);
    list.push(some('wing', 'Wings', WINGS), some('drive', 'What moves it along', DRIVES), some('prow', 'What looks ahead', PROWS));
    list.push(fold('Outside', home.a, set('a', true)), fold('Trim and roof', home.b, set('b', true)), fold('Wings and door', home.d, set('d', true)));
  }
  function view(list) {
    const d = den.den, go = (kind, call = (n) => n) => (id, name, cost) => { const old = den.den[kind]; attempt(kind, id, call(name), cost, () => den.place({ [kind]: id }), () => den.place({ [kind]: old })); };
    list.push(h('p.den-lead', 'Where your ship is, and what you see from its windows.'));
    list.push(h('div.den-grid.wide', LANDS.map(([id, name, cost]) => cell({ id: `view:${id}`, name, cost, own: den.owns('land', id), on: d.land === id, run: () => go('land')(id, name, cost) }))));
    list.push(chips('Light', HOURS, d.hour, go('hour'), 'hour'), chips('Drifting by', WEATHERS, d.weather, go('weather'), 'weather'));
    list.push(h('div.den-chips', { role: 'group', 'aria-label': 'Sound' }, h('h3', 'Sound'), h('div', [['', 'Quiet'], ...SOUNDS].map(([id, name]) => h('button.den-chip', { type: 'button', 'aria-pressed': String((d.sound || '') === id), onclick: () => { den.sound(id); commit(); } }, name)))));
    list.push(fold('Colour of the sky', d.grass, (c) => { den.place({ grass: c }); commit(); }));
  }

  // ---- the wheel ---------------------------------------------------------------------------------------------------------------------
  /** Stars draw out past the windows, and somewhere else is there when they settle. */
  function travel(id, name) {
    const go = () => { den.place({ land: id }); den.commit(); say(id === 'lull' ? 'Landed, softly.' : `${name}.`); };
    if (den.calm) { go(); return; }
    const v = document.createElement('div'); v.className = 'ship-away'; v.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 46; i++) { const s = document.createElement('i'), a = Math.random() * 360; s.style.cssText = `--a:${a}deg;--d:${(Math.random() * 0.5).toFixed(2)}s;--w:${(8 + Math.random() * 26).toFixed(0)}vmax;--o:${(4 + Math.random() * 30).toFixed(0)}vmax`; v.append(s); }
    document.body.append(v); den.tone('wish'); setTimeout(() => { go(); setTimeout(() => v.classList.add('gone'), 260); setTimeout(() => v.remove(), 1500); }, 900);
  }
  function course() {
    if (den.guest) { say('Only whoever keeps this ship can steer it.'); return; }
    const d = den.den, box = h('div.den-grid.wide.ship-course');
    const b = sheetUp('Set a course', [h('p', 'Turn the wheel, and your ship goes there with everything in it.'), box, h('p.den-help', { role: 'status' })]);
    const said = b.querySelector('.den-help'), draw = () => box.replaceChildren(...LANDS.map(([id, name, cost]) => cell({ id: `view:${id}`, name, small: LINES[id], cost, own: den.owns('land', id), on: d.land === id, run: () => {
      if (d.land === id) { b.close(); return; }
      if (!den.owns('land', id)) { const have = den.coins.balance(); if (have < cost) { said.textContent = `${name} is ${cost} coins. You have ${have}.`; return; } said.replaceChildren(`${name} is ${cost} coins, and then it is yours for good. `, h('button.den-chip', { type: 'button', onclick: () => { if (den.coins.buy(`ship-land-${id}`, cost, name)) { b.close(); travel(id, name); } } }, 'Go there')); return; }
      b.close(); travel(id, name);
    } }))); draw();
    there('./crossing.html').then((yes) => { if (yes) box.after(h('p', h('a.gbtn.quiet', { href: `./crossing.html?from=ship${den.params.get('circle') ? `&circle=${encodeURIComponent(den.params.get('circle'))}` : ''}` }, 'Watch the crossing to Lull'))); });
  }

  // ---- the hatch ------------------------------------------------------------------------------------------------------------------------
  // (own: these name other places, so the den stays a den here)
  const way = (name, line, href) => h('li', h('a', { href }, h('b', own(name)), h('small', own(line))));
  // A page is offered only once it is there: Lull and the crossing are made beside this one, and may come later.
  const found = new Map(), there = (href) => { const u = href.split('?')[0]; if (!found.has(u)) found.set(u, fetch(u, { method: 'HEAD' }).then((r) => r.ok, () => false)); return found.get(u); };
  function hatch() {
    const [lull, ...rest] = P.ways, list = h('ul.den-ways', ...rest.map((w) => way(...w)));
    there(lull[2]).then((yes) => { if (yes) list.prepend(way(...lull)); });
    sheetUp('The hatch', [list], { cls: 'small' });
  }
  return { hull, view, course, hatch, icon: ICON };
}
