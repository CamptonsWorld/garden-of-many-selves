// The Garden Forum (forum.html): topics people start and answers that stay, beside Garden Chat, which is for talking now. Anyone may
// read; writing takes a profile (GardenProfile), and every write is signed with its key, as at the doors (ui/friends.js). The
// server is server/src/forum.js. Everything shown from others is set as text.
//
// Addresses: ?area=<id>, ?t=<topic>, ?new or ?new=<area>, ?q=<words>, ?p=<someone>, ?view=following, and ?keeper for the people who look
// after the forum. Kept in this browser as garden-forum-v1: { follow: { topic: { title, seen } }, draft: { new or topic: {...} } }.
import { AREAS, RULES } from './forum-data.js';
import * as F from './ui/friends.js';

const G = window.GardenProfile, $ = (id) => document.getElementById(id), KEY = 'garden-forum-v1', ID = /^[a-z0-9]{10}$/, PUB = /^[A-Za-z0-9_-]{43}$/;
const MAX = { title: 120, body: 5000, reply: 3000 };
const REACTS = [['love', '💛', 'Love'], ['thanks', '🙏', 'Thank you'], ['grow', '🌱', 'Growing'], ['glow', '✨', 'Lovely'], ['laugh', '😂', 'Funny'], ['wow', '😮', 'Wow']];
const BOARD = window.GARDEN_DESK || 'https://garden-desk.lensdesktop.workers.dev';
const WHYS = [['unkind', 'Unkind or hurtful'], ['spam', 'Spam or adverts'], ['unsafe', 'Feels unsafe'], ['other', 'Something else']];
const WHY = Object.fromEntries(WHYS);

const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
};
const ICON = {
  back: 'M15 5l-7 7 7 7', more: 'M6 12h.01M12 12h.01M18 12h.01', answer: 'M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', lock: 'M6 10.500h12v9H6zM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500',
  share: 'M12 15V4M8 7.500 12 4l4 3.500M5 13v6h14v-6', follow: 'M6.500 4h11v16L12 16l-5.500 4z', fire: 'M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1.500 2 2 2 0-3-.5-5 1-8z', smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.600 14.200c.9 1.300 2 1.900 3.400 1.900s2.500-.6 3.400-1.900M9 9.600h.01M15 9.600h.01', x: 'M6 6l12 12M18 6L6 18', reply: 'M9.500 14.500 4.500 9.500l5-5M4.500 9.500H14a5.500 5.500 0 0 1 5.500 5.500v4', desk: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
};
function icon(name, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'fo-i fo-i-' + name })) s.setAttribute(k, v);
  p.setAttribute('d', ICON[name]); s.append(p);
  return s;
}
const areaOf = (id) => AREAS.find((a) => a.id === id);
const nameOf = (c) => c?.name || c?.id || 'Someone';
const me = () => G?.profile() || null;
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
function when(t) {
  const s = (Date.now() - t) / 1000, d = new Date(t);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400 && d.getDate() === new Date().getDate()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (s < 6 * 86400) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}
const time = (t, before = '') => h('time', { datetime: new Date(t).toISOString(), title: new Date(t).toLocaleString(), text: before + when(t) });
const answers = (n) => (n === 1 ? '1 answer' : `${n} answers`);
let toasting = 0;
function toast(text) { const el = $('fo-toast'); el.textContent = text; el.hidden = false; clearTimeout(toasting); toasting = setTimeout(() => { el.hidden = true; }, 4200); }

