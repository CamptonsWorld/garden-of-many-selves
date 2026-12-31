// The Garden Party (gather.html): find a fire, sit down, talk, keep notes together and send them to the group's chat.
//
// A group is a circle of Garden Chat seen from the fire: the same room (place "chat", its circle the group's code), so its
// messages, people, Report and blocks are the ones in chat.js, and notes sent from here wait in that chat. The Campfire
// Circle, open to everyone, has a fire too (without shared notes). Voice is world/src/together/voice.js. Everything shown
// from others is set as text.
//   gather.html            the fires to choose from
//   gather.html?circle=x   straight to a group;  gather.html?fire  straight to the Campfire Circle;  ?3d  in the 3D view
// The 3D view (world/src/together/fireside.js) is only another picture behind the same names, panels and buttons. It loads
// when someone asks for it, and the choice is remembered on their device.
import { ROOMS } from './world/src/together/config.js';
import { connect, roomsAddress } from './world/src/together/net.js';
import { createVoice, canTalk, VOICE_NOTE, VOICE_NOTE_RELAY } from './world/src/together/voice.js';
import * as F from './ui/friends.js';

const G = window.GardenProfile, $ = (id) => document.getElementById(id), base = roomsAddress(ROOMS);
const SETTINGS = 'garden-chat-v1', CIRCLE = /^[a-z0-9-]{3,40}$/, MID = /^[a-z0-9]{6,12}$/;
const GESTURES = [['wave', 'Wave', '👋'], ['heart', 'Love', '💛'], ['namaste', 'Namaste', '🙏'], ['clap', 'Clap', '👏'], ['joy', 'Cheer', '✨'], ['bow', 'Bow', '🙇']];
const GLYPH = Object.fromEntries(GESTURES.map(([id, , g]) => [id, g]));
const WHYS = [['unkind', 'Unkind or hurtful'], ['spam', 'Spam'], ['unsafe', 'Feels unsafe'], ['other', 'Something else']];
const KINDS = [['note', 'Note', 'pen'], ['todo', 'To do', 'box'], ['choice', 'Decision', 'star']];
const WORDS = ['moss', 'fern', 'heron', 'lantern', 'willow', 'ember', 'lotus', 'thistle', 'otter', 'sparrow', 'aster', 'brook', 'clover', 'maple', 'pebble', 'wren'];

const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
};
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((x) => x != null && x !== false));
const ICON = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  micoff: '<path d="M9 9.5V6a3 3 0 0 1 6 0v5.5M14 13.7A3 3 0 0 1 9 12M5.5 11.5a6.5 6.5 0 0 0 10.6 5M18.5 11.5a6.4 6.4 0 0 1-.4 2.2M12 18v3M4 4l16 16"/>',
  ear: '<path d="M7 9.5a5 5 0 0 1 10 0c0 3.5-3.5 4-3.5 7a3 3 0 0 1-5.5 1.5M9.8 10a2.3 2.3 0 0 1 4.5-.5c0 1.5-1.5 2-1.5 3.5"/>',
  hand: '<path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-12.2 3L3 13.300a1.5 1.5 0 0 1 2.6-1.5L8 15"/>',
  heart: '<path d="M12 19.5S4.5 15 4.5 9.5A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7.5 1.5C19.5 15 12 19.5 12 19.5z"/>',
  notes: '<path d="M6 3.5h9l4 4v13H6zM15 3.5v4h4M9 12h7M9 16h5"/>',
  chat: '<path d="M20 11.5a7.5 7.5 0 0 1-11 6.600L4.5 19.5l1.3-4A7.5 7.5 0 1 1 20 11.5z"/>',
  more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3.2"/>',
  leave: '<path d="M14 4h3.5A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h9"/>',
  invite: '<circle cx="9.5" cy="8" r="3.6"/><path d="M3 19.5c.4-3.4 3-5.5 6.5-5.5s6.1 2.1 6.5 5.5M18.5 7.5v6M15.5 10.5h6"/>',
  people: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19c.4-3 2.8-5 6-5s5.6 2 6 5M15.5 5.600a3.2 3.2 0 0 1 0 6M17.5 14.300c2 .6 3.3 2.3 3.5 4.7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  pen: '<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/>',
  box: '<rect x="4.5" y="4.5" width="15" height="15" rx="4"/>', ticked: '<rect x="4.5" y="4.5" width="15" height="15" rx="4"/><path d="M8.5 12.300l2.5 2.5 4.8-5.3"/>',
  star: '<path d="M12 4l2.3 5 5.4.6-4 3.7 1.1 5.400L12 16l-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  time: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', walk: '<path d="M3 19c3-6 6-8 9-8s6 2 9 8M12 11V4M12 4l4.5 1.800L12 7.6"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICON[name];
  return s;
}
const settings = () => { try { return JSON.parse(localStorage.getItem(SETTINGS)) || {}; } catch { return {}; } };
const keep = (s) => { try { localStorage.setItem(SETTINGS, JSON.stringify({ ...settings(), ...s })); } catch {} };
const circles = () => (settings().circles || []).filter((c) => CIRCLE.test(c)).slice(0, 8);
const nameOf = (card) => card?.name || card?.id || 'Someone';
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// ---- where we are -----------------------------------------------------------------------------------------------------------
const q = new URLSearchParams(location.search);
let place = null; // { code } while at a fire ('' is the Campfire Circle), null in the lobby
let making = null; // what a new group will be called, until its room has heard
let line = null, group = null, notes = [], timer = null, rest = 0, panel = '', kind = 'note', lastPage = '', unread = { notes: 0, chat: 0 };
const people = new Map(), seats = new Map(); // s -> { pub, card }, s -> its element
const me = () => G.profile();
const quiet = (pub) => !!pub && (me()?.muted.includes(pub) || me()?.blocked.includes(pub));
const isHost = () => !!group && group.host === me()?.pub;
const title = () => (!place?.code ? 'The Campfire Circle' : group?.name || settings().names?.[place.code] || 'Your group');
const VIEW3D = new URLSearchParams(location.search).get('3d');
const linkOf = () => `${location.origin}${location.pathname}${place.code ? '?circle=' + place.code : '?fire'}`;

