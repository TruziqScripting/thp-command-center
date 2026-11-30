/* THP Settings: grouped list (one setting per row) with sub-screens #/m/14/<sub>. Existing actions (data-act …) are reused unchanged. */
'use strict';
Object.assign(ICON, {
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8.5 8.5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chat: '<path d="M4.5 5.5h15v10h-9l-4.5 4v-4h-1.5z"/>',
  repeat: '<path d="M4 12a7 7 0 0 1 12-5l2 2M20 12a7 7 0 0 1-12 5l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
  send: '<path d="M4 12l16-7.5-6 16-2.5-6.5z"/><path d="M11.5 14l8.5-9.5"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4" rx="1"/><path d="M5 8.5v10.5h14V8.5M10 12.5h4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2 2M14.5 8.5l1.5 1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>'
}, ICON);
const THP_BUILD = '2026-11-30';
const setSub = () => (location.hash.match(/^#\/m\/14\/(\w+)/) || [])[1] || '';
const sRow = (icon, label, value = '', { href, act, attrs = '', danger = false, chev = !!href, id = '' } = {}) => {
  const inner = `<span class="set-ic">${ic(icon)}</span><span class="set-l">${esc(label)}</span><span class="set-v"${id ? ` id="${id}"` : ''}>${value}</span>${chev ? `<span class="set-ch">${ic('chev')}</span>` : ''}`;
  const cls = `set-row${danger ? ' danger' : ''}`;
  return href ? `<a class="${cls}" href="${href}"${attrs}>${inner}</a>` : `<button type="button" class="${cls}"${act ? ` data-act="${act}"` : ''}${attrs}>${inner}</button>`;
};
const sSwitch = (icon, label, on, attrs, { disabled = false, value = '' } = {}) => `<label class="set-row${disabled ? ' off' : ''}"><span class="set-ic">${ic(icon)}</span><span class="set-l">${esc(label)}</span><span class="set-v">${value}</span>
  <span class="switch"><input type="checkbox" ${attrs} ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="${esc(label)}"><i></i></span></label>`;
const sGroup = (title, rows) => `<section class="set-g">${title ? `<h2 class="set-gt">${esc(title)}</h2>` : ''}<div class="set-list">${rows.filter(Boolean).join('')}</div></section>`;
const setHead = (title, back) => `<div class="page-head"><h1 class="h1">${esc(title)}</h1></div>`;
function setThemeName() { const t = THPTheme.load(), p = THPTheme.PRESETS.find(x => ['accent', 'bg', 'surface', 'text'].every(k => String(x[k]).toLowerCase() === String(t[k]).toLowerCase())); return p ? p.name : 'Eigen kleuren'; }
const setIsDark = () => { const t = THPTheme.load(); return THPTheme.contrast(t.bg, '#000000') < THPTheme.contrast(t.bg, '#ffffff'); };
function ntStateText() {
  if (!window.THP_NOTIFY) return '';
  const s = THP_NOTIFY.support(), p = THP_NOTIFY.read();
  return s === 'install' ? 'Beginscherm' : s === 'denied' ? 'Geblokkeerd' : s === 'unsupported' ? 'Niet ondersteund' : p.enabled && Notification.permission === 'granted' ? 'Aan' : 'Uit';
}
function viewSettingsList(mod) {
  const sub = setSub();
  if (sub === 'account') return setHead('Account') + (typeof acctCard === 'function' ? acctCard() : '');
  if (sub === 'theme') return setHead('Thema') + themeSection();
  if (sub === 'notif') return viewNotif();
  if (sub === 'push') return typeof viewPushCompose === 'function' ? viewPushCompose() : setHead('Pushbericht');
  if (sub === 'archive') return setHead('Archief') + itemList('m14', { ...mod, name: 'Archive' });
  const SB = window.THP_SB, inA = !!(SB && SB.session && SB.isAdmin()), sy = window.THP_SYNC;
  return `<div class="page-head"><h1 class="h1">Settings</h1></div>` +
    sGroup('Account', [sRow('lock', 'Account', inA ? esc(SB.email()) : 'Inloggen', { href: '#/m/14/account' }),
      inA && sRow('key', 'Wachtwoord', '', { href: '#/m/14/account' }),
      inA && sRow('lock', 'Vergrendelen', '', { attrs: ' data-acct="lock"' }),
      inA && sRow('logout', 'Uitloggen', '', { attrs: ' data-acct="out"', danger: true })]) +
    sGroup('Meldingen', [sRow('bell', 'Meldingen', ntStateText(), { href: '#/m/14/notif' })]) +
    sGroup('Weergave', [sRow('palette', 'Thema', esc(setThemeName()), { href: '#/m/14/theme' }), sSwitch('moon', 'Donker', setIsDark(), 'data-set="dark"')]) +
    sGroup('Ecosysteem', [sRow('users', 'Ledenapp', '', { href: '#/ecosystem/members' }), sRow('phone', 'Widgets', typeof wgStatusHtml === 'function' ? `<span class="set-wg" data-wgstatus>${wgStatusHtml()}</span>` : '', { href: '#/ecosystem/widgets' })]) +
    sGroup('Cloud & sync', inA ? [sSwitch('sync', 'Cloud sync', !sy || sy.enabled(), 'data-acct-sync'),
      sRow('refresh', 'Sync nu', sy ? syncStatusHtml() : '—', { attrs: ' data-acct="sync"', id: 'syncStatus' }),
      sRow('cloud', 'Cloud', '', { href: '#/cloud' })] : [sRow('cloud', 'Cloud & sync', 'Inloggen', { href: '#/m/14/account' })]) +
    sGroup('Data & opslag', [sRow('db', 'Opslag', '', { id: 'storageUsed2' }),
      sRow('down', 'Exporteren (ZIP)', '', { act: 'export-all' }), sRow('down', 'Exporteren (JSON)', '', { act: 'export' }),
      `<label class="set-row"><span class="set-ic">${ic('up')}</span><span class="set-l">Importeren</span><span class="set-v"></span><input type="file" id="importFile" accept=".zip,.json,application/zip,application/json" hidden></label>`,
      `<label class="set-row"><span class="set-ic">${ic('up')}</span><span class="set-l">Notion-import</span><span class="set-v"></span><input type="file" id="rmFile" accept=".json,.csv,application/json,text/csv" hidden></label>`,
      sRow('calendar', 'Deadlines naar agenda (.ics)', '', { attrs: ' data-ios="ics-all"' }),
      sRow('archive', 'Archief', String((state.items && state.items.m14 || []).length || ''), { href: '#/m/14/archive' }),
      sRow('refresh', 'App verversen', '', { act: 'hard-reload' }), sRow('trash', 'Alles resetten', '', { act: 'reset', danger: true })]) +
    sGroup('Werkwijze', [sRow('info', 'Werkwijze', '', { href: '#/werkwijze' })]) +
    sGroup('Over', [sRow('info', 'Versie', 'v' + esc(typeof THP_V !== 'undefined' ? THP_V : '')), sRow('settings', 'Build', esc(THP_BUILD))]);
}
function viewNotif() {
  const N = window.THP_NOTIFY; if (!N) return setHead('Meldingen');
  const p = N.read(), s = N.support(), granted = s === 'ok' && 'Notification' in window && Notification.permission === 'granted', on = p.enabled && granted, inA = !!(THP_SB && THP_SB.session && THP_SB.isAdmin());
  if (inA) N.devices();
  const tm = (f, dis) => `<input type="time" class="set-time" data-nt-time="${f}" value="${esc(p[f])}" aria-label="Tijd"${dis ? ' disabled' : ''}>`;
  const topics = N.topics.filter(t => !t.admin || inA).map(t => {
    const ton = !!p.topics[t.k], extra = (t.lang ? `<select class="set-sel" data-nt-lang aria-label="Taal"${!on || !ton ? ' disabled' : ''}><option value="nl"${p.pulse_lang !== 'en' ? ' selected' : ''}>NL</option><option value="en"${p.pulse_lang === 'en' ? ' selected' : ''}>EN</option></select>` : '') + (t.time ? tm(t.time, !on || !ton) : '');
    return `<div class="set-row${extra ? ' tall' : ''}${!on ? ' off' : ''}"><span class="set-ic">${ic(t.ic)}</span><span class="set-l">${esc(t.l)}</span>${extra ? `<span class="set-x">${extra}</span>` : ''}<span class="switch"><input type="checkbox" data-nt-topic="${t.k}" ${ton ? 'checked' : ''} ${!on ? 'disabled' : ''} aria-label="${esc(t.l)}"><i></i></span></div>`;
  });
  const devs = NT.devices || [], mine = localStorage.getItem(NT_SUB);
  return setHead('Meldingen') +
    `<p class="hint nt-lead">Zolang de app open is, komen meldingen in de bel bovenaan. Push (abonnement, server, herinneringen op de achtergrond) blijft zoals hij is.</p>` +
    sGroup('', [sSwitch('bell', 'Meldingen', on, 'data-nt="master"', { disabled: s !== 'ok', value: s === 'ok' ? '' : esc(ntStateText()) })]) +
    sGroup('Onderwerpen', topics) +
    sGroup('Stille uren', [sSwitch('moon', 'Stille uren', p.quiet_on, 'data-nt="quiet"', { disabled: !on }),
      `<div class="set-row${!on || !p.quiet_on ? ' off' : ''}"><span class="set-ic">${ic('clock')}</span><span class="set-x set-x-in">${tm('quiet_start', !on || !p.quiet_on)}<span class="set-dash">–</span>${tm('quiet_end', !on || !p.quiet_on)}</span></div>`]) +
    (inA ? sGroup('Apparaten', devs.length ? devs.map(d => `<div class="set-row"><span class="set-ic">${ic(/iPhone|Android/.test(d.device || '') ? 'phone' : 'globe')}</span><span class="set-l">${esc(d.device || 'Apparaat')}${d.endpoint === mine ? ' ·  dit apparaat' : ''}</span><span class="set-v">${esc(d.app || '')}</span><button type="button" class="icon-btn" data-nt-dev="${esc(d.id)}" aria-label="Verwijderen">${ic('trash')}</button></div>`)
      : [`<div class="set-row off"><span class="set-ic">${ic('phone')}</span><span class="set-l">${NT.devices ? 'Geen apparaten' : 'Laden…'}</span></div>`]) : '') +
    ('setAppBadge' in navigator ? sGroup('App-badge', [sSwitch('bell', 'Badge op app-icoon', localStorage.getItem('thp-badge-v1') !== '0', 'data-ios="badge"', { value: 'Te laat, vandaag, aanvragen' })]) : '') +
    sGroup('', [sRow('send', 'Testmelding versturen', '', { attrs: ` data-nt="test"${on ? '' : ' disabled'}` }), inA && sRow('send', 'Pushbericht', '', { href: '#/m/14/push' })]);
}
/* handlers */
document.addEventListener('change', async e => {
  const t = e.target, N = window.THP_NOTIFY;
  if (t.matches('[data-set="dark"]')) { toggleLightDark(); return; }
  if (!N) return;
  if (t.matches('[data-nt="master"]')) { t.disabled = true; await N.setEnabled(t.checked); return; }
  const p = N.read();
  if (t.matches('[data-nt="quiet"]')) { p.quiet_on = t.checked; N.save(p); render(); }
  else if (t.dataset.ntTopic) { p.topics[t.dataset.ntTopic] = t.checked; N.save(p); render(); }
  else if (t.dataset.ntTime) { if (t.value) { p[t.dataset.ntTime] = t.value; N.save(p); } }
  else if (t.matches('[data-nt-lang]')) { p.pulse_lang = t.value === 'en' ? 'en' : 'nl'; N.save(p); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-nt="test"],[data-nt-dev]'); if (!b || !window.THP_NOTIFY) return;
  if (b.dataset.nt === 'test') { b.disabled = true; try { await THP_NOTIFY.test(); } catch (er) { THP.ui.toast(er.message, { type: 'err' }); } b.disabled = false; return; }
  if (!await THP.ui.confirm({ title: 'Apparaat verwijderen?', confirm: 'Verwijderen', danger: true })) return;
  try { await THP_SB.rest('push_subscriptions?id=eq.' + encodeURIComponent(b.dataset.ntDev), { method: 'DELETE' }); const d = (NT.devices || []).find(x => String(x.id) === b.dataset.ntDev); if (d && d.endpoint === localStorage.getItem(NT_SUB)) { localStorage.removeItem(NT_SUB); try { const r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (er) {} }
    NT.devices = null; THP_NOTIFY.devices(true); }
  catch (er) { THP.ui.toast(er.message, { type: 'err' }); }
});
