// Garden Chat (chat.html): a small fireside room, laid out like a messenger. Rooms and the people here are on the left, the
// conversation on the right (one at a time on a phone). Messages group by who wrote them, carry their time inside the
// bubble, and can be answered with a reply or a reaction; the header says who is writing. It uses the same rooms as
// walking together (world/src/together/net.js, the server in server/), in a place called "chat" whose room keeps its last
// few messages. Everything shown from others is set as text; their faces come from their picture, their card and their key.
import { ROOMS } from './world/src/together/config.js';
import { connect, roomsAddress } from './world/src/together/net.js';

const G = window.GardenProfile, C = () => window.GardenCharacter;
const $ = (id) => document.getElementById(id);
const PLACE = 'chat', SETTINGS = 'garden-chat-v1', CIRCLE = /^[a-z0-9-]{3,40}$/, MID = /^[a-z0-9]{6,12}$/, MAX = 200;
const GESTURES = [['wave', 'Wave', '👋'], ['heart', 'Love', '♡'], ['namaste', 'Namaste', '🙏'], ['joy', 'Cheer', '✦'], ['clap', 'Clap', '👏'], ['bow', 'Bow', '🙇']];
const DOING = { wave: 'waves', heart: 'sends a little love', namaste: 'bows, palms together', joy: 'cheers', clap: 'claps', bow: 'bows' };
const YOU = { wave: 'You wave', heart: 'You send a little love', namaste: 'You bow, palms together', joy: 'You cheer', clap: 'You clap', bow: 'You bow' };
const GLYPH = Object.fromEntries(GESTURES.map(([id, , g]) => [id, g]));
// (the reactions the room passes on: server/src/index.js REACTS)
const REACTS = [['love', '💛', 'Love'], ['laugh', '😂', 'Funny'], ['wow', '😮', 'Wow'], ['thanks', '🙏', 'Thank you'], ['grow', '🌱', 'Growing'], ['glow', '✨', 'Lovely']];
const EMOJI = '😊 😂 🥰 😍 😌 🤗 😮 😢 🙏 👏 👋 🤍 💛 💚 💜 ✨ 🌿 🌱 🌸 🌻 🍄 🌙 ☀️ 🔥 🕯️ 🦉 🦊 🦋 🐌 🐉 🍵 🎶'.split(' ');
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\s*){1,3}$/u;

const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
};
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((x) => x != null && x !== false));
const readSettings = () => { try { return JSON.parse(localStorage.getItem(SETTINGS)) || {}; } catch { return {}; } };
const writeSettings = (s) => { try { localStorage.setItem(SETTINGS, JSON.stringify({ ...readSettings(), ...s })); } catch {} };
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const nameOf = (card) => card?.name || card?.id || 'Someone';
const colorOf = (card) => (/^#[0-9a-f]{6}$/i.test(card?.color || '') ? card.color : null);
const tint = (card) => (colorOf(card) ? `color:${colorOf(card)}` : null);
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

// ---- icons (drawn here, in the app's quiet line style) ----------------------------------------------------------------------
const SMILE = '<path d="M8.6 14.2c.9 1.3 2 1.9 3.4 1.9s2.5-.6 3.4-1.9"/><path d="M9 9.6h.01M15 9.6h.01" stroke-width="2.6"/>';
const ICON = {
  send: '<path d="M4.6 4.7 20 12 4.6 19.3l2.5-7.3z"/><path d="M7.1 12H20"/>',
  smile: '<circle cx="12" cy="12" r="9"/>' + SMILE,
  react: '<path d="M20.7 12.6A8.8 8.8 0 1 1 12.6 3.3"/>' + SMILE + '<path d="M18.8 2.8v5.4M16.1 5.5h5.4"/>',
  sparkle: '<path d="M11 3.5c.5 4 2.3 6 6.5 6.5-4.2.5-6 2.5-6.5 6.5-.5-4-2.3-6-6.5-6.5 4.2-.5 6-2.5 6.5-6.5z"/><path d="M18.5 15c.2 1.7.9 2.5 2.5 2.7-1.6.2-2.3 1-2.5 2.7-.2-1.7-.9-2.5-2.5-2.7 1.6-.2 2.3-1 2.5-2.7z"/>',
  invite: '<circle cx="9.5" cy="8" r="3.6"/><path d="M3 19.5c.4-3.4 3-5.5 6.5-5.5s6.1 2.1 6.5 5.5"/><path d="M18.5 7.5v6M15.5 10.5h6"/>',
  out: '<path d="M14 4h3.5A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  people: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19c.4-3 2.8-5 6-5s5.6 2 6 5"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.5 14.3c2 .6 3.3 2.3 3.5 4.7"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  reply: '<path d="M9.5 14.5 4.5 9.5l5-5"/><path d="M4.5 9.5H14a5.5 5.5 0 0 1 5.5 5.5v4"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  edit: '<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/><path d="M13.5 6.5l4 4"/>',
  more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
};
function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.innerHTML = ICON[name];
  return s;
}
for (const [id, name, size] of [['gc-list-back', 'back'], ['gc-new', 'plus'], ['gc-list-open', 'people'], ['gc-invite', 'invite'], ['gc-leave', 'out'], ['gc-emoji-btn', 'smile'], ['gc-gesture-btn', 'sparkle'], ['gc-send', 'send', 17], ['gc-jump', 'down', 15]]) $(id).prepend(icon(name, size));
document.querySelector('.gc-find-icon').append(icon('search', 16));

