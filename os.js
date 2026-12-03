/* THP OS hub: app screen with big app buttons, routing helpers, back navigation, Edit (reorder/hide, persisted). */
'use strict';
Object.assign(ICON, {
  cc: '<path d="M2.5 12.5h4l2-5 3.5 10 3-7.5 1.5 2.5h5"/>',
  doc: '<path d="M6.5 3h8l4 4v13.5a.5.5 0 0 1-.5.5h-11.5a.5.5 0 0 1-.5-.5v-17a.5.5 0 0 1 .5-.5z"/><path d="M14.5 3v4h4M9 11h6M9 14.5h6M9 18h3.5"/>',
  dl: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4 15.5v3A2 2 0 0 0 6 20.5h12a2 2 0 0 0 2-2v-3"/>',
  folder: '<path d="M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.3A1.5 1.5 0 0 1 19 19.5H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  minus: '<path d="M6 12h12"/>',
  grip: '<path d="M5 8.5h14M5 12h14M5 15.5h14"/>',
  up: '<path d="M6.5 14.5 12 9l5.5 5.5"/>',
  down2: '<path d="M6.5 9.5 12 15l5.5-5.5"/>',
  pen: '<path d="M4.5 19.5h4l10.2-10.2a2.1 2.1 0 0 0-3-3L5.5 16.5z"/><path d="M13.8 8.2l3 3M13 19.5h6.5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.8c1.8.6 3 2.2 3.4 4.7"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.7 4.7 0 0 0 7 18.5z"/>',
  logout: '<path d="M14 4.5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M4 4l16 16M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 7.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  mega: '<path d="M4 10v4h3l7 4V6L7 10zM17.5 9a4 4 0 0 1 0 6"/>',
  upload: '<path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9"/><path d="M4 15.5v3A2 2 0 0 0 6 20.5h12a2 2 0 0 0 2-2v-3"/>',
  apps: '<rect x="4" y="4" width="6" height="6" rx="1.8"/><rect x="14" y="4" width="6" height="6" rx="1.8"/><rect x="4" y="14" width="6" height="6" rx="1.8"/><rect x="14" y="14" width="6" height="6" rx="1.8"/>'
});
const OS_KEY = 'thp-os-v1';
const HOME_MOD = { id: 'home', name: 'Home', fn: 'Hub', db: null, desc: 'Your THP apps.' };
const OS = { edit: false };
const osLoad = () => { try { return JSON.parse(localStorage.getItem(OS_KEY)) || {}; } catch (e) { return {}; } };
const osSave = s => { try { localStorage.setItem(OS_KEY, JSON.stringify(s)); } catch (e) {} };
const appById = id => THP_APPS.find(a => a.id === id);
const OS_CATS = [{ id: 'core', name: 'Apps' }, { id: 'addon', name: 'Add-ons' }];
const appCat = a => (a && a.category === 'addon' ? 'addon' : 'core');
/* saved order + any app not in it yet at its registry position (new apps appear automatically) */
function osOrder() {
  const ids = THP_APPS.filter(a => !a.parent).map(a => a.id), order = (osLoad().order || []).filter(id => ids.includes(id));
  ids.forEach((id, i) => { if (!order.includes(id)) order.splice(Math.min(i, order.length), 0, id); });
  return order;
}
const osHidden = () => (osLoad().hidden || []).filter(id => appById(id));
function osSetOrder(o) { const s = osLoad(); s.order = o; osSave(s); }
function osHide(id, hide) { const s = osLoad(), h = new Set(s.hidden || []); hide ? h.add(id) : h.delete(id); s.hidden = [...h]; osSave(s); }

