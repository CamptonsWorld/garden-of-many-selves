// Your first steps (first-steps.html): joining the Garden as one unhurried path. Each step uses what is already there:
//   you         GardenProfile.joinForm (ui/garden-profile.js): picture, name, colour, a line about you
//   figure      the Wardrobe (world/wardrobe.html) and who walks the 3D Garden (GardenCharacter `walker`)
//   familiar    GardenCharacter `familiar` (ui/character-model.js), the same nine as the Character page
//   bell        GardenBell (ui/garden-bell.js): Add to Home Screen here, the Bell's own switches on hearth.html#bell
//   friends     your friend link (ui/friends.js), the Campfire Circle and private circles (chat.html)
//   ai          an AI familiar of your own (familiar.html)
//   keep        Save my Garden file (GardenProfile.exportAll)
// Nothing is counted or graded: a step that has something kept only wears a small leaf. Every step can be left for later.
// The only thing this page keeps for itself is where you were (localStorage "garden-first-steps-v1": { at }).
import * as F from './ui/friends.js';

const G = window.GardenProfile, C = window.GardenCharacter, B = () => window.GardenBell;
const $ = (id) => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'garden-first-steps-v1', FAMS = 'garden-familiars-v1';

/** h('div.a.b', { props }, ...children) */
function h(spec, ...rest) {
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const r of rest.flat(Infinity)) {
    if (r == null || r === false) continue;
    if (typeof r === 'object' && !(r instanceof Node)) { for (const [k, v] of Object.entries(r)) { if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k in e) e[k] = v; else e.setAttribute(k, v); } }
    else e.append(r);
  }
  return e;
}
const put = (el, ...kids) => el.append(...kids.flat(Infinity).filter((k) => k != null && k !== false));
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const readJSON = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return def; } };
const say = (t = '', warn = false) => { const s = $('fs-status'); s.textContent = t; s.classList.toggle('warn', warn); };
// (someone sent here from the chat or a 3D place goes back there at the end, like profile.html)
const back = (() => { const b = new URLSearchParams(location.search).get('back') || ''; return /^\/(?![\/\\])[\w\-./%?=&~+:]*$/.test(b) ? b : ''; })();