// ---- faces: their photo, the garden friend they wear, their portrait, their initial, or the seal their key makes -------
const pics = new Map(), cards = new Map(); // public key -> picture (from the room), and the latest card seen
function face(card, pub, size = 30) {
  const mine = pub && pub === G.profile()?.pub;
  if (pub && card) cards.set(pub, card);
  const el = G.avatar({ card: card || {}, pub, photo: mine ? G.photo() : pics.get(pub) || '', size, className: 'gc-av' });
  if (pub) el.dataset.face = pub;
  const art = card?.familiar?.kind && !card.pic && C()?.familiarArt?.(card.familiar.kind, '');
  if (art) el.append(h('img.gc-fam', { src: art, alt: '', loading: 'lazy' }));
  return el;
}
/** Someone's picture arrived or changed: every face of theirs on the page is drawn again. */
function repaintFaces(pub) {
  for (const old of document.querySelectorAll(`[data-face="${CSS.escape(pub)}"]`)) old.replaceWith(face(cards.get(pub), pub, parseInt(old.style.getPropertyValue('--s')) || 30));
}

// ---- AI familiars: someone's agent, kept by them, always marked as AI --------------------------------------------------------
let famSeen = false;
const aiOf = (card) => (card?.ai && typeof card.ai === 'object' ? card.ai : null);
function keeperOf(ai) {
  if (ai.keeper && ai.keeper === G.profile()?.pub) return null;
  for (const x of people.values()) if (x.pub === ai.keeper) return nameOf(x.card);
  return String(ai.name || '').slice(0, 38) || 'someone';
}
function aiBadge(card) {
  const ai = aiOf(card);
  if (!ai) return null;
  famSeen = true; $('gc-fam-switch').hidden = false;
  const keeper = keeperOf(ai), agent = String(ai.agent || '').slice(0, 20);
  return h('span.gc-ai', { title: `An AI familiar${agent ? ` (${agent})` : ''}, kept by ${keeper || 'you'}`, text: keeper ? `✦ AI · familiar of ${keeper}` : '✦ AI · your familiar' });
}
function paintFamSwitch() {
  const hide = !!readSettings().hideFams;
  $('gc-hide-fams').checked = hide;
  $('gc-shell').classList.toggle('no-fams', hide);
}
$('gc-hide-fams').onchange = (e) => { writeSettings({ hideFams: e.target.checked }); paintFamSwitch(); paintStatus(); toast(e.target.checked ? 'AI familiars are hidden. Untick the box to see them again.' : 'AI familiars show again.'); };

// ---- where we are ---------------------------------------------------------------------------------------------------------
const base = roomsAddress(ROOMS);
let circle = new URLSearchParams(location.search).get('circle') || '';
if (!CIRCLE.test(circle)) circle = '';
let line = null, unread = 0;
const people = new Map(); // s -> { pub, card }
const title = document.title;

