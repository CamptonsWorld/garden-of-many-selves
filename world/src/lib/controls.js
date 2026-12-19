// Brings in the Garden's shared controls (ui/garden-controls.js and .css) for a 3D page, once, and hands back
// window.GardenControls. Resolves null if they can't be had, so a page carries on with its keys and mouse alone.
let coming = null;
export function gardenControls() {
  if (window.GardenControls) return Promise.resolve(window.GardenControls);
  if (coming) return coming;
  const base = new URL('../../../ui/', import.meta.url);
  if (!document.querySelector('link[data-garden-controls]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('garden-controls.css', base).href;
    css.dataset.gardenControls = '';
    document.head.append(css);
  }
  coming = new Promise((done) => {
    const js = document.createElement('script');
    js.src = new URL('garden-controls.js', base).href;
    js.onload = () => done(window.GardenControls ?? null);
    js.onerror = () => done(null);
    document.head.append(js);
  });
  return coming;
}
