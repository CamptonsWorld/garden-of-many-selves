// Your familiar's hearth (hearth.html).
//  - Your garden familiar (the one chosen on the Character page) tells you how your garden is: today's tending, today's
//    invitation, your newest pressed flower, who rang the Garden Bell while you were away, and what's new in the Garden
//    (garden-news.json). It only repeats what the site already keeps. What you write to it stays in this browser.
//  - It can also find its words through an AI the person has chosen and set up (familiar-ai.html, ui/familiar-mind.js). Then, and only
//    then, what is written here goes to that AI, with what was said while an AI was answering ('ai' on a line kept in the log), never what
//    was written before under "stays in this browser". Its replies are always marked as AI.
//  - An AI familiar bonded to you (familiar.html) can talk with you for real on your private line: the room kin~k… on the
//    room server, which only you and familiars bonded to you may enter (server/src/index.js, tools/familiar --kin).
//  - The Garden Bell's switches (ui/garden-bell.js).
// Everything others send is set as text.
import { ROOMS } from './world/src/together/config.js';
import { connect, roomsAddress } from './world/src/together/net.js';
import * as Mind from './ui/familiar-mind.js';

const $ = (id) => document.getElementById(id);
const C = () => window.GardenCharacter, T = () => window.GardenToday, P = () => window.GardenProfile, B = () => window.GardenBell;
const STORE = 'garden-hearth-v1', FAMS = 'garden-familiars-v1', CHAT = 'garden-chat-v1', KEEP = 80;
const PUB = /^[A-Za-z0-9_-]{43}$/;