function paintGate() {
  const p = G?.profile();
  const body = $('gc-gate-body');
  closePops();
  $('gc-gate').hidden = false; $('gc-shell').hidden = true; $('gc-foot').hidden = false;
  state('off', 'Not in the room yet');
  if (!G) { fill(body, h('p', { text: 'The chat couldn’t load here. Try reloading the page.' })); return; }
  if (!base) { fill(body, h('p', { text: 'Garden Chat opens soon.' })); return; }
  if (!p) {
    const form = G.joinForm({ submitText: 'Step into the chat', onDone: stepIn });
    fill(body,
      h('p', { text: 'Make your place by the fire: a picture, a name and a colour. No email, no password.' }),
      circle ? h('p.gc-fine', { text: `You’re joining the private circle “${circle}”.` }) : null,
      form);
    return;
  }
  const card = G.publicCard();
  fill(body,
    h('p', { text: 'This is how the others will see you.' }),
    h('div.gc-preview', face(card, p.pub, 64), h('div', h('b', { text: nameOf(card), style: tint(card) }), card.about ? h('small.gc-about', { text: card.about }) : null, h('small', { text: [card.pronouns, card.familiar?.name ? `with ${card.familiar.name}` : ''].filter(Boolean).join(' · ') }))),
    h('div.gc-row', h('button.button.primary', { type: 'button', text: 'Step into the chat', onclick: stepIn }), h('button.button', { type: 'button', text: 'Edit my profile', onclick: () => G.openJoin({ onDone: paintGate }) })),
    h('p.gc-fine', { text: circle ? `You’re joining the private circle “${circle}”.` : 'You’re joining the open fireside. Anyone in the Garden can come in.' }));
}

function state(s, text) { const el = $('gc-state'); el.dataset.state = s; el.lastElementChild.textContent = text; }
const here = () => people.size + (line?.you ? 1 : 0);
const countText = () => (here() === 1 ? 'Just you, for now' : `${here()} by the fire`);
function paintCount() {
  $('gc-count').textContent = line?.you ? String(here()) : '';
  $('gc-list-count').textContent = line?.you && here() > 1 ? String(here()) : '';
  paintRooms();
  paintStatus();
}
function paintRoom() {
  $('gc-room-name').textContent = circle ? `Circle · ${circle}` : 'The open fireside';
  const rf = $('gc-room-face');
  rf.classList.toggle('circle', !!circle); fill(rf, circle ? icon('lock', 17) : null);
  $('gc-text').placeholder = circle ? 'Message the circle' : 'Message the fireside';
  paintRooms();
}

// ---- rooms: the open fireside and the private circles you've been in ---------------------------------------------------
const circles = () => (readSettings().circles || []).filter((c) => CIRCLE.test(c)).slice(0, 8);
const remember = (code) => { if (code) writeSettings({ circles: [code, ...circles().filter((c) => c !== code)].slice(0, 8) }); };
function paintRooms() {
  const row = (code) => {
    const now = code === circle, live = now && line?.you;
    const li = h('li', h('button.gc-row', { type: 'button', 'aria-current': now ? 'true' : null, onclick: () => { setCircle(code); pane('convo'); } },
      h('span.gc-room-face' + (code ? '.circle' : ''), { 'aria-hidden': 'true' }, code ? icon('lock', 16) : null),
      h('span.gc-row-main', h('b', { text: code || 'The open fireside' }), h('span', { text: live ? countText() : code ? 'Private circle' : 'Anyone in the Garden' }))));
    if (code) li.append(h('button.gc-forget', { type: 'button', 'aria-label': `Forget the circle ${code}`, title: 'Forget this circle (its link still works)', onclick: (e) => { e.stopPropagation(); forget(code); } }, icon('x', 14)));
    return li;
  };
  fill($('gc-rooms'), row(''), circles().map(row));
}
function forget(code) {
  writeSettings({ circles: circles().filter((c) => c !== code) });
  if (code === circle) setCircle(''); else paintRooms();
  toast(`Forgot “${code}”. Its link or code still brings you back.`);
}

