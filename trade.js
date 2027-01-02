// Trading with a friend: den things and gold coins, laid out on a table for two. What is on the table and both yeses are kept
// by the room server (server/src/trades.js); what somebody owns is in their own browser. ui/trading.js keeps the two in step.
//   trade.html                     friends, trades that are waiting, and a link for someone new
//   trade.html?t=<table>           one table (the link somebody sends)
//   trade.html?with=<key>&name=    lays a table for one person. &embed=1: over another page (ui/garden-trade.js)
import * as F from './ui/friends.js';
import * as T from './ui/trading.js';

const G = window.GardenProfile, C = window.GardenCoins, root = document.getElementById('tr'), sayBox = document.getElementById('tr-say');
const params = new URLSearchParams(location.search), inside = window.parent !== window, MOST = 12, COINS = 500;
const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'html') el.innerHTML = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(3).filter((x) => x != null && x !== false)); return el;
};
let hush = 0;
const say = (text) => { clearTimeout(hush); if (text) sayBox.textContent = text; sayBox.classList.toggle('on', !!text); if (text) hush = setTimeout(() => sayBox.classList.remove('on'), 6000); };
const nameOf = (card) => String(card?.name || card?.id || 'your friend').slice(0, 40);
const tellPage = (m) => { if (inside) window.parent.postMessage(m, location.origin); };
const sorry = (e) => (e?.status === 0 || e?.status === undefined ? 'The line is quiet just now. Nothing has changed hands. Try again in a moment.' : e.why === 'taken' ? 'This table is for two other people.' : e.status === 404 ? 'This table has been put away.' : e.message?.length > 24 ? e.message : 'That didn’t go through. Nothing has changed hands.');

// ---- the things, by name and picture -----------------------------------------------------------------------------------------
const [THINGS, PICS] = await Promise.all(['things', 'thumbs'].map((f) => fetch(`world/places/den/${f}.json`).then((r) => r.json())));
const thing = (id) => THINGS[id.slice(4)], known = (id) => Object.hasOwn(THINGS, id.slice(4));
function pic(id) {
  const at = PICS.at[id.slice(4)], s = at && PICS.sheets[at[0]], i = h('i.tr-pic', { 'aria-hidden': 'true' }); if (!s) return i;
  i.style.cssText = `background-image:url(world/places/den/${s.file});background-size:${s.cols * 100}% ${s.rows * 100}%;background-position:${s.cols > 1 ? ((at[1] % s.cols) / (s.cols - 1)) * 100 : 0}% ${s.rows > 1 ? (Math.floor(at[1] / s.cols) / (s.rows - 1)) * 100 : 0}%`;
  return i;
}
const coin = (n) => h('span.tr-coin', { html: C.COIN }, `${n}`);
const words = (o) => { const l = o.things.map((id) => thing(id)?.[0] ?? 'Something new'); if (o.coins) l.push(o.coins === 1 ? 'a gold coin' : `${o.coins} gold coins`); return l; };

