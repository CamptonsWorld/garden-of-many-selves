// The team's dashboard. One module, no build step: desk.js asks the desk (../src/desk.js) and paints what comes back.
// Words people wrote are only ever set as text, never as markup.
const app = document.getElementById('app'), toastBox = document.getElementById('toast');
let S = null, T = null; // (S: everything for the lists; T: the part only owners see, fetched when asked for)
const typed = new Map(); // (what someone is in the middle of writing, so a repaint can't lose it)
const view = { q: '', stage: 'open', way: '', owner: '', as: 'list', tasks: 'open', book: '', year: '' };

// ---- small helpers
function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k in n && !k.includes('-') && k !== 'list') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(Infinity).filter((x) => x != null && x !== false && x !== ''));
  return n;
}
const ICONS = {
  today: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.300 6.300l1.400 1.400M16.300 16.300l1.400 1.400M6.300 17.700l1.400-1.400M16.300 7.700l1.400-1.400M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 4.500a3.300 3.300 0 0 1 0 6.200M17.500 14.300c2.200.7 3.500 2.900 3.500 5.700',
  approvals: 'M4 12.500l5 5L20 6.500', tasks: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  programs: 'M4 5.500c3-1.500 6-1 8 1 2-2 5-2.500 8-1V19c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6.500V20',
  money: 'M12 3.500c4.700 0 8 1.500 8 3.500s-3.300 3.500-8 3.500S4 9 4 7s3.300-3.500 8-3.500zM4 7v10c0 2 3.300 3.500 8 3.500s8-1.500 8-3.500V7M4 12c0 2 3.300 3.500 8 3.500s8-1.500 8-3.500',
  team: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', garden: 'M12 21v-8M12 13c-4 0-6-2.500-6-6 4 0 6 2.500 6 6zM12 15c3.500 0 6-2 6-5.500-3.500 0-6 2-6 5.500zM5 21h14', more: 'M5 12h.01M12 12h.01M19 12h.01',
};
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.append(p); return s; };
const options = (obj, now, first) => [first != null && h('option', { value: '' }, first), ...Object.entries(obj).map(([v, t]) => h('option', { value: v, selected: v === now }, t))];
const field = (label, input) => { input.id ||= 'f' + Math.random().toString(36).slice(2, 9); return h('div', {}, h('label', { htmlFor: input.id }, label), input); };
const can = (n) => ({ owner: 3, approver: 2, helper: 1, moderator: 0 })[S.me.role] >= n;
const ROLE = { moderator: 'Moderator', helper: 'Helper', approver: 'Can approve', owner: 'Admin' };
const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const today = () => day(Date.now());
const date = (t) => { const d = typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
const ago = (t) => { const d = Math.round((new Date(today()) - new Date(day(t))) / 864e5); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? `${d} days ago` : date(t); };
const since = (t) => { const a = ago(t); return /y$/.test(a) ? a.toLowerCase() : /ago$/.test(a) ? a : 'on ' + a; }; // (the same, inside a sentence)
const dollars = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const memberName = (id) => S.team.find((m) => m.id === id)?.name || '';
const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;
const keep = (key, box, start = '') => { box.value = typed.has(key) ? typed.get(key) : start; box.addEventListener('input', () => typed.set(key, box.value)); return box; };
const WHY = {
  slow: 'That was a lot of tries. Please wait an hour.', role: 'Your role can’t do that. Ask someone who can approve.', gone: 'Someone else has already dealt with that.', terms: 'Note the terms they agreed to first: the version and the date.',
  joined: 'They need to have joined the program first.', last: 'There has to be at least one admin.', code: 'That link or code has been used or is too old. Ask for a new one.', passkey: 'That passkey isn’t known here.', late: 'That took too long. Please try again.',
  garden: 'We couldn’t reach the chats and the forum. Please try again in a moment.', keeper: 'They’re on the team. Take them off the team first.', tend: 'That didn’t work here.',
  amount: 'The amount needs to be more than zero.', what: 'It needs a date, an amount and a few words.', link: 'The link needs to start with https://', guide: 'A guide needs an id (small letters and dashes), a title, a program and some words.', text: 'Write a few words first.', title: 'Write a few words first.', long: 'That’s too long.', nobody: 'That person isn’t here any more.',
};
let toastTimer;
function toast(text, bad) { toastBox.textContent = text; toastBox.className = bad ? 'bad' : ''; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.textContent = ''; }, bad ? 7000 : 3500); }
async function ask(path, body = {}) {
  let r, j;
  try { r = await fetch(path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(40000) }); j = await r.json(); } catch { throw Object.assign(new Error('We couldn’t reach the desk. Please try again.'), { why: 'down' }); }
  if (r.status === 401 && path.startsWith('/api/')) { S = null; door(); throw Object.assign(new Error('You’ve been signed out. Please sign in again.'), { why: 'out' }); }
  if (!r.ok) throw Object.assign(new Error(WHY[j.error] || 'That didn’t work. Please try again.'), { why: j.error });
  return j;
}
/** Does something at the desk, fetches everything again and repaints. Gives back the answer, or null. */
async function act(op, body, said) {
  for (const b of app.querySelectorAll('button')) b.disabled = true;
  try { const r = await ask('/api/' + op, body); S = await ask('/api/all'); await paint(false); if (said) toast(said); return r; }
  catch (e) { toast(e.message, true); if (S) for (const b of app.querySelectorAll('button')) b.disabled = false; if (e.why === 'gone') { S = await ask('/api/all'); paint(false); } return null; }
}
const copy = async (text, said = 'Copied.') => { try { await navigator.clipboard.writeText(text); toast(said); } catch { toast('This browser wouldn’t copy. Select the words and copy them by hand.', true); } };
/** Asks before something that can't be undone, or shows something once. */
function dialog(title, body, buttons) {
  return new Promise((done) => {
    const d = h('dialog', { 'aria-label': title }, h('div', { class: 'stack' }, h('h2', {}, title), body, h('div', { class: 'row end' }, buttons.map(([label, value, cls]) => h('button', { type: 'button', class: cls || '', onclick: () => { d.close(); done(value); } }, label)))));
    d.addEventListener('cancel', () => done(null)); d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  });
}
const sure = (title, text, yes) => dialog(title, h('p', {}, text), [['Keep it', false], [yes, true, 'gold']]);

// ---- signing in
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function signIn() {
  const s = await ask('/auth/start');
  const c = await navigator.credentials.get({ publicKey: { challenge: bytes(s.challenge), rpId: s.rpId, userVerification: 'required', timeout: 120000 } });
  await ask('/auth/in', { challenge: s.challenge, id: c.id, client: b64u(c.response.clientDataJSON), auth: b64u(c.response.authenticatorData), sig: b64u(c.response.signature) });
}
async function joinWith(code, name) {
  const s = await ask('/auth/join', { code, name });
  if (s.need) return s;
  const c = await navigator.credentials.create({ publicKey: { challenge: bytes(s.challenge), rp: s.rp, user: { ...s.user, id: bytes(s.user.id) }, pubKeyCredParams: s.params, attestation: 'none', timeout: 120000, authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' } } });
  return ask('/auth/joined', { challenge: s.challenge, id: c.id, client: b64u(c.response.clientDataJSON), auth: b64u(c.response.getAuthenticatorData()), key: b64u(c.response.getPublicKey()), alg: c.response.getPublicKeyAlgorithm() });
}
async function door(code = '', needName = false) {
  let ready = true;
  try { ready = (await ask('/auth/me')).ready; } catch {}
  const oops = h('p', { class: 'late', role: 'alert' });
  const go = (fn) => async (e) => {
    e?.preventDefault(); oops.textContent = '';
    try { const r = await fn(); if (r?.need) return door(code, true); await start(); }
    catch (err) { oops.textContent = err.name === 'NotAllowedError' ? 'The passkey was cancelled or didn’t match. Please try again.' : err.name === 'InvalidStateError' ? 'This device already has a passkey here. Try signing in.' : err.name === 'SecurityError' || !window.PublicKeyCredential ? 'This browser can’t use passkeys here. Try another browser or device.' : err.message; }
  };
  const codeBox = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, autocapitalize: 'none', required: true }), nameBox = h('input', { type: 'text', autocomplete: 'given-name', maxLength: 40, required: true });
  app.replaceChildren(h('main', { id: 'main', class: 'door' },
    h('h1', { tabIndex: -1 }, code ? 'Welcome to the desk' : 'The Garden’s desk'),
    code ? [
      h('p', { class: 'soft' }, 'This link adds a passkey to this device. You’ll sign in with your fingerprint, face or PIN, with no password to remember.'),
      h('form', { class: 'stack', onsubmit: go(() => joinWith(code, nameBox.value)) }, needName && field('Your first name', nameBox), h('button', { class: 'gold' }, 'Make my passkey')),
      h('button', { class: 'plain', onclick: () => door() }, 'I already have one'),
    ] : ready ? [
      h('p', { class: 'soft' }, 'For the team. Use the passkey on this device.'),
      h('button', { class: 'gold', onclick: go(signIn) }, 'Sign in with a passkey'),
      h('details', {}, h('summary', {}, 'I have a code'), h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); door(codeBox.value.trim()); } }, field('Code', codeBox), h('button', {}, 'Use it'))),
    ] : [
      h('p', { class: 'soft' }, 'Nobody has signed in here yet. Type the setup code to become the first admin. The form on the site opens once you have.'),
      h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); door(codeBox.value.trim(), true); } }, field('Setup code', codeBox), h('button', { class: 'gold' }, 'Next')),
    ], oops));
  document.title = 'The Garden’s desk'; if (code) app.querySelector('h1').focus();
}

