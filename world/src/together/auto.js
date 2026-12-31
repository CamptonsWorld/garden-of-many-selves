// One line joins a 3D page to walking together, without touching its own scripts:
//   <script type="module" src="./src/together/auto.js"></script>
// It waits for the page's scene (window.__place for the places, window.__tg for the Tree of Self) and adds the Together
// button. Nothing is sent anywhere until the visitor switches Walk together on, or opens a friend's invitation (?circle=).
// Someone new who was invited is asked their name here, while the place is still loading.
const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
const started = performance.now();

function nameOfPage() {
  const t = document.querySelector('.hud-title span');
  const small = t?.querySelector('small')?.textContent || '';
  return (t?.textContent || document.title.split('·')[0]).replace(small, '').trim();
}

async function look() {
  const place = window.__place, tg = window.__tg;
  if (place?.scene && place.camera) {
    const { attachPlace } = await import('./attach.js');
    return attachPlace(place, place.def || { id: page, name: nameOfPage() });
  }
  if (tg?.ready && tg.scene) {
    const { attachValley } = await import('./attach.js');
    return attachValley(tg);
  }
  if (performance.now() - started < 180000) setTimeout(look, 400);
}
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
// (the name first, so the profile's script is on the page before the place asks for it)
welcome().catch((e) => console.warn('[together]', e)).then(look).catch((e) => console.warn('[together]', e));