// ---- the way in: who with ------------------------------------------------------------------------------------------------------
let stop = null, invites = [];
function home() {
  leave(); const me = G.profile();
  history.replaceState(null, '', `trade.html${inside ? '?embed=1' : ''}`);
  const open = Object.entries(T.tables()).sort((a, b) => b[1].at - a[1].at), friends = F.all().filter((f) => f.state === 'friend' && !me.blocked.includes(f.pub));
  const face = (card, pub, photo = '') => G.avatar({ card: card || {}, pub, photo, size: 46 });
  const asked = invites.filter((k) => !me.blocked.includes(k.from) && !T.tables()[k.trade] && !C.trades()[k.trade]);
  root.replaceChildren(h('section.tr-home',
    h('h1', 'Trade with a friend'), h('p.tr-lead', 'Lay something of yours on the table, and see what they lay on theirs. Nothing changes hands until you both say yes.'),
    asked.length ? [h('h2', 'Waiting for you'), h('ul.tr-list', asked.map((k) => h('li', h('button', { type: 'button', onclick: () => go(k.trade, k.from) }, face(k.card, k.from), h('span', h('b', nameOf(k.card)), h('small', 'has laid a table for you'))))))] : null,
    open.length ? [h('h2', 'Trades that are open'), h('ul.tr-list', open.map(([id, x]) => { const f = F.get(x.pub), aside = C.asides()[id]; return h('li', h('button', { type: 'button', onclick: () => go(id) }, face(f?.card, x.pub || id, f?.pic), h('span', h('b', f ? nameOf(f.card) : x.name || 'Someone new'), h('small', aside ? 'You said yes. Waiting for theirs.' : x.pub ? 'Still on the table' : 'Nobody has opened your link yet')))); }))] : null,
    friends.length ? [h('h2', 'Your friends'), h('ul.tr-list', friends.map((f) => h('li', h('button', { type: 'button', onclick: () => layFor(f.pub, nameOf(f.card)) }, face(f.card, f.pub, f.pic), h('span', h('b', nameOf(f.card)), h('small', 'Lay a table'))))))] : null,
    h('div.tr-new', h('h2', friends.length ? 'Someone else' : 'Ask anyone you know'), h('p', 'Send them a link. The first person to open it sits down with you.'), h('button.button' + (friends.length || asked.length ? '' : '.gold'), { type: 'button', onclick: (e) => link(e.currentTarget) }, 'Make a link')),
    h('p.tr-fine', 'What you own is kept in this browser. Coins are only for the Garden: they can’t be bought or turned into money, so please never trade them for anything outside it.')));
}
async function link(b) { b.disabled = true; try { const id = T.newId(); await T.lay(id); go(id, '', true); } catch (e) { say(sorry(e)); b.disabled = false; } }
async function layFor(pub, name) {
  // (a table that is already laid for the two of them is used again)
  const was = Object.entries(T.tables()).find(([, x]) => x.pub === pub); if (was) return go(was[0]);
  const id = T.newId(); try { await T.lay(id, pub, name); tellPage({ trade: 'laid', id }); await go(id); } catch (e) { say(sorry(e)); if (!t) home(); }
}

