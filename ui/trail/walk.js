import { garden } from './garden.js';
export async function create(stops) {
  const $ = (id) => document.getElementById(id);
  const view = garden($('stage'), $('walker'), $('pet'));
  await view.choose();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0,
    f = 0,
    auto = false,
    ready = false,
    frame,
    last,
    version = 0;
  let previous;
  function label() {
    $('distance').value = Math.round(f * 100);
    const state = [ready, auto, f >= 1, index, calm.matches].join();
    if (previous === state) return;
    previous = state;
    $('stride').textContent = f >= 1 ? 'Continue' : auto ? 'Pause' : calm.matches ? 'Step' : 'Walk';
    $('notice').textContent = !ready
      ? 'Lighting the path…'
      : f >= 1
        ? 'You’ve reached ' + stops[index].name
        : calm.matches
          ? 'Use Step or the slider to move along the path.'
          : 'Walk at your own pace or drag the slider.';
  }
  function move(n) {
    f = Math.min(1, Math.max(0, n));
    if (f === 1) auto = false;
    label();
  }
  async function go(i) {
    const id = ++version;
    index = (i + stops.length) % stops.length;
    const p = stops[index];
    auto = ready = false;
    move(0);
    $('goal').textContent = index + 1 + ' / 13 · ' + p.name;
    $('enter').textContent = p.id === 'cove' ? 'Enter the Cove' : 'Enter space';
    $('enter').href = p.world || p.url;
    $('stride').disabled = true;
    try {
      await view.destination(p);
      if (id !== version) return;
      ready = true;
      $('stride').disabled = false;
      label();
    } catch {
      if (id === version) $('notice').textContent = 'The view could not load. Try the next path.';
    }
  }
  function draw(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (calm.matches && auto) {
      auto = false;
      label();
    }
    if (auto && !calm.matches) move(f + (dt * 1.42) / 11.4);
    if (ready) view.render(f, calm.matches ? 0 : dt, auto, !$('company').hidden);
    frame = requestAnimationFrame(draw);
  }
  $('walker').onchange = async () => {
    try {
      await view.choose();
      previous = null;
      label();
    } catch {
      $('notice').textContent = 'That figure could not load. Try another.';
    }
  };
  function company(show) {
    auto = false;
    label();
    $('company').hidden = !show;
    if (show) $('walker').focus();
    else $('party').focus();
  }
  $('party').onclick = () => company($('company').hidden);
  $('done').onclick = () => company(false);
  $('distance').oninput = (e) => {
    auto = false;
    move(+e.target.value / 100);
  };
  $('stride').onclick = () => {
    if (f === 1) return go(index + 1);
    if (calm.matches) return move(f + 0.2);
    auto = !auto;
    label();
  };
  $('back').onclick = () => go(index - 1);
  $('ahead').onclick = () => go(index + 1);
  $('journey').onkeydown = (e) => {
    if (!ready || !$('company').hidden || e.target === $('distance')) return;
    if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) {
      e.preventDefault();
      auto = false;
      move(f + (['w', 'ArrowUp'].includes(e.key) ? 0.04 : -0.04));
    }
  };
  return {
    start(i) {
      $('company').hidden = true;
      view.resize();
      go(i);
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    stop() {
      cancelAnimationFrame(frame);
      version++;
      return index;
    },
  };
}
