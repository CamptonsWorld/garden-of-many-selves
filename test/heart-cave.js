'use strict';
(() => {
  if(new URLSearchParams(location.search).get('from')==='water-3d'){for(const link of document.querySelectorAll('a[href="map.html#room-water"]'))link.href='world/water.html';}
  const objects = new Map([...document.querySelectorAll('[data-reflection]')].map(node => [node.id, node]));
  const hearts = [...document.querySelectorAll('[data-heart]')];
  function choose(id, focus) {
    const target = objects.get(id);
    if (!target) return;
    for (const node of objects.values()) node.open = node === target;
    for (const link of hearts) {
      if (link.hash.slice(1) === id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (focus) target.querySelector('summary').focus({preventScroll:true});
  }
  for (const link of hearts) link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    choose(link.hash.slice(1), true);
    objects.get(link.hash.slice(1)).scrollIntoView({block:'nearest'});
  });
  for (const node of objects.values()) node.addEventListener('toggle', () => {
    if (node.open) choose(node.id, false);
    else if (![...objects.values()].some(item => item.open)) {
      for (const link of hearts) link.removeAttribute('aria-current');
    }
  });
  function fromHash() {
    if (objects.has(location.hash.slice(1))) choose(location.hash.slice(1), false);
  }
  addEventListener('hashchange', fromHash);
  fromHash();
})();
