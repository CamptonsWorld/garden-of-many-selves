// Your place in the Garden (profile.html): join with a Garden key, see your seal, choose what others see, and take your
// Garden with you. Everything goes through window.GardenProfile (ui/garden-profile.js); nothing is sent anywhere.
(() => {
  const G = window.GardenProfile, $ = (id) => document.getElementById(id);
  if (!G) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null && k !== false)); return e; };
  const views = ['pf-welcome', 'pf-enter', 'pf-ceremony', 'pf-home'];
  function show(id) {
    for (const v of views) $(v).hidden = v !== id;
    document.body.dataset.view = id;
    scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
  // (coming from a 3D place's Together button: back there afterwards, walking together)
  const back = (() => { const b = new URLSearchParams(location.search).get('back') || ''; return /^\/(?![\/\\])[\w\-./%?=&~+:]*$/.test(b) ? b : ''; })();
  function goBack() {
    if (!back) return false;
    try { const s = JSON.parse(localStorage.getItem('garden-together-v1')) || {}; s.on = true; localStorage.setItem('garden-together-v1', JSON.stringify(s)); } catch {}
    location.href = back;
    return true;
  }
  const dateWords = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); };

  // ---- the key, the first time ---------------------------------------------------------------------------------------------
  let fresh = null; // the words being planted
  function keyList(ol, words, slow) {
    ol.replaceChildren(...words.map((w, i) => node('li', { style: `--i:${i}` }, node('small', { textContent: String(i + 1) }), node('span', { textContent: w }))));
    ol.classList.toggle('planting', !!slow && !reduce);
  }
  async function make() {
    fresh = G.newWords();
    const p = await G.join(fresh);
    G.update({ keyKept: false });
    $('pf-c-id').textContent = p.id;
    $('pf-c-seal').innerHTML = await G.seal(p.pub, 64);
    keyList($('pf-key'), fresh, true);
    $('pf-kept').checked = false; $('pf-step-in').disabled = true; $('pf-c-status').textContent = '';
    show('pf-ceremony');
    $('pf-ceremony-title').focus?.();
  }
  $('pf-make').onclick = make;
  $('pf-kept').onchange = () => { $('pf-step-in').disabled = !$('pf-kept').checked; };
  $('pf-step-in').onclick = () => { G.update({ keyKept: true }); if (!goBack()) home(); };
  $('pf-copy').onclick = async () => {
    const words = (fresh || G.profile()?.words.split(' ') || []).join(' ');
    try { await navigator.clipboard.writeText(words); $('pf-c-status').textContent = 'Copied. Paste them somewhere private, such as a password manager.'; }
    catch { $('pf-c-status').textContent = 'This browser didn’t allow copying. Write the words down instead.'; }
  };
  $('pf-print').onclick = () => print();
  $('pf-card').onclick = () => keyCard().catch(() => { $('pf-c-status').textContent = 'The card couldn’t be drawn here. Write the words down instead.'; });

  /** A key card, as a picture to download. */
  async function keyCard() {
    const p = G.profile(); if (!p) return;
    const words = p.words.split(' '), W = 1400, H = 880, c = node('canvas', { width: W, height: H }), x = c.getContext('2d');
    await document.fonts?.ready;
    const bg = x.createRadialGradient(W / 2, H * 0.2, 40, W / 2, H / 2, W * 0.75);
    bg.addColorStop(0, '#21443a'); bg.addColorStop(1, '#08140f');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#e9c983'; x.lineWidth = 3; x.strokeRect(34, 34, W - 68, H - 68);
    x.globalAlpha = 0.4; x.lineWidth = 1; x.strokeRect(48, 48, W - 96, H - 96); x.globalAlpha = 1;
    const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(await G.seal(p.pub, 220));
    await img.decode().catch(() => {});
    x.drawImage(img, 92, 92, 200, 200);
    x.fillStyle = '#e9c983'; x.font = '600 26px Cinzel, Georgia, serif'; x.textBaseline = 'alphabetic';
    x.fillText('GARDEN OF MANY SELVES  ·  GARDEN KEY', 330, 150);
    x.fillStyle = '#fbe7b4'; x.font = '600 58px Cinzel, Georgia, serif'; x.fillText(p.id, 330, 228);
    x.fillStyle = '#d9d2c0'; x.font = 'italic 28px "EB Garamond", Georgia, serif'; x.fillText('Joined ' + dateWords(p.created), 330, 274);
    words.forEach((w, i) => {
      const col = i % 3, row = Math.floor(i / 3), bx = 110 + col * 405, by = 360 + row * 120;
      x.fillStyle = 'rgba(255,255,255,.05)'; x.strokeStyle = 'rgba(233,201,131,.5)'; x.lineWidth = 1.5;
      x.beginPath(); x.roundRect(bx, by, 370, 92, 46); x.fill(); x.stroke();
      x.fillStyle = '#a99c7c'; x.font = '600 24px Cinzel, Georgia, serif'; x.fillText(String(i + 1), bx + 36, by + 56);
      x.fillStyle = '#fff6e3'; x.font = '500 44px "EB Garamond", Georgia, serif'; x.fillText(w, bx + 84, by + 60);
    });
    x.fillStyle = '#c9c1ad'; x.font = 'italic 27px "EB Garamond", Georgia, serif';
    x.fillText('Keep this somewhere private. Anyone with these nine words can walk the Garden as you.', 110, 790);
    const a = node('a', { href: c.toDataURL('image/png'), download: `garden-key-${p.id}.png` });
    document.body.append(a); a.click(); a.remove();
    $('pf-c-status').textContent = 'Your key card is downloading. Keep it somewhere private.';
  }

  // ---- typing a key in ----------------------------------------------------------------------------------------------------
  const typed = $('pf-words');
  function paintSlots() {
    const raw = typed.value, check = G.checkWords(raw), last = /\s$/.test(raw) ? '' : (raw.toLowerCase().match(/[a-z]+$/) || [''])[0];
    $('pf-slots').replaceChildren(...Array.from({ length: 9 }, (_, i) => {
      const w = check.words[i];
      return node('span', { className: !w ? 'empty' : check.unknown.includes(w) ? (w === last ? 'typing' : 'bad') : 'good', textContent: w || String(i + 1) });
    }));
    const options = last && !G.WORDS.includes(last) ? G.suggest(last) : [];
    $('pf-suggest').replaceChildren(...options.map((w) => node('button', { type: 'button', className: 'pf-chip', textContent: w, onclick: () => { typed.value = raw.replace(/[a-z]+$/i, w) + ' '; typed.focus(); paintSlots(); } })));
    const settled = check.unknown.filter((w) => w !== last);
    $('pf-enter-status').textContent = settled.length ? `The Garden doesn’t know “${settled[0]}”. Check the spelling.` : check.words.length > 9 ? 'A Garden key has nine words.' : '';
    $('pf-enter-go').disabled = !check.ok;
  }
  typed.addEventListener('input', paintSlots);
  typed.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!$('pf-enter-go').disabled) $('pf-enter-go').click(); } });
  $('pf-have').onclick = () => { show('pf-enter'); typed.value = ''; paintSlots(); typed.focus(); };
  $('pf-enter-back').onclick = () => show('pf-welcome');
  $('pf-enter-go').onclick = async () => {
    $('pf-enter-go').disabled = true; $('pf-enter-status').textContent = 'Finding your seal…';
    try { await G.join(typed.value); G.update({ keyKept: true }); if (!goBack()) home(); }
    catch (e) { $('pf-enter-status').textContent = e.message; $('pf-enter-go').disabled = false; }
  };
  $('pf-open-file').onclick = () => G.openKeep('open');

  // ---- joined ---------------------------------------------------------------------------------------------------------------
  async function home() {
    const p = G.profile();
    if (!p) { show('pf-welcome'); return; }
    if (!p.keyKept) { fresh = p.words.split(' '); $('pf-c-id').textContent = p.id; $('pf-c-seal').innerHTML = await G.seal(p.pub, 64); keyList($('pf-key'), fresh, false); show('pf-ceremony'); return; }
    $('pf-id').textContent = p.id;
    $('pf-since').textContent = 'In the Garden since ' + dateWords(p.created);
    $('pf-seal').innerHTML = await G.seal(p.pub, 150);
    let saved = null; try { saved = JSON.parse(localStorage.getItem('garden-last-saved-v1')); } catch {}
    $('pf-last-saved').textContent = saved ? 'Last saved to a file on ' + dateWords(saved) + '.' : 'You haven’t saved your Garden to a file yet. It only lives in this browser until you do.';
    $('pf-pronouns').value = p.pronouns;
    $('pf-quiet').checked = p.quiet;
    paintShows(); paintPreview(); paintPeople();
    if (back && !$('pf-back')) $('pf-home').prepend(node('p', { id: 'pf-back', className: 'pf-row' }, node('a', { className: 'button primary', href: back, textContent: 'Back to where you were', onclick: (e) => { e.preventDefault(); goBack(); } })));
    if (document.body.dataset.view !== 'pf-home') show('pf-home');
  }
  $('pf-save').onclick = () => G.openKeep('save');
  $('pf-open').onclick = () => G.openKeep('open');
  $('pf-show-key').onclick = () => {
    const ol = $('pf-key-again'), open = ol.hidden;
    if (open) keyList(ol, G.profile().words.split(' '));
    ol.hidden = !open; $('pf-show-key').setAttribute('aria-expanded', String(open)); $('pf-show-key').textContent = open ? 'Hide my key' : 'Show my key';
  };
  $('pf-pronouns').addEventListener('change', () => { G.update({ pronouns: $('pf-pronouns').value }); paintPreview(); });
  $('pf-quiet').onchange = () => G.update({ quiet: $('pf-quiet').checked });
  $('pf-forget').onclick = () => {
    const b = $('pf-forget');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yes, forget it here'; return; }
    G.leave(); location.reload();
  };

  // what the character sheet holds, in words, for each thing that can be shown
  function valueOf(k, c, p) {
    const f = c.familiar && typeof c.familiar === 'object' ? c.familiar : {};
    switch (k) {
      case 'name': return c.name || '';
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
  async function paintPreview() {
    const p = G.profile(), card = G.publicCard(), c = G.character(), fig = $('pf-preview');
    let face = null;
    if (card.look && window.GardenCharacter?.portraitSVG) { try { face = node('div', { className: 'pf-face', innerHTML: window.GardenCharacter.portraitSVG(window.GardenCharacter.normalize ? window.GardenCharacter.normalize(c) : c) }); } catch {} }
    if (!face) face = node('div', { className: 'pf-face seal', innerHTML: await G.seal(p.pub, 120) });
    const lines = [];
    if (card.familiar) lines.push(node('p', { className: 'pf-fam' }, node('i', { ariaHidden: 'true', textContent: '✦' }), ' with ', node('b', { textContent: card.familiar.name || familiarName(card.familiar.kind) }), card.familiar.name && card.familiar.kind ? `, the ${familiarName(card.familiar.kind)}` : ''));
    const chips = Object.entries(card.atlas || {}).map(([k, v]) => node('li', {}, node('small', { textContent: (G.SHOWABLE.find(([x]) => x === k) || [k, k])[1].replace(/^Favourite |^The /, '') }), Array.isArray(v) ? v.join(', ') : v));
    fig.replaceChildren(face, node('figcaption', {}, node('b', { textContent: card.name || card.id }), card.name ? node('small', { textContent: card.id }) : null,
      card.pronouns ? node('span', { className: 'pf-pr', textContent: card.pronouns }) : null, ...lines, chips.length ? node('ul', {}, ...chips) : null));
  }
  function paintPeople() {
    const p = G.profile(), all = [...new Set([...p.blocked, ...p.muted])];
    if (!all.length) { $('pf-people').replaceChildren(node('li', { className: 'none', textContent: 'Nobody. When you mute or block someone while walking together, they’re listed here.' })); return; }
    $('pf-people').replaceChildren(...all.map((pub) => {
      const blocked = p.blocked.includes(pub), name = p.known[pub] || 'Someone';
      return node('li', {}, node('span', {}, node('b', { textContent: name }), node('small', { textContent: blocked ? 'Blocked' : 'Muted' })),
        node('button', { type: 'button', className: 'button', textContent: blocked ? 'Unblock' : 'Unmute', onclick: () => { if (blocked) G.block(pub, false); else G.mute(pub, false); paintPeople(); } }));
    }));
  }

  addEventListener('garden-profile', (e) => { if (e.detail?.what === 'opened') { const p = G.profile(); if (!(p?.keyKept && goBack())) home(); } });
  addEventListener('storage', (e) => { if (!e.key || /^garden-(profile|character)/.test(e.key)) home(); });
  addEventListener('pageshow', (e) => { if (e.persisted) home(); });
  home();
})();