const voice = createVoice({
  send: (m) => !!line?.send(m), quietFor: quiet,
  onChange: () => { paintTalk(); paintSeats(); if (panel === 'people') paintPeople(); stayAwake(); },
  onTalk: (s, on) => { seats.get(s)?.classList.toggle('talk', on); round?.talk(s, on); paintState(); },
  onTrouble: (why, n) => toast(why === 'full' ? `${n} people are talking already. You can listen in as soon as someone steps out, and write in the chat.` : why === 'mic-gone' ? 'Your microphone stopped, so you’re muted.' : 'Tap anywhere to hear the others.'),
});

// ---- the lobby ---------------------------------------------------------------------------------------------------------------
let board = null, boardTimer = 0;
async function readBoard() {
  clearTimeout(boardTimer);
  if (place || !base) return;
  if (!document.hidden) {
    try { const r = await fetch(base.replace(/^ws/, 'http') + '/party'); if (r.ok) board = await r.json(); } catch {}
    if (!place) paintFires();
  }
  boardTimer = setTimeout(readBoard, 20e3);
}
function fireRow({ code, name, sub, n, voice: v, art = 'campfire-path-small' }) {
  return h('li', h('button.gp-fire', { type: 'button', onclick: () => go(code) }, h('img', { src: `art/${art}.webp`, alt: '' }),
    h('span', h('b', { text: name }), sub ? h('small', { text: sub }) : null), n ? h('em', { text: v ? `${n} here, ${v} in voice` : `${n} here` }) : null));
}
function paintFires() {
  const names = settings().names || {}, mine = circles(), open = (board?.groups || []).filter((g) => CIRCLE.test(g.code || ''));
  const live = new Map(open.map((g) => [g.code, g]));
  fill($('gp-fires'),
    fireRow({ code: '', name: 'The Campfire Circle', sub: 'Everyone is welcome', n: board?.fire?.n, voice: board?.fire?.voice, art: 'campfire-small' }),
    open.filter((g) => !mine.includes(g.code)).map((g) => fireRow({ code: g.code, name: String(g.name || 'A group'), sub: String(g.about || 'Open to anyone at the party'), n: g.n, voice: g.voice })),
    mine.length ? h('li', h('h2', { text: 'Your groups' })) : null,
    mine.map((c) => fireRow({ code: c, name: names[c] || c, sub: '', n: live.get(c)?.n, voice: live.get(c)?.voice, art: 'campfire-room-small' })));
}
function lobby(text) {
  place = null; group = null; making = null;
  document.body.dataset.view = 'lobby'; $('gp-lobby').hidden = false; $('gp-room').hidden = true; $('gp-door').hidden = true; $('gp-find').hidden = false; $('gp-new').hidden = true; $('gp-start').hidden = false;
  $('gp-title').textContent = 'The Garden Party'; $('gp-lead').textContent = text || 'Pick a fire, sit down and talk.';
  document.title = 'The Garden Party · Garden of Many Selves';
  history.replaceState(null, '', location.pathname);
  if (!G || !base) { $('gp-find').hidden = true; $('gp-lead').textContent = base ? 'The party couldn’t load here. Try reloading the page.' : 'The Garden Party opens soon.'; return; }
  paintFires(); readBoard();
}
$('gp-start').onclick = () => { $('gp-new').hidden = false; $('gp-start').hidden = true; $('gp-new-name').focus(); };
$('gp-new-no').onclick = () => { $('gp-new').hidden = true; $('gp-start').hidden = false; $('gp-start').focus(); };
$('gp-new').onsubmit = (e) => {
  e.preventDefault();
  const r = crypto.getRandomValues(new Uint32Array(4)), name = $('gp-new-name').value.trim() || 'Our group';
  // (long enough that nobody finds a private group by guessing)
  go(`${WORDS[r[0] % 16]}-${WORDS[r[1] % 16]}-${r[2].toString(36).padStart(7, '0').slice(-7)}`, { name, open: e.target.elements.who.value === 'open' });
};

/** To a fire: straight in for someone who has joined, or after their name. */
function go(code, fresh = null) {
  place = { code }; making = fresh; clearTimeout(boardTimer);
  history.replaceState(null, '', linkOf());
  if (G.joined()) return sitDown();
  $('gp-title').textContent = 'Sit by the fire'; $('gp-lead').textContent = fresh ? 'First, who are you?' : code ? 'You’re invited. First, who are you?' : 'First, who are you?';
  $('gp-find').hidden = true; $('gp-door').hidden = false;
  fill($('gp-door'), G.joinForm({ submitText: 'Sit down', onDone: sitDown }));
}

