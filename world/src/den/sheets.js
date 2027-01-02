// The sheets that open over the den: the purse, the well, one of the visitor's own things, a photo, a link, the first hello.
import { h, link, own } from './words.js';
import { either, SHIP } from './site.js';
import { madeThings } from './made.js';
import { pack } from './state.js';

const MET = SHIP ? 'garden-ship-met-v1' : 'garden-den-met-v1';
export function createSheets(den, panel) {
  const { guest, coins } = den;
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
      h('p', 'Coins are the Garden’s thank-you for the things you do here. They bring home decorations, houses, gardens and skies. They are never sold, never taken away, and they wait for you as long as you like.'),
      h('h3', 'Ways to earn them'),
      h('ul.den-ways', coins.ways({ base: '../' }).map((w) => h('li', w.id === 'find' ? h('div', h('b', w.name), h('small', w.line)) : h('a', { href: w.href }, h('b', w.name), h('small', w.line)), h('span.den-price', { html: w.done ? '<em>Done today</em>' : `${coins.COIN}<b>${w.coins}</b>` })))),
      window.GardenTrade && !guest ? h('div.den-row', h('button.gbtn.quiet', { type: 'button', onclick: (e) => { e.currentTarget.closest('dialog').close(); window.GardenTrade.open(); } }, 'Trade with a friend')) : null,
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
    const img = h('img', { alt: 'A photo of the den' }), save = h('a.gbtn', { download: either('my-den.png', 'my-ship.png') }, 'Save the photo'), send = h('button.gbtn.quiet', { type: 'button', hidden: true, onclick: () => navigator.share({ files: [file] }).catch(() => {}) }, 'Send it');
    let file = null;
    const take = () => {
      const [w, H] = { wide: [1600, 1000], tall: [1080, 1920], square: [1200, 1200] }[shape];
      const a = den_.view, fit = shape === 'tall' ? 1.28 : shape === 'square' ? 1.12 : 1;
      const shot = den_.develop(w, H, walking ? null : { yaw: a.yaw, pitch: a.pitch, dist: a.dist * (innerHeight > innerWidth ? fit / 1.28 : fit), at: a.at.clone() });
      // a paper edge, and the den's name if it has one
      const e = Math.round(w * 0.026), foot = den_.den.name ? Math.round(w * 0.075) : e, c = document.createElement('canvas'); c.width = w + e * 2; c.height = H + e + foot;
      const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, c.width, c.height); g.drawImage(shot, e, e);
      if (den_.den.name) { g.fillStyle = '#3a2c1c'; g.font = `500 ${Math.round(w * 0.034)}px "EB Garamond", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(den_.den.name, c.width / 2, H + e + foot / 2); }
      c.toBlob((b) => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); img.src = url; save.href = url; file = new File([b], either('my-den.png', 'my-ship.png'), { type: 'image/png' }); send.hidden = !navigator.canShare?.({ files: [file] }); }, 'image/png');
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
    if (on) panel.live('The den is turning slowly. Tap it or press Escape to stop.');
  }

  function share() {
    const name = h('input', { type: 'text', maxlength: '40', value: den.den.name, placeholder: 'The Fern Room, say', autocomplete: 'off' }), said = h('p.den-help', { role: 'status' });
    name.onchange = () => { den.rename(name.value); panel.sync(); };
    const now = () => { den.rename(name.value); return `${location.origin}${location.pathname}#see=${pack(den.den)}`; };
    const copy = h('button.gbtn', { type: 'button', onclick: async () => { const u = now(); try { await navigator.clipboard.writeText(u); said.textContent = 'Copied. Paste it to anyone you like.'; } catch { field.value = u; field.hidden = false; field.select(); said.textContent = 'Copy the link from here.'; } } }, 'Copy the link'), field = h('textarea', { hidden: true, readonly: true, rows: '3', 'aria-label': 'The link to your den' });
    sheetUp('Show someone your den', [h('p', 'Anyone with this link can look round your den as it is now, and walk about in it. They see your decorations and its name. Nothing you have written or kept is in the link: signs are blank to them, and your own pictures stay with you.'), h('label.field', 'A name for your den', name), h('div.den-row', copy, navigator.share ? h('button.gbtn.quiet', { type: 'button', onclick: () => navigator.share({ title: den.den.name || either('My den in the Garden', 'My ship'), url: now() }).catch(() => {}) }, 'Send it') : null), field, said], { cls: 'small' });
  }

  /** The first time: what this place is, in the order someone does things. */
  function begin() {
    document.body.classList.add('looking'); panel.sync();
    if (guest) { panel.say(den.den.name ? `You are visiting ${den.den.name}.` : either('You are visiting somebody’s den.', 'You are aboard somebody’s ship.')); return; }
    let met = false; try { met = !!localStorage.getItem(MET); } catch { met = true; }
    if (met) return;
    const step = (id, t, x) => h('li', panel.picture(id), h('div', h('b', t), h('span', x)));
    panel.thumbs();
    const b = sheetUp(either('Welcome home', 'Welcome aboard'), [h('p', either('This is your den: a home and a garden of your own.', 'This ship is yours. It is big enough to live in.')), h('ol.den-steps', ...SHIP ? [step('captains-chair', 'Make it yours', 'Choose Decorate to furnish it, and the Ship part of the basket to change its shape, rooms, wings and colours.'), step('ships-wheel', 'Set a course', 'The wheel takes you to other views: a ringed world, a comet, a sea of lanterns.'), step('compass-rug', 'Walk about', 'Go through it on your own feet, and out of the hatch.')] : [step('armchair', 'Make it yours', 'Choose Decorate, and drag anything out of the basket to where you want it.'), step('dream-willow', 'Watch it fill', 'Flowers you press, dreams you write and places you find come to live here.'), step('treasure-chest', 'Gather coins', 'The Garden thanks you with gold coins. They bring home rarer things.')]), h('div.den-row', h('button.gbtn', { type: 'button', onclick: () => b.close() }, 'Come in'))], { cls: 'small', onclose: () => { try { localStorage.setItem(MET, '1'); } catch { /* it will say hello again */ } } });
  }
  /** What has come in since the last visit. */
  function arrivals() {
    if (SHIP) return;   // (what comes in goes to the den)
    const d = den.den, words = { flowers: ['flower', 'flowers'], moments: ['moment', 'moments'], dreams: ['dream', 'dreams'], days: ['day stone', 'day stones'], plots: ['intention', 'intentions'], quests: ['quest', 'quests'], stars: ['star', 'stars'], places: ['new place on the signpost', 'new places on the signpost'], friends: ['lantern', 'lanterns'] }, came = [];
    let known = false; for (const v of Object.values(d.seen)) if (v) known = true;
    for (const m of madeThings()) { const n = m.count - (d.seen[m.id] ?? 0); if (known && n > 0) came.push(`${n === 1 ? 'a' : n} ${words[m.id][n === 1 ? 0 : 1]}`); d.seen[m.id] = m.count; }
    den.rename(d.name);
    if (came.length) panel.say(`Since you were last here: ${came.slice(0, 3).join(', ')}.`);
  }

  return { sheetUp, ask, purse, well, marks, photo, film, share, begin, arrivals };
}
