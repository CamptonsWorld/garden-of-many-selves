// Coming in through a doorway (?via=...): the veil is this place's own picture, the same one the doorway showed, so the
// step from one place to the next is a picture giving way to the same view, alive. It runs before anything is drawn.
(() => {
  const here = document.currentScript?.dataset.place;
  if (!here || !new URLSearchParams(location.search).get('via')) return;
  const root = document.documentElement;
  root.classList.add('arriving');
  root.style.setProperty('--vista', `url("./places/vistas/${here}.webp")`);
})();