// ---- at the fire ---------------------------------------------------------------------------------------------------------------
function sitDown() {
  document.body.dataset.view = 'room'; $('gp-lobby').hidden = true; $('gp-room').hidden = false;
  group = null; notes = []; timer = null; rest = 0; lastPage = ''; unread = { notes: 0, chat: 0 };
  $('gp-chat').replaceChildren(); $('gp-seats').replaceChildren(); seats.clear(); people.clear();
  $('gp-b-notes').hidden = !place.code;
  if (place.code) keep({ circles: [place.code, ...circles().filter((c) => c !== place.code)].slice(0, 8) });
  showPanel(matchMedia('(min-width:821px)').matches ? (place.code ? 'notes' : 'chat') : '');
  paintAll(); say('Finding the fire…'); paintView();
  const l = connect({ base, place: 'chat', circle: place.code, stay: true, on: (type, m) => { if (!line || l === line) hear(type, m); } });
  line = l;
  if (wants3d()) enter3d();
}
function getUp(text) {
  voice.leave(); const l = line; line = null; l?.close(); leave3d();
  people.clear(); stayAwake(); closePops(); lobby(text);
}
let status = '';
const say = (t) => { status = t; paintState(); };
function hear(type, m) {
  voice.handle(type, m);
  switch (type) {
    case 'status':
      if (m.state === 'connecting') say('Finding the fire…');
      else if (m.state === 'waiting') say(`Lost the others for a moment. Trying again in ${m.seconds} s`);
      else if (m.state === 'moved') getUp('You’re at the fire, or in this chat, in another tab.');
      else if (m.state === 'nokey') getUp('The fire didn’t know you just now. Try reloading the page.');
      else if (m.state === 'refused') getUp(m.why === 'out' ? 'You were asked to leave this group for today.' : 'The fire didn’t know you just now. Try reloading the page.');
      else if (m.state === 'open') say('');
      return;
    case 'welcome': {
      people.clear(); for (const x of m.peers) people.set(x.s, { pub: x.pub, card: x.card });
      group = m.group || null; notes = (Array.isArray(m.notes) ? m.notes : []).filter(goodNote); setTimer(m.timer, m.now);
      if (making) { line.send({ t: 'group', name: making.name, open: making.open }); making = null; if (matchMedia('(min-width:821px)').matches) invite(); }
      remember();
      $('gp-chat').replaceChildren();
      for (const r of m.recent || []) if (!quiet(r.pub)) message({ ...r, mine: r.pub === me().pub, past: true });
      if (m.hushed) resting(m.hushed);
      paintAll(); $('gp-chat').scrollTop = 1e6;
      return;
    }
    case 'gone': people.clear(); paintSeats(); return;
    case 'join': people.set(m.s, { pub: m.pub, card: m.card }); paintSeats(); paintState(); if (panel === 'people') paintPeople(); if (!quiet(m.pub)) toast(`${nameOf(m.card)} sat down.`); return;
    case 'leave': people.delete(m.s); paintSeats(); paintState(); if (panel === 'people') paintPeople(); return;
    case 'card': { const x = people.get(m.s); if (x) { x.card = m.card; repaint(x.pub); } return; }
    case 'pic': repaint(m.pub); return;
    case 'c': { const x = people.get(m.s); if (x && !quiet(x.pub)) { message({ ...m, pub: x.pub, card: x.card }); if (!m.note) bubble(m.s, m.text); } return; }
    case 'e': { const x = people.get(m.s); if (x && !quiet(x.pub)) { float(m.s, GLYPH[m.e]); round?.gesture(m.s, m.e); } return; }
    case 'group': if (m.group) { group = m.group; remember(); paintHead(); paintNotes(); paintMore(); } return;
    case 'n':
      if (m.clear) { notes = []; toast('A fresh page.'); }
      else if (m.drop) notes = notes.filter((n) => n.id !== m.drop);
      else if (goodNote(m.line) && !me().blocked.includes(m.line.pub)) {
        const i = notes.findIndex((n) => n.id === m.line.id);
        if (i >= 0) notes[i] = m.line; else { notes.push(m.line); if (panel !== 'notes' && m.line.pub !== me().pub) { unread.notes++; paintDots(); } }
        paintNotes(i < 0); return;
      }
      paintNotes(); return;
    case 'nfull': toast('This page is full. Send it to the chat, then start a new one.'); return;
    case 'timer': setTimer(m.timer, m.now); toast(m.timer ? `${m.by} set ${m.timer.min} minutes.` : 'The timer is off.'); return;
    case 'hushed': resting(m.until); return;
    case 'reported': toast('Thank you for telling us. They’re muted for you now.'); return;
    case 'quiet': toast('A few people asked for quiet, so someone is resting from this fire for a day.'); return;
    case 'slow': toast('Slow down a little: messages pause for a few seconds.'); return;
  }
}
const goodNote = (n) => !!n && MID.test(n.id || '') && typeof n.text === 'string';
function remember() { if (place?.code && group?.name) keep({ names: { ...Object.fromEntries(Object.entries(settings().names || {}).filter(([c]) => circles().includes(c))), [place.code]: group.name } }); }
function resting(until) { rest = until > Date.now() ? until : 0; paintTalk(); toast('A few people asked for quiet, so you’re resting at this fire for a day. You can still read along.'); }

function paintAll() { paintHead(); paintTalk(); paintSeats(); paintNotes(); paintPeople(); paintState(); paintDots(); paintMore(); }
function paintHead() { $('gp-name').textContent = title(); document.title = `${title()} · The Garden Party`; }
function paintState() {
  const talking = [];
  if (voice.of(line?.you).talk) talking.push('You');
  for (const [s, x] of people) if (voice.of(s).talk && !quiet(x.pub)) talking.push(nameOf(x.card));
  const n = people.size + 1;
  $('gp-state').textContent = status || (talking.length ? (talking.length === 1 ? `${talking[0]} ${talking[0] === 'You' ? 'are' : 'is'} talking` : talking.length === 2 ? `${talking[0]} and ${talking[1]} are talking` : 'Several people are talking') : n === 1 ? 'Just you, for now. Invite someone.' : `${n} around the fire`);
}