// ---- what this browser keeps -------------------------------------------------------------------------------------------------
const kept = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return { follow: {}, draft: {}, ...(v && typeof v === 'object' ? v : {}) }; } catch { return { follow: {}, draft: {} }; } };
const keep = (change) => { const v = kept(); change(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const follows = (id) => !!kept().follow[id];
function follow(id, title, on = true) {
  keep((v) => { if (on) v.follow[id] = { title: String(title).slice(0, 120), seen: Date.now() }; else delete v.follow[id]; const all = Object.entries(v.follow); if (all.length > 60) v.follow = Object.fromEntries(all.sort((a, b) => b[1].seen - a[1].seen).slice(0, 60)); });
  paintOwn();
}
const draft = (id) => kept().draft[id] || {};
const setDraft = (id, d) => keep((v) => { if (d && Object.values(d).some((x) => typeof x === 'string' && x.trim())) v.draft[id] = d; else delete v.draft[id]; });
const hidden = (pub) => { const p = me(); return !!p && pub !== p.pub && (p.muted.includes(pub) || p.blocked.includes(pub)); };

// ---- asking the server ----------------------------------------------------------------------------------------------------------
const SAYS = {
  slow: 'That’s a lot at once. Take a breath and try again a little later.', resting: 'You’re resting from the forum for now. You can still read.', closed: 'This topic is closed to new answers.', full: 'This topic is full. Start a new one and link to this.',
  words: 'It needs a title and a few words.', nobody: 'This isn’t here any more.', 'not signed': 'Your device’s clock may be wrong. Check its date and time, then try again.',
};
const trouble = (why, status) => Object.assign(new Error(SAYS[why] || 'The forum couldn’t answer just now. Try again in a moment.'), { why, status });
async function get(path) {
  let r; try { r = await fetch(F.base() + path); } catch { throw trouble('', 0); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw trouble(out.error, r.status);
  return out;
}
async function post(path, data = {}) {
  const t = Date.now(), body = JSON.stringify(data), { pub, sig } = await G.sign(`garden-door/v1|${path}|${t}|${body}`);
  let r; try { r = await fetch(F.base() + path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pub, t, sig, data: body }) }); } catch { throw trouble('', 0); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(trouble(out.error, r.status), { until: out.until });
  return out;
}
let mine = { agreed: false }; // (what the server says of you: agreed, resting, a keeper)
async function whoAmI() { if (!me()) return; try { mine = await post('/forum/me'); paintOwn(); } catch {} }

// ---- people ---------------------------------------------------------------------------------------------------------------------
const people = new Map(), photos = new Map(); // public key -> card, and photo (asked for once)
let wanted = new Set(), asking = 0;
function know(cards) {
  for (const [pub, c] of Object.entries(cards || {})) { people.set(pub, c); if (c.face && !photos.has(pub)) { photos.set(pub, ''); wanted.add(pub); } }
  if (wanted.size && !asking) asking = setTimeout(async () => {
    const all = [...wanted]; wanted = new Set(); asking = 0;
    for (let i = 0; i < all.length; i += 20) {
      const got = await get(`/forum/faces?p=${all.slice(i, i + 20).join(',')}`).catch(() => ({}));
      for (const [pub, pic] of Object.entries(got)) { photos.set(pub, pic); for (const old of document.querySelectorAll(`[data-face="${CSS.escape(pub)}"]`)) old.replaceWith(face(pub, parseInt(old.style.getPropertyValue('--s')) || 40)); }
    }
  }, 30);
}
function face(pub, size = 40) {
  const own = pub && pub === me()?.pub, el = G.avatar({ card: (own ? G.publicCard() : people.get(pub)) || {}, pub, photo: own ? G.photo() : photos.get(pub) || '', size });
  if (pub) el.dataset.face = pub;
  return el;
}
const faceButton = (pub, size) => h('button.fo-face', { type: 'button', 'aria-label': `About ${nameOf(people.get(pub))}`, onclick: () => about(pub) }, face(pub, size));
const nameButton = (pub) => h('button.fo-name', { type: 'button', text: nameOf(people.get(pub)), onclick: () => about(pub) });

/** Someone's card: who they are, and the ways to reach them. */
async function about(pub) {
  const c = people.get(pub) || {}, p = me(), own = p?.pub === pub, f = F.get(pub), say = h('p.fo-note', { role: 'status' });
  const act = (text, fn, primary) => h('button.button' + (primary ? '.primary' : ''), { type: 'button', text, onclick: async (e) => { e.target.disabled = true; try { await fn(); } catch (err) { say.textContent = err.message; } e.target.disabled = false; } });
  const add = async () => {
    const asked = (await F.check()).requests.find((k) => k.from === pub);
    if (asked) await F.accept(asked); else await F.ask(pub, { handle: c.handle, card: c });
    sheet.close(); toast(asked ? `You and ${nameOf(c)} are friends now.` : `You asked ${nameOf(c)} to be friends. When they say yes, you can write to each other in Garden Chat.`);
  };
  openSheet(nameOf(c), h('div.fo-who', face(pub, 92), h('div', c.pronouns ? h('small', { text: c.pronouns }) : null, h('p', { text: c.about || (own ? 'This is you, as everyone here sees you.' : 'They haven’t written a line about themselves yet.') }))),
    h('div.fo-row',
      own ? h('a.button', { href: 'profile.html', text: 'Change my profile' })
        : !p ? act('Join to add them as a friend', () => { sheet.close(); G.openJoin({ onDone: () => about(pub) }); }, true)
          : f?.state === 'friend' ? h('a.button.primary', { href: `chat.html?friend=${c.handle || pub}`, text: 'Write to them in private' })
            : f?.state === 'asked' ? h('span.fo-note', { text: 'You’ve asked to be friends.' }) : act('Add as a friend', add, true),
      h('a.button', { href: `forum.html?p=${pub}`, text: own ? 'What I’ve written' : 'What they’ve written', 'data-go': '' })),
    p && !own ? h('div.fo-quiet', hidden(pub)
      ? act('Show what they write again', () => { G.mute(pub, false); G.block(pub, false); sheet.close(); show(); })
      : act('Hide what they write', () => { G.mute(pub, true, nameOf(c)); sheet.close(); show(); toast('Hidden for you. You can undo this from your own page.'); })) : null, say);
}

// ---- words, with links that are honest about where they go ----------------------------------------------------------------------
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
function words(text, pub) {
  const out = []; let i = 0;
  for (const m of text.matchAll(LINK)) {
    let raw = m[0].replace(/[.,;:!?\u2026*_]+$/, '');
    while (/[)\]]$/.test(raw) && raw.split(raw.at(-1) === ')' ? '(' : '[').length < raw.split(raw.at(-1)).length) raw = raw.slice(0, -1);
    let url; try { url = new URL(/^www\./i.test(raw) ? 'https://' + raw : raw); } catch { continue; }
    if (!url.hostname.includes('.') && url.origin !== location.origin) continue;
    const ours = url.origin === location.origin, known = ours || pub === me()?.pub || F.isFriend(pub);
    out.push(text.slice(i, m.index), h('a', { href: url.href, target: ours ? null : '_blank', rel: 'noopener noreferrer nofollow ugc', text: raw.length > 70 ? raw.slice(0, 68) + '…' : raw, onclick: (e) => { if (!known) { e.preventDefault(); leaving(url); } } }));
    i = m.index + raw.length;
  }
  return [...out, text.slice(i)];
}
function leaving(url) {
  openSheet('This link leaves the Garden', h('p', h('b.fo-host', { text: url.hostname })), h('p', { text: 'We don’t know this page. Open it only if you trust who shared it.' }),
    h('div.fo-row', h('a.button.primary', { href: url.href, target: '_blank', rel: 'noopener noreferrer nofollow ugc', text: 'Open it', onclick: () => sheet.close() }), h('button.button', { type: 'button', text: 'Stay here', onclick: () => sheet.close() })));
}