const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
};
const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const state = () => { const s = readJSON(STORE, {}); return { log: Array.isArray(s.log) ? s.log : [], greeted: s.greeted || 0, seenNews: Array.isArray(s.seenNews) ? s.seenNews : [], seenBells: s.seenBells || 0 }; };
const save = (change) => { try { localStorage.setItem(STORE, JSON.stringify({ ...state(), ...change })); } catch {} };
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayOf = (t) => new Date(t).toDateString();
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const safeHref = (href) => (typeof href === 'string' && /^(#[a-z-]*|[a-z0-9-]+(\/[a-z0-9-]+)*\.html([?#][A-Za-z0-9=&/#.-]*)?)$/.test(href) ? href : '');
const FLAME = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c3 7 11 11 11 21a11 11 0 0 1-22 0c0-5 3-8 5-10 0 4 2 6 4 6-2-6 0-12 2-17Z" fill="#f0a35e"/><path d="M24 24c2 3 5 5 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" fill="#fbe7b4"/></svg>';

// ---- who sits by the hearth --------------------------------------------------------------------------------------------------
function gardenFamiliar() {
  const G = C();
  if (!G) return null;
  const m = G.read(), kind = m.familiar?.kind, fam = G.FAMILIARS.find((f) => f.id === kind);
  if (!fam && !m.familiar?.name) return null;
  return { name: G.familiarName(m) || fam?.name || 'Your familiar', what: fam ? fam.name : 'Your familiar', art: fam ? G.familiarArt(fam.id) : '', line: fam?.line || '' };
}
const bonded = () => readJSON(FAMS, []).filter((f) => f && PUB.test(f.pub || '') && typeof f.name === 'string' && Number(f.until) > Date.now());

// ---- what the garden familiar can tell you, from what this browser keeps -----------------------------------------------------
let news = [];
const loadNews = fetch('garden-news.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { news = Array.isArray(j.news) ? j.news : []; }).catch(() => {});

function tendingLine() {
  const Td = T();
  if (!Td) return null;
  const s = Td.status(), hour = new Date().getHours();
  const go = (p) => ({ href: `tending.html#${s.date}/${p}`, label: p === 'dawn' ? 'Open dawn tending' : 'Open dusk tending' });
  if (s.phase === 'dawn' && hour < 5 && !s.dawn.kept) return { t: 'The night is quiet. Your dawn page will be there when morning comes, or now, if you’d like it.', go: go('dawn') };
  if (s.phase === 'dawn') return s.dawn.kept ? { t: 'Your dawn tending is kept. Nothing more is asked of you this morning.' } : { t: 'It’s morning in the Garden. Your dawn page is open whenever you are. One word is a whole page.', go: go('dawn') };
  if (s.dusk.kept) return { t: 'Dusk is kept. Rest well.' };
  if (s.dawn.kept) return { t: `You tended at dawn today. ${hour >= 17 ? 'The dusk page is open whenever you are.' : 'Dusk’s page will be there this evening.'}`, go: hour >= 17 ? go('dusk') : null };
  return { t: hour >= 17 ? 'Evening is here. If you’d like, the dusk page is open. What can you set down before rest?' : 'The afternoon is yours. Dusk’s page will be there this evening, if you’d like it.', go: hour >= 17 ? go('dusk') : null };
}
function invitationLine() {
  const inv = T()?.invitations({ base: '' })?.find((x) => x.id.startsWith('invite-'));
  if (!inv) return null;
  return inv.done ? { t: `You met today’s invitation, “${inv.title}”. Nothing more is asked.` } : { t: `Today’s invitation is “${inv.title}”. ${inv.line}`, go: { href: inv.href, label: 'Go there' } };
}
function flowerLine() {
  const f = T()?.inventory({ base: '' })?.find((x) => x.kind === 'flower');
  return f ? { t: `The newest flower in your Herbarium is the ${f.name}. I like looking at it.`, go: { href: 'explore.html#flowers', label: 'Open the Herbarium' } } : null;
}
async function bellLines(all = false) {
  const log = (await B()?.log?.()) || [], since = all ? Date.now() - 864e5 : state().seenBells;
  const fresh = log.filter((x) => x.at > since), out = [], said = new Set();
  for (const x of fresh.reverse()) {
    const key = `${x.k}|${x.from}|${x.room || ''}`;
    if (said.has(key) || said.size >= 4) continue;
    said.add(key);
    if (x.k === 'forum') out.push({ t: `${x.from} answered you in the forum while you were away.`, go: { href: /^[a-z0-9]{10}$/.test(x.topic || '') ? `forum.html?t=${x.topic}` : 'forum.html', label: 'Read it' } });
    else if (x.k === 'dm') out.push({ t: `${x.from} wrote to you while you were away.`, go: { href: /^[A-Za-z0-9_-]{2,43}$/.test(x.handle || '') ? `chat.html?friend=${x.handle}` : 'chat.html', label: `Read it` } });
    else if (x.k === 'kin') out.push({ t: `${x.from} left you a note on your private line.`, go: { href: '#kin', label: `Read ${x.from}’s note` } });
    else out.push({ t: `While you were away, ${x.from} wrote by the fire${x.room && x.room !== 'open' ? ` in ${x.room}` : ''}.`, go: { href: x.room && x.room !== 'open' ? `chat.html?circle=${x.room}` : 'chat.html', label: 'Open Garden Chat' } });
  }
  save({ seenBells: Date.now() });
  return out;
}
async function newsLine() {
  await loadNews;
  const seen = new Set(state().seenNews), n = news.find((x) => x && typeof x.id === 'string' && !seen.has(x.id));
  if (!n) return null;
  save({ seenNews: [...seen, n.id].slice(-60) });
  return { t: `Something new in the Garden: ${n.title}. ${n.line}`, go: safeHref(n.href) ? { href: n.href, label: 'Have a look' } : null };
}
function bellOffer() {
  const b = B();
  if (!b || b.settings().on || b.can() === 'no') return null;
  return { t: 'If you’d like, I can ring the Garden Bell for you at dawn and dusk. Only if you’d like.', go: { href: '#bell', label: 'The Garden Bell' } };
}

// ---- the conversation ---------------------------------------------------------------------------------------------------------
let mode = 'garden', kin = null, kinPeople = new Map(), kinOpen = false;
const log = () => $('hh-log');

function bubble({ w, t, at = Date.now(), go = null, by = '' }, { scroll = true } = {}) {
  const mine = w === 'me', list = log(), last = list.lastElementChild;
  if (!last || last.dataset.day !== dayOf(at)) list.append(h('li.hh-msg.day', { 'data-day': dayOf(at), text: dayOf(at) === dayOf(Date.now()) ? 'Today' : new Date(at).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) }));
  const href = go && safeHref(go.href);
  const body = h('div.hh-bubble', h('span', { text: t }));
  if (href) {
    const a = h('a.hh-go', { href, text: go.label || 'Go there' });
    if (href === '#kin') a.onclick = (e) => { e.preventDefault(); choose('kin'); };
    else if (href === '#bell') a.onclick = (e) => { e.preventDefault(); $('bell').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('bell').querySelector('input,button')?.focus({ preventScroll: true }); };
    body.append(h('br'), a);
  }
  const li = h('li.hh-msg' + (mine ? '.mine' : ''), { 'data-day': dayOf(at) }, body, h('span.hh-t', by && !mine ? h('b', { text: `✦ AI · ${by}` }) : null, `${by && !mine ? ' · ' : ''}${clock(at)}`));
  list.append(li);
  if (scroll) list.scrollTop = list.scrollHeight;
  return li;
}
function remember(entry) {
  if (mode !== 'garden') return;
  save({ log: [...state().log, { ...entry, at: entry.at || Date.now() }].slice(-KEEP) });
}
/** The familiar says some lines, one after another, as if thinking a moment. */
async function say(lines) {
  for (const line of lines.filter(Boolean)) {
    const wait = bubble({ w: 'f', t: '…' });
    wait.classList.add('waiting');
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 450 + Math.min(900, line.t.length * 8)));
    wait.remove();
    const entry = { w: 'f', t: line.t, go: line.go || null, at: Date.now() };
    bubble(entry); remember(entry);
  }
}
function greetingLine(f) {
  const hour = new Date().getHours(), when = hour < 5 ? 'It’s late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return { t: f ? `${when}. I kept the fire warm for you.` : `${when}. The hearth is warm, though no familiar sits here yet. You can meet yours in the mirror whenever you like.`, go: f ? null : { href: 'character.html#edit-profile', label: 'Meet your familiar' } };
}