// ---- the seats: everyone in a ring round the painted fire --------------------------------------------------------------------
const face = (card, pub, size) => { const el = G.avatar({ card: card || {}, pub, photo: pub === me()?.pub ? G.photo() : line?.pics.get(pub) || '', size, className: 'gp-av' }); return el; };
function paintSeats() {
  if (!place || !line) return;
  const list = [[line.you || 'me', me()?.pub, G.publicCard()], ...[...people].filter(([, x]) => !me().blocked.includes(x.pub)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([s, x]) => [s, x.pub, x.card])];
  const hands = list.map(([s]) => [s, voice.of(s).hand]).filter(([, t]) => t).sort((a, b) => a[1] - b[1]).map(([s]) => s);
  for (const [s, el] of seats) if (!list.some(([x]) => x === s)) { el.remove(); seats.delete(s); }
  for (const [s, pub, card] of list) {
    let el = seats.get(s);
    const v = voice.of(s), mine = pub === me().pub, name = mine ? 'You' : nameOf(card);
    if (!el) {
      el = h('li.gp-seat.new', h('div.gp-over'), h('button', { type: 'button', onclick: () => { if (mine) G.openJoin({ onDone: refresh }); else { showPanel('people'); person(s, true); } } }));
      el.dataset.pub = pub; el.lastChild.append(face(card, pub, 84)); seats.set(s, el); $('gp-seats').append(el);
    }
    el.classList.toggle('talk', v.talk && !quiet(pub));
    el.classList.toggle('far', !mine && voice.on && !v.on);
    const muted = quiet(pub) || (v.on && !v.mic);
    fill(el.firstChild, card.ai ? h('i', { text: 'AI' }) : null, h('span', { text: name }), muted ? Object.assign(h('b.off', icon('micoff'))) : v.on ? icon('mic') : null);
    el.children[1].setAttribute('aria-label', `${name}${mine ? ': change your picture or name' : ''}${v.on ? (v.mic ? ', in the voice' : ', muted') : ''}${v.trouble ? ', can’t be reached by voice' : ''}${v.hand ? ', hand up' : ''}`);
    el.querySelector('.gp-raised')?.remove();
    if (v.hand) el.append(h('span.gp-raised', { 'aria-hidden': 'true' }, icon('hand'), hands.length > 1 ? String(hands.indexOf(s) + 1) : ''));
  }
  if (round) round.seat(list.map(([s, pub, card]) => ({ s, pub, card, el: seats.get(s), talk: voice.of(s).talk, hand: !!voice.of(s).hand, quiet: quiet(pub) })));
  else arrange(list.map(([s]) => seats.get(s)));
  requestAnimationFrame(() => requestAnimationFrame(() => $('gp-seats').querySelectorAll('.new').forEach((el) => el.classList.remove('new'))));
}
function arrange(els = [...seats.values()]) {
  const st = $('gp-stage'), W = st.clientWidth, H = st.clientHeight, n = els.length;
  if (round || !W || !H || !n) return;
  // (where the painted fire is, however the painting is cut)
  const k = Math.max(W / 1670, H / 941), fx = W / 2 - 0.004 * 1670 * k, fy = H - 941 * k * 0.29;
  st.style.setProperty('--fx', `${fx}px`); st.style.setProperty('--fy', `${fy}px`);
  const top = 118, low = H - 46, cy = Math.min(fy, (top + low) / 2 + (low - top) * 0.12);
  const rx = Math.min(W / 2 - 52, 460), up = Math.max(30, cy - top), down = Math.max(30, low - cy);
  // (a tall narrow picture with many people has room above and below, so the ring stands up)
  const tall = rx < 230 && n > 5, ry = (sin) => (sin > 0 ? Math.min(down, rx * (tall ? 1.15 : 0.5)) : Math.min(up, rx * (tall ? 1.35 : 0.46)));
  // (evenly spaced along the ring, starting with you at the front)
  const at = (a) => [fx + Math.cos(a) * rx, cy + Math.sin(a) * ry(Math.sin(a))], ring = [0];
  for (let i = 1; i <= 180; i++) { const [x, y] = at(Math.PI / 2 + ((i - 1) / 90) * Math.PI), [u, v] = at(Math.PI / 2 + (i / 90) * Math.PI); ring.push(ring[i - 1] + Math.hypot(u - x, v - y)); }
  const size = Math.max(38, Math.min(86, (ring[180] / n) * 0.58, H / 5));
  els.forEach((el, i) => {
    const want = (i / n) * ring[180], j = Math.max(1, ring.findIndex((d) => d >= want)), a = Math.PI / 2 + ((i ? j - 1 + (want - ring[j - 1]) / (ring[j] - ring[j - 1]) : 0) / 90) * Math.PI, sin = Math.sin(a), [x, y] = at(a);
    el.style.setProperty('--s', `${Math.round(size * (0.9 + 0.1 * sin))}px`);
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    el.style.zIndex = String(10 + Math.round(sin * 9));
  });
}
new ResizeObserver(() => arrange()).observe($('gp-stage'));
// (the room begins under the Garden's top bar, however tall it is here)
const top = document.querySelector('header.bar');
if (top) new ResizeObserver(() => document.body.style.setProperty('--g-bar', `${Math.round(top.getBoundingClientRect().bottom)}px`)).observe(top);
function repaint(pub) { for (const [s, el] of seats) if (el.dataset.pub === pub) el.children[1].replaceChildren(face(pub === me().pub ? G.publicCard() : people.get(s)?.card, pub, 84)); paintSeats(); if (panel === 'people') paintPeople(); }
function float(s, glyph) { const el = seats.get(s); if (!el || !glyph) return; const f = h('span.gp-float', { text: glyph, 'aria-hidden': 'true' }); el.append(f); setTimeout(() => f.remove(), 2400); }
function bubble(s, text) { const el = seats.get(s); if (!el) return; el.querySelector('.gp-word')?.remove(); const p = h('p.gp-word', { text, 'aria-hidden': 'true' }); el.append(p);
  // (kept inside the picture)
  const r = p.getBoundingClientRect(), st = $('gp-stage').getBoundingClientRect(), off = Math.max(0, st.left + 8 - r.left) - Math.max(0, r.right - st.right + 8);
  if (off) p.style.marginLeft = `${off}px`;
  setTimeout(() => p.remove(), 3500 + Math.min(5000, text.length * 60)); }