// ---- the small window ---------------------------------------------------------------------------------------------------------
const sheet = $('fo-sheet');
function openSheet(title, ...kids) {
  sheet.setAttribute('aria-label', title);
  sheet.replaceChildren(h('button.fo-x', { type: 'button', 'aria-label': 'Close', onclick: () => sheet.close() }, icon('x')), h('h2', { text: title }), ...kids.filter(Boolean));
  if (!sheet.open) sheet.showModal();
}
sheet.onclick = (e) => { if (e.target === sheet) sheet.close(); };

// ---- moving about without loading the page again ----------------------------------------------------------------------------------
const view = $('fo-view'), fill = (...kids) => view.replaceChildren(...kids.flat().filter(Boolean));
let at = {}, turn = 0;
function read() {
  const q = new URLSearchParams(location.search), has = (k) => q.has(k);
  at = { t: ID.test(q.get('t') || '') ? q.get('t') : '', area: areaOf(q.get('area')) ? q.get('area') : '', make: has('new'), into: areaOf(q.get('new')) ? q.get('new') : '', q: (q.get('q') || '').slice(0, 80), p: PUB.test(q.get('p') || '') ? q.get('p') : '', view: q.get('view') === 'following' ? 'following' : '', sort: q.get('sort') === 'new' ? 'new' : 'talk', keeper: has('keeper') };
}
function go(href, { replace = false } = {}) { history[replace ? 'replaceState' : 'pushState'](null, '', href); show(); scrollTo({ top: 0 }); view.querySelector('h2,h1')?.focus({ preventScroll: true }); }
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[data-go]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); if (sheet.open) sheet.close(); go(a.href);
});
addEventListener('popstate', () => { if (sheet.open) sheet.close(); show(); });
const waiting = () => h('p.fo-wait', { text: 'One moment…' });
const empty = (title, text, ...acts) => h('div.fo-empty', h('h3', { text: title }), text ? h('p', { text }) : null, acts.length ? h('div.fo-row', ...acts) : null);
const again = (e, fn) => empty('That didn’t load', e.message, h('button.button', { type: 'button', text: 'Try again', onclick: fn }));
const link = (text, href, primary) => h('a.button' + (primary ? '.primary' : ''), { href, text, 'data-go': '' });
const title = (text, extra) => { document.title = `${text} · The Garden Forum`; return h('div.fo-title', h('h2', { text, tabindex: '-1' }), extra); };

async function show() {
  read(); const mineTurn = ++turn; clearInterval(listening);
  paintAreas(); paintOwn();
  document.body.dataset.at = at.t ? 'topic' : at.make ? 'new' : at.keeper ? 'desk' : 'list';
  $('fo-start').href = `forum.html?new${at.area ? '=' + at.area : ''}`;
  if (document.activeElement !== $('fo-q')) $('fo-q').value = at.q;
  if (!G || !F.base()) { fill(empty('The forum opens soon', 'Come back in a little while.')); return; }
  const now = () => mineTurn === turn;
  try {
    if (at.make) return compose();
    if (at.t) return await topic(now);
    if (at.keeper) return await desk(now);
    if (at.q) return await search(now);
    if (at.p) return await person(now);
    if (at.view === 'following') return await following(now);
    return await list(now);
  } catch (e) { if (now()) { console.error(e); fill(again(e, show)); } }
}

// ---- the areas, and what is yours --------------------------------------------------------------------------------------------------
let counts = {};
function paintAreas() {
  const row = (a) => { const n = counts[a.id]?.topics; return h('a.fo-area', { href: a.id ? `forum.html?area=${a.id}` : 'forum.html', 'data-go': '', 'aria-current': document.body.dataset.at !== undefined && !at.t && !at.make && !at.q && !at.p && !at.view && !at.keeper && at.area === a.id ? 'page' : null }, h('img', { src: a.img, alt: '', width: 44, height: 44 }), h('span', h('b', { text: a.name }), n ? h('small', { text: n === 1 ? '1 topic' : `${n} topics` }) : null)); };
  $('fo-areas').replaceChildren(row({ id: '', name: 'Everything', img: 'art/cove-circle-small.webp' }), ...AREAS.map(row));
}
let newer = new Set(); // (followed topics answered since they were last opened)
function paintOwn() {
  const p = me(), n = newer.size;
  $('fo-own').replaceChildren(...[
    Object.keys(kept().follow).length || p ? h('a', { href: 'forum.html?view=following', 'data-go': '', 'aria-current': at.view ? 'page' : null }, icon('follow'), 'Topics I follow', n ? h('b.fo-new', { text: `${n} new` }) : null) : null,
    p ? h('a', { href: `forum.html?p=${p.pub}`, 'data-go': '', 'aria-current': at.p === p.pub ? 'page' : null }, icon('answer'), 'What I’ve written') : null,
    mine.keeper ? h('a', { href: 'forum.html?keeper', 'data-go': '', 'aria-current': at.keeper ? 'page' : null }, icon('desk'), 'Looking after the forum', mine.waiting ? h('b.fo-new', { text: String(mine.waiting) }) : null) : null,
  ].filter(Boolean));
}
async function whatsNew() {
  const f = kept().follow, ids = Object.keys(f), [a, n] = await Promise.all([get('/forum').catch(() => null), ids.length ? get(`/forum/news?t=${ids.join(',')}`).catch(() => null) : null]);
  if (a) counts = a.areas;
  if (n) newer = new Set(n.topics.filter((t) => t.last > (f[t.id]?.seen || 0) && t.lastpub !== me()?.pub).map((t) => t.id));
  paintAreas(); paintOwn();
  for (const li of view.querySelectorAll('.fo-topic[data-t]')) li.classList.toggle('fresh', newer.has(li.dataset.t)); // (the list may be up before this is known)
}