// ---- the table --------------------------------------------------------------------------------------------------------------------
let t = null, mine = null, saving = 0, busy = false, find = '', moved = 0, dialog = null, waiting = 0, fresh = false;
function leave() { stop?.(); stop = null; clearInterval(waiting); clearTimeout(saving); dialog?.close(); t = null; mine = null; fresh = false; }
async function go(id, from = '', isNew = false) {
  leave(); root.replaceChildren(h('p.tr-wait', 'Finding the table')); history.replaceState(null, '', `trade.html?t=${id}${inside ? '&embed=1' : ''}`);
  try {
    let n = await T.look(id); fresh = isNew;
    if (n.phase === 'seat') {
      if (G.profile().blocked.includes(n.from.pub)) return gone('This table has been put away.');
      if (from !== n.from.pub && !(await asked(n.from))) return;
      n = await T.sit(id);
    }
    if (n.them?.pub) { F.clear({ knocks: [`${n.them.pub}|trade`] }).catch(() => {}); invites = invites.filter((k) => k.trade !== id); }
    show(n); if (n.phase !== 'open') return;
    stop = T.watch(n, again); waiting = setInterval(() => { if (!document.hidden) again(); }, 20000);
  } catch (e) { e.status === 404 || e.status === 403 ? gone(sorry(e)) : gone(sorry(e), () => go(id, from)); }
}
/** Somebody's link: who it is from, before sitting down. */
const asked = (from) => new Promise((done) => {
  const name = nameOf(from.card);
  root.replaceChildren(h('section.tr-end', G.avatar({ card: from.card, pub: from.pub, photo: F.get(from.pub)?.pic || '', size: 110 }), h('h1', `${name} would like to trade`), h('p', 'You each lay out what you’d give: things from your den, gold coins, or nothing at all. Nothing changes hands until you both say yes.'),
    h('div.tr-row', h('button.button.gold', { type: 'button', onclick: () => done(true) }, 'Sit down'), h('button.button', { type: 'button', onclick: () => { done(false); const id = params.get('t'); if (id) T.off(id).catch(() => {}); home(); } }, 'Not now'))));
});
function gone(text, retry) { leave(); root.replaceChildren(h('section.tr-end', h('h1', retry ? 'One moment' : 'Nothing here now'), h('p', text), h('div.tr-row', retry ? h('button.button.gold', { type: 'button', onclick: retry }, 'Try again') : null, h('button.button', { type: 'button', onclick: home }, 'Your trades')))); }
let looking = false, more = false;
async function again() {
  if (!t || busy) { more = true; return; } if (looking) { more = true; return; }
  looking = true; more = false; const id = t.id;
  try { const n = await T.look(id); if (t?.id === id && !busy) show(n); } catch (e) { if (t?.id === id && (e.status === 404 || e.status === 403)) gone(sorry(e)); else if (e.status === 1) say(e.message); }
  looking = false; if (more && t) again();
}
function show(n) {
  const was = t; t = n;
  if (n.phase === 'done') return done(n);
  if (n.phase === 'off') return gone(n.off === 'you' ? 'You put this table away. Everything on it is still yours.' : `${nameOf(n.them?.card)} put the table away. Everything you laid on it is still yours.`);
  if (!mine || (!saving && !busy)) mine = structuredClone(n.you.offer);
  if (was && was.them && n.them && JSON.stringify(was.them.offer) !== JSON.stringify(n.them.offer)) { moved = Date.now(); say(`${nameOf(n.them.card)} changed what they give. Have another look.`); dialog?.close(); setTimeout(() => t && paint(), 1700); }
  else if (was && !was.them && n.them) say(`${nameOf(n.them.card)} sat down.`);
  else if (was?.them && !was.them.yes && n.them?.yes) say(`${nameOf(n.them.card)} said yes to this.`);
  paint();
}
const mineAre = () => Object.keys(C.things()).filter((id) => known(id) && id.startsWith('den-') && C.free(id, t.id) > 0).sort((a, b) => thing(a)[0].localeCompare(thing(b)[0]));
/** The change goes up once the fingers rest. */
function change() {
  clearTimeout(saving); saving = setTimeout(async () => {
    const id = t?.id; if (!id) return;
    const sent = JSON.stringify(mine);
    try { const n = await T.offer(id, mine); if (t?.id !== id) return; if (JSON.stringify(mine) === sent) saving = 0; show(n); }
    catch (e) { if (t?.id !== id) return; saving = 0; say(sorry(e)); mine = structuredClone(t.you.offer); paint(); again(); }
  }, 350); paint();
}
function toggle(id) { if (t.you.yes) return; const i = mine.things.indexOf(id); if (i >= 0) mine.things.splice(i, 1); else if (mine.things.length >= MOST) return say(`A table holds ${MOST} things from each of you.`); else mine.things.push(id); change(); }
function setCoins(n) { mine.coins = Math.max(0, Math.min(COINS, C.purse(t.id), Math.round(n) || 0)); change(); }
function side(title, o, { own = false, yes = false, note = '' } = {}) {
  const cards = o.things.map((id) => { const x = thing(id), have = !own && C.owns(id); return h('li', own && !t.you.yes ? h('button', { type: 'button', 'aria-label': `Take ${x?.[0]} back`, onclick: () => toggle(id) }, pic(id), h('span', x?.[0] ?? 'Something new')) : h('div', pic(id), h('span', x?.[0] ?? 'Something new', have ? h('small', 'You have one') : null))); });
  if (o.coins) cards.push(h('li', h('div', h('i.tr-pic.purse', { html: C.COIN }), h('span', o.coins === 1 ? 'A gold coin' : `${o.coins} gold coins`))));
  return h('section.tr-side' + (yes ? '.yes' : ''), h('h2', title, yes ? h('em', 'Yes') : null), cards.length ? h('ul.tr-cards', cards) : h('p.tr-none', note));
}
function paint() {
  if (!t || t.phase !== 'open') return;
  const you = t.you.yes, them = t.them, name = them ? nameOf(them.card) : t.with ? T.tables()[t.id]?.name || 'your friend' : '', empty = !mine.things.length && !mine.coins && !(them?.offer.things.length || them?.offer.coins);
  const on = document.activeElement, key = root.contains(on) ? on.getAttribute('data-k') : null, at = on?.selectionStart, y = root.querySelector('.tr-shelf')?.scrollTop ?? 0;
  const own = mineAre(), shown = own.filter((id) => !find || thing(id)[0].toLowerCase().includes(find.toLowerCase())), purse = C.purse(t.id), still = !!saving || busy || Date.now() - moved < 1600;
  const url = `${/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : 'https://gardenofmanyselves.com'}/trade.html?t=${t.id}`;
  const who = them ? h('div.tr-who', G.avatar({ card: them.card, pub: them.pub, photo: F.get(them.pub)?.pic || '', size: 52 }), h('div', h('h1', `You and ${name}`), h('p', them.here ? `${name} is here` : `${name} isn’t here just now. They’ll see this when they come back.`)))
    : h('div.tr-who', h('div', h('h1', t.with ? `A table for you and ${name}` : 'A table for two'), h('p', t.with ? `They’ll find it in Garden Chat, or you can send them the link.` : 'Send this link to one person. You can lay things out meanwhile.'), h('div.tr-row', h('button.button' + (fresh ? '.gold' : ''), { type: 'button', 'data-k': 'share', onclick: async (e) => { const b = e.currentTarget, how = await G.shareLink({ url, title: 'A trade in the Garden', text: 'Come and trade with me in the Garden.' }); if (how === 'copied') b.textContent = 'Copied'; } }, 'Send the link'))));
  const gift = them && !empty && !(them.offer.things.length || them.offer.coins);
  root.replaceChildren(h('div.tr-table', who,
    h('div.tr-two', side('You give', mine, { own: true, yes: you, note: you ? 'Nothing' : own.length || purse ? 'Nothing yet. Choose from what’s yours below.' : 'Nothing yet.' }), side(them ? `${name} gives` : 'They give', them?.offer ?? { things: [], coins: 0 }, { yes: them?.yes, note: them?.yes ? 'Nothing' : 'Nothing yet.' })),
    h('div.tr-act', you
      ? [h('p', h('b', 'You said yes.'), ` It’s traded the moment ${name} says yes too. Until then, what you’re giving is set aside.`), h('div.tr-row', h('button.button', { type: 'button', 'data-k': 'no', disabled: busy, onclick: () => act(() => T.unsay(t.id)) }, 'Change my mind'))]
      : [gift && mine.things.length + mine.coins ? h('p', 'This is a gift: nothing comes back to you.') : them?.yes ? h('p', h('b', `${name} said yes to this.`), ' If you change anything, they’ll be asked again.') : null,
        h('div.tr-row', h('button.button' + (fresh && !them ? '' : '.gold'), { type: 'button', 'data-k': 'yes', disabled: !them || empty || still, onclick: sure }, 'I’m happy with this'), h('button.button', { type: 'button', 'data-k': 'off', disabled: busy, onclick: () => act(() => T.off(t.id)) }, 'Put the table away'))]),
    you ? null : h('section.tr-mine', h('h2', 'What’s yours to give'),
      h('div.tr-purse', h('span', { html: C.COIN }), h('label', { for: 'tr-coins' }, 'Gold coins'), h('button.tr-step', { type: 'button', 'data-k': 'less', 'aria-label': 'Five fewer', disabled: !mine.coins, onclick: () => setCoins(mine.coins - 5) }, '−'), h('input', { id: 'tr-coins', 'data-k': 'coins', type: 'number', inputmode: 'numeric', min: '0', max: String(Math.min(COINS, purse)), value: String(mine.coins), onchange: (e) => setCoins(+e.target.value) }), h('button.tr-step', { type: 'button', 'data-k': 'more', 'aria-label': 'Five more', disabled: mine.coins >= Math.min(COINS, purse), onclick: () => setCoins(mine.coins + 5) }, '+'), h('small', `of ${purse}`)),
      own.length > 8 ? h('input.tr-find', { type: 'search', 'data-k': 'find', placeholder: 'Find a thing', 'aria-label': 'Find a thing', value: find, oninput: (e) => { find = e.target.value; paint(); } }) : null,
      own.length ? h('ul.tr-shelf', shown.map((id) => { const n = C.things()[id]; return h('li', h('button', { type: 'button', 'data-k': id, 'aria-pressed': String(mine.things.includes(id)), onclick: () => toggle(id) }, pic(id), h('span', thing(id)[0]), n > 1 ? h('small', `You have ${n}`) : null)); }), shown.length ? null : h('li.tr-none', 'Nothing by that name.'))
        : h('p.tr-none', 'Things you bring home with coins can be traded. The ones everyone has from the start can’t.'))));
  const shelf = root.querySelector('.tr-shelf'); if (shelf) shelf.scrollTop = y;
  if (key) { const e = root.querySelector(`[data-k="${CSS.escape(key)}"]`); e?.focus({ preventScroll: true }); if (key === 'find' && at != null) e.setSelectionRange(at, at); }
}
/** The last look, with both halves in words. */
function sure() {
  const list = (o) => { const w = words(o); return w.length ? h('ul', w.map((x) => h('li', x))) : h('p', 'Nothing'); }, name = nameOf(t.them.card), seen = t;
  let stood = []; try { stood = JSON.parse(localStorage.getItem('garden-den-v1')).items.map((q) => `den-${q.i}`); } catch { /* no den yet */ }
  const out = t.you.offer.things.filter((id) => C.things()[id] === 1 && stood.includes(id)).map((id) => thing(id)[0]);
  dialog = h('dialog.tr-sure', { 'aria-label': 'Is this right?' }, h('h2', { tabindex: '-1' }, 'Is this right?'), h('div.tr-both', h('div', h('h3', 'You give'), list(t.you.offer)), h('div', h('h3', 'You get'), list(t.them.offer))),
    out.length ? h('p', out.length === 1 ? `${out[0]} stands in your den now, and will leave it.` : `${out.length} of these stand in your den now, and will leave it.`) : null, h('p', t.them.yes ? `${name} has said yes, so it’s traded as soon as you do. It can’t be taken back.` : `It’s traded once ${name} says yes too. After that it can’t be taken back.`),
    h('div.tr-row', h('button.button.gold', { type: 'button', onclick: () => { dialog.close(); if (t?.rev === seen.rev) act(() => T.yes(seen)); } }, 'Yes, trade'), h('button.button', { type: 'button', onclick: () => dialog.close() }, 'Not yet')));
  const d = dialog; d.onclose = () => { d.remove(); if (dialog === d) dialog = null; }; d.onclick = (e) => { if (e.target === d) d.close(); };
  document.body.append(d); d.showModal(); d.querySelector('h2').focus({ preventScroll: true });
}
async function act(run) {
  busy = true; paint(); const id = t.id;
  try { const n = await run(); busy = false; if (t?.id === id) show(n); }
  catch (e) { busy = false; if (t?.id !== id) return; say(!e.status && C.asides()[id] ? 'The line went quiet before the answer came. What you’re giving is set aside, and the Garden will ask again.' : e.why === 'changed' ? 'The table changed just then. Have another look.' : sorry(e)); paint(); again(); }
}
function done(n) {
  const name = nameOf(n.them?.card), got = n.them.offer, gave = n.you.offer, list = (o) => h('ul.tr-cards', o.things.map((id) => h('li', h('div', pic(id), h('span', thing(id)?.[0] ?? 'Something new')))), o.coins ? h('li', h('div', h('i.tr-pic.purse', { html: C.COIN }), h('span', o.coins === 1 ? 'A gold coin' : `${o.coins} gold coins`))) : null);
  leave(); say(''); const some = (o) => o.things.length || o.coins;
  root.replaceChildren(h('section.tr-end', h('h1', some(got) && some(gave) ? 'It’s traded' : some(got) ? `A gift from ${name}` : `Given to ${name}`), some(got) ? [h('p', got.things.length ? 'These are yours now. Things wait in your den’s basket.' : 'These are yours now.'), list(got)] : h('p', 'It’s with them now.'),
    some(gave) && some(got) ? h('p.tr-fine', `You gave ${new Intl.ListFormat('en').format(words(gave))}.`) : null,
    h('div.tr-row', got.things.length && !inside ? h('a.button.gold', { href: 'world/den.html' }, 'Step into your den') : h('button.button.gold', { type: 'button', onclick: () => (inside ? tellPage({ trade: 'close' }) : home()) }, 'Done'), h('button.button', { type: 'button', onclick: home }, 'Trade again'))));
}

