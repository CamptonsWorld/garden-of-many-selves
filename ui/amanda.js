(() => {
  const host = document.getElementById('amanda-portrait');
  const guide = document.getElementById('amanda-guide');
  const open = () => {
    if (guide.open) return;
    host.focus({preventScroll:true});
    guide.showModal();
    guide.scrollTop = 0;
  };
  host.addEventListener('click', open);
  guide.querySelector('button').addEventListener('click', () => guide.close());
  guide.addEventListener('click', event => {
    if (event.target !== guide) return;
    const box = guide.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) guide.close();
  });
  guide.addEventListener('close', () => {
    if (location.hash === '#ask-amanda') history.replaceState(history.state, '', location.pathname + location.search);
  });
  for (const link of guide.querySelectorAll('.amanda-go')) {
    link.addEventListener('click', event => {
      event.preventDefault();
      const section = document.querySelector(link.hash);
      guide.close();
      if (section.tagName === 'DETAILS') section.open = true;
      const target = section.querySelector('summary, h2');
      target.tabIndex = target.tagName === 'SUMMARY' ? 0 : -1;
      target.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    });
  }
  function visit() {
    if (location.hash === '#ask-amanda') open();
  }
  window.addEventListener('hashchange', visit);
  visit();
})();
