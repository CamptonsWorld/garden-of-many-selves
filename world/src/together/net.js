// The line to a room: it says hello signed with the profile's key, keeps the line open (and comes back if it drops), moves to
// the next copy of the place when one is full, and sends where you are at most eight times a second.
const RATE = 1 / 8;

/** Where the Garden's rooms are. A test address may be given with ?rooms=ws://127.0.0.1:8787 (this computer only). */
export function roomsAddress(fallback) {
  const q = new URLSearchParams(location.search).get('rooms');
  if (q && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)) { try { sessionStorage.setItem('garden-rooms-test', q); } catch {} return q; }
  try { const s = sessionStorage.getItem('garden-rooms-test'); if (s) return s; } catch {}
  return fallback;
}

/** stay: keep the line open while the page is out of sight (a chat, where a reply may come while you're in another tab).
 *  hello: more to say when arriving (a private chat says { with: <the other person's key> }). */
export function connect({ base, place, circle = '', on, stay = false, hello = {} }) {
  const G = window.GardenProfile;
  let ws = null, n = 1, stopped = false, tries = 0, timer = 0, pingTimer = 0, last = null, sent = null, lastSent = 0, offset = 0, you = null;
  // profile pictures: the room's, by public key, and whether this room carries them (and which of ours it has)
  const pics = new Map();
  let picsHere = false, picSent = '';
  function sendPic() {
    if (!picsHere) return;
    const data = G.photo?.() || '';
    if (data !== picSent && send({ t: 'pic', data })) picSent = data;
  }
  const emit = (type, data) => { try { on(type, data); } catch (e) { console.error('[together]', e); } };
  function open() {
    if (stopped) return;
    clearTimeout(timer);
    const url = `${base}/room/${encodeURIComponent(place)}?n=${n}${circle ? '&circle=' + encodeURIComponent(circle) : ''}`;
    emit('status', { state: 'connecting', copy: n });
    try { ws = new WebSocket(url); } catch { return again(); }
    const mine = ws;
    ws.onmessage = async (e) => {
      if (mine !== ws || e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (typeof m.now === 'number') offset = m.now - Date.now();
      switch (m.t) {
        case 'challenge': {
          try {
            const signed = await G.sign(`garden-together/v1|${m.room}|${m.n}`), p = G.profile();
            ws.send(JSON.stringify({ ...hello, t: 'hello', pub: signed.pub, sig: signed.sig, card: G.publicCard(), at: last, blocks: p?.blocked?.slice(-12) || [] }));
          } catch (err) { emit('status', { state: 'nokey' }); stop(); }
          return;
        }
        case 'welcome':
          tries = 0; you = m.you; sent = null; picsHere = !!m.pics && typeof m.pics === 'object'; picSent = '';
          if (picsHere) for (const [k, v] of Object.entries(m.pics)) if (typeof v === 'string') pics.set(k, v);
          sendPic(); emit('welcome', m); emit('status', { state: 'open', copy: n }); return;
        case 'pic': if (typeof m.pub === 'string') { if (m.data) pics.set(m.pub, m.data); else pics.delete(m.pub); } emit('pic', m); return;
        case 'full': n = n >= 9 ? 1 : n + 1; emit('status', { state: 'full', copy: n }); return;
        case 'moved': stopped = true; emit('status', { state: 'moved' }); return;
        case 'err': emit('status', { state: 'refused', why: m.why }); if (m.why === 'key' || m.why === 'out') stopped = true; return;
        default: emit(m.t, m);
      }
    };
    ws.onopen = () => { clearInterval(pingTimer); pingTimer = setInterval(() => { if (ws?.readyState === 1) ws.send('ping'); }, 25000); };
    ws.onclose = (e) => { if (mine !== ws) return; clearInterval(pingTimer); you = null; emit('gone', { code: e.code }); if (document.hidden && !stay) return; if (e.code === 4001) return open(); again(); };
    ws.onerror = () => {};
  }
  function again() {
    if (stopped) return;
    const wait = Math.min(30000, 1000 * 2 ** Math.min(tries++, 5)) * (0.75 + Math.random() * 0.5);
    emit('status', { state: 'waiting', seconds: Math.round(wait / 1000) });
    timer = setTimeout(open, wait);
  }
  function send(m) { if (ws?.readyState === 1 && you) { ws.send(JSON.stringify(m)); return true; } return false; }
  function stop() { stopped = true; clearTimeout(timer); clearInterval(pingTimer); try { ws?.send(JSON.stringify({ t: 'bye' })); ws?.close(1000); } catch {} ws = null; }
  // a page put away (a phone's screen off) leaves the room; coming back comes back in
  const vis = () => { if (stay) { if (!document.hidden && !stopped && (!ws || ws.readyState > 1)) { tries = 0; open(); } return; } if (document.hidden) { try { ws?.close(1000); } catch {} } else if (!stopped && (!ws || ws.readyState > 1)) { tries = 0; open(); } };
  document.addEventListener('visibilitychange', vis);
  addEventListener('pagehide', stop);
  open();
  return {
    send,
    /** Profile pictures the room has passed on: public key -> data URL. */
    pics,
    /** Your profile changed: the room hears your new card (and picture, when that changed). */
    refresh() { if (send({ t: 'card', card: G.publicCard() })) sendPic(); },
    /** Where you are now: { p: [x, y, z], r, a, k, v } (v: how fast; sitting by a planet's lake, how full your breath is, 0 to 10). Sent when it changes, at most eight times a second. */
    move(at) {
      last = at;
      const now = performance.now() / 1000;
      if (now - lastSent < RATE) return;
      if (sent && sent.a === at.a && sent.k === at.k && Math.abs(sent.r - at.r) < 0.02 && (at.a !== 'sit' || Math.abs((sent.v || 0) - (at.v || 0)) < 0.15) && Math.hypot(sent.p[0] - at.p[0], sent.p[1] - at.p[1], sent.p[2] - at.p[2]) < 0.015) return;
      if (send({ t: 'm', ...at })) { sent = at; lastSent = now; }
    },
    serverNow: () => Date.now() + offset,
    get you() { return you; },
    get open() { return ws?.readyState === 1 && !!you; },
    close() { stop(); document.removeEventListener('visibilitychange', vis); },
  };
}
