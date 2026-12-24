// What sits over the den: the way in, the row of things to do, the basket of decorations, the coin purse, photos, the
// link to share, and the cards that open from what the visitor has made. den.js does the work; this only asks for it.
import { h, link } from '../places/visit.js';
import { CATS, DYES, PIECES } from './index.js';
import { FLOORS, HOME, HOMES } from './homes.js';
import { HOURS, LANDS, SEASONS, WEATHERS } from './land.js';
import { madeThings } from './made.js';
import { MOST, pack } from './state.js';

const I = (d, o = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${o}>${d}</svg>`;
const ICON = {
  decorate: I('<path d="M4 20c5-1 4-6 8-10s7-5 8-6c0 2-2 5-6 9s-9 3-10 7z"/><path d="M13 9l3 3"/><path d="M5 5v4M3 7h4"/>'), walk: I('<path d="M8 4c2 0 2.5 2.5 2 4.5S8.5 12 7 12s-2-2-1.7-4S6.5 4 8 4zM16 9c2 0 2.5 2 2.2 4S17 16.5 15.5 16.5s-2-1.5-2-3.5.5-4 2.5-4zM6 14.5h3l-.3 1.5a1.5 1.5 0 0 1-2.7 0zM14 19h3l-.3 1a1.5 1.5 0 0 1-2.5 0z"/>'),
  photo: I('<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H8l1.5-2.5h5L16 7h3.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/>'), share: I('<path d="M12 15V4M8 7.5L12 3.5l4 4"/><path d="M5 12v7h14v-7"/>'), done: I('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  left: I('<path d="M5 12a7 7 0 1 0 2.5-5.3L5 9"/><path d="M5 4v5h5"/>'), right: I('<path d="M19 12a7 7 0 1 1-2.5-5.3L19 9"/><path d="M19 4v5h-5"/>'), bigger: I('<path d="M4 20L20 4M13 4h7v7M4 13v7h7"/>'), smaller: I('<path d="M19 5l-6 6M13 5v6h6M5 19l6-6M11 19v-6H5"/>'), up: I('<path d="M12 19V5M6 11l6-6 6 6"/>'), down: I('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  copy: I('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>'), away: I('<path d="M4 9h16l-1.5 10h-13zM8 9l2-5M16 9l-2-5"/>'), undo: I('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'), redo: I('<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0-6 6"/>'), eye: I('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'), roof: I('<path d="M3 12l9-8 9 8"/><path d="M6 13v7h12v-7"/>'), list: I('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
};
const seg = (label, icon, run, kind = '') => h(`button.gbtn.den-do${kind ? `.${kind}` : ''}`, { type: 'button', onclick: run, html: `${ICON[icon] ?? ''}<span>${label}</span>` });

export function createPanel(den) {
  const { guest, coins, act, phone } = den;
  const live = h('p.sr', { role: 'status' }), note = h('p.den-note', { role: 'status' });
  let noteAt = 0;
  function say(text) { note.textContent = text; note.classList.add('on'); clearTimeout(noteAt); noteAt = setTimeout(() => note.classList.remove('on'), 5200); }

  // ---- the pictures of the pieces: one sheet, brought in when the basket first opens --------------------------------------------
  const sheet = { ready: null, map: null }, near = (f) => new URL(`../../places/den/${f}`, import.meta.url).href;
  const thumbs = () => (sheet.ready ??= fetch(near('thumbs.json')).then((r) => r.json()).then((m) => { sheet.map = m; for (const [k, f] of [['pieces', 'thumbs.webp'], ['views', 'views.webp']]) document.documentElement.style.setProperty(`--den-${k}`, `url(${near(f)})`); for (const el of document.querySelectorAll('.den-pic[data-pic]')) pic(el, el.dataset.pic); }).catch(() => { sheet.ready = null; }));
  function pic(el, id) { el.dataset.pic = id; const k = id.includes(':') ? 'views' : 'pieces', m = sheet.map?.[k], n = m?.at[id]; if (n === undefined) return el; Object.assign(el.style, { backgroundImage: `var(--den-${k})`, backgroundSize: `${m.cols * 100}% ${m.rows * 100}%`, backgroundPosition: `${((n % m.cols) / (m.cols - 1)) * 100}% ${(Math.floor(n / m.cols) / (m.rows - 1)) * 100}%` }); return el; }
  const picture = (id) => pic(h('i.den-pic', { 'aria-hidden': 'true' }), id);
  const price = (n) => h('span.den-price', { html: `${coins?.COIN ?? ''}<b>${n}</b>` });

  // ---- the row of things to do ------------------------------------------------------------------------------------------------------
  const dock = h('div.den-dock', { role: 'group', 'aria-label': 'Your den' });
  const purseB = !guest && coins ? h('button.gbtn.quiet.den-purse', { type: 'button', onclick: () => purse() }) : null;
  if (purseB) document.getElementById('actions')?.prepend(purseB);
  const decorateB = seg('Decorate', 'decorate', () => { thumbs(); den.setMode('decorate'); }), walkB = seg('Walk about', 'walk', () => den.goWalk(), 'quiet'), photoB = seg('Take a photo', 'photo', () => photo(), 'quiet'), shareB = seg('Share', 'share', () => share(), 'quiet'), stopB = seg('Stop walking', 'eye', () => den.setMode('look'), 'quiet');
  const nearB = h('button.gbtn.den-near', { type: 'button', hidden: true });
  if (guest) dock.append(h('a.gbtn.den-do', { href: './den.html', html: `${ICON.decorate}<span>Go to my own den</span>`, onclick: () => setTimeout(() => location.reload(), 30) }), walkB, photoB, stopB);
  else dock.append(decorateB, walkB, photoB, shareB, stopB);

  // ---- the basket ---------------------------------------------------------------------------------------------------------------------
  const TABS = [['home', 'Home', 'fairy-door'], ['place', 'Place & sky', 'sundial'], ['made', 'Made by you', 'dream-willow'], ...CATS.map(([id, name]) => [id, name, { grow: 'poppies', trees: 'cherry', paths: 'stepping-path', water: 'pond', seats: 'armchair', home: 'cosy-bed', lights: 'lantern', friends: 'stone-fox', wonders: 'balloon' }[id]]).map(([id, name, p]) => [`c-${id}`, name, p]), ['here', 'In my den', 'treasure-chest']];
  let tab = 'c-grow';
  const tabs = h('div.den-tabs', { role: 'tablist', 'aria-label': 'What to change' }), body = h('div.den-body', { role: 'tabpanel', tabindex: '-1' }), pieceBox = h('div.den-piece', { hidden: true }), tryBar = h('div.den-try', { hidden: true });
  const undoB = h('button.den-icon', { type: 'button', 'aria-label': 'Undo', title: 'Undo', html: ICON.undo, onclick: () => den.undo() }), redoB = h('button.den-icon', { type: 'button', 'aria-label': 'Redo', title: 'Redo', html: ICON.redo, onclick: () => den.redo() }), roofB = h('button.den-icon', { type: 'button', 'aria-label': 'Lift the roof off', title: 'Lift the roof off', 'aria-pressed': 'false', html: ICON.roof, onclick: () => { den.roof(!den.roofOff); sync(); } });
  const doneB = h('button.gbtn.den-finish', { type: 'button', html: `${ICON.done}<span>Done</span>`, onclick: () => den.setMode('look') });
  const panel = h('section.den-panel', { 'aria-label': 'Decorate your den', hidden: true }, h('div.den-head', h('h2', 'Decorate'), roofB, undoB, redoB, doneB), h('div.den-basket', tabs, body), pieceBox, tryBar);
  for (const [id, name, p] of TABS) tabs.append(h('button.den-tab', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => open(id) }, picture(p), h('span', name)));
  tabs.onkeydown = (e) => { const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const i = (TABS.findIndex(([id]) => id === tab) + k + TABS.length) % TABS.length; open(TABS[i][0]); tabs.children[i].focus(); };
  function open(id) { if (id !== tab) giveBack(); tab = id; for (const b of tabs.children) { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } draw(); body.scrollTop = 0; }
  const cell = ({ id, name, cost = 0, own = true, on = false, small = '', run }) => h(`button.den-cell${on ? '.on' : ''}`, { type: 'button', onclick: run, 'aria-pressed': on ? 'true' : null, 'aria-label': `${name}${own ? '' : `, ${cost} coins`}` }, picture(id), h('span.den-name', name), small ? h('small', small) : null, !own ? price(cost) : null);
  const chips = (label, list, now, run, kind) => h('div.den-chips', { role: 'group', 'aria-label': label }, h('h3', label), h('div', list.map(([id, name, cost = 0]) => { const own = den.owns(kind, id); return h('button.den-chip', { type: 'button', 'aria-pressed': String(id === now), onclick: () => run(id, name, cost, own) }, name, own ? null : price(cost)); })));
  const dyes = (label, now, run) => h('div.den-dyes', { role: 'group', 'aria-label': label }, h('h3', label), h('div', h('button.den-dye.own', { type: 'button', 'aria-label': 'Its own colour', title: 'Its own colour', 'aria-pressed': String(!now), onclick: () => run('') }), DYES.map((c, i) => h('button.den-dye', { type: 'button', style: `background:${c}`, 'aria-label': `Colour ${i + 1}`, 'aria-pressed': String(c === now), onclick: () => run(c) }))));

  // ---- trying a home, a place or a sky before bringing it home -------------------------------------------------------------------------
  let trying = null;
  function attempt(kind, id, name, cost, put, was) {
    giveBack(true);
    put();
    if (den.owns(kind, id)) { den.commit(); draw(); return; }
    trying = { kind, id, name, cost, was }; draw();
    const have = coins.balance();
    tryBar.hidden = false;
    tryBar.replaceChildren(h('p', h('b', name), have >= cost ? ` is ${cost} coins, and then it is yours for good.` : ` is ${cost} coins. You have ${have}.`), h('div', have >= cost ? h('button.gbtn', { type: 'button', onclick: () => { if (!coins.buy(`den-${kind}-${id}`, cost, name)) return; den.tone('coin'); trying = null; tryBar.hidden = true; den.commit(); draw(); say(`${name} is yours.`); } }, 'Bring it home') : h('button.gbtn', { type: 'button', onclick: () => purse() }, 'Ways to earn coins'), h('button.gbtn.quiet', { type: 'button', onclick: () => giveBack() }, 'Put it back')));
  }
  function giveBack(quiet) { if (!trying) return; const { was } = trying; trying = null; tryBar.hidden = true; was(); if (!quiet) draw(); }

  function draw() {
    const d = den.den, out = [];
    if (tab === 'home') {
      out.push(h('div.den-grid.wide', HOMES.map((x) => cell({ id: `home:${x.id}`, name: x.name, cost: x.price, own: den.owns('home', x.id), on: d.home.id === x.id, small: x.hint, run: () => { const old = { ...d.home }; attempt('home', x.id, x.name, x.price, () => den.home({ id: x.id, a: '', b: '', c: '', f: '', floor: x.floor }), () => den.home(old)); } }))));
      const set = (k) => (c) => { den.home({ [k]: c }); if (!trying) den.commit(); draw(); };
      out.push(chips('Floor', FLOORS, d.home.floor, (id) => { den.home({ floor: id }); if (!trying) den.commit(); draw(); }, 'floor'), dyes('Outside', d.home.a, set('a')), dyes(HOME[d.home.id].id === 'root' ? 'Leaves' : 'Roof and trim', d.home.b, set('b')), dyes('Inside walls', d.home.c, set('c')), dyes('Floor colour', d.home.f, set('f')));
    } else if (tab === 'place') {
      out.push(h('div.den-grid.wide', LANDS.map(([id, name, cost]) => cell({ id: `land:${id}`, name, cost, own: den.owns('land', id), on: d.land === id, run: () => { const old = d.land; attempt('land', id, name, cost, () => den.place({ land: id }), () => den.place({ land: old })); } }))));
      const pick = (kind) => (id, name, cost) => { const old = d[kind]; attempt(kind, id, name, cost, () => den.place({ [kind]: id }), () => den.place({ [kind]: old })); };
      out.push(chips('Season', SEASONS, d.season, pick('season'), 'season'), chips('Time of day', HOURS, d.hour, pick('hour'), 'hour'), chips('Weather', WEATHERS, d.weather, pick('weather'), 'weather'));
    } else if (tab === 'made') {
      out.push(h('p.den-lead', 'What you make in the Garden comes to live here by itself. Only you can see what it says.'));
      out.push(h('ul.den-made', madeThings().map((m) => { const here = den.things.find((t) => t.q.i === `~${m.id}`); return h('li', h('div', h('b', m.name), h('small', m.line)), here ? h('button.gbtn.quiet', { type: 'button', onclick: () => { den.choose(here); den.lookAt(here); } }, 'Move it') : m.count ? h('button.gbtn.quiet', { type: 'button', onclick: () => den.back(m.id) }, 'Bring it out') : link(...m.more)); })));
    } else if (tab === 'here') {
      const list = den.things.filter((t) => !t.trying);
      out.push(h('p.den-lead', `${list.length} of ${MOST} things. Choose one to find it.`));
      out.push(h('ul.den-here', list.map((t) => h('li', h('button', { type: 'button', onclick: () => { den.choose(t); den.lookAt(t); } }, t.p.made ? h('i.den-pic.own') : picture(t.p.id), h('span', t.p.name))))));
      out.push(h('div.den-row', h('button.gbtn.quiet', { type: 'button', onclick: () => ask('Clear the den?', 'Everything you placed goes back in the basket. Undo brings it back.', 'Clear it', () => den.clear()) }, 'Clear the den'), h('button.gbtn.quiet', { type: 'button', onclick: () => ask('Start again?', 'The den goes back to how it was on your first day. What you have brought home stays yours, and undo brings this den back.', 'Start again', () => den.startAgain()) }, 'Start again')));
    } else {
      const cat = tab.slice(2);
      out.push(h('div.den-grid', PIECES.filter((p) => p.cat === cat && !p.gone).map((p) => cell({ id: p.id, name: p.name, cost: p.price, own: !p.price || !coins || coins.owns(`den-${p.id}`), run: () => den.bring(p.id) }))));
    }
    body.replaceChildren(...out);
  }

  // ---- one piece, chosen --------------------------------------------------------------------------------------------------------------------
  let shown = null, came = '';
  function showPiece(t) {
    // (the keyboard's place is kept: onto the piece when it is chosen, back to where it came from in the basket after)
    const on = document.activeElement, inside = panel.contains(on), label = inside ? on.getAttribute('aria-label') : '';
    if (inside && t && !shown) came = label;
    const had = shown, settle = () => { if (!inside || (!t && !had)) return; const find = (box, l) => l && [...box.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === l && !x.disabled); (t ? find(pieceBox, label) || pieceBox.querySelector('h3') : find(body, came) || tabs.querySelector('[aria-selected=true]'))?.focus({ preventScroll: true }); };
    shown = t; panel.classList.toggle('has-piece', !!t); pieceBox.hidden = !t;
    if (!t) { pieceBox.replaceChildren(); if (tab === 'here' || tab === 'made') draw(); cover(); settle(); return; }
    const p = t.p, tool = (label, icon, run) => h('button.den-tool', { type: 'button', 'aria-label': label, html: `${ICON[icon]}<span>${label}</span>`, onclick: run }), out = [];
    out.push(h('div.den-piece-top', p.made ? null : picture(p.id), h('h3', { tabindex: '-1' }, p.name), h('button.den-icon', { type: 'button', 'aria-label': 'Back to the basket', title: 'Back to the basket', onclick: () => den.choose(null) }, h('i.i-close', { 'aria-hidden': 'true' }))));
    if (t.trying) { const have = coins.balance(), can = have >= p.price; out.push(h('div.den-buy', h('p', can ? `Try it where you like. It is ${p.price} coins, and then you can place as many as you want.` : `Try it where you like. It is ${p.price} coins, and you have ${have}.`), h('div', can ? h('button.gbtn', { type: 'button', onclick: () => den.takeHome() }, 'Bring it home') : h('button.gbtn', { type: 'button', onclick: () => purse() }, 'Ways to earn coins'), h('button.gbtn.quiet', { type: 'button', onclick: () => den.choose(null) }, 'Put it back')))); }
    const T = Math.PI / 12;
    out.push(h('div.den-tools', tool('Turn left', 'left', () => act.turn(-T)), tool('Turn right', 'right', () => act.turn(T)), tool('Smaller', 'smaller', () => act.size(1 / 1.12)), tool('Bigger', 'bigger', () => act.size(1.12)), tool('Lower', 'down', () => act.lift(-0.08)), tool('Raise', 'up', () => act.lift(0.08)), t.trying || p.made ? null : tool('Copy', 'copy', () => act.copy()), t.trying ? null : tool('Put away', 'away', () => act.away())));
    if (!p.made && !p.guest) { out.push(dyes(p.two ? 'First colour' : 'Colour', t.q.a, (c) => act.dye('a', c))); if (p.two) out.push(dyes('Second colour', t.q.b, (c) => act.dye('b', c))); }
    out.push(h('p.den-help', phone ? 'Drag it to move it. Drag anywhere else to look round.' : 'Drag it to move it. Arrow keys nudge it, R turns it, plus and minus change its size, Delete puts it away.'));
    const was = pieceBox.scrollTop; pieceBox.replaceChildren(...out.filter(Boolean)); pieceBox.scrollTop = was; cover(); settle();
  }

  // ---- a sheet over everything --------------------------------------------------------------------------------------------------------------------
  function sheetUp(title, kids, { cls = '', onclose } = {}) {
    const box = h(`dialog.den-sheet${cls ? `.${cls}` : ''}`, { 'aria-label': title }), x = h('button.den-icon.den-x', { type: 'button', 'aria-label': 'Close', onclick: () => box.close() }, h('i.i-close', { 'aria-hidden': 'true' }));
    box.append(x, h('h2', { tabindex: '-1' }, title), ...kids.flat().filter(Boolean));
    box.onclick = (e) => { if (e.target === box) box.close(); };
    box.onclose = () => { box.remove(); onclose?.(); };
    for (const o of document.querySelectorAll('dialog.den-sheet')) o.close();
    document.body.append(box); box.showModal(); box.querySelector('h2').focus({ preventScroll: true });
    return box;
  }
  const ask = (title, text, yes, run) => { const b = sheetUp(title, [h('p', text), h('div.den-row', h('button.gbtn', { type: 'button', onclick: () => { b.close(); run(); } }, yes), h('button.gbtn.quiet', { type: 'button', onclick: () => b.close() }, 'Not now'))], { cls: 'small' }); };

  function purse() {
    if (!coins) return;
    const n = coins.balance(), log = coins.log(10);
    sheetUp('Your gold coins', [
      h('div.den-sum', { html: `${coins.COIN}<b>${n}</b>` }),
      h('p', 'Coins are the Garden’s thank-you for the things you do here. They bring home decorations, houses and skies. They are never sold, never taken away, and they wait for you as long as you like.'),
      h('h3', 'Ways to earn them'),
      h('ul.den-ways', coins.ways({ base: '../' }).map((w) => h('li', w.id === 'find' ? h('div', h('b', w.name), h('small', w.line)) : h('a', { href: w.href }, h('b', w.name), h('small', w.line)), h('span.den-price', { html: w.done ? '<em>Done today</em>' : `${coins.COIN}<b>${w.coins}</b>` })))),
      log.length ? h('details', h('summary', 'Where they came from and went'), h('ul.den-log', log.map((x) => h('li', h('span', x.name), h('b', `${x.n > 0 ? '+' : '−'}${Math.abs(x.n)}`))))) : null,
    ]);
  }
  function well() {
    if (guest || !coins) return;
    const line = h('p', coins.balance() ? 'Toss in a coin and make a wish. Nobody hears it but the water.' : 'A wish needs a coin. There is one hiding in your den most days.');
    const b = sheetUp('The wishing well', [line, h('div.den-row', coins.balance() ? h('button.gbtn', { type: 'button', onclick: (e) => { if (!coins.spend('wish', 1, 'A wish in the well')) return; den.tone('wish'); e.currentTarget.remove(); line.textContent = 'The coin goes down, and the rings spread out. Your wish is yours to keep.'; } }, 'Toss a coin') : null, h('button.gbtn.quiet', { type: 'button', onclick: () => b.close() }, 'Step back'))], { cls: 'small' });
  }
  /** One of the visitor's own things, opened: a flower, a moment, a dream. */
  function marks(t, k) {
    const list = t.marks, box = h('div.den-card');
    const show = (i) => { k = (i + list.length) % list.length; const m = list[k]; box.replaceChildren(...[m.svg ? h('div.den-art', { html: m.svg }) : null, h('h3', m.title), m.line ? h('p.den-line', m.line) : null, m.note ? h('p.den-words', m.note) : null, m.when ? h('p.den-when', m.when) : null, list.length > 1 ? h('div.den-row.den-turn', h('button.gbtn.quiet', { type: 'button', onclick: () => show(k - 1) }, h('i.i-back', { 'aria-hidden': 'true' }), 'Before'), h('span', `${k + 1} of ${list.length}`), h('button.gbtn.quiet', { type: 'button', onclick: () => show(k + 1) }, 'Next', h('i.i-next', { 'aria-hidden': 'true' }))) : null].filter(Boolean)); if (m.href) box.append(h('div.den-row', link(m.go, m.href))); };
    show(k); const more = madeThings().find((m) => m.id === t.p.made)?.more;
    sheetUp(t.p.name, [box, more ? h('div.den-row', link(...more)) : null], { cls: 'small' });
  }

  function photo() {
    const den_ = den, walking = den_.mode === 'walk';
    let shape = innerHeight > innerWidth ? 'tall' : 'wide', url = '';
    const img = h('img', { alt: 'A photo of the den' }), save = h('a.gbtn', { download: 'my-den.png' }, 'Save the photo'), send = h('button.gbtn.quiet', { type: 'button', hidden: true, onclick: () => navigator.share({ files: [file] }).catch(() => {}) }, 'Send it');
    let file = null;
    const take = () => {
      const [w, H] = { wide: [1600, 1000], tall: [1080, 1920], square: [1200, 1200] }[shape];
      const a = den_.view, fit = shape === 'tall' ? 1.28 : shape === 'square' ? 1.12 : 1;
      const shot = den_.develop(w, H, walking ? null : { yaw: a.yaw, pitch: a.pitch, dist: a.dist * (innerHeight > innerWidth ? fit / 1.28 : fit), at: a.at.clone() });
      // a paper edge, and the den's name if it has one
      const e = Math.round(w * 0.026), foot = den_.den.name ? Math.round(w * 0.075) : e, c = document.createElement('canvas'); c.width = w + e * 2; c.height = H + e + foot;
      const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, e, e);
      if (den_.den.name) { g.fillStyle = '#3a2c1c'; g.font = `500 ${Math.round(w * 0.034)}px "EB Garamond", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(den_.den.name, c.width / 2, H + e + foot / 2); }
      c.toBlob((b) => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); img.src = url; save.href = url; file = new File([b], 'my-den.png', { type: 'image/png' }); send.hidden = !navigator.canShare?.({ files: [file] }); }, 'image/png');
    };
    const pick = h('div.den-chips', { role: 'group', 'aria-label': 'Shape' }, h('div', [['wide', 'Wide'], ['square', 'Square'], ['tall', 'Tall']].map(([id, name]) => h('button.den-chip', { type: 'button', 'aria-pressed': String(id === shape), onclick: (e) => { shape = id; for (const x of e.currentTarget.parentElement.children) x.setAttribute('aria-pressed', String(x === e.currentTarget)); take(); } }, name))));
    sheetUp('A photo of your den', [h('div.den-photo', img), pick, h('div.den-row', save, send, !walking ? h('button.gbtn.quiet', { type: 'button', onclick: () => { document.querySelector('dialog.den-sheet')?.close(); film(true); } }, 'Film it, turning slowly') : null), h('p.den-help', 'Turn the den first to choose the view. For a film, record your screen while it turns.')], { onclose: () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 4000); den_.fresh(); } });
    take();
  }
  function film(on) {
    const f = den.film;
    f.on = on; f.t = 0;
    if (!on) { den.view.yaw += f.turn; den.aim.yaw = den.view.yaw; f.turn = 0; }
    document.body.classList.toggle('filming', on);
    if (on) live.textContent = 'The den is turning slowly. Tap it or press Escape to stop.';
  }

  function share() {
    const name = h('input', { type: 'text', maxlength: '40', value: den.den.name, placeholder: 'The Fern Room, say', autocomplete: 'off' }), said = h('p.den-help', { role: 'status' });
    name.onchange = () => { den.rename(name.value); sync(); };
    const now = () => { den.rename(name.value); return `${location.origin}${location.pathname}#see=${pack(den.den)}`; };
    const copy = h('button.gbtn', { type: 'button', onclick: async () => { const u = now(); try { await navigator.clipboard.writeText(u); said.textContent = 'Copied. Paste it to anyone you like.'; } catch { field.value = u; field.hidden = false; field.select(); said.textContent = 'Copy the link from here.'; } } }, 'Copy the link'), field = h('textarea', { hidden: true, readonly: true, rows: '3', 'aria-label': 'The link to your den' });
    sheetUp('Show someone your den', [h('p', 'Anyone with this link can look round your den as it is now, and walk about in it. They see your decorations and its name. Nothing you have written or kept is in the link.'), h('label.field', 'A name for your den', name), h('div.den-row', copy, navigator.share ? h('button.gbtn.quiet', { type: 'button', onclick: () => navigator.share({ title: den.den.name || 'My den in the Garden', url: now() }).catch(() => {}) }, 'Send it') : null), field, said], { cls: 'small' });
  }

  /** The first time: what this place is, in the order someone does things. */
  function begin() {
    document.body.classList.add('looking'); sync();
    if (guest) { say(den.den.name ? `You are visiting ${den.den.name}.` : 'You are visiting somebody’s den.'); return; }
    let met = false; try { met = !!localStorage.getItem('garden-den-met-v1'); } catch { met = true; }
    if (met) return;
    const step = (id, t, x) => h('li', picture(id), h('div', h('b', t), h('span', x)));
    thumbs();
    const b = sheetUp('Welcome home', [h('p', 'This is your den: a home and a garden of your own.'), h('ol.den-steps', step('armchair', 'Make it yours', 'Choose Decorate, then tap anything to set it down.'), step('dream-willow', 'Watch it fill', 'Flowers you press, dreams you write and places you find come to live here.'), step('treasure-chest', 'Gather coins', 'The Garden thanks you with gold coins. They bring home rarer things.')), h('div.den-row', h('button.gbtn', { type: 'button', onclick: () => b.close() }, 'Come in'))], { cls: 'small', onclose: () => { try { localStorage.setItem('garden-den-met-v1', '1'); } catch { /* it will say hello again */ } } });
  }
  /** What has come in since the last visit. */
  function arrivals() {
    const d = den.den, words = { flowers: ['flower', 'flowers'], moments: ['moment', 'moments'], dreams: ['dream', 'dreams'], days: ['day stone', 'day stones'], plots: ['intention', 'intentions'], quests: ['quest', 'quests'], stars: ['star', 'stars'], places: ['new place on the signpost', 'new places on the signpost'], friends: ['lantern', 'lanterns'] }, came = [];
    let known = false; for (const v of Object.values(d.seen)) if (v) known = true;
    for (const m of madeThings()) { const n = m.count - (d.seen[m.id] ?? 0); if (known && n > 0) came.push(`${n === 1 ? 'a' : n} ${words[m.id][n === 1 ? 0 : 1]}`); d.seen[m.id] = m.count; }
    den.rename(d.name);
    if (came.length) say(`Since you were last here: ${came.slice(0, 3).join(', ')}.`);
  }

  // ---- keeping it all in step ----------------------------------------------------------------------------------------------------------------------------
  function cover() {
    const on = den.mode === 'decorate', r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight && innerWidth > 760;
    den.inset.tx = on && wide ? r.width + 20 : 0; den.inset.ty = on && !wide ? r.height : 0;
  }
  function sync() {
    const m = den.mode;
    panel.hidden = m !== 'decorate';
    stopB.hidden = m !== 'walk'; for (const b of [decorateB, walkB, shareB]) b.hidden = m === 'walk';
    if (m === 'decorate') { if (!body.childElementCount) open(tab); else if (tab === 'here' || tab === 'made' || tab === 'home' || tab === 'place') draw(); }
    else giveBack(true);
    if (m !== 'walk') nearB.hidden = true;
    undoB.disabled = !den.canUndo; redoB.disabled = !den.canRedo; roofB.setAttribute('aria-pressed', String(den.roofOff)); roofB.hidden = den.den.home.id === 'sky';
    document.getElementById('den-title').textContent = den.den.name || (guest ? 'A friend’s den' : 'Your Den');
    const label = den.roofOff ? 'Put the roof back' : 'Lift the roof off'; roofB.title = label; roofB.setAttribute('aria-label', label);
    if (purseB) { const n = coins.balance(); purseB.innerHTML = `${coins.COIN}<b>${n}</b>`; purseB.setAttribute('aria-label', `${n} gold coins. Open your purse`); }
    requestAnimationFrame(cover);
  }
  coins?.on?.(() => { sync(); if (den.mode === 'decorate' && !shown && !trying) { const y = body.scrollTop; draw(); body.scrollTop = y; } });
  addEventListener('resize', cover);
  nearB.onclick = () => nearB.run?.();
  document.body.append(dock, panel, note, live, nearB);
  return {
    say, sync, showPiece, marks, well, begin, arrivals, film, purse,
    syncPiece: () => { if (shown) showPiece(den.chosen); },
    near(label) { live.textContent = label ? `${label}. Press E.` : ''; },
    busy(on) { walkB.disabled = on; walkB.querySelector('span').textContent = on ? 'Getting ready' : 'Walk about'; },
    open: () => !!document.querySelector('dialog[open]'),
    covers: () => false,
    /** Closes whatever is open on top; true if something was. */
    shut() { if (trying) { giveBack(); return true; } return false; },
    openTab: open,
  };
}
