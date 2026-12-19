// Your place in the Garden (profile.html): join in one step (a picture, a name, a colour, a line about you), change it,
// choose what others see, and take your Garden with you in one file. Everything goes through window.GardenProfile
// (ui/garden-profile.js); nothing is sent anywhere.
(() => {
  const G = window.GardenProfile, $ = (id) => document.getElementById(id);
  if (!G) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null && k !== false)); return e; };
  const views = ['pf-join', 'pf-home'];
  function show(id) {
    if (document.body.dataset.view === id) return;
    for (const v of views) $(v).hidden = v !== id;
    document.body.dataset.view = id;
    scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
  // (coming from a 3D place or the chat: back there afterwards, walking together)
  const back = (() => { const b = new URLSearchParams(location.search).get('back') || ''; return /^\/(?![\/\\])[\w\-./%?=&~+:]*$/.test(b) ? b : ''; })();
  function goBack() {
    if (!back) return false;
    try { const s = JSON.parse(localStorage.getItem('garden-together-v1')) || {}; s.on = true; localStorage.setItem('garden-together-v1', JSON.stringify(s)); } catch {}
    location.href = back;
    return true;
  }
  const dateWords = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); };

  // ---- joining: one step ----------------------------------------------------------------------------------------------------
  function joinView() {
    const box = $('pf-join-form');
    if (!box.firstChild) box.append(G.joinForm({ onDone: (p) => { if (goBack()) return; home(); hello(p); } }));
    show('pf-join');
  }
  function hello(p) {
    const el = $('pf-hello');
    el.replaceChildren(node('b', { textContent: `Welcome to the Garden, ${p.name}.` }), ' You’re signed in on this browser. When you’re ready, ', node('a', { href: 'first-steps.html#figure', textContent: 'take your first steps' }), ': your figure, a familiar, the Bell and a link for friends.');
    el.hidden = false;
  }

  // ---- joined ---------------------------------------------------------------------------------------------------------------
  function home() {
    const p = G.profile();
    if (!p) { joinView(); return; }
    const card = G.publicCard();
    $('pf-me').replaceChildren(G.avatar({ card, pub: p.pub, photo: G.photo(), size: 150 }));
    $('pf-name').textContent = p.name || card.name || p.id;
    $('pf-name').style.color = p.color || '';
    $('pf-about').textContent = p.about;
    $('pf-about').hidden = !p.about;
    $('pf-since').textContent = `In the Garden since ${dateWords(p.created)} · ${p.id}`;
    $('pf-pronouns').value = p.pronouns;
    $('pf-quiet').checked = p.quiet;
    paintKeep(); paintShows(); paintPreview(); paintPeople();
    if (back && !$('pf-back')) $('pf-home').prepend(node('p', { id: 'pf-back', className: 'pf-row pf-back' }, node('a', { className: 'button primary', href: back, textContent: 'Back to where you were', onclick: (e) => { e.preventDefault(); goBack(); } })));
    show('pf-home');
  }
  $('pf-edit').onclick = () => {
    const box = $('pf-edit-box'), open = box.hidden;
    if (open) box.replaceChildren(node('h2', { textContent: 'Edit my profile' }), G.joinForm({ onDone: () => { box.hidden = true; $('pf-edit').setAttribute('aria-expanded', 'false'); home(); } }));
    box.hidden = !open;
    $('pf-edit').setAttribute('aria-expanded', String(open));
    if (open) { box.querySelector('input[type=text]')?.focus({ preventScroll: true }); box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); }
  };

  // ---- keep your Garden -----------------------------------------------------------------------------------------------------
  function paintKeep() {
    const rows = G.summary();
    $('pf-summary').replaceChildren(...rows.map(([label, n]) => node('li', {}, node('span', { textContent: label }), node('b', { textContent: n }))));
    let saved = null; try { saved = JSON.parse(localStorage.getItem('garden-last-saved-v1')); } catch {}
    $('pf-last-saved').textContent = saved ? 'Last saved to a file on ' + dateWords(saved) + '.' : 'You haven’t saved a Garden file yet. Until you do, it all lives only in this browser.';
  }
  const keepSay = (t) => { $('pf-keep-status').textContent = t; };
  async function saveFile() {
    try { await G.exportAll(); keepSay('Saved. Keep the file somewhere safe, and drag it onto any Garden page to load it back.'); paintKeep(); }
    catch (e) { keepSay(e.message || 'The file couldn’t be made.'); }
  }
  $('pf-save').onclick = saveFile;
  $('pf-forget-save').onclick = saveFile;
  $('pf-lock').onclick = () => G.openKeep('save');
  const drop = $('pf-drop');
  $('pf-drop-file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) G.openKeep('open', { file: f }); };
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) G.openKeep('open', { file: f }); });

  $('pf-pronouns').addEventListener('change', () => { G.update({ pronouns: $('pf-pronouns').value }); paintPreview(); });
  $('pf-quiet').onchange = () => G.update({ quiet: $('pf-quiet').checked });
  $('pf-forget').onclick = () => {
    const b = $('pf-forget');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yes, forget me here'; return; }
    G.leave(); location.reload();
  };

  // ---- how others see you ---------------------------------------------------------------------------------------------------
  function valueOf(k, c, p) {
    const f = c.familiar && typeof c.familiar === 'object' ? c.familiar : {};
    switch (k) {
      case 'pronouns': return p.pronouns;
      case 'look': return c.look && typeof c.look === 'object' && Object.keys(c.look).length ? 'Your colours and hair' : '';
      case 'familiar': return [f.name || c.guide || '', familiarName(f.kind)].filter(Boolean).join(', the ') || '';
      case 'gifts': return Array.isArray(c.gifts) ? c.gifts.join(', ') : '';
      default: return typeof c[k] === 'string' ? c[k] : '';
    }
  }
  function familiarName(kind) {
    const list = window.GardenCharacter?.FAMILIARS;
    const hit = Array.isArray(list) ? list.find((x) => x.id === kind) : null;
    return hit?.name || (kind ? kind.replace(/-/g, ' ') : '');
  }
  function paintShows() {
    const p = G.profile(), c = G.character();
    $('pf-toggles').replaceChildren(...G.SHOWABLE.map(([k, label]) => {
      const v = valueOf(k, c, p), box = node('input', { type: 'checkbox', checked: !!p.show[k] });
      box.onchange = () => { G.update({ show: { [k]: box.checked } }); paintPreview(); };
      return node('li', { className: v ? '' : 'empty' }, node('label', {}, box, node('span', { className: 'pf-switch', ariaHidden: 'true' }), node('span', {}, node('b', { textContent: label }), node('small', { textContent: v || (k === 'pronouns' ? 'Add them above' : 'Not chosen yet') }))));
    }));
  }
  function paintPreview() {
    const p = G.profile(), card = G.publicCard(), fig = $('pf-preview');
    const lines = [];
    if (card.familiar) lines.push(node('p', { className: 'pf-fam' }, node('i', { ariaHidden: 'true', textContent: '✦' }), ' with ', node('b', { textContent: card.familiar.name || familiarName(card.familiar.kind) }), card.familiar.name && card.familiar.kind ? `, the ${familiarName(card.familiar.kind)}` : ''));
    const chips = Object.entries(card.atlas || {}).map(([k, v]) => node('li', {}, node('small', { textContent: (G.SHOWABLE.find(([x]) => x === k) || [k, k])[1].replace(/^Favourite |^The /, '') }), Array.isArray(v) ? v.join(', ') : v));
    const name = node('b', { textContent: card.name || card.id });
    if (card.color) name.style.color = card.color;
    fig.replaceChildren(node('div', { className: 'pf-face' }, G.avatar({ card, pub: p.pub, photo: G.photo(), size: 120 })),
      node('figcaption', {}, name, card.about ? node('p', { className: 'pf-pv-about', textContent: card.about }) : null,
        card.pronouns ? node('span', { className: 'pf-pr', textContent: card.pronouns }) : null, ...lines, chips.length ? node('ul', {}, ...chips) : null));
  }
  function paintPeople() {
    const p = G.profile(), all = [...new Set([...p.blocked, ...p.muted])];
    if (!all.length) { $('pf-people').replaceChildren(node('li', { className: 'none', textContent: 'Nobody. When you mute or block someone while walking together or in the chat, they’re listed here.' })); return; }
    $('pf-people').replaceChildren(...all.map((pub) => {
      const blocked = p.blocked.includes(pub), name = p.known[pub] || 'Someone';
      return node('li', {}, node('span', {}, node('b', { textContent: name }), node('small', { textContent: blocked ? 'Blocked' : 'Muted' })),
        node('button', { type: 'button', className: 'button', textContent: blocked ? 'Unblock' : 'Unmute', onclick: () => { if (blocked) G.block(pub, false); else G.mute(pub, false); paintPeople(); } }));
    }));
  }

  addEventListener('garden-profile', (e) => { if (e.detail?.what === 'opened' && !goBack()) home(); else if (e.detail?.what === 'saved') paintKeep(); });
  addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)/.test(e.key)) home(); });
  addEventListener('pageshow', (e) => { if (e.persisted) home(); });
  home();
})();