// ---- who is here ----------------------------------------------------------------------------------------------------------
function paintPeople() {
  const mine = G.profile(), myCard = G.publicCard();
  const row = (s, pub, card, me) => {
    const muted = !me && mine.muted.includes(pub), label = card.name ? `${card.name} · ${card.id}` : card.id;
    const li = h('li.gc-person' + (me ? '.me' : '') + (muted ? '.muted' : '') + (aiOf(card) ? '.ai' : ''), { 'data-s': s, title: card.about || null },
      face(card, pub, 40),
      h('div.gc-who', h('b', { text: me ? `${nameOf(card)} (you)` : nameOf(card), style: tint(card) }), aiBadge(card),
        h('span.gc-who-about', { text: [muted ? 'muted' : '', card.about || [card.pronouns, card.familiar?.name ? `with ${card.familiar.name}` : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' · ') })));
    if (me) li.append(h('button.gc-more', { type: 'button', 'aria-label': 'Edit my profile', title: 'Edit my profile', onclick: (e) => { e.stopPropagation(); G.openJoin({ onDone: refresh }); } }, icon('edit', 16)));
    if (!me) {
      const more = h('button.gc-more', { type: 'button', 'aria-label': `Options for ${nameOf(card)}`, 'aria-expanded': 'false' }, icon('more', 18));
      more.onclick = (e) => {
        e.stopPropagation();
        const open = li.querySelector('.gc-menu');
        closePops();
        if (open) return;
        more.setAttribute('aria-expanded', 'true');
        const block = h('button.warn', { type: 'button', text: 'Block' });
        block.onclick = () => {
          if (block.dataset.sure !== '1') { block.dataset.sure = '1'; block.textContent = 'Block them? Tap again'; return; }
          G.block(pub, true, label); line?.send({ t: 'block', pub });
          people.delete(s); document.querySelectorAll(`.gc-msg[data-pub="${CSS.escape(pub)}"]`).forEach((m) => m.remove());
          sys(`You blocked ${nameOf(card)}. Neither of you will see the other.`); paintPeople(); paintCount();
        };
        li.append(h('div.gc-menu', { role: 'menu' },
          h('button', { type: 'button', text: muted ? 'Unmute' : 'Mute', onclick: () => { G.mute(pub, !muted, label); paintPeople(); } }), block));
        block.focus?.();
      };
      li.append(more);
    }
    return li;
  };
  const others = [...people.entries()].filter(([, x]) => !mine.blocked.includes(x.pub)).sort((a, b) => nameOf(a[1].card).localeCompare(nameOf(b[1].card)));
  fill($('gc-people'), line?.you ? row(line.you, mine.pub, myCard, true) : null, others.map(([s, x]) => row(s, x.pub, x.card, false)));
}
function nameByPub(pub) {
  if (pub === G.profile()?.pub) return 'You';
  for (const x of people.values()) if (x.pub === pub) return nameOf(x.card);
  return nameOf(cards.get(pub));
}

// ---- who is writing -----------------------------------------------------------------------------------------------------
const writers = new Map(); // s -> when they last said they were writing
function heard(s) { writers.set(s, Date.now()); paintStatus(); setTimeout(paintStatus, 4700); }
function paintStatus() {
  if (!line?.open) return;
  const now = Date.now(), mine = G.profile(), hide = readSettings().hideFams, names = [];
  for (const [s, t] of writers) {
    const x = people.get(s);
    if (!x || now - t > 4500) writers.delete(s);
    else if (!mine.muted.includes(x.pub) && !(hide && aiOf(x.card))) names.push(nameOf(x.card));
  }
  if (names.length) state('writing', names.length === 1 ? `${names[0]} is writing…` : names.length === 2 ? `${names[0]} and ${names[1]} are writing…` : 'Several people are writing…');
  else state('open', countText());
}

// ---- the messages ---------------------------------------------------------------------------------------------------------
const log = $('gc-log');
const msgs = new Map(); // id -> { id, pub, card, text, at, mine, el, react: Map(reaction -> Set(public key)) }
let lastMsg = null, lastDay = '', bulk = false; // (bulk: while the room's last messages are laid out at once)
const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 90;
function put(el, mine) {
  const stick = bulk || mine || nearBottom();
  log.append(el);
  while (log.children.length > 200) { const old = log.firstElementChild; if (old.dataset.id) msgs.delete(old.dataset.id); old.remove(); }
  if (stick) { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; } else $('gc-jump').hidden = false;
  if (document.hidden && !mine && !bulk) { unread++; document.title = `(${unread}) ${title}`; }
}
function sys(text, kind = '', glyph = '') {
  lastMsg = null;
  put(h('li.gc-sys' + (kind ? '.' + kind : ''), h('span', glyph ? h('i.gc-glyph', { text: glyph, 'aria-hidden': 'true' }) : null, text)), false);
}
function dayLine(at) {
  const d = new Date(at).toDateString(), today = new Date().toDateString();
  if (d === lastDay) return;
  const first = !lastDay;
  lastDay = d;
  if (first && d === today) return;
  sys(d === today ? 'Today' : d === new Date(Date.now() - 864e5).toDateString() ? 'Yesterday' : new Date(at).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }), 'divider');
}
function quoteOf(re) {
  const q = msgs.get(re);
  return h('button.gc-quote', { type: 'button', style: q && colorOf(q.card) && !q.mine ? `--qc:${colorOf(q.card)}` : null, 'aria-label': q ? `Reply to ${q.mine ? 'you' : nameOf(q.card)}: ${q.text}. Show it` : 'Reply to an earlier message', onclick: (e) => { e.stopPropagation(); jumpTo(re); } },
    h('b', { text: q ? (q.mine ? 'You' : nameOf(q.card)) : 'Earlier message' }), h('span', { text: q ? q.text : 'No longer by the fire' }));
}
function message({ id, pub, card, text, at, mine, past, re, react }) {
  dayLine(at);
  const cont = !!lastMsg && lastMsg.pub === pub && at - lastMsg.at < 4 * 60e3;
  const big = !re && EMOJI_ONLY.test(text.trim());
  const bubble = h('div.gc-bubble' + (big ? '.big' : ''),
    re ? quoteOf(re) : null,
    h('span.gc-text', { text }), h('span.gc-pad', { 'aria-hidden': 'true' }),
    h('time.gc-t', { datetime: new Date(at).toISOString(), text: clock(at) }));
  const el = h('li.gc-msg' + (mine ? '.mine' : '.theirs') + (cont ? '.cont' : '.first') + (past ? '.past' : '') + (aiOf(card) ? '.ai' : ''), { 'data-pub': pub, 'data-id': id || null },
    mine ? null : h('span.gc-face', cont ? null : face(card, pub, 30)),
    h('div.gc-body',
      !mine && !cont ? h('div.gc-name', h('b', { text: nameOf(card), style: tint(card) }), aiBadge(card)) : null,
      bubble, h('div.gc-reacts', { hidden: true })),
    id ? h('button.gc-act', { type: 'button', 'aria-label': 'React, reply or copy', title: 'React, reply or copy', onclick: (e) => { e.stopPropagation(); openMenu(id); } }, icon('react', 17)) : null);
  if (!mine && !cont) cards.set(pub, card);
  lastMsg = { pub, at };
  if (id) {
    const m = { id, pub, card, text, at, mine, el, react: new Map() };
    const me = G.profile();
    for (const [e, who] of Object.entries(react || {})) if (REACTS.some(([k]) => k === e) && Array.isArray(who)) m.react.set(e, new Set(who.filter((p) => !me.blocked.includes(p))));
    msgs.set(id, m);
    paintReacts(m, true);
    hold(bubble, id);
  }
  put(el, mine);
}
function paintReacts(m, quiet) {
  const box = m.el.querySelector('.gc-reacts'), me = G.profile()?.pub, stick = !quiet && nearBottom();
  const chips = REACTS.filter(([e]) => m.react.get(e)?.size).map(([e, glyph, label]) => {
    const who = m.react.get(e), on = who.has(me);
    return h('button.gc-chip' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false', title: `${label}: ${[...who].map(nameByPub).join(', ')}`, 'aria-label': `${label}, ${who.size}`, onclick: (ev) => { ev.stopPropagation(); react(m.id, e); } },
      h('span', { text: glyph, 'aria-hidden': 'true' }), who.size > 1 ? h('small', { text: String(who.size) }) : null);
  });
  fill(box, chips); box.hidden = !chips.length;
  if (stick) log.scrollTop = log.scrollHeight;
}
function react(id, e) {
  const m = msgs.get(id), me = G.profile()?.pub;
  if (!m || !me) return;
  const who = m.react.get(e) || new Set(), on = !who.has(me);
  if (!line?.send({ t: 'r', id, e, on })) { toast('Not connected just now.'); return; }
  if (on) who.add(me); else who.delete(me);
  m.react.set(e, who); paintReacts(m);
}
function jumpTo(id) {
  const m = msgs.get(id);
  if (!m) { toast('That message is no longer by the fire.'); return; }
  m.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  m.el.classList.add('flash'); setTimeout(() => m.el.classList.remove('flash'), 1400);
}
$('gc-jump').onclick = () => { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; };
log.addEventListener('scroll', () => { if (nearBottom()) $('gc-jump').hidden = true; }, { passive: true });
for (const ev of ['wheel', 'touchmove']) log.addEventListener(ev, () => { if (!menu.hidden) closePops(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; document.title = title; } });

