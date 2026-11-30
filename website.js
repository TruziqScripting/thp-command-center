/* THP OS · Website manager (#/website): requests from the public site (public.service_requests, same Supabase project) + quick links + content placeholders.
   Admin only via RLS (private.is_admin()): SELECT and UPDATE of status (the DB trigger allows status only). Status: new | in_progress | done.
   New-count badge on the Home tile, the menu entry, the Ecosystem tile and the PWA app badge; refreshed on focus/visibility and via Supabase Realtime
   (postgres_changes, RLS-filtered), with a light poll as fallback. No SDK, anon key from THP_SB only. */
'use strict';
Object.assign(ICON, {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  inbox: '<path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3.5 13.5H8l1.5 2.5h5l1.5-2.5h4.5"/>',
  git: '<circle cx="6.5" cy="6" r="2"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="9" r="2"/><path d="M6.5 8v8M17.5 11c0 3-3 4-9 5"/>',
  tag: '<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>'
});
const WS_SITE = 'https://truziqscripting.github.io/thp-website/', WS_REPO = 'https://github.com/TruziqScripting/thp-website';
const WS_ST = [['new', 'Nieuw'], ['in_progress', 'In behandeling'], ['done', 'Afgerond']];
const WS_STL = Object.fromEntries(WS_ST);
const WS_SVC = { 'intro-protocol': 'Intro Protocol', 'the-pulse-within': 'The Pulse Within', 'thp-experience': 'THP Experience', 'thp-experiences': 'THP Experience', coaching: 'Coaching', lifestyle: 'Lifestyle', 'events-meetups': 'Events & meetups', community: 'Community', apparel: 'Apparel', pulse: 'Pulse' };
const WS_COLS = 'id,name,email,service,preferred_date,message,locale,status,created_at,updated_at';
const WS = { rows: null, err: '', busy: false, f: '', newN: +(localStorage.getItem('thp-ws-new') || 0) || 0, at: 0, saving: 0 };
window.WS_NEW = () => WS.newN;
const wsAdmin = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const wsErr = e => { const m = String(e && e.message || e); return /42501|permission|admin only|row-level/i.test(m) || (e && e.status === 403) ? 'Geen rechten.' : /failed to fetch|network/i.test(m) ? 'Geen verbinding.' : m; };
const wsAgo = t => { if (!t) return '—'; const s = (Date.now() - new Date(t)) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + 'm' : s < 86400 ? Math.round(s / 3600) + 'u' : s < 86400 * 30 ? Math.round(s / 86400) + 'd' : new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); };
const wsDT = t => t ? new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const wsD = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const wsSvc = s => WS_SVC[s] || s || '—';