/* Lazy add-on code: heavy add-ons load on first open (all are precached by the SW for offline). */
const THP_V = ((document.currentScript && /[?&]v=(\w+)/.exec(document.currentScript.src)) || [])[1] || '';
const LAZY = { kb: ['kb.js'], werkwijze: ['werkwijze.js'], leden: ['leden.js'], ecosystem: ['leden.js', 'ecosystem.js'], 'eco-members': ['leden.js', 'ecosystem.js'], cloud: ['cloud.js'], brand: ['brandkit.js'], courses: ['courses.js'], lessen: ['lesmanager.js'] };
const _lz = {}, LZ = {};
function thpLoad(src) {
  return _lz[src] || (_lz[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + (THP_V ? '?v=' + THP_V : ''); s.async = false;
    s.onload = ok; s.onerror = () => { delete _lz[src]; s.remove(); no(new Error(src)); }; document.head.appendChild(s); }));
}
const thpNeed = id => Promise.all((LAZY[id] || []).map(thpLoad));
function lazyMod(id, name) {
  if (!LZ[id]) LZ[id] = thpNeed(id).then(() => { render(); window.dispatchEvent(new HashChangeEvent('hashchange')); }, () => { LZ[id] = 'err'; render(); });
  const err = LZ[id] === 'err';
  return { id: 'lz-' + id, name, fn: name, db: null, desc: '', solo: true, view: () => `<div class="boot">${err ? `<b>${esc(name)}</b><button type="button" class="btn-primary btn-sm" data-os="lzretry" data-id="${id}">↻ Retry</button>` : '<span class="lz-spin" aria-label="Loading"></span>'}</div>` };
}
/* Routing hook used by app.js currentModule() */
const isHomeHash = h => !h || h === '#' || h === '#/' || /^#\/home(\/|$)/.test(h);
function osModule(h) {
  if (/^#\/(convert|dl)(\/|$)/.test(h)) { location.replace('#/home'); return { ...HOME_MOD, view: viewHome }; }
  if (/^#\/view\/(doc|note)\//.test(h) && typeof viewPreview === 'function') return { id: 'preview', name: 'Preview', fn: 'Preview', db: null, desc: '', view: viewPreview, solo: true, reader: true };
  if (isHomeHash(h)) return { ...HOME_MOD, view: viewHome };
  if (/^#\/aanvragen(\/|$)/.test(h)) { location.replace('#/website'); return null; }   // short link
  if (/^#\/widget(\/|$)/.test(h)) { location.replace('#/ecosystem/widgets'); return null; }   // old widget route
  if (/^#\/werkwijze(\/|$)/.test(h)) return typeof viewWerkwijze === 'function' ? { id: 'werkwijze', name: 'Werkwijze', fn: 'Werkwijze', db: null, desc: '', view: viewWerkwijze, solo: true } : lazyMod('werkwijze', 'Werkwijze');
  if (/^#\/(kb|ai)(\/|$)/.test(h) && typeof KB_MOD === 'undefined') return lazyMod('kb', 'Pulse AI');
  for (const a of THP_APPS) if (a.entry && a.match && a.match.test(h)) {
    const fn = window[a.entry]; if (typeof fn !== 'function') { if (LAZY[a.id]) return lazyMod(a.id, a.name); continue; }
    return { id: a.id, name: a.name, fn: a.desc, db: null, desc: a.desc, view: fn, solo: true };
  }
  return null;
}
/* Back target for sub-screens (tab roots have none) */
function osParent(mod, h) {
  if (mod.reader || mod.id === 'home' || /^#\/doc\//.test(h)) return null;
  if (/^#\/leden\/m\//.test(h)) return { href: '#/leden', label: 'Leden' };
  if (/^#\/cloud\/./.test(h)) return { href: '#/cloud', label: 'Cloud' };
  { const m = h.match(/^#\/academy\/courses\/([^/]+)(\/([^/]+))?(\/edit)?$/); if (m) return m[1] === 'new' ? { href: '#/academy/courses', label: 'Courses' } : m[3] && m[3] !== 'edit' && m[4] ? { href: `#/academy/courses/${m[1]}/${m[3]}`, label: 'Les' } : m[3] && m[3] !== 'edit' && m[3] !== 'new' ? { href: '#/academy/courses/' + m[1], label: 'Course' } : m[3] ? { href: '#/academy/courses/' + m[1], label: 'Course' } : { href: '#/academy/courses', label: 'Courses' }; }
  if (/^#\/lessen\/./.test(h)) return typeof lmParent === 'function' && lmParent(h) || { href: '#/lessen', label: 'Lesmanager' };
  if (/^#\/website\/./.test(h)) return { href: '#/website', label: 'Website' };
  if (/^#\/docs\/f\//.test(h)) return { href: '#/docs', label: 'Docs' };
  if (/^#\/brand\/./.test(h)) return { href: '#/brand', label: 'Brand Kit' };
  if (/^#\/m\/14\/./.test(h)) return { href: '#/m/14', label: 'Settings' };
  if (/^#\/ecosystem\/members\/preview/.test(h)) return { href: '#/ecosystem/members', label: 'Ledenapp' };
  if (/^#\/leden$/.test(h)) return { href: '#/ecosystem', label: 'Ecosysteem' };
  if (/^#\/werkwijze\/widget/.test(h)) return { href: '#/ecosystem/widgets', label: 'Widgets' };
  if (mod.id === 'werkwijze') return { href: '#/m/14', label: 'Settings' };
  { const ap = appById(mod.id); if (ap && ap.parent) { const pa = appById(ap.parent); return { href: pa ? pa.route : '#/home', label: pa ? pa.name : 'Home' }; } }
  if (/^lz-(werkwijze)$/.test(mod.id)) return { href: '#/m/14', label: 'Settings' };
  if (mod.solo || mod.id === 'kb') return { href: '#/home', label: 'Home' };
  if (/^\d\d$/.test(mod.id) && !['00', '09'].includes(mod.id)) return { href: '#/m/00', label: 'Dashboard' };
  return null;
}

const appLine = a => { try { return a.line ? a.line() || '' : ''; } catch (e) { return ''; } };
function viewHome() {
  const order = osOrder(), hidden = osHidden();
  const TS = taskStats(), open = TS.open, over = TS.overdue, due = TS.today;
  const d = new Date(), date = d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }), hr = d.getHours();
  const hi = hr < 6 ? 'Goedenacht' : hr < 12 ? 'Goedemorgen' : hr < 18 ? 'Goedemiddag' : 'Goedenavond';
  const head = `<div class="hub-head"><div><div class="eyebrow">${esc(date.charAt(0).toUpperCase() + date.slice(1))}</div><h1 class="h1">${hi}, Omar</h1></div>
    <button type="button" class="btn-outline btn-sm" data-os="${OS.edit ? 'done' : 'edit'}">${OS.edit ? `${ic('check')} Klaar` : `${ic('edit')} Bewerken`}</button></div>`;
  if (OS.edit) return head + OS_CATS.map(cat => `<div class="hub-sec"><span>${cat.name}</span></div><section class="card hub-edit" data-cat="${cat.id}">${order.map(id => appById(id)).filter(a => appCat(a) === cat.id).map(a => `<div class="hub-er" data-app="${a.id}">
      <button type="button" class="hub-h" data-drag="${a.id}" aria-label="Drag to reorder ${esc(a.name)}">${ic('grip')}</button>
      <span class="hub-eic">${ic(a.icon)}</span><span class="hub-en"><b>${esc(a.name)}</b></span>
      <span class="hub-mv"><button type="button" class="icon-btn sm" data-os="up" data-id="${a.id}" aria-label="Move ${esc(a.name)} up">${ic('up')}</button><button type="button" class="icon-btn sm" data-os="down" data-id="${a.id}" aria-label="Move ${esc(a.name)} down">${ic('down2')}</button></span>
      <label class="switch" aria-label="Show ${esc(a.name)} on Home"><input type="checkbox" data-os-show="${a.id}" ${hidden.includes(a.id) ? '' : 'checked'}><i></i></label></div>`).join('')}</section>`).join('') + `
    <div class="btn-row"><button type="button" class="btn-ghost btn-sm" data-os="reset">Standaard herstellen</button></div>`;
  const list = order.filter(id => !hidden.includes(id)).map(appById);
  return head + `<section class="card hub-sum">
      <div class="hs-stats">
        <a href="#/m/09" data-tf="All"><b>${open.length}</b><span>Open</span></a>
        <a href="#/m/09" data-tf="All" class="${over ? 'hot' : ''}"><b>${over || due}</b><span>${over ? 'Te laat' : 'Vandaag'}</span></a>
        <a href="#/m/09" data-tf="In Progress"><b>${TS.prog}</b><span>Bezig</span></a>
        <a href="#/m/09" data-tf="${WAIT}" class="${TS.wait ? 'hot' : ''}"><b>${TS.wait}</b><span>${WAIT}</span></a>
      </div></section>
    ${typeof dashHomeRows === 'function' ? dashHomeRows() : ''}
    ${OS_CATS.map(cat => { const l = list.filter(a => appCat(a) === cat.id); return l.length ? `<div class="hub-sec"><span>${cat.name}</span></div><div class="thp-grid hub-grid" data-cat="${cat.id}">${l.map(a => `<a class="thp-tile hub-tile${a.wide ? ' thp-tile--wide' : ''}" href="${a.route}" data-app="${a.id}">
      <span class="thp-tile__icon">${ic(a.icon)}</span><span class="thp-tile__label">${esc(a.name)}</span>${appLine(a) ? `<span class="thp-tile__sub">${esc(appLine(a))}</span>` : ''}${a.wide ? `<span class="ht-go">${ic('chev')}</span>` : ''}</a>`).join('')}</div>` : ''; }).join('')}
    ${hidden.length ? `<p class="hint hub-hidden">${hidden.length} verborgen</p>` : ''}`;
}

/* After every render: body mode classes + back link for sub-screens */
function osAfterRender(mod) {
  const b = document.body;
  b.classList.toggle('os-home', mod.id === 'home');
  b.classList.toggle('app-solo', !!mod.solo);
  b.classList.toggle('reading', !!mod.reader);
  const page = document.querySelector('#app > .page'), par = page && osParent(mod, location.hash);
  if (par) page.insertAdjacentHTML('afterbegin', `<a class="app-back" href="${par.href}">${ic('back')}<span>${esc(par.label)}</span></a>`);
  document.querySelectorAll('.tabbar a').forEach(a => { if (a.dataset.tab === 'home') a.classList.toggle('active', mod.id === 'home'); });
}

/* Hub edit mode: Edit button, toggles, ↑↓ and drag handles (no long-press) */
(() => {
  const move = (id, step) => { const o = osOrder(), cat = appCat(appById(id)), i = o.indexOf(id); if (i < 0) return; let j = i + step; while (j >= 0 && j < o.length && appCat(appById(o[j])) !== cat) j += step; if (j < 0 || j >= o.length) return; o[i] = o[j]; o[j] = id; osSetOrder(o); render(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-os]'); if (!b) return;
    e.preventDefault();
    const a = b.dataset.os;
    if (a === 'edit') { OS.edit = true; render(); }
    else if (a === 'done') { OS.edit = false; render(); }
    else if (a === 'up') move(b.dataset.id, -1);
    else if (a === 'down') move(b.dataset.id, 1);
    else if (a === 'reset') { osSave({}); render(); }
    else if (a === 'lzretry') { delete LZ[b.dataset.id]; render(); }
  });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.osShow) osHide(t.dataset.osShow, !t.checked); });
  window.addEventListener('hashchange', () => { if (!isHomeHash(location.hash)) OS.edit = false; });
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-drag]'); if (!h) return;
    e.preventDefault();
    const row = h.closest('.hub-er'), box = row.parentNode;
    const r = row.getBoundingClientRect(); drag = { row, box, off: e.clientY - r.top, id: row.dataset.app, h: r.height };
    row.classList.add('dragging'); try { h.setPointerCapture(e.pointerId); } catch (er) {}
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return; e.preventDefault();
    const { row, box } = drag;
    const place = () => { row.style.transform = ''; const nat = row.getBoundingClientRect().top; row.style.transform = `translateY(${e.clientY - drag.off - nat}px)`; };
    place();
    const mid = e.clientY - drag.off + drag.h / 2, sibs = [...box.children].filter(x => x !== row);
    const before = sibs.find(s => { const r = s.getBoundingClientRect(); return mid < r.top + r.height / 2; }) || null;
    if (row.nextElementSibling !== before) { box.insertBefore(row, before); place(); }
  });
  const end = () => { if (!drag) return; const { box } = drag; drag.row.classList.remove('dragging'); drag.row.style.transform = ''; drag = null; osSetOrder([...document.querySelectorAll('.hub-er')].map(x => x.dataset.app)); render(); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
})();
