// Garden Chat (chat.html): a small fireside room for people with a Garden profile (a picture, a name, a colour). It uses
// the same rooms as walking together (world/src/together/net.js, the server in server/), in a place called "chat" whose
// room keeps its last few messages. Everything shown from others is set as text; their faces come from their picture,
// their card and their key.
import { ROOMS } from './world/src/together/config.js';
import { connect, roomsAddress } from './world/src/together/net.js';

const G = window.GardenProfile, C = () => window.GardenCharacter;
const $ = (id) => document.getElementById(id);
const PLACE = 'chat', SETTINGS = 'garden-chat-v1', CIRCLE = /^[a-z0-9-]{3,40}$/;
const GESTURES = [['wave', 'Wave', '👋'], ['heart', 'Love', '♡'], ['namaste', 'Namaste', '🙏'], ['joy', 'Cheer', '✦'], ['clap', 'Clap', '👏'], ['bow', 'Bow', '🙇']];
const DOING = { wave: 'waves', heart: 'sends a little love', namaste: 'bows, palms together', joy: 'cheers', clap: 'claps', bow: 'bows' };
const YOU = { wave: 'You wave', heart: 'You send a little love', namaste: 'You bow, palms together', joy: 'You cheer', clap: 'You clap', bow: 'You bow' };
const GLYPH = Object.fromEntries(GESTURES.map(([id, , g]) => [id, g]));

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

