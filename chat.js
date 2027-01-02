// Garden Chat (chat.html), laid out like a messenger: rooms, friends and the people here on the left, the conversation on
// the right (one at a time on a phone). The Campfire Circle is open to everyone in the Garden (with Report, for when someone
// is unkind); private circles are for whoever has the code; and a chat with a friend is sealed in both browsers so only the
// two of you can read it (ui/friends.js, GardenProfile.sealFor / openFrom). Messages group by who wrote them, carry their
// time inside the bubble, and can be answered with a reply or a reaction; the header says who is writing. It uses the same
// rooms as walking together (world/src/together/net.js, the server in server/): places "chat" and "dm", whose rooms keep
// their last messages. Everything shown from others is set as text; faces come from their picture, card and key.
import { ROOMS } from './world/src/together/config.js';
import { connect, roomsAddress } from './world/src/together/net.js';
import * as F from './ui/friends.js';

const G = window.GardenProfile, C = () => window.GardenCharacter;
const $ = (id) => document.getElementById(id);
const PLACE = 'chat', SETTINGS = 'garden-chat-v1', CIRCLE = /^[a-z0-9-]{3,40}$/, MID = /^[a-z0-9]{6,12}$/;
let MAX = 200, photosHere = false; // (the longest message and whether photos go here: the room says, in its welcome)
const KEY = /^[A-Za-z0-9_-]{43}$/;
// (why someone is reported: server/src/index.js WHY)
const WHYS = [['unkind', 'Unkind or hurtful'], ['spam', 'Spam'], ['unsafe', 'Feels unsafe'], ['other', 'Something else']];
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
/** A list painted again: rows that were already there don't play their arrival again (each row carries data-key). */
function fillRows(ul, ...rows) {
  const had = new Set([...ul.children].map((li) => li.dataset.key));
  fill(ul, ...rows);
  for (const li of ul.children) if (had.has(li.dataset.key)) li.classList.add('seen');
}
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
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 4.8-4 3.2 2.6 3-2.4 4.500 3.800"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>',
  more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
  flag: '<path d="M5.5 21V4.5"/><path d="M5.5 4.5h11l-2.2 4 2.2 4h-11"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  chat: '<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
};
function icon(name, size = 18) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  s.innerHTML = ICON[name];
  return s;
}
for (const [id, name, size] of [['gc-list-back', 'back'], ['gc-new', 'plus'], ['gc-list-open', 'back'], ['gc-my-link', 'link', 16], ['gc-bell', 'bell'], ['gc-invite', 'invite'], ['gc-leave', 'out'], ['gc-emoji-btn', 'smile'], ['gc-gesture-btn', 'sparkle'], ['gc-photo-btn', 'photo'], ['gc-send', 'send', 17], ['gc-jump', 'down', 15]]) $(id).prepend(icon(name, size));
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
/** Only the room gives this label, to someone the team asked to look after the open chats. */
const modBadge = (card) => (card?.mod ? h('span.gc-mod', { title: 'Looks after the Garden’s open chats', text: 'Moderator' }) : null);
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
const CAFE = 'cafe', CAFE_NAME = 'The Cosmic Cafe'; // (the creators' room: open to everyone who has joined, like the Campfire Circle)
const isCafe = (code) => code === CAFE, isPrivate = (code) => !!code && !isCafe(code);
const isTalk = (code) => /^topic-[a-z0-9]{10}$/.test(code); // (the live talk beside a topic in the forum: anyone who reads it may come)
let friend = null, pair = ''; // in a private chat: the friend ({ pub, handle, card }) and the room both keys make
const wanted = new URLSearchParams(location.search).get('friend') || '';
// (opened plainly, the chat comes back to where you last were; on a phone it opens on the list of your chats, like any messenger)
const phone = matchMedia('(max-width:760px)'), plain = !circle && !wanted && !new URLSearchParams(location.search).has('circle');
const last = readSettings().last || {};
if (plain && CIRCLE.test(last.circle || '') && (isCafe(last.circle) || (readSettings().circles || []).includes(last.circle))) circle = last.circle;
let line = null, unread = 0, restUntil = 0, paused = false, iMod = false; // (iMod: I look after this open chat; the room says so, and checks it again each time)
const people = new Map(); // s -> { pub, card }
const title = document.title;

function paintGate() {
  const p = G?.profile();
  const body = $('gc-gate-body');
  closePops();
  const cafe = isCafe(circle) && !friend && !wanted;
  $('gc-gate-title').textContent = cafe ? CAFE_NAME : 'Come in from the dark'; $('gc-gate').dataset.room = cafe ? 'cafe' : '';
  $('gc-gate').hidden = false; $('gc-shell').hidden = true; $('gc-foot').hidden = false;
  state('off', 'Not in the room yet');
  if (!G) { fill(body, h('p', { text: 'The chat couldn’t load here. Try reloading the page.' })); return; }
  if (!base) { fill(body, h('p', { text: 'Garden Chat opens soon.' })); return; }
  if (!p) {
    const form = G.joinForm({ submitText: 'Come in', onDone: stepIn });
    fill(body,
      h('p', { text: isTalk(circle) ? 'This is the live talk about a topic in the forum. Tell us your name and take a seat.' : isCafe(circle) ? 'This is where people who make and teach talk shop. Tell us your name and pull up a chair.' : circle ? 'You’ve been invited to a private circle. Tell us your name and take a seat.' : wanted ? 'A friend would like to talk with you. Tell us your name and come in.' : 'Tell us your name and take a seat by the fire.' }),
      form);
    return;
  }
  const card = G.publicCard();
  fill(body,
    h('p', { text: 'This is how the others will see you.' }),
    h('div.gc-preview', face(card, p.pub, 64), h('div', h('b', { text: nameOf(card), style: tint(card) }), card.about ? h('small.gc-about', { text: card.about }) : null, h('small', { text: [card.pronouns, card.familiar?.name ? `with ${card.familiar.name}` : ''].filter(Boolean).join(' · ') }))),
    h('div.gc-row', h('button.button.primary', { type: 'button', text: 'Step into the chat', onclick: stepIn }), h('button.button', { type: 'button', text: 'Edit my profile', onclick: () => G.openJoin({ onDone: paintGate }) })),
    h('p.gc-fine', { text: whereTo() }));
}
const whereTo = () => (friend ? `You’re opening your private chat with ${nameOf(friend.card)}.` : wanted && !circle ? 'You’re opening a private chat with a friend.' : isTalk(circle) ? 'You’re joining the live talk about a topic in the forum. Anyone who reads the topic can come.' : isCafe(circle) ? 'You’re joining the Cosmic Cafe, where creators talk shop. Anyone in the Garden can come.' : circle ? `You’re joining the private circle “${circle}”.` : 'You’re joining the Campfire Circle, where everyone in the Garden is welcome.');

