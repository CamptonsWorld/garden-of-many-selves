// Garden controls: one way to move, look and act, on a phone and at a desk, for every 3D place in the Garden.
// A plain script (no modules), so any page can load it: <script src="../ui/garden-controls.js"></script>
// with ui/garden-controls.css beside it. It adds window.GardenControls:
//
//   GardenControls.mount({ surface, stick, look, actions })  put the controls on the page (once)
//       surface: the canvas you look round by dragging (touch only; a mouse keeps the page's own way)
//       stick:   true for the floating thumb stick, or a function (x, y) called as it moves (x right, y forward)
//       look:    false when the page already turns the view on a drag of its own
//       actions: which round buttons to offer: any of 'jump', 'fly', 'sit', 'view'
//   GardenControls.read(dt)   once a frame: { move:{x,y}, look:{x,y}, zoom, jump, fly, up, down, sprint, walk, active }
//                             move and look are the same shape as world/src/figure/input.js gives
//   GardenControls.setInteract({ label, run } | null)   the big button, and E, for whatever is close by
//   GardenControls.setAction(id, { label, run, hidden, on })   change a round button (on: lit, for toggles)
//   GardenControls.on(name, fn)   'interact', 'jump', 'fly', 'sit', 'view', 'map': fired by a button or a key
//   GardenControls.enable(false)  while a panel is open: the thumbs rest and the buttons hide
//   GardenControls.swipe(el, { left, right, up, down })   for flat pages: a sideways or up/down flick
//   GardenControls.touch          true on a phone or tablet (also html.gc-touch)
//
// Keys (at a desk): W A S D or arrows move, E interact, Space jump, G or a double tap of Space to fly
// (while flying Space rises and C sinks), V first or third person, M map. The page keeps any keys it already had;
// these only reach a page through on() and read().
(function () {
  if (window.GardenControls) return;
  const doc = document.documentElement;
  const coarse = matchMedia('(pointer: coarse)');
  let touch = coarse.matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches);
  const setTouch = (on) => { touch = on; doc.classList.toggle('gc-touch', on); doc.classList.toggle('gc-desk', !on); };
  setTouch(touch);
  // a laptop with a touch screen: whichever was used last decides which controls show
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !touch) setTouch(true); else if (e.pointerType === 'mouse' && touch && !coarse.matches) setTouch(false); }, true);

  const listeners = {};
  const on = (name, fn) => { (listeners[name] ||= []).push(fn); refresh(); return () => { listeners[name] = listeners[name].filter((f) => f !== fn); refresh(); }; };
  const emit = (name, ...a) => { for (const fn of listeners[name] || []) try { fn(...a); } catch (err) { console.error(err); } };
  const has = (name) => !!(listeners[name] && listeners[name].length);

  const state = { mx: 0, my: 0, lx: 0, ly: 0, zoom: 0, jump: false, fly: false, up: false, down: false, keysUp: false, keysDown: false };
  let root = null, opts = null, enabled = true, interact = null, stickFn = null;
  const actions = {};
  const ICON = {
    jump: '<path d="M12 19V6M6 11l6-6 6 6"/><path d="M5 21h14"/>',
    fly: '<path d="M12 13c-2-5-6-7-10-7 1 4 4 7 8 7"/><path d="M12 13c2-5 6-7 10-7-1 4-4 7-8 7"/><path d="M12 13v7"/>',
    sit: '<path d="M7 4v8h9l2 8"/><path d="M7 12l-1 8"/><path d="M4 12h3"/>',
    view: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    interact: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12"/><path d="M14 10.5a1.5 1.5 0 0 1 3 0V12"/><path d="M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L4.3 15a1.5 1.5 0 0 1 2.5-1.7L8 15"/>',
  };
  const KEY = { jump: 'Space', fly: 'G', sit: 'X', view: 'V', interact: 'E' };
  const NAME = { jump: 'Jump', fly: 'Fly', sit: 'Sit', view: 'View' };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  function el(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; }

  // ---- the thumb stick: it comes to where your thumb lands, anywhere in the lower left -------------------------------
  function makeStick() {
    const zone = el('div', 'gc-zone');
    const base = el('div', 'gc-stick', '<i></i>');
    zone.setAttribute('aria-hidden', 'true');
    zone.append(base);
    const knob = base.firstChild;
    let id = null, cx = 0, cy = 0;
    const R = 56;
    const put = (e) => {
      let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      // a small dead middle, so a resting thumb stands still
      const m = Math.hypot(x, y), k = m < 0.12 ? 0 : (m - 0.12) / 0.88 / (m || 1);
      state.mx = x * k; state.my = -y * k;
      knob.style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)`;
      stickFn?.(state.mx, state.my);
    };
    const rest = () => {
      id = null; state.mx = state.my = 0; stickFn?.(0, 0);
      knob.style.transform = ''; base.style.left = base.style.top = ''; zone.classList.remove('held');
    };
    zone.addEventListener('pointerdown', (e) => {
      if (!enabled || id !== null) return;
      e.preventDefault();
      id = e.pointerId; zone.setPointerCapture(id);
      const b = zone.getBoundingClientRect();
      cx = Math.min(Math.max(e.clientX, b.left + R), b.right - R);
      cy = Math.min(Math.max(e.clientY, b.top + R), b.bottom - R);
      base.style.left = cx - b.left + 'px'; base.style.top = cy - b.top + 'px';
      zone.classList.add('held');
      put(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, (e) => { if (e.pointerId === id) rest(); });
    return { zone, rest };
  }

  // ---- looking round: one finger drags the view, two pinch it nearer or further ---------------------------------------
  function makeLook(surface) {
    const fingers = new Map();
    let pinch = 0;
    surface.style.touchAction = 'none';
    surface.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !enabled) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    surface.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (fingers.size === 1) {
        const k = 2.6 / Math.max(320, Math.min(innerWidth, innerHeight));
        state.lx += (e.clientX - f.x) * k * 1.6;
        state.ly += (e.clientY - f.y) * k * 1.1;
      }
      f.x = e.clientX; f.y = e.clientY;
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) state.zoom += (pinch - d) / 40;
        pinch = d;
      }
    });
    const lift = (e) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; };
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) surface.addEventListener(n, lift);
  }

  // ---- the buttons ------------------------------------------------------------------------------------------------
  function press(name) {
    if (!enabled) return;
    if (name === 'jump') state.jump = true;
    if (name === 'fly') state.fly = true;
    const a = actions[name];
    if (a && a.run) a.run();
    emit(name);
  }
  function makeButtons(list) {
    const box = el('div', 'gc-actions');
    const main = el('button', 'gc-interact', `${svg('interact')}<span></span><kbd>E</kbd>`);
    main.type = 'button';
    main.hidden = true;
    main.addEventListener('click', (e) => { e.stopPropagation(); doInteract(); });
    const ring = el('div', 'gc-ring');
    for (const name of list) {
      const b = el('button', `gc-btn gc-${name}`, `${svg(name)}<span>${NAME[name]}</span><kbd>${KEY[name] === 'Space' ? '␣' : KEY[name]}</kbd>`);
      b.type = 'button';
      b.setAttribute('aria-label', NAME[name]);
      // the jump button answers as the thumb lands; the others on a full tap
      if (name === 'jump' || name === 'fly') {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (name === 'jump') { state.up = true; press('jump'); } else press('fly'); });
        b.addEventListener('pointerup', () => { if (name === 'jump') state.up = false; });
        b.addEventListener('pointercancel', () => { if (name === 'jump') state.up = false; });
        b.addEventListener('click', (e) => { if (e.detail === 0) press(name); }); // keyboard and switch access
      } else b.addEventListener('click', (e) => { e.stopPropagation(); press(name); });
      actions[name] = { el: b, run: null, hidden: false };
      ring.append(b);
    }
    // a "down" button appears only while flying
    const sink = el('button', 'gc-btn gc-sink', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 13l6 6 6-6"/></svg><span>Down</span><kbd>C</kbd>`);
    sink.type = 'button'; sink.hidden = true; sink.setAttribute('aria-label', 'Fly lower');
    sink.addEventListener('pointerdown', (e) => { e.preventDefault(); state.down = true; });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) sink.addEventListener(n, () => (state.down = false));
    actions.sink = { el: sink, hidden: true };
    ring.append(sink);
    box.append(main, ring);
    return { box, main };
  }
  function doInteract() {
    if (!enabled || !interact) return;
    const it = interact;
    it.run?.();
    emit('interact', it);
  }

  // which round buttons show: a button with nothing listening for it (no run, no on()) stays away
  function refresh() {
    if (!root) return;
    for (const [name, a] of Object.entries(actions)) {
      if (name === 'sink') continue;
      const wanted = !a.hidden && (a.run || has(name) || name === 'jump');
      a.el.hidden = !wanted;
    }
    root.querySelector('.gc-ring').classList.toggle('gc-empty', ![...root.querySelectorAll('.gc-ring .gc-btn')].some((b) => !b.hidden));
  }

  // ---- keys -------------------------------------------------------------------------------------------------------
  let lastSpace = 0;
  const typing = (e) => e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]');
  addEventListener('keydown', (e) => {
    if (!root || !enabled || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') {
      state.keysUp = true;
      if (!e.repeat) {
        const now = performance.now();
        if (now - lastSpace < 320 && has('fly')) { lastSpace = 0; press('fly'); }
        else lastSpace = now;
      }
    }
    if (e.code === 'KeyC') state.keysDown = true;
    if (e.repeat) return;
    if (e.code === 'KeyG') press('fly');
    if (e.code === 'KeyX' && actions.sit && !actions.sit.el.hidden) press('sit');
    // E belongs to the page when it has its own; here it is for whatever was handed to setInteract
    if (e.code === 'KeyE' && interact && interact.key !== false) { e.preventDefault(); e.stopImmediatePropagation(); doInteract(); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Space') state.keysUp = false; if (e.code === 'KeyC') state.keysDown = false; });
  addEventListener('blur', () => { state.keysUp = state.keysDown = state.up = state.down = false; });

  // ---- what a page calls ----------------------------------------------------------------------------------------------
  function mount(o = {}) {
    if (root) return api;
    opts = o;
    root = el('div', 'gc');
    root.id = 'gc';
    if (o.stick !== false) {
      if (typeof o.stick === 'function') stickFn = o.stick;
      const s = makeStick();
      root.append(s.zone);
      api._rest = s.rest;
    }
    const b = makeButtons(o.actions || ['jump']);
    root.append(b.box);
    (o.parent || document.body).append(root);
    if (o.surface && o.look !== false) makeLook(o.surface);
    refresh();
    return api;
  }
  function read() {
    const s = {
      move: { x: state.mx, y: state.my },
      look: { x: state.lx, y: state.ly },
      zoom: state.zoom,
      jump: state.jump,
      fly: state.fly,
      up: state.up || state.keysUp,
      down: state.down || state.keysDown,
      sprint: false,
      walk: Math.hypot(state.mx, state.my) < 0.55,
      active: !!(state.mx || state.my),
    };
    state.lx = state.ly = state.zoom = 0;
    state.jump = state.fly = false;
    return s;
  }
  function setInteract(it) {
    interact = it || null;
    if (!root) return;
    const main = root.querySelector('.gc-interact');
    main.hidden = !interact;
    if (interact) {
      main.querySelector('span').textContent = interact.label || 'Interact';
      main.setAttribute('aria-label', `${interact.label || 'Interact'} (E)`);
    }
  }
  function setAction(name, o = {}) {
    const a = actions[name];
    if (!a) return;
    Object.assign(a, o);
    if (o.label) { a.el.querySelector('span').textContent = o.label; a.el.setAttribute('aria-label', o.label); }
    if ('on' in o) { a.el.classList.toggle('lit', !!o.on); a.el.setAttribute('aria-pressed', String(!!o.on)); }
    if (name === 'fly' && 'on' in o) { actions.sink.el.hidden = !o.on; root?.classList.toggle('gc-flying', !!o.on); }
    refresh();
  }
  function enable(on) {
    enabled = on;
    root?.classList.toggle('gc-off', !on);
    if (!on) { api._rest?.(); state.up = state.down = false; }
  }
  /** A flick on a flat page: left, right, up or down. Taps and slow drags are left alone. */
  function swipe(target, fns) {
    let s = null;
    target.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') s = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
    target.addEventListener('pointerup', (e) => {
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y, dt = performance.now() - s.t;
      s = null;
      if (dt > 600) return;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { (dx < 0 ? fns.left : fns.right)?.(e); target.dataset.gcSwiped = '1'; setTimeout(() => delete target.dataset.gcSwiped, 50); }
      else if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) (dy < 0 ? fns.up : fns.down)?.(e);
    }, { passive: true });
    target.addEventListener('pointercancel', () => (s = null));
  }

  const api = {
    get touch() { return touch; },
    get enabled() { return enabled; },
    get interact() { return interact; },
    mount, read, setInteract, setAction, enable, on, emit, swipe,
    /** Did the last pointer-up on this element end a swipe (so a click there should not also count as a tap)? */
    swiped: (t) => !!(t && t.dataset && t.dataset.gcSwiped),
  };
  window.GardenControls = api;
})();