// ---- lists ------------------------------------------------------------------------------------------------------------------------
function row(t) {
  if (hidden(t.pub)) return null;
  const a = areaOf(t.area), talked = t.replies && t.lastpub;
  return h('li.fo-topic', { class: 'fo-topic' + (newer.has(t.id) ? ' fresh' : ''), 'data-t': t.id },
    t.pub ? faceButton(t.pub, 46) : h('span'),
    h('a.fo-go', { href: `forum.html?t=${t.id}`, 'data-go': '' }, h('h3', t.pinned ? icon('pin', 17) : null, t.locked ? icon('lock', 17) : null, t.title), t.line ? h('p', { text: t.line }) : null),
    h('p.fo-meta', t.pub ? h('span', { text: nameOf(people.get(t.pub)) }) : null, !at.area && a ? h('a', { href: `forum.html?area=${a.id}`, 'data-go': '', text: a.name }) : null, talked ? h('span', `${answers(t.replies)}, the last ${t.lastpub === t.pub ? '' : `from ${nameOf(people.get(t.lastpub))} `}`, time(t.last)) : h('span', time(t.at), newer.has(t.id) ? '' : ', no answers yet')));
}
async function list(now) {
  const a = areaOf(at.area), q = new URLSearchParams({ ...(at.area ? { area: at.area } : {}), ...(at.sort === 'new' ? { sort: 'new' } : {}) });
  const tab = (sort, text) => h('a', { href: `forum.html?${new URLSearchParams({ ...(at.area ? { area: at.area } : {}), ...(sort === 'new' ? { sort } : {}) })}`.replace(/\?$/, ''), 'data-go': '', 'aria-current': at.sort === sort ? 'true' : null, text });
  const head = title(a ? a.name : 'Everything', h('nav.fo-tabs', { 'aria-label': 'Order' }, tab('talk', 'Latest answers'), tab('new', 'Newest topics'))), rows = h('ul.fo-list');
  if (a) head.append(h('p.fo-lead', { text: a.line }));
  if (a?.id === 'creators') head.append(h('p.fo-lead', h('a', { href: 'chat.html?circle=cafe', target: '_top', text: 'Talk live in the Cosmic Cafe' }), ' or ', h('a', { href: 'creators.html', text: 'see your own page here' }), '.'));
  fill(head, waiting());
  const got = await get(`/forum/list?${q}`);
  if (!now()) return;
  know(got.people); rows.append(...got.topics.map(row).filter(Boolean));
  if (!got.topics.length) return fill(head, empty(a ? 'Nobody has written here yet' : 'The circle is set, and nobody has spoken yet', a ? '' : 'Say hello, ask something, or show us what you’re making.', link('Start the first topic', `forum.html?new${at.area ? '=' + at.area : ''}`, true)));
  const more = h('button.button.fo-more', { type: 'button', text: 'Show older topics', hidden: !got.more, onclick: async () => {
    more.disabled = true;
    try { const next = await get(`/forum/list?${q}${String(q) ? '&' : ''}before=${got.more}`); know(next.people); rows.append(...next.topics.map(row).filter(Boolean)); got.more = next.more; more.hidden = !next.more; } catch (e) { toast(e.message); }
    more.disabled = false;
  } });
  fill(head, rows, more);
}
function foundRow(f) {
  if (hidden(f.pub)) return null;
  return h('li.fo-topic', faceButton(f.pub, 46), h('a.fo-go', { href: `forum.html?t=${f.topic}${f.answer ? '#' + f.id : ''}`, 'data-go': '' }, h('h3', { text: f.title }), h('p', { text: f.line })),
    h('p.fo-meta', h('span', { text: f.answer ? `${nameOf(people.get(f.pub))} answered` : nameOf(people.get(f.pub)) }), h('span', { text: areaOf(f.area)?.name || '' }), time(f.at)));
}
async function search(now) {
  const head = title(`“${at.q}”`); fill(head, waiting());
  const got = await get(`/forum/find?q=${encodeURIComponent(at.q)}`);
  if (!now()) return;
  know(got.people); const rows = got.found.map(foundRow).filter(Boolean);
  fill(head, rows.length ? h('ul.fo-list', ...rows) : empty('Nothing with those words', 'Try fewer words, or ask about it yourself.', link('Start a topic', 'forum.html?new', true)));
}
async function person(now) {
  const own = me()?.pub === at.p; fill(title(own ? 'What I’ve written' : 'What they’ve written'), waiting());
  const got = await get(`/forum/by?p=${at.p}`);
  if (!now()) return;
  know(got.people); const rows = got.found.map(foundRow).filter(Boolean), c = people.get(at.p);
  fill(title(own ? 'What I’ve written' : `What ${nameOf(c)} has written`), rows.length ? h('ul.fo-list', ...rows) : empty('Nothing here yet', own ? 'Your topics and answers will gather here.' : ''),
    own && rows.length ? h('p.fo-fine', h('button.fo-text', { type: 'button', text: 'Take down everything I’ve written', onclick: () => openSheet('Take down everything?', h('p', { text: 'Every topic and answer of yours loses its words and your name, for everyone. This can’t be undone. Answers other people wrote stay.' }), h('div.fo-row', h('button.button', { type: 'button', text: 'Take it all down', onclick: async (e) => { e.target.disabled = true; try { await post('/forum/forget'); sheet.close(); toast('Everything you wrote here is gone.'); whatsNew(); whoAmI(); show(); } catch (err) { e.target.disabled = false; toast(err.message); } } }), h('button.button.primary', { type: 'button', text: 'Keep it', onclick: () => sheet.close() }))) })) : null);
}
async function following(now) {
  const f = kept().follow, ids = Object.keys(f), head = title('Topics I follow');
  head.append(h('p.fo-lead', { text: 'The ones you started, answered or chose to follow. This list stays in your browser.' }));
  if (!ids.length) return fill(head, empty('You don’t follow anything yet', 'Open a topic and choose Follow.', link('See what people are talking about', 'forum.html', true)), bellNote());
  fill(head, waiting());
  const got = await get(`/forum/news?t=${ids.join(',')}`);
  if (!now()) return;
  const rows = got.topics.sort((a, b) => b.last - a.last).map((t) => h('li.fo-topic.bare' + (newer.has(t.id) ? '.fresh' : ''), h('a.fo-go', { href: `forum.html?t=${t.id}`, 'data-go': '' }, h('h3', { text: t.title })), h('p.fo-meta', h('span', { text: answers(t.replies) }), time(t.last), h('button.fo-text', { type: 'button', text: 'Stop following', onclick: () => { follow(t.id, '', false); newer.delete(t.id); show(); } }))));
  fill(head, rows.length ? h('ul.fo-list', ...rows) : empty('The topics you followed are gone', 'Whoever started them took them back.'), bellNote());
}
const bellNote = () => (me() ? h('p.fo-fine', 'Want to know when someone answers you? ', h('a', { href: 'hearth.html#bell', text: 'Let the Garden Bell ring for it' }), '.') : null);

