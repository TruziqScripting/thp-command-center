/* THP shared in-app dialogs (no native confirm/alert/prompt) + toasts.
   THP.ui.confirm({title, message, confirm, cancel, danger}) → Promise<boolean>
   THP.ui.alert({title, message}) → Promise<void>
   THP.ui.prompt({title, message, value, placeholder, type, confirm}) → Promise<string|null>
   THP.ui.toast(text, {type: 'ok'|'err'|'info', ms}) */
'use strict';
(() => {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const queue = []; let busy = false;
  function open(o) { return new Promise(res => { queue.push({ o, res }); next(); }); }
  function next() {
    if (busy || !queue.length) return; busy = true;
    const { o, res } = queue.shift(), prev = document.activeElement;
    const cancelVal = o.kind === 'confirm' ? false : o.kind === 'prompt' ? null : undefined;
    const root = document.createElement('dialog'); root.className = 'ui-dlg thp-dlg'; root.setAttribute('role', o.kind === 'alert' ? 'alertdialog' : 'dialog'); root.setAttribute('aria-modal', 'true');
    root.innerHTML = `<div class="ui-bd" data-ui="cancel"></div><form class="ui-sheet" novalidate>
      ${o.title ? `<h3 class="ui-t" id="uiT">${E(o.title)}</h3>` : ''}${o.message ? `<p class="ui-m">${E(o.message)}</p>` : ''}
      ${o.kind === 'prompt' ? `<input class="ui-in" name="v" type="${E(o.type || 'text')}" value="${E(o.value || '')}" placeholder="${E(o.placeholder || '')}" autocomplete="off" aria-label="${E(o.title || o.placeholder || 'Waarde')}">` : ''}
      <div class="ui-btns">${o.kind === 'alert' ? '' : `<button type="button" class="ui-b no" data-ui="cancel">${E(o.cancel || 'Annuleren')}</button>`}
      <button type="submit" class="ui-b ui-ok ok${o.danger ? ' danger' : ''}">${E(o.confirm || (o.kind === 'alert' ? 'OK' : o.danger ? 'Verwijderen' : 'OK'))}</button></div></form>`;
    if (o.title) root.setAttribute('aria-labelledby', 'uiT');
    document.body.appendChild(root); try { root.showModal(); } catch (e) { root.setAttribute('open', ''); }
    root.addEventListener('cancel', e => { e.preventDefault(); done(cancelVal); });
    const form = root.querySelector('form'), inp = root.querySelector('.ui-in');
    let closed = false;
    const done = val => {
      if (closed) return; closed = true; root.classList.remove('open'); root.classList.add('out'); document.removeEventListener('keydown', key, true);
      setTimeout(() => { try { root.close(); } catch (e) {} root.remove(); busy = false; try { prev && prev.focus && prev.focus({ preventScroll: true }); } catch (e) {} next(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160);
      res(val);
    };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(cancelVal); }
      else if (e.key === 'Tab') { const f = [...root.querySelectorAll('button,input')]; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    };
    document.addEventListener('keydown', key, true);
    root.addEventListener('click', e => { if (e.target.closest('[data-ui="cancel"]')) { e.preventDefault(); done(cancelVal); } });
    form.addEventListener('submit', e => { e.preventDefault(); done(o.kind === 'confirm' ? true : o.kind === 'prompt' ? inp.value : undefined); });
    requestAnimationFrame(() => { root.classList.add('in', 'open'); (inp || root.querySelector('.ui-ok')).focus({ preventScroll: true }); if (inp) inp.select(); });
  }
  const norm = (a, kind) => ({ ...(typeof a === 'string' ? { message: a } : a || {}), kind });
  let tbox = null;
  function toast(text, opt = {}) {
    if (!tbox || !tbox.isConnected) { tbox = document.createElement('div'); tbox.className = 'ui-toasts'; tbox.setAttribute('role', 'status'); tbox.setAttribute('aria-live', 'polite'); document.body.appendChild(tbox); }
    const t = document.createElement('div'); t.className = 'ui-toast ' + (opt.type || 'info'); t.textContent = text; tbox.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 250); }, opt.ms || (opt.type === 'err' ? 4500 : 2600));
  }
  /* keep the editor selection across an async dialog: const back = THP.ui.keepSel(); …await…; back(); */
  const keepSel = () => { const s = window.getSelection(), r = s && s.rangeCount ? s.getRangeAt(0).cloneRange() : null, el = document.activeElement;
    return () => { try { if (el && el.focus) el.focus({ preventScroll: true }); if (r) { const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(r); } } catch (e) {} }; };
  window.THP = window.THP || {};
  THP.ui = { confirm: a => open(norm(a, 'confirm')), alert: a => open(norm(a, 'alert')), prompt: a => open(norm(a, 'prompt')), toast, keepSel };
})();