// ---- a message's menu: react, reply, copy (the button beside it, a right click, or a long press on a phone) --------------
const menu = $('gc-msgmenu');
function openMenu(id) {
  const m = msgs.get(id);
  if (!m) return;
  closePops();
  const me = G.profile()?.pub;
  fill(menu,
    h('div.gc-reactbar', { role: 'group', 'aria-label': 'React' }, REACTS.map(([e, glyph, label]) =>
      h('button' + (m.react.get(e)?.has(me) ? '.on' : ''), { type: 'button', title: label, 'aria-label': label, onclick: () => { react(id, e); closePops(); } }, h('span', { text: glyph, 'aria-hidden': 'true' })))),
    h('button.gc-menu-item', { type: 'button', role: 'menuitem', onclick: () => { closePops(); startReply(id); } }, icon('reply', 17), h('span', { text: 'Reply' })),
    h('button.gc-menu-item', { type: 'button', role: 'menuitem', onclick: async () => { closePops(); try { await navigator.clipboard.writeText(m.text); toast('Copied'); } catch { toast('Couldn’t copy here.'); } } }, icon('copy', 17), h('span', { text: 'Copy text' })));
  menu.hidden = false;
  m.el.classList.add('held');
  const r = m.el.querySelector('.gc-bubble').getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
  const top = r.top - mh - 8 > log.getBoundingClientRect().top ? r.top - mh - 8 : Math.min(innerHeight - mh - 8, r.bottom + 8);
  menu.style.top = `${Math.max(8, top)}px`;
  menu.style.left = `${Math.max(8, Math.min(innerWidth - mw - 8, m.mine ? r.right - mw : r.left))}px`;
  menu.querySelector('button')?.focus({ preventScroll: true });
}
function hold(el, id) {
  let timer = 0, x = 0, y = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; x = e.clientX; y = e.clientY; cancel(); timer = setTimeout(() => { timer = 0; navigator.vibrate?.(8); openMenu(id); }, 450); });
  el.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - x, e.clientY - y) > 10) cancel(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, cancel);
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); cancel(); openMenu(id); });
}

