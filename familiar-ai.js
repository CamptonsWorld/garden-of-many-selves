// Choose your familiar's AI (familiar-ai.html): who it thinks with, a guide for each, a first hello, switching, and its notes.
// Everything about the AIs themselves (who, cost, keys, asking) is ui/familiar-mind.js's. The coding-agent way is familiar.html.
import * as M from './ui/familiar-mind.js';

const $ = (id) => document.getElementById(id), C = () => window.GardenCharacter;
const h = (tag, props, ...kids) => {
  if (props instanceof Node || typeof props === 'string' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el[k] = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(5).filter((x) => x != null && x !== false)); return el;
};
const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', text }), button = (text, onclick, gold) => h('button.button' + (gold ? '.primary' : ''), { type: 'button', text, onclick });
const copy = async (text, says, field) => { try { await navigator.clipboard.writeText(text); says.textContent = 'Copied.'; } catch { field?.select(); says.textContent = 'Press Ctrl+C (or ⌘C) to copy.'; } setTimeout(() => { says.textContent = ''; }, 4000); };
const name = () => M.named(), Name = () => (name() === 'the familiar' ? 'Your familiar' : name());

// ---- the ways --------------------------------------------------------------------------------------------------------------------------
const WAYS = [
  { id: 'app', name: 'In the AI app I already have', line: 'Claude, ChatGPT or Gemini, in their own app. You paste in one letter and your familiar is there.', price: 'Nothing extra to pay. Two minutes.' },
  { id: 'claude', name: 'Here, with Claude', line: 'Talk at the hearth. Claude answers for your familiar.', price: 'Pay Anthropic as you go, from about 3¢ for 100 messages.' },
  { id: 'openai', name: 'Here, with ChatGPT’s models', line: 'Talk at the hearth. OpenAI’s GPT answers for your familiar.', price: 'Pay OpenAI as you go, from about 3¢ for 100 messages.' },
  { id: 'router', name: 'Here, with one sign-in for many', line: 'OpenRouter reaches Claude, GPT, Gemini and others. You sign in once, with no key to copy.', price: 'Some are free. The rest you pay as you go.' },
  { id: 'home', name: 'Here, on my own computer', line: 'An AI that runs at home with Ollama. Nothing you say leaves your computer.', price: 'Free. Needs a fairly strong computer.' },
  { id: 'agent', name: 'With an agent that does things', line: 'Claude Code or Codex can join Garden Chat, leave you notes and help with the Garden itself.', price: 'Uses the plan you already have.' },
];
let way = '';
async function paintNow() {
  const m = M.mind(), on = m.use && (await M.ready(m.use)) ? M.provider(m.use) : null, fam = C()?.familiarOf(C().read()), art = fam ? C().familiarArt(fam.id) : '';
  $('fa-face').replaceChildren(art ? h('img', { src: art, alt: '' }) : '');
  $('fa-now-title').textContent = !fam ? 'No familiar yet' : on ? `${Name()} thinks with ${on.short && on.id !== 'router' ? on.short : on.name}` : `${Name()} is just itself`;
  $('fa-now-line').replaceChildren(...(!fam ? ['Choose who keeps you company first. ', h('a', { href: 'world/familiar-look.html', text: 'Meet your familiar' })] : on ? [`${m.names[on.id] || m.model[on.id]}. What it says at the hearth is always marked as AI.`] : m.use ? [`${M.provider(m.use).maker}’s key was only kept for that visit. Put it in again below, or carry on without an AI.`] : ['No AI. It tells you how your garden is, and keeps you company at the hearth.']));
  const able = []; for (const p of M.PROVIDERS) if (await M.ready(p.id)) able.push(p);
  $('fa-switch').replaceChildren(...(able.length ? [h('button.fa-chip', { type: 'button', text: 'No AI', 'aria-pressed': String(!on), onclick: () => turn('') }), ...able.map((p) => h('button.fa-chip', { type: 'button', text: `${p.short ?? p.name} · ${m.names[p.id] || m.model[p.id]}`, 'aria-pressed': String(on?.id === p.id), onclick: () => turn(p.id) })), h('a.button', { href: 'hearth.html', text: 'Talk at the hearth' })] : []));
  for (const c of document.querySelectorAll('.fa-card')) { const ok = able.some((p) => p.id === c.dataset.way); c.querySelector('.ok').textContent = ok ? (on?.id === c.dataset.way ? 'In use now' : 'Ready') : ''; }
  $('fa-told').textContent = M.instructions();
}
function turn(id) { M.change({ use: id }); $('fa-now-status').textContent = id ? `Switched. ${Name()} brings its notes and the last few things you said along.` : `${Name()} is just itself again. Your AIs stay ready for another day.`; }
function paintCards() { $('fa-cards').replaceChildren(...WAYS.map((w) => h('button.fa-card', { type: 'button', 'data-way': w.id, 'aria-pressed': String(way === w.id), onclick: () => openWay(w.id) }, h('b', { text: w.name }), h('span', { text: w.line }), h('em', h('span.ok'), w.price)))); }
function openWay(id, { go = true } = {}) {
  way = id; for (const c of document.querySelectorAll('.fa-card')) c.setAttribute('aria-pressed', String(c.dataset.way === id));
  const g = $('guide'); g.hidden = false; g.replaceChildren(...GUIDE[id]()); history.replaceState(null, '', '#' + id);
  if (go) { g.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); g.focus({ preventScroll: true }); }
}
const step = (title, ...kids) => h('li', h('h3', { text: title }), kids), p = (...kids) => h('p', kids), soft = (...kids) => h('p.soft', kids), steps = (...kids) => h('ol.fa-steps', kids);