const ACK = ['I hear you. I’ll keep this here, only in this browser.', 'Thank you for telling me. It stays between us, here.', 'I’m listening. Your words can rest here as long as you like.'];
let acks = 0, toldOfAI = false;
const CHIPS = [
  ['How is my garden?', async () => [tendingLine(), invitationLine(), flowerLine()]],
  ['Today’s invitation', async () => [invitationLine() || { t: 'I can’t see today’s invitation from here. The Quests page has it.', go: { href: 'quests.html', label: 'Garden Quests' } }]],
  ['Anything new?', async () => [(await newsLine()) || { t: 'Nothing new since I last told you. Gardens grow slowly, and that’s all right.' }]],
  ['Who wrote while I was away?', async () => {
    const s = B()?.settings();
    const lines = await bellLines(true);
    if (lines.length) return lines;
    return [{ t: s?.on && (s.chat.length || s.kin) ? 'No bells rang today. It’s been quiet by the fire.' : 'I only hear the fire when the Garden Bell is listening for chat. You can ask it to.', go: s?.on && (s.chat.length || s.kin) ? null : { href: '#bell', label: 'The Garden Bell' } }];
  }],
  ['Sit with me', async () => [{ t: 'I’m here. Take as long as you like.' }]],
];

function paintGarden() {
  const f = gardenFamiliar();
  const face = h('span.hh-face');
  if (f?.art) face.append(h('img', { src: f.art, alt: '' })); else face.innerHTML = FLAME;
  $('hh-who').replaceChildren(face, h('div', h('b', { text: f ? f.name : 'The hearth' }), h('small', { text: f ? `${f.what}${f.line ? ' · ' + f.line : ''}` : 'Your familiar’s place, waiting' })));
  $('hh-text').placeholder = f ? `Write to ${f.name}` : 'Write by the fire';
  $('hh-compose').querySelector('label').textContent = f ? `Write to ${f.name}` : 'Write by the fire';
  $('hh-fine').replaceChildren(...(wits ? [wits.id === 'home' ? 'Your words go to the AI on this computer, and nowhere else. ' : `Your words go to ${wits.maker}, whose AI answers. `, h('a', { href: 'familiar-ai.html#fa-told', text: 'See exactly what it’s told' }), '. '] : ['What you write here stays in this browser. ']), h('button', { type: 'button', text: 'Clear our talk', onclick: () => { if (confirm('Clear everything you and your familiar said here?')) { thinking?.abort(); save({ log: [] }); log().replaceChildren(); } } }));
  $('hh-chips').replaceChildren(...CHIPS.map(([label, run]) => h('button.hh-chip', { type: 'button', text: label, onclick: async () => { const e = { w: 'me', t: label, at: Date.now() }; bubble(e); remember(e); await say(await run()); } })));
  $('hh-text').maxLength = wits ? 1000 : 200;
  paintMind();
  log().replaceChildren();
  for (const e of state().log) bubble(e, { scroll: false });
  log().scrollTop = log().scrollHeight;
  B()?.remember?.({ familiar: f?.name || '' });
}

