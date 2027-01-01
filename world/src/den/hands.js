// The pointer, the fingers and the keys: looking round, and taking hold of things. What a thing then does is in hold.js.
//
//   A mouse    takes hold of anything and drags it; dragging the ground looks round; the right button or Shift slides the view
//   One finger taps to choose; a chosen thing drags at once, any other after a short press; dragging the ground looks round
//   Two fingers on what is held, or about what is chosen, turn it and size it; anywhere else they move, turn and zoom the view
//   The basket a picture drags straight out into the den (a short press first, with a finger, so the shelf can still scroll)
import { clamp, V } from './build.js';

const HOLD = 230;
export function createHands(D) {
  const { canvas, hold, aim, view } = D, fingers = new Map();
  let g = null, pinch = null, pressing = 0, before = null, from = null, moves = 0;
  canvas.tabIndex = -1; canvas.style.touchAction = 'none';
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const buzz = () => { try { navigator.vibrate?.(12); } catch { /* no matter */ } };
  const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const pan = (dx, dy) => { const k = view.dist * 1.25 / innerHeight, y = view.yaw; aim.at.x -= Math.cos(y) * dx * k + Math.sin(y) * dy * k; aim.at.z -= -Math.sin(y) * dx * k + Math.cos(y) * dy * k; };
  const body = (c, on) => document.body.classList.toggle(c, on);

  // ---- taking hold ------------------------------------------------------------------------------------------------------------
  function grab(t, x, y, o = {}) {
    const team = D.team.has(t) ? [...D.team] : [];
    if (!team.length && D.chosen !== t) D.choose(t);
    hold.pickUp(t, x, y, { team, ...o });
    before = new Map([...hold.held.with].map((k) => [k, { ...k.q, onWall: k.onWall }])); body('carrying', true); D.fresh();
  }
  function letGo(cancel = false) {
    clearTimeout(pressing); pressing = 0;
    const h = hold.drop(); body('carrying', false); body('from-basket', false); if (!h) return null;
    if (cancel) { if (h.fresh) D.takeBack(h.t); else for (const [t, q] of before) { const { onWall, ...rest } = q; Object.assign(t.q, rest); t.onWall = onWall; D.stand(t); } }
    else if (h.moved) { D.tone('set'); D.act.settle(); }
    before = null; D.moved(); return h;
  }
  /** Called by the basket: a press on the picture of a thing. `make()` stands the thing in the den and gives it back. */
  function offer(el, e, make) {
    if (e.button) return;
    const touch = e.pointerType !== 'mouse', id = e.pointerId; let t = null, x = e.clientX, y = e.clientY; const x0 = x, y0 = y;
    const start = () => {
      t = make(); if (!t) return stop();
      from = { stop }; buzz(); body('from-basket', true);
      hold.pickUp(t, x, y, { fresh: true, rise: touch ? 64 : 0 }); before = new Map(); hold.held.fresh = true; body('carrying', true); hold.move(x, y);
    };
    const wait = touch ? setTimeout(start, HOLD) : 0;
    const go = (ev) => { if (ev.pointerId !== id) return; x = ev.clientX; y = ev.clientY; const far = Math.hypot(x - x0, y - y0); if (!t) { if (touch) { if (far > 9) stop(); } else if (far > 6) start(); return; } hold.move(x, y, ev.altKey); };
    const still = (ev) => { if (t) ev.preventDefault(); };   // (once it is in the hand, the shelf stops scrolling)
    const end = (ev) => { if (ev.pointerId !== id) return; const mine = t; stop(); if (!mine) return; const hush = (c) => { c.preventDefault(); c.stopImmediatePropagation(); }; addEventListener('click', hush, { capture: true }); setTimeout(() => removeEventListener('click', hush, { capture: true }), 60); const back = ev.type === 'pointercancel' || (!touch && D.panel.over(ev.clientX, ev.clientY)); letGo(back); if (!back) D.setDown(mine); };
    function stop() { clearTimeout(wait); from = null; removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); document.removeEventListener('touchmove', still); }
    addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end); document.addEventListener('touchmove', still, { passive: false });
  }

  // ---- over the den -------------------------------------------------------------------------------------------------------------
  canvas.addEventListener('pointerdown', (e) => {
    if (from) return;
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); D.wake();
    if (fingers.size === 2 && D.mode !== 'walk') {
      clearTimeout(pressing); pressing = 0; if (hold.drawing) D.brushEnd(true);
      const c = D.chosen; if (D.mode === 'decorate' && c && !c.home && !hold.held && !g?.held) { const m = two(); if (g?.t === c || D.nearTo(c, m.x, m.y) || D.under(m.x, m.y) === c) grab(c, m.x, m.y); }   // (two fingers about the chosen thing turn and size it)
      pinch = { ...two(), thing: hold.held && hold.held.t, moved: !!hold.held?.moved }; if (g) g.far = 99; return;
    }
    if (fingers.size > 2) return;
    const x = e.clientX, y = e.clientY, touch = e.pointerType !== 'mouse';
    g = { x, y, lx: x, ly: y, far: 0, pan: e.button === 2 || e.button === 1 || (e.shiftKey && !D.brush), t: null, add: e.ctrlKey || e.metaKey };
    if (D.mode !== 'decorate' || g.pan) return;
    if (D.brush) { D.brushBegin(x, y); return; }
    const t = D.under(x, y); g.t = t; if (!t || g.add || (D.choosing && !D.team.has(t))) return;
    const mine = t === D.chosen || D.team.has(t);
    if (mine) g.drag = true; else if (t.home) g.t = null; else if (!touch) g.drag = true;
    else pressing = setTimeout(() => { pressing = 0; if (g && g.t === t && fingers.size === 1) { buzz(); grab(t, g.lx, g.ly); g.held = true; } }, HOLD);
  });
  canvas.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === 'mouse' && !from && D.mode !== 'walk' && D.mode !== 'veil' && !(moves++ % 3)) canvas.style.cursor = D.brush ? 'crosshair' : D.hover(e.clientX, e.clientY) ? (D.mode === 'decorate' ? 'grab' : 'pointer') : ''; return; }
    f.x = e.clientX; f.y = e.clientY; D.wake();
    if (pinch && fingers.size >= 2) {
      const n = two(), turn = Math.atan2(Math.sin(n.a - pinch.a), Math.cos(n.a - pinch.a));
      if (pinch.thing && hold.held) { pinch.moved = hold.held.moved = true; D.act.twist(pinch.thing, -turn, n.d / pinch.d); hold.held.r = pinch.thing.q.r; }
      else if (D.mode !== 'walk') { aim.dist *= pinch.d / n.d; pan(n.x - pinch.x, n.y - pinch.y); aim.yaw += turn; }
      pinch = { ...pinch, ...n }; return;
    }
    if (!g) return;
    const dx = e.clientX - g.lx, dy = e.clientY - g.ly; g.lx = e.clientX; g.ly = e.clientY;
    g.far = Math.max(g.far, Math.hypot(e.clientX - g.x, e.clientY - g.y));
    if (D.mode === 'walk') { const k = 2.2 / innerHeight; D.walk.look(dx * k * 1.6, dy * k * 1.1); return; }
    if (hold.drawing) { hold.draw(e.clientX, e.clientY); return; }
    if (pressing && g.far > 9) { clearTimeout(pressing); pressing = 0; }
    if (g.drag && !hold.held && g.far > 5) { grab(g.t, g.x, g.y); g.held = true; }
    if (hold.held) { if (!pinch) hold.move(e.clientX, e.clientY, e.altKey); return; }
    if (pressing || (g.drag && g.far <= 5)) return;
    if (g.pan) pan(dx, dy); else { aim.yaw -= dx * 3.4 / Math.max(700, innerWidth); aim.pitch += dy * 2.6 / Math.max(600, innerHeight); }
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch && fingers.size < 2) { const was = pinch; pinch = null; if (was.thing && hold.held) { const [f] = fingers.values(); if (f) { const h = hold.held, t = h.t; letGo(); grab(t, f.x, f.y); hold.held.moved = false; g = { x: f.x, y: f.y, lx: f.x, ly: f.y, far: 99, t, held: true }; return; } } else { const [f] = fingers.values(); g = f ? { x: f.x, y: f.y, lx: f.x, ly: f.y, far: 99 } : null; return; } }
    if (fingers.size) return;
    clearTimeout(pressing); pressing = 0;
    const was = g; g = null;
    if (hold.drawing) { D.brushEnd(e.type !== 'pointerup'); return; }
    if (hold.held) { letGo(e.type !== 'pointerup'); return; }
    if (!was || was.far > 7 || e.type !== 'pointerup') return;
    D.tap(e.clientX, e.clientY, was.add);
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); D.wake();
    if (D.mode === 'walk') return D.walk.zoom(Math.sign(e.deltaY));
    if (hold.held && !e.ctrlKey) { const t = hold.held.t, k = Math.sign(e.deltaY); hold.held.moved = true; e.shiftKey ? D.act.twist(t, 0, k < 0 ? 1.06 : 1 / 1.06) : D.act.twist(t, k * Math.PI / 24, 1); hold.held.r = t.q.r; return; }   // (the wheel turns what is in the hand)
    aim.dist *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0011);
  }, { passive: false });

  // ---- the keys --------------------------------------------------------------------------------------------------------------------
  addEventListener('keydown', (e) => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    const act = D.act;
    if (e.key === 'Escape') {
      if (hold.held) { const f = from; letGo(true); f?.stop(); g = null; } else if (D.film.on) D.panel.film(false); else if (D.brush) D.setBrush(null);
      else if (!D.panel.shut()) { if (D.chosen || D.team.size) D.choose(null); else if (D.mode !== 'look' && D.mode !== 'veil') D.setMode('look'); }
      return;
    }
    if (D.mode === 'decorate') {
      const cmd = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (cmd && k === 'z') { e.preventDefault(); e.shiftKey ? D.redo() : D.undo(); return; }
      if (cmd && k === 'y') { e.preventDefault(); D.redo(); return; }
      if (cmd && k === 'd') { e.preventDefault(); act.copy(); return; }
      if (cmd || e.altKey || !(D.chosen || D.team.size) || e.target.closest?.('.den-panel [role=tablist], .den-panel [role=slider]')) return;
      const s = e.shiftKey ? 0.4 : 0.1, K = { ArrowLeft: () => act.nudge(-s, 0), ArrowRight: () => act.nudge(s, 0), ArrowUp: () => act.nudge(0, -s), ArrowDown: () => act.nudge(0, s), r: () => act.turn(Math.PI / 12), R: () => act.turn(-Math.PI / 12), '+': () => act.size(1.08), '=': () => act.size(1.08), '-': () => act.size(1 / 1.08), PageUp: () => act.lift(0.05), PageDown: () => act.lift(-0.05), Delete: () => act.away(), Backspace: () => act.away(), d: () => act.copy(), g: () => D.setLines(!D.lines) }[e.key];
      if (K) { e.preventDefault(); K(); }
    } else if (D.mode === 'walk' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.code === 'KeyE') D.useNear(); if (D.walk.key(e.code, true)) e.preventDefault(); }
  });
  addEventListener('keyup', (e) => D.walk?.key(e.code, false));
  addEventListener('blur', () => D.walk?.still());

  return {
    offer, pan, letGo, grab,
    /** Held near the edge of the picture, a thing takes the view along with it. */
    tick(dt) {
      const h = hold.held; if (!h || pinch) return;
      const r = D.room(), m = 46, k = 520 * dt, dx = h.x < r.l + m ? 1 : h.x > r.r - m ? -1 : 0, dy = h.y < r.t + m ? 1 : h.y > r.b - m ? -1 : 0;
      if (from && !h.in) { if (!dx && !dy) h.in = true; else return; }   // (out of the basket first, and only then along)
      if (dx || dy) { pan(dx * k, dy * k); hold.move(h.x, h.y); }
    },
    get busy() { return !!(hold.held || hold.drawing || fingers.size || from); },
  };
}