// ---- what most guides share: the key, the model, the yes and the hello -------------------------------------------------------------------------
function setUp(id) {
  const pr = M.provider(id), m = M.mind(), s = { key: '', stay: false, model: m.model[id] || '', label: m.names[id] || '', list: pr.models, yes: !!m.agreed[id] };
  const said = h('div'), status = h('p.fm-status', { role: 'status' }), go = button('Say hello', hello, true), models = h('div.fa-models', { role: 'group', 'aria-label': 'Which one' });
  const check = () => { go.disabled = !(s.model && s.yes && (s.key || s.have)); };
  function paintModels() { models.replaceChildren(...s.list.map((x) => h('button.fa-model', { type: 'button', 'aria-pressed': String(s.model === x.id), onclick: () => { s.model = x.id; s.label = x.name; paintModels(); check(); } }, h('b', { text: x.name }), x.line ?? '', x.price ? h('small', { text: M.cost(x.price) }) : null))); }
  paintModels();
  const field = h('input.fa-key', { type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', placeholder: pr.keyStart ? `${pr.keyStart}…` : '', 'aria-label': `Your ${pr.maker} key` }), keyLine = h('p.fm-status');
  field.oninput = () => { const v = field.value.trim(), ok = !!pr.key?.test(v) && !(id === 'openai' && /^sk-(ant|or)-/.test(v)); s.key = ok ? v : ''; keyLine.textContent = !v || ok ? '' : v.length < 12 ? '' : `That doesn’t look like a whole ${pr.maker} key. It begins with ${pr.keyStart}`; check(); };
  const stay = h('input', { type: 'checkbox', onchange: () => { s.stay = stay.checked; } }), yes = h('input', { type: 'checkbox', checked: s.yes, onchange: () => { s.yes = yes.checked; check(); } }), forget = button('Forget this key', async () => { await M.forgetKey(id); if (M.mind().use === id) M.change({ use: '' }); s.have = ''; check(); await haveLine(); paintNow(); });
  const have = h('p.soft');
  const haveLine = async () => { s.have = id === 'home' ? 'stay' : await M.hasKey(id); have.replaceChildren(...(s.have && id !== 'home' ? [s.have === 'stay' ? 'A key is kept on this device. ' : 'A key is here for this visit. ', forget] : [])); check(); }; haveLine();
  async function hello() {
    go.disabled = true; said.replaceChildren(); status.textContent = `${Name()} is finding its words…`;
    try {
      if (s.key) await M.keepKey(id, s.key, s.stay);
      const a = await M.ask(id, [{ me: true, t: 'Hello. I’m here.' }], { model: s.model }), mm = M.mind();
      M.change({ use: id, model: { ...mm.model, [id]: s.model }, names: { ...mm.names, [id]: s.label }, agreed: { ...mm.agreed, [id]: Date.now() } });
      s.key = ''; field.value = ''; status.textContent = ''; await haveLine();
      said.replaceChildren(h('div.fa-said', a.text, h('small', { text: `✦ AI · ${pr.short ?? pr.name} · ${s.label}` })), h('div.fm-row', h('a.button.primary', { href: 'hearth.html', text: 'Sit by the hearth' }), h('a.button', { href: '#fa-now-title', text: 'See all you can switch to' })));
    } catch (e) { status.textContent = e?.message || 'That didn’t work just now.'; if (s.key && e?.what === 'key') await M.forgetKey(id); await haveLine(); }
    check();
  }
  return { s, models, paintModels, check, haveLine,
    key: [h('div.fm-row', field), keyLine, h('label.fa-check', stay, h('span', { text: 'Keep it on this device until I say so. (Leave this empty on a shared computer: then it’s only for this visit.)' })), have],
    last: step('Say hello', h('label.fa-check', yes, h('span', id === 'home' ? 'I’m 18 or older, and I know that what I write goes to the AI on this computer.' : ['I’m 18 or older, and I’m happy for what I write at the hearth, and my familiar’s notes, to go to ', pr.maker, '. ', out(pr.terms, `${pr.maker}’s privacy page`), ' says what they do with it.'])), h('div.fm-row', go), status, said) };
}
const keyPromise = () => soft('Your key goes from this browser straight to them. It’s sealed here, and it’s never sent to the Garden or put in your Garden file.');

const GUIDE = {
  app() {
    const box = h('textarea.fa-letter', { readonly: true, rows: 8, 'aria-label': 'Your familiar’s letter' }), says = h('span.fm-status', { role: 'status' }), notes = h('textarea', { rows: 3, 'aria-label': 'What it would like to remember', placeholder: 'Paste its lines here, one on each line', style: 'min-height:84px' }), kept = h('span.fm-status', { role: 'status' }); box.value = M.letter();
    return [h('h2', { text: 'In the AI app you already have' }), p('This works with the free versions too. You talk over there, in an ordinary chat.'), steps(
      step('Copy the letter', p('It tells the AI who your familiar is, how it speaks, and what it remembers.'), box, h('div.fm-row', button('Copy the letter', () => copy(box.value, says, box), true), says)),
      step('Paste it into a new chat', h('div.fm-row', h('a.button', { href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer', text: 'Open Claude' }), h('a.button', { href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener noreferrer', text: 'Open ChatGPT' }), h('a.button', { href: 'https://gemini.google.com/app', target: '_blank', rel: 'noopener noreferrer', text: 'Open Gemini' })), soft('What you write there is between you and that company, under its own rules.')),
      step('Bring its notes home', p('When you’re done, tell it “home time”. It gives you a few lines to remember. Paste here the ones you’d like to keep.'), notes, h('div.fm-row', button('Keep these', () => { const list = notes.value.split('\n').map((x) => x.replace(/^[\s\-*•\d.)]+/, '').trim()).filter(Boolean).slice(0, 5); let n = 0; for (const x of list) if (M.note(x)) n++; notes.value = ''; box.value = M.letter(); kept.textContent = n ? `Kept ${n === 1 ? 'one note' : `${n} notes`}.` : 'Nothing new to keep.'; }), kept)),
      step('To switch', p('Copy the letter again and paste it into the other app. The notes you kept are already in it.')))];
  },
  claude() {
    const k = setUp('claude'), pr = M.provider('claude');
    return [h('h2', { text: 'Here, with Claude' }), p('You’ll need a key from Anthropic, who make Claude. It takes about five minutes the first time.'), steps(
      step('Open a developer account', p('Sign in at ', out('https://platform.claude.com/', 'the Claude Console'), '.'), soft('This is separate from a Claude Free, Pro or Max plan. Anthropic doesn’t let other websites use those plans, so they can’t pay for talking here. To use your plan, choose the app you already have, or Claude Code.')),
      step('Add a little credit', p('On ', out(pr.bill, 'the billing page'), '. A few dollars lasts a long while, and you can set a limit there.'), soft('On a Max or Ultra plan, look in Claude’s Settings under Billing first: those plans come with some monthly credit for this that you can claim.')),
      step('Make a key and put it here', p('On ', out(pr.keys, 'the keys page'), ', press Create key, copy it and paste it here.'), k.key, keyPromise()),
      step('Choose which Claude', k.models, soft(`The costs are our own sums from Anthropic’s prices on ${M.PRICES_ON}. Longer talks cost more.`)), k.last)];
  },
  openai() {
    const k = setUp('openai'), pr = M.provider('openai');
    return [h('h2', { text: 'Here, with ChatGPT’s models' }), p('You’ll need a key from OpenAI, who make ChatGPT. It takes about five minutes the first time.'), steps(
      step('Open a developer account', p('Sign in at ', out('https://platform.openai.com/', 'the OpenAI platform'), '. Your ChatGPT sign-in works there.'), soft('ChatGPT Plus and Pro are billed separately, so they can’t pay for talking here. To use your plan, choose the app you already have, or Codex.')),
      step('Add a little credit', p('On ', out(pr.bill, 'the billing page'), '. A few dollars lasts a long while, and you can set a limit there.')),
      step('Make a key and put it here', p('On ', out(pr.keys, 'the keys page'), ', press Create new secret key, copy it and paste it here.'), k.key, keyPromise()),
      step('Choose which one', k.models, soft(`The costs are our own sums from OpenAI’s prices on ${M.PRICES_ON}. Longer talks cost more.`)), k.last)];
  },
  router() {
    const k = setUp('router'), stay = h('input', { type: 'checkbox' }), more = h('div'), st = h('p.fm-status', { role: 'status', text: routerSays === true ? 'You’re signed in with OpenRouter.' : routerSays }), pr = M.provider('router');
    const choose = button('Show all the others', async () => { choose.disabled = true; st2.textContent = 'Asking OpenRouter what it has today…'; try { const list = await M.routerModels(), sel = h('select', { 'aria-label': 'A model' }, h('option', { value: '', text: 'Choose one…' }), [...new Set(list.map((x) => x.maker))].map((mk) => h('optgroup', { label: mk }, list.filter((x) => x.maker === mk).slice(0, 14).map((x) => h('option', { value: x.id, text: `${x.name} (${M.cost(x.price)})` }))))); sel.onchange = () => { const x = list.find((y) => y.id === sel.value); if (!x) return; k.s.model = x.id; k.s.label = x.name; k.paintModels(); k.check(); }; more.replaceChildren(h('div.fm-row', sel)); choose.hidden = true; st2.textContent = ''; } catch { st2.textContent = 'OpenRouter couldn’t be reached just now.'; choose.disabled = false; } }), st2 = h('p.fm-status', { role: 'status' });
    return [h('h2', { text: 'Here, with one sign-in for many' }), p('OpenRouter is a go-between: one account reaches Claude, GPT, Gemini and many others. It’s the easiest way to try several.'), steps(
      step('Sign in with OpenRouter', p('You go to their page, say yes, and come straight back here.'), h('label.fa-check', stay, h('span', { text: 'Keep me signed in on this device until I say so. (Leave this empty on a shared computer.)' })), h('div.fm-row', button('Sign in with OpenRouter', () => M.signIn(location.origin + location.pathname, stay.checked), true)), st, k.key.at(-1), soft('You can end this at any time here, or on ', out(pr.keys, 'their keys page'), '.')),
      step('Choose an AI', k.models, more, h('div.fm-row', choose), st2, soft('The ones that cost are paid from credit you ', out(pr.bill, 'add with OpenRouter'), ', which takes a fee when you add it. Our sums use the prices they list.')), k.last)];
  },
  home() {
    const k = setUp('home'), m = M.mind(), here = location.origin, st = h('p.fm-status', { role: 'status' }), os = h('div'), OS = { Mac: () => [p('Open Terminal, run this line, then quit Ollama and open it again.'), h('code', { text: `launchctl setenv OLLAMA_ORIGINS "${here}"` })], Windows: () => [p('Quit Ollama. In Settings, search for “environment variables” and choose “Edit environment variables for your account”. Add a new one, then open Ollama again.'), p('Name: ', h('code', { text: 'OLLAMA_ORIGINS' })), p('Value: ', h('code', { text: here }))], Linux: () => [p('Run ', h('code', { text: 'systemctl edit ollama.service' }), ', add these lines, then restart it.'), h('code', { text: '[Service]' }), h('br'), h('code', { text: `Environment="OLLAMA_ORIGINS=${here}"` })] };
    const tabs = h('div.fa-os', { role: 'group', 'aria-label': 'Your computer' }, Object.keys(OS).map((x) => h('button.fa-chip', { type: 'button', text: x, onclick: (e) => { for (const b of tabs.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); os.replaceChildren(...OS[x]()); } }))); tabs.children[/Win/.test(navigator.platform) ? 1 : /Linux/.test(navigator.platform) ? 2 : 0].click();
    k.s.list = m.model.home ? [{ id: m.model.home, name: m.names.home || m.model.home }] : []; k.paintModels();
    return [h('h2', { text: 'Here, on your own computer' }), p('Ollama is a free program that runs an AI at home. This works in a browser on that same computer, not on a phone.'), steps(
      step('Put Ollama on your computer', p('Get it from ', out('https://ollama.com/download', 'ollama.com'), '.')),
      step('Bring home an AI', p('Choose one from ', out('https://ollama.com/library', 'their library'), '. A small one is quicker. Its page shows the line to run.')),
      step('Let the Garden in', p('Ollama only answers pages you’ve named.'), tabs, os),
      step('Find what’s there', h('div.fm-row', button('Look for my AIs', async () => { st.textContent = 'Looking…'; try { const list = await M.homeModels(); k.s.list = list; k.paintModels(); st.textContent = list.length ? '' : 'Ollama is running, but it has no AI yet.'; } catch { st.textContent = 'I couldn’t reach Ollama. Check that it’s running and that step 3 is done. If your browser asks whether this page may reach your own device, say yes. Safari may not allow it; Chrome, Edge and Firefox do.'; } })), st, k.models), k.last)];
  },
  agent() {
    return [h('h2', { text: 'With an agent that does things' }), p('Claude Code and Codex are AIs that work on your computer. Yours can become your familiar: it joins Garden Chat beside you, always marked as AI, and leaves you notes at the hearth.'), steps(
      step('Have one of them ready', p(out('https://code.claude.com/docs/en/overview', 'Claude Code'), ' comes with Claude’s paid plans. ', out('https://developers.openai.com/codex/', 'Codex'), ' comes with ChatGPT; the free plan has it in the desktop app only.')),
      step('Invite it', p('The next page writes the invitation for you. You paste it in, and your agent does the rest.'), h('div.fm-row', h('a.button.primary', { href: 'familiar.html', text: 'Write the invitation' }))),
      step('To switch', p('Open the other agent in the same folder and paste the line from “Switching agents” on that page. Its name, picture, bond and notes stay.')))];
  },
};

// ---- its notes ------------------------------------------------------------------------------------------------------------------------------
function paintNotes() { const { notes } = M.mind(); $('fa-notelist').replaceChildren(...(notes.length ? notes.map((t, i) => h('li', h('span', { text: t }), h('button.fa-chip', { type: 'button', text: 'Let go', 'aria-label': `Let go of: ${t}`, onclick: () => M.unnote(i) }))) : [h('li.none', { text: 'Nothing yet.' })])); }
$('fa-noteform').onsubmit = (e) => { e.preventDefault(); if (M.note($('fa-note').value)) $('fa-note').value = ''; };

let routerSays = '';
routerSays = await M.signedIn();
paintCards(); paintNotes(); await paintNow();
const first = routerSays ? 'router' : location.hash.slice(1); if (GUIDE[first]) openWay(first, { go: true });
addEventListener('garden-familiar-mind', () => { paintNow(); paintNotes(); });
addEventListener('garden-character', paintNow);
if (location.hash === '#fa-told') { document.querySelector('.fa-told').open = true; document.querySelector('.fa-told').scrollIntoView({ block: 'center' }); }
addEventListener('hashchange', () => { const x = location.hash.slice(1); if (GUIDE[x] && x !== way) openWay(x); });
window.__shotReady = true;
