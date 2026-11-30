/* THP OS: launcher home screen, app routing, transitions, reorder/hide (persisted). */
'use strict';
Object.assign(ICON, {
  cc: '<path d="M2.5 12.5h4l2-5 3.5 10 3-7.5 1.5 2.5h5"/>',
  doc: '<path d="M6.5 3h8l4 4v13.5a.5.5 0 0 1-.5.5h-11.5a.5.5 0 0 1-.5-.5v-17a.5.5 0 0 1 .5-.5z"/><path d="M14.5 3v4h4M9 11h6M9 14.5h6M9 18h3.5"/>',
  convert: '<path d="M4 8.5h13l-3.5-3.5M20 15.5H7l3.5 3.5"/>',
  dl: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4 15.5v3A2 2 0 0 0 6 20.5h12a2 2 0 0 0 2-2v-3"/>',
  folder: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3A1.5 1.5 0 0 1 19 19.5H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  minus: '<path d="M6 12h12"/>',
  pen: '<path d="M4.5 19.5h4l10.2-10.2a2.1 2.1 0 0 0-3-3L5.5 16.5z"/><path d="M13.8 8.2l3 3M13 19.5h6.5"/>',
  apps: '<rect x="4" y="4" width="6" height="6" rx="1.8"/><rect x="14" y="4" width="6" height="6" rx="1.8"/><rect x="4" y="14" width="6" height="6" rx="1.8"/><rect x="14" y="14" width="6" height="6" rx="1.8"/>'
});
const OS_KEY = 'thp-os-v1';
const HOME_MOD = { id: 'home', name: 'THP OS', fn: 'Home', db: null, desc: 'Your THP apps.' };
const OS = { prev: null, edit: false, origin: null, drag: null };
const osLoad = () => { try { return JSON.parse(localStorage.getItem(OS_KEY)) || {}; } catch (e) { return {}; } };
const osSave = s => { try { localStorage.setItem(OS_KEY, JSON.stringify(s)); } catch (e) {} };
const appById = id => THP_APPS.find(a => a.id === id);
function osOrder() {
  const s = osLoad(), ids = THP_APPS.map(a => a.id).filter(id => !THP_DOCK.includes(id));
  const order = (s.order || []).filter(id => ids.includes(id));
  ids.forEach(id => { if (!order.includes(id)) order.push(id); }); // new apps appear automatically
  return order;
}
const osHidden = () => (osLoad().hidden || []).filter(id => appById(id));
function osMove(id, to) { const o = osOrder().filter(x => x !== id); o.splice(Math.max(0, Math.min(o.length, to)), 0, id); const s = osLoad(); s.order = o; osSave(s); }
function osHide(id, hide) { const s = osLoad(), h = new Set(s.hidden || []); hide ? h.add(id) : h.delete(id); s.hidden = [...h]; osSave(s); }

