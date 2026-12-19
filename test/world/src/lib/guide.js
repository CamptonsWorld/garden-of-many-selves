// Brings in the corner guide (ui/garden-guide.js and .css) for a 3D page, once, and lights its lantern: what today
// holds, the satchel, the character, and everything kept, with the text file for a person's own AI.
// Resolves to window.GardenGuide, or null if it can't be had (the page carries on without it).
let coming = null;
export function gardenGuide(place = '') {
  if (new URLSearchParams(location.search).has('shot')) return Promise.resolve(null); // a picture of the place alone
  if (!coming) {
    const base = new URL('../../../ui/', import.meta.url);
    document.body.classList.add('gg-wait');
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('garden-guide.css', base).href }));
    coming = new Promise((done) => {
      const js = document.createElement('script');
      js.src = new URL('garden-guide.js', base).href;
      js.onload = () => done(window.GardenGuide ?? null);
      js.onerror = () => done(null);
      document.head.append(js);
    });
  }
  return coming.then((g) => { g?.mount({ place }); return g; });
}