// ---- a topic -------------------------------------------------------------------------------------------------------------------------
let listening = 0;
async function topic(now) {
  fill(back(), waiting());
  let t;
  const mePub = me()?.pub || '';
  try { t = await get(`/forum/topic/${at.t}${mePub ? `?me=${mePub}` : ''}`); }
  catch (e) {
    if (!now()) return;
    if (e.status === 410) return fill(back(), empty('This topic is resting', 'Several people were worried about it, so it’s out of sight until someone has looked.'));
    if (e.status === 404) { follow(at.t, '', false); return fill(back(), empty('This topic isn’t here any more', 'Whoever started it may have taken it back.', link('See everything', 'forum.html', true))); }
    throw e;
  }
  if (!now()) return;
  const id = t.id, a = areaOf(t.area), posts = new Map(), stream = h('ol.fo-answers', { 'aria-label': 'Answers' });
  document.title = `${t.title} · The Garden Forum`;
  know(t.people);
  if (follows(id)) { follow(id, t.title); newer.delete(id); paintOwn(); }
  const ctx = { t, posts, answer: (p) => box.to(p) };
  const box = t.locked && !mine.keeper ? null : answerBox(t, (p) => { add([p]); document.getElementById(p.id)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  if (!box) ctx.answer = null;
  function add(list) { for (const p of list) { if (posts.has(p.id)) continue; posts.set(p.id, p); if (p.pub && hidden(p.pub)) continue; stream.append(answer(p, ctx)); } tell(); }
  const many = h('h3.fo-many'), tell = () => { const n = [...posts.values()].filter((p) => !p.gone).length; many.textContent = more.hidden ? (n ? answers(n) : 'No answers yet') : answers(t.replies); };
  const more = h('button.button.fo-more', { type: 'button', text: 'Show more answers', hidden: !t.more, onclick: async () => { more.disabled = true; try { await next(); } catch (e) { toast(e.message); } more.disabled = false; } });
  async function next() { const r = await get(`/forum/topic/${id}?after=${t.upto}${mePub ? `&me=${mePub}` : ''}`); if (!now()) return; know(r.people); t.upto = r.upto; more.hidden = !r.more; add(r.answers); }
  const followB = h('button.button', { type: 'button' }), paintFollow = () => { const on = follows(id); followB.setAttribute('aria-pressed', String(on)); followB.replaceChildren(icon('follow'), on ? 'Following' : 'Follow'); };
  followB.onclick = () => { follow(id, t.title, !follows(id)); paintFollow(); };
  addEventListener('fo-follow', paintFollow); paintFollow();
  const head = t.gone ? null : h('div.fo-by', faceButton(t.pub, 52), h('div', nameButton(t.pub), h('p', time(t.at), t.post.edited ? ', changed since' : '')), menuButton(t.post, ctx, true));
  fill(back(a), h('article.fo-post', { id: 'top' }, h('h2', { tabindex: '-1' }, t.pinned ? icon('pin') : null, t.title), head,
    t.gone ? h('p.fo-gone', { text: 'Whoever started this took it back. The answers are still here.' }) : h('div.fo-words', ...words(t.post.body, t.pub)),
    h('div.fo-acts', t.gone ? null : reacts(t.post), h('div.fo-row', followB,
      h('button.button', { type: 'button', onclick: async () => { const how = await G.shareLink({ url: `${/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : 'https://gardenofmanyselves.com'}/forum.html?t=${id}`, text: t.title }); if (how === 'copied') toast('The link is copied.'); } }, icon('share'), 'Share'),
      h('button.button', { type: 'button', title: 'A live chat about this topic, open to anyone who reads it', onclick: () => talk(t) }, icon('fire'), 'Talk about it live')))),
    many, stream, more, box ? box.el : h('p.fo-gone', { text: 'This topic is closed to new answers.' }));
  add(t.answers); more.hidden = !t.more; tell();
  const hash = location.hash.slice(1); if (ID.test(hash)) { while (!posts.has(hash) && !more.hidden) await next().catch(() => { more.hidden = true; }); const el = document.getElementById(hash); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('lit'); } }
  // (while it's open in front of someone, new answers come in by themselves; after a quarter of an hour it stops asking)
  const since = Date.now();
  listening = setInterval(() => { if (!now() || Date.now() - since > 900e3) return clearInterval(listening); if (!document.hidden && more.hidden) next().then(() => { if (follows(id)) follow(id, t.title); }).catch(() => {}); }, 45e3);
}
const back = (a) => h('p.fo-back', h('a', { href: a ? `forum.html?area=${a.id}` : 'forum.html', 'data-go': '' }, icon('back'), a ? a.name : 'The forum'));
/** The live chat beside a topic: a circle of Garden Chat with the topic's own code, under its title. */
function talk(t) {
  try { const s = JSON.parse(localStorage.getItem('garden-chat-v1')) || {}; localStorage.setItem('garden-chat-v1', JSON.stringify({ ...s, names: { ...s.names, [`topic-${t.id}`]: t.title.slice(0, 40) } })); } catch {}
  location.href = `chat.html?circle=topic-${t.id}`;
}
function answer(p, ctx) {
  if (p.gone) return h('li.fo-answer.gone', { id: p.id }, h('p.fo-gone', { text: p.gone === 1 ? 'This answer is resting until someone has looked at it.' : 'This answer was taken back.' }));
  const to = p.re && ctx.posts.get(p.re);
  return h('li.fo-answer', { id: p.id }, faceButton(p.pub, 42), h('div.fo-said',
    h('div.fo-by', h('div', nameButton(p.pub), p.pub === ctx.t.pub ? h('i', { text: 'started this' }) : null, h('p', time(p.at), p.edited ? ', changed since' : '')), menuButton(p, ctx)),
    p.re ? h('a.fo-re', { href: '#' + p.re, onclick: (e) => { const el = document.getElementById(p.re); if (!el) return; e.preventDefault(); el.scrollIntoView({ block: 'center' }); el.classList.remove('lit'); void el.offsetWidth; el.classList.add('lit'); } }, icon('reply', 15), h('span', { text: to?.body ? `${nameOf(people.get(to.pub))}: ${to.body.replace(/\s+/g, ' ').slice(0, 90)}` : 'An earlier answer' })) : null,
    h('div.fo-words', ...words(p.body, p.pub)), h('div.fo-acts', reacts(p), ctx.answer ? h('button.fo-text', { type: 'button', onclick: () => ctx.answer(p) }, icon('reply', 17), 'Answer') : null)));
}
/** The reactions on a post, and the small face that opens the rest. */
function reacts(p) {
  const el = h('div.fo-reacts'); let open = false;
  const tap = async (e) => {
    if (!me()) return G.openJoin({ onDone: () => tap(e) });
    const on = !p.reacts[e]?.[1]; open = false;
    try { p.reacts = (await post('/forum/react', { id: p.id, e, on })).reacts; } catch (err) { toast(err.message); }
    paint();
  };
  const paint = () => el.replaceChildren(...REACTS.filter(([e]) => open || p.reacts[e]?.[0]).map(([e, glyph, label]) => h('button', { type: 'button', 'aria-pressed': String(!!p.reacts[e]?.[1]), 'aria-label': `${label}${p.reacts[e]?.[0] ? `, ${p.reacts[e][0]}` : ''}`, title: label, onclick: () => tap(e) }, glyph, p.reacts[e]?.[0] ? h('b', { text: String(p.reacts[e][0]) }) : null)),
    h('button.fo-react', { type: 'button', 'aria-label': open ? 'Close the reactions' : 'React', 'aria-expanded': String(open), onclick: () => { open = !open; paint(); el.lastElementChild.focus(); } }, icon(open ? 'x' : 'smile', 20)));
  paint();
  return el;
}

// ---- what can be done with a post: change it or take it back, report it, and the keepers' tools --------------------------------------
function menuButton(p, ctx, head = false) {
  return h('button.fo-dots', { type: 'button', 'aria-label': 'More', onclick: () => {
    const own = p.pub === me()?.pub, t = ctx.t, item = (text, fn) => h('button.button', { type: 'button', text, onclick: fn });
    const did = async (fn, text) => { try { await fn(); sheet.close(); toast(text); show(); } catch (e) { toast(e.message); } };
    const tend = (what, text, more = {}) => () => did(() => post('/forum/keep', { id: p.id, do: what, ...more }), text);
    openSheet(head ? 'This topic' : 'This answer', h('div.fo-stack',
      own && !t.locked ? item('Change the words', () => { sheet.close(); change(p, t, head); }) : null,
      own ? item('Take it back', () => openSheet('Take it back?', h('p', { text: head && t.replies ? 'Your words and name go, for everyone. The answers stay.' : 'Your words and name go, for everyone.' }), h('div.fo-row', h('button.button', { type: 'button', text: 'Take it back', onclick: async () => { try { await post('/forum/drop', { id: p.id }); sheet.close(); toast('Taken back.'); whatsNew(); if (head && !t.replies) { follow(t.id, '', false); go('forum.html', { replace: true }); } else show(); } catch (e) { toast(e.message); } } }), h('button.button.primary', { type: 'button', text: 'Keep it', onclick: () => sheet.close() })))) : null,
      !own ? item('Report it', () => (me() ? report(p) : (sheet.close(), G.openJoin({ onDone: () => report(p) })))) : null,
      !own && me() ? item(`Hide what ${nameOf(people.get(p.pub))} writes`, () => { G.mute(p.pub, true, nameOf(people.get(p.pub))); sheet.close(); toast('Hidden for you. You can undo this from your own page.'); if (head) go('forum.html'); else show(); }) : null),
    mine.keeper ? h('div.fo-stack.keeper', h('h3', { text: 'Looking after the forum' }),
      head ? [item(t.pinned ? 'Take it off the top' : 'Keep it at the top', tend(t.pinned ? 'unpin' : 'pin', 'Done.')), item(t.locked ? 'Open it to answers' : 'Close it to answers', tend(t.locked ? 'open' : 'close', 'Done.')),
        h('label.fo-field', h('span', { text: 'Move it to' }), h('select', { onchange: (e) => tend('move', 'Moved.', { area: e.target.value })() }, ...AREAS.map((a) => h('option', { value: a.id, text: a.name, selected: a.id === t.area }))))] : null,
      !own ? item('Remove it for good', () => sure(p)) : null) : null);
  } }, icon('more'));
}
const sure = (p) => openSheet('Remove it for good?', h('p', { text: 'Its words go, for everyone. This can’t be undone.' }), h('div.fo-row', h('button.button', { type: 'button', text: 'Remove it', onclick: async () => { try { await post('/forum/keep', { id: p.id, do: 'remove' }); sheet.close(); toast('Removed.'); whoAmI(); if (p.title && at.t) go('forum.html', { replace: true }); else show(); } catch (e) { toast(e.message); } } }), h('button.button.primary', { type: 'button', text: 'Leave it', onclick: () => sheet.close() })));
function report(p) {
  openSheet('What’s wrong with it?', h('p', { text: 'Only the people who look after the forum see reports, and they don’t see who sent them. If three people report something, it’s put out of sight until someone has looked.' }),
    h('div.fo-stack', ...WHYS.map(([why, text]) => h('button.button', { type: 'button', text, onclick: async () => { try { await post('/forum/report', { id: p.id, why }); openSheet('Thank you', h('p', { text: 'Your report is in. If you’d rather not see this person here, you can hide what they write.' }), h('div.fo-row', h('button.button', { type: 'button', text: 'Hide what they write', onclick: () => { G.mute(p.pub, true, nameOf(people.get(p.pub))); sheet.close(); show(); } }), h('button.button.primary', { type: 'button', text: 'Done', onclick: () => { sheet.close(); show(); } }))); } catch (e) { toast(e.message); } } }))),
    h('p.fo-fine', 'If you or someone else is in danger, call your local emergency number. ', h('a', { href: 'explore.html#support', text: 'Where to find help' })));
}
function change(p, t, head) {
  const ti = h('input', { type: 'text', value: t.title, maxlength: MAX.title }), te = h('textarea', { rows: 9, maxlength: head ? MAX.body : MAX.reply }); te.value = p.body;
  openSheet('Change the words', h('form.fo-form', { onsubmit: async (e) => { e.preventDefault(); const b = e.submitter; b.disabled = true; try { await post('/forum/edit', { id: p.id, title: ti.value, body: te.value }); sheet.close(); show(); } catch (err) { b.disabled = false; toast(err.message); } } },
    head ? h('label.fo-field', h('span', { text: 'Title' }), ti) : null, h('label.fo-field', h('span', { text: 'Words' }), te), h('div.fo-row', h('button.button.primary', { type: 'submit', text: 'Save' }), h('button.button', { type: 'button', text: 'Leave it as it was', onclick: () => sheet.close() }))));
}

// ---- writing ----------------------------------------------------------------------------------------------------------------------------
/** Runs fn once someone has joined and has agreed to how we talk here (asked once, before the first thing they write). */
function ready(fn) {
  if (!me()) return G.openJoin({ onDone: async () => { await whoAmI(); ready(fn); } });
  if (mine.agreed) return fn();
  const ok = h('input', { type: 'checkbox', required: true });
  openSheet('Before you write', rules(), h('form.fo-form', { onsubmit: (e) => { e.preventDefault(); sheet.close(); fn(); } },
    h('label.fo-tick', ok, h('span', { text: 'I’m 18 or over, and I’ll talk to people this way.' })), h('button.button.primary', { type: 'submit', text: 'Post it' })));
}
const rules = () => h('ul.fo-rule', ...RULES.map(([b, t]) => h('li', h('b', { text: b }), ' ' + t)));
const signedCard = () => ({ card: G.publicCard(), pic: G.photo() || '', agree: true });
const grow = (te) => { te.style.height = 'auto'; te.style.height = `${Math.min(te.scrollHeight + 2, innerHeight * 0.6)}px`; };
const asYou = () => { const p = me(); return p ? h('p.fo-as', face(p.pub, 30), `As ${nameOf(G.publicCard())}`) : h('p.fo-as', { text: 'You’ll be asked for a name. No email, no password.' }); };

function compose() {
  const d = draft('new'); let area = at.into || d.area || '', id = newId();
  const ti = h('input', { type: 'text', maxlength: MAX.title, required: true, minlength: 3, autocomplete: 'off' }), te = h('textarea', { rows: 8, maxlength: MAX.body, required: true }), say = h('p.fo-note', { role: 'status' });
  ti.value = d.title || ''; te.value = d.body || '';
  const save = () => setDraft('new', { title: ti.value, body: te.value, area: ti.value || te.value ? area : '' }), hint = () => { const a = areaOf(area); ti.placeholder = a?.title || ''; te.placeholder = a?.body || ''; };
  const pick = h('fieldset.fo-pick', h('legend', { text: 'Where does it belong?' }), ...AREAS.map((a) => h('label', h('input', { type: 'radio', name: 'area', value: a.id, required: true, checked: a.id === area, onchange: () => { area = a.id; hint(); save(); } }), h('img', { src: a.img, alt: '' }), h('span', { text: a.name }))));
  ti.oninput = save; te.oninput = () => { save(); grow(te); }; hint();
  const send = h('button.button.primary', { type: 'submit', text: 'Post it' });
  fill(back(), title('Start a topic'), h('form.fo-form.fo-card', { onsubmit: (e) => { e.preventDefault(); ready(async () => {
    send.disabled = true; say.textContent = '';
    try { const r = await post('/forum/post', { id, area, title: ti.value, body: te.value, ...signedCard() }); mine.agreed = true; setDraft('new', null); follow(r.id, ti.value); whatsNew(); go(`forum.html?t=${r.id}`, { replace: true }); }
    catch (err) { send.disabled = false; say.textContent = err.message; if (err.why === 'words') id = newId(); }
  }); } }, pick, h('label.fo-field', h('span', { text: 'Title' }), ti), h('label.fo-field', h('span', { text: 'Your words' }), te), h('p.fo-fine', { text: 'Anyone can read this, whether or not they’ve joined. You can change it or take it back later.' }), h('div.fo-send', asYou(), send), say));
  grow(te); if (area) ti.focus({ preventScroll: true });
}
function answerBox(t, done) {
  const d = draft(t.id), te = h('textarea', { rows: 3, maxlength: MAX.reply, required: true, placeholder: 'Write an answer', 'aria-label': 'Your answer' }), re = h('div.fo-to', { hidden: true }), say = h('p.fo-note', { role: 'status' }), send = h('button.button.primary', { type: 'submit', text: 'Answer' });
  let to = null, id = newId(); te.value = d.body || '';
  te.oninput = () => { setDraft(t.id, { body: te.value }); grow(te); };
  te.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); el.requestSubmit(); } };
  const aim = (p) => { to = p; re.hidden = !p; re.replaceChildren(...(p ? [icon('reply', 16), h('span', { text: `To ${nameOf(people.get(p.pub))}: ${p.body.replace(/\s+/g, ' ').slice(0, 80)}` }), h('button', { type: 'button', 'aria-label': 'Answer the topic instead', onclick: () => aim(null) }, icon('x', 16))] : [])); };
  const as = h('div', asYou());
  const el = h('form.fo-form.fo-card.fo-answerbox', { onsubmit: (e) => { e.preventDefault(); ready(async () => {
    send.disabled = true; say.textContent = '';
    const body = te.value;
    try {
      const r = await post('/forum/reply', { id, topic: t.id, re: to?.id || '', body, ...signedCard() }), p = me();
      mine.agreed = true; people.set(p.pub, G.publicCard()); setDraft(t.id, null); te.value = ''; grow(te); follow(t.id, t.title); dispatchEvent(new Event('fo-follow')); as.replaceChildren(asYou());
      done({ id: r.id, body: body.trim(), pub: p.pub, at: Date.now(), re: to?.id, reacts: {} }); aim(null); id = newId();
    } catch (err) { say.textContent = err.message; }
    send.disabled = false;
  }); } }, re, te, h('div.fo-send', as, send), say);
  return { el, to: (p) => { aim(p); te.focus(); el.scrollIntoView({ block: 'center' }); } };
}