/* Routing hook used by app.js currentModule() */
const isHomeHash = h => !h || h === '#' || h === '#/' || /^#\/home(\/|$)/.test(h);
function osModule(h) {
  if (/^#\/view\/(doc|note)\//.test(h) && typeof viewPreview === 'function') return { id: 'preview', name: 'Preview', fn: 'Preview', db: null, desc: '', view: viewPreview, solo: true, reader: true };
  if (isHomeHash(h)) return { ...HOME_MOD, view: viewHome };
  for (const a of THP_APPS) if (a.entry && a.match && a.match.test(h)) {
    const fn = window[a.entry]; if (typeof fn !== 'function') continue;
    return { id: a.id, name: a.name, fn: a.desc, db: null, desc: a.desc, view: fn, solo: true };
  }
  return null;
}
/* Which app a route belongs to (for the home indicator / titles) */
function appForHash(h) {
  for (const a of THP_APPS) if (a.match && a.match.test(h)) return a;
  if (/^#\/notes?(\/|$)/.test(h)) return appById('notes');
  if (/^#\/kb/.test(h)) return appById('kb');
  return appById('cc');
}

const appIcon = (a, extra = '') => `<span class="os-ic" aria-hidden="true">${ic(a.icon)}</span><span class="os-lb">${esc(a.label || a.name)}</span>${extra}`;
function viewHome() {
  const order = osOrder(), hidden = osHidden(), list = order.filter(id => !hidden.includes(id)).map(appById);
  const open = state.tasks.filter(t => t.status !== 'Completed'), over = open.filter(isOverdue).length;
  const d = new Date(), date = d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="os${OS.edit ? ' editing' : ''}" id="os">
    <div class="os-status"><span class="logo top-mark os-mark"></span><span class="logo logo-wordmark os-word"></span><span class="os-sp"></span><span class="os-time" id="osTime">${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</span></div>
    <a class="os-glance" href="#/m/00"><span class="og-date">${esc(date.charAt(0).toUpperCase() + date.slice(1))}</span><span class="og-big" id="osClock">${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</span>
      <span class="og-line">${open.length} open tasks${over ? ` · <b>${over} overdue</b>` : ''}${typeof NOTES !== 'undefined' ? ` · ${NOTES.length} notes` : ''}${typeof DOCS !== 'undefined' ? ` · ${DOCS.length} docs` : ''}</span></a>
    ${OS.edit ? `<div class="os-editbar"><span>Drag to reorder · tap − to hide</span><button type="button" class="btn-primary btn-sm" data-os="done">Done</button></div>` : ''}
    <div class="os-grid" id="osGrid" role="list">${list.map(a => `<a class="os-app" role="listitem" href="${a.route}" data-app="${a.id}" draggable="false">${appIcon(a, OS.edit ? `<button type="button" class="os-x" data-os="hide" data-id="${a.id}" aria-label="Hide ${esc(a.name)}">${ic('minus')}</button>` : '')}</a>`).join('')}</div>
    ${OS.edit && hidden.length ? `<div class="os-hiddenbox"><div class="os-h">Hidden apps</div><div class="os-grid sm">${hidden.map(appById).map(a => `<button type="button" class="os-app ghost" data-os="show" data-id="${a.id}">${appIcon(a, `<span class="os-x plus">${ic('plus')}</span>`)}</button>`).join('')}</div></div>` : ''}
    <nav class="os-dock" aria-label="Dock">${THP_DOCK.map(appById).filter(Boolean).map(a => `<a class="os-app" href="${a.route}" data-app="${a.id}" data-dock="1">${appIcon(a)}</a>`).join('')}</nav>
  </div>`;
}

/* After every render: body mode classes + open/close transitions */
function osAfterRender(mod) {
  const home = mod.id === 'home', b = document.body;
  b.classList.toggle('os-home', home);
  b.classList.toggle('app-solo', !!mod.solo);
  b.classList.toggle('reading', !!mod.reader);
  const page = document.querySelector('#app > .page');
  const prev = OS.prev; OS.prev = home ? 'home' : 'app';
  if (page && prev && prev !== OS.prev) {
    if (!home && OS.origin) page.style.setProperty('--ox', OS.origin.x + 'px'), page.style.setProperty('--oy', OS.origin.y + 'px');
    page.classList.add(home ? 'os-in' : 'app-in');
  }
  OS.origin = null;
  let hi = document.getElementById('homeInd');
  if (!hi) { hi = document.createElement('button'); hi.id = 'homeInd'; hi.type = 'button'; hi.className = 'home-ind'; hi.setAttribute('aria-label', 'Back to home'); hi.innerHTML = '<i></i>'; document.body.appendChild(hi); }
  hi.hidden = home || !!mod.reader;
  if (home) document.title = 'THP OS';
}
setInterval(() => { const t = document.getElementById('osTime'), c = document.getElementById('osClock'); if (t || c) { const s = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); if (t) t.textContent = s; if (c) c.textContent = s; } }, 15000);

/* Home indicator: tap or swipe up = home */
(() => {
  let y0 = null;
  document.addEventListener('pointerdown', e => { if (e.target.closest('#homeInd')) y0 = e.clientY; });
  document.addEventListener('pointerup', e => { if (y0 !== null && e.target.closest('#homeInd')) { location.hash = '#/home'; } y0 = null; });
  document.addEventListener('pointermove', e => { if (y0 !== null && y0 - e.clientY > 30) { y0 = null; location.hash = '#/home'; } });
})();

/* Launcher interactions: open, long-press edit, drag reorder, hide/show */
(() => {
  let timer = 0, start = null, moved = false, longFired = false, last = null;
  document.addEventListener('pointerdown', e => {
    const a = e.target.closest('.os-grid .os-app[data-app], .os-dock .os-app'); if (!a || e.target.closest('.os-x')) return;
    start = { x: e.clientX, y: e.clientY, clientX: e.clientX, clientY: e.clientY, el: a }; last = null; moved = false; longFired = false;
    if (OS.edit && !a.dataset.dock) { e.preventDefault(); beginDrag(a, e); return; }
    clearTimeout(timer); timer = setTimeout(() => {
      longFired = true; OS.edit = true; if (navigator.vibrate) navigator.vibrate(12); render();
      // keep holding = drag straight away (like iOS)
      if (start && !a.dataset.dock) { const el = document.querySelector(`#osGrid .os-app[data-app="${a.dataset.app}"]`); if (el) beginDrag(el, last || start); }
    }, 520);
  });
  document.addEventListener('pointermove', e => {
    last = { clientX: e.clientX, clientY: e.clientY };
    if (start && !OS.drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) { moved = true; clearTimeout(timer); }
    if (OS.drag) moveDrag(e);
  });
  document.addEventListener('pointerup', e => { clearTimeout(timer); if (OS.drag) endDrag(e); start = null; });
  document.addEventListener('pointercancel', () => { clearTimeout(timer); if (OS.drag) endDrag(null); start = null; });
  document.addEventListener('touchmove', e => { if (OS.drag) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest('.os-app')) e.preventDefault(); });
  document.addEventListener('click', e => {
    const a = !e.target.closest('[data-os]') && e.target.closest('.os .os-app[href]');
    if (a) {
      if (OS.edit || longFired || moved) { e.preventDefault(); longFired = false; return; }
      const r = a.querySelector('.os-ic').getBoundingClientRect(); OS.origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      return; // normal link navigation
    }
    const b = e.target.closest('[data-os]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const act = b.dataset.os;
    if (act === 'done') { OS.edit = false; render(); }
    else if (act === 'hide') { osHide(b.dataset.id, true); render(); }
    else if (act === 'show') { osHide(b.dataset.id, false); render(); }
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && OS.edit) { OS.edit = false; render(); } });
  window.addEventListener('hashchange', () => { if (!isHomeHash(location.hash)) OS.edit = false; });

  function beginDrag(el, e) {
    const r = el.getBoundingClientRect();
    OS.drag = { id: el.dataset.app, el, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width };
    el.classList.add('dragging'); el.style.width = r.width + 'px';
    el.style.position = 'fixed'; el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.zIndex = 50;
    const ph = document.createElement('div'); ph.className = 'os-app os-ph'; ph.style.height = r.height + 'px'; el.after(ph); OS.drag.ph = ph;
  }
  function moveDrag(e) {
    const d = OS.drag; d.el.style.left = (e.clientX - d.dx) + 'px'; d.el.style.top = (e.clientY - d.dy) + 'px';
    d.el.style.pointerEvents = 'none';
    const over = document.elementFromPoint(e.clientX, e.clientY), t = over && over.closest('.os-grid .os-app[data-app]');
    if (t && t !== d.el) { const grid = t.parentNode, kids = [...grid.children]; if (kids.indexOf(d.ph) < kids.indexOf(t)) t.after(d.ph); else t.before(d.ph); }
  }
  function endDrag() {
    const d = OS.drag; OS.drag = null; if (!d) return;
    const kids = [...document.querySelectorAll('#osGrid > *')].filter(x => x !== d.el);
    const idx = kids.indexOf(d.ph), visible = kids.filter(x => x.dataset.app).map(x => x.dataset.app);
    // map visible position back to the full order (hidden apps keep their place)
    const full = osOrder().filter(id => id !== d.id), before = kids.slice(0, idx).filter(x => x.dataset.app).map(x => x.dataset.app).pop();
    const to = before ? full.indexOf(before) + 1 : 0; osMove(d.id, to);
    render();
  }
})();