// ---- faces: their photo, the garden friend they wear, their portrait, their initial, or the seal their key makes -------
const pics = new Map(), cards = new Map(); // public key -> picture (from the room), and the latest card seen
function face(card, pub, size = 44) {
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
  for (const old of document.querySelectorAll(`[data-face="${CSS.escape(pub)}"]`)) old.replaceWith(face(cards.get(pub), pub, parseInt(old.style.getPropertyValue('--s')) || 44));
}
const tint = (card) => (/^#[0-9a-f]{6}$/i.test(card?.color || '') ? `color:${card.color}` : null);

// ---- where we are ---------------------------------------------------------------------------------------------------------
const base = roomsAddress(ROOMS);
let circle = new URLSearchParams(location.search).get('circle') || '';
if (!CIRCLE.test(circle)) circle = '';
let line = null, unread = 0, lastMsg = null;
const people = new Map(); // s -> { pub, card }
const title = document.title;

function paintGate() {
  const p = G?.profile();
  const body = $('gc-gate-body');
  $('gc-gate').hidden = false; $('gc-shell').hidden = true; $('gc-invite').hidden = true; $('gc-leave').hidden = true;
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

function state(s, text) { const pill = $('gc-state'); pill.dataset.state = s; pill.lastElementChild.textContent = text; }
function paintCount() {
  const n = people.size + (line?.you ? 1 : 0);
  $('gc-count').textContent = line?.you ? String(n) : '';
  if (line?.open) state('open', n === 1 ? 'Just you, for now' : `${n} by the fire`);
}
function paintRoom() {
  $('gc-room-name').textContent = circle ? `Private circle: ${circle}` : 'The open fireside';
  $('gc-circle').value = circle;
  $('gc-circle-open').hidden = !circle;
  $('gc-sub').textContent = circle ? 'A private circle: only people with its link can find it.' : 'A small fireside room. Pull up a log and say hello.';
}

// ---- who is here ----------------------------------------------------------------------------------------------------------
function paintPeople() {
  const mine = G.profile(), myCard = G.publicCard();
  const row = (s, pub, card, me) => {
    const muted = !me && mine.muted.includes(pub), label = card.name ? `${card.name} · ${card.id}` : card.id;
    const li = h('li' + (me ? '.me' : '') + (muted ? '.muted' : ''), { 'data-s': s, title: card.about || null },
      face(card, pub, 40),
      h('div.gc-who', h('b', { text: me ? `${nameOf(card)} (you)` : nameOf(card), style: tint(card) }), h('small', { text: [muted ? 'muted' : '', card.about || [card.pronouns, card.familiar?.name ? `with ${card.familiar.name}` : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' · ') })));
    if (me) li.append(h('button.gc-more', { type: 'button', 'aria-label': 'Edit my profile', title: 'Edit my profile', text: '✎', onclick: (e) => { e.stopPropagation(); G.openJoin({ onDone: refresh }); } }));
    if (!me) {
      const more = h('button.gc-more', { type: 'button', 'aria-label': `Options for ${nameOf(card)}`, 'aria-expanded': 'false', text: '⋯' });
      more.onclick = (e) => {
        e.stopPropagation();
        const open = li.querySelector('.gc-menu');
        document.querySelectorAll('.gc-menu').forEach((m) => m.remove());
        document.querySelectorAll('.gc-more[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
        if (open) return;
        more.setAttribute('aria-expanded', 'true');
        const block = h('button.warn', { type: 'button', text: 'Block' });
        block.onclick = () => {
          if (block.dataset.sure !== '1') { block.dataset.sure = '1'; block.textContent = 'Block them? Tap again'; return; }
          G.block(pub, true, label); line?.send({ t: 'block', pub });
          people.delete(s); document.querySelectorAll(`[data-pub="${CSS.escape(pub)}"]`).forEach((m) => m.remove());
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
  fill($('gc-me'), face(myCard, mine.pub, 38));
}
addEventListener('click', () => { document.querySelectorAll('.gc-menu').forEach((m) => m.remove()); document.querySelectorAll('.gc-more[aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false')); });

// ---- the messages ---------------------------------------------------------------------------------------------------------
const log = $('gc-log');
const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 90;
let bulk = false; // (while the room's last messages are laid out at once)
function put(el, mine) {
  const stick = bulk || mine || nearBottom();
  log.append(el);
  while (log.children.length > 200) log.firstElementChild.remove();
  if (stick) { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; } else $('gc-jump').hidden = false;
  if (document.hidden && !mine && !bulk) { unread++; document.title = `(${unread}) ${title}`; }
}
function sys(text, kind = '', glyph = '') {
  lastMsg = null;
  put(h('li.gc-sys' + (kind ? '.' + kind : ''), glyph ? h('span.gc-glyph', { text: glyph }) : null, h('span', { text }), glyph ? h('span.gc-glyph', { text: glyph }) : null), false);
}
function message({ pub, card, text, at, mine, past }) {
  const cont = lastMsg && lastMsg.pub === pub && at - lastMsg.at < 4 * 60e3;
  lastMsg = { pub, at };
  const el = h('li.gc-msg' + (mine ? '.mine' : '') + (cont ? '.cont' : '') + (past ? '.past' : ''), { 'data-pub': pub },
    face(card, pub, 44),
    h('div.gc-meta', h('b', { text: mine ? 'You' : nameOf(card), style: mine ? null : tint(card) }), h('time', { datetime: new Date(at).toISOString(), text: clock(at) })),
    h('p.gc-bubble', { text }));
  put(el, mine);
}
$('gc-jump').onclick = () => { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; };
log.addEventListener('scroll', () => { if (nearBottom()) $('gc-jump').hidden = true; }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { unread = 0; document.title = title; } });

function say() {
  const input = $('gc-text'), text = input.value.replace(/\s+/g, ' ').trim();
  if (!text || !line) return;
  if (line.send({ t: 'c', text })) {
    const p = G.profile();
    message({ pub: p.pub, card: G.publicCard(), text, at: Date.now(), mine: true });
    input.value = ''; left();
  } else sys('Not connected just now. Your words are still in the box.');
}
function left() {
  const n = 200 - $('gc-text').value.length, el = $('gc-left');
  el.textContent = n <= 40 ? String(n) : '';
  el.classList.toggle('low', n <= 15);
}
$('gc-form').onsubmit = (e) => { e.preventDefault(); say(); };
$('gc-text').oninput = left;
fill($('gc-gestures'), GESTURES.map(([id, label, glyph]) => h('button', { type: 'button', title: label, onclick: () => gesture(id) }, h('span', { 'aria-hidden': 'true', text: glyph }), h('small', { text: label }))));
function gesture(id) {
  if (!line?.send({ t: 'e', e: id })) return;
  sys(YOU[id], 'gesture', GLYPH[id]);
  float(line.you, GLYPH[id]);
}
function float(s, glyph) {
  const li = document.querySelector(`.gc-people li[data-s="${CSS.escape(s || '')}"]`);
  if (!li) return;
  const f = h('span.gc-wave', { text: glyph, 'aria-hidden': 'true' });
  li.append(f); setTimeout(() => f.remove(), 2300);
}

// ---- the line to the room -----------------------------------------------------------------------------------------------
function stepIn() { writeSettings({ in: true }); start(); }
function start() {
  if (line) return;
  $('gc-gate').hidden = true; $('gc-shell').hidden = false; $('gc-invite').hidden = false; $('gc-leave').hidden = false;
  paintRoom();
  line = connect({ base, place: PLACE, circle, stay: true, on: (type, m) => {
    const mine = G.profile();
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
        people.clear();
        for (const [k, v] of Object.entries(m.pics || {})) pics.set(k, v);
        for (const x of m.peers) people.set(x.s, { pub: x.pub, card: x.card });
        log.replaceChildren(); lastMsg = null; bulk = true;
        const recent = (m.recent || []).filter((r) => !mine.muted.includes(r.pub) && !mine.blocked.includes(r.pub));
        if (recent.length) { sys('Earlier by the fire', 'divider'); for (const r of recent) message({ pub: r.pub, card: r.card, text: r.text, at: r.at, mine: r.pub === mine.pub, past: true }); sys('Now', 'divider'); }
        sys(people.size ? `You sat down by the fire with ${people.size === 1 ? nameOf([...people.values()][0].card) : `${people.size} others`}.` : 'You sat down by the fire. Nobody else is here yet: share the link and they’ll appear.');
        bulk = false; paintPeople(); paintCount();
        requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; $('gc-jump').hidden = true; });
        $('gc-text').focus({ preventScroll: true });
        return;
      }
      case 'join': people.set(m.s, { pub: m.pub, card: m.card }); sys(`${nameOf(m.card)} sat down by the fire.`); paintPeople(); paintCount(); return;
      case 'leave': { const x = people.get(m.s); people.delete(m.s); if (x) sys(`${nameOf(x.card)} went on their way.`); paintPeople(); paintCount(); return; }
      case 'card': { const x = people.get(m.s); if (x) { x.card = m.card; cards.set(x.pub, m.card); paintPeople(); repaintFaces(x.pub); } return; }
      case 'pic': { if (m.data) pics.set(m.pub, m.data); else pics.delete(m.pub); repaintFaces(m.pub); return; }
      case 'c': { const x = people.get(m.s); if (!x || mine.muted.includes(x.pub)) return; message({ pub: x.pub, card: x.card, text: m.text, at: m.at || Date.now() }); return; }
      case 'e': { const x = people.get(m.s); if (!x || !DOING[m.e] || mine.muted.includes(x.pub)) return; sys(`${nameOf(x.card)} ${DOING[m.e]}`, 'gesture', GLYPH[m.e]); float(m.s, GLYPH[m.e]); return; }
      case 'slow': sys('Slow down a little: messages pause for a few seconds.'); return;
      case 'gone': people.clear(); paintPeople(); return;
    }
  } });
}
function stop(keep) {
  line?.close(); line = null; people.clear();
  if (!keep) { writeSettings({ in: false }); paintGate(); }
}
$('gc-leave').onclick = () => stop(false);
$('gc-invite').onclick = async () => {
  const link = `${location.origin}${location.pathname}${circle ? '?circle=' + circle : ''}`, btn = $('gc-invite');
  try { await navigator.clipboard.writeText(link); btn.textContent = 'Link copied'; } catch { prompt('Copy this link for your friend:', link); }
  setTimeout(() => { btn.textContent = 'Invite a friend'; }, 2200);
};
function setCircle(code) {
  code = (code || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (code && !CIRCLE.test(code)) { sys('A circle code is three or more letters, numbers or dashes.'); return; }
  circle = code;
  history.replaceState(null, '', location.pathname + (circle ? '?circle=' + circle : ''));
  $('gc-roominfo').open = false;
  if (line) { stop(true); start(); } else paintGate();
  paintRoom();
}
const words = ['moss', 'fern', 'heron', 'lantern', 'willow', 'ember', 'lotus', 'thistle', 'otter', 'sparrow', 'aster', 'brook', 'clover', 'maple', 'pebble', 'wren'];
$('gc-circle-go').onclick = () => setCircle($('gc-circle').value);
$('gc-circle').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); setCircle($('gc-circle').value); } };
$('gc-circle-new').onclick = () => { const r = crypto.getRandomValues(new Uint32Array(3)); setCircle(`${words[r[0] % 16]}-${words[r[1] % 16]}-${100 + (r[2] % 900)}`); };
$('gc-circle-open').onclick = () => setCircle('');

// your profile or look changed (here, on another page or in another tab): the others see it at once
function refresh() {
  if (line?.open) line.refresh();
  if (!line) { paintGate(); return; }
  paintPeople();
  const me = G.profile()?.pub;
  if (me) { cards.set(me, G.publicCard()); repaintFaces(me); }
}
addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)-v1$/.test(e.key)) refresh(); });
addEventListener('garden-character', refresh);
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'profile') refresh(); });

// ---- begin ----------------------------------------------------------------------------------------------------------------
paintRoom();
if (G && base && G.joined() && readSettings().in) start();
else paintGate();