function state(s, text) { const el = $('gc-state'); el.dataset.state = s; el.lastElementChild.textContent = text; }
const here = () => people.size + (line?.you ? 1 : 0);
const friendHere = () => !!friend && [...people.values()].some((x) => x.pub === friend.pub);
const countText = () => (friend ? (friendHere() ? 'Here now' : 'Away just now. They’ll see it when they’re back') : here() === 1 ? 'Just you, for now' : `${here()} ${isCafe(circle) ? 'in the Cafe' : 'by the fire'}`);
function paintCount() {
  $('gc-count').textContent = line?.you ? String(here()) : '';
  $('gc-list-count').textContent = line?.you && here() > 1 ? String(here()) : '';
  paintRooms();
  paintStatus();
}
function paintRoom() {
  const rf = $('gc-room-face');
  if (friend) {
    const f = F.get(friend.pub) || friend;
    $('gc-room-name').textContent = nameOf(f.card);
    rf.className = 'gc-room-face friend'; fill(rf, face(f.card, friend.pub, 38));
    $('gc-text').placeholder = `Message ${nameOf(f.card)}`;
  } else {
    $('gc-room-name').textContent = isCafe(circle) ? CAFE_NAME : circle ? named(circle) || (isTalk(circle) ? 'A topic in the forum' : `Circle · ${circle}`) : 'The Campfire Circle';
    rf.className = 'gc-room-face' + (isCafe(circle) ? ' cafe' : circle ? ' circle' : ''); fill(rf, isPrivate(circle) ? icon(isTalk(circle) ? 'chat' : 'lock', 17) : null);
    $('gc-text').placeholder = isCafe(circle) ? 'Message the Cosmic Cafe' : circle ? 'Message the circle' : 'Message the Campfire Circle';
  }
  log.dataset.room = !friend && isCafe(circle) ? 'cafe' : '';
  $('gc-invite').hidden = !!friend;
  $('gc-sit').hidden = !!friend || isTalk(circle) || isCafe(circle); $('gc-topic').hidden = !!friend || !isTalk(circle); $('gc-topic').href = `forum.html?t=${circle.slice(6)}`; $('gc-sit').href = circle ? `gather.html?circle=${circle}` : 'gather.html?fire';
  paintRooms(); paintFriends();
}

// ---- rooms: the Campfire Circle, the Cosmic Cafe and the private circles you've been in ---------------------------------------------------
const circles = () => (readSettings().circles || []).filter((c) => CIRCLE.test(c) && !isCafe(c)).slice(0, 24);
const named = (code) => { const n = readSettings().names?.[code]; return typeof n === 'string' ? n.slice(0, 40) : ''; }; // (a group's name, given at the fire: gather.js)
const remember = (code) => { if (isPrivate(code)) writeSettings({ circles: [code, ...circles().filter((c) => c !== code)].slice(0, 24) }); };
function paintRooms() {
  const row = (code) => {
    const now = !friend && code === circle, live = now && line?.you;
    const li = h('li', { 'data-key': 'r:' + code }, h('button.gc-row', { type: 'button', 'aria-current': now ? 'true' : null, onclick: () => { setCircle(code); pane('convo'); } },
      h('span.gc-room-face' + (isCafe(code) ? '.cafe' : code ? '.circle' : ''), { 'aria-hidden': 'true' }, isPrivate(code) ? icon(isTalk(code) ? 'chat' : 'lock', 16) : null),
      h('span.gc-row-main', h('b', { text: isCafe(code) ? CAFE_NAME : named(code) || (isTalk(code) ? 'A topic in the forum' : code) || 'The Campfire Circle' }), h('span', { text: !code && fresh() ? 'New messages' : live ? countText() : isTalk(code) ? 'Live talk about a forum topic' : isCafe(code) ? 'For people who make and teach' : code ? 'Private circle' : 'Everyone in the Garden' }))));
    if (isPrivate(code)) li.append(h('button.gc-forget', { type: 'button', 'aria-label': `Forget the circle ${code}`, title: 'Forget this circle (its link still works)', onclick: (e) => { e.stopPropagation(); forget(code); } }, icon('x', 14)));
    return li;
  };
  fillRows($('gc-rooms'), row(''), row(CAFE), circles().map(row));
}
function forget(code) {
  writeSettings({ circles: circles().filter((c) => c !== code) });
  if (code === circle && !friend) setCircle(''); else paintRooms();
  toast(`Forgot “${code}”. Its link or code still brings you back.`);
}