// ---- getting around
const PAGES = { today: ['Today', 1], garden: ['The Garden', 0], people: ['People', 1], approvals: ['Approvals', 1], tasks: ['To do', 1], programs: ['Programs', 1], money: ['Money', 2], team: ['Team', 0] };
const where = () => { const first = can(1) ? 'today' : 'garden', [, page = first, id = ''] = (location.hash.match(/^#\/([a-z]+)(?:\/([a-z0-9-]+))?/) || []); return (PAGES[page] && can(PAGES[page][1])) || (can(1) && (page === 'person' || page === 'more')) ? { page, id } : { page: first, id: '' }; };
const needsYes = () => S.ideas.filter((i) => i.state === 'open'), toSend = () => S.ideas.filter((i) => i.state === 'yes' && i.kind === 'reply');
function frame(page, ...kids) {
  const at = page === 'person' ? 'people' : page, count = { garden: S.reports, today: S.people.filter((p) => p.stage === 'new').length, approvals: needsYes().length + toSend().length };
  const link = (k, name = PAGES[k][0], on = at === k) => h('a', { href: '#/' + k, 'aria-current': on ? 'page' : null }, icon(k), h('span', {}, name), count[k] ? h('span', { class: 'count', 'aria-label': `${count[k]} waiting` }, count[k]) : null);
  const mine = Object.keys(PAGES).filter((k) => can(PAGES[k][1]));
  return h('div', { class: 'frame' },
    h('nav', { class: 'side', 'aria-label': 'Pages' }, h('p', { class: 'brand' }, 'The Garden’s desk'), mine.map((k) => link(k)), h('span', { class: 'grow' }), h('small', { class: 'row' }, h('span', {}, `Signed in as ${S.me.name}`)), h('button', { onclick: signOut }, 'Sign out')),
    h('main', { id: 'main' }, kids),
    h('nav', { class: 'tabs', 'aria-label': 'Pages' }, can(1) ? [['today', 'garden', 'people', 'approvals'].map((k) => link(k)), link('more', 'More', ['more', 'tasks', 'programs', 'money', 'team'].includes(at))] : mine.map((k) => link(k))));
}
const top = (title, line, ...right) => h('header', { class: 'top' }, h('div', {}, h('h1', { tabIndex: -1 }, title), line && h('p', { class: 'soft' }, line)), right.length ? h('div', { class: 'row' }, right) : null);
const signOut = async () => { try { await ask('/auth/out'); } catch {} S = T = null; typed.clear(); history.replaceState(null, '', location.pathname); door(); };
let turn = 0;
async function paint(fresh = true) {
  if (!S) return;
  const { page, id } = where(), mine = ++turn, y = scrollY, open = new Set([...app.querySelectorAll('details[open][data-k]')].map((d) => d.dataset.k));
  let kids;
  try { kids = await VIEWS[page](id); } catch (e) { if (!S) return; toast(e.message, true); if (page === 'person') { location.hash = '#/people'; return; } kids = [top(PAGES[page]?.[0] || 'The desk', e.message)]; }
  if (mine !== turn || !S) return;
  app.replaceChildren(frame(page, kids));
  for (const d of app.querySelectorAll('details[data-k]')) if (open.has(d.dataset.k)) d.open = true;
  const t = app.querySelector('h1'); document.title = `${t?.textContent || 'Desk'} · The Garden’s desk`;
  if (fresh) { scrollTo(0, 0); t?.focus({ preventScroll: true }); } else scrollTo(0, y);
}

// ---- pieces used on more than one page
const personOf = (id) => S.people.find((p) => p.id === id);
function personRow(p, note) {
  return h('a', { class: 'item', href: '#/person/' + p.id }, h('div', { class: 'words' },
    h('div', { class: 'row tight' }, h('b', {}, p.name), h('span', { class: 'tag' }, p.ways.map((w) => S.words.WAYS[w]).join(', ')), p.look.length ? h('span', { class: 'tag care' }, 'Read with care') : null),
    h('p', {}, note || p.summary)), h('div', { class: 'side-words' }, h('div', {}, S.words.STAGES[p.stage]), h('div', {}, ago(p.at))));
}
function taskRow(t, hide) {
  const p = personOf(t.person), late = t.due && !t.done && t.due < today();
  return h('div', { class: 'item task' + (t.done ? ' done' : '') }, h('input', { type: 'checkbox', checked: !!t.done, 'aria-label': `Done: ${t.title}`, onchange: (e) => act('task', { task: t.id, done: e.target.checked }, e.target.checked ? 'Done.' : 'Back on the list.') }),
    h('div', { class: 'words' }, h('b', {}, t.title), h('p', {}, [S.words.AREAS[t.area], memberName(t.owner) || 'Nobody yet'].join(' · '), p && !hide ? [' · ', h('a', { href: '#/person/' + p.id }, p.name)] : null)),
    h('div', { class: 'side-words row end tight' }, t.due ? h('span', { class: late ? 'late' : '' }, late ? `Was due ${date(t.due)}` : t.due === today() ? 'Today' : date(t.due)) : null, h('button', { class: 'plain', onclick: () => taskDialog(t) }, 'Edit')));
}
const list = (rows, empty) => h('div', { class: 'list' }, rows.length ? rows : h('p', { class: 'empty' }, empty));
const teamNames = () => Object.fromEntries(S.team.map((m) => [m.id, m.name]));
async function taskDialog(t = {}, person = '') {
  const title = h('input', { type: 'text', maxLength: 200, value: t.title || '' }), due = h('input', { type: 'date', value: t.due || '' }), area = h('select', {}, options(S.words.AREAS, t.area || 'people')), owner = h('select', {}, options(teamNames(), t.id ? t.owner : S.me.id, 'Nobody yet'));
  const r = await dialog(t.id ? 'Edit this' : 'Something to do', h('div', { class: 'stack' }, field('What', title), h('div', { class: 'grid' }, field('By when', due), field('Who', owner), field('Part of the work', area))), [t.id && ['Remove', 'remove', 'plain'], ['Not now', null], ['Save', 'save', 'gold']].filter(Boolean));
  if (r === 'remove') act('task', { task: t.id, remove: true }, 'Removed.');
  if (r === 'save') act('task', { task: t.id, title: title.value, due: due.value, area: area.value, owner: owner.value, person }, 'Saved.');
}
const first = (name) => name.trim().split(/\s+/)[0];
const filled = (text, p) => text.replaceAll('{name}', first(p.name)).replaceAll('{me}', S.me.name);
const KIND = { reply: 'A reply', stage: 'A step', program: 'A program', note: 'A note', task: 'Something to do' };
/** A suggestion waiting for a yes. */
function ideaCard(i, here) {
  const p = personOf(i.person), yes = can(2), key = 'idea' + i.id;
  const who = h('p', { class: 'soft' }, KIND[i.kind], p && !here ? [' for ', h('a', { href: '#/person/' + p.id }, p.name)] : null, `, suggested by ${i.by === 'AI' ? 'the AI' : i.by === 'The desk' ? 'the desk' : i.by}`);
  const no = h('button', { class: 'plain', onclick: () => act('decide', { idea: i.id, yes: false }, 'Let go.') }, 'No');
  const say = (label, body, said) => h('button', { class: 'gold', onclick: async () => { const b = body?.(); if (await act('decide', { idea: i.id, yes: true, body: b }, said)) typed.delete(key); } }, label);
  let what, buttons;
  if (i.kind === 'reply') {
    const box = keep(key, h('textarea', { maxLength: 4000, 'aria-label': 'The reply', readOnly: !yes }), i.body.text);
    what = [box, h('small', {}, '{name} and {me} are filled in when you send it.')];
    buttons = [say('Approve', () => ({ text: box.value }), 'Approved. Now it can be sent.'), no];
  } else if (i.kind === 'stage') { what = h('p', {}, 'Move to ', h('b', {}, S.words.STAGES[i.body.stage]), i.body.why ? `. ${i.body.why}` : ''); buttons = [say('Yes, move them', null, 'Moved.'), no]; }
  else if (i.kind === 'program') { what = h('p', {}, 'Offer ', h('b', {}, S.words.PROGRAMS[i.body.program]), i.body.why ? `. ${i.body.why}` : ''); buttons = [say('Yes, mark as offered', null, 'Marked as offered. Tell them in your reply.'), no]; }
  else if (i.kind === 'task') { what = h('p', {}, h('b', {}, i.body.title), i.body.due ? `, by ${date(i.body.due)}` : ''); buttons = [say('Add it', null, 'Added to the list.'), no]; }
  else { what = h('p', { class: 'say' }, i.body.text); buttons = [say('Keep it as a note', null, 'Kept.'), no]; }
  return h('article', { class: 'card stack' }, who, p && !here && p.summary ? h('p', {}, p.summary) : null, what, yes ? h('div', { class: 'row' }, buttons) : h('small', {}, 'Waiting for someone who can approve.'));
}
/** A reply someone has approved, ready to go from the team member's own email. */
function sendCard(i, here) {
  const p = personOf(i.person); if (!p) return null;
  const text = filled(i.body.text, p), get = () => ask('/api/person', { id: p.id, peek: true }).then((r) => r.person.contact);
  return h('article', { class: 'card stack' }, h('p', { class: 'soft' }, 'Approved by ' + i.who, here ? null : [', for ', h('a', { href: '#/person/' + p.id }, p.name)]), h('p', { class: 'say' }, text),
    h('div', { class: 'row' },
      h('button', { class: 'gold', onclick: async () => {
        let to; try { to = await get(); } catch (e) { return toast(e.message, true); }
        if (/^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(to)) location.href = `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent('From the Garden of Many Selves')}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`;
        else { await copy(text); dialog('Write to them here', h('p', {}, h('b', {}, to), h('br'), 'It isn’t an email address. The reply is copied, ready to paste.'), [['Done', true, 'gold']]); }
      } }, 'Open in my email'),
      h('button', { onclick: () => copy(text, 'The reply is copied.') }, 'Copy'), h('button', { onclick: () => act('sent', { idea: i.id }, 'Marked as sent.') }, 'I’ve sent it'), h('button', { class: 'plain', onclick: () => act('unsent', { idea: i.id }, 'Back to waiting.') }, 'Change it')));
}

// ---- the pages
const VIEWS = {
  today() {
    const open = S.people.filter((p) => ['new', 'reading'].includes(p.stage) && !p.answered), care = open.filter((p) => p.look.length), fresh = open.filter((p) => !p.look.length);
    const follow = S.people.filter((p) => p.follow && p.follow <= today() && p.stage !== 'closed'), due = S.tasks.filter((t) => !t.done && t.due && t.due <= today());
    const quiet = S.people.filter((p) => p.stage === 'talking' && Date.now() - p.touched > 14 * 864e5 && !p.follow), yes = needsYes(), send = toSend();
    const part = (title, rows, note) => rows.length ? h('section', {}, h('h2', {}, title), note && h('p', { class: 'soft' }, note), list(rows)) : null;
    const hour = new Date().getHours(), say = [fresh.length + care.length && `${many(fresh.length + care.length, 'answer')} to read`, S.reports && `${many(S.reports, 'report')} to look at`, yes.length && `${many(yes.length, 'suggestion')} waiting for a yes`, send.length && `${many(send.length, 'reply', 'replies')} to send`, follow.length + due.length && `${many(follow.length + due.length, 'thing')} due`].filter(Boolean);
    return [
      top(`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${S.me.name}`, say.length ? say.join(', ') + '.' : 'Nothing needs you right now.'),
      !S.open && h('div', { class: 'care-box', role: 'note' }, 'The form on the site is closed. ', can(3) ? h('a', { href: '#/team' }, 'Open it') : 'An admin can open it.'),
      S.reports ? h('section', {}, h('h2', {}, 'In the chats and the forum'), h('p', {}, h('a', { class: 'btn gold', href: '#/garden' }, `Look at ${many(S.reports, 'report')}`))) : null,
      part('Read these first', care.map((p) => personRow(p, p.look.join(' ')))),
      part('New answers', fresh.slice(0, 12).map((p) => personRow(p))), fresh.length > 12 && h('p', {}, h('a', { href: '#/people' }, `See all ${fresh.length}`)),
      (yes.length || send.length) ? h('section', {}, h('h2', {}, 'Waiting for a yes'), h('p', {}, h('a', { class: 'btn gold', href: '#/approvals' }, `Look at ${yes.length + send.length === 1 ? 'it' : 'all ' + (yes.length + send.length)}`))) : null,
      part('Write to them today', follow.map((p) => personRow(p, `You wanted to follow up ${p.follow === today() ? 'today' : 'on ' + date(p.follow)}.`))),
      part('Due', due.map((t) => taskRow(t))),
      part('Gone quiet', quiet.slice(0, 8).map((p) => personRow(p, `Nothing since ${date(p.touched)}.`))),
    ];
  },

  people() {
    const body = h('div'), W = S.words;
    const draw = () => {
      const q = view.q.toLowerCase().trim();
      const rows = S.people.filter((p) => (view.as === 'board' || (view.stage === 'open' ? p.stage !== 'closed' : view.stage === '' || p.stage === view.stage)) && (!view.way || p.ways.includes(view.way)) && (!view.owner || (view.owner === '-' ? !p.owner : p.owner === view.owner)) && (!q || `${p.name} ${p.place} ${p.summary} ${p.ways.map((w) => W.WAYS[w])} ${W.PROGRAMS[p.program] || ''}`.toLowerCase().includes(q)));
      const whenNone = S.people.length ? 'Nobody matches that.' : 'Nobody has written yet. Their answers will appear here.';
      body.replaceChildren(view.as === 'board'
        ? h('div', { class: 'board' }, Object.entries(W.STAGES).map(([s, name]) => { const c = rows.filter((p) => p.stage === s); return h('section', { class: 'col' }, h('h2', {}, name, h('span', { class: 'soft' }, c.length)), c.slice(0, 60).map((p) => h('a', { href: '#/person/' + p.id }, h('b', {}, p.name), h('small', {}, p.ways.map((w) => W.WAYS[w]).join(', ')), p.follow && h('small', { class: p.follow < today() ? 'late' : '' }, 'Follow up ' + date(p.follow))))); }))
        : h('div', {}, list(rows.slice(0, 200).map((p) => personRow(p)), whenNone), rows.length > 200 && h('p', { class: 'empty' }, `Showing 200 of ${rows.length}. Search to find the rest.`)));
    };
    const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search people', value: view.q, oninput: (e) => { view.q = e.target.value; draw(); } });
    const pick = (k, label, opts) => h('select', { 'aria-label': label, onchange: (e) => { view[k] = e.target.value; draw(); } }, opts);
    const as = h('button', { onclick: () => { view.as = view.as === 'list' ? 'board' : 'list'; paint(false); } }, view.as === 'list' ? 'See as a board' : 'See as a list');
    draw();
    return [top('People', many(S.people.filter((p) => p.stage !== 'closed').length, 'person', 'people')), h('div', { class: 'filters' }, search,
      view.as === 'list' ? pick('stage', 'Step', [h('option', { value: 'open', selected: view.stage === 'open' }, 'All but closed'), ...options(W.STAGES, view.stage)]) : h('span', { hidden: true }),
      pick('way', 'Way', options(W.WAYS, view.way, 'Every way')), pick('owner', 'Who looks after them', [...options(teamNames(), view.owner, 'Anyone’s'), h('option', { value: '-', selected: view.owner === '-' }, 'Nobody’s yet')]), as), body];
  },

  async person(id) {
    const r = await ask('/api/person', { id }), p = r.person, W = S.words, s = p.sorted || {}, yes = can(2);
    const row = personOf(id); if (row) row.stage = p.stage; // (opening it may have moved it on)
    const ideas = needsYes().filter((i) => i.person === id), send = toSend().filter((i) => i.person === id), tasks = S.tasks.filter((t) => t.person === id);
    const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.contact), note = keep('note' + id, h('textarea', { maxLength: 2000, placeholder: 'A call, a thought, something they said' }));
    const write = keep('write' + id, h('textarea', { maxLength: 4000 }), `Hi {name},\n\n\n\n{me}, for the Garden of Many Selves`);
    const NEXT = { reply: 'Write back', ask: 'Ask one more thing', later: 'Nothing needed yet', read: 'A person should read this before anyone answers' };
    const side = [
      h('div', { class: 'card stack' },
        field('Step', h('select', { onchange: async (e) => { const v = e.target.value, x = await act('stage', { id, stage: v }); if (x) toast(x.waiting ? 'Put forward. Someone who can approve will say yes or no.' : `Moved to ${W.STAGES[v]}.`); } }, options(W.STAGES, p.stage))),
        field('Who looks after them', h('select', { onchange: (e) => act('owner', { id, owner: e.target.value }, 'Saved.') }, options(teamNames(), p.owner, 'Nobody yet'))),
        field('Follow up on', h('input', { type: 'date', value: p.follow, onchange: (e) => act('follow', { id, date: e.target.value }, e.target.value ? 'It will be on Today that day.' : 'Cleared.') }))),
      programCard(p, r, yes),
      r.money.length && can(2) ? h('div', { class: 'card stack' }, h('h2', {}, 'Money'), r.money.map((m) => h('p', {}, `${date(m.date)}: ${m.way === 'in' ? 'in' : 'out'} ${dollars(m.cents)}, ${m.what}${m.state === 'planned' ? ' (planned)' : ''}`))) : null,
      h('div', { class: 'card' }, h('details', { 'data-k': 'log' }, h('summary', {}, 'What has happened'), h('ul', { class: 'notes' }, r.log.map((l) => h('li', {}, `${l.who} ${l.what}`, h('br'), h('small', {}, ago(l.at)))))),
        yes && h('button', { class: 'plain', onclick: async () => { if (await sure(`Remove ${p.name}?`, 'This removes their answers, notes, replies, to-dos and codes for good. Money lines stay, without their name.', 'Remove it all')) { location.hash = '#/people'; act('forget', { id }, 'Removed.'); } } }, 'Remove this person')),
    ];
    return [
      h('p', { class: 'back' }, h('a', { href: '#/people' }, 'All people')),
      top(p.name, `${p.ways.map((w) => W.WAYS[w]).join(', ')}. Wrote ${since(p.at)}${p.place ? `, near ${p.place}` : ''}.`),
      h('div', { class: 'two' }, h('div', { class: 'stack' },
        s.look?.length ? h('ul', { class: 'care-box', 'aria-label': 'Read with care' }, s.look.map((l) => h('li', {}, l))) : null,
        h('div', { class: 'card stack' }, h('h2', {}, 'In short'), h('p', {}, s.summary), h('p', { class: 'soft' }, 'Next: ', NEXT[s.next] || 'Write back', s.ask ? `. ${s.ask}` : ''), h('div', { class: 'row' }, h('small', {}, s.by === 'AI' ? 'Written by AI. It can be wrong.' : 'Sorted by plain rules.'), h('button', { class: 'plain', onclick: () => act('sort', { id }, 'Sorted again.') }, 'Sort again'))),
        h('div', { class: 'card' }, h('h2', {}, 'What they wrote'), h('dl', { class: 'answers' }, Object.entries(p.answers).flatMap(([w, a]) => [h('dt', {}, W.WAYS[w]), h('dd', {}, links(a))]), p.now && [h('dt', {}, 'Where they are'), h('dd', {}, W.NOW[p.now] + (p.help ? ', and would like help with making it their work' : ''))], p.asked && [h('dt', {}, 'Asked about'), h('dd', {}, W.PROGRAMS[p.asked])], h('dt', {}, 'How to reach them'), h('dd', {}, mail ? h('a', { href: 'mailto:' + p.contact }, p.contact) : p.contact))),
        send.map((i) => sendCard(i, true)), ideas.map((i) => ideaCard(i, true)),
        h('div', { class: 'card' }, h('details', { 'data-k': 'write', open: !ideas.length && !send.length && !p.answered }, h('summary', {}, p.answered ? 'Write to them again' : 'Write your own reply'), h('div', { class: 'stack' }, field('Your reply', write), h('div', { class: 'row' }, h('button', { class: 'gold', onclick: async () => {
          if (!write.value.replace(/Hi \{name\},|\{me\}, for the Garden of Many Selves/g, '').trim()) return toast('Write a few words first.', true);
          try { const i = await ask('/api/suggest', { id, kind: 'reply', text: write.value }); typed.delete('write' + id); if (yes) await act('decide', { idea: i.id, yes: true }, 'Ready to send.'); else { S = await ask('/api/all'); await paint(false); toast('Put forward for a yes.'); } } catch (e) { toast(e.message, true); }
        } }, yes ? 'Approve my reply' : 'Ask for a yes'))))),
        h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('h2', {}, 'To do'), h('span', { class: 'grow' }), h('button', { onclick: () => taskDialog({}, id) }, 'Add')), tasks.length ? list(tasks.map((t) => taskRow(t, true))) : h('p', { class: 'soft' }, 'Nothing yet.')),
        h('div', { class: 'card stack' }, h('h2', {}, 'Notes'), field('Add a note', note), h('div', { class: 'row' }, h('button', { onclick: async () => { if (await act('note', { id, text: note.value }, 'Kept.')) { typed.delete('note' + id); paint(false); } } }, 'Keep it'), h('small', {}, 'Only the team sees notes. The AI doesn’t.')),
          r.notes.length ? h('ul', { class: 'notes' }, r.notes.map((n) => h('li', {}, h('p', { class: 'say' }, n.text), h('div', { class: 'row tight' }, h('small', {}, `${n.by}, ${since(n.at)}`), h('button', { class: 'plain', onclick: async () => { if (await sure('Remove this note?', n.text.slice(0, 200), 'Remove')) act('unnote', { note: n.id }, 'Removed.'); } }, 'Remove'))))) : null)),
      h('aside', { class: 'stack' }, side)),
    ];
  },

  approvals() {
    const yes = needsYes(), send = toSend(), care = yes.sort((a, b) => a.at - b.at);
    return [top('Approvals', 'Nothing is sent or moved forward until one of you says yes.'),
      send.length ? h('section', {}, h('h2', {}, 'Approved, to send'), h('div', { class: 'stack' }, send.map((i) => sendCard(i)))) : null,
      h('section', {}, h('h2', {}, 'Waiting for a yes'), yes.length ? h('div', { class: 'stack' }, care.slice(0, 40).map((i) => ideaCard(i))) : list([], 'Nothing is waiting.'), care.length > 40 && h('p', { class: 'soft' }, `${care.length - 40} more after these.`))];
  },

  tasks() {
    const open = S.tasks.filter((t) => !t.done && (!view.owner || (view.owner === '-' ? !t.owner : t.owner === view.owner))), done = S.tasks.filter((t) => t.done);
    return [top('To do', open.length ? null : 'Nothing on the list.', h('button', { class: 'gold', onclick: () => taskDialog() }, 'Add something')),
      h('div', { class: 'filters' }, h('select', { 'aria-label': 'Whose', onchange: (e) => { view.owner = e.target.value; paint(false); } }, options(teamNames(), view.owner, 'Everyone’s'), h('option', { value: '-', selected: view.owner === '-' }, 'Nobody’s yet'))),
      Object.entries(S.words.AREAS).map(([a, name]) => { const t = open.filter((x) => x.area === a); return t.length ? h('section', {}, h('h2', {}, name), list(t.map((x) => taskRow(x)))) : null; }),
      done.length ? h('details', { 'data-k': 'done' }, h('summary', {}, `Done in the last two weeks (${done.length})`), list(done.map((x) => taskRow(x)))) : null];
  },

  async programs() {
    const { guides } = await ask('/api/guides'), W = S.words, held = S.people.filter((p) => p.program);
    return [top('Programs', 'Who is in each one, and the guides their code opens. Each program also opens the guides of the ones before it.', can(2) && h('button', { class: 'gold', onclick: () => guideDialog() }, 'Add a guide')),
      Object.entries(W.PROGRAMS).map(([id, name]) => {
        const ppl = held.filter((p) => p.program === id).sort((a, b) => W.STATES.indexOf(a.pstate) - W.STATES.indexOf(b.pstate)), g = guides.filter((x) => x.program === id);
        return h('section', {}, h('div', { class: 'card stack' }, h('h2', {}, name),
          ppl.length ? h('ul', { class: 'notes' }, ppl.map((p) => h('li', { class: 'row' }, h('a', { href: '#/person/' + p.id }, p.name), h('span', { class: 'tag' }, STATE[p.pstate])))) : h('p', { class: 'soft' }, 'Nobody yet.'),
          g.length ? h('div', { class: 'row' }, h('span', { class: 'soft' }, 'Guides:'), g.map((x) => can(2) ? h('button', { onclick: () => guideDialog(x) }, x.title) : h('span', { class: 'tag' }, x.title))) : h('p', { class: 'soft' }, 'No guide yet.')));
      })];
  },

  async money() {
    const { money } = await ask('/api/money'), W = S.words, years = [...new Set([String(new Date().getFullYear()), ...money.map((m) => m.date.slice(0, 4))])].sort().reverse(), year = view.year || years[0];
    const rows = money.filter((m) => m.date.startsWith(year) && (!view.book || m.book === view.book)), sum = (b, way) => money.filter((m) => m.date.startsWith(year) && m.book === b && m.way === way && m.state === 'done').reduce((n, m) => n + m.cents, 0);
    const books = Object.keys(W.BOOKS).filter((b) => money.some((m) => m.book === b && m.date.startsWith(year)));
    return [top('Money', 'Kept by hand. The desk isn’t joined to a bank or a shop, and can’t move money.', h('button', { class: 'gold', onclick: payDialog }, 'Add a line')),
      h('div', { class: 'filters' }, h('select', { 'aria-label': 'Year', onchange: (e) => { view.year = e.target.value; paint(false); } }, years.map((y) => h('option', { value: y, selected: y === year }, y))), h('select', { 'aria-label': 'Book', onchange: (e) => { view.book = e.target.value; paint(false); } }, options(W.BOOKS, view.book, 'Every book'))),
      books.length ? h('section', {}, h('h2', {}, `${year}, confirmed`), h('div', { class: 'card' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Book'), h('th', { class: 'num' }, 'In'), h('th', { class: 'num' }, 'Out'), h('th', { class: 'num' }, 'Left'))), h('tbody', {}, books.map((b) => h('tr', {}, h('th', {}, W.BOOKS[b]), h('td', { class: 'num' }, dollars(sum(b, 'in'))), h('td', { class: 'num' }, dollars(sum(b, 'out'))), h('td', { class: 'num' }, dollars(sum(b, 'in') - sum(b, 'out'))))))))) : null,
      h('section', {}, h('h2', {}, 'Lines'), rows.length ? h('div', { class: 'card' }, h('table', { class: 'wide-table' }, h('thead', {}, h('tr', {}, ['Date', 'What', 'Book', 'Amount', ''].map((t, i) => h('th', { class: i === 3 ? 'num' : '' }, t)))), h('tbody', {}, rows.map((m) => { const p = personOf(m.person); return h('tr', {}, h('td', {}, date(m.date)), h('td', { class: 'full' }, h('b', {}, m.what), m.link && [' ', h('a', { href: m.link, target: '_blank', rel: 'noopener noreferrer' }, 'Receipt')], p && [' ', h('a', { href: '#/person/' + p.id }, p.name)], m.state === 'planned' ? [' ', h('span', { class: 'tag' }, 'Planned')] : h('div', {}, h('small', {}, `Confirmed by ${m.who}`))), h('td', {}, W.BOOKS[m.book]), h('td', { class: 'num' }, (m.way === 'out' ? '−' : '+') + dollars(m.cents)), h('td', { class: 'full' }, h('div', { class: 'row end tight' }, m.state === 'planned' && h('button', { onclick: async () => { if (await dialog('Did this happen?', h('p', {}, `${m.what}, ${dollars(m.cents)} ${m.way}. Say yes once the money has really moved.`), [['Not yet', false], ['Yes, it happened', true, 'gold']])) act('pay', { line: m.id, confirm: true }, 'Confirmed.'); } }, 'Confirm'), h('button', { class: 'plain', onclick: async () => { if (await sure('Remove this line?', `${m.what}, ${dollars(m.cents)}`, 'Remove')) act('pay', { line: m.id, remove: true }, 'Removed.'); } }, 'Remove')))); })))) : list([], 'No money lines yet.')),
      can(3) && h('p', {}, h('button', { onclick: () => download('money') }, 'Download as a spreadsheet'))];
  },

  async garden() {
    const g = await ask('/api/garden'), tend = (body, said) => act('tend', body, said), when = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const WHYS = { unkind: 'unkind', unsafe: 'unsafe', spam: 'selling or spam', other: 'something else' };
    const rest = async (x) => {
      const days = h('select', {}, options({ 1: 'A day', 7: 'A week', 30: 'A month', 3650: 'For good' }, '1'));
      if (await dialog(`Ask ${x.name} to rest?`, h('div', { class: 'stack' }, h('p', {}, 'They can still read, but not write in the open chats or the forum. You can let them write again at any time.'), field('For how long', days)), [['Not now', false], ['Ask them to rest', true, 'gold']])) return tend({ do: 'rest', pub: x.pub, name: x.name, days: +days.value }, `${x.name} is resting.`);
    };
    const report = (r) => h('article', { class: 'card stack' }, h('div', { class: 'row tight' }, h('b', {}, r.name || 'Someone'), h('span', { class: 'tag' }, r.place), r.hidden && h('span', { class: 'tag care' }, 'Hidden for now')),
      r.title && h('p', {}, h('b', {}, r.title)), r.said ? h('p', { class: 'say quote' }, r.said) : h('p', { class: 'soft' }, r.msg ? (r.photo ? 'A photo. It came down when it was reported.' : 'The words weren’t kept.') : 'About the person, not one message.'),
      h('small', {}, `${many(r.people, 'person', 'people')} said: ${r.whys.map((w) => WHYS[w] || w).join(', ')}. ${ago(r.at)}.${r.open ? '' : ' Only the reported words come here from a private circle.'}`),
      h('div', { class: 'row' },
        r.msg && h('button', { class: 'gold', onclick: () => tend(r.from === 'forum' ? { do: 'forum', what: 'remove', id: r.id } : { do: 'remove', report: r.id }, 'Taken down.') }, 'Take it down'),
        h('button', { onclick: () => tend(r.from === 'forum' ? { do: 'forum', what: 'back', id: r.id } : { do: 'fine', report: r.id }, 'Left as it is.') }, 'Leave it'),
        h('button', { onclick: () => rest(r) }, 'Ask them to rest')));
    const said = (m) => h('li', {}, h('div', { class: 'row tight' }, h('b', {}, m.name), m.mod && h('span', { class: 'tag' }, 'Moderator'), h('small', {}, when(m.at))), h('p', { class: 'say' }, m.text || '', m.photo && h('span', { class: 'soft' }, m.text ? ' (with a photo)' : 'A photo')),
      h('div', { class: 'row tight' }, h('button', { class: 'plain', 'aria-label': `Take down what ${m.name} wrote`, onclick: async () => { if (await sure('Take this message down?', (m.text || 'The photo').slice(0, 200), 'Take it down')) tend({ do: 'down', room: m.room, id: m.id }, 'Taken down.'); } }, 'Take down'), !m.mod && h('button', { class: 'plain', 'aria-label': `Ask ${m.name} to rest`, onclick: () => rest(m) }, 'Ask to rest')));
    const topic = (t) => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('a', { href: `${SITE}forum.html?t=${t.id}`, target: '_blank', rel: 'noopener' }, t.title), h('br'), h('small', {}, `${t.by}, ${many(t.replies, 'answer')}, ${ago(t.at).toLowerCase()}${t.pinned ? ', kept at the top' : ''}${t.locked ? ', closed' : ''}`)),
      h('select', { class: 'small', 'aria-label': `Do something with ${t.title}`, onchange: async (e) => { const what = e.target.value; e.target.value = ''; if (what === 'remove' && !(await sure('Remove this topic?', `“${t.title}” goes for everyone, for good.`, 'Remove it'))) return; if (what) tend({ do: 'forum', what, id: t.id }, 'Done.'); } }, options({ [t.pinned ? 'unpin' : 'pin']: t.pinned ? 'Take it off the top' : 'Keep it at the top', [t.locked ? 'open' : 'close']: t.locked ? 'Open it to answers' : 'Close it to answers', remove: 'Remove it' }, '', 'Do something')));
    const flip = (label, note, on, body, yes, no) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, label), h('br'), h('small', {}, note)), h('button', { role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, class: 'flip', disabled: !body, onclick: body && (() => act(...body, on ? no : yes)) }, on ? 'On' : 'Off'));
    const here = g.chats.reduce((n, c) => n + c.here, 0) + g.fires.reduce((n, f) => n + f.n, 0), num = (n, label) => h('div', { class: 'num-card' }, h('b', {}, n), h('span', {}, label));
    return [top('The Garden', g.reports.length ? `${many(g.reports.length, 'report')} to look at.` : 'All quiet. Nobody has reported anything.'),
      h('div', { class: 'nums' }, num(here, 'in the chats now'), num(g.posts, g.posts === 1 ? 'topic in the forum' : 'topics in the forum'), num(g.resting.length, 'resting'), can(1) && num(S.people.filter((p) => p.stage === 'new').length, 'new on the form')),
      !g.tied && h('div', { class: 'card stack' }, h('h2', {}, 'Moderate from inside the Garden too'), h('p', {}, 'Tie your Garden profile to your place on the team. Then “Take down” and “Ask to rest” are in Garden Chat and the forum, and people see that you’re a moderator.'), h('p', {}, h('button', { class: 'gold', onclick: tie }, 'Tie my Garden profile'))),
      h('section', {}, h('h2', {}, 'Reports'), g.reports.length ? h('div', { class: 'stack' }, g.reports.slice(0, 40).map(report)) : list([], 'Nothing to look at.')),
      h('section', {}, h('h2', {}, 'Open chats'), h('div', { class: 'stack' }, g.chats.map((c) => h('div', { class: 'card' }, h('details', { 'data-k': 'chat-' + c.code }, h('summary', {}, `${c.title}, ${c.here} here`), c.said.length ? h('ul', { class: 'notes' }, c.said.map(said)) : h('p', { class: 'soft' }, 'Nobody has written in the last month.'), h('p', {}, h('a', { href: `${SITE}chat.html${c.code === 'open' ? '' : '?circle=' + c.code}`, target: '_blank', rel: 'noopener' }, 'Open this chat'))))),
        g.fires.length ? h('div', { class: 'card stack' }, h('h3', {}, 'Groups at the fire anyone can join'), h('ul', { class: 'notes' }, g.fires.map((f) => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, f.name), h('br'), h('small', {}, `${f.n} here${f.about ? `. ${f.about}` : ''}`)), h('button', { class: 'plain', onclick: async () => { if (await sure(`Take ${f.name} off the list?`, 'The group stays for people who have its link. Nobody else will see it.', 'Take it off')) tend({ do: 'group', code: f.code }, 'Off the list.'); } }, 'Take off the list'))))) : null)),
      h('section', {}, h('h2', {}, 'The forum'), h('div', { class: 'card' }, h('details', { 'data-k': 'topics' }, h('summary', {}, 'Latest topics'), g.topics.length ? h('ul', { class: 'notes' }, g.topics.map(topic)) : h('p', { class: 'soft' }, 'No topics yet.'), h('p', {}, h('a', { href: SITE + 'forum.html', target: '_blank', rel: 'noopener' }, 'Open the forum'))))),
      g.resting.length ? h('section', {}, h('h2', {}, 'Resting'), h('div', { class: 'card' }, h('ul', { class: 'notes' }, g.resting.map((r) => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, r.name), h('br'), h('small', {}, `${r.until - Date.now() > 1000 * 864e5 ? 'For good' : `Until ${when(r.until)}`}, ${r.by === 'reports' ? 'after several reports' : `asked by ${r.by}`}`)), h('button', { onclick: () => tend({ do: 'wake', pub: r.pub, name: r.name }, `${r.name} can write again.`) }, 'Let them write')))))) : null,
      h('section', {}, h('h2', {}, 'Switches'), h('div', { class: 'card stack' },
        flip('The open chats', 'Off is a pause: people can read, and only the team can write.', !g.rules.paused, can(2) && ['tend', { do: 'rules', paused: !g.rules.paused }], 'The chats are open.', 'The chats are paused.'),
        flip('Photos in the open chats', 'Private circles and friends can always send photos.', g.rules.photos, can(2) && ['tend', { do: 'rules', photos: !g.rules.photos }], 'Photos are on.', 'Photos are off.'),
        can(1) && flip('The form on the site', 'Where people write to take part.', S.open, can(3) && ['settings', { paused: !S.paused }], 'The form is open.', 'The form is closed.'), !can(2) && h('small', {}, 'Someone who can approve may change these.'))),
      h('section', {}, h('div', { class: 'card' }, h('details', { 'data-k': 'glog' }, h('summary', {}, 'What moderators have done'), g.log.length ? h('ul', { class: 'notes' }, g.log.map((l) => h('li', {}, `${l.who} ${l.what}`, h('br'), h('small', {}, when(l.at))))) : h('p', { class: 'soft' }, 'Nothing yet.'))),
        g.tied && h('p', { class: 'row' }, h('small', { class: 'grow' }, `You moderate inside the Garden as ${g.tied.garden || 'your Garden profile'}.`), h('button', { class: 'plain', onclick: () => tie() }, 'Use another profile'), h('button', { class: 'plain', onclick: async () => { if (await sure('Untie your Garden profile?', 'The moderator buttons go from the chats and the forum. You can still do everything here.', 'Untie it')) act('loosen', {}, 'Untied.'); } }, 'Untie')))];
  },

  async team() {
    const own = can(3), W = S.words;
    T = own ? await ask('/api/team') : null;
    const bot = h('input', { type: 'text', maxLength: 40, placeholder: 'For example, Garden helper' });
    const showLink = async (code, text) => { const url = `${location.origin}/#join=${code}`; if (await dialog('Here is the link', h('div', { class: 'stack' }, h('p', {}, text), h('p', { class: 'code' }, url)), [['Done', false], ['Copy the link', true, 'gold']])) copy(url, 'The link is copied.'); };
    const give = async () => {
      const name = h('input', { type: 'text', maxLength: 40, autocomplete: 'off' }), picks = Object.entries(MAY).map(([r, what]) => h('label', { class: 'pick' }, h('input', { type: 'radio', name: 'role', value: r, checked: r === 'moderator' }), h('span', {}, h('b', {}, ROLE[r]), h('br'), h('small', {}, what))));
      const made = await dialog('Give someone access', h('div', { class: 'stack' }, field('First name', name), h('fieldset', {}, h('legend', {}, 'They may'), picks)), [['Not now', null], ['Make a link', 'make', 'gold']]);
      const who = name.value.trim(); if (made !== 'make') return; if (!who) return toast('Who is it for?', true);
      const r = await act('invite', { name: who, role: picks.find((p) => p.firstChild.checked).firstChild.value }); if (r) showLink(r.code, `Send this to ${who} yourself. It works once and lasts three days. Anyone who has it can come in, so send it privately.`);
    };
    return [top('Team', own ? 'A link is all it takes to bring someone in. You can change what they may do, or take them off, at any time.' : null, own && h('button', { class: 'gold', onclick: give }, 'Give someone access')), h('div', { class: 'stack' },
      h('div', { class: 'card stack' }, h('h2', {}, 'Who is here'), h('ul', { class: 'notes' }, S.team.map((m) => h('li', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, m.name), h('br'), h('small', {}, m.seen ? `Last here ${since(m.seen)}` : ROLE[m.role], `${T ? `, ${many(T.passkeys.filter((k) => k.member === m.id).length, 'passkey')}` : ''}`)),
        own ? [h('div', {}, h('select', { 'aria-label': `What ${m.name} may do`, onchange: async (e) => { if (!await act('role', { member: m.id, role: e.target.value }, 'Saved.')) paint(false); } }, options(ROLE, m.role))), m.id !== S.me.id && h('button', { class: 'plain', onclick: async () => { const r = await act('invite', { member: m.id }); if (r) showLink(r.code, `Send this to ${m.name} yourself. It adds a new device for them, works once, and lasts three days.`); } }, 'New device'), m.id !== S.me.id && h('button', { class: 'plain', onclick: async () => { if (await sure(`Take ${m.name} off the team?`, 'They’re signed out everywhere at once. What they wrote stays.', 'Take them off')) act('leave', { member: m.id }, 'Done.'); } }, 'Take off')] : can(1) && h('span', { class: 'tag' }, ROLE[m.role])))),
        own && h('details', { 'data-k': 'may' }, h('summary', {}, 'What each one may do'), h('dl', { class: 'answers' }, Object.entries(MAY).flatMap(([r, t]) => [h('dt', {}, ROLE[r]), h('dd', {}, t)]))),
        T?.invites.length ? h('div', {}, h('h3', {}, 'Links not used yet'), h('ul', { class: 'notes' }, T.invites.map((i) => h('li', { class: 'row' }, h('span', { class: 'grow' }, `${i.name}, ${ROLE[i.role].toLowerCase()}, until ${date(i.until)}`), h('button', { class: 'plain', onclick: () => act('uninvite', { hash: i.hash }, 'The link no longer works.') }, 'Cancel it'))))) : null),
      own && h('div', { class: 'card stack' }, h('h2', {}, 'The form on the site'), h('p', {}, S.open ? 'Open. People can write to you.' : 'Closed. People see a short note instead.'), h('div', { class: 'row' }, h('button', { class: S.open ? '' : 'gold', onclick: () => act('settings', { paused: !S.paused }, S.paused ? 'The form is open.' : 'The form is closed.') }, S.paused ? 'Open the form' : 'Close the form for now'))),
      own && h('div', { class: 'card stack' }, h('h2', {}, 'Sorting'), h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: !S.aiOff, onchange: (e) => act('settings', { aiOff: !e.target.checked }, e.target.checked ? 'AI sorting is on.' : 'AI sorting is off. Plain rules sort instead.') }), 'Let AI sum up each answer and suggest a reply'), h('small', {}, 'It never sees names, places or contact details, and can’t send or approve anything.'),
        h('h3', {}, 'Who looks after new answers'), h('div', { class: 'grid' }, Object.entries(W.WAYS).map(([w, t]) => field(t, h('select', { onchange: (e) => act('settings', { looks: { ...S.looks, [w]: e.target.value } }, 'Saved.') }, options(teamNames(), S.looks[w], 'Nobody yet')))))),
      own && h('div', { class: 'card stack' }, h('h2', {}, 'Your own AI assistant'), h('p', { class: 'soft' }, 'A key lets an assistant read answers, without names or contact details, and put suggestions in Approvals. It can’t decide anything.'), T.keys.length ? h('ul', { class: 'notes' }, T.keys.map((k) => h('li', { class: 'row' }, h('span', { class: 'grow' }, h('b', {}, k.name), h('br'), h('small', {}, k.used ? `Last here ${since(k.used)}` : 'Not used yet')), h('button', { class: 'plain', onclick: async () => { if (await sure(`End the key for ${k.name}?`, 'It stops working at once.', 'End it')) act('key', { remove: k.id }, 'Ended.'); } }, 'End it')))) : null,
        h('details', { 'data-k': 'key' }, h('summary', {}, 'Make a key'), h('div', { class: 'stack' }, field('What to call it', bot), h('div', { class: 'row' }, h('button', { onclick: async () => { const r = await act('key', { name: bot.value }); if (r && await dialog('Copy this key now', h('div', { class: 'stack' }, h('p', {}, 'It’s shown only once. Keep it somewhere safe, and never in the public code.'), h('p', { class: 'code' }, r.key)), [['Done', false], ['Copy the key', true, 'gold']])) copy(r.key, 'The key is copied.'); } }, 'Make it'))))),
      h('div', { class: 'card stack' }, h('h2', {}, 'You'), h('div', { class: 'row' }, h('button', { onclick: async () => { const r = await act('device'); if (r) showLink(r.code, 'Open this on your other phone or computer within an hour. It works once.'); } }, 'Add another device'), h('button', { class: 'plain', onclick: async () => { await ask('/api/outall').catch(() => {}); signOut(); } }, 'Sign out everywhere'))),
      own && h('div', { class: 'card' }, h('h2', {}, 'Keep a copy'), h('p', { class: 'soft' }, 'The file holds names and contact details, so keep it somewhere private.'), h('p', {}, h('button', { onclick: () => download('people') }, 'Download the people')), h('details', { 'data-k': 'alllog' }, h('summary', {}, 'Everything that has happened'), h('ul', { class: 'notes' }, T.log.map((l) => h('li', {}, `${l.who} ${l.what} `, personOf(l.person) && h('a', { href: '#/person/' + l.person }, personOf(l.person).name), h('br'), h('small', {}, ago(l.at))))))))];
  },

  more() { return [top('More'), h('div', { class: 'list' }, ['tasks', 'programs', 'money', 'team'].filter((k) => can(PAGES[k][1])).map((k) => h('a', { class: 'item', href: '#/' + k }, h('b', {}, PAGES[k][0])))), h('p', {}, h('button', { class: 'plain', onclick: signOut }, `Sign out, ${S.me.name}`))]; },
};
const SITE = /^(localhost|127\.)/.test(location.hostname) ? 'http://localhost:8000/' : 'https://gardenofmanyselves.com/';
const MAY = {
  moderator: 'Looks after the chats and the forum: reports, taking messages down, asking someone to rest. Never sees what people wrote on the form.',
  helper: 'All of that, and reads the form’s answers, sorts, writes notes and puts things forward.',
  approver: 'All of that, and says yes: replies, steps, programs, money and the switches for the chats.',
  owner: 'Everything, and decides who is on the team.',
};
/** One link, for this person only, that ties the Garden profile on a device to their place here. */
async function tie() {
  let r; try { r = await ask('/api/tie'); } catch (e) { return toast(e.message, true); }
  if (await dialog('Tie your Garden profile', h('div', { class: 'stack' }, h('p', {}, 'Open this on the device where you use the Garden. It’s for you alone, works once and lasts a day.'), h('p', { class: 'code' }, r.url)), [['Copy it for another device', false], ['Open it here', true, 'gold']])) open(r.url, '_blank', 'noopener'); else copy(r.url, 'The link is copied.');
}
const STATE = { suggested: 'Suggested', offered: 'Offered', paid: 'Paid', joined: 'Joined', finished: 'Finished', left: 'Left' };
/** Words with any https links in them made to open. */
const links = (text) => text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).map((x, i) => (i % 2 ? h('a', { href: x, target: '_blank', rel: 'noopener noreferrer nofollow' }, x) : x));