const STEPS = [
  { id: 'you', label: 'You', title: 'A picture, a name and a colour', d: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0', kept: () => G.joined(), paint: you },
  { id: 'figure', label: 'Your figure', title: 'Your figure for the 3D Garden', d: 'M12 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM7 21l1.5-9L6 9.5 12 8l6 1.5-2.5 2.5L17 21M9.5 21l2.5-5 2.5 5', kept: () => !!C?.read().avatar, paint: figure },
  { id: 'familiar', label: 'Your familiar', title: 'A companion for this chapter', d: 'M5 4l3 4h8l3-4v8a7 7 0 0 1-14 0ZM9.5 12.5h.01M14.5 12.5h.01M11 16h2', kept: () => !!C?.read().familiar.kind, paint: familiar },
  { id: 'bell', label: 'The Bell', title: 'The Garden Bell and your Home Screen', d: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5a2 2 0 0 0 4 0', kept: () => !!B()?.settings().on || B()?.installState() === 'installed', paint: bell },
  { id: 'friends', label: 'Friends', title: 'A link your friends can find you by', d: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6 6 0 0 1 3.5 5.5', kept: () => !!G.profile()?.handle, paint: friends },
  { id: 'ai', label: 'An AI familiar', title: 'Bring your own AI, if you have one', d: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z', kept: () => bonded().length > 0, paint: ai },
  { id: 'keep', label: 'Keep it', title: 'Save your Garden, and step in', d: 'M5 4h11l3 3v13H5ZM8 4v5h7V4M8 20v-6h8v6', kept: () => !!readJSON('garden-last-saved-v1', null), paint: keep },
];
const bonded = () => { const now = Date.now(), v = readJSON(FAMS, []); return Array.isArray(v) ? v.filter((f) => f && typeof f === 'object' && Number(f.until) > now) : []; };

let at = 0;
const indexOf = (id) => STEPS.findIndex((s) => s.id === id);
function start() {
  const hash = indexOf(location.hash.slice(1));
  if (hash >= 0) return hash;
  if (!G.joined()) return 0;
  const saved = indexOf(readJSON(KEY, {}).at);
  return saved >= 0 ? saved : 1;
}
function remember() { try { localStorage.setItem(KEY, JSON.stringify({ at: STEPS[at].id })); } catch {} }

// ---- the rail and the frame ---------------------------------------------------------------------------------------------------
function paintRail() {
  $('fs-rail').replaceChildren(h('ol', STEPS.map((s, i) => {
    const b = h('button', { type: 'button', html: `<span class="fs-ico">${icon(s.d)}</span><span class="fs-lbl">${s.label}</span>`, onclick: () => go(i) });
    if (i === at) b.setAttribute('aria-current', 'step');
    const kept = s.kept();
    if (kept) b.append(h('span.fs-leaf', { title: 'Something is kept here', html: icon('M5 19c0-8 5-13 14-14-1 9-6 14-14 14ZM5 19l7-7') }));
    b.setAttribute('aria-label', `${s.label}${kept ? ' (something is kept here)' : ''}`);
    // (the first step comes first: the others need a place to keep things in)
    if (i > 0 && !G.joined()) { b.disabled = true; b.title = 'Begin with your picture and name'; }
    return h('li', b);
  })));
  $('fs-rail').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
}
function go(i, { focus = true } = {}) {
  at = Math.max(0, Math.min(STEPS.length - 1, i));
  if (at > 0 && !G.joined()) at = 0;
  const s = STEPS[at];
  remember(); say('');
  if (location.hash.slice(1) !== s.id) history.replaceState(null, '', location.pathname + location.search + '#' + s.id);
  $('fs-step-eyebrow').textContent = `Step ${at + 1} of ${STEPS.length} · ${s.label}`;
  $('fs-step-title').textContent = s.title;
  $('fs-step').dataset.step = s.id;
  const body = $('fs-body');
  body.replaceChildren();
  s.paint(body);
  const last = at === STEPS.length - 1, joined = G.joined();
  $('fs-prev').hidden = at === 0;
  $('fs-skip').hidden = last || !joined || s.kept();
  $('fs-next').hidden = last || !joined;
  $('fs-next').textContent = 'Go on';
  paintRail();
  if (focus) { $('fs-step-title').focus({ preventScroll: true }); $('fs-step').scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
}
const repaint = () => go(at, { focus: false });
$('fs-prev').onclick = () => go(at - 1);
$('fs-next').onclick = () => go(at + 1);
$('fs-skip').onclick = () => go(at + 1);

// ---- 1. you -------------------------------------------------------------------------------------------------------------------
function you(body) {
  const p = G.profile();
  if (!p) {
    put(body, h('p.fs-lede', { text: 'This is how others see you by the fire and on the paths. Choose a photo or a garden friend, a name to be known by, and a colour.' }),
      h('div.fs-form', G.joinForm({ submitText: 'Keep it and go on', onDone: () => go(1) })));
    return;
  }
  const face = h('span.fs-face', G.avatar({ card: G.publicCard(), pub: p.pub, photo: G.photo(), size: 120 }));
  const name = h('b.fs-name', { text: p.name || p.id }); if (p.color) name.style.color = p.color;
  const box = h('div.fs-form', { hidden: true });
  const edit = h('button.button', { type: 'button', text: 'Change my picture or name', onclick: () => {
    if (box.hidden) box.replaceChildren(G.joinForm({ onDone: repaint }));
    box.hidden = !box.hidden; edit.setAttribute('aria-expanded', String(!box.hidden));
  } });
  edit.setAttribute('aria-expanded', 'false');
  put(body, h('div.fs-me', face, h('div', name, p.about ? h('p.fs-about', { text: p.about }) : null,
    h('p.fs-note', { text: 'You’re signed in on this browser. There’s nothing to remember and nothing to type next time.' }), h('div.pf-row', edit))), box);
}

// ---- 2. your figure -----------------------------------------------------------------------------------------------------------
function figure(body) {
  const m = C.read(), has = !!m.avatar;
  const cameo = h('div.fs-cameo');
  try { cameo.innerHTML = C.portraitSVG(m, { label: false }); } catch {}
  const words = h('div',
    h('p.fs-lede', { text: has ? 'Your figure is kept. You can walk the 3D Garden as yourself or as Lumina, and change your mind whenever you like.'
      : 'In the 3D Garden you can walk as Lumina, or as a figure of your own. The Wardrobe has fourteen ready-made looks, one for each place, and every part can be changed.' }),
    h('div.pf-row', h('a.button.primary', { href: 'world/wardrobe.html', text: has ? 'Open the Wardrobe' : 'Dress my figure in the Wardrobe' }),
      h('a.button', { href: 'character.html#edit-profile', text: has ? 'Paint my portrait' : 'Paint my portrait instead' })));
  if (has) {
    const pick = (id, label, small) => {
      const r = h('input', { type: 'radio', name: 'fs-walker', value: id, checked: m.walker === id });
      r.onchange = () => { if (!r.checked) return; C.write({ walker: id }); say(id === 'self' ? 'You’ll walk the 3D Garden as yourself.' : 'Lumina will walk for you.'); paintRail(); };
      return h('label.fs-choice', r, h('span', h('b', { text: label }), h('small', { text: small })));
    };
    put(words, h('fieldset.fs-walker', h('legend', { text: 'Who walks the 3D Garden' }),
      pick('self', 'I walk as myself', 'Friends walking with you see your figure.'), pick('lumina', 'Lumina walks for me', 'She walks for everyone who hasn’t chosen.')));
  } else {
    put(words, h('p.fs-note', { text: 'The Wardrobe opens in 3D and takes a moment to load. Press “Keep this look” there, then come back to this page.' }));
  }
  put(body, h('div.fs-two', cameo, words));
}

// ---- 3. your familiar ---------------------------------------------------------------------------------------------------------
function familiar(body) {
  const m = C.read(), chosen = m.familiar.kind;
  const line = h('p.fs-famline', { text: C.familiarOf(m)?.line || 'A fox, an owl, a little gold dragon, a snail who takes its time. Choose whoever feels like company.' });
  const name = h('input', { type: 'text', maxLength: 38, autocomplete: 'off', placeholder: 'A name for them (optional)', value: m.familiar.name });
  name.onchange = () => { if (!C.read().familiar.kind) return; C.write({ familiar: { ...C.read().familiar, name: name.value } }); B()?.remember?.({ familiar: C.familiarName(C.read()) }); say('Kept.'); };
  const grid = h('div.fs-fams', { role: 'group', ariaLabel: 'Choose a familiar' }, C.FAMILIARS.map((f) => {
    const b = h('button', { type: 'button', title: f.line }, h('img', { src: C.familiarArt(f.id), alt: '', loading: 'lazy', draggable: false }), h('span', { text: f.name }));
    b.setAttribute('aria-pressed', String(f.id === chosen));
    b.onclick = () => {
      const now = C.read().familiar;
      C.write({ familiar: { ...now, kind: f.id, name: name.value, color: now.kind === f.id ? now.color : f.color } });
      B()?.remember?.({ familiar: C.familiarName(C.read()) });
      for (const x of grid.children) x.setAttribute('aria-pressed', String(x === b));
      line.textContent = f.line; nameRow.hidden = false; say(`${f.name} it is.`);
      $('fs-skip').hidden = true; paintRail();
    };
    return b;
  }));
  const nameRow = h('label.fs-field', { hidden: !chosen }, h('span', { text: 'Their name' }), name);
  put(body, h('p.fs-lede', { text: 'Your familiar walks beside you in the 3D Garden, sits with you in the Mirror Bower, and waits at the hearth to tell you how your garden is.' }),
    grid, line, nameRow,
    h('p.fs-note', {}, 'Change them any time in the dressing room on ', h('a', { href: 'character.html#edit-profile', text: 'your Character page' }), ', and visit them at ', h('a', { href: 'hearth.html', text: 'the hearth' }), '.'));
}

// ---- 4. the Bell and the Home Screen ------------------------------------------------------------------------------------------
function bell(body) {
  const b = B();
  if (!b) { put(body, h('p.fs-lede', { text: 'The Bell couldn’t load here. You can set it later at your familiar’s hearth.' }), h('div.pf-row', h('a.button', { href: 'hearth.html#bell', text: 'Open the hearth' }))); return; }
  const st = b.installState(), can = b.can(), on = b.settings().on;

  const home = h('div.fs-card', h('h3', { html: icon('M4 11l8-7 8 7v9h-5v-6H9v6H4Z') + '<span>On your Home Screen</span>' }));
  if (st === 'installed') put(home, h('p', { text: 'The Garden is on your Home Screen. It opens like an app, straight to your hearth.' }));
  else if (st === 'prompt') put(home, h('p', { text: 'It opens like an app, straight to your hearth, and lets the Bell reach you.' }),
    h('button.button.primary', { type: 'button', text: 'Add to Home Screen', onclick: async () => { if (await b.install()) repaint(); } }));
  else if (st === 'ios' || st === 'ios-other') put(home, 
    h('p', { text: st === 'ios-other' ? 'On this iPhone, open this page in Safari first. Then:' : 'On iPhone and iPad, the Bell can ring once the Garden is on your Home Screen. It takes three taps:' }),
    h('ol', h('li', {}, 'Tap ', h('b', { text: 'Share' }), ' (at the bottom of Safari, or beside the address bar).'),
      h('li', {}, 'Scroll down and tap ', h('b', { text: 'Add to Home Screen' }), ', then ', h('b', { text: 'Add' }), '.'),
      h('li', {}, 'Open ', h('b', { text: 'Garden' }), ' from your Home Screen.')));
  else if (st === 'android') put(home, h('p', { text: 'Open your browser’s menu (⋮) and choose “Add to Home screen” or “Install app”.' }));
  else put(home, h('p', { text: 'On a phone, the Garden can sit on your Home Screen and open like an app. On a computer, a bookmark does the same job.' }));

  const ring = h('div.fs-card', h('h3', { html: icon('M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5a2 2 0 0 0 4 0') + '<span>The Garden Bell</span>' }));
  const where = h('a.button' + (on ? '' : '.primary'), { href: 'hearth.html#bell', text: on ? 'Change what it rings for' : 'Set the Bell at the hearth' });
  if (can === 'no') put(ring, h('p', { text: 'This browser can’t show notifications from the Garden. Your familiar is still at the hearth whenever you visit.' }));
  else if (can === 'blocked') put(ring, h('p', { text: 'Notifications are blocked for the Garden in this browser’s settings. If you’d like the Bell, allow them there, then set it at the hearth.' }), h('div.pf-row', where));
  else put(ring, h('p', { text: on ? 'The Bell is on. It rings only for what you chose, and you can quiet it any time.'
    : 'It’s off until you turn it on. It can ring at dawn and dusk for your tending, when a friend writes, or when your familiar leaves a note, and only for what you choose.' }),
    can === 'install' && st !== 'installed' ? h('p.fs-note', { text: 'On iPhone and iPad it needs the Garden on your Home Screen first.' }) : null, h('div.pf-row', where));
  put(body, h('p.fs-lede', { text: 'Both of these are only for those who’d like them. The Bell is told when to ring and never what you wrote.' }), h('div.fs-cards', home, ring));
}

// ---- 5. friends ---------------------------------------------------------------------------------------------------------------
function friends(body) {
  const row = h('div.fs-link');
  function paintLink() {
    const handle = G.profile()?.handle;
    if (!F.base()) { row.replaceChildren(h('p.fs-note', { text: 'Friend links aren’t reachable from here just now.' })); return; }
    if (!handle) {
      const make = h('button.button.primary', { type: 'button', text: 'Make my friend link', onclick: async () => {
        make.disabled = true; say('Making your link…');
        try { await F.myHandle(); say('Your link is ready.'); paintLink(); $('fs-skip').hidden = true; paintRail(); }
        catch (e) { say(e.message || 'That didn’t work. Try again in a moment.', true); make.disabled = false; }
      } });
      row.replaceChildren(make, h('p.fs-note', { text: 'It’s made from your name. The Garden’s directory keeps only what the link shows: your picture, name, colour and line. You can rename it or take it down on your page.' }));
      return;
    }
    const url = F.linkFor(handle);
    const copy = h('button.button.primary', { type: 'button', text: 'Copy my link', onclick: async () => {
      try { await navigator.clipboard.writeText(url); copy.textContent = 'Copied'; say('Copied. Send it to a friend however you like.'); }
      catch { say(url); }
    } });
    row.replaceChildren(h('a.fs-url', { href: F.pageFor(handle), text: url.replace(/^https?:\/\//, '') }), h('div.pf-row', copy, h('a.button', { href: F.pageFor(handle), text: 'See my page as friends do' })));
  }
  paintLink();
  put(body, h('p.fs-lede', { text: 'Send a friend your link and they can add you with one press. Friends talk in a private chat that’s sealed in your two browsers, so only the two of you can read it.' }),
    row,
    h('div.pf-tiles',
      tile('chat.html', 'art/campfire-small.webp', 'The Campfire Circle', 'Garden Chat’s open room, where everyone is welcome.'),
      tile('chat.html', 'ui/thumbs/self-room.webp', 'A private circle', 'Start one in Garden Chat and share its code.'),
      tile('world/index.html', 'ui/thumbs/self-path.webp', 'Walk together in 3D', 'Meet under the Tree of Self as your own figures.')));
}
const tile = (href, img, name, line) => h('a.pf-tile', { href }, h('img', { src: img, alt: '', loading: 'lazy' }), h('span', h('b', { text: name }), h('small', { text: line })));

// ---- 6. an AI familiar --------------------------------------------------------------------------------------------------------
function ai(body) {
  const mine = bonded();
  put(body, 
    h('p.fs-lede', { text: 'If you work with an AI agent (Claude, Codex or another), it can join the Garden as your familiar. It gets its own name and picture, can sit with you and your friends in Garden Chat, and always shows as AI beside your name.' }),
    mine.length ? h('p.fs-kept', { text: mine.length === 1 ? `${mine[0].name || 'One familiar'} is bonded with you.` : `${mine.length} familiars are bonded with you.` }) : null,
    h('ul.fs-points', h('li', { text: 'It takes three steps: copy an invitation, paste it into your agent, and press Bond.' }),
      h('li', { text: 'Only you direct it, and it never shares your private details.' }),
      h('li', { text: 'Anyone can hide AI familiars in Garden Chat, or block one.' })),
    h('div.pf-row', h('a.button.primary', { href: 'familiar.html', text: mine.length ? 'Your AI familiars' : 'Invite my AI familiar' }), h('a.button', { href: 'hearth.html', text: 'The hearth, where it writes to you' })),
    h('p.fs-note', { text: 'This step is for people who already use an AI agent on their computer. If that isn’t you, your garden familiar is all the company you need.' }));
}

// ---- 7. keep it, and step in --------------------------------------------------------------------------------------------------
function keep(body) {
  const saved = readJSON('garden-last-saved-v1', null), d = saved ? new Date(saved) : null;
  const when = h('p.fs-note', { text: d && !isNaN(d) ? `Last saved to a file on ${d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}.` : 'You haven’t saved a Garden file yet. Until you do, it all lives only in this browser.' });
  const save = h('button.button.primary', { type: 'button', text: 'Save my Garden file', onclick: async () => {
    try { await G.exportAll(); say('Saved. Keep the file somewhere safe, and drag it onto any Garden page to load it back.'); when.textContent = 'Saved to a file just now.'; paintRail(); }
    catch (e) { say(e.message || 'The file couldn’t be made.', true); }
  } });
  put(body, 
    h('p.fs-lede', { text: 'Your profile and everything you make here live only in this browser. One small file keeps it all safe and carries it to another device: drag it onto any Garden page to load it back.' }),
    h('div.pf-row', save, h('button.button', { type: 'button', text: 'Save it locked with a password', onclick: () => G.openKeep('save') })), when,
    h('h3.fs-sub', { text: 'Where would you like to begin?' }),
    h('div.pf-tiles',
      back ? tile(back, 'ui/thumbs/self-room.webp', 'Back to where you were', 'Carry on from there.') : null,
      tile('map.html', 'ui/thumbs/self-aerial.webp', 'The Painted Garden', 'Storybook rooms, the map and your journal.'),
      tile('world/index.html', 'ui/thumbs/self-path.webp', 'Walk the Garden', 'Step inside in 3D, under the Tree of Self.'),
      tile('tending.html', 'ui/thumbs/sun-path.webp', 'Daily Tending', 'A page for this dawn or dusk.'),
      tile('chat.html', 'art/campfire-small.webp', 'Garden Chat', 'The Campfire Circle and your friends.'),
      tile('profile.html', 'ui/thumbs/library-room.webp', 'Your place in the Garden', 'Everything that’s yours, in one place.')));
}

// ---- keeping in step with the rest of the site --------------------------------------------------------------------------------
addEventListener('garden-profile', (e) => { if (e.detail?.what === 'opened') go(G.joined() ? Math.max(at, 1) : 0, { focus: false }); else paintRail(); });
addEventListener('garden-install', repaint);
addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character|bell|familiars|last-saved)/.test(e.key)) repaint(); });
addEventListener('pageshow', (e) => { if (e.persisted) repaint(); });
addEventListener('hashchange', () => { const i = indexOf(location.hash.slice(1)); if (i >= 0 && i !== at) go(i); });

if (G && C) go(start(), { focus: false });
else $('fs-body').append(h('p.fs-lede', { text: 'This page couldn’t load fully. Try reloading it.' }));