// ---- beginning ---------------------------------------------------------------------------------------------------------------------
async function begin() {
  if (!F.base()) return gone('Trading opens when the Garden’s rooms do.');
  if (!G.profile()) {
    const name = h('div.tr-row', h('button.button.gold', { type: 'button', onclick: () => G.openJoin({ onDone: begin }) }, 'Say your name'));
    return root.replaceChildren(h('section.tr-end', h('h1', 'Trade with a friend'), h('p', 'So they know who they’re trading with, tell the Garden your name first. No email, no password.'), name));
  }
  const id = params.get('t'), pub = params.get('with');
  if (T.TABLE.test(id || '')) return go(id);
  if (/^[A-Za-z0-9_-]{43}$/.test(pub || '') && pub !== G.profile().pub) return layFor(pub, (params.get('name') || nameOf(F.get(pub)?.card)).slice(0, 40));
  home(); await T.catchUp().catch(() => {}); if (!t && root.querySelector('.tr-home')) home();
}
C.on(() => { if (t?.phase === 'open' && !busy) paint(); });
const atDoor = async () => { if (document.hidden || !G.profile()) return; try { const d = await F.check(); const is = JSON.stringify(d.trades) !== JSON.stringify(invites); invites = d.trades; if (is && root.querySelector('.tr-home')) home(); } catch { /* the next time */ } };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dialog) tellPage({ trade: 'close' }); });
begin(); atDoor(); setInterval(atDoor, 30000);
