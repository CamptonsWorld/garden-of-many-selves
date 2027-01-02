// The Garden's service worker. It does one thing: shows the Garden Bell's notifications (see ui/garden-bell.js and
// server/src/bell.js) and opens the right page when one is tapped. It caches no pages, so the site is always the live one.
// It also answers one address itself, carry/, which no server has: a blank page from which a Garden just put on an iPhone's
// Home Screen picks up what Safari handed it (see ui/garden-app.js). Nothing asked of that address ever leaves the phone.
// A bell carries only its kind and, for chat, who wrote and where. The words of the notification are written here.
const ICON = 'ui/icon-192.png';
const DAWN = 'What do you need to feel supported today? One word is a whole page.';
const DUSK = 'What can you set down before rest? One word is a whole page.';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), at = new URL('carry/', self.registration.scope);
  if (u.origin === at.origin && u.pathname === at.pathname) e.respondWith(new Response('<!doctype html><title>Garden</title>', { headers: { 'content-type': 'text/html' } }));
});

// (what the hearth page left for the bell: the familiar's name, so a bell can come from them)
async function me() {
  try { const r = await (await caches.open('garden-bell')).match('/bell/me'); return r ? await r.json() : {}; } catch { return {}; }
}
// (the last few bells, so the hearth can say who wrote while you were away)
async function note(entry) {
  try {
    const c = await caches.open('garden-bell'), r = await c.match('/bell/log'), list = r ? await r.json() : [];
    await c.put('/bell/log', new Response(JSON.stringify([...list, { ...entry, at: Date.now() }].slice(-20)), { headers: { 'content-type': 'application/json' } }));
  } catch {}
}
const clean = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n) : '');

self.addEventListener('push', (e) => e.waitUntil((async () => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  const who = await me(), fam = clean(who.familiar, 38);
  const from = clean(d.from, 38) || 'Someone', room = /^[a-z0-9-]{3,40}$/.test(d.room || '') ? d.room : '';
  let title = 'Garden of Many Selves', body = '', url = 'hearth.html', tag = d.k || 'garden';
  if (d.k === 'dawn' || d.k === 'dusk') {
    const day = /^\d{4}-\d\d-\d\d$/.test(d.day || '') ? d.day : '';
    title = d.k === 'dawn' ? (fam ? `${fam}: dawn is here` : 'Dawn in the Garden') : (fam ? `${fam}: dusk is here` : 'Dusk in the Garden');
    body = d.k === 'dawn' ? DAWN : DUSK;
    url = `tending.html${day ? `#${day}/${d.k}` : ''}`;
  } else if (d.k === 'chat') {
    title = `${from} wrote by the fire`;
    body = room && room !== 'open' ? `In the circle ${room}` : 'At the open fireside';
    url = `chat.html${room && room !== 'open' ? `?circle=${room}` : ''}`;
    tag = `chat-${room}`;
    await note({ k: 'chat', from, room, ai: !!d.ai });
  } else if (d.k === 'dm') {
    const handle = /^[a-z0-9-]{2,32}$/.test(d.handle || '') ? d.handle : '', pub = /^[A-Za-z0-9_-]{43}$/.test(d.pub || '') ? d.pub : '';
    title = `${from} wrote to you`;
    body = 'A private message from a friend. Only you can read it.';
    url = `chat.html${handle || pub ? `?friend=${handle || pub}` : ''}`;
    tag = `dm-${handle || pub}`;
    await note({ k: 'dm', from, handle: handle || pub });
  } else if (d.k === 'trade') {
    const id = /^[a-z0-9]{16,24}$/.test(d.trade || '') ? d.trade : '';
    title = `${from} has a trade for you`;
    body = 'Have a look at what’s on the table. Nothing changes hands until you both say yes.';
    url = `trade.html${id ? `?t=${id}` : ''}`;
    tag = `trade-${id}`;
  } else if (d.k === 'forum') {
    const topic = /^[a-z0-9]{10}$/.test(d.topic || '') ? d.topic : '';
    title = `${from} answered you`;
    body = 'In the Garden Forum.';
    url = `forum.html${topic ? `?t=${topic}` : ''}`;
    tag = `forum-${topic}`;
    await note({ k: 'forum', from, topic });
  } else if (d.k === 'kin') {
    title = `${from} left you a note`;
    body = '✦ AI familiar. Your hearth has it.';
    url = 'hearth.html#kin';
    await note({ k: 'kin', from });
  } else if (d.k === 'hello') {
    title = 'The Garden Bell is on';
    body = 'It rings only for what you chose. You can quiet it any time on your hearth page.';
  }
  // (a light on the app's own icon when someone wrote; chat.js puts it out)
  if (d.k === 'chat' || d.k === 'dm') await self.navigator.setAppBadge?.().catch(() => {});
  await self.registration.showNotification(title, { body, tag, icon: ICON, badge: ICON, data: { url }, renotify: d.k === 'chat' || d.k === 'kin' || d.k === 'dm' || d.k === 'forum' || d.k === 'trade' });
})()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || 'hearth.html', self.registration.scope).href;
  e.waitUntil((async () => {
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) { try { await c.navigate(url); } catch {} return c.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
