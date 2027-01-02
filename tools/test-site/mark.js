// Put on every page of the team's test copy (tools/test-site/), so nobody takes it for the Garden. Never on the live site.
(() => {
  if (window.top !== window) return;
  const tag = () => {
    if (!document.title.startsWith('TEST')) document.title = `TEST · ${document.title}`;
    if (document.getElementById('garden-test-mark')) return;
    const t = document.createElement('div');
    t.id = 'garden-test-mark'; t.textContent = 'Test site'; t.setAttribute('role', 'note');
    // (touches go straight through it, so it can't cover a button)
    Object.assign(t.style, { position: 'fixed', top: 'env(safe-area-inset-top, 0px)', left: '50%', transform: 'translateX(-50%)', zIndex: '2147483647', pointerEvents: 'none', background: '#b3261e', color: '#fff', font: '600 11px/1 system-ui, sans-serif', letterSpacing: '.04em', padding: '4px 10px 5px', borderRadius: '0 0 8px 8px', opacity: '.92' });
    document.documentElement.append(t);
  };
  tag();
  new MutationObserver(tag).observe(document.head, { childList: true, subtree: true, characterData: true });
})();
