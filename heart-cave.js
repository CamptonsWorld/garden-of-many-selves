'use strict';
(() => {
  const from = new URLSearchParams(location.search).get('from');
  const walk = document.getElementById('walk-cave');
  const home = new Map([['cove-3d', 'cove'], ['water-3d', 'water'], ['trail', 'trail']]).get(from) || 'painting';
  if (home === 'trail') {
    const back = document.querySelector('header a');
    back.href = 'trail.html?view=inside#water';
    back.innerHTML = '<i class="i-back" aria-hidden="true"></i> Healing Waters on the trail';
  } else if (home === 'water') {
    for (const link of document.querySelectorAll('a[href="map.html#room-water"]')) link.href = 'world/water.html';
  } else if (home === 'cove') {
    const back = document.querySelector('header a');
    back.href = 'world/cove.html?walk&via=cave';
    back.innerHTML = '<i class="i-back" aria-hidden="true"></i> Back to the Cove Community';
  }
  function setWalk(id = '') {
    walk.href = 'world/cave.html?via=' + home + (id ? '#' + id : '');
  }
  setWalk();
  const objects = new Map([...document.querySelectorAll('[data-reflection]')].map(node => [node.id, node]));
  const hearts = [...document.querySelectorAll('[data-heart]')];
  function choose(id, focus) {
    const target = objects.get(id);
    if (!target) return;
    setWalk(id);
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
      setWalk();
      for (const link of hearts) link.removeAttribute('aria-current');
    }
  });
  function fromHash() {
    if (objects.has(location.hash.slice(1))) choose(location.hash.slice(1), false);
  }
  addEventListener('hashchange', fromHash);
  fromHash();
})();
