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
/** Hints the next page and optional full-size arrival image only at the threshold. */
export function warm(href, picture) {
  if (navigator.connection?.saveData || document.hidden) return;
  const page = new URL(href, location.href);
  if (page.origin!==location.origin || warmed.has(page.pathname)) return;
  warmed.add(page.pathname);
  // One exact-URL hint, without also fetching the same HTML a second time.
  const link = document.createElement('link');
  link.rel='prefetch'; link.as='document'; link.href=page.href;
  document.head.append(link);
  if(picture) {const img=new Image(); img.fetchPriority='low';img.src=picture;}
}