// ---- the 3D view --------------------------------------------------------------------------------------------------------------
let round = null, made3d = null, asked3d = false; // (round: the 3D fire while it shows; made3d: the one built, kept for next time)
const wants3d = () => (VIEW3D !== null ? VIEW3D !== '0' : !!settings().fire3d) && !asked3d;
function paintView(busy) {
  const b = $('gp-view'); b.disabled = !!busy;
  b.textContent = busy ? 'Opening 3D…' : round ? 'Painted view' : '3D view';
}
async function enter3d() {
  asked3d = true; paintView(true);
  try {
    if (!made3d) {
      const { createFireside } = await import('./world/src/together/fireside.js');
      made3d = await createFireside({ stage: $('gp-stage'), photoOf: (pub) => (pub === me()?.pub ? G.photo() : line?.pics.get(pub) || ''), onLost: () => { leave3d(); made3d = null; toast('The 3D view stopped, so here is the painted fire.'); } });
    }
    if (!place || !line) return paintView();
    round = made3d; paintSeats();
    if (await round.start() && place) document.body.dataset.look = '3d'; else leave3d();
  } catch (e) { console.warn('[party] 3D', e); leave3d(); made3d = null; toast('3D couldn’t open here, so here is the painted fire.'); }
  paintView();
}
function leave3d() {
  delete document.body.dataset.look; asked3d = false;
  if (!round) return;
  const r = round; round = null; r.stop(); r.clear();
  for (const el of seats.values()) { el.removeAttribute('style'); el.classList.remove('there'); }
  arrange(); paintView();
}
$('gp-view').onclick = () => { if (round) { keep({ fire3d: false }); leave3d(); asked3d = true; paintView(); } else { keep({ fire3d: true }); enter3d(); } };

// ---- voice --------------------------------------------------------------------------------------------------------------------
function tool(id, glyph, label, extra) { fill($(id), icon(glyph), h('span', { text: label }), extra); }
function paintTalk() {
  const b = $('gp-talk');
  if (!voice.on) { delete b.dataset.mic; tool('gp-talk', 'mic', 'Talk'); }
  else if (voice.mic) { b.dataset.mic = 'on'; tool('gp-talk', 'mic', 'Mute'); }
  else { b.dataset.mic = 'off'; tool('gp-talk', 'micoff', 'Unmute'); }
  b.disabled = !!rest;
  $('gp-hand').setAttribute('aria-pressed', String(voice.hand)); tool('gp-hand', 'hand', voice.hand ? 'Lower' : 'Hand');
}
$('gp-talk').onclick = () => {
  if (!line?.open) return toast('Still finding the fire. Try again in a moment.');
  if (voice.on) return setMic(!voice.mic);
  if (!canTalk()) return toast('This browser can’t do voice here. You can still write in the chat and the notes.');
  if (settings().voiceOk) return talk(true);
  ask('Talk with the others', h('p', { text: voice.relay ? VOICE_NOTE_RELAY : VOICE_NOTE }), h('p', { text: 'Your browser will ask for your microphone.' }),
    h('div.gp-center', h('button.button.primary', { type: 'button', text: 'Talk', onclick: () => { $('gp-ask').close(); keep({ voiceOk: true }); talk(true); } }), h('button.button', { type: 'button', text: 'Just listen', onclick: () => { $('gp-ask').close(); talk(false); } })));
};
async function talk(mic) {
  try { await voice.join({ mic }); if (!mic) toast('You’re listening. Tap Unmute when you’d like to talk.'); }
  catch (e) { micTrouble(e); if (!voice.on) voice.join({ mic: false }).catch(() => {}); }
}
async function setMic(on) { try { await voice.setMic(on); } catch (e) { micTrouble(e); } }
const micTrouble = (e) => toast(e?.name === 'NotAllowedError' ? 'Your browser said no to the microphone. Allow it in the address bar to talk. You can listen meanwhile.' : 'No microphone was found. You can listen meanwhile.');
$('gp-hand').onclick = () => { if (line?.open) voice.setHand(!voice.hand); };
// (M mutes, and holding Space talks while muted)
let held = false;
const typing = (e) => e.target.closest?.('input,textarea,select,dialog,[contenteditable]');
addEventListener('keydown', (e) => {
  if (!line || typing(e) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !voice.on) return;
  if (e.key.toLowerCase() === 'm') setMic(!voice.mic);
  else if (e.code === 'Space' && !voice.mic && !e.target.closest?.('button,a,summary')) { e.preventDefault(); held = true; setMic(true); }
});
addEventListener('keyup', (e) => { if (e.code === 'Space' && held) { held = false; setMic(false); } });
addEventListener('blur', () => { if (held) { held = false; setMic(false); } });
// a phone keeps its screen on while you're in the voice
let awake = null;
async function stayAwake() {
  if (voice.on && !awake && !document.hidden) { awake = 'asking'; try { awake = await navigator.wakeLock.request('screen'); awake.onrelease = () => { awake = null; }; } catch { awake = null; } }
  else if (!voice.on && awake?.release) { awake.release(); awake = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { stayAwake(); if (!place) readBoard(); } });

