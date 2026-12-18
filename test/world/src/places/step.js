// Stepping through a doorway, from the hall to a place or from the meadow into the Tree: the next place's own picture
// comes up over this one, and the next place opens under the same picture (see arrive.js).

/** @param href where the door leads  @param pictures what to show on the way, best first (a later one stands in if an earlier is missing) */
export function stepThrough(href, pictures = []) {
  const veil = document.createElement('div');
  veil.id = 'step';
  veil.style.backgroundImage = pictures.map((p) => `url("${p}")`).join(', ');
  document.body.append(veil);
  requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('on')));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('calm');
  setTimeout(() => { location.href = href; }, still ? 60 : 560);
  // (come back with the browser's Back button: the veil is gone again)
  addEventListener('pageshow', (e) => { if (e.persisted) veil.remove(); }, { once: true });
}

const warmed = new Set();
/** Fetches a page, its scripts and its picture ahead of the step, so the step itself is quick. */
export function warm(href, picture) {
  const page = new URL(href, location.href);
  if (warmed.has(page.pathname)) return;
  warmed.add(page.pathname);
  const hint = (url, as) => document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: url, as }));
  hint(page.href, 'document');
  if (picture) new Image().src = picture;
  fetch(page.pathname).then((r) => (r.ok ? r.text() : '')).then((t) => { for (const m of t.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)) hint(new URL(m[1], page).href, 'script'); }).catch(() => {});
}
