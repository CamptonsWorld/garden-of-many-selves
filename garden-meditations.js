(() => {
  'use strict';
  const list = document.getElementById('garden-meditations');
  const player = document.getElementById('meditation-player');
  const audio = document.getElementById('audio');
  const videos = [
    {title: 'The Beginning', id: '9KKaHld8HfI', duration: '13:41'},
    {title: 'Planting Seeds', id: 'E6YDO9QvblY', duration: '16:37', external: true}
  ];
  function clear() {
    player.replaceChildren();
    list.querySelectorAll('button').forEach(button => button.setAttribute('aria-expanded', 'false'));
  }
  for (const {title, id, duration, external} of videos) {
    if (external) {
      const link = document.createElement('a');
      link.href = 'https://www.youtube.com/watch?v=' + id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Watch ' + title + ' on YouTube · ' + duration + ' ';
      link.append(Object.assign(document.createElement('i'), { className: 'i-out' }));
      link.onclick = () => { clear(); audio.pause(); };
      list.append(link);
      continue;
    }
    const load = document.createElement('button');
    load.type = 'button';
    load.className = 'secondary';
    load.textContent = 'Load ' + title + ' · ' + duration;
    load.setAttribute('aria-controls', player.id);
    load.setAttribute('aria-expanded', 'false');
    load.onclick = () => {
      const wasOpen = load.getAttribute('aria-expanded') === 'true';
      clear();
      if (wasOpen) return;
      audio.pause();
      load.setAttribute('aria-expanded', 'true');
      const frame = document.createElement('iframe');
      frame.title = title + ' · Guided meditation by Dani Downloads';
      frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=0&playsinline=1';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allow = 'encrypted-media; fullscreen';
      frame.allowFullscreen = true;
      frame.style.cssText = 'display:block;width:100%;aspect-ratio:16/9;height:auto;border:0;border-radius:12px;margin:1rem 0';
      const close = document.createElement('button');
      close.className = 'secondary';
      close.type = 'button';
      close.textContent = 'Close video';
      close.onclick = () => {clear(); load.focus();};
      const link = document.createElement('a');
      link.href = 'https://www.youtube.com/watch?v=' + id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Watch on YouTube ';
      link.append(Object.assign(document.createElement('i'), { className: 'i-out' }));
      player.append(frame, close, ' ', link);
      frame.focus();
    };
    list.append(load);
  }
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.addEventListener('click', clear);
  }
  audio.addEventListener('play', clear);
  window.addEventListener('hashchange', clear);
  window.addEventListener('pagehide', clear);
})();