// ---- gestures, more, invite, leaving ------------------------------------------------------------------------------------------
tool('gp-wave', 'heart', 'React'); tool('gp-more', 'more', 'More'); tool('gp-leave', 'leave', 'Leave');
fill($('gp-invite'), icon('invite'), 'Invite'); fill($('gp-close'), icon('x')); fill($('gp-note-add'), icon('up')); fill($('gp-text-send'), icon('up'));
fill($('gp-waves'), GESTURES.map(([id, label, g]) => h('button', { type: 'button', role: 'menuitem', onclick: () => { if (line?.send({ t: 'e', e: id })) { float(line.you, g); round?.gesture(line.you, id); } } }, h('span', { text: g, 'aria-hidden': 'true' }), label)));
const POPS = [['gp-wave', 'gp-waves'], ['gp-more', 'gp-mores']];
function closePops() { for (const [b, p] of POPS) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } }
for (const [b, p] of POPS) $(b).onclick = (e) => {
  e.stopPropagation(); const open = $(p).hidden; closePops(); if (!open) return;
  if (p === 'gp-mores') paintMore();
  $(p).hidden = false; $(b).setAttribute('aria-expanded', 'true'); $(p).querySelector('button')?.focus({ preventScroll: true });
};
addEventListener('click', (e) => { if (!e.target.closest?.('.gp-pop')) closePops(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePops(); });
function paintMore() {
  if (!place) return;
  const item = (glyph, text, onclick) => h('button', { type: 'button', role: 'menuitem', onclick: () => { closePops(); onclick(); } }, icon(glyph), text);
  fill($('gp-mores'), item('people', 'People', () => showPanel('people')),
    voice.on ? item('ear', 'Step out of the voice', () => voice.leave()) : null,
    place.code ? h('button', { type: 'button', disabled: true, style: 'cursor:default' }, icon('time'), timer ? 'Timer running' : 'Set a timer') : null,
    place.code ? h('div.gp-mins', timer ? h('button', { type: 'button', text: 'Stop it', onclick: () => { closePops(); line?.send({ t: 'timer', min: 0 }); } }) : [5, 10, 20, 45].map((n) => h('button', { type: 'button', text: `${n} min`, onclick: () => { closePops(); line?.send({ t: 'timer', min: n }); } }))) : null,
    place.code ? h('a', { href: `world/index.html?circle=${place.code}`, role: 'menuitem' }, icon('walk'), 'Walk the 3D Garden together') : null,
    h('a', { href: `chat.html${place.code ? '?circle=' + place.code : ''}`, role: 'menuitem' }, icon('chat'), 'Open in Garden Chat'),
    isHost() ? item('pen', 'Name and who can find it', change) : null);
}
function ask(heading, ...kids) { const d = $('gp-ask'); fill(d, h('button.gp-icon.gp-close', { type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, icon('x')), h('h2', { id: 'gp-ask-title', text: heading }), kids); if (!d.open) d.showModal(); }
$('gp-ask').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
function change() {
  const name = h('input', { type: 'text', maxlength: '40', value: group.name, 'aria-label': 'Name' }), pick = (v, t, s, on) => h('label.gp-pick', h('input', { type: 'radio', name: 'who2', value: v, checked: on }), h('span', h('b', { text: t }), h('small', { text: s })));
  const box = h('fieldset', pick('link', 'People with the link', 'You send it to them.', !group.open), pick('open', 'Anyone at the party', 'It shows in the list while someone is in it.', group.open));
  ask('Your group', name, box, h('div.gp-center', h('button.button.primary', { type: 'button', text: 'Save', onclick: () => { line?.send({ t: 'group', name: name.value.trim() || group.name, about: group.about, open: box.querySelector(':checked').value === 'open' }); $('gp-ask').close(); } })));
}
async function share() {
  const url = linkOf(), text = `Come sit by the fire: ${title()}`;
  if (G.shareLink) { const r = await G.shareLink({ url, title: title(), text }); if (r === 'copied') toast('Link copied. Send it to anyone you like.'); return; }
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ url, title: title(), text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to anyone you like.'); } catch { prompt('Copy this link:', url); }
}
function invite() {
  if (!place) return;
  const friends = F.all().filter((f) => f.state === 'friend' && !quiet(f.pub) && ![...people.values()].some((x) => x.pub === f.pub));
  ask('Invite someone', h('p', { text: place.code ? 'Anyone with the link can sit down with you.' : 'Everyone is welcome at the Campfire Circle.' }),
    h('div.gp-center', h('button.button.primary', { type: 'button', text: 'Share the link', onclick: async () => { $('gp-ask').close(); await share(); } })),
    friends.length ? h('ul', friends.slice(0, 40).map((f) => h('li', G.avatar({ card: f.card || {}, pub: f.pub, photo: f.pic || '', size: 38 }), h('b', { text: nameOf(f.card) }),
      h('button.button.gp-small', { type: 'button', text: 'Invite', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Asking…'; b.textContent = (await tellFriend(f)) ? 'Invited' : 'Try again'; b.disabled = b.textContent === 'Invited'; } })))) : null);
}
$('gp-invite').onclick = invite;
/** An invitation in your private chat with a friend, sealed like any other message there (and their Garden Bell may ring). */
async function tellFriend(f) {
  try {
    const box = await G.sealFor(f.pub, `Come sit with us by the fire: ${title()} ${linkOf()}`.slice(0, 200)), circle = await F.pairCode(me().pub, f.pub);
    return await new Promise((res) => {
      let l = null;
      const done = (ok) => { setTimeout(() => l?.close(), 500); res(ok); };
      l = connect({ base, place: 'dm', circle, stay: true, hello: { with: f.pub }, on: (t, m) => { if (t === 'welcome') setTimeout(() => done(l.send({ t: 'c', id: newId(), box })), 0); else if (t === 'status' && ['refused', 'nokey', 'moved'].includes(m.state)) done(false); } });
      setTimeout(() => done(false), 8000);
    });
  } catch { return false; }
}
$('gp-leave').onclick = () => {
  if (place.code && notes.length && pages().join() !== lastPage) {
    return ask('Send the notes to the group chat?', h('p', { text: 'They’ll wait there for everyone, for 30 days.' }), h('div.gp-center',
      h('button.button.primary', { type: 'button', text: 'Send and leave', onclick: async (e) => { e.currentTarget.disabled = true; const ok = await sendNotes(); $('gp-ask').close(); if (ok) getUp('Until next time. The notes are in your group’s chat.'); } }),
      h('button.button', { type: 'button', text: 'Just leave', onclick: () => { $('gp-ask').close(); getUp('Until next time.'); } })));
  }
  getUp('Until next time.');
};

// ---- the panel -------------------------------------------------------------------------------------------------------------------
const TABS = [['notes', 'Notes'], ['chat', 'Chat'], ['people', 'People']];
fill($('gp-tabs'), TABS.map(([id, label]) => h('button', { type: 'button', role: 'tab', id: `gp-t-${id}`, 'aria-controls': `gp-tab-${id}`, text: label, onclick: () => showPanel(id) })));
function showPanel(id) {
  panel = id; $('gp-panel').hidden = !id;
  for (const [t] of TABS) { $(`gp-tab-${t}`).hidden = t !== id; $(`gp-t-${t}`).setAttribute('aria-selected', String(t === id)); }
  $('gp-t-notes').hidden = !place?.code;
  if (id in unread) unread[id] = 0;
  for (const t of ['notes', 'chat']) $(`gp-b-${t}`).setAttribute('aria-pressed', String(t === id));
  paintDots(); if (id === 'people') paintPeople();
  if (id === 'chat') $('gp-chat').scrollTop = 1e6;
  if (id === 'notes') $('gp-notes').scrollTop = 1e6;
}
function paintDots() { for (const [t, g, l] of [['notes', 'notes', 'Notes'], ['chat', 'chat', 'Chat']]) tool(`gp-b-${t}`, g, l, unread[t] ? h('i.gp-dot', { style: 'font-style:normal', text: String(Math.min(99, unread[t])), 'aria-label': `${unread[t]} new` }) : null); }
for (const t of ['notes', 'chat']) $(`gp-b-${t}`).onclick = () => { showPanel(panel === t ? '' : t); if (panel && matchMedia('(hover:hover)').matches) $(t === 'notes' ? 'gp-note' : 'gp-text').focus({ preventScroll: true }); };
$('gp-close').onclick = () => showPanel('');

// notes: a line at a time, so nobody types over anybody
function paintKinds() { fill($('gp-kinds'), KINDS.map(([id, label, g]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(kind === id), onclick: () => { kind = id; paintKinds(); $('gp-note').focus({ preventScroll: true }); } }, icon(g), label))); $('gp-note').placeholder = { note: 'Write a note for everyone', todo: 'Who will do what?', choice: 'What did you decide?' }[kind]; }
paintKinds();
function paintNotes(added) {
  const ul = $('gp-notes'), low = added || ul.scrollHeight - ul.scrollTop - ul.clientHeight < 60, was = ul.scrollTop;
  fill(ul, notes.length ? notes.map((n) => h('li.gp-note' + (n.done ? '.done' : ''),
    n.kind === 'todo' ? h('button', { type: 'button', role: 'checkbox', 'aria-checked': String(!!n.done), 'aria-label': `Done: ${n.text}`, onclick: () => line?.send({ t: 'n', do: 'edit', id: n.id, done: !n.done }) }, icon(n.done ? 'ticked' : 'box')) : h('span', { title: n.kind === 'choice' ? 'Decision' : null }, icon(n.kind === 'choice' ? 'star' : 'pen')),
    h('p', h('span', { text: n.text }), h('small', { text: `${n.kind === 'choice' ? 'Decision · ' : ''}${n.pub === me()?.pub ? 'You' : n.by} · ${clock(n.at)}` })),
    n.pub === me()?.pub || isHost() ? h('button.gp-icon', { type: 'button', 'aria-label': `Remove: ${n.text}`, onclick: () => line?.send({ t: 'n', do: 'drop', id: n.id }) }, icon('x')) : null))
    : h('li.gp-none', { text: 'Nothing yet. Whatever anyone writes here, everyone sees.' }));
  ul.scrollTop = low ? 1e6 : was;
  for (const id of ['gp-send', 'gp-save']) $(id).disabled = !notes.length;
  $('gp-fresh').hidden = !notes.length || (!!group && !isHost());
}
$('gp-add').onsubmit = (e) => {
  e.preventDefault(); const text = $('gp-note').value.trim(); if (!text) return;
  if (line?.send({ t: 'n', do: 'add', id: newId(), text, kind })) $('gp-note').value = ''; else toast('Not connected just now. Your words are still in the box.');
};
/** The notes as plain text, in as many pages as they need: decisions first, then what's to do, then the rest. */
function pages() {
  const part = (head, list, f) => (list.length ? [head, ...list.map(f), ''] : []);
  const rows = [...part('Decisions', notes.filter((n) => n.kind === 'choice'), (n) => `• ${n.text}`), ...part('To do', notes.filter((n) => n.kind === 'todo'), (n) => `${n.done ? '☑' : '☐'} ${n.text}`), ...part('Notes', notes.filter((n) => n.kind === 'note'), (n) => `• ${n.text} (${n.by})`)];
  const out = ['']; for (const r of rows) { if (out.at(-1).length + r.length > 5500) out.push(''); out[out.length - 1] += r + '\n'; }
  return out.map((p) => p.trim()).filter(Boolean);
}
async function sendNotes() {
  const list = pages(), day = new Date().toLocaleDateString([], { month: 'short', day: 'numeric' });
  for (const [i, text] of list.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 1900));
    const heading = `${title()}, ${day}${list.length > 1 ? ` (${i + 1} of ${list.length})` : ''}`.slice(0, 60), m = { t: 'c', id: newId(), text: `Notes: ${heading}`, note: { title: heading, text } };
    if (rest || !line?.send(m)) { toast('Not connected just now. The notes are still here.'); return false; }
    message({ ...m, at: Date.now(), pub: me().pub, card: G.publicCard(), mine: true });
  }
  lastPage = list.join(); return true;
}
$('gp-send').onclick = async () => { $('gp-send').disabled = true; if (await sendNotes()) toast('Sent. Everyone in the group finds the notes in the chat.'); $('gp-send').disabled = !notes.length; };
$('gp-save').onclick = () => { const a = h('a', { href: URL.createObjectURL(new Blob([`${title()}, ${new Date().toLocaleString()}\n\n${pages().join('\n\n')}\n`], { type: 'text/plain' })), download: `${title().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'group'}-notes.txt` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
$('gp-fresh').onclick = () => {
  const clear = () => { $('gp-ask').close(); line?.send({ t: 'n', do: 'clear' }); };
  ask('Start a new page?', h('p', { text: pages().join() === lastPage ? 'These notes are in the group chat, so nothing is lost.' : 'These notes haven’t been sent to the group chat. They’ll be gone for everyone.' }), h('div.gp-center', h('button.button.primary', { type: 'button', text: 'New page', onclick: clear }), h('button.button', { type: 'button', text: 'Keep these', onclick: () => $('gp-ask').close() })));
};

// chat: the group's own chat, as it is in Garden Chat
function message({ id, text, at, pub, card, mine, note, past }) {
  const ol = $('gp-chat'), low = mine || ol.scrollHeight - ol.scrollTop - ol.clientHeight < 80, last = ol.lastElementChild;
  const page = note && typeof note.text === 'string';
  if (page) lastPage = note.text;
  ol.append(h('li.gp-msg' + (mine ? '.mine' : ''), { 'data-pub': pub, 'data-id': id, title: clock(at || Date.now()) }, !mine && last?.dataset.pub !== pub ? h('b', { text: nameOf(card) }) : null,
    page ? h('details.gp-page', h('summary', { text: String(note.title || 'Notes') }), h('div', { text: note.text })) : h('p', { text })));
  while (ol.children.length > 120) ol.firstElementChild.remove();
  if (low) ol.scrollTop = 1e6;
  if (!past && !mine && panel !== 'chat') { unread.chat++; paintDots(); }
}
$('gp-say').onsubmit = (e) => {
  e.preventDefault(); const text = $('gp-text').value.replace(/\s+/g, ' ').trim(); if (!text) return;
  if (rest) return resting(rest);
  const m = { t: 'c', id: newId(), text };
  if (line?.send(m)) { $('gp-text').value = ''; message({ ...m, at: Date.now(), pub: me().pub, card: G.publicCard(), mine: true }); bubble(line.you, text); } else toast('Not connected just now. Your words are still in the box.');
};

// people
function paintPeople() {
  if (!place || !line) return;
  const row = (s, pub, card, mine) => {
    const v = voice.of(s), bits = [v.trouble ? 'their network or yours blocks the voice' : v.on ? (v.mic ? 'in the voice' : 'muted') : 'reading along', v.hand ? 'hand up' : '', card.ai ? `AI familiar of ${card.ai.name}` : '', group?.host === pub ? 'made this group' : '', !mine && quiet(pub) ? 'muted by you' : ''].filter(Boolean).join(' · ');
    return h('li.gp-person', { 'data-s': s }, face(card, pub, 42), h('div', h('b', { text: mine ? `${nameOf(card)} (you)` : nameOf(card) }), h('small', { text: bits })), mine ? null : h('button.gp-icon', { type: 'button', 'aria-label': `Options for ${nameOf(card)}`, 'aria-expanded': 'false', onclick: () => person(s) }, icon('more')));
  };
  fill($('gp-people'), line.you ? row(line.you, me().pub, G.publicCard(), true) : null, [...people].filter(([, x]) => !me().blocked.includes(x.pub)).map(([s, x]) => row(s, x.pub, x.card, false)));
}
function person(s, open = false) {
  const x = people.get(s), li = $('gp-people').querySelector(`[data-s="${CSS.escape(s)}"]`), was = li?.querySelector('.gp-menu');
  document.querySelectorAll('.gp-menu').forEach((m) => m.remove());
  if (!x || !li || (was && !open)) return;
  const label = x.card.name ? `${x.card.name} · ${x.card.id}` : x.card.id, muted = me().muted.includes(x.pub), again = (text, f) => { const b = h('button.warn', { type: 'button', text }); b.onclick = () => { if (b.dataset.sure) return f(); b.dataset.sure = '1'; b.textContent = `${text}? Tap again`; }; return b; };
  const after = () => { voice.hush(); paintPeople(); paintSeats(); };
  const box = h('div.gp-menu',
    h('button', { type: 'button', text: muted ? 'Unmute' : 'Mute for me', onclick: () => { G.mute(x.pub, !muted, label); after(); } }),
    !F.get(x.pub) && !x.card.ai ? h('button', { type: 'button', text: 'Add friend', onclick: async () => { try { await F.ask(x.pub, { card: x.card, ...(F.HANDLE.test(x.card.handle || '') ? { handle: x.card.handle } : {}) }); toast(`Asked ${nameOf(x.card)}.`); } catch (e) { toast(e.message || 'That didn’t go through.'); } paintPeople(); } }) : null,
    isHost() ? again('Ask them to leave for today', () => line?.send({ t: 'out', pub: x.pub })) : null,
    h('button.warn', { type: 'button', text: 'Report', onclick: () => fill(box, WHYS.map(([why, t]) => h('button', { type: 'button', text: t, onclick: () => { if (line?.send({ t: 'report', pub: x.pub, why })) { G.mute(x.pub, true, label); after(); } } })), h('button', { type: 'button', text: 'Cancel', onclick: () => paintPeople() })) }),
    again('Block', () => { G.block(x.pub, true, label); line?.send({ t: 'block', pub: x.pub }); voice.drop(s); people.delete(s); after(); paintState(); }));
  li.append(box); li.scrollIntoView({ block: 'nearest' });
}

// ---- the timer, small words, your profile -------------------------------------------------------------------------------------
let ticking = 0;
function setTimer(t, now) {
  clearInterval(ticking); timer = t && t.end > now ? { ...t, end: t.end - now + Date.now() } : null;
  const el = $('gp-timer'); el.hidden = !timer;
  if (!timer) return;
  const tick = () => { const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)); el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (!left) { clearInterval(ticking); timer = null; el.hidden = true; toast('Time’s up.'); chime(); } };
  tick(); ticking = setInterval(tick, 500);
}
function chime() { try { const c = new AudioContext(), g = c.createGain(); g.connect(c.destination); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 2.4); for (const f of [528, 792]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); o.stop(c.currentTime + 2.5); } setTimeout(() => c.close(), 2800); } catch {} }
function toast(text) { const t = $('gp-toast'); t.textContent = text; t.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2600 + text.length * 30); }
function refresh() { if (!place || !line) return; line.refresh(); repaint(me().pub); paintPeople(); }
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile') refresh(); });
addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)-v1$/.test(e.key)) refresh(); });

// ---- begin ---------------------------------------------------------------------------------------------------------------------
window.__party = { voice, get line() { return line; }, get round() { return round; } };
if (G && base && CIRCLE.test(q.get('circle') || '')) go(q.get('circle'));
else if (G && base && q.has('fire')) go('');
else lobby();
