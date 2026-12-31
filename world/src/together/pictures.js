// The cameras and the shared screen at a fire (gather.html), over the 3D view and the painting alike. voice.js brings the
// pictures; this only lays them out: a tidy gallery along the sky, or each one over that person's head, and a shared screen
// hung in the sky above the fire. Everything stays clear of the top bar, the notes and the tool bar, and `onRoom` says how much
// of the picture's top is taken, so the people round the fire sit below it.
const GAP = 8, WIDE = 16 / 9;

/** The largest 16:9 tiles for n people in a W by H box: { w, h, cols, rows }. */
export function tiles(n, W, H, most = 250) {
  let best = { w: 0, h: 0, cols: 1, rows: n };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), w = Math.floor(Math.min(most, (W - GAP * (cols - 1)) / cols, ((H - GAP * (rows - 1)) / rows) * WIDE));
    if (w > best.w) best = { w, h: Math.floor(w / WIDE), cols, rows };
  }
  return best;
}

export function createPictures({ stage, room, icon, onJoin, onStop, onRoom }) {
  const make = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; if (text) el.textContent = text; return el; };
  const wall = make('div', 'gp-wall'), gallery = make('ul', 'gp-gallery'), sky = make('figure', 'gp-sky'), join = make('button', 'button gp-small gp-see');
  gallery.setAttribute('aria-label', 'Cameras'); join.type = 'button'; join.onclick = () => onJoin();
  const film = make('video', ''), word = make('figcaption', ''), who = make('span', ''), big = make('button', 'gp-icon'), stop = make('button', 'button gp-small', 'Stop sharing'), plain = make('p', '', 'Everyone sees your screen here.');
  film.muted = film.playsInline = film.autoplay = true; big.type = stop.type = 'button';
  big.append(icon('big')); big.setAttribute('aria-label', 'Fill the whole screen'); big.title = 'Fill the whole screen'; stop.onclick = () => onStop();
  big.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (film.requestFullscreen) film.requestFullscreen().catch(() => {}); else film.webkitEnterFullscreen?.(); };
  film.ondblclick = () => big.click(); film.onresize = () => lay();
  word.append(who, stop, big); sky.append(film, plain, word); wall.append(sky, gallery, join); wall.hidden = true; stage.append(wall);
  const cards = new Map(); // s -> { el, video, name }
  let now = { list: [], screen: null, heads: false, unseen: 0 };

  const show = (video, stream) => { if (video.srcObject !== stream) video.srcObject = stream; if (stream && video.paused) video.play().catch(() => {}); };
  function card(x) {
    let c = cards.get(x.s);
    if (!c) {
      const el = make('li', 'gp-cam'), video = make('video', ''), name = make('span', 'gp-cam-name');
      video.muted = video.playsInline = video.autoplay = true; video.setAttribute('aria-hidden', 'true'); el.append(video, name);
      cards.set(x.s, (c = { el, video, name }));
    }
    c.el.classList.toggle('mine', x.mine); c.el.classList.toggle('talk', x.talk); c.el.classList.toggle('wait', !x.stream);
    c.name.replaceChildren(document.createTextNode(x.name), ...(x.muted ? [icon('micoff')] : []));
    return c;
  }
  /** list: [{ s, name, mine, talk, muted, stream, seat }] with a camera on; screen: { name, mine, stream, whole } or null;
   *  heads: each over its own seat; unseen: how many pictures someone who isn't in the voice is missing. */
  function paint(next) {
    now = next;
    for (const [s, c] of cards) if (!now.list.some((x) => x.s === s)) { c.video.srcObject = null; c.el.remove(); cards.delete(s); }
    now.list.forEach((x, i) => {
      const c = card(x), home = now.heads ? x.seat : gallery;
      if (home && c.el.parentNode !== home) home.append(c.el); // (only when it has to: a video that moves stops for a moment)
      c.el.style.order = String(i); show(c.video, x.stream);
    });
    const S = now.screen;
    sky.hidden = !S; stage.toggleAttribute('data-heads', now.heads && now.list.length > 0);
    if (S) {
      const own = S.mine && S.whole; // (your whole screen, shown on your screen, would go on for ever)
      show(film, own ? null : S.stream); film.hidden = own; plain.hidden = !own; big.hidden = own || S.mine; stop.hidden = !S.mine;
      who.textContent = S.mine ? 'You’re sharing your screen' : `${S.name} is sharing`; sky.classList.toggle('wait', !S.stream);
    } else { film.srcObject = null; if (document.fullscreenElement === film) document.exitFullscreen(); }
    join.hidden = !now.unseen; join.textContent = now.unseen === 1 ? 'There’s a picture to see. Join in' : `There are ${now.unseen} pictures to see. Join in`;
    wall.hidden = !(S || now.unseen || (!now.heads && now.list.length)); gallery.hidden = now.heads || !now.list.length;
    lay();
  }
  const set = (el, x, y, w, h) => { Object.assign(el.style, { left: `${Math.round(x)}px`, top: `${Math.round(y)}px`, width: `${Math.round(w)}px`, ...(h ? { height: `${Math.round(h)}px` } : {}) }); };
  function lay() {
    const box = stage.getBoundingClientRect(), W0 = box.width, H0 = box.height; if (!W0 || !H0) return;
    const at = (q) => { const el = room.querySelector(q); return el && !el.hidden ? el.getBoundingClientRect() : null; };
    const panel = at('.gp-panel'), bar = at('.gp-bar'), head = at('.gp-head'), view = at('#gp-view');
    // (in the 3D view the notes and the bar lie over the picture; beside the painting they don't)
    const W = panel && panel.width < W0 * 0.6 ? Math.min(W0, panel.left - box.left) : W0, H = Math.min(H0, bar ? bar.top - box.top : H0);
    const y = Math.max(head ? head.bottom : 0, view?.width && W0 < 700 ? view.bottom : 0) - box.top + 4, small = W < 700, n = gallery.hidden ? 0 : now.list.length, side = 14;
    let end = 0;
    if (now.screen) {
      const tall = Math.max(120, (H - y) * (small ? 0.62 : 0.66)), ratio = film.videoWidth ? film.videoWidth / film.videoHeight : WIDE;
      let x = side, w = W - side * 2, top = y, high = tall;
      if (n && small) { const t = tiles(n, w, Math.min(58, tall * 0.3), 100); set(gallery, x, y, w, t.h * t.rows + GAP * (t.rows - 1)); gallery.style.setProperty('--w', `${t.w}px`); top = y + t.h * t.rows + GAP * t.rows; high = tall - (top - y); }
      else if (n) { // (beside the screen, in one column or two)
        let best = { w: 0 }; for (const cols of [1, 2]) { const rows = Math.ceil(n / cols), tw = Math.min(190, ((tall - GAP * (rows - 1)) / rows) * WIDE, (W * 0.26 - GAP * (cols - 1)) / cols); if (tw > best.w * 1.12) best = { w: Math.floor(tw), cols }; }
        const gw = best.w * best.cols + GAP * (best.cols - 1); set(gallery, x, y, gw, tall); gallery.style.setProperty('--w', `${best.w}px`); x += gw + GAP * 2; w -= gw + GAP * 2;
      }
      const sw = Math.min(w, high * ratio); set(sky, Math.max(x, Math.min(x + w - sw, (W - sw) / 2)), top, sw, sw / ratio); end = top + sw / ratio;
    } else if (n) {
      // (always the same band of sky, so the fire doesn't move each time a camera comes or goes)
      const band = Math.max(64, (H - y) * (small ? 0.3 : 0.27)), t = tiles(n, W - side * 2, band); set(gallery, side, y, W - side * 2, t.h * t.rows + GAP * (t.rows - 1)); gallery.style.setProperty('--w', `${t.w}px`); end = y + band;
    }
    if (now.unseen) { join.style.left = `${W / 2}px`; join.style.top = `${end ? end + 8 : y + 10}px`; }
    const heads = now.heads && now.list.length ? Math.round(Math.max(76, Math.min(150, (W - 40) / (now.list.length + (small ? 0.6 : 2))))) : 0;
    stage.style.setProperty('--cam', `${heads}px`);
    onRoom?.(end, heads ? Math.round(heads / WIDE) + 6 : 0);
  }
  new ResizeObserver(lay).observe(stage); for (const q of ['.gp-panel', '.gp-bar', '.gp-head']) { const el = room.querySelector(q); if (el) new ResizeObserver(lay).observe(el); }
  return { paint, lay, talk(s, on) { cards.get(s)?.el.classList.toggle('talk', on); }, clear() { paint({ list: [], screen: null, heads: false, unseen: 0 }); } };
}