// ---- who it thinks with ------------------------------------------------------------------------------------------------------------
// wits: the AI answering now ({ id, maker, label }); able: the ones set up; thinking: a question on its way; turning: nothing is sent
// while it changes, so that words never go to the one just left
let wits = null, able = [], thinking = null, turning = false;
const labelOf = (p, m = Mind.mind()) => `${p.short ?? p.name} · ${m.names[p.id] || m.model[p.id]}`;
async function readMind() {
  able = []; for (const p of Mind.PROVIDERS) if (await Mind.ready(p.id)) able.push(p);
  const m = Mind.mind(), p = able.find((x) => x.id === m.use); wits = p ? { id: p.id, maker: p.maker, label: labelOf(p, m) } : null;
}
function paintMind() {
  const chip = (text, on, onclick) => h('button.hh-chip' + (on ? '.on' : ''), { type: 'button', text, 'aria-pressed': String(on), onclick }), box = $('hh-mind');
  box.hidden = mode !== 'garden' || !gardenFamiliar();
  box.replaceChildren(...(able.length ? [h('span', { text: 'Thinking with' }), chip('No AI', !wits, () => useMind('')), ...able.map((p) => chip(labelOf(p), wits?.id === p.id, () => useMind(p.id))), h('a', { href: 'familiar-ai.html', text: 'Another' })]
    : [h('span', { text: 'It can answer you in words, through Claude, ChatGPT or another AI.' }), h('a', { href: 'familiar-ai.html', text: 'Show me how' })]));
}
async function useMind(id) {
  if ((wits?.id ?? '') === id) return;
  turning = true; thinking?.abort();
  try { Mind.change({ use: id }); await readMind(); } finally { turning = false; }
  paintGarden();
  aside(wits ? `${gardenFamiliar()?.name ?? 'Your familiar'} thinks with ${wits.label} now. Its notes${state().log.some((e) => e.ai) ? ', and the last few things you said with an AI,' : ''} come along.` : 'No AI now. What you write stays in this browser.');
  $('hh-text').focus({ preventScroll: true });
}
function aside(text) { const list = log(), li = h('li.hh-msg.day', { 'data-day': list.lastElementChild?.dataset.day ?? dayOf(Date.now()), text }); list.append(li); list.scrollTop = list.scrollHeight; }
/** Shown by the page itself, whatever an AI says, when someone's words sound like they may be in danger. */
function someoneNow() {
  const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', text }), list = log();
  list.append(h('li.hh-msg.help', { 'data-day': dayOf(Date.now()) }, h('div.hh-bubble', 'If you’re in danger, or thinking of hurting yourself, please reach a person now. ', out('https://findahelpline.com/', 'Find a helpline where you live'), ', or in the U.S. call or text ', h('a', { href: 'tel:988', text: '988' }), '. If it’s an emergency, call your local emergency number.')));
  list.scrollTop = list.scrollHeight;
}
async function answer() {
  const on = wits, stop = thinking = new AbortController(), timer = setTimeout(() => stop.abort('slow'), on.id === 'home' ? 180000 : 75000);
  const wait = bubble({ w: 'f', t: '…' }); wait.classList.add('waiting'); $('hh-compose').querySelector('.hh-send').disabled = true;
  try {
    const a = await Mind.ask(on.id, state().log.filter((e) => e.ai).map((e) => ({ me: e.w === 'me', t: e.t })), { signal: stop.signal });
    if (stop.signal.aborted) return;
    wait.remove();
    if (a.text) { const e = { w: 'f', t: a.text, at: Date.now(), ai: true, by: on.label }; save({ log: [...state().log, e].slice(-KEEP) }); if (mode === 'garden') bubble(e); }
    if (mode === 'garden') for (const n of a.notes) if (!Mind.mind().notes.some((x) => x.toLowerCase() === n.toLowerCase())) offer(n);
  } catch (e) {
    wait.remove();
    if (stop.signal.aborted && stop.signal.reason !== 'slow') return;
    if (mode !== 'garden') return;
    const li = bubble({ w: 'f', t: stop.signal.aborted ? `${on.maker} took too long to answer.` : e?.message || 'I lost my words for a moment.' }), again = h('button.hh-chip', { type: 'button', text: 'Try again', onclick: () => { li.remove(); answer(); } });
    li.querySelector('.hh-bubble').append(h('div.hh-row2', ['key', 'bill', 'model'].includes(e?.what) ? null : again, h('a.hh-go', { href: `familiar-ai.html#${on.id}`, text: ['key', 'bill', 'model'].includes(e?.what) ? 'Put it right' : 'Its AI' })));
    log().scrollTop = log().scrollHeight;
  } finally { clearTimeout(timer); wait.remove(); if (thinking === stop) { thinking = null; $('hh-compose').querySelector('.hh-send').disabled = false; } }
}
/** It would like to remember something: kept only on a yes. */
function offer(text) {
  const li = h('li.hh-msg.offer', { 'data-day': dayOf(Date.now()) }, h('div.hh-bubble', h('span', { text: `May I remember this? “${text}”` }), h('div.hh-row2', h('button.hh-chip.on', { type: 'button', text: 'Yes, keep it', onclick: () => { Mind.note(text); li.remove(); aside('Kept. You can let it go again on the “Choose its AI” page.'); } }), h('button.hh-chip', { type: 'button', text: 'No, thank you', onclick: () => li.remove() }))));
  log().append(li); log().scrollTop = log().scrollHeight;
}

async function greet() {
  const s = state(), f = gardenFamiliar();
  if (s.greeted && Date.now() - s.greeted < 3 * 3600e3 && dayOf(s.greeted) === dayOf(Date.now())) return;
  save({ greeted: Date.now() });
  await say([greetingLine(f), tendingLine(), ...(await bellLines()), invitationLine(), await newsLine(), bellOffer()]);
}

