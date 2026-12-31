// One line joins a 3D page to walking together, without touching its own scripts:
//   <script type="module" src="./src/together/auto.js"></script>
// It waits for the page's scene (window.__place for the places, window.__tg for the Tree of Self) and adds the Together
// button. Nothing is sent anywhere until the visitor switches Walk together on, or opens a friend's invitation (?circle=).
// Someone new who was invited is asked their name (welcome.js) while the place is still loading.
import { asked } from './welcome.js'; // (the name first, so the profile's script is there before the place needs it)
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
asked.then(look).catch((e) => console.warn('[together]', e));