// ---- friends: people asking, the friends kept in this browser, and private chats with them -------------------------------
let door = { requests: [], notes: {} }; // (from your door: who is asking, and who wrote while you were away)
function paintFriends() {
  const me = G.profile();
  if (!me) return;
  const requests = door.requests.filter((k) => !me.blocked.includes(k.from));
  const list = F.all().filter((f) => !me.blocked.includes(f.pub))
    .sort((a, b) => (door.notes[b.pub]?.at || 0) - (door.notes[a.pub]?.at || 0) || (a.state === 'friend' ? 0 : 1) - (b.state === 'friend' ? 0 : 1) || nameOf(a.card).localeCompare(nameOf(b.card)));
  const ask = (k) => h('li.gc-request', { 'data-key': 'k:' + k.from },
    face(k.card, k.from, 40),
    h('div.gc-who', h('b', { text: nameOf(k.card), style: tint(k.card) }), h('span.gc-who-about', { text: 'would like to be friends' })),
    h('div.gc-asks', h('button.gc-yes', { type: 'button', text: 'Yes', onclick: () => sayYes(k) }), h('button.gc-no', { type: 'button', text: 'Not now', 'aria-label': `Not now, ${nameOf(k.card)}`, onclick: () => notNow(k) })));
  const row = (f) => {
    if (f.pic && !pics.has(f.pub)) pics.set(f.pub, f.pic);
    const n = door.notes[f.pub]?.n || 0, asked = f.state !== 'friend';
    const sub = asked ? 'Asked · waiting for a yes' : n ? `${n} new ${n === 1 ? 'message' : 'messages'}` : f.card?.about || 'Private chat';
    return h('li', { 'data-key': 'f:' + f.pub }, h('button.gc-row' + (n ? '.unread' : '') + (asked ? '.asked' : ''), {
      type: 'button', 'aria-current': friend?.pub === f.pub ? 'true' : null,
      title: asked ? (f.handle ? 'Their page' : 'Waiting for them to say yes') : `Private chat with ${nameOf(f.card)}`,
      onclick: () => { if (!asked) openFriend(f.pub); else if (f.handle) window.open(F.pageFor(f.handle), '_blank'); else toast(`When ${nameOf(f.card)} says yes, you can talk here.`); } },
      face(f.card, f.pub, 40),
      h('span.gc-row-main', h('b', { text: nameOf(f.card), style: tint(f.card) }), h('span', { text: sub })),
      n ? h('span.gc-unread', { text: String(n), 'aria-hidden': 'true' }) : null),
      n ? null : h('button.gc-forget', { type: 'button', 'aria-label': `Remove ${nameOf(f.card)} from your friends`, title: 'Remove from your friends', onclick: (e) => { e.stopPropagation(); unfriend(f, e.currentTarget); } }, icon('x', 14)));
  };
  const trade = (k) => h('li.gc-request', { 'data-key': 't:' + k.from }, face(k.card, k.from, 40), h('div.gc-who', h('b', { text: nameOf(k.card), style: tint(k.card) }), h('span.gc-who-about', { text: 'has a trade for you' })),
    h('div.gc-asks', h('a.gc-yes', { href: `trade.html?t=${k.trade}`, text: 'Look' })));
  fillRows($('gc-friends'), (door.trades || []).filter((k) => !me.blocked.includes(k.from)).map(trade), requests.map(ask), list.map(row),
    !requests.length && !list.length ? h('li.gc-empty', { 'data-key': 'none', text: 'Share your friend link and the people you love can add you. Or tap someone by the fire.' }) : null);
  $('gc-friends-count').textContent = requests.length ? String(requests.length) : '';
  const waiting = requests.length + Object.keys(door.notes).length;
  $('gc-list-dot').hidden = !waiting;
}
async function sayYes(k) {
  try {
    await F.accept(k);
    door.requests = door.requests.filter((x) => x.from !== k.from);
    toast(`You and ${nameOf(k.card)} are friends now. Tap their name to talk.`);
  } catch (e) { toast(e.message || 'That didn’t go through. Try again in a moment.'); }
  paintFriends(); paintPeople();
}
/** Remove a friend (two taps): they go from this browser's list, and your chat with them closes here. */
function unfriend(f, btn) {
  if (btn.dataset.sure !== '1') {
    btn.dataset.sure = '1'; setTimeout(() => { delete btn.dataset.sure; }, 4000);
    toast(`Tap × again to remove ${nameOf(f.card)} from your friends.`);
    return;
  }
  F.forget(f.pub);
  toast(`${nameOf(f.card)} is no longer in your friends here.`);
  if (friend?.pub === f.pub) setCircle('');
}
function notNow(k) {
  door.requests = door.requests.filter((x) => x.from !== k.from);
  F.decline(k).catch(() => {});
  paintFriends();
}
async function addFriend(pub, card) {
  const k = door.requests.find((x) => x.from === pub);
  if (k) return sayYes(k);
  try {
    await F.ask(pub, { card, ...(F.HANDLE.test(card?.handle || '') ? { handle: card.handle } : {}), ...(pics.get(pub) ? { pic: pics.get(pub) } : {}) });
    toast(`Asked ${nameOf(card)}. When they say yes, you’ll find each other under Friends.`);
  } catch (e) { toast(e.message || 'That didn’t go through. Try again in a moment.'); }
  paintFriends(); paintPeople();
}
/** Your friend link, copied (made from your name the first time). */
$('gc-my-link').onclick = async () => {
  const made = F.myHandle().then((handle) => F.linkFor(handle));
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': made.then((t) => new Blob([t], { type: 'text/plain' })) })]);
    else await navigator.clipboard.writeText(await made);
    toast(`Copied ${(await made).replace(/^https?:\/\//, '')}. Send it to a friend.`);
  } catch {
    try { prompt('Your friend link:', await made); } catch (e) { toast(e.message || 'Your link couldn’t be made just now.'); }
  }
};
// your door: who is asking, and notes from friends who wrote while you were away (every half minute while the page is open)
let checking = false;
async function checkDoor() {
  if (!G.profile() || !base || checking || document.hidden) return;
  checking = true;
  try {
    const was = door.notes, got = await F.check(), strangers = [];
    for (const pub of Object.keys(got.notes)) {
      if (!F.isFriend(pub)) { strangers.push(pub); delete got.notes[pub]; }
      else if (friend?.pub === pub && line?.open) { delete got.notes[pub]; F.clear({ dms: [pub] }).catch(() => {}); }
      else if (!was[pub] || was[pub].at < got.notes[pub].at) toast(`${nameOf(F.get(pub)?.card || got.notes[pub].card)} wrote to you.`);
    }
    if (strangers.length) F.clear({ dms: strangers }).catch(() => {});
    const changed = JSON.stringify(got) !== JSON.stringify(door);
    door = got;
    if (changed) { paintFriends(); paintPeople(); }
  } catch {} finally { checking = false; }
}
setInterval(checkDoor, 30e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDoor(); });
addEventListener('garden-friends', () => { paintFriends(); if (friend) paintRoom(); });

/** Opens the private chat with a friend. */
async function openFriend(pub) {
  const f = F.get(pub), me = G.profile();
  if (!f || f.state !== 'friend' || !me) return;
  const code = await F.pairCode(me.pub, pub);
  if (line && friend?.pub === pub) { pane('convo'); return; }
  friend = { pub, handle: f.handle || '', card: f.card || {} }; pair = code;
  history.replaceState(null, '', location.pathname + '?friend=' + encodeURIComponent(f.handle || pub));
  endReply(); endShot(); closePops();
  if (door.notes[pub]) { delete door.notes[pub]; F.clear({ dms: [pub] }).catch(() => {}); }
  if (line) stop(true);
  writeSettings({ in: true });
  start(); paintRoom(); pane('convo');
}
/** chat.html?friend=<their link name or key>: their chat if you're friends, otherwise their page (to ask there). */
async function openWanted() {
  const f = KEY.test(wanted) ? F.get(wanted) : F.all().find((x) => x.handle === wanted);
  if (f?.state === 'friend') return openFriend(f.pub);
  if (F.HANDLE.test(wanted)) { location.replace(F.pageFor(wanted)); return; }
  start();
}