// ---- replying -------------------------------------------------------------------------------------------------------------
let replyTo = null;
function startReply(id) {
  const m = msgs.get(id);
  if (!m) return;
  replyTo = id;
  const bar = $('gc-replying');
  fill(bar, icon('reply', 16),
    h('div.gc-replying-q', { style: colorOf(m.card) && !m.mine ? `--qc:${colorOf(m.card)}` : null }, h('b', { text: m.mine ? 'Replying to yourself' : `Replying to ${nameOf(m.card)}` }), h('span', { text: m.text })),
    h('button.gc-icon', { type: 'button', 'aria-label': 'Don’t reply to this', onclick: endReply }, icon('x', 15)));
  bar.hidden = false;
  input.focus({ preventScroll: true });
}
function endReply() { replyTo = null; $('gc-replying').hidden = true; }

// ---- writing and sending ----------------------------------------------------------------------------------------------------
const input = $('gc-text');
let typedAt = 0;
function grow() { if (CSS.supports('field-sizing', 'content')) return; input.style.height = 'auto'; input.style.height = `${Math.min(140, input.scrollHeight)}px`; }
function left() {
  const n = MAX - input.value.length, el = $('gc-left');
  el.textContent = n <= 40 ? String(n) : '';
  el.classList.toggle('low', n <= 15);
  $('gc-send').disabled = !input.value.trim();
}
function writing() {
  if (!input.value.trim() || !line?.open || Date.now() - typedAt < 3000) return;
  typedAt = Date.now(); line.send({ t: 'w' });
}
function say() {
  const text = input.value.replace(/\s+/g, ' ').trim();
  if (!text || !line) return;
  const id = newId(), re = replyTo && msgs.has(replyTo) ? replyTo : undefined;
  if (line.send({ t: 'c', id, text, ...(re ? { re } : {}) })) {
    const p = G.profile();
    message({ id, pub: p.pub, card: G.publicCard(), text, at: Date.now(), mine: true, re });
    input.value = ''; typedAt = 0; grow(); left(); endReply(); closePops();
  } else toast('Not connected just now. Your words are still in the box.');
}
input.addEventListener('input', () => { grow(); left(); writing(); });
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); say(); }
  else if (e.key === 'Escape' && replyTo) { e.stopPropagation(); endReply(); }
});
$('gc-form').onsubmit = (e) => { e.preventDefault(); say(); input.focus({ preventScroll: true }); };

