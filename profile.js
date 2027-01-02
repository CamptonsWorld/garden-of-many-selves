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
    $('pf-home').style.setProperty('--you', p.color || '#e9c983');
    $('pf-since').textContent = `In the Garden since ${dateWords(p.created)} · ${p.id}`;
    $('pf-pronouns').value = p.pronouns;
    $('pf-quiet').checked = p.quiet;
    paintKeep(); paintShows(); paintPreview(); paintPeople(); paintBadge(); paintToday(); paintCarry(); paintLanes();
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
  // "What others see" sits open beside the card where there is room for it, and folded away on a phone
  $('pf-shown').open = matchMedia('(min-width: 981px)').matches;

  // ---- today, what you carry, and the ways on from here -----------------------------------------------------------------------
  const C = () => window.GardenCharacter, T = () => window.GardenToday;
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const model = () => { try { return C()?.read() || {}; } catch { return {}; } };
  // (your familiar rides on the corner of your picture, unless it already is your picture)
  function paintBadge() {
    const b = $('pf-fam-badge'), m = model(), kind = m.familiar?.kind, p = G.profile();
    const art = kind && C()?.familiarArt ? C().familiarArt(kind) : '';
    b.hidden = !art || p.pic === 'fam-' + kind;
    if (b.hidden) return;
    const name = C().familiarName ? C().familiarName(m) : familiarName(kind);
    b.replaceChildren(node('img', { src: art, alt: '', draggable: false }));
    b.title = name ? `${name}, at the hearth` : 'Your familiar’s hearth';
    b.setAttribute('aria-label', b.title);
  }
  // (a painting for each of today's invitations, chosen from where it leads)
  function thumbFor(inv) {
    const room = /#room-([a-z]+)/.exec(inv.href)?.[1];
    if (room) return `ui/thumbs/${room}-room.webp`;
    if (/tending\.html/.test(inv.href)) return 'ui/thumbs/sun-path.webp';
    if (/character\.html/.test(inv.href)) return 'ui/thumbs/atlas-path.webp';
    if (/intention/.test(inv.href)) return 'art/intention-walk/empty.webp';
    if (/observatory/.test(inv.href)) return 'ui/thumbs/intuition-room.webp';
    if (/labyrinth/.test(inv.href)) return 'ui/thumbs/labyrinth-room.webp';
    if (/atlas\.html/.test(inv.href)) return 'ui/thumbs/atlas-room.webp';
    if (/explore\.html#reading/.test(inv.href)) return 'ui/thumbs/oracle-room.webp';
    if (/explore\.html#flowers/.test(inv.href)) return 'ui/thumbs/atlas-room.webp';
    return 'ui/thumbs/grove-aerial.webp';
  }
  function paintToday() {
    const now = new Date();
    $('pf-today-title').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    const list = T()?.invitations({ base: '' }) || [];
    $('pf-invites').replaceChildren(...list.slice(0, 3).map((inv) => node('a', { className: 'pf-invite' + (inv.done ? ' done' : ''), href: inv.href },
      node('img', { src: thumbFor(inv), alt: '', loading: 'lazy' }),
      node('span', { className: 'pf-invite-words' },
        node('small', { textContent: inv.kind }), node('b', { textContent: inv.title }), node('span', { textContent: inv.line })),
      inv.done ? node('i', { className: 'pf-leaf', title: 'Kept today', ariaLabel: 'Kept today' }) : null)));
    $('pf-invites').closest('section').hidden = !list.length;
  }
  function paintCarry() {
    const inv = T()?.inventory({ base: '' }) || [];
    const item = (x) => {
      const art = node('span', { className: 'pf-carry-art ' + x.kind });
      if (x.img) art.append(node('img', { src: x.img, alt: '', loading: 'lazy' })); else if (x.svg) art.innerHTML = x.svg; else art.textContent = '❦';
      return node('li', {}, node('a', { href: x.href }, art, node('span', {}, node('b', { textContent: x.name }), x.line ? node('small', { textContent: x.line }) : null)));
    };
    $('pf-carried').replaceChildren(...(inv.length ? inv.slice(0, 8).map(item)
      : [node('li', { className: 'none' }, 'Nothing yet. A familiar, a herb and a card of your own are waiting on ', node('a', { href: 'character.html#edit-profile', textContent: 'My Character' }), ', and pressed flowers gather here from the Herbarium.')]));
  }
  function paintLanes() {
    const m = model(), fam = m.familiar?.kind ? (C()?.familiarName ? C().familiarName(m) : familiarName(m.familiar.kind)) : '';
    const now = Date.now(), ais = readJSON('garden-familiars-v1', []);
    const bonded = Array.isArray(ais) ? ais.filter((f) => f && typeof f === 'object' && Number(f.until) > now) : [];
    const lanes = [
      ['You', [
        ['character.html', 'ui/thumbs/atlas-path.webp', 'My Character', 'Your portrait, familiar, herb and card.'],
        ['world/wardrobe.html', 'art/wardrobe-small.webp', 'The Wardrobe', m.avatar ? 'Your figure is dressed. Change it any time.' : 'Dress your figure for the 3D Garden.'],
        ['den.html', 'art/den/lantern-wood-small.webp', 'Your den', 'Your own home and garden, and your gold coins.'],
        ['world/familiar-look.html', 'art/sheets/fam-fox.webp', 'Your familiar', fam ? `Dress ${fam}: colours, marks and little hats.` : 'Choose who keeps you company.'],
        ['world/ship.html', 'art/ship/dandelion-small.webp', 'Your ship', 'A spacecraft of your own, to walk about in and decorate.'],
        ['world/character.html', 'ui/thumbs/moon-path.webp', 'The Mirror Bower', 'Meet your character and familiar in 3D.']]],
      ['Your days', [
        ['atlas.html', 'ui/thumbs/atlas-room.webp', 'Personal Atlas', 'Everything you chose to keep.'],
        ['hearth.html', 'ui/thumbs/grove-room.webp', 'Your familiar’s hearth', fam ? `A quiet word with ${fam}, and the Garden Bell.` : 'How your garden is, and the Garden Bell.'],
        ['intentions.html#plots', 'art/intention-walk/empty.webp', 'My garden plot', 'Plant a seed or tend an intention.']]],
      ['Together', [
        ['chat.html', 'art/campfire-small.webp', 'Garden Chat', 'The Campfire Circle, circles and friends.'],
        ['forum.html', 'art/cove-circle-small.webp', 'The Forum', 'Topics and answers that stay.'],
        ['world/index.html', 'ui/thumbs/way-3d.webp', 'Fly over the Garden', m.walker === 'self' ? 'The whole island in 3D, as your own figure.' : 'The whole island in 3D, alone or with friends.'],
        ['familiar.html', 'ui/thumbs/moon-room.webp', 'An AI familiar', bonded.length === 1 ? `${bonded[0].name || 'One familiar'} is bonded with you.` : bonded.length ? `${bonded.length} familiars are bonded with you.` : 'Bring your own AI agent in, shown as AI.']]],
    ];
    $('pf-lanes').replaceChildren(...lanes.map(([title, items]) => node('section', { className: 'pf-lane' }, node('h2', { className: 'g-no-orn', textContent: title }),
      ...items.map(([href, img, name, line]) => node('a', { className: 'pf-way', href }, node('img', { src: img, alt: '', loading: 'lazy' }), node('span', {}, node('b', { textContent: name }), node('small', { textContent: line })))))));
  }
  T()?.on?.(() => { if (G.profile()) { paintToday(); paintCarry(); paintLanes(); paintBadge(); } });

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
    const p = G.profile(), c = G.character(), unset = [];
    $('pf-toggles').replaceChildren(...G.SHOWABLE.map(([k, label]) => {
      const v = valueOf(k, c, p);
      if (!v) { if (k !== 'pronouns') unset.push(label.replace(/^The /, 'the ')); return null; }
      const box = node('input', { type: 'checkbox', checked: !!p.show[k] });
      box.onchange = () => { G.update({ show: { [k]: box.checked } }); paintPreview(); };
      return node('li', {}, node('label', { title: v }, box, node('span', { className: 'pf-chip' }, node('b', { textContent: label.replace(/^Your |^Favourite |^The chapter you’re in$/, (x) => (x.startsWith('The chapter') ? 'Chapter' : '')).replace(/^./, (x) => x.toUpperCase()) }), node('small', { textContent: v }))));
    }).filter(Boolean));
    const u = $('pf-unset');
    u.hidden = !unset.length;
    if (unset.length) u.replaceChildren('Not chosen yet: ', unset.join(', ').toLowerCase().replace(/^./, (x) => x.toUpperCase()), '. ', node('a', { href: 'character.html#edit-profile', textContent: 'Choose them on My Character' }), '.');
  }
  // (the card itself is the preview: under your name, exactly what others are shown)
  function paintPreview() {
    const card = G.publicCard(), box = $('pf-preview');
    const chips = Object.entries(card.atlas || {}).map(([k, v]) => node('li', {}, node('small', { textContent: (G.SHOWABLE.find(([x]) => x === k) || [k, k])[1].replace(/^Favourite |^The /, '') }), Array.isArray(v) ? v.join(', ') : v));
    box.replaceChildren(...[
      card.pronouns ? node('span', { className: 'pf-pr', textContent: card.pronouns }) : null,
      card.about ? node('p', { className: 'pf-about', textContent: card.about }) : null,
      card.familiar ? node('p', { className: 'pf-fam' }, node('i', { ariaHidden: 'true', textContent: '✦' }), ' with ', node('b', { textContent: card.familiar.name || familiarName(card.familiar.kind) }), card.familiar.name && card.familiar.kind ? `, the ${familiarName(card.familiar.kind)}` : '') : null,
      chips.length ? node('ul', {}, ...chips) : null].filter(Boolean));
  }
  function paintPeople() {
    const p = G.profile(), all = [...new Set([...p.blocked, ...p.muted])];
    $('pf-quieted').open = all.length > 0 || $('pf-quieted').open;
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
