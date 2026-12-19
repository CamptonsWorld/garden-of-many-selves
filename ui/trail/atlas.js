import { stops } from './places.js';
const $ = (id) => document.getElementById(id);
const wrap = (n) => (n + stops.length) % stops.length;
const number = (i) => String(i + 1).padStart(2, '0');
const jump = (i) => (location.hash = stops[wrap(i)].id);
let current = 0,
  layer = false;
function button(container, text, action) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = action;
  container.append(b);
  return b;
}
$('thread').setAttribute('d', 'M' + stops.map((p) => p.x * 1.5 + ' ' + p.y).join(' L') + ' Z');
const markers = [],
  entries = [];
for (const [i, p] of stops.entries()) {
  const b = button($('pins'), i + 1, () => jump(i));
  b.style.left = p.x + '%';
  b.style.top = p.y + '%';
  b.setAttribute('aria-label', p.name);
  const label = document.createElement('span');
  label.textContent = p.short;
  b.append(label);
  markers.push(b);
  entries.push(
    button($('directory'), number(i) + '  ' + p.name, () => {
      jump(i);
      $('island').scrollIntoView();
    }),
  );
  if (!p.inside.length) continue;
  const row = document.createElement('section');
  row.dataset.parent = p.id;
  const parent = button(row, p.name, () => jump(i));
  parent.style.backgroundImage = 'linear-gradient(#05150e47,#071b12dc),url(' + p.stages[2] + ')';
  const children = document.createElement('div');
  p.inside.forEach(([title], j) =>
    button(children, title, () => {
      history.pushState(null, '', '#' + p.id);
      display();
      $('clues').children[j].focus();
    }),
  );
  row.append(children);
  $('branches').append(row);
}
function display() {
  current = Math.max(
    0,
    stops.findIndex((p) => p.id === location.hash.slice(1)),
  );
  const p = stops[current];
  for (const list of [markers, entries])
    list.forEach((b, i) => b.setAttribute('aria-pressed', String(i === current)));
  for (const row of $('branches').children) row.classList.toggle('chosen', row.dataset.parent === p.id);
  $('name').textContent = p.name;
  $('counter').textContent = 'Space ' + number(current) + ' / 13';
  $('detail').textContent = p.text;
  $('stills').replaceChildren();
  for (const [n, src] of p.stages.entries()) {
    const b = button($('stills'), ['Above', 'Approach', 'Inside', 'Trail'][n], () => {
      $('view').src = src;
      $('view').alt = p.name + ' · ' + b.textContent;
      for (const item of $('stills').children) item.setAttribute('aria-pressed', String(item === b));
    });
    if (p.id === 'cove') b.textContent = ['Coast', 'Shore path', 'Island'][n];
  }
  $('stills').children[p.id === 'cove' ? 1 : 3].click();
  $('visit').hidden = !p.world;
  $('visit').href = p.url;
  $('clues').replaceChildren();
  for (const [title, hint, href] of p.inside) {
    const a = document.createElement('a');
    a.href = href || p.url;
    const strong = document.createElement('strong');
    strong.textContent = title + ' ↗';
    a.append(strong, document.createTextNode(hint));
    $('clues').append(a);
  }
  if (!p.inside.length)
    $('clues').textContent = p.world ? '' : 'Shoreline study · Community features are still being designed.';
  if (layer && !p.inside.length) toggle(false);
}
function toggle(inside) {
  layer = inside;
  $('land').setAttribute('aria-pressed', String(!layer));
  $('within').setAttribute('aria-pressed', String(layer));
  $('surface').hidden = layer;
  $('doors').hidden = !layer;
  if (layer && !stops[current].inside.length) jump(0);
}
$('land').onclick = () => toggle(false);
$('within').onclick = () => toggle(true);
$('prev').onclick = () => jump(current - 1);
$('next').onclick = () => jump(current + 1);
addEventListener('hashchange', () => {
  if (location.hash.slice(1) !== stops[current].id) display();
});
display();
let slide;
function show(i, selected = false) {
  slide = wrap(i);
  const p = stops[slide];
  $('frame').src = selected ? $('view').src : 'art/trail/' + p.id + '.webp';
  $('frame').alt = selected ? $('view').alt : p.name + ' · Trail';
  $('caption').textContent = number(slide) + ' / 13 · ' + p.name;
}
$('enlarge').onclick = () => {
  show(current, true);
  $('gallery').showModal();
};
$('closeGallery').onclick = () => $('gallery').close();
$('earlier').onclick = () => show(slide - 1);
$('later').onclick = () => show(slide + 1);
$('gallery').onkeydown = (e) => {
  if (e.key === 'ArrowRight') show(slide + 1);
  if (e.key === 'ArrowLeft') show(slide - 1);
};
let engine, loading;
$('walk').onclick = async () => {
  const dialog = $('journey');
  dialog.showModal();
  $('goal').textContent = stops[current].name;
  $('exit').onclick = () => dialog.close();
  try {
    loading ??= import('./walk.js').then((m) => m.create(stops));
    engine = await loading;
    if (dialog.open && !dialog.dataset.running) {
      dialog.dataset.running = 'yes';
      engine.start(current);
    }
  } catch (err) {
    console.error(err);
    $('notice').textContent = '3D is unavailable. Return to the map for the painted views.';
    $('stage').style.backgroundImage = 'url(' + stops[current].stages[1] + ')';
    $('party').hidden = true;
    for (const b of dialog.querySelectorAll('.controls button,.controls input,#enter')) b.hidden = true;
  }
};
$('journey').onclose = () => {
  if (engine && $('journey').dataset.running) {
    delete $('journey').dataset.running;
    jump(engine.stop());
  }
};