// ---- who is here ----------------------------------------------------------------------------------------------------------
function paintPeople() {
  const mine = G.profile(), myCard = G.publicCard();
  const row = (s, pub, card, me) => {
    const muted = !me && mine.muted.includes(pub), label = card.name ? `${card.name} · ${card.id}` : card.id;
    const li = h('li.gc-person' + (me ? '.me' : '') + (muted ? '.muted' : '') + (aiOf(card) ? '.ai' : ''), { 'data-s': s, 'data-key': 'p:' + pub, title: card.about || null },
      face(card, pub, 40),
      h('div.gc-who', h('b', { text: me ? `${nameOf(card)} (you)` : nameOf(card), style: tint(card) }), aiBadge(card), modBadge(me ? { mod: iMod } : card),
        h('span.gc-who-about', { text: [muted ? 'muted' : '', !me && F.isFriend(pub) ? 'friend' : '', card.about || [card.pronouns, card.familiar?.name ? `with ${card.familiar.name}` : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' · ') })));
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
        const f = F.get(pub), asking = door.requests.some((k) => k.from === pub), ai = !!aiOf(card);
        const box = h('div.gc-menu', { role: 'menu' },
          f?.state === 'friend' && friend?.pub !== pub ? h('button', { type: 'button', text: 'Message', onclick: () => { closePops(); openFriend(pub); } }) : null,
          f?.state === 'friend' ? h('button', { type: 'button', text: 'Trade', onclick: () => { closePops(); window.open(`trade.html?with=${pub}`, window.parent === window ? '_self' : '_top'); } }) : null,
          !f && !ai ? h('button', { type: 'button', text: asking ? 'Say yes to their friend request' : 'Add friend', onclick: () => { closePops(); addFriend(pub, card); } }) : null,
          f?.state === 'asked' ? h('button', { type: 'button', text: 'Asked to be friends', disabled: true }) : null,
          F.HANDLE.test(card.handle || '') ? h('button', { type: 'button', text: 'Their page', onclick: () => { closePops(); window.open(F.pageFor(card.handle), '_blank'); } }) : null,
          h('button', { type: 'button', text: muted ? 'Unmute' : 'Mute', onclick: () => { G.mute(pub, !muted, label); paintPeople(); } }),
          iMod && !ai && !card.mod ? h('button', { type: 'button', text: 'Ask them to rest', onclick: (ev) => { ev.stopPropagation(); askRest(box, pub, card); } }) : null,
          friend ? null : h('button.warn', { type: 'button', text: 'Report', onclick: (ev) => { ev.stopPropagation(); reasons(box, pub, card); } }),
          block);
        li.append(box);
        const room = li.closest('.gc-list-scroll')?.getBoundingClientRect();
        if (room && box.getBoundingClientRect().bottom > room.bottom - 4 && li.getBoundingClientRect().top - box.offsetHeight > room.top) box.classList.add('up');
        box.querySelector('button:not([disabled])')?.focus?.({ preventScroll: true });
      };
      li.append(more);
    }
    return li;
  };
  const others = [...people.entries()].filter(([, x]) => !mine.blocked.includes(x.pub)).sort((a, b) => nameOf(a[1].card).localeCompare(nameOf(b[1].card)));
  fillRows($('gc-people'), line?.you ? row(line.you, mine.pub, myCard, true) : null, others.map(([s, x]) => row(s, x.pub, x.card, false)));
}
/** Report: why, in a few words. It mutes them for you at once; three different people make the room rest them a day. */
/** A moderator asks someone to rest: they can read, and not write, in every open chat and the forum. */
function askRest(box, pub, card) {
  const cls = box === menu ? '.gc-menu-item' : '', item = (text, go) => h('button' + cls, { type: 'button', role: 'menuitem', text, onclick: (e) => { e.stopPropagation(); closePops(); go?.(); } });
  fill(box, h('b.gc-menu-title', { text: `Ask ${nameOf(card)} to rest for` }), [[1, 'A day'], [7, 'A week'], [30, 'A month'], [3650, 'For good']].map(([days, text]) => item(text, () => { if (!line?.send({ t: 'mod', do: 'rest', pub, days })) toast('Not connected just now.'); })), item('Cancel'));
  box.querySelector('button')?.focus({ preventScroll: true });
}
function reasons(box, pub, card, id) {
  fill(box, h('b.gc-menu-title', { text: `What’s happening with ${nameOf(card)}?` }),
    WHYS.map(([why, label]) => h('button' + (box === menu ? '.gc-menu-item' : ''), { type: 'button', role: 'menuitem', text: label, onclick: (e) => { e.stopPropagation(); report(pub, card, why, id); } })),
    h('button' + (box === menu ? '.gc-menu-item' : ''), { type: 'button', role: 'menuitem', text: 'Cancel', onclick: (e) => { e.stopPropagation(); closePops(); } }));
  box.querySelector('button')?.focus({ preventScroll: true });
}
function report(pub, card, why, id) {
  closePops();
  if (!line?.send({ t: 'report', pub, why, ...(id && MID.test(id) ? { id } : {}) })) { toast('Not connected just now.'); return; }
  const label = card.name ? `${card.name} · ${card.id}` : card.id;
  if (!G.profile().muted.includes(pub)) G.mute(pub, true, label);
  document.querySelectorAll(`.gc-msg[data-pub="${CSS.escape(pub)}"]`).forEach((m) => { msgs.delete(m.dataset.id); m.remove(); });
  paintPeople();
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

// ---- the light on the chat button (ui/garden-ui.js): when the main chat last had words you've seen -----------------------------
let seenAt = 0, newest = 0; // (newest: when the main chat's last words were written, for the list)
const fresh = () => { try { return newest > (Number(localStorage.getItem('garden-chat-seen-v1')) || 0); } catch { return false; } };
function seen(at = seenAt) {
  if (friend || circle) return;
  seenAt = Math.max(seenAt, at || 0);
  if (document.hidden || !seenAt) return;
  if (phone.matches && $('gc-shell').dataset.pane === 'list') { paintRooms(); return; } // (not read yet: the list is in front)
  try { if (seenAt > (Number(localStorage.getItem('garden-chat-seen-v1')) || 0)) localStorage.setItem('garden-chat-seen-v1', String(seenAt)); } catch {}
}
document.addEventListener('visibilitychange', () => seen());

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
  put(h('li.gc-sys' + (kind ? '.' + kind : ''), h('span', glyph ? h('i.gc-glyph', { 'aria-hidden': 'true' }, glyph instanceof Node ? glyph : String(glyph)) : null, text)), false);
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
/** A link to a group at the fire, in someone's words: a button beside them (only to this site's own page). */
function seatIn(text) {
  const m = text.match(/https?:\/\/[^\s]+\/gather\.html\?(?:circle=([a-z0-9-]{3,40})|fire)(?![\w-])/);
  if (!m || !m[0].startsWith(location.origin + '/')) return null;
  return h('a.gc-seat', { href: m[1] ? `gather.html?circle=${m[1]}` : 'gather.html?fire', text: 'Sit down with them' });
}
// ---- links: tappable, and honest about where they go ----------------------------------------------------------------------
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const trusted = (pub) => !!friend || (isPrivate(circle) && !isTalk(circle)) || pub === G.profile()?.pub || F.isFriend(pub);
/** Someone's words, with web addresses as links. In the open circle, a link from someone who isn't your friend first says where it goes. */
function wordsWithLinks(text, pub) {
  const out = []; let i = 0;
  for (const m of text.matchAll(LINK)) {
    let raw = m[0].replace(/[.,;:!?\u2026*_]+$/, '');
    while (/[)\]]$/.test(raw) && raw.split(raw.at(-1) === ')' ? '(' : '[').length < raw.split(raw.at(-1)).length) raw = raw.slice(0, -1);
    let url; try { url = new URL(/^www\./i.test(raw) ? 'https://' + raw : raw); } catch { continue; }
    if (!url.hostname.includes('.') && url.origin !== location.origin) continue;
    out.push(text.slice(i, m.index));
    const ours = url.origin === location.origin;
    out.push(h('a.gc-url', { href: url.href, target: ours ? '_top' : '_blank', rel: 'noopener noreferrer nofollow ugc', text: raw,
      onclick: (e) => { e.stopPropagation(); if (!ours && !trusted(pub)) { e.preventDefault(); leaving(url, e.currentTarget); } } }));
    i = m.index + raw.length;
  }
  out.push(text.slice(i));
  return out;
}
function leaving(url, from) {
  closePops();
  fill(menu, h('b.gc-menu-title', { text: 'This link leaves the Garden' }), h('p.gc-menu-where', h('b', { text: url.hostname }), 'We don’t know this page. Open it only if you trust who sent it.'),
    h('a.gc-menu-item', { role: 'menuitem', href: url.href, target: '_blank', rel: 'noopener noreferrer nofollow ugc', text: 'Open it', onclick: () => closePops() }),
    h('button.gc-menu-item', { type: 'button', role: 'menuitem', text: 'Stay here', onclick: (e) => { e.stopPropagation(); closePops(); } }));
  place(from.getBoundingClientRect(), false);
  menu.querySelector('button').focus({ preventScroll: true });
}

