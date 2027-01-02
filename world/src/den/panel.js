// What sits over the den: the row of things to do, the small tools while decorating, and the basket. The basket has five
// parts: Things (everything there is to put in), Corners (things already set out together), Home, Garden, and Mine. den.js
// does the work; this only asks for it. look.js is the leaf for what is chosen, sheets.js what opens over everything.
import { h, link, own as asWritten } from './words.js';
import { either, LEDGER, SHIP, T } from './site.js';
import { CATS, LOOKS, PIECES } from './index.js';
import { FLOORS, HOME, HOMES, HOURS, LANDS, PLOTS, SEASONS, SIZES, WEATHERS } from './place.js';
import { madeThings } from './made.js';
import { keepDens, keepSets, KEPT_MOST, keptDens, MOST, ownSets, SETS_MOST, starter } from './state.js';
import { SETS } from './sets.js';
import { SOUNDS } from './sounds.js';
import { ICON, seg } from './icons.js';
import { createLook, dyes, patterns } from './look.js';
import { createSheets } from './sheets.js';

/** What only a ship's basket has (null in a den). */
const aboard = SHIP ? (await import('../ship/bridge.js')).createBridge : null;
const LATELY = 'garden-den-lately-v1';
export function createPanel(den) {
  const { guest, coins, act } = den;
  const live = h('p.sr', { role: 'status' }), note = h('p.den-note', { role: 'status' });
  let noteAt = 0;
  function say(text) { note.textContent = T(text); note.classList.add('on'); clearTimeout(noteAt); noteAt = setTimeout(() => note.classList.remove('on'), 5200); }

  // ---- the pictures of the pieces: a sheet for each shelf, each brought in when that shelf is first looked at -----------------------
  const near = (f) => new URL(`../../places/den/${f}`, import.meta.url).href;
  let map = null, ready = null;
  const thumbs = () => (ready ??= fetch(near('thumbs.json')).then((r) => r.json()).then((m) => { map = m; for (const el of document.querySelectorAll('.den-pic[data-pic]')) pic(el, el.dataset.pic); }).catch(() => { ready = null; }));
  function pic(el, id) { el.dataset.pic = id; const at = map?.at?.[id]; if (!at) return el; const [k, n] = at, m = map.sheets[k]; Object.assign(el.style, { backgroundImage: `url(${near(m.file)})`, backgroundSize: `${m.cols * 100}% ${m.rows * 100}%`, backgroundPosition: `${m.cols > 1 ? ((n % m.cols) / (m.cols - 1)) * 100 : 0}% ${m.rows > 1 ? (Math.floor(n / m.cols) / (m.rows - 1)) * 100 : 0}%` }); return el; }
  const picture = (id) => pic(h('i.den-pic', { 'aria-hidden': 'true' }), id);
  const price = (n) => h('span.den-price', { html: `${coins?.COIN ?? ''}<b>${n}</b>` });

  const look = createLook(den, { say, picture, purse: () => sheets.purse(), openTab: (id) => open(id), keepCorner });
  const sheets = createSheets(den, { say, picture, thumbs, sync, live: (t) => { live.textContent = T(t); } });
  const { ask, sheetUp } = sheets;

  // ---- the row of things to do ------------------------------------------------------------------------------------------------------
  const dock = h('div.den-dock', { role: 'group', 'aria-label': 'Your den' });
  const purseB = !guest && coins ? h('button.gbtn.quiet.den-purse', { type: 'button', onclick: () => sheets.purse() }) : null;
  if (purseB) document.getElementById('actions')?.prepend(purseB);
  const decorateB = seg('Decorate', 'decorate', () => { thumbs(); den.setMode('decorate'); }), walkB = seg('Walk about', 'walk', () => den.goWalk(), 'quiet'), photoB = seg('Take a photo', 'photo', () => sheets.photo(), 'quiet'), shareB = seg('Share', 'share', () => sheets.share(), 'quiet'), stopB = seg('Stop walking', 'eye', () => den.setMode('look'), 'quiet');
  if (guest) dock.append(h('a.gbtn.den-do', { href: SHIP ? './ship.html' : './den.html', html: `${ICON.decorate}<span>${T('Go to my own den')}</span>`, onclick: () => setTimeout(() => location.reload(), 30) }), walkB, photoB, stopB);
  else dock.append(decorateB, walkB, photoB, shareB, stopB);
  // (on a ship: the wheel, and a way to see it whole from outside)
  const wheelB = SHIP && !guest ? seg('Set a course', 'wheel', () => bridge.course(), 'quiet') : null, wholeB = SHIP ? seg('From outside', 'eye', () => { den.roof(!den.roofOff); sync(); }, 'quiet') : null;
  if (SHIP) { for (const b of [wholeB, photoB, shareB, ...(guest ? [] : [wheelB])]) b.classList.add('small'); if (wheelB) decorateB.after(wheelB); (wheelB ?? walkB).after(wholeB); }

  // ---- the small tools while decorating ------------------------------------------------------------------------------------------------
  const tool = (label, icon, run) => h('button.den-small', { type: 'button', 'aria-label': label, title: label, html: `${ICON[icon]}<span>${label}</span>`, onclick: run });
  const undoB = tool('Undo', 'undo', () => den.undo()), redoB = tool('Redo', 'redo', () => den.redo()), manyB = tool('Several', 'several', () => { den.setChoosing(!den.choosing); if (den.choosing) say('Tap each thing you want. Then move, turn or paint them together.'); }), neatB = tool('Line up', 'neat', () => den.setLines(!den.lines)), aboveB = tool('Above', 'above', () => den.above(!den.fromAbove)), roofB = tool(either('Roof', 'Outside'), either('roof', 'eye'), () => { den.roof(!den.roofOff); sync(); });
  const doneB = h('button.gbtn.den-finish', { type: 'button', html: `${ICON.done}<span>Done</span>`, onclick: () => den.setMode('look') });
  const strip = h('div.den-strip', { role: 'toolbar', 'aria-label': 'Decorating', hidden: true }, undoB, redoB, manyB, neatB, aboveB, roofB, doneB);
  const brushBar = h('div.den-brushbar', { hidden: true }, h('p'), h('button.gbtn', { type: 'button', onclick: () => den.setBrush(null) }, 'That’s enough'));

  // ---- the basket ---------------------------------------------------------------------------------------------------------------------
  const PARTS = [['things', 'Things'], ['corners', 'Corners'], ['home', either('Home', 'Ship')], ['garden', either('Garden', 'View')], ['mine', 'Mine']];
  let part = 'things', cat = either('grow', 'ship'), find = '', which = 'all';
  const parts = h('div.den-partsrow', { role: 'tablist', 'aria-label': 'The basket' }, PARTS.map(([id, name]) => h('button', { type: 'button', role: 'tab', 'data-part': id, onclick: () => { low(false); open(id); } }, name)));
  const seek = h('input.den-seek', { type: 'search', placeholder: 'Find a thing', 'aria-label': 'Find a thing', autocomplete: 'off' }); seek.addEventListener('input', () => { find = seek.value.trim().toLowerCase(); draw(); body.scrollTop = 0; }); seek.addEventListener('focus', () => low(false));
  const tabs = h('div.den-tabs', { role: 'tablist', 'aria-label': 'Shelves' }, (SHIP ? [CATS.at(-1), ...CATS.slice(0, -1), ['lately', 'Used lately']] : [...CATS, ['lately', 'Used lately']]).map(([id, name]) => h('button.den-tab', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => { seek.value = find = ''; if (LOOKS.some(([l]) => l === which)) which = 'all'; cat = id; open('things'); } }, picture(`tab:${id}`), h('span', name))));
  const filters = h('div.den-filters', { role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ...(coins ? [['own', 'Mine already'], ['afford', 'Within my purse']] : []), ...LOOKS].map(([id, name]) => h('button.den-chip', { type: 'button', 'data-which': id, onclick: () => { which = id; draw(); body.scrollTop = 0; } }, name)));
  const body = h('div.den-body', { role: 'tabpanel', tabindex: '-1' }), tryBar = h('div.den-try', { hidden: true });
  const lowB = h('button.den-icon.den-low', { type: 'button', 'aria-label': 'Tuck the basket away', html: ICON.tuck, onclick: () => low(!panel.classList.contains('low')) });
  const panel = h('section.den-panel', { 'aria-label': 'Decorate your den', hidden: true }, h('div.den-head', parts, lowB), h('div.den-finder', seek, filters), h('div.den-basket', tabs, body), look.box, tryBar);
  function low(on) { panel.classList.toggle('low', on); lowB.setAttribute('aria-label', on ? 'Open the basket' : 'Tuck the basket away'); cover(); }
  for (const row of [tabs, parts]) row.onkeydown = (e) => { const k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const list = [...row.children], n = (list.findIndex((b) => b.getAttribute('aria-selected') === 'true') + k + list.length) % list.length; list[n].click(); list[n].focus(); };
  function open(id) {
    giveBack(); part = id; if (den.brush) den.setBrush(null);
    for (const b of parts.children) { const on = b.dataset.part === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    for (const b of tabs.children) { const on = b.dataset.tab === cat; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) tabs.scrollTo({ left: b.offsetLeft - tabs.clientWidth / 2 + b.offsetWidth / 2, top: b.offsetTop - tabs.clientHeight / 2 + 40 }); }
    panel.dataset.part = id; draw(); body.scrollTop = 0;
  }
  const cell = ({ id, name, cost = 0, own = true, on = false, small = '', run, drag }) => { const b = h(`button.den-cell${on ? '.on' : ''}`, { type: 'button', onclick: run, 'aria-pressed': on ? 'true' : null, 'aria-label': `${name}${own ? '' : `, ${cost} coins`}` }, picture(id), h('span.den-name', name), small ? h('small', small) : null, !own ? price(cost) : null); if (drag) { b.addEventListener('pointerdown', (e) => den.hands.offer(b, e, drag)); b.addEventListener('contextmenu', (e) => e.preventDefault()); b.addEventListener('dragstart', (e) => e.preventDefault()); } return b; };
  const chips = (label, list, now, run, kind) => h('div.den-chips', { role: 'group', 'aria-label': label }, h('h3', label), h('div', list.map(([id, name, cost = 0]) => { const own = den.owns(kind, id); return h('button.den-chip', { type: 'button', 'aria-pressed': String(id === now), onclick: () => run(id, name, own ? 0 : cost) }, name, own ? null : price(cost)); })));
  const shut = new Set(['Outside', 'Inside walls', 'Floor colour', 'Roof and trim', 'Leaves', 'Wallpaper colour', 'Colour of the grass']);
  /** A set of colours folded away under its name. */
  const fold = (label, now, run) => h('details.den-fold', { open: shut.has(label) ? null : true, ontoggle: (e) => (e.target.open ? shut.delete(label) : shut.add(label)) }, h('summary', h('i', { style: now ? `background:${now}` : '' }), label), dyes(label, now, run));

  // ---- trying a home, a place or a sky before bringing it home -------------------------------------------------------------------------
  let trying = null;
  function attempt(kind, id, name, cost, put, was) {
    giveBack(true);
    if (put() === false) return;
    if (den.owns(kind, id)) { den.commit(); draw(); return; }
    trying = { kind, id, name, cost, was }; draw();
    const have = coins.balance();
    tryBar.hidden = false;
    tryBar.replaceChildren(h('p', h('b', name), have >= cost ? ` is ${cost} coins, and then it is yours for good.` : ` is ${cost} coins. You have ${have}.`), h('div', have >= cost ? h('button.gbtn', { type: 'button', onclick: () => { if (!coins.buy(`${LEDGER}-${kind}-${id}`, cost, name)) return; den.tone('coin'); trying = null; tryBar.hidden = true; den.commit(); draw(); say(`${name} is yours.`); } }, 'Bring it home') : h('button.gbtn', { type: 'button', onclick: () => sheets.purse() }, 'Ways to earn coins'), h('button.gbtn.quiet', { type: 'button', onclick: () => giveBack() }, 'Put it back')));
    sync();
  }
  function giveBack(quiet) { if (!trying) return; const { was } = trying; trying = null; tryBar.hidden = true; was(); if (!quiet) { draw(); sync(); } }

  const bridge = aboard?.(den, { h, cell, chips, fold, attempt, sheetUp, say, commit: () => { if (!trying) den.commit(); if (den.mode === 'decorate') draw(); }, ways: [['Step out onto Lull', 'The little round world with the ringed one over it', den.lullHref()], ['The 3D Garden', 'The island, and the Tree of Self', './index.html'], ['Your den', 'Your home in the Garden', './den.html'], ['The painted Garden', 'The doorway, and everything else', '../index.html']] });
  // ---- what is on each shelf --------------------------------------------------------------------------------------------------------------
  const lately = (() => { try { const v = JSON.parse(localStorage.getItem(LATELY)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 24) : []; } catch { return []; } })();
  const used = (id) => { const i = lately.indexOf(id); if (i === 0) return; if (i > 0) lately.splice(i, 1); lately.unshift(id); lately.length = Math.min(lately.length, 24); try { localStorage.setItem(LATELY, JSON.stringify(lately)); } catch { /* for now only */ } };
  const NAMES = Object.fromEntries(CATS), LOOK = Object.fromEntries(LOOKS), all = PIECES.filter((p) => !p.gone), text = new Map(all.map((p) => [p.id, [p.name, NAMES[p.cat], ...p.looks.map((l) => LOOK[l]), p.id.replaceAll('-', ' ')].join(' ').toLowerCase()]));
  const thing = (p) => cell({ id: p.id, name: p.name, cost: p.price, own: den.ownsPiece(p.id), run: () => { den.bring(p.id); hint(); }, drag: () => { const t = den.bring(p.id, true); hint(); return t; } });
  let hinted = false; const hint = () => { if (hinted) return; hinted = true; setTimeout(() => say('Drag it anywhere. The round handles turn it and size it.'), 400); };
  function things(out) {
    const mine = which === 'own' ? (p) => den.ownsPiece(p.id) : which === 'afford' ? (p) => den.ownsPiece(p.id) || p.price <= coins.balance() : () => true, style = LOOK[which];
    for (const b of filters.children) b.setAttribute('aria-pressed', String(b.dataset.which === which));
    const list = find ? all.filter((p) => find.split(/\s+/).every((w) => text.get(p.id).includes(w))) : style ? all.filter((p) => p.looks.includes(which)) : cat === 'lately' ? lately.map((id) => all.find((p) => p.id === id)).filter(Boolean) : all.filter((p) => p.cat === cat), show = list.filter(mine);
    panel.classList.toggle('seeking', !!(find || style));
    if (!show.length) out.push(h('p.den-lead', find ? `Nothing here is called “${seek.value.trim()}”. Try a plainer word, such as “lamp” or “rose”.` : cat === 'lately' ? 'What you put out will be gathered here, to find again.' : 'Nothing on this shelf yet.'));
    else if (find || style) for (const [id, name] of CATS) { const some = show.filter((p) => p.cat === id); if (some.length) out.push(h('h3', name), h('div.den-grid', some.map(thing))); }
    else out.push(h('div.den-grid', show.map(thing)));
  }
  function corners(out) {
    const own = ownSets();
    out.push(h('p.den-lead', 'Things already set out together. Put one down whole, then change anything in it.'));
    out.push(h('div.den-grid.wide', SETS.map((s) => { const missing = [...new Set(s.items.map((q) => q.i))].filter((id) => !den.ownsPiece(id)), cost = missing.reduce((a, id) => a + Math.max(1, Math.round(PIECES.find((p) => p.id === id).price * 0.75)), 0); return cell({ id: `set:${s.id}`, name: s.name, small: s.line, own: !cost, cost, run: () => den.bringSet(s) }); })));
    out.push(h('h3', 'Corners of your own'));
    if (own.length) out.push(h('ul.den-kept', own.map((s, i) => h('li', h('div', h('b', asWritten(s.name)), h('small', s.items.length === 1 ? 'One thing' : `${s.items.length} things`)), h('button.den-chip', { type: 'button', onclick: () => den.bringSet(s) }, 'Put it out'), h('button.den-icon', { type: 'button', 'aria-label': `Forget ${s.name}`, title: 'Forget it', html: ICON.away, onclick: () => ask(`Forget ${s.name}?`, 'What is already standing in your den stays there.', 'Forget it', () => { const l = ownSets(); l.splice(i, 1); keepSets(l); draw(); }) })))));
    else out.push(h('p.den-help', 'Choose several things in your den, then “Keep as a corner of your own”, and they can be put out together again anywhere.'));
  }
  function keepCorner() {
    const items = den.asCorner(), l = ownSets(); if (!items) return; if (l.length >= SETS_MOST) return say(`There is room for ${SETS_MOST} corners. Forget one first.`);
    const name = h('input', { type: 'text', maxlength: '40', placeholder: 'The reading corner, say', autocomplete: 'off' }), b = sheetUp('Keep this corner', [h('p', `${items.length} things, set out just as they are now.`), h('label.field', 'What to call it', name), h('div.den-row', h('button.gbtn', { type: 'button', onclick: () => { const ok = keepSets([{ name: name.value.trim() || `Corner ${l.length + 1}`, items }, ...l]); b.close(); say(ok ? 'Kept. You will find it under Corners.' : 'This browser had no room to keep it.'); } }, 'Keep it'))], { cls: 'small' });
  }
  function homes(out) {
    if (bridge) return bridge.hull(out);
    const d = den.den, { home } = d, put = (o) => () => den.home(o), set = (k) => (c) => { den.home({ [k]: c }); if (!trying) den.commit(); draw(); };
    out.push(h('div.den-grid.wide', HOMES.map((x) => cell({ id: `home:${x.id}`, name: x.name, cost: x.price, own: den.owns('home', x.id), on: home.id === x.id, small: x.hint, run: () => { const old = { ...den.den.home }; attempt('home', x.id, x.name, x.price, put({ id: x.id, a: '', b: '', c: '', f: '', floor: x.floor }), () => den.home(old)); } }))));
    if (home.id === 'bare') return;
    out.push(chips('How big', SIZES, home.size, (id, name, cost) => { const old = home.size; attempt('size', id, `A ${name.toLowerCase()} home`, cost, put({ size: id }), () => den.home({ size: old })); }, 'size'));
    out.push(h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => { den.choose(den.homeThing); say('Drag your home to move it. Everything inside comes too.'); } }, 'Move or turn the home')));
    out.push(chips('Floor', FLOORS, home.floor, (id) => { den.home({ floor: id }); if (!trying) den.commit(); draw(); }, 'floor'));
    if (home.id !== 'sky') out.push(h('h3', 'Wallpaper'), patterns(home.paper, home.c || HOME[home.id].c, home.ink || '#a9764a', (id) => { den.home({ paper: id }); if (!trying) den.commit(); draw(); }, 'None'));
    out.push(h('h3', 'Colours'));
    if (home.id !== 'sky') out.push(fold('Outside', home.a, set('a')), fold(home.id === 'root' ? 'Leaves' : 'Roof and trim', home.b, set('b')), fold('Inside walls', home.c, set('c')), ...(home.paper ? [fold('Wallpaper colour', home.ink, set('ink'))] : []));
    out.push(fold('Floor colour', home.f, set('f')));
  }
  function garden(out) {
    if (bridge) return bridge.view(out);
    const d = den.den, pick = (kind, call = (n) => n) => (id, name, cost) => { const old = den.den[kind]; attempt(kind, id, call(name), cost, () => den.place({ [kind]: id }), () => den.place({ [kind]: old })); };
    out.push(h('div.den-grid.wide', LANDS.map(([id, name, cost]) => cell({ id: `land:${id}`, name, cost, own: den.owns('land', id), on: d.land === id, run: () => pick('land')(id, name, cost) }))));
    out.push(chips('How much garden', PLOTS, d.plot, pick('plot'), 'plot'), chips('Season', SEASONS, d.season, pick('season'), 'season'), chips('Time of day', HOURS, d.hour, pick('hour'), 'hour'), chips('Weather', WEATHERS, d.weather, pick('weather'), 'weather'));
    out.push(h('div.den-chips', { role: 'group', 'aria-label': 'Sound' }, h('h3', 'Sound'), h('div', [['', 'Quiet'], ...SOUNDS].map(([id, name]) => h('button.den-chip', { type: 'button', 'aria-pressed': String((d.sound || '') === id), onclick: () => { den.sound(id); den.commit(); draw(); } }, name)))));
    out.push(h('h3', 'Ground'), fold('Colour of the grass', d.grass, (c) => { den.place({ grass: c }); if (!trying) den.commit(); draw(); }));
  }
  function mine(out) {
    const list = den.things.filter((t) => !t.trying), kept = keptDens(), tally = new Map(); for (const t of list) tally.set(t.p.id, [...(tally.get(t.p.id) ?? []), t]);
    const name = () => den.den.name || either('The den before', 'The ship before'), shelve = () => [{ name: name(), day: new Date().toISOString().slice(0, 10), den: den.den }, ...keptDens()], turn = (d, rest, called) => { if (!keepDens(rest)) return say('This browser had no room to keep both dens.'); den.rename(called); den.turnTo(d); say('Here it is. The den you were in is on the shelf.'); open('mine'); };
    out.push(h('h3', 'Made by you'), h('p.den-lead', either('What you make in the Garden comes to live here by itself. Only you can see what it says.', 'What you make in the Garden lives in your den. Bring any of it aboard too. Only you can see what it says.')));
    out.push(h('ul.den-made', madeThings().map((m) => { const here = den.things.find((t) => t.q.i === `~${m.id}`); return h('li', h('div', h('b', m.name), h('small', m.line)), here ? h('button.gbtn.quiet', { type: 'button', onclick: () => { den.choose(here); den.lookAt(here); } }, 'Move it') : m.count ? h('button.gbtn.quiet', { type: 'button', onclick: () => den.back(m.id) }, 'Bring it out') : link(...m.more)); })));
    if (window.GardenTrade && !den.guest) out.push(h('h3', 'Trade with a friend'), h('p.den-lead', 'Give something of yours for something of theirs, or just give it. Nothing changes hands until you both say yes.'), h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => window.GardenTrade.open() }, 'Trade with a friend')));
    out.push(h('h3', 'Dens on the shelf'), h('p.den-lead', 'Keep a den for every season or mood. What you own can be used in all of them.'));
    out.push(h('ul.den-kept', kept.map((k, i) => h('li', h('div', h('b', asWritten(k.name)), h('small', `${k.den.items.length} things${k.day ? `, kept ${k.day}` : ''}`)), h('button.den-chip', { type: 'button', onclick: () => { const rest = shelve(); rest.splice(i + 1, 1); turn(k.den, rest, k.name); } }, 'Change to it'), h('button.den-icon', { type: 'button', 'aria-label': `Forget ${k.name}`, title: 'Forget it', html: ICON.away, onclick: () => ask(`Forget ${k.name}?`, 'This den goes for good. What you own stays yours.', 'Forget it', () => { const l = keptDens(); l.splice(i, 1); keepDens(l); draw(); }) })))));
    if (kept.length < KEPT_MOST) out.push(h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => { const l = shelve(); l[0].name = den.den.name || `${either('Den', 'Ship')} ${l.length}`; say(keepDens(l) ? 'A copy is on the shelf.' : 'This browser had no room to keep it.'); draw(); } }, 'Keep a copy of this one'), h('button.den-chip', { type: 'button', onclick: () => turn({ ...starter(), ...(SHIP ? {} : { home: { id: 'bare' } }), items: [] }, shelve(), '') }, 'Begin an empty one')));
    out.push(h('h3', `In this den: ${list.length} of ${MOST} things`), h('ul.den-here', [...tally.values()].map((ts) => h('li', h('button', { type: 'button', onclick: () => { ts.length > 1 ? den.chooseAll(ts) : den.choose(ts[0]); den.lookAt(ts[0]); } }, ts[0].p.made ? h('i.den-pic.own') : picture(ts[0].p.id), h('span', ts[0].p.name), ts.length > 1 ? h('b', `${ts.length}`) : null)))));
    out.push(h('div.den-row', h('button.gbtn.quiet', { type: 'button', onclick: () => ask('Clear the den?', 'Everything you placed goes back in the basket. Undo brings it back.', 'Clear it', () => den.clear()) }, 'Clear the den'), h('button.gbtn.quiet', { type: 'button', onclick: () => ask('Start again?', 'The den goes back to how it was on your first day. What you have brought home stays yours, and undo brings this den back.', 'Start again', () => den.startAgain()) }, 'Start again')));
  }
  function draw() { const out = []; panel.classList.remove('seeking'); ({ things, corners, home: homes, garden, mine })[part](out); const y = body.scrollTop; body.replaceChildren(...out.flat().filter(Boolean)); body.scrollTop = y; }

  // ---- what is chosen ----------------------------------------------------------------------------------------------------------------------
  function showPiece(t, team = new Set()) {
    const had = look.on, on = !!t || team.size > 0, inside = panel.contains(document.activeElement);
    look.show(t, team); panel.classList.toggle('has-piece', on);
    if (!on && had && part === 'mine') draw();
    if (on && !had && inside && document.activeElement?.matches?.('.den-cell, .den-here button')) look.box.querySelector('h3')?.focus({ preventScroll: true });
    sync();
  }

  // ---- keeping it all in step ----------------------------------------------------------------------------------------------------------------------------
  function cover() {
    const on = den.mode === 'decorate', r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight && (innerWidth > 760 || innerHeight < 480);
    den.inset.tx = on && wide ? r.right + 4 : 0; den.inset.ty = on && !wide ? panel.offsetHeight : 0;
    document.body.style.setProperty('--den-up', `${on && !wide ? panel.offsetHeight : 0}px`); document.body.style.setProperty('--den-left', `${on && wide ? Math.round(r.right) : 0}px`);
  }
  function sync() {
    const m = den.mode, on = m === 'decorate';
    panel.hidden = !on || !!den.brush; strip.hidden = !on; brushBar.hidden = !(on && den.brush);
    stopB.hidden = m !== 'walk'; for (const b of [decorateB, walkB, shareB, wholeB]) if (b) b.hidden = m === 'walk';
    if (wholeB) { wholeB.setAttribute('aria-pressed', String(!den.roofOff)); wholeB.querySelector('span').textContent = den.roofOff ? 'From outside' : 'Look inside'; }
    if (on) { if (!body.childElementCount) open(part); else if (part !== 'things' && part !== 'corners' && !look.on) draw(); }
    else giveBack(true);
    if (den.brush) brushBar.firstElementChild.textContent = den.brush.p.strew ? 'Draw over the ground to scatter them.' : 'Draw a line with your finger or the mouse, and they follow it.';
    undoB.disabled = !den.canUndo; redoB.disabled = !den.canRedo;
    for (const [b, v] of [[manyB, den.choosing], [neatB, den.lines], [aboveB, den.fromAbove], [roofB, SHIP ? !den.roofOff : den.roofOff]]) b.setAttribute('aria-pressed', String(!!v));
    roofB.hidden = ['sky', 'bare'].includes(den.den.home.id); doneB.classList.toggle('quiet', !!trying || den.things.some((t) => t.trying) || !!den.brush);
    document.getElementById('den-title').textContent = den.den.name || (guest ? either('A friend’s den', 'A friend’s ship') : either('Your Den', 'Your Ship'));
    if (purseB) { const n = coins.balance(); purseB.innerHTML = `${coins.COIN}<b>${n}</b>`; purseB.setAttribute('aria-label', `${n} gold coins. Open your purse`); }
    requestAnimationFrame(cover);
  }
  coins?.on?.(() => { sync(); if (den.mode === 'decorate' && !look.on && !trying) draw(); });
  addEventListener('resize', cover);
  document.body.append(dock, strip, brushBar, panel, note, live);
  return {
    say, sync, showPiece, used, look() { if (den.chosen?.home) { den.choose(null); open('home'); } else look.colours(); }, marks: sheets.marks, well: sheets.well, begin: () => { sheets.begin(); thumbs(); }, arrivals: sheets.arrivals, film: sheets.film, purse: sheets.purse,
    syncPiece: () => { if (look.on) look.again(); },
    near(label) { live.textContent = label ? `${label}. Press E.` : ''; },
    busy(on) { walkB.disabled = on; walkB.querySelector('span').textContent = on ? 'Getting ready' : 'Walk about'; },
    open: () => !!document.querySelector('dialog[open]'),
    covers: () => false,
    /** Whether a point is over the basket, for putting something back in it. */
    over(x, y) { const r = panel.getBoundingClientRect(); return !panel.hidden && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; },
    /** Closes whatever is open on top; true if something was. */
    shut() { if (trying) { giveBack(); return true; } return false; },
    openTab: open, course: bridge?.course, hatch: bridge?.hatch,
  };
}
