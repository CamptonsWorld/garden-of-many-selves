// What is chosen, and everything that can be changed about it: where it stands, its colours, what it is made of, its light,
// its words or its picture. The same leaf serves one thing or several at once.
import { h } from '../places/visit.js';
import { FINISHES, FRAMES, ownPictures, PATTERNS, swatch } from './build.js';
import { DYE_ROWS, isLamp, PALETTES } from './index.js';
import { BIG, SMALL } from './state.js';
import { ICON } from './icons.js';

const PICTURES_MOST = 12;
/** One set of colours to choose from, laid out by family. */
export function dyes(label, now, run, own = 'Its own colour') {
  return h('div.den-dyes', { role: 'group', 'aria-label': label }, h('div', h('button.den-dye.own', { type: 'button', 'aria-label': own, title: own, 'aria-pressed': String(!now), onclick: () => run('') }), DYE_ROWS.flat().map((c, i) => h('button.den-dye', { type: 'button', style: `background:${c}`, 'aria-label': `Colour ${i + 1}`, 'aria-pressed': String(c === now), onclick: () => run(c) }))));
}
const swatches = new Map(), cloth = (id, a, b) => { const k = [id, a, b].join(); if (!swatches.has(k)) swatches.set(k, `url(${swatch(id, 72, a, b).toDataURL()})`); return swatches.get(k); };
export function patterns(now, a, b, run, none = 'Plain') {
  return h('div.den-weaves', { role: 'group', 'aria-label': 'Pattern' }, [['', none], ...PATTERNS].map(([id, name]) => h('button.den-weave', { type: 'button', 'aria-pressed': String((now || '') === id), onclick: () => run(id) }, h('i', { style: id ? `background-image:${cloth(id, a, b)}` : `background:${a}` }), h('span', name))));
}
/** A slider with its own name, that says what it is at. */
function slide(label, lo, hi, step, v, show, go, end) {
  const out = h('output', show(v)), i = h('input', { type: 'range', min: lo, max: hi, step, value: v, 'aria-label': label });
  i.addEventListener('input', () => { out.textContent = show(+i.value); go(+i.value); }); i.addEventListener('change', end);
  return h('label.den-slide', h('span', label), i, out);
}