// ---- photos: small copies made here (which leaves out where and when they were taken), fetched only when seen ----------------
const SHOT_MAX = 290000, shots = new Map(), asked = new Map(); // id -> data URL; id -> what to do when it comes
let shot = null; // (the photo waiting beside the message box: { data, w, h })
async function shrink(file) {
  const im = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let side = Math.min(1280, Math.max(im.width, im.height)), q = 0.84;
  for (let i = 0; i < 9; i++) {
    const k = side / Math.max(im.width, im.height), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', q);
    if (data.startsWith('data:image/jpeg') && data.length <= SHOT_MAX) { im.close(); return { data, w: c.width, h: c.height }; }
    if (q > 0.62) q -= 0.11; else side *= 0.8;
  }
  throw new Error('size');
}
async function takePhoto(file) {
  if (!file || !photosHere || input.disabled) return;
  try { shot = await shrink(file); } catch { toast('That picture couldn’t be opened here. Try a JPEG or PNG.'); return; }
  const bar = $('gc-shot');
  fill(bar, h('img', { src: shot.data, alt: 'The photo you’re sending' }), h('div.gc-replying-q', h('b', { text: 'Your photo' }), h('span', { text: friend ? `Only ${nameOf(friend.card)} will see it` : isPrivate(circle) ? 'Everyone in this circle can see it' : 'Anyone in the Garden can see it' })),
    h('button.gc-icon', { type: 'button', 'aria-label': 'Don’t send this photo', onclick: endShot }, icon('x', 15)));
  bar.hidden = false; left(); input.focus({ preventScroll: true });
}
function endShot() { shot = null; $('gc-shot').hidden = true; left(); }
$('gc-photo-btn').onclick = () => { closePops(); $('gc-photo').click(); };
$('gc-photo').onchange = (e) => { takePhoto(e.target.files[0]); e.target.value = ''; };
$('gc-text').addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f && photosHere) { e.preventDefault(); takePhoto(f); } });
/** A photo in a message. In the open circle, one from someone who isn't your friend stays covered until you choose to see it. */
function pictureOf(id, photo, pub) {
  const say = (t) => h('div.gc-nophoto', { text: t });
  if (photo.down) return say('This photo was taken down');
  const w = Math.min(4000, Math.max(1, +photo.w || 4)), hh = Math.min(4000, Math.max(1, +photo.h || 3));
  const width = Math.round(Math.min(280, 320 * (w / hh)));
  const el = h('button.gc-photo', { type: 'button', style: `width:${Math.max(90, width)}px;aspect-ratio:${w}/${Math.min(hh, w * 3)}` }), note = h('span');
  el.append(icon('photo', 22), note);
  const show = (data) => {
    if (!data) { el.replaceWith(say('This photo has gone')); return; }
    const low = nearBottom(); shots.set(id, data); el.classList.add('there'); el.setAttribute('aria-label', 'Photo. Show it large');
    fill(el, h('img', { src: data, alt: '', draggable: 'false' })); el.onclick = (e) => { e.stopPropagation(); big(data); }; if (low) log.scrollTop = log.scrollHeight;
  };
  const get = () => {
    note.textContent = 'Opening…'; asked.set(id, show);
    if (!line?.send({ t: 'see', id })) { note.textContent = 'Tap to see'; asked.delete(id); }
  };
  if (shots.has(id)) show(shots.get(id));
  else if (trusted(pub)) {
    note.textContent = 'Photo'; el.onclick = (e) => { e.stopPropagation(); get(); };
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); get(); } }, { root: log, rootMargin: '200px' });
    io.observe(el);
  } else { note.textContent = 'A photo from someone you haven’t added. Tap to see'; el.onclick = (e) => { e.stopPropagation(); get(); }; }
  return el;
}
function big(data) {
  const d = $('gc-big');
  fill(d, h('img', { src: data, alt: 'Photo' }), h('button.gc-icon', { type: 'button', 'aria-label': 'Close the photo' }, icon('x', 20)));
  d.onclick = () => d.close(); d.showModal();
}
/** A message's photo is gone for everyone (reported), or the whole message is (taken back). */
function photoDown(id) { shots.delete(id); const m = msgs.get(id); m?.el.querySelector('.gc-photo')?.replaceWith(h('div.gc-nophoto', { text: 'This photo was taken down' })); if ($('gc-big').open) $('gc-big').close(); }
function takenBack(id) {
  shots.delete(id); asked.delete(id);
  const m = msgs.get(id);
  if (!m) return;
  // (the face and name sit on someone's first message of a few: the next one takes them over)
  const next = m.el.nextElementSibling;
  if (m.el.classList.contains('first') && next?.classList.contains('cont')) { next.classList.replace('cont', 'first'); if (!m.mine) { next.querySelector('.gc-face').replaceChildren(...m.el.querySelector('.gc-face').childNodes); const n = m.el.querySelector('.gc-name'); if (n) next.querySelector('.gc-body').prepend(n); } }
  else if (!next) lastMsg = null;
  m.el.remove(); msgs.delete(id);
  if (replyTo === id) endReply();
  if ($('gc-big').open) $('gc-big').close();
}