function programCard(p, r, yes) {
  const W = S.words, id = p.id, live = r.codes.find((c) => !c.ended);
  if (!yes) return p.program ? h('div', { class: 'card' }, h('h2', {}, 'Program'), h('p', {}, `${W.PROGRAMS[p.program]}: ${STATE[p.pstate]}`)) : null;
  const which = h('select', {}, options(W.PROGRAMS, p.program || p.asked, 'None yet')), state = h('select', {}, options(Object.fromEntries(W.STATES.map((s) => [s, STATE[s]])), p.pstate || 'offered'));
  const version = h('input', { type: 'text', maxLength: 60, value: p.terms || '' }), when = h('input', { type: 'date', value: p.termsat ? new Date(p.termsat).toISOString().slice(0, 10) : today(), max: today() });
  return h('div', { class: 'card stack' }, h('h2', {}, 'Program'), p.program ? h('p', {}, h('b', {}, W.PROGRAMS[p.program]), `, ${STATE[p.pstate].toLowerCase()}`, p.pstate === 'left' && p.refund ? (p.refund === 'yes' ? ', refunded' : ', no refund') : '') : h('p', { class: 'soft' }, 'Not in one.'),
    h('details', { 'data-k': 'prog' }, h('summary', {}, 'Change it'), h('div', { class: 'stack' }, field('Program', which), field('Where they are', state), h('div', { class: 'row' }, h('button', { onclick: async () => {
      if (!which.value) return toast('Choose a program first.', true);
      let refund = false;
      if (state.value === 'left') { refund = await dialog(`${p.name} is leaving`, h('p', {}, 'Their guide code stops working. Was their money given back?'), [['Not now', null], ['No refund', false], ['Yes, refunded', true, 'gold']]); if (refund === null) return; }
      act('program', { id, program: which.value, state: state.value, refund }, 'Saved.');
    } }, 'Save')))),
    h('details', { 'data-k': 'terms' }, h('summary', {}, p.terms ? 'Terms noted' : 'Note the terms'), h('div', { class: 'stack' }, p.terms && h('small', {}, `They agreed to version ${p.terms} on ${date(new Date(p.termsat).toISOString().slice(0, 10))}.`), field('Version they agreed to', version), field('On', when), h('div', { class: 'row' }, h('button', { onclick: () => act('terms', { id, version: version.value, date: when.value }, 'Noted.') }, 'Note it')))),
    ['joined', 'finished'].includes(p.pstate) ? h('div', { class: 'stack' }, h('p', { class: 'soft' }, live ? `They have a guide code, made ${since(live.at)}.` : 'No guide code yet.'), h('div', { class: 'row' }, h('button', { class: live ? '' : 'gold', onclick: async () => {
      if (live && !(await sure('Make a new code?', 'The one they have stops working.', 'Make a new one'))) return;
      const c = await act('code', { id }); if (c && await dialog('Their guide code', h('div', { class: 'stack' }, h('p', {}, 'It’s shown only once. Send it to them yourself.'), h('p', { class: 'code' }, c.code)), [['Done', false], ['Copy the code', true, 'gold']])) copy(c.code, 'The code is copied.');
    } }, live ? 'Make a new one' : 'Make a guide code'), live && h('button', { class: 'plain', onclick: async () => { if (await sure('End their code?', 'They won’t be able to open the guides.', 'End it')) act('endcode', { id }, 'Ended.'); } }, 'End it'))) : null);
}
async function guideDialog(g = {}) {
  const id = h('input', { type: 'text', value: g.id || '', maxLength: 40, readOnly: !!g.id, placeholder: 'seed-guide' }), title = h('input', { type: 'text', value: g.title || '', maxLength: 120 }), program = h('select', {}, options(S.words.PROGRAMS, g.program || 'seed')), md = h('textarea', { value: g.md || '', maxLength: 80000, rows: 12 }), file = h('input', { type: 'file', accept: '.md,.txt,text/*', onchange: async (e) => { const f = e.target.files[0]; if (f) md.value = await f.text(); } });
  const r = await dialog(g.id ? g.title : 'A new guide', h('div', { class: 'stack' }, field('Title', title), h('div', { class: 'grid' }, field('Id', id), field('Opens with', program)), field('Words, in Markdown', md), field('Or bring a file', file)), [g.id && ['Remove', 'remove', 'plain'], ['Not now', null], ['Save', 'save', 'gold']].filter(Boolean));
  if (r === 'remove' && await sure('Remove this guide?', g.title, 'Remove')) act('guide', { guide: g.id, remove: true }, 'Removed.');
  if (r === 'save' && !(await act('guide', { guide: id.value.trim(), title: title.value, program: program.value, md: md.value }, 'Saved.'))) { const why = toastBox.textContent; guideDialog({ ...g, title: title.value, program: program.value, md: md.value }); toast(why, true); }
}
async function payDialog(_, was = {}) {
  const I = (type, k, more = {}) => h('input', { type, value: was[k] || '', ...more }), amount = I('number', 'amount', { min: '0.01', step: '0.01', inputMode: 'decimal' }), what = I('text', 'what', { maxLength: 160 }), when = h('input', { type: 'date', value: was.date || today() }), link = I('url', 'link', { placeholder: 'https://' });
  const way = h('select', {}, options({ in: 'In', out: 'Out' }, was.way || 'out')), book = h('select', {}, options(S.words.BOOKS, was.book || view.book || 'garden')), person = h('select', {}, options(Object.fromEntries(S.people.filter((p) => p.stage !== 'closed').slice(0, 300).map((p) => [p.id, p.name])), was.person, 'Nobody')), planned = h('input', { type: 'checkbox', checked: !!was.planned });
  const r = await dialog('A money line', h('div', { class: 'stack' }, field('What was it for?', what), h('div', { class: 'grid' }, field('In or out', way), field('Amount in dollars', amount), field('Date', when), field('Book', book)), field('Link to the receipt', link), field('About someone here', person), h('label', { class: 'tick' }, planned, 'Only planned, it hasn’t happened yet')), [['Not now', null], ['Save', 'save', 'gold']]);
  if (r !== 'save') return;
  const body = { way: way.value, amount: amount.value, what: what.value, date: when.value, book: book.value, link: link.value.trim(), person: person.value, planned: planned.checked };
  if (!(await act('pay', body, 'Saved.')) && S) payDialog(null, body);
}
async function download(what) {
  try { const { csv } = await ask('/api/export', { what }), a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })), download: `garden-${what}-${today()}.csv` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } catch (e) { toast(e.message, true); }
}

// ---- starting, and keeping up with what others on the team do
let fetched = 0;
async function start() { S = await ask('/api/all'); fetched = Date.now(); if (/^#join=/.test(location.hash)) history.replaceState(null, '', location.pathname); await paint(); }
async function again() {
  const busy = document.querySelector('dialog') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if (!S || document.hidden || busy || Date.now() - fetched < 60e3) return;
  try { const n = await ask('/api/all'); fetched = Date.now(); const change = JSON.stringify(n) !== JSON.stringify(S); S = n; if (change) paint(false); } catch {}
}
addEventListener('visibilitychange', again); setInterval(again, 3 * 60e3);
addEventListener('hashchange', () => { const c = location.hash.match(/^#join=([\w-]{20,80})$/); if (c && !S) { history.replaceState(null, '', location.pathname); door(c[1]); } else paint(); });
(async () => {
  const c = location.hash.match(/^#join=([\w-]{20,80})$/);
  if (c) { history.replaceState(null, '', location.pathname); return door(c[1]); } // (out of the address bar at once)
  try { if ((await ask('/auth/me')).me) return await start(); } catch {}
  if (!S) door();
})();
