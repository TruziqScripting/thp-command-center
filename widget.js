/* THP iPhone widget: Scriptable script + private snapshot sync (opt-in). */
'use strict';
Object.assign(ICON, {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.6L4 8.5M4 13a8 8 0 0 0 14.3 4.6L20 15.5"/><path d="M4 4v4.5h4.5M20 20v-4.5h-4.5"/>'
});
MOD_ICON.widget = 'phone';
const WIDGET_MOD = { id: 'widget', name: 'iPhone widget', fn: 'Home & lock screen', db: null, desc: 'Your open tasks and latest notes on your iPhone home screen, with the free Scriptable app.' };
const WG = {
  KEY: 'thp-widget-v1',
  API: 'https://jspsfhpuxuqzimhobhfv.supabase.co/rest/v1/widget_snapshots',
  PUB: 'sb_publishable_JiKTqi1h-CSCGFnQT-OyeQ_WZn5I3C2', // public client key (not a secret)
  SCRIPT_URL: 'widget/THP-Widget.js',
  script: null, lastJson: '', busy: false, timer: 0
};
const wgLoad = () => { try { return JSON.parse(localStorage.getItem(WG.KEY)) || {}; } catch (e) { return {}; } };
const wgSave = s => { try { localStorage.setItem(WG.KEY, JSON.stringify(s)); } catch (e) {} };
function wgNewKey() { const a = new Uint8Array(24); crypto.getRandomValues(a); return 'thp_' + [...a].map(b => b.toString(16).padStart(2, '0')).join(''); }