/** A page of notes sent from the fire (gather.js). */
const pageOf = (note) => (note && typeof note.text === 'string' ? h('details.gc-page', h('summary', { text: String(note.title || 'Notes') }), h('div', { text: note.text })) : null);
function message({ id, pub, card, text, at, mine, past, re, react, note, photo }) {
  const pic = id && photo && typeof photo === 'object' ? pictureOf(id, photo, pub) : null, quietText = pic && !photo.words; // (without words of its own, the text says only "A photo")
  const page = pageOf(note);
  dayLine(at);
  const cont = !!lastMsg && lastMsg.pub === pub && at - lastMsg.at < 4 * 60e3;
  const big = !re && EMOJI_ONLY.test(text.trim());
  const bubble = h('div.gc-bubble' + (big && !pic ? '.big' : '') + (pic ? '.pic' : ''),
    re ? quoteOf(re) : null,
    pic, page || (quietText ? null : h('span.gc-text', wordsWithLinks(text, pub))), page || quietText ? null : seatIn(text), h('span.gc-pad', { 'aria-hidden': 'true' }),
    h('time.gc-t', { datetime: new Date(at).toISOString(), text: clock(at) }));
  const el = h('li.gc-msg' + (mine ? '.mine' : '.theirs') + (cont ? '.cont' : '.first') + (past ? '.past' : '') + (aiOf(card) ? '.ai' : ''), { 'data-pub': pub, 'data-id': id || null },
    mine ? null : h('span.gc-face', cont ? null : face(card, pub, 30)),
    h('div.gc-body',
      !mine && !cont ? h('div.gc-name', h('b', { text: nameOf(card), style: tint(card) }), aiBadge(card), modBadge(card)) : null,
      bubble, h('div.gc-reacts', { hidden: true })),
    id ? h('button.gc-act', { type: 'button', 'aria-label': 'React, reply or copy', title: 'React, reply or copy', onclick: (e) => { e.stopPropagation(); openMenu(id); } }, icon('react', 17)) : null);
  if (!mine && !cont) cards.set(pub, card);
  lastMsg = { pub, at };
  if (id) {
    const m = { id, pub, card, text: page ? `${note.title}\n\n${note.text}` : text, at, mine, el, react: new Map(), photo: !!pic };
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
  if (!m) { toast('That message is no longer here.'); return; }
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
    h('button.gc-menu-item', { type: 'button', role: 'menuitem', onclick: async () => { closePops(); try { await navigator.clipboard.writeText(m.text); toast('Copied'); } catch { toast('Couldn’t copy here.'); } } }, icon('copy', 17), h('span', { text: 'Copy text' })),
    m.mine ? h('button.gc-menu-item.warn', { type: 'button', role: 'menuitem', onclick: () => { closePops(); if (!line?.send({ t: 'x', id })) toast('Not connected just now.'); } }, icon('trash', 17), h('span', { text: 'Take back, for everyone' })) : null,
    !m.mine && !friend ? h('button.gc-menu-item.warn', { type: 'button', role: 'menuitem', onclick: (e) => { e.stopPropagation(); reasons(menu, m.pub, m.card, id); } }, icon('flag', 17), h('span', { text: m.photo ? 'Report this photo' : 'Report' })) : null,
    iMod && !m.mine ? [h('button.gc-menu-item.mod', { type: 'button', role: 'menuitem', onclick: () => { closePops(); if (!line?.send({ t: 'mod', do: 'down', id })) toast('Not connected just now.'); } }, icon('trash', 17), h('span', { text: 'Take down, for everyone' })), m.card.mod ? null : h('button.gc-menu-item.mod', { type: 'button', role: 'menuitem', onclick: (e) => { e.stopPropagation(); askRest(menu, m.pub, m.card); } }, icon('lock', 17), h('span', { text: 'Ask them to rest' }))] : null);
  menu.hidden = false;
  m.el.classList.add('held');
  place(m.el.querySelector('.gc-bubble').getBoundingClientRect(), m.mine);
  menu.querySelector('button')?.focus({ preventScroll: true });
}
/** The small menu, beside what it is about. */
function place(r, right) {
  menu.hidden = false;
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  const top = r.top - mh - 8 > log.getBoundingClientRect().top ? r.top - mh - 8 : Math.min(innerHeight - mh - 8, r.bottom + 8);
  menu.style.top = `${Math.max(8, top)}px`;
  menu.style.left = `${Math.max(8, Math.min(innerWidth - mw - 8, right ? r.right - mw : r.left))}px`;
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
  $('gc-send').disabled = (!input.value.trim() && !shot) || input.disabled;
}
function writing() {
  if (!input.value.trim() || !line?.open || Date.now() - typedAt < 3000) return;
  typedAt = Date.now(); line.send({ t: 'w' });
}
async function say() {
  const words = input.value.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), pic = shot;
  if ((!words && !pic) || !line || input.disabled || say.busy) return;
  const text = words || 'A photo';
  const id = newId(), re = replyTo && msgs.has(replyTo) ? replyTo : undefined;
  const out = { t: 'c', id, ...(re ? { re } : {}) };
  if (friend) {
    // (sealed here, so the room only ever holds a box that the two of you can open)
    say.busy = true;
    try { out.box = await G.sealFor(friend.pub, text); if (pic) out.photo = { w: pic.w, h: pic.h, data: await G.sealFor(friend.pub, pic.data) }; } catch { toast('That couldn’t be sealed just now. Your words are still in the box.'); return; } finally { say.busy = false; }
  } else { out.text = text; if (pic) out.photo = { ...pic }; }
  if (pic && words) out.photo.words = true;
  if (line?.send(out)) {
    seen(line.serverNow() + 2000);
    const p = G.profile();
    message({ id, pub: p.pub, card: G.publicCard(), text, at: Date.now(), mine: true, re, photo: (pic && shots.set(id, pic.data), pic ? { w: pic.w, h: pic.h, words: !!words } : undefined) });
    endShot();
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
// (a conversation opened from the list is a step forward, so the phone's own Back goes to the list again)
function pane(p, step = true) {
  const was = $('gc-shell').dataset.pane;
  $('gc-shell').dataset.pane = p; closePops();
  if (phone.matches && step && p === 'convo' && was === 'list') history.pushState({ convo: true }, '');
  if (p === 'convo') { seen(); paintRooms(); log.scrollTop = log.scrollHeight; }
}
$('gc-list-open').onclick = () => { if (history.state?.convo) history.back(); else pane('list'); };
$('gc-list-back').onclick = () => pane('convo');
addEventListener('popstate', () => { if (phone.matches) pane(history.state?.convo ? 'convo' : 'list', false); });

// (which circle this tab stepped out of, so a reload doesn't walk back in)
const LEFT = 'garden-chat-left';
const leftFrom = () => { try { return sessionStorage.getItem(LEFT); } catch { return null; } };
function setLeft(code = circle) { try { if (code) sessionStorage.setItem(LEFT, code); else sessionStorage.removeItem(LEFT); } catch {} }

// ---- the line to the room -----------------------------------------------------------------------------------------------
function stepIn() { setLeft(null); writeSettings({ in: true }); if (wanted && !friend && !circle) openWanted(); else start(); }
function start() {
  if (line) return;
  $('gc-gate').hidden = true; $('gc-shell').hidden = false; $('gc-foot').hidden = true;
  if (!friend) remember(circle);
  writeSettings({ last: friend ? { friend: friend.pub } : { circle } });
  rest(0);
  paintRoom(); paintFamSwitch(); checkDoor();
  const where = friend ? { place: 'dm', circle: pair, hello: { with: friend.pub } } : { place: PLACE, circle };
  // (one event at a time, in order: a friend's words are opened before the next one is shown)
  let queue = Promise.resolve();
  const l = connect({ base, ...where, stay: true, on: (type, m) => { queue = queue.then(() => l === line && heardFrom(type, m)).catch(() => {}); } });
  line = l;
}
/** A friend's sealed words, opened here (null when they can't be). */
const unseal = async (box) => (friend && typeof box === 'string' ? G.openFrom(friend.pub, box).catch(() => null) : null);
async function heardFrom(type, m) {
  const mine = G.profile();
  const okFrom = (pub) => !mine.muted.includes(pub) && !mine.blocked.includes(pub);
  switch (type) {
    case 'status': {
      const s = m.state;
      if (s === 'connecting') state('connecting', friend ? 'Opening your chat…' : 'Finding the fire…');
      else if (s === 'waiting') state('waiting', `Lost the room. Trying again in ${m.seconds} s`);
      else if (s === 'full') state('full', 'This room is full. Trying the next one…');
      else if (s === 'moved') { state('off', 'Open in another tab'); sys('You opened the chat in another tab, so this one stepped out.'); stop(true); }
      else if (s === 'nokey' || s === 'refused') { state('off', 'Couldn’t sign in'); sys('The room didn’t accept your profile just now. Try reloading the page.'); stop(true); }
      else if (s === 'open') paintCount();
      return;
    }
    case 'welcome': {
      people.clear(); writers.clear(); msgs.clear(); if (!friend && !circle) newest = m.recent?.at(-1)?.at || 0; seen(m.now);
      if (circle && !friend && m.group?.name && m.group.name !== named(circle)) { writeSettings({ names: { ...readSettings().names, [circle]: String(m.group.name) } }); paintRoom(); }
      for (const [k, v] of Object.entries(m.pics || {})) pics.set(k, v);
      MAX = m.chat?.words || 200; input.maxLength = MAX; iMod = !!m.chat?.mod; photosHere = !!m.chat?.photos; $('gc-photo-btn').hidden = !photosHere; left();
      for (const x of m.peers) { people.set(x.s, { pub: x.pub, card: x.card }); freshen(x.pub, x.card); }
      const recent = [];
      for (const r of (m.recent || []).filter((r) => okFrom(r.pub))) {
        const text = friend ? await unseal(r.box) : r.text;
        if (typeof text === 'string' && text) recent.push({ ...r, text });
      }
      log.replaceChildren(); lastMsg = null; lastDay = ''; bulk = true;
      if (friend) sys(`Only you and ${nameOf(friend.card)} can read this chat. It’s sealed in your browsers, and waits for them up to 30 days.`, 'sealed', icon('lock', 14));
      if (recent.length) {
        sys(friend || isCafe(circle) ? 'Earlier' : 'Earlier by the fire', 'divider');
        for (const r of recent) message({ id: MID.test(r.id || '') ? r.id : null, pub: r.pub, card: r.card, text: r.text, at: r.at, mine: r.pub === mine.pub, past: true, re: MID.test(r.re || '') ? r.re : undefined, react: r.react, note: r.note, photo: r.photo });
      }
      if (friend) sys(friendHere() ? `${nameOf(friend.card)} is here.` : `${nameOf(friend.card)} isn’t here just now. What you write waits for them.`);
      else if (isCafe(circle)) sys(people.size ? `You pulled up a chair in the Cosmic Cafe. ${people.size === 1 ? nameOf([...people.values()][0].card) + ' is' : people.size + ' others are'} here.` : 'You’re the first one in the Cosmic Cafe just now. Say what you’re making, and it will be here when others come.');
      else sys(people.size ? `You sat down by the fire with ${people.size === 1 ? nameOf([...people.values()][0].card) : `${people.size} others`}.` : 'You sat down by the fire. Nobody else is here yet: share the link and they’ll appear.');
      bulk = false; paintPeople(); paintCount();
      if (restUntil && !m.hushed) rest(0);
      if (m.hushed) rest(m.hushed, true, m.hushed - Date.now() > 864e5 + 6e4);
      if (paused !== !!m.chat?.paused) { pause(!!m.chat?.paused, !!m.chat?.paused); if (!paused) paintRoom(); }
      if (replyTo && !msgs.has(replyTo)) endReply();
      requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; });
      if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
      return;
    }
    // (in the main chat people come and go with every page they open, so only the count and the list say so)
    case 'join': people.set(m.s, { pub: m.pub, card: m.card }); freshen(m.pub, m.card); if (m.pub !== mine.pub && (friend || isPrivate(circle))) sys(friend ? `${nameOf(m.card)} is here.` : `${nameOf(m.card)} sat down by the fire.`); paintPeople(); paintCount(); return;
    case 'leave': { const x = people.get(m.s); people.delete(m.s); writers.delete(m.s); if (x && x.pub !== mine.pub && (friend || isPrivate(circle))) sys(friend ? `${nameOf(x.card)} stepped away.` : `${nameOf(x.card)} went on their way.`); paintPeople(); paintCount(); return; }
    case 'card': { const x = people.get(m.s); if (x) { x.card = m.card; cards.set(x.pub, m.card); freshen(x.pub, m.card); paintPeople(); repaintFaces(x.pub); } return; }
    case 'pic': { if (m.data) pics.set(m.pub, m.data); else pics.delete(m.pub); if (F.get(m.pub)) F.keep(m.pub, { pic: m.data || '' }); repaintFaces(m.pub); return; }
    case 'c': {
      const x = people.get(m.s);
      writers.delete(m.s); if (!friend && !circle) newest = m.at || Date.now(); seen(m.at);
      if (!x || !okFrom(x.pub)) return;
      const text = friend ? await unseal(m.box) : m.text;
      if (typeof text !== 'string' || !text) return;
      message({ id: MID.test(m.id || '') ? m.id : null, pub: x.pub, card: x.card, text, at: m.at || Date.now(), re: MID.test(m.re || '') ? m.re : undefined, note: m.note, photo: m.photo });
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
    case 'photo': {
      const show = asked.get(m.id); asked.delete(m.id);
      let data = friend && m.data ? await unseal(m.data) : m.data;
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data || '')) data = '';
      show?.(data); return;
    }
    case 'nophoto': {
      const was = msgs.get(m.id); takenBack(m.id);
      if (was && was.text !== 'A photo' && !input.value) { input.value = was.text; grow(); left(); }
      toast(m.why === 'many' ? 'That’s enough photos here for now. Try again in an hour.' : 'That photo couldn’t be sent here.'); return;
    }
    case 'x': takenBack(m.id); return;
    case 'down': photoDown(m.id); return;
    case 'w': if (people.has(m.s)) heard(m.s); return;
    case 'e': { const x = people.get(m.s); if (!x || !DOING[m.e] || !okFrom(x.pub)) return; sys(`${nameOf(x.card)} ${DOING[m.e]}`, 'gesture', GLYPH[m.e]); float(m.s, GLYPH[m.e]); return; }
    case 'reported': toast('Thank you for telling the room. They’re muted for you now. If others feel the same, the room asks them to rest for a day.' + (friend ? '' : ' The Garden’s moderators will look too.')); return;
    case 'hushed': if (m.until) rest(m.until, !restUntil || m.by === 'mod', m.by === 'mod'); else if (restUntil) { rest(0); paintRoom(); sys('You can write here again.', 'rest'); } return;
    case 'paused': pause(true, true); return;
    case 'rules': pause(!!m.paused, true); photosHere = !!m.photos; $('gc-photo-btn').hidden = !photosHere; return;
    case 'mod': iMod = !!m.on; if (paused && !restUntil) input.disabled = !iMod; closePops(); paintPeople(); sys(iMod ? 'You’re a moderator here now. Open a message’s menu to take it down or ask someone to rest.' : 'You’re no longer a moderator here.', 'rest'); return;
    case 'modded': toast(m.ok ? (m.do === 'down' ? 'Taken down, for everyone.' : 'They’re resting. They can still read.') : m.error === 'keeper' ? 'They’re on the team, so that can’t be done here.' : m.error === 'gone' ? 'That message has already gone.' : 'That didn’t work. Please try again.'); return;
    case 'quiet': {
      if (!KEY.test(m.pub || '')) return;
      document.querySelectorAll(`.gc-msg[data-pub="${CSS.escape(m.pub)}"]`).forEach((el) => { msgs.delete(el.dataset.id); el.remove(); });
      const x = [...people.values()].find((p) => p.pub === m.pub);
      sys(`A few people asked for quiet, so ${x ? nameOf(x.card) : 'someone'} is resting from this room for a day.`);
      return;
    }
    case 'slow': toast('Slow down a little: messages pause for a few seconds.'); return;
    case 'gone': people.clear(); writers.clear(); paintPeople(); return;
  }
}
/** What the room says about a friend refreshes what you keep of them. */
function freshen(pub, card) {
  const f = F.get(pub);
  if (!f || !card || JSON.stringify(f.card) === JSON.stringify(card)) return;
  F.keep(pub, { card, ...(F.HANDLE.test(card.handle || '') ? { handle: card.handle } : {}) });
  if (friend?.pub === pub) friend.card = card;
}
/** The open chats can be paused by the team: everyone can read, and only the team can write. */
function pause(on, say) {
  if (paused === on) return;
  paused = on;
  if (!restUntil) { input.disabled = on && !iMod; if (input.disabled) input.placeholder = 'The chat is paused for a while'; else paintRoom(); }
  if (say) sys(on ? 'The team has paused this chat for a while. You can still read along, and your friends and private circles are open as always.' : 'The chat is open again.', 'rest');
  left();
}
/** When the room has asked you to rest: you can read along, and write again when the time is over. */
function rest(until, say, byMod) {
  clearTimeout(rest.timer);
  restUntil = until > Date.now() ? until : 0;
  input.disabled = !!restUntil || (paused && !iMod);
  if (restUntil) {
    const far = restUntil - Date.now(), forever = far > 1000 * 864e5, when = new Date(restUntil).toLocaleString([], far > 6 * 864e5 ? { month: 'long', day: 'numeric' } : { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    input.placeholder = forever ? 'Resting' : `Resting until ${when}`;
    if (say) sys(`${byMod ? 'A moderator has asked you to rest here' : 'A few people asked the room for quiet, so you’re resting here'}${forever ? '' : ` until ${when}`}. You can still read along, and your friends and private circles are open as always.`, 'rest');
    if (!forever) rest.timer = setTimeout(() => { rest(0); paintRoom(); }, Math.min(restUntil - Date.now() + 1000, 2 ** 31 - 1));
  }
  left();
}
function stop(keep) {
  line?.close(); line = null; people.clear(); writers.clear();
  if (!keep) { writeSettings({ in: false }); paintGate(); }
}
$('gc-leave').onclick = () => { setLeft(); stop(false); };
$('gc-invite').onclick = async () => {
  const link = `${location.origin}${location.pathname}${circle ? '?circle=' + circle : ''}`;
  const how = await G.shareLink({ url: link, title: 'Garden Chat', text: isCafe(circle) ? 'Come and talk shop with me in the Cosmic Cafe, in the Garden.' : circle ? 'Come and sit with me in our circle in the Garden.' : 'Come and sit by the Campfire Circle with me.' });
  if (how === 'copied') toast(isPrivate(circle) ? 'Link copied. Anyone with it can join this circle.' : 'Link copied. Send it to a friend.'); else if (how === 'no') prompt('Copy this link for your friend:', link);
};
function setCircle(code) {
  code = (code || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (code && !CIRCLE.test(code)) { toast('A circle code is three or more letters, numbers or dashes.'); return false; }
  if (code === circle && line && !friend) return true;
  circle = code; friend = null; pair = '';
  history.replaceState(null, '', location.pathname + (circle ? '?circle=' + circle : ''));
  endReply(); endShot(); closePops();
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
  if (G.profile()?.handle) F.publish(); // (and the card at your friend link)
  if (!line) { paintGate(); return; }
  paintPeople();
  const me = G.profile()?.pub;
  if (me) { cards.set(me, G.publicCard()); repaintFaces(me); }
}
addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)-v1$/.test(e.key)) refresh(); if (e.key === SETTINGS) paintFamSwitch(); if (!e.key || e.key === 'garden-friends-v1') paintFriends(); });
addEventListener('garden-character', refresh);
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile') refresh(); });

// beside another page (ui/garden-ui.js opens it there as ?embed=1): links go to the whole window, and the room fits its frame
if (window.parent !== window && new URLSearchParams(location.search).get('embed') === '1') { document.documentElement.classList.add('g-embedded'); document.head.append(h('base', { target: '_top' })); }

// ---- begin ----------------------------------------------------------------------------------------------------------------
// (the Garden Bell lives on hearth.html: "Ring me" shows once that page is here)
fetch('hearth.html', { method: 'HEAD' }).then((r) => { $('gc-bell').hidden = !r.ok; }, () => {});
left(); paintRoom();
if (plain && phone.matches) pane('list', false);
navigator.clearAppBadge?.().catch(() => {});
if (G && base && G.joined() && plain && !phone.matches && readSettings().in !== false && F.get(last.friend)?.state === 'friend') openFriend(last.friend);
else if (G && base && G.joined() && wanted && !circle) openWanted();
// (someone who has joined walks straight in, until they step out; an invitation does too, unless they stepped out of that circle in this tab)
else if (G && base && G.joined() && (readSettings().in !== false || (circle && leftFrom() !== circle))) start();
else paintGate();