/* ---------- data ---------- */
function wsSetNew(n) {
  n = Math.max(0, n | 0); if (WS.rows && WS.rows.filter(r => r.status === 'new').length !== n) WS.at = 0; // list is stale
  if (n === WS.newN) return wsDom();
  WS.newN = n; try { localStorage.setItem('thp-ws-new', String(n)); } catch (e) {}
  if (typeof render === 'function' && (typeof isHomeHash === 'function' && isHomeHash(location.hash) || /^#\/ecosystem\/?$/.test(location.hash))) render(); else wsDom();
  if (typeof iosBadge === 'function') iosBadge();
}
async function wsCount() {
  if (!wsAdmin() || !navigator.onLine) return;
  try { const r = await THP_SB.rest('service_requests?select=id&status=eq.new&limit=1000'); wsSetNew((r || []).length); } catch (e) {}
}
async function wsLoad(force) {
  if (!wsAdmin() || WS.busy || (!force && WS.rows && Date.now() - WS.at < 15000)) return;
  WS.busy = true; WS.err = '';
  try { WS.rows = await THP_SB.rest('service_requests?select=' + WS_COLS + '&order=created_at.desc&limit=500') || []; WS.at = Date.now(); wsSetNew(WS.rows.filter(r => r.status === 'new').length); }
  catch (e) { WS.err = wsErr(e); WS.rows = WS.rows || []; }
  WS.busy = false; if (/^#\/website/.test(location.hash)) render();
}
async function wsStatus(id, st) {
  const row = (WS.rows || []).find(r => String(r.id) === String(id)); if (!row || row.status === st || !WS_STL[st]) return;
  const prev = row.status; row.status = st; WS.saving = row.id; render();
  try {
    const r = await THP_SB.rest('service_requests?id=eq.' + encodeURIComponent(row.id) + '&select=id,status,updated_at', { method: 'PATCH', prefer: 'return=representation', body: { status: st } });
    if (!r || !r.length) { const e = new Error('Geen rechten.'); e.status = 403; throw e; }
    Object.assign(row, r[0]); THP.ui.toast(WS_STL[st], { type: 'ok' });
  } catch (e) { row.status = prev; THP.ui.alert({ title: 'Status niet gewijzigd', message: wsErr(e) }); }
  WS.saving = 0; wsSetNew((WS.rows || []).filter(r => r.status === 'new').length); render();
}

/* ---------- realtime (Phoenix websocket, RLS-filtered postgres_changes) ---------- */
const WSR = { ws: null, ref: 0, hb: 0, joined: false, retry: 0, t: 0, deb: 0 };
function wsRtSend(o) { try { WSR.ws && WSR.ws.readyState === 1 && WSR.ws.send(JSON.stringify({ ...o, ref: String(++WSR.ref) })); } catch (e) {} }
function wsRtClose() { clearInterval(WSR.hb); clearTimeout(WSR.t); WSR.joined = false; const w = WSR.ws; WSR.ws = null; if (w) { w.onclose = null; try { w.close(); } catch (e) {} } }
async function wsRtOpen() {
  if (WSR.ws || !wsAdmin() || document.hidden || !navigator.onLine || typeof WebSocket !== 'function') return;
  let tok; try { tok = await THP_SB.token(); } catch (e) { return; }
  if (WSR.ws || !tok) return;
  const w = new WebSocket(THP_SB.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(THP_SB.key) + '&vsn=1.0.0');
  WSR.ws = w;
  w.onopen = () => {
    wsRtSend({ topic: 'realtime:thp-service-requests', event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: 'service_requests' }] }, access_token: tok } });
    WSR.hb = setInterval(() => wsRtSend({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25000);
  };
  w.onmessage = m => {
    let d; try { d = JSON.parse(m.data); } catch (e) { return; }
    if (d.event === 'phx_reply' && d.topic === 'realtime:thp-service-requests' && d.payload) { WSR.joined = d.payload.status === 'ok'; if (WSR.joined) WSR.retry = 0; }
    if (d.event === 'postgres_changes' || d.event === 'INSERT' || d.event === 'UPDATE') { clearTimeout(WSR.deb); WSR.deb = setTimeout(() => (/^#\/website/.test(location.hash) ? wsLoad(true) : wsCount()), 400); }
  };
  w.onclose = () => { clearInterval(WSR.hb); WSR.ws = null; WSR.joined = false; if (!document.hidden && wsAdmin()) WSR.t = setTimeout(wsRtOpen, Math.min(60000, 2000 * 2 ** WSR.retry++)); };
  w.onerror = () => {};
}
/* refresh: on focus/visibility, session change, and a light poll when realtime is not joined */
function wsWake() { if (!wsAdmin()) return; wsCount(); if (/^#\/website/.test(location.hash)) wsLoad(); wsRtOpen(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) wsRtClose(); else wsWake(); });
window.addEventListener('focus', wsWake);
window.addEventListener('online', wsWake);
setInterval(() => { if (!document.hidden && wsAdmin() && !WSR.joined) wsCount(); }, 120000);
if (window.THP_SB) THP_SB.onChange(() => { WS.rows = null; wsRtClose(); if (wsAdmin()) setTimeout(wsWake, 50); else wsSetNew(0); });
setTimeout(wsWake, 1200);

/* ---------- badge on Home tile, menu entry, Ecosystem tile ---------- */
function wsDom() {
  const n = wsAdmin() ? WS.newN : 0;
  document.querySelectorAll('[data-app="website"],#drawerNav [data-mod="website"],[data-eco="website"]').forEach(el => {
    let b = el.querySelector('.ws-badge');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'ws-badge'; el.appendChild(b); }
    b.textContent = n > 99 ? '99+' : String(n); b.setAttribute('aria-label', n + ' nieuw');
  });
}
if (typeof osAfterRender === 'function') { const _ar = osAfterRender; osAfterRender = function (mod) { _ar(mod); wsDom(); }; } // eslint-disable-line no-global-assign
setTimeout(wsDom, 0);

/* ---------- views ---------- */
const wsTile = (href, icon, label, sub, o = {}) => `<a class="thp-tile${o.cls ? ' ' + o.cls : ''}" href="${href}"${o.ext ? ' target="_blank" rel="noopener"' : ''}${o.id ? ` data-ws="${o.id}"` : ''}${o.off ? ' aria-disabled="true" tabindex="-1"' : ''}><span class="thp-tile__icon">${ic(icon)}</span><span class="thp-tile__label">${esc(label)}</span>${sub ? `<span class="thp-tile__sub">${esc(sub)}</span>` : ''}</a>`;
const wsPill = st => `<span class="ws-st ws-st--${esc(st)}">${esc(WS_STL[st] || st)}</span>`;
function wsList() {
  const rows = WS.rows || [], cnt = k => rows.filter(r => r.status === k).length;
  const list = rows.filter(r => !WS.f || r.status === WS.f);
  const chips = [['', 'Alle', rows.length], ...WS_ST.map(([k, l]) => [k, l, cnt(k)])];
  return `<div class="chips ws-chips" role="tablist">${chips.map(([k, l, n]) => `<button type="button" class="chip" role="tab" data-wsf="${k}" aria-selected="${WS.f === k}">${esc(l)}${rows.length ? ` <small>${n}</small>` : ''}</button>`).join('')}</div>
    ${WS.err ? `<p class="au-err">${esc(WS.err)}</p>` : ''}
    <div class="ws-list">${list.length ? list.map(r => `<a class="ws-card${r.status === 'new' ? ' is-new' : ''}" href="#/website/r/${esc(r.id)}" data-wsr="${esc(r.id)}">
      <span class="ws-c1"><b>${esc(r.name)}</b><time datetime="${esc(r.created_at)}">${wsAgo(r.created_at)}</time></span>
      <span class="ws-c2">${esc(wsSvc(r.service))}${r.preferred_date ? ' · ' + esc(wsD(r.preferred_date)) : ''}</span>
      <span class="ws-c3"><span class="ws-msg">${esc(r.message)}</span>${wsPill(r.status)}</span></a>`).join('') : `<div class="empty">${WS.busy || WS.rows === null ? 'Laden…' : 'Geen aanvragen'}</div>`}</div>`;
}
function wsDetail(id) {
  const r = (WS.rows || []).find(x => String(x.id) === String(id));
  if (!r) return `<div class="empty">${WS.busy || WS.rows === null ? 'Laden…' : 'Aanvraag niet gevonden'}</div>`;
  const kv = (l, v) => `<div class="ld-kv"><span>${l}</span><b>${v}</b></div>`;
  return `<div class="page-head app-head"><div class="eyebrow">${ic('inbox')} Aanvraag #${esc(r.id)}</div><h1 class="h1">${esc(r.name)}</h1></div>
    <div class="seg ws-seg" role="radiogroup" aria-label="Status">${WS_ST.map(([k, l]) => `<button type="button" role="radio" aria-checked="${r.status === k}" data-wss="${k}" data-id="${esc(r.id)}"${WS.saving ? ' disabled' : ''}>${esc(l)}</button>`).join('')}</div>
    <section class="card card-pad"><div class="ld-kvs ws-kvs">${kv('Dienst', esc(wsSvc(r.service)))}${kv('Voorkeursdatum', esc(wsD(r.preferred_date)))}${kv('Ontvangen', esc(wsDT(r.created_at)))}${kv('Taal', r.locale === 'en' ? 'EN' : 'NL')}${r.updated_at && r.updated_at !== r.created_at ? kv('Bijgewerkt', esc(wsDT(r.updated_at))) : ''}${kv('E-mail', `<a href="mailto:${esc(encodeURIComponent(r.email).replace(/%40/g, '@'))}">${esc(r.email)}</a>`)}</div></section>
    <section class="card card-pad ws-body"><p>${esc(r.message).replace(/\n/g, '<br>')}</p></section>
    <div class="btn-row"><a class="btn-primary btn-sm" href="mailto:${esc(encodeURIComponent(r.email).replace(/%40/g, '@'))}?subject=${esc(encodeURIComponent('THP · ' + wsSvc(r.service)))}">${ic('mail')} Mail</a><button type="button" class="btn-outline btn-sm" data-wsx="copy" data-v="${esc(r.email)}">${ic('copy')} E-mail kopiëren</button></div>`;
}
function wsHome() {
  return `<div class="page-head app-head"><div class="eyebrow">${ic('globe')} Website manager</div><h1 class="h1">Website</h1></div>
    <div class="thp-grid ws-grid">${wsTile(WS_SITE, 'globe', 'Live site', 'thp-website', { ext: true, id: 'site' })}${wsTile(WS_SITE + 'diensten.html', 'tag', 'Diensten', 'Aanvraagformulier', { ext: true, id: 'form' })}${wsTile(WS_REPO, 'git', 'Repo', 'GitHub', { ext: true, id: 'repo' })}</div>
    <div class="hub-sec"><span>Aanvragen</span>${WS.newN ? `<small>${WS.newN} nieuw</small>` : ''}</div>${wsList()}
    <div class="hub-sec"><span>Content</span></div>
    <div class="thp-grid ws-grid ws-soon" data-ws-section="content">${wsTile('#/website', 'tag', 'Diensten', 'Binnenkort', { off: true, id: 'c-diensten' })}${wsTile('#/website', 'cc', 'Prijzen', 'Binnenkort', { off: true, id: 'c-prijzen' })}${wsTile('#/website', 'cal', 'Events', 'Binnenkort', { off: true, id: 'c-events' })}</div>`;
}
function viewWebsite() {
  if (!wsAdmin()) return `<div class="page-head app-head"><h1 class="h1">Website</h1></div><div class="empty">${ic('lock')} Log in als admin</div><div class="btn-row"><a class="btn-primary btn-sm" href="#/m/14">Inloggen</a></div>`;
  if (WS.rows === null || Date.now() - WS.at > 15000) setTimeout(() => wsLoad(), 0);
  const m = location.hash.match(/^#\/website\/r\/([^/?#]+)/);
  return m ? wsDetail(decodeURIComponent(m[1])) : wsHome();
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-wsf]'); if (f) { WS.f = f.dataset.wsf; render(); return; }
  const s = e.target.closest('[data-wss]'); if (s) { wsStatus(s.dataset.id, s.dataset.wss); return; }
  const off = e.target.closest('.thp-tile[aria-disabled="true"]'); if (off) { e.preventDefault(); return; }
  const x = e.target.closest('[data-wsx="copy"]'); if (x) { (navigator.clipboard ? navigator.clipboard.writeText(x.dataset.v) : Promise.reject()).then(() => THP.ui.toast('Gekopieerd', { type: 'ok' }), () => THP.ui.toast('Kopiëren mislukt', { type: 'err' })); }
});