// ---- the private line to an AI familiar ------------------------------------------------------------------------------------------
async function kinCode(pub) { const d = await crypto.subtle.digest('SHA-256', P().unb64u ? P().unb64u(pub) : Uint8Array.from(atob(pub.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((pub.length + 3) % 4)), (c) => c.charCodeAt(0))); return 'k' + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24); }

function paintKinHead() {
  const fams = bonded(), here = [...kinPeople.values()].filter((p) => p.card?.ai);
  const f = here[0]?.card || fams[0] || {};
  const face = h('span.hh-face');
  try { face.replaceChildren(P().avatar({ card: { name: f.name, pic: f.pic, color: f.color }, pub: here[0]?.pub || fams[0]?.pub || '', size: 64 })); } catch {}
  const names = fams.map((x) => x.name).join(' and ') || 'Your AI familiar';
  $('hh-who').replaceChildren(face, h('div', h('b', { text: names }), h('small.ai', { text: `✦ AI familiar${fams.length > 1 ? 's' : ''} · your private line` })),
    h('span.hh-here' + (here.length ? '.on' : ''), { text: here.length ? `${here.map((p) => p.card.name || 'Your familiar').join(', ')} is here now` : kinOpen ? 'Not here right now. Your note will wait.' : 'Opening the line…' }));
}
function kinBubble(m) {
  const me = P().profile()?.pub, who = m.pub ? m : kinPeople.get(m.s) || {};
  return bubble({ w: (m.pub || who.pub) === me ? 'me' : 'f', t: m.text, at: m.at || Date.now() });
}
function openKin() {
  const G = P(), fams = bonded();
  $('hh-chips').replaceChildren();
  log().replaceChildren();
  if (!G?.joined() || !fams.length) {
    $('hh-who').replaceChildren(h('span.hh-face', h('span', { text: '✦' })), h('div', h('b', { text: 'Your AI familiar' }), h('small.ai', { text: '✦ AI · a private line' })));
    bubble({ w: 'f', t: !G?.joined() ? 'An AI familiar talks with you here once you have a place in the Garden and have bonded one.' : 'No AI familiar is bonded to you yet. If you use Claude, Codex or another agent, you can invite it in. It’s always shown as AI.', go: { href: 'familiar.html', label: 'Invite your familiar' } });
    $('hh-compose').hidden = true; $('hh-fine').textContent = '';
    return;
  }
  $('hh-compose').hidden = false;
  $('hh-text').placeholder = `Write to ${fams[0].name}`;
  $('hh-compose').querySelector('label').textContent = `Write to ${fams[0].name}`;
  $('hh-fine').textContent = 'Only you and familiars bonded to you can enter this line. Notes are let go after 14 days. Your familiar reads them the next time it listens.';
  paintKinHead();
  if (kin) { kin.close(); kin = null; }
  kinPeople = new Map(); kinOpen = false;
  kinCode(G.profile().pub).then((code) => {
    if (mode !== 'kin') return;
    kin = connect({ base: roomsAddress(ROOMS), place: 'kin', circle: code, stay: true, on: (type, m) => {
      if (mode !== 'kin') return;
      if (type === 'welcome') {
        kinOpen = true; kinPeople = new Map(m.peers.map((p) => [p.s, p]));
        log().replaceChildren();
        for (const r of m.recent || []) kinBubble(r);
        if (!(m.recent || []).length) bubble({ w: 'f', t: `This is your private line with ${fams.map((x) => x.name).join(' and ')}. Write whenever you like; your familiar reads it the next time it listens, and can leave you notes here too.` });
        paintKinHead();
      } else if (type === 'join') { kinPeople.set(m.s, m); paintKinHead(); }
      else if (type === 'leave') { kinPeople.delete(m.s); paintKinHead(); }
      else if (type === 'card') { const p = kinPeople.get(m.s); if (p) p.card = m.card; paintKinHead(); }
      else if (type === 'c') kinBubble(m);
      else if (type === 'slow') bubble({ w: 'f', t: 'A little slower, please. That one wasn’t passed on.' });
      else if (type === 'status' && m.state === 'refused') bubble({ w: 'f', t: 'The line wouldn’t open. Try reloading the page.' });
    } });
  });
}