// ---- the keepers' desk --------------------------------------------------------------------------------------------------------------------
async function desk(now) {
  const head = [title('Looking after the forum'), h('p.fo-fine', 'Only the forum is here. ', h('a', { href: BOARD + '/#/garden', text: 'The team’s board' }), ' has the chats too, and a record of what was done.')], p = me();
  if (!p) return fill(head, empty('This page is for the people who look after the forum', 'Join first, then open it again.', h('button.button.primary', { type: 'button', text: 'Join the Garden', onclick: () => G.openJoin({ onDone: async () => { await whoAmI(); show(); } }) })));
  fill(head, waiting());
  let d; try { d = await post('/forum/desk'); } catch (e) {
    if (!now()) return;
    if (e.status !== 403) throw e;
    return fill(head, empty('You don’t look after the forum yet', 'Moderators are made on the team’s board. If you’re on the team, open it, go to The Garden and tie your Garden profile. Then this page opens for you here.', h('a.button.primary', { href: BOARD, text: 'Open the team’s board' })));
  }
  if (!now()) return;
  know(d.people); mine.waiting = d.reports.length; paintOwn();
  for (const r of d.resting) if (!people.has(r.pub)) people.set(r.pub, r.card);
  const did = (data, text) => async (e) => { e.target.disabled = true; try { await post('/forum/keep', data); toast(text); show(); } catch (err) { e.target.disabled = false; toast(err.message); } };
  const rows = d.reports.map((r) => h('li.fo-report', h('div.fo-by', faceButton(r.pub, 42), h('div', nameButton(r.pub), h('p', time(r.at))), h('span.fo-flag' + (r.resting ? '.on' : ''), { text: r.resting ? 'Out of sight' : 'Still showing' })),
    r.title ? h('h3', { text: r.title }) : null, h('div.fo-words', { text: r.body }), h('p.fo-meta', h('span', { text: `${r.people === 1 ? 'One person' : `${r.people} people`}: ${r.whys.map((w) => WHY[w].toLowerCase()).join(', ')}` }), r.resting && !r.title ? null : h('a', { href: `forum.html?t=${r.topic}#${r.id}`, 'data-go': '', text: 'Open the topic' })),
    h('div.fo-row', h('button.button.primary', { type: 'button', text: r.resting ? 'It’s fine, put it back' : 'It’s fine, leave it', onclick: did({ id: r.id, do: 'back' }, 'It stays.') }), h('button.button', { type: 'button', text: 'Remove it', onclick: () => sure(r) }),
      h('label.fo-field.small', h('span', { text: 'Ask them to rest' }), h('select', { onchange: (e) => did({ pub: r.pub, do: 'rest', days: +e.target.value }, 'They’re resting. They can still read.')(e) }, h('option', { value: '', text: 'Choose how long' }), ...[[1, 'A day'], [7, 'A week'], [30, 'A month'], [3650, 'For good']].map(([v, text]) => h('option', { value: v, text })))))));
  fill(head, rows.length ? h('ul.fo-list.desk', ...rows) : empty('Nothing waits for you', 'When someone reports a post, it shows here.'),
    d.resting.length ? h('section.fo-resting', h('h3', { text: 'Resting' }), h('ul', ...d.resting.map((r) => h('li', face(r.pub, 30), h('span', { text: `${nameOf(r.card)}, until ${new Date(r.until).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}` }), h('button.fo-text', { type: 'button', text: 'Let them write again', onclick: did({ pub: r.pub, do: 'wake' }, 'They can write again.') }))))) : null);
}

// ---- start -----------------------------------------------------------------------------------------------------------------------------------
$('fo-rules-body').append(rules(), h('p.fo-fine', { text: 'What you post shows your picture, name, colour and the line about you. Your journals and Atlas never leave this browser.' }));
$('fo-find').onsubmit = (e) => { e.preventDefault(); const q = $('fo-q').value.trim(); go(q ? `forum.html?q=${encodeURIComponent(q)}` : 'forum.html'); $('fo-q').blur(); };
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile') { paintOwn(); } });
whoAmI(); show(); whatsNew();