export function createLook(den, panel) {
  const { act, coins, phone } = den, box = h('div.den-piece', { hidden: true });
  let tab = 'colour', dab = 'a', shown = null, taken = null;
  const group = (label, ...kids) => [h('h3', label), ...kids], chip = (name, on, run) => h('button.den-chip', { type: 'button', 'aria-pressed': on === null ? null : String(on), onclick: run }, name);

  /** Makes a photo small enough to keep here, and puts it in the frame. */
  async function addPicture(file, say) {
    try {
      const all = ownPictures(); if (Object.keys(all).length >= PICTURES_MOST) return say(`There is room for ${PICTURES_MOST} pictures of your own. Take one away first.`);
      const img = await createImageBitmap(file), k = Math.min(1, 420 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      let u = c.toDataURL('image/webp', 0.74); if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', 0.76);
      const id = `p${Date.now().toString(36)}`; localStorage.setItem(FRAMES, JSON.stringify({ ...all, [id]: u })); act.set({ o: id });
    } catch { say('That picture could not be put in. It may be a kind this browser cannot open, or there may be no more room.'); }
  }

  function placeTab(list) {
    const t = list[0], one = list.length === 1, T = Math.PI / 12, home = t.home, out = [], tool = (label, icon, run) => h('button.den-tool', { type: 'button', 'aria-label': label, html: `${ICON[icon]}<span>${label}</span>`, onclick: run }), plain = one && !t.marks && !t.trying && !home;
    const wall = one && t.p.wall;
    out.push(h('div.den-tools', tool('Turn left', 'left', () => act.turn(T)), tool('Turn right', 'right', () => act.turn(-T)), home ? null : tool('Smaller', 'smaller', () => act.size(1 / 1.12)), home ? null : tool('Bigger', 'bigger', () => act.size(1.12)), home ? null : tool('Lower', 'down', () => act.lift(-0.06)), home ? null : tool('Raise', 'up', () => act.lift(0.06)),
      !home && !t.trying && !t.marks ? tool('Copy', 'copy', () => act.copy()) : null, plain && !wall && !t.fam ? tool(t.p.strew ? 'Scatter more' : 'Draw a row', 'row', () => den.setBrush(t)) : null, home ? null : tool('Straighten', 'plumb', () => act.straighten()), plain ? tool('And what’s near', 'near', () => den.around()) : null, !home && !t.trying ? tool('Put away', 'away', () => act.away()) : null));
    if (one && !home) out.push(
      slide('Size', SMALL, BIG, 0.02, t.q.s, (v) => `${Math.round(v * 100)}%`, (v) => act.size(v / den.chosen.q.s, true), () => act.settle()),
      slide('Lean forward', -90, 90, 1, Math.round((t.q.u || 0) * 57.3), (v) => `${v}°`, (v) => act.lean('u', v / 57.3 - (den.chosen.q.u || 0), true), () => act.settle()),
      wall ? null : slide('Lean sideways', -90, 90, 1, Math.round((t.q.v || 0) * 57.3), (v) => `${v}°`, (v) => act.lean('v', v / 57.3 - (den.chosen.q.v || 0), true), () => act.settle()));
    if (list.some((x) => x.obj.userData.tick)) out.push(h('div.den-chips', h('div', chip('Hold it still', list.every((x) => x.q.k), () => act.hold(!list.every((x) => x.q.k))))));
    if (!one && !list.some((x) => x.trying)) out.push(h('div.den-row', h('button.gbtn.quiet', { type: 'button', onclick: () => panel.keepCorner() }, 'Keep as a corner of your own')));
    out.push(h('p.den-help', home ? 'Drag it, and everything inside comes too.' : phone ? 'Drag it to move it. With a second finger down, twist to turn it and spread to size it.' : 'Drag it to move it. The wheel turns it while you hold it. Arrow keys nudge it, R turns it, Delete puts it away, and Alt lets it go anywhere at all.'));
    return out;
  }
  function colourTab(list) {
    const t = list[0], { q, p } = t, two = list.some((x) => x.p.two), out = [], parts = [['a', two ? 'First colour' : 'Colour'], two ? ['b', 'Second colour'] : null, list.some((x) => x.q.p) ? ['c', 'Pattern'] : null].filter(Boolean);
    if (!parts.some(([k]) => k === dab)) dab = 'a';
    if (parts.length > 1) out.push(h('div.den-parts', { role: 'group', 'aria-label': 'Which part' }, parts.map(([k, name]) => h('button.den-chip', { type: 'button', 'aria-pressed': String(k === dab), onclick: () => { dab = k; draw(); } }, h('i', { style: `background:${q[k] || (k === 'c' ? '#d8c9a8' : p[k])}` }), name))));
    out.push(dyes(parts.find(([k]) => k === dab)[1], q[dab], (c) => act.set({ [dab]: c })));
    out.push(...group('Colours that sit well together', h('div.den-palettes', PALETTES.map(([, name, c]) => h('button.den-palette', { type: 'button', title: name, 'aria-label': name, onclick: () => wash(list, c) }, h('i', c.map((x) => h('b', { style: `background:${x}` }))), h('span', name))))));
    out.push(h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => { taken = Object.fromEntries(['a', 'b', 'c', 'm', 'p', 'g'].map((k) => [k, q[k] || ''])); panel.say('Its look is copied. Choose another thing and use it there.'); draw(); } }, 'Copy this look'), taken ? h('button.den-chip', { type: 'button', onclick: () => act.set(taken) }, 'Use the copied look') : null, ['a', 'b', 'c', 'm', 'p', 'g'].some((k) => q[k]) ? h('button.den-chip', { type: 'button', onclick: () => act.set({ a: '', b: '', c: '', m: '', p: '', g: '' }) }, 'As it came') : null));
    return out;
  }
  let turnOf = 0;
  /** A palette over what is chosen: each tap turns it on by one, so the same five colours fall another way. */
  function wash(list, c) { const k = turnOf++; if (list.length === 1) { act.set({ a: c[k % 5], b: c[(k + 2) % 5], ...(list[0].q.p ? { c: c[(k + 3) % 5] } : {}) }); return; } den.act.each((t, i) => ({ a: c[(i + k) % 5], b: c[(i + k + 2) % 5] })); }
  function madeTab(list) {
    const { q, p } = list[0];
    return [...group('Made of', h('div.den-chips', h('div', [['', 'As it came'], ...FINISHES].map(([id, name]) => chip(name, (q.m || '') === id, () => act.set({ m: id })))))), ...group('Pattern', patterns(q.p, q.a || p.a, q.c || '#a02c4d', (id) => act.set({ p: id })))];
  }
  function lightTab(list) {
    const { q } = list[0], off = q.g === 'off';
    return [h('div.den-chips', h('div', chip('Lit', !off, () => act.set({ g: '' })), chip('Out', off, () => act.set({ g: 'off' })))), ...group('Colour of the light', dyes('Colour of the light', off ? '#' : q.g, (c) => act.set({ g: c }), 'Its own light'))];
  }
  function wordsTab(list) {
    const i = h('input', { type: 'text', maxlength: '60', value: list[0].q.w ?? '', placeholder: 'What should it say?', autocomplete: 'off', 'aria-label': 'What it says' }); let w = 0; i.addEventListener('input', () => { clearTimeout(w); w = setTimeout(() => act.set({ w: i.value }), 350); });
    return [h('label.field', i), h('p.den-help', 'Only you can see it. A link to your den shows the sign blank.')];
  }
  function pictureTab(list) {
    const { q } = list[0], all = ownPictures(), file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => e.target.files[0] && addPicture(e.target.files[0], panel.say) });
    return [h('div.den-frames', h('button', { type: 'button', 'aria-pressed': String(!q.o), onclick: () => act.set({ o: '' }) }, 'The Garden’s painting'), Object.entries(all).map(([id, u]) => h('button', { type: 'button', 'aria-label': 'One of your pictures', 'aria-pressed': String(q.o === id), style: `background-image:url(${u})`, onclick: () => act.set({ o: id }) })), h('button', { type: 'button', onclick: () => file.click() }, 'Add a picture of your own')), file,
      q.o ? h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => { const a = ownPictures(), id = q.o; delete a[id]; localStorage.setItem(FRAMES, JSON.stringify(a)); for (const t of den.things) if (t.q.o === id && t !== den.chosen) delete t.q.o; act.set({ o: '' }); } }, 'Take this picture out of the den')) : null, h('p.den-help', 'Your pictures stay in this browser. They are never sent anywhere, and never in a link to your den.')];
  }

  function buy() {
    const { total, name, one, cost } = den.asking(), have = coins.balance(), can = have >= total;
    return h('div.den-buy', h('p', can ? `Try it where you like. It is ${total} coins, and then ${one ? 'you can place as many as you want' : 'everything in it is yours to use again'}.` : `Try it where you like. It is ${total} coins, and you have ${have}.`), h('div', can ? h('button.gbtn', { type: 'button', onclick: () => den.takeHome() }, 'Bring it home') : h('button.gbtn', { type: 'button', onclick: () => panel.purse() }, 'Ways to earn coins'), h('button.gbtn.quiet', { type: 'button', onclick: () => den.choose(null) }, 'Put it back')));
  }
  function draw() {
    const list = den.chosen ? [den.chosen] : [...den.team]; if (!list.length) return;
    const t = list[0], one = list.length === 1, p = t.p, paintable = list.some((x) => !x.marks && !x.fam && !x.home), trying = list.some((x) => x.trying), out = [];
    const TABS = [['place', 'Place'], paintable ? ['colour', 'Colour'] : null, paintable ? ['made', 'Material'] : null, paintable && list.some((x) => !x.marks && isLamp(x.p)) ? ['light', 'Light'] : null, one && p.says ? ['words', 'Words'] : null, one && p.frames ? ['picture', 'Picture'] : null].filter(Boolean);
    const now = TABS.some(([id]) => id === tab) ? tab : TABS[0][0];
    out.push(h('div.den-piece-top', one && !p.made && !t.home ? panel.picture(p.id) : null, h('h3', { tabindex: '-1' }, one ? p.name : trying ? den.asking().name : `${list.length} things`), h('button.den-icon', { type: 'button', 'aria-label': 'Back to the basket', title: 'Back to the basket', onclick: () => den.choose(null) }, h('i.i-close', { 'aria-hidden': 'true' }))));
    if (trying) out.push(buy());
    if (t.home) out.push(h('div.den-row', h('button.den-chip', { type: 'button', onclick: () => { den.choose(null); panel.openTab('home'); } }, 'Change the home itself')));
    if (TABS.length > 1) out.push(h('div.den-kinds', { role: 'tablist', 'aria-label': 'What to change' }, TABS.map(([id, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(id === now), onclick: () => { tab = id; draw(); box.scrollTop = 0; } }, name))));
    out.push(...{ place: placeTab, colour: colourTab, made: madeTab, light: lightTab, words: wordsTab, picture: pictureTab }[now](list));
    const was = box.scrollTop, on = document.activeElement, label = box.contains(on) ? on.getAttribute('aria-label') || on.textContent : '';
    box.replaceChildren(...out.filter(Boolean)); box.scrollTop = was;
    if (label) [...box.querySelectorAll('button,input,h3')].find((x) => (x.getAttribute('aria-label') || x.textContent) === label && !x.disabled)?.focus({ preventScroll: true });
  }
  return {
    box, draw,
    show(t, team) { const list = t ? [t] : [...team], had = shown; shown = list.length ? list : null; box.hidden = !shown; if (!shown) { box.replaceChildren(); return; } if (!had || had[0].p !== list[0].p) { dab = 'a'; t ??= list.length === 1 ? list[0] : null; if (list.length === 1 && t.p.says) tab = 'words'; else if (list.length === 1 && t.p.frames) tab = 'picture'; else if (tab === 'words' || tab === 'picture') tab = 'colour'; box.scrollTop = 0; } draw(); },
    /** Draws it again after a change, unless a finger is on a slider or words are being written. */
    again() { const a = document.activeElement; if (!shown || (a?.tagName === 'INPUT' && box.contains(a) && a.type === 'text')) return; draw(); },
    colours() { tab = 'colour'; draw(); },
    get on() { return !!shown; },
  };
}