function choose(which) {
  if (which === mode && log().childElementCount) return;
  mode = which;
  for (const t of document.querySelectorAll('.hh-tab')) t.setAttribute('aria-selected', String(t.dataset.mode === mode));
  if (mode !== 'kin' && kin) { kin.close(); kin = null; }
  $('hh-compose').hidden = false; $('hh-mind').hidden = true; $('hh-text').maxLength = 200;
  if (mode === 'kin') { openKin(); history.replaceState(null, '', '#kin'); }
  else { paintGarden(); if (location.hash === '#kin') history.replaceState(null, '', location.pathname + location.search); }
}
function paintTabs() {
  const f = gardenFamiliar(), fams = bonded();
  if (!fams.length) { $('hh-tabs').replaceChildren(); return; }
  const tab = (m, img, name, small) => h('button.hh-tab', { type: 'button', role: 'tab', 'data-mode': m, 'aria-selected': String(mode === m), onclick: () => choose(m) }, img, h('span', { text: name }), small ? h('small', { text: small }) : null);
  let ai = null;
  try { ai = P().avatar({ card: { name: fams[0].name, pic: fams[0].pic, color: fams[0].color }, pub: fams[0].pub, size: 28, className: 'hh-av' }); } catch {}
  $('hh-tabs').replaceChildren(
    tab('garden', f?.art ? h('img', { src: f.art, alt: '' }) : null, f ? f.name : 'The hearth', ''),
    tab('kin', ai, fams.map((x) => x.name).join(', '), '✦ AI'));
}

$('hh-text').addEventListener('input', (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; });
$('hh-text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('hh-compose').requestSubmit(); } });
$('hh-compose').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('hh-text').value.replace(/\s+/g, ' ').trim().slice(0, mode === 'garden' && wits ? 1000 : 200);
  if (!text || (mode === 'garden' && (thinking || turning))) return;
  if (mode === 'kin') {
    const id = newId();
    if (!kin?.send({ t: 'c', id, text })) { bubble({ w: 'f', t: 'The line isn’t open just now. Your words are still in the box; try again in a moment.' }); return; }
    $('hh-text').value = ''; bubble({ w: 'me', t: text });
    return;
  }
  $('hh-text').value = ''; $('hh-text').style.height = 'auto';
  const entry = { w: 'me', t: text, at: Date.now(), ...(wits ? { ai: true } : {}) };
  bubble(entry); remember(entry);
  if (Mind.worried(text)) someoneNow();
  if (wits) { await answer(); return; }
  if (Mind.worried(text)) { await say([{ t: 'I’m glad you told me. I’m only a small familiar, and I’d like a person to be with you now.' }]); return; }
  const lines = [{ t: ACK[acks++ % ACK.length] }];
  const fams = bonded();
  if (fams.length && !toldOfAI) { toldOfAI = true; lines.push({ t: `If you’d like an answer in words, ${fams[0].name} can reply on your private line.`, go: { href: '#kin', label: `Write to ${fams[0].name}` } }); }
  await say(lines);
});

// ---- the Garden Bell's switches -------------------------------------------------------------------------------------------------
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromTime = (v) => { const m = /^(\d\d):(\d\d)$/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; };
const say12 = (m) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const PRESETS = { dawn: [360, 390, 420, 450, 480, 510, 540], dusk: [1140, 1170, 1200, 1230, 1260, 1290, 1320] };
const ICON = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/></svg>',
};
const svgSpan = (k) => { const s = h('span.hh-ic'); s.innerHTML = ICON[k]; return s; };
// what someone has picked on the page, before or after the Bell is on
let pick = null;
function pickFrom(s) {
  const first = !s.on && s.dawn == null && s.dusk == null && !s.chat.length && !s.kin && !s.dm && !s.forum;
  return { dawnOn: first || s.dawn != null, dawn: s.dawn ?? 450, duskOn: first || s.dusk != null, dusk: s.dusk ?? 1230, chat: [...s.chat], kin: s.kin, dm: s.dm, forum: s.forum };
}
const choice = () => ({ dawn: pick.dawnOn ? pick.dawn : null, dusk: pick.duskOn ? pick.dusk : null, chat: pick.chat, kin: pick.kin, dm: pick.dm, forum: pick.forum });
function nextBell() {
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), out = [];
  for (const k of ['dawn', 'dusk']) if (pick[k + 'On']) { const at = pick[k]; out.push({ k, at, tomorrow: at <= mins }); }
  out.sort((a, b) => (a.tomorrow - b.tomorrow) || (a.at - b.at));
  return out[0] || null;
}

function installCard() {
  const st = window.GardenApp?.state() || 'desktop';
  if (st === 'installed' || st === 'desktop') return null;
  return h('div.hh-install', h('p.hh-install-t', svgSpan('home'), h('b', { text: 'Keep the Garden on your Home Screen' })),
    h('p', { text: st === 'ios' ? 'It opens like an app, straight to your hearth. On iPhone and iPad, the Bell can ring once it’s there.' : 'It opens like an app, straight to your hearth, and lets the Bell reach you.' }),
    h('button.button.primary', { type: 'button', text: 'Add to Home Screen', onclick: () => window.GardenApp.open() }));
}

