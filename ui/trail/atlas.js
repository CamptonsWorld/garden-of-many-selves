import { stops } from './places.js?v=paths2';
const $ = (id) => document.getElementById(id);
const wrap = (n) => (n + stops.length) % stops.length;
const number = (i) => String(i + 1).padStart(2, '0');
const jump = (i) => (location.hash = stops[wrap(i)].id);
let current = 0;
function button(container, text, action) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = action;
  container.append(b);
  return b;
}
const markers = [],
  entries = [];
for (const [i, p] of stops.entries()) {
  const b = button($('pins'), i + 1, () => jump(i));
  b.dataset.place = p.id;
  b.style.left = p.x + '%';
  b.style.top = p.y + '%';
  b.setAttribute('aria-label', (i+1)+" "+p.short+(p.name===p.short?"":" · "+p.name));
  const label = document.createElement('span');
  label.textContent = p.short;
  b.append(' ',label);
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
  const parent = button(row, p.name, () => {
    toggle(false);
    jump(i);
    $('island').scrollIntoView();
    markers[i].focus({ preventScroll: true });
  });
  parent.setAttribute('aria-label', 'Show ' + p.name + ' on the island map');
  parent.style.backgroundImage = 'linear-gradient(#05150e50,#071b12ad 50%,#071b12af),url(' + p.stages[2] + ')';
  const children = document.createElement('div');
  for (const [title, , href] of p.inside) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = title;
    children.append(link);
  }
  row.append(children);
  $('branches').append(row);
}
function trace() {
  const width=$('surface').clientWidth;
  if (!width) return;
  // Use the coastal coordinates. Keep the fire east of Moon, even on narrow screens.
  const moon=stops.find(p=>p.id==='moon');
  const position=p=>{
    let x=p.x;
    if(p.id==='campfire') x=Math.min(100-15*100/width,Math.max(x,moon.x+30*100/width));
    return {x:x*1.5,y:p.y};
  };
  for(const [i,p] of stops.entries()){
    markers[i].style.left=(position(p).x/1.5)+'%';
    markers[i].classList.toggle('quest-next',i===wrap(current+1));
  }
  $('thread').setAttribute('d',window.GardenTrail.path(stops[current].id,
    id=>position(stops.find(p=>p.id===id)),(x,y)=>({x:x*1.5,y})));
}
new ResizeObserver(trace).observe($('surface'));
function display() {
  if(location.hash==='#atlas'){location.replace('atlas.html?from=map');return;}
  current = Math.max(0,stops.findIndex(p=>p.id===location.hash.slice(1)));
  trace();
  const p = stops[current];
  for (const link of document.querySelectorAll('.shore-links a[href^="campfire.html"]')) {
    link.href = 'campfire.html?from=trail-' + p.id;
  }
  for (const list of [markers, entries])
    list.forEach((b, i) => b.setAttribute('aria-pressed', String(i === current)));
  for (const row of $('branches').children) row.classList.toggle('chosen', row.dataset.parent === p.id);
  $('name').textContent = p.name;
  $('counter').textContent = 'Space ' + number(current) + ' / ' + stops.length;
  $('detail').textContent = p.text;
  $('next').setAttribute('aria-label','Follow the light to '+stops[wrap(current+1)].name);
  $('next').title=stops[wrap(current+1)].name;
  $('stills').replaceChildren();
  for (const [n, src] of p.stages.entries()) {
    const b = button($('stills'), ['Above', 'Approach', 'Inside', 'Trail'][n], () => {
      $('view').src = src;
      $('view').alt = p.name + ' · ' + b.textContent;
      for (const item of $('stills').children) item.setAttribute('aria-pressed', String(item === b));
    });

  }
  $('stills').children[['cove','campfire'].includes(p.id) ? 2 : 3].click();
  $('visit').textContent = p.id === 'cove' ? 'Enter the Cove' : 'Enter';
  $('visit').href = p.url;
  $('clues').replaceChildren();
  for (const [title, hint, href] of p.inside) {
    const a = document.createElement('a');
    a.href = href || p.url;
    const strong = document.createElement('strong');
    strong.textContent = title;
    a.append(strong, document.createTextNode(hint));
    $('clues').append(a);
  }
}
function toggle(inside) {
  $('land').setAttribute('aria-pressed', String(!inside));
  $('within').setAttribute('aria-pressed', String(inside));
  $('surface').hidden = inside;
  $('doors').hidden = !inside;
  $('island').classList.toggle('inside', inside);
  // Browser Back from a side path should reopen the same list.
  const url = new URL(location.href);
  if (inside) url.searchParams.set('view', 'inside');
  else url.searchParams.delete('view');
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
$('land').onclick = () => toggle(false);
$('within').onclick = () => toggle(true);
$('prev').onclick = () => jump(current - 1);
$('next').onclick = () => jump(current + 1);
addEventListener('hashchange', () => {
  if (location.hash.slice(1) !== stops[current].id) display();
});
display();
if (new URLSearchParams(location.search).get('view') === 'inside') toggle(true);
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
    console.warn('Using the painted route.', err);

    $('stage').style.backgroundImage = 'url(' + stops[current].stages[1] + ')';
    $('party').hidden = true;
    for (const b of dialog.querySelectorAll('.controls button,.controls input')) b.hidden = true;
    $('enter').hidden = false;
    $('enter').textContent = stops[current].id === 'cove' ? 'Enter the Cove' : 'Open the painted room';
    $('enter').href = stops[current].url;
    $('notice').textContent = 'This device can show the painted Garden.';
  }
};
$('journey').onclose = () => {
  if (engine && $('journey').dataset.running) {
    delete $('journey').dataset.running;
    jump(engine.stop());
  }
};