// emoji and gestures: small pop-outs from the tool row
fill($('gc-emoji'), EMOJI.map((e) => h('button', { type: 'button', text: e, 'aria-label': e, onclick: () => insert(e) })));
function insert(t) {
  if (input.value.length + t.length > MAX) return;
  const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
  input.setRangeText(t, a, b, 'end');
  input.dispatchEvent(new Event('input'));
  if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
}
fill($('gc-gestures'), GESTURES.map(([id, label, glyph]) => h('button', { type: 'button', role: 'menuitem', title: label, onclick: () => { closePops(); gesture(id); } }, h('span', { 'aria-hidden': 'true', text: glyph }), label)));
function gesture(id) {
  if (!line?.send({ t: 'e', e: id })) { toast('Not connected just now.'); return; }
  sys(YOU[id], 'gesture', GLYPH[id]);
  float(line.you, GLYPH[id]);
}
function float(s, glyph) {
  const li = document.querySelector(`#gc-people li[data-s="${CSS.escape(s || '')}"]`);
  if (!li) return;
  const f = h('span.gc-wave', { text: glyph, 'aria-hidden': 'true' });
  li.append(f); setTimeout(() => f.remove(), 2300);
}
const POPS = [['gc-emoji-btn', 'gc-emoji'], ['gc-gesture-btn', 'gc-gestures']];
for (const [btn, pop] of POPS) $(btn).onclick = (e) => {
  e.stopPropagation();
  const open = $(pop).hidden;
  closePops();
  if (open) { $(pop).hidden = false; $(btn).setAttribute('aria-expanded', 'true'); $(pop).querySelector('button')?.focus({ preventScroll: true }); }
};
function closePops() {
  for (const [btn, pop] of POPS) { $(pop).hidden = true; $(btn).setAttribute('aria-expanded', 'false'); }
  menu.hidden = true;
  document.querySelectorAll('.gc-msg.held').forEach((m) => m.classList.remove('held'));
  document.querySelectorAll('.gc-menu').forEach((m) => m.remove());
  document.querySelectorAll('.gc-more[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
addEventListener('click', (e) => { if (!e.target.closest?.('.gc-pop, .gc-menu')) closePops(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePops(); });

function toast(text) {
  const t = $('gc-toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---- on a phone: one pane at a time ---------------------------------------------------------------------------------------
function pane(p) { $('gc-shell').dataset.pane = p; closePops(); }
$('gc-list-open').onclick = () => pane('list');
$('gc-list-back').onclick = () => pane('convo');

// ---- the line to the room -----------------------------------------------------------------------------------------------
function stepIn() { writeSettings({ in: true }); start(); }
function start() {
  if (line) return;
  $('gc-gate').hidden = true; $('gc-shell').hidden = false; $('gc-foot').hidden = true;
  remember(circle);
  paintRoom(); paintFamSwitch();
  line = connect({ base, place: PLACE, circle, stay: true, on: (type, m) => {
    const mine = G.profile();
    const okFrom = (pub) => !mine.muted.includes(pub) && !mine.blocked.includes(pub);
    switch (type) {
      case 'status': {
        const s = m.state;
        if (s === 'connecting') state('connecting', 'Finding the fire…');
        else if (s === 'waiting') state('waiting', `Lost the room. Trying again in ${m.seconds} s`);
        else if (s === 'full') state('full', 'This room is full. Trying the next one…');
        else if (s === 'moved') { state('off', 'Open in another tab'); sys('You opened the chat in another tab, so this one stepped out.'); stop(true); }
        else if (s === 'nokey' || s === 'refused') { state('off', 'Couldn’t sign in'); sys('The room didn’t accept your profile just now. Try reloading the page.'); stop(true); }
        else if (s === 'open') paintCount();
        return;
      }
      case 'welcome': {
        people.clear(); writers.clear(); msgs.clear();
        for (const [k, v] of Object.entries(m.pics || {})) pics.set(k, v);
        for (const x of m.peers) people.set(x.s, { pub: x.pub, card: x.card });
        log.replaceChildren(); lastMsg = null; lastDay = ''; bulk = true;
        const recent = (m.recent || []).filter((r) => okFrom(r.pub));
        if (recent.length) {
          sys('Earlier by the fire', 'divider');
          for (const r of recent) message({ id: MID.test(r.id || '') ? r.id : null, pub: r.pub, card: r.card, text: r.text, at: r.at, mine: r.pub === mine.pub, past: true, re: MID.test(r.re || '') ? r.re : undefined, react: r.react });
        }
        sys(people.size ? `You sat down by the fire with ${people.size === 1 ? nameOf([...people.values()][0].card) : `${people.size} others`}.` : 'You sat down by the fire. Nobody else is here yet: share the link and they’ll appear.');
        bulk = false; paintPeople(); paintCount();
        if (replyTo && !msgs.has(replyTo)) endReply();
        requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; });
        if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
        return;
      }
      case 'join': people.set(m.s, { pub: m.pub, card: m.card }); sys(`${nameOf(m.card)} sat down by the fire.`); paintPeople(); paintCount(); return;
      case 'leave': { const x = people.get(m.s); people.delete(m.s); writers.delete(m.s); if (x) sys(`${nameOf(x.card)} went on their way.`); paintPeople(); paintCount(); return; }
      case 'card': { const x = people.get(m.s); if (x) { x.card = m.card; cards.set(x.pub, m.card); paintPeople(); repaintFaces(x.pub); } return; }
      case 'pic': { if (m.data) pics.set(m.pub, m.data); else pics.delete(m.pub); repaintFaces(m.pub); return; }
      case 'c': {
        const x = people.get(m.s);
        writers.delete(m.s);
        if (!x || !okFrom(x.pub)) return;
        message({ id: MID.test(m.id || '') ? m.id : null, pub: x.pub, card: x.card, text: m.text, at: m.at || Date.now(), re: MID.test(m.re || '') ? m.re : undefined });
        paintStatus();
        return;
      }
      case 'r': {
        const msg = msgs.get(m.id), x = people.get(m.s), pub = x?.pub || m.pub;
        if (!msg || !pub || !okFrom(pub) || !REACTS.some(([k]) => k === m.e)) return;
        const who = msg.react.get(m.e) || new Set();
        if (m.on) who.add(pub); else who.delete(pub);
        msg.react.set(m.e, who); paintReacts(msg);
        return;
      }
      case 'w': if (people.has(m.s)) heard(m.s); return;
      case 'e': { const x = people.get(m.s); if (!x || !DOING[m.e] || !okFrom(x.pub)) return; sys(`${nameOf(x.card)} ${DOING[m.e]}`, 'gesture', GLYPH[m.e]); float(m.s, GLYPH[m.e]); return; }
      case 'slow': toast('Slow down a little: messages pause for a few seconds.'); return;
      case 'gone': people.clear(); writers.clear(); paintPeople(); return;
    }
  } });
}
function stop(keep) {
  line?.close(); line = null; people.clear(); writers.clear();
  if (!keep) { writeSettings({ in: false }); paintGate(); }
}
$('gc-leave').onclick = () => stop(false);
$('gc-invite').onclick = async () => {
  const link = `${location.origin}${location.pathname}${circle ? '?circle=' + circle : ''}`;
  try { await navigator.clipboard.writeText(link); toast(circle ? 'Link copied. Anyone with it can join this circle.' : 'Link copied. Send it to a friend.'); } catch { prompt('Copy this link for your friend:', link); }
};
function setCircle(code) {
  code = (code || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (code && !CIRCLE.test(code)) { toast('A circle code is three or more letters, numbers or dashes.'); return false; }
  if (code === circle && line) return true;
  circle = code;
  history.replaceState(null, '', location.pathname + (circle ? '?circle=' + circle : ''));
  endReply(); closePops();
  if (line) { stop(true); start(); } else paintGate();
  paintRoom();
  return true;
}
const words = ['moss', 'fern', 'heron', 'lantern', 'willow', 'ember', 'lotus', 'thistle', 'otter', 'sparrow', 'aster', 'brook', 'clover', 'maple', 'pebble', 'wren'];
$('gc-find').onsubmit = (e) => { e.preventDefault(); if ($('gc-circle').value.trim() && setCircle($('gc-circle').value)) { $('gc-circle').value = ''; pane('convo'); } };
$('gc-new').onclick = () => {
  const r = crypto.getRandomValues(new Uint32Array(3));
  if (setCircle(`${words[r[0] % 16]}-${words[r[1] % 16]}-${100 + (r[2] % 900)}`)) { pane('convo'); toast('A new private circle. Invite a friend to bring them in.'); }
};

// your profile or look changed (here, on another page or in another tab): the others see it at once
function refresh() {
  if (line?.open) line.refresh();
  if (!line) { paintGate(); return; }
  paintPeople();
  const me = G.profile()?.pub;
  if (me) { cards.set(me, G.publicCard()); repaintFaces(me); }
}
addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)-v1$/.test(e.key)) refresh(); if (e.key === SETTINGS) paintFamSwitch(); });
addEventListener('garden-character', refresh);
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile') refresh(); });

// ---- begin ----------------------------------------------------------------------------------------------------------------
left(); paintRoom();
if (G && base && G.joined() && readSettings().in) start();
else paintGate();
