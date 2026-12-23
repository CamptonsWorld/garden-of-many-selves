import { WebGLRenderer } from '../../vendor/three/three.module.js';

// Doorway arrivals normally hide everything but a progress bar. When a
// renderer is unavailable, keep the corresponding painted room reachable.
export function roomRenderer(options, painted, label = 'Open the Painted Garden') {
  const { canvas } = options;
  const veil = document.getElementById('loading');
  const makeLink = () => {
    const link = document.createElement('a');
    link.href = painted;
    link.className = 'gbtn';
    link.textContent = label;
    return link;
  };
  let renderer;
  try {
    renderer = new WebGLRenderer(options);
  } catch (error) {
    document.documentElement.classList.remove('arriving');
    veil.classList.add('painted-way');
    const line = veil.querySelector('#loading-line');
    line.textContent = 'This browser couldn’t start 3D. You can still visit in the Painted Garden.';
    const link = makeLink();
    veil.querySelector('.veil-bar').replaceWith(link);
    veil.querySelector('.veil-inner > a:not(:first-of-type)')?.remove();
    link.focus({ preventScroll: true });
    throw error;
  }
  // The original loading veil can be gone by the time the GPU is lost.
  let recovery;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (recovery) return;
    recovery = document.createElement('dialog');
    recovery.className = 'plaque restore-3d';
    recovery.setAttribute('aria-label', '3D paused');
    const message = document.createElement('p');
    message.textContent = 'The 3D view paused. You can wait for it to return or continue in the Painted Garden.';
    const retry = document.createElement('button');
    retry.textContent = 'Reload 3D';
    retry.className = 'gbtn quiet';
    retry.onclick = () => location.reload();
    recovery.append(message, makeLink(), retry);
    document.body.append(recovery);
    recovery.showModal();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    recovery?.close();
    recovery?.remove();
    recovery = null;
  });
  return renderer;
}