/* Compact snapshot: only what the widget shows (titles, status, deadline). No descriptions, note bodies or files. */
function wgSnapshot() {
  const open = state.tasks.filter(t => t.status !== 'Completed');
  const rank = s => ['In Progress', 'Review', 'Planned', 'Backlog'].indexOf(s);
  open.sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || rank(a.status) - rank(b.status));
  const counts = {}; TASK_STATUSES.forEach(s => { counts[s] = state.tasks.filter(t => t.status === s).length; });
  const notes = (typeof NOTES !== 'undefined' ? NOTES : []).slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))
    .filter(n => n.title || (typeof textOf === 'function' && textOf(n.html))).slice(0, 5)
    .map(n => ({ id: n.id, t: String(n.title || (textOf(n.html) || '').slice(0, 60) || 'Untitled note').slice(0, 80), u: n.updated || 0, pin: !!n.pinned }));
  return { v: 1, tasks: open.slice(0, 20).map(t => ({ t: String(t.title || '').slice(0, 80), s: t.status, d: t.deadline || '' })), counts, notes, nNotes: (typeof NOTES !== 'undefined' ? NOTES.length : 0) };
}
async function wgPush(force) {
  const s = wgLoad(); if (!s.on || !s.key || WG.busy) return;
  const snap = wgSnapshot(), json = JSON.stringify(snap);
  if (!force && json === WG.lastJson) return;
  if (!navigator.onLine) { s.err = 'Offline — will sync when online'; wgSave(s); wgStatusPaint(); return; }
  WG.busy = true;
  try {
    const r = await fetch(WG.API + '?on_conflict=device_key', { method: 'POST', keepalive: true,
      headers: { apikey: WG.PUB, 'x-widget-key': s.key, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ device_key: s.key, data: { ...snap, at: new Date().toISOString() } }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    WG.lastJson = json; const n = wgLoad(); n.last = Date.now(); n.err = ''; wgSave(n);
  } catch (e) { const n = wgLoad(); n.err = 'Sync failed (' + (e.message || e) + ')'; wgSave(n); }
  WG.busy = false; wgStatusPaint();
}
function wgSchedule() { clearTimeout(WG.timer); WG.timer = setTimeout(() => wgPush(false), 1500); }
async function wgEnable() {
  const s = wgLoad(); if (!s.key) s.key = wgNewKey(); s.on = true; s.err = ''; wgSave(s); WG.lastJson = ''; await wgPush(true);
}
async function wgDisable() {
  const s = wgLoad(); if (!s.key) return;
  try { await fetch(WG.API + '?device_key=eq.' + encodeURIComponent(s.key), { method: 'DELETE', headers: { apikey: WG.PUB, 'x-widget-key': s.key } }); } catch (e) {}
  wgSave({}); WG.lastJson = '';
}
function wgFetchScript() {
  if (WG.script) return Promise.resolve(WG.script);
  return fetch(WG.SCRIPT_URL + '?v=29b', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(t => (WG.script = t));
}
const wgFill = (src, key) => src.replace(/const DEVICE_KEY = "[^"]*";/, `const DEVICE_KEY = "${key}";`);
async function wgCopy(btn) {
  if (!wgLoad().on) await wgEnable();
  const key = wgLoad().key; let ok = false;
  try {
    if (WG.script && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(wgFill(WG.script, key)); ok = true; }
    else if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': wgFetchScript().then(t => new Blob([wgFill(t, key)], { type: 'text/plain' })) })]); ok = true;
    }
  } catch (e) { ok = false; }
  if (!ok) { // fallback: select the text so it can be copied by hand
    const ta = document.getElementById('wgScriptText');
    if (ta) { ta.value = wgFill(await wgFetchScript(), key); ta.closest('details').open = true; ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (e) {} }
  }
  if (btn) { const o = btn.innerHTML; btn.innerHTML = `${ic('check')} ${ok ? 'Copied — paste it in Scriptable' : 'Select all & copy below'}`; setTimeout(() => { btn.innerHTML = o; }, 3500); }
  render();
}
const wgAgo = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
function wgStatusHtml() {
  const s = wgLoad();
  if (!s.on) return `<span class="wg-dot off"></span><span>Sync off — the widget has no data yet</span>`;
  return `<span class="wg-dot${s.err ? ' err' : ''}"></span><span>${s.err ? esc(s.err) : 'Synced ' + wgAgo(s.last)}</span>`;
}
function wgStatusPaint() { document.querySelectorAll('[data-wgstatus]').forEach(el => { el.innerHTML = wgStatusHtml(); }); }

/* Settings card */
function widgetSettingsCard() {
  return `<section class="card card-pad wg-card">${cardHead('iPhone widget', 'phone', `<a class="btn-outline btn-sm" href="#/widget">Set up ${ic('chev')}</a>`)}
    <p class="hint">Open tasks and latest notes on your home & lock screen, via the free Scriptable app.</p>
    <div class="wg-status" data-wgstatus>${wgStatusHtml()}</div></section>`;
}

/* Page */
function wgPreview() {
  const snap = wgSnapshot(), open = ['In Progress', 'Review', 'Planned', 'Backlog'];
  const n = open.reduce((a, s) => a + (snap.counts[s] || 0), 0), max = Math.max(1, ...open.map(s => snap.counts[s] || 0));
  return `<div class="wg-preview" aria-hidden="true"><div class="wgp-head"><span class="logo top-mark wgp-mark"></span><span>COMMAND CENTER</span></div>
    <div class="wgp-body"><div class="wgp-left"><div class="wgp-big">${n}<small>open</small></div>
    ${open.map(s => `<div class="wgp-bar"><div><span>${s}</span><b>${snap.counts[s] || 0}</b></div><i><u style="width:${(snap.counts[s] || 0) / max * 100}%"></u></i></div>`).join('')}</div>
    <div class="wgp-right"><div class="wgp-eye">NEXT UP</div>${snap.tasks.slice(0, 3).map(t => `<div class="wgp-task"><span class="wgp-dot${t.s === 'In Progress' || t.s === 'Review' ? ' on' : ''}"></span><div><b>${esc(t.t)}</b><small>${esc(t.s)}${t.d ? ' · ' + esc(fmtDate(t.d)) : ''}</small></div></div>`).join('') || '<div class="wgp-task"><b>All clear ✓</b></div>'}</div></div></div>`;
}
/* Daily Pulse: copy widget/THP-Quote.js. Prefetched when the widget page opens, so the clipboard write runs
   synchronously inside the tap (iOS Safari); ClipboardItem + Promise and textarea/execCommand as fallbacks. */
const DP = { URL: 'widget/THP-Quote.js', script: null, p: null };
function dpFetch() {
  if (!DP.p) DP.p = fetch(DP.URL, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => (DP.script = t), e => { DP.p = null; throw e; });
  return DP.p;
}
function dpLegacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove(); return ok;
}
function dpCopy() {
  const cb = navigator.clipboard;
  if (DP.script !== null) return cb && cb.writeText ? cb.writeText(DP.script).then(() => true, () => dpLegacyCopy(DP.script)) : Promise.resolve(dpLegacyCopy(DP.script));
  if (cb && cb.write && window.ClipboardItem) {
    try { return cb.write([new ClipboardItem({ 'text/plain': dpFetch().then(t => new Blob([t], { type: 'text/plain' })) })]).then(() => true, () => dpFetch().then(dpLegacyCopy)); } catch (e) {}
  }
  return dpFetch().then(t => cb && cb.writeText ? cb.writeText(t).then(() => true, () => dpLegacyCopy(t)) : dpLegacyCopy(t));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dpcopy]'); if (!b) return;
  const o = b.dataset.label || (b.dataset.label = b.innerHTML);
  dpCopy().catch(() => false).then(ok => {
    b.innerHTML = ok ? `${ic('check')} Gekopieerd ✓` : `${ic('x')} Kopiëren mislukt — tik op View script`;
    clearTimeout(b._t); b._t = setTimeout(() => { b.innerHTML = o; }, 2500);
  });
});
function viewWidget(mod) {
  const s = wgLoad();
  wgFetchScript().catch(() => {});
  dpFetch().catch(() => {});
  const steps = [
    ['Installeer Scriptable', 'Download de gratis app <b>Scriptable</b> uit de App Store.'],
    ['Kopieer het script', 'Tik hierboven op <b>Copy widget script</b>. Je persoonlijke sleutel zit er al in, en sync gaat automatisch aan.'],
    ['Nieuw script', 'Open Scriptable, tik op <b>+</b> (rechtsboven), tik op de titel en noem het <b>THP-Widget</b>.'],
    ['Plakken', 'Tik in het lege script → <b>Plakken</b> en tik op <b>Gereed</b>.'],
    ['Eén keer draaien', 'Tik op het script in de lijst. Kies <b>Medium</b> om de preview te zien; sta internettoegang toe als iOS dat vraagt.'],
    ['Widget toevoegen', 'Houd je beginscherm ingedrukt → <b>Wijzig</b> → <b>Voeg widget toe</b> → zoek <b>Scriptable</b> → kies klein, middel of groot → <b>Voeg widget toe</b>.'],
    ['Widget instellen', 'Houd de widget ingedrukt → <b>Wijzig widget</b> → <b>Script: THP-Widget</b>.'],
    ['Bij tikken', 'Kies bij <b>When Interacting</b>: <b>Open URL</b> (opent THP in Safari) of <b>Run Script</b> (toont je takenlijst direct in Scriptable — aangeraden, zie tip).'],
    ['Toegangsscherm (optioneel)', 'Houd het toegangsscherm ingedrukt → <b>Pas aan</b> → <b>Toegangsscherm</b> → tik op het widgetvak → <b>Scriptable</b> → kies rond of rechthoekig → tik erop → <b>Script: THP-Widget</b>.']
  ];
  return `<div class="page-head"><a class="back-link" href="#/m/14">${ic('left')} Settings & Archive</a><div class="eyebrow">${ic('phone')} Settings · Home & lock screen</div><h1 class="h1">iPhone widget</h1>
    <p class="lead">${esc(mod.desc)}</p></div>
    <section class="card card-pad">${wgPreview()}
      <div class="btn-row wrap wg-actions"><button type="button" class="btn-primary" data-wgact="copy">${ic('copy')} Copy widget script</button>
      <a class="btn-outline" href="${WG.SCRIPT_URL}" target="_blank" rel="noopener">${ic('down')} View script</a></div>
      <details class="wg-manual"><summary>Copy didn't work? Copy by hand</summary><textarea id="wgScriptText" readonly rows="6" aria-label="Widget script"></textarea></details></section>
    <section class="card card-pad">${cardHead('Daily Pulse — quote widget', 'phone')}
      <p class="hint">Elke dag een nieuwe THP-quote (60 stuks, Engels of Nederlands), ook offline. Geen sync of sleutel nodig.</p>
      <div class="btn-row wrap"><a class="btn-primary" href="widget/quote.html" target="_blank" rel="noopener">Open Daily Pulse ${ic('chev')}</a>
      <button type="button" class="btn-outline" data-dpcopy>${ic('copy')} Copy script</button>
      <a class="btn-outline" href="widget/THP-Quote.js" target="_blank" rel="noopener">${ic('down')} View script</a></div>
      <p class="hint">iPhone: maak in Scriptable een nieuw script <b>THP-Quote</b>, plak het script en kies het bij <b>Wijzig widget</b>. Bij <b>Parameter</b> kun je kleur en taal zetten, bv. <b>nl</b>, <b>dark,nl</b> of <b>offwhite nl</b>.</p></section>
    <section class="card card-pad">${cardHead('Widget sync', 'sync', s.on ? `<button type="button" class="btn-ghost btn-sm" data-wgact="sync">${ic('refresh')} Sync now</button>` : '')}
      <div class="wg-status big" data-wgstatus>${wgStatusHtml()}</div>
      <p class="hint">While the THP app is open, every change is sent within a few seconds — no buttons needed. Only what the widget shows is sent: task titles, status and deadline, and your 5 latest note titles. No descriptions, note text or files. It's stored in your own free Supabase project under a random private key that only this app and your widget script know.</p>
      <div class="btn-row wrap">${s.on ? `<button type="button" class="btn-outline danger" data-wgact="off">${ic('x')} Turn off & delete synced data</button>` : `<button type="button" class="btn-primary" data-wgact="on">${ic('sync')} Turn on sync</button>`}</div></section>
    <section class="card card-pad">${cardHead('Installeren op je iPhone', 'list')}
      <ol class="wg-steps">${steps.map(([t, d]) => `<li><b class="wg-st">${t}</b><span>${d}</span></li>`).join('')}</ol>
      <div class="wg-tip"><b>Tip:</b> iOS bewaart de gegevens van de THP-app op je beginscherm los van Safari. Met <b>Open URL</b> opent de widget Safari, waar je eigen data niet staat. Kies daarom <b>Run Script</b> voor je lijst, en open THP zelf via het app-icoon.</div>
      <p class="hint">iOS bepaalt zelf wanneer widgets verversen (meestal elke 15–30 minuten). De widget toont de laatste data, ook offline.</p></section>`;
}

/* Auto sync: check for changes every few seconds while the app is open, and when it is hidden */
setInterval(() => { if (!document.hidden && wgLoad().on) wgPush(false); }, 4000);
document.addEventListener('visibilitychange', () => { if (document.hidden) wgPush(false); else wgPush(false); });
window.addEventListener('online', () => wgPush(true));
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wgact]'); if (!b) return;
  const a = b.dataset.wgact;
  if (a === 'copy') wgCopy(b);
  else if (a === 'on') { await wgEnable(); render(); }
  else if (a === 'sync') { await wgPush(true); }
  else if (a === 'off') { if (confirm('Turn off widget sync and delete the synced copy? The widget will show its last cached data until you turn sync on again (then copy the script again).')) { await wgDisable(); render(); } }
});