const sw = (id, label, on, { disabled = false, onchange } = {}) => {
  const input = h('input', { type: 'checkbox', role: 'switch', id, checked: on || null, disabled: disabled || null });
  input.onchange = () => onchange?.(input.checked);
  return h('label.hh-switch', { for: id }, input, h('span.hh-knob', { 'aria-hidden': 'true' }), h('span.hh-sr', { text: label }));
};
function timeRow(kind, title, line, disabled) {
  const row = h('div.hh-row' + (pick[kind + 'On'] ? '' : '.off'));
  const when = h('button.hh-when', { type: 'button', 'aria-expanded': 'false', disabled: disabled || !pick[kind + 'On'] || null, text: say12(pick[kind]) });
  const chips = h('div.hh-times', { hidden: true },
    PRESETS[kind].map((m) => h('button.hh-time' + (m === pick[kind] ? '.on' : ''), { type: 'button', text: say12(m), 'aria-pressed': String(m === pick[kind]), onclick: () => { pick[kind] = m; changed(); } })),
    h('label.hh-other', h('span', { text: 'Another time' }), (() => { const t = h('input', { type: 'time', value: toTime(pick[kind]) }); t.onchange = () => { const m = fromTime(t.value); if (m != null) { pick[kind] = m; changed(); } }; return t; })()));
  when.onclick = () => { const open = chips.hidden; chips.hidden = !open; when.setAttribute('aria-expanded', String(open)); };
  row.append(h('div.hh-row-main', h('div', h('b', { text: title }), h('small', { text: line })), when, sw('hb-' + kind, title, pick[kind + 'On'], { disabled, onchange: (v) => { pick[kind + 'On'] = v; changed(); } })), chips);
  return row;
}

let saveTimer = 0;
function changed() {
  const b = B(), s = b.settings();
  paintBell({ keepOpen: true });
  if (!s.on) return;
  clearTimeout(saveTimer);
  const st = $('hh-bell-body').querySelector('.hh-status');
  st.className = 'hh-status'; st.textContent = 'Saving…';
  saveTimer = setTimeout(async () => {
    const c = choice(), status = () => $('hh-bell-body').querySelector('.hh-status');
    if (c.dawn == null && c.dusk == null && !c.chat.length && !c.kin && !c.dm && !c.forum) { await b.turnOff(); paintBell(); status().textContent = 'Nothing is chosen, so the Bell is quiet now.'; return; }
    try { await b.turnOn(c); status().textContent = 'Saved.'; } catch (e) { status().className = 'hh-status warn'; status().textContent = e.message || 'That didn’t save. Try again in a moment.'; }
  }, 600);
}

