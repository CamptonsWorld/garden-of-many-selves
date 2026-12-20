const roots = document.querySelectorAll('[data-garden-model]');
let disposeOpen = null;
for (const root of roots) {
  const button = root.querySelector('[data-model-toggle]');
  const panel = root.querySelector('[data-model-panel]');
  const surface = root.querySelector('[data-model-surface]');
  const status = root.querySelector('[data-model-status]');
  const controls = root.querySelector('[data-model-controls]');
  const label = button.textContent;
  let stop = null;
  let currentOpen = null;
  function close() {
    currentOpen = null;
    stop?.();
    stop = null;
    panel.hidden = true;
    controls.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.textContent = label;
    if (disposeOpen === close) disposeOpen = null;
  }
  button.addEventListener('click', async () => {
    if (!panel.hidden) return close();
    disposeOpen?.();
    disposeOpen = close;
    const open = currentOpen = Symbol();
    button.setAttribute('aria-expanded', 'true');
    button.textContent = 'Close 3D view';
    panel.hidden = false;
    status.textContent = 'Loading 3D view…';
    let T, GLTFLoader;
    try {
      [T, { GLTFLoader }] = await Promise.all([
        import('../world/vendor/three/three.module.js'),
        import('../world/vendor/three/addons/loaders/GLTFLoader.js'),
      ]);
    } catch {
      if (currentOpen === open) status.textContent = 'This 3D view couldn’t load. You can keep exploring without it.';
      return;
    }
    if (currentOpen !== open) return;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
    } catch (err) {
      status.textContent = '3D isn’t available on this device. You can keep exploring without it.';
      return;
    }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 0.05, 50);
    const key = new T.DirectionalLight(0xffedd1, 2.15);
    key.position.set(3, 4, 5);
    const rim = new T.DirectionalLight(0xe1cdff, 1.6);
    rim.position.set(-3, 2, -4);
    scene.add(new T.HemisphereLight(0xfff6e7, 0x7b8e77, 2.15), key, rim);
    const model = new T.Group();
    scene.add(model);
    let angle = Number(root.dataset.modelAngle || 0);
    const originAngle = angle;
    let modelReady = false, active = true;
    function draw() {
      if (!active) return;
      const w = Math.max(surface.clientWidth, 1), h = Math.max(surface.clientHeight, 1);
      camera.aspect = w / h;
      const d = Math.max(4.5, 5 / Math.max(1, Math.min(camera.aspect, 1.4)));
      camera.position.set(d * Math.sin(angle), 0.55, d * Math.cos(angle));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    }
    renderer.domElement.setAttribute('aria-hidden', 'true');
    surface.append(renderer.domElement);
    const resize = new ResizeObserver(draw);
    resize.observe(surface);
    const press = (e) => {
      const action = e.target.closest('button')?.dataset.action;
      if (!action || !modelReady) return;
      angle = action === 'reset' ? originAngle : angle + (action === 'left' ? -.45 : .45);
      draw();
    };
    controls.addEventListener('click', press);
    function free(obj) {
      const textures = new Set(), geometries = new Set(), mats = new Set();
      obj.traverse(n => {
        if (n.geometry) geometries.add(n.geometry);
        for (const m of (Array.isArray(n.material) ? n.material : [n.material]).filter(Boolean)) {
          mats.add(m);
          for (const t of Object.values(m)) if (t?.isTexture) textures.add(t);
        }
      });
      for (const x of geometries) x.dispose();
      for (const x of mats) x.dispose();
      for (const x of textures) { x.image?.close?.(); x.dispose(); }
    }
    const abort = new AbortController();
    stop = () => {
      active = false;
      abort.abort();
      resize.disconnect();
      controls.removeEventListener('click', press);
      free(model);
      surface.replaceChildren();
      renderer.dispose();
      renderer.forceContextLoss();
    };
    const modelUrl = new URL(root.dataset.gardenModel, location.href);
    if (modelUrl.origin !== location.origin) {
      status.textContent = 'This view is unavailable.';
      stop();
      stop = null;
      return;
    }
    fetch(modelUrl, {signal: abort.signal, credentials:'same-origin'})
      .then(r => { if (!r.ok) throw new Error('Model unavailable'); return r.arrayBuffer(); })
      .then(async bytes => {
        if (!active) return;
        const asset = await new GLTFLoader().parseAsync(bytes, new URL('.',modelUrl).href);
        if (!active) { free(asset.scene); return; }
        const box = new T.Box3().setFromObject(asset.scene);
        const center = box.getCenter(new T.Vector3());
        const span = Math.max(...box.getSize(new T.Vector3()).toArray());
        if (!Number.isFinite(span) || span <= 0) { free(asset.scene); throw new Error('Empty model'); }
        asset.scene.position.sub(center);
        model.scale.setScalar(1.92 / span);
        model.add(asset.scene);
        modelReady = true;
        controls.hidden = false;
        status.textContent = '3D view ready. Use the buttons to turn the model.';
        draw();
      })
      .catch(e => {
        if (active && e.name !== 'AbortError') {
          status.textContent = 'This model couldn’t load. You can keep exploring without it.';
          stop();
          stop = null;
        }
      });
  });
}
