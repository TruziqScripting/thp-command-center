/* Native-app feel: no pinch / double-tap zoom, no text selection or callouts on UI (editors keep them),
   no image/link dragging, no long-press context menus on UI, standalone detection. */
'use strict';
(() => {
  const editable = t => !!(t && t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .allow-select'));
  // iOS Safari pinch zoom (ignores user-scalable=no since iOS 10)
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
  // multi-touch zoom on other browsers
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (typeof e.scale === 'number' && e.scale !== 1)) e.preventDefault(); }, { passive: false });
  // double-tap zoom fallback (touch-action: manipulation covers modern browsers)
  let lastTap = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 300 && e.changedTouches.length === 1 && !editable(e.target) && !e.target.closest('a, button, label, summary, [data-act], [data-nact]')) e.preventDefault();
    lastTap = now;
  }, { passive: false });
  // ctrl/⌘ + wheel / keys zoom (desktop PWA window)
  document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); });
  // long-press menus & dragging on UI
  document.addEventListener('contextmenu', e => { if (!editable(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (!editable(e.target)) e.preventDefault(); });
  document.addEventListener('selectstart', e => { if (!editable(e.target)) e.preventDefault(); });
  // standalone flag for CSS
  const sa = () => document.documentElement.classList.toggle('standalone', !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)));
  sa(); try { matchMedia('(display-mode: standalone)').addEventListener('change', sa); } catch (e) {}
})();
