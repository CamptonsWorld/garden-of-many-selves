// Opened first in every 3D place that walks together (auto.js brings it; the island's page loads it by itself).
/** A friend's invitation, and nobody has joined in this browser yet: one question, their name. */
async function welcome() {
  if (!/^[a-z0-9-]{3,40}$/.test(new URLSearchParams(location.search).get('circle') || '')) return;
  try { if (JSON.parse(localStorage.getItem('garden-profile-v1'))?.pub) return; } catch {}
  const src = new URL('../../../ui/garden-profile.js', import.meta.url).href;
  if (!window.GardenProfile) await new Promise((done, no) => {
    const there = document.querySelector(`script[src="${src}"]`), s = there || Object.assign(document.createElement('script'), { src });
    s.addEventListener('load', done); s.addEventListener('error', no);
    if (!there) document.head.append(s);
  });
  if (!window.GardenProfile.joined()) window.GardenProfile.openJoin({ title: 'A friend invited you', sub: 'Tell us your name, and walk the Garden together.', submitText: 'Walk together' });
}
/** Settles once the question is on the page (or there was nothing to ask). It doesn't wait for the answer. */
export const asked = welcome().catch((e) => console.warn('[together]', e));