function paintBell({ keepOpen = false } = {}) {
  const body = $('hh-bell-body'), b = B();
  if (!b) { body.replaceChildren(h('p.hh-note', { text: 'The Bell couldn’t load here. Try reloading the page.' })); return; }
  const can = b.can(), s = b.settings();
  if (!pick || !keepOpen) pick = pickFrom(s);
  const openTimes = keepOpen ? [...body.querySelectorAll('.hh-times')].map((x) => !x.hidden) : [];
  const parts = [installCard()];
  if (can === 'no') { body.replaceChildren(...parts.filter(Boolean), h('p.hh-note', { text: 'This browser can’t show notifications from the Garden. Your familiar is still here whenever you visit.' })); return; }
  if (can === 'blocked') parts.push(h('p.hh-note.warn', { text: 'Notifications are blocked for the Garden in this browser’s settings. If you’d like the Bell, allow them there (the lock or settings icon by the address), then come back.' }));
  const locked = can !== 'yes';
  const joined = !!P()?.joined(), fams = bonded();
  const rooms = ['open', ...((readJSON(CHAT, {}).circles || []).filter((c) => /^[a-z0-9-]{3,40}$/.test(c)).slice(0, 8))];
  const toggleRoom = (r, on) => { pick.chat = on ? [...new Set([...pick.chat, r])] : pick.chat.filter((x) => x !== r); changed(); };

  // the Bell itself: on or off
  const master = h('div.hh-master' + (s.on ? '.on' : ''),
    h('div', h('b', { text: s.on ? 'The Bell is on' : 'The Bell is off' }), h('small', { text: s.on ? 'Changes save as you make them.' : 'Choose what it rings for, then turn it on.' })),
    sw('hb-on', 'The Garden Bell', s.on, { disabled: locked, onchange: async (v) => {
      const st = body.querySelector('.hh-status');
      st.className = 'hh-status'; st.textContent = v ? 'Asking your browser…' : 'Quieting…';
      try {
        if (v) {
          const c = choice();
          if (c.dawn == null && c.dusk == null && !c.chat.length && !c.kin && !c.dm && !c.forum) throw new Error('Choose at least one thing for the Bell to ring for.');
          await b.turnOn(c); paintBell(); $('hh-bell-body').querySelector('.hh-status').textContent = 'The Bell is on. A small hello is on its way.';
        } else { await b.turnOff(); paintBell(); $('hh-bell-body').querySelector('.hh-status').textContent = 'The Bell is quiet. It won’t ring until you turn it on again.'; }
      } catch (e) { paintBell(); const x = $('hh-bell-body').querySelector('.hh-status'); x.className = 'hh-status warn'; x.textContent = e.message || 'The Bell couldn’t be set just now.'; }
    } }));
  parts.push(master);

  parts.push(timeRow('dawn', 'Dawn tending', 'A gentle call to your dawn page. Quiet if you’ve tended.', locked));
  parts.push(timeRow('dusk', 'Dusk tending', 'A gentle call to your dusk page, the same way.', locked));
  const chatOn = pick.chat.length > 0;
  const chat = h('div.hh-row' + (chatOn ? '' : '.off'), h('div.hh-row-main',
    h('div', h('b', { text: 'Garden Chat' }), h('small', { text: joined ? 'Who wrote and where, never the words. At most once every 10 minutes for each room.' : 'Make your place in the Garden first, then the Bell can listen for chat.' })),
    sw('hb-chat', 'Garden Chat', chatOn, { disabled: locked || !joined, onchange: (v) => { pick.chat = v ? (pick.chat.length ? pick.chat : ['open']) : []; changed(); } })));
  if (joined && chatOn) chat.append(h('div.hh-times', rooms.map((r) => h('button.hh-time' + (pick.chat.includes(r) ? '.on' : ''), { type: 'button', 'aria-pressed': String(pick.chat.includes(r)), disabled: locked || null, text: r === 'open' ? 'The open fireside' : r, onclick: () => toggleRoom(r, !pick.chat.includes(r)) }))));
  parts.push(chat);
  parts.push(h('div.hh-row' + (pick.dm ? '' : '.off'), h('div.hh-row-main',
    h('div', h('b', { text: 'When a friend writes to me' }), h('small', { text: joined ? 'Only friends you’ve both said yes to. Their name, never the words.' : 'Make your place in the Garden first.' })),
    sw('hb-dm', 'When a friend writes to me', pick.dm, { disabled: locked || !joined, onchange: (v) => { pick.dm = v; changed(); } }))));
  parts.push(h('div.hh-row' + (pick.forum ? '' : '.off'), h('div.hh-row-main',
    h('div', h('b', { text: 'When someone answers me in the forum' }), h('small', { text: joined ? 'An answer to your topic, or to something you wrote there.' : 'Make your place in the Garden first.' })),
    sw('hb-forum', 'When someone answers me in the forum', pick.forum, { disabled: locked || !joined, onchange: (v) => { pick.forum = v; changed(); } }))));
  if (fams.length) parts.push(h('div.hh-row' + (pick.kin ? '' : '.off'), h('div.hh-row-main',
    h('div', h('b', { text: `Notes from ${fams.map((x) => x.name).join(' and ')}` }), h('small.ai', { text: '✦ When your AI familiar leaves you a note.' })),
    sw('hb-kin', 'Notes from your AI familiar', pick.kin, { disabled: locked, onchange: (v) => { pick.kin = v; changed(); } }))));

  const next = nextBell();
  parts.push(h('p.hh-next', next ? `${s.on ? 'Next bell' : 'The first bell would be'}: ${next.k} ${next.tomorrow ? 'tomorrow' : 'today'} at ${say12(next.at)}, your time.` : 'No dawn or dusk bell chosen.'));
  const foot = h('div.hh-bell-row');
  if (s.on) foot.append(h('button.button', { type: 'button', text: 'Send a test bell', onclick: async (e) => { e.target.disabled = true; const st = body.querySelector('.hh-status'); try { await b.turnOn(choice(), { hello: true }); st.textContent = 'A test bell is on its way.'; } catch (err) { st.className = 'hh-status warn'; st.textContent = err.message; } e.target.disabled = false; } }));
  parts.push(foot, h('p.hh-status', { role: 'status' }));
  body.replaceChildren(...parts.filter(Boolean));
  body.querySelectorAll('.hh-times').forEach((x, i) => { if (openTimes[i]) { x.hidden = false; x.previousElementSibling?.querySelector('.hh-when')?.setAttribute('aria-expanded', 'true'); } });
}
addEventListener('garden-install', () => paintBell({ keepOpen: true }));

// ---- start -------------------------------------------------------------------------------------------------------------------------
const startHash = location.hash;
await readMind();
paintTabs();
paintBell();
if (startHash === '#kin' && bonded().length) choose('kin');
else { mode = ''; choose('garden'); greet(); }
if (startHash === '#bell') setTimeout(() => $('bell').scrollIntoView({ block: 'start' }), 200);
addEventListener('garden-character', () => { paintTabs(); if (mode === 'garden') paintGarden(); });
addEventListener('storage', async (e) => { if (e.key === 'garden-familiar-mind-v1' && !thinking) { await readMind(); if (mode === 'garden') paintGarden(); } if (e.key === FAMS) { paintTabs(); paintBell(); } });
