/* THP OS · Website (#/website): website stats and the Apply Now dashboard on public.applications (same Supabase project).
   Admin only via RLS (private.is_admin()): SELECT all rows, UPDATE status + reviewed_by/reviewed_at (set together) and admin_notes.
   Status: nieuw | in_behandeling | goedgekeurd | afgewezen. source = 'website' or 'website:<dienst>' (max 40); the dienst is shown as label and filter.
   New-count badge on the Home tile, the menu entry, the Ecosystem tile and the PWA app badge; refreshed on focus/visibility and via Supabase Realtime
   (postgres_changes, RLS-filtered) with a light poll. No SDK, anon key from THP_SB only. The old service_requests table (dropped by THP Database) is not used. */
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
const WS_T = 'applications';
const WS_ST = [['nieuw', 'Nieuw'], ['in_behandeling', 'In behandeling'], ['goedgekeurd', 'Goedgekeurd'], ['afgewezen', 'Afgewezen']];
const WS_STL = Object.fromEntries(WS_ST);
/* oudere Engelse statuswaarden alleen voor weergave; opslaan schrijft altijd de Nederlandse waarde (de sign-up gate vereist exact 'goedgekeurd') */
const WS_OLD = { accepted: 'goedgekeurd', approved: 'goedgekeurd', rejected: 'afgewezen', declined: 'afgewezen', pending: 'in_behandeling', reviewing: 'in_behandeling', new: 'nieuw' };
const wsSt = s => WS_OLD[String(s || '').toLowerCase()] || s;
Object.keys(WS_OLD).forEach(k => { WS_STL[k] = WS_STL[WS_OLD[k]]; });
const WS_SVC = { 'intro-protocol': 'Intro Protocol', 'the-pulse-within': 'The Pulse Within', 'thp-experience': 'THP Experience', 'thp-experiences': 'THP Experience', coaching: 'Coaching', lifestyle: 'Lifestyle', 'events-meetups': 'Events en meetups', events: 'Events', community: 'Community', apparel: 'Apparel', pulse: 'Pulse', academy: 'Academy', members: 'Members' };
/* goal = pijler (nieuw: academy, lifestyle, movement, coaching; oud: cursus- en dienstslugs); onbekend blijft zoals het is */
const WS_PIL = ['Academy', 'Lifestyle', 'Movement', 'Coaching'];
const WS_GOAL = { academy: 'Academy', lifestyle: 'Lifestyle', movement: 'Movement', coaching: 'Coaching', 'intro-protocol': 'Academy', 'the-pulse-within': 'Academy', 'thp-experience': 'Academy', 'thp-experiences': 'Academy', 'events-meetups': 'Movement', community: 'Movement' };
const wsPil = g => { const v = String(g || '').trim(); return v ? WS_GOAL[v.toLowerCase()] || v : ''; };
const WS_COLS = 'id,created_at,full_name,email,phone,instagram,age,city,motivation,goal,consent,source,status,reviewed_by,reviewed_at,admin_notes';
const WS = { rows: null, err: '', busy: false, f: '', d: '', newN: +(localStorage.getItem('thp-ws-new') || 0) || 0, at: 0, saving: 0 };
window.WS_NEW = () => WS.newN;
const wsAdmin = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const wsErr = e => { const m = String(e && e.message || e); return /42501|permission|admin only|row-level/i.test(m) || (e && e.status === 403) ? 'Geen rechten.' : /failed to fetch|network/i.test(m) ? 'Geen verbinding.' : m; };
const wsAgo = t => { if (!t) return ''; const s = (Date.now() - new Date(t)) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + 'm' : s < 86400 ? Math.round(s / 3600) + 'u' : s < 86400 * 30 ? Math.round(s / 86400) + 'd' : new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); };
const wsDT = t => t ? new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
/* 'website:thp-experience' → dienst 'thp-experience'; 'website' → '' */
const wsSvcKey = src => { const m = String(src || '').match(/^[^:]*:(.+)$/); return m ? m[1].trim().toLowerCase() : ''; };
const wsSvc = k => k ? (WS_SVC[k] || (k.charAt(0).toUpperCase() + k.slice(1)).replace(/[-_]+/g, ' ')) : '';
const wsSrc = src => { const b = String(src || '').split(':')[0]; return b ? b.charAt(0).toUpperCase() + b.slice(1) : ''; };
const wsMail = e => encodeURIComponent(e || '').replace(/%40/g, '@');
const wsIg = h => String(h || '').trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '');
const wsNewOf = rows => rows.filter(r => wsSt(r.status) === 'nieuw').length;

/* ---------- data ---------- */
function wsSetNew(n) {
  n = Math.max(0, n | 0); if (WS.rows && wsNewOf(WS.rows) !== n) WS.at = 0; // list is stale
  if (n === WS.newN) return wsDom();
  WS.newN = n; try { localStorage.setItem('thp-ws-new', String(n)); } catch (e) {}
  if (typeof render === 'function' && (typeof isHomeHash === 'function' && isHomeHash(location.hash) || /^#\/ecosystem\/?$/.test(location.hash))) render(); else wsDom();
  if (typeof iosBadge === 'function') iosBadge();
}
async function wsCount() {
  if (!wsAdmin() || !navigator.onLine) return;
  try { const r = await THP_SB.rest(WS_T + '?select=id&status=eq.nieuw&limit=1000'); wsSetNew((r || []).length); } catch (e) {}
}
async function wsLoad(force) {
  if (!wsAdmin() || WS.busy || (!force && WS.rows && Date.now() - WS.at < 15000)) return;
  WS.busy = true; WS.err = '';
  try { WS.rows = await THP_SB.rest(WS_T + '?select=' + WS_COLS + '&order=created_at.desc&limit=500') || []; WS.at = Date.now(); wsSetNew(wsNewOf(WS.rows)); }
  catch (e) { WS.err = wsErr(e); WS.rows = WS.rows || []; }
  WS.busy = false; if (/^#\/website/.test(location.hash) && !(document.activeElement && document.activeElement.id === 'wsNotes')) render();
}
async function wsPatch(row, body) {
  const r = await THP_SB.rest(WS_T + '?id=eq.' + encodeURIComponent(row.id) + '&select=' + WS_COLS, { method: 'PATCH', prefer: 'return=representation', body });
  if (!r || !r.length) { const e = new Error('Geen rechten.'); e.status = 403; throw e; }
  Object.assign(row, r[0]);
}
/* status change also stamps the reviewer (auth.uid() of this session) and the time */
async function wsStatus(id, st) {
  const row = (WS.rows || []).find(r => String(r.id) === String(id)); if (!row || wsSt(row.status) === st || !WS_ST.some(x => x[0] === st) || WS.saving) return;
  const uid = THP_SB.uid(); if (!uid) return;
  const prev = { status: row.status, reviewed_by: row.reviewed_by, reviewed_at: row.reviewed_at };
  Object.assign(row, { status: st, reviewed_by: uid, reviewed_at: new Date().toISOString() }); WS.saving = row.id; render();
  try { await wsPatch(row, { status: st, reviewed_by: uid, reviewed_at: row.reviewed_at }); THP.ui.toast(WS_STL[st], { type: 'ok' }); }
  catch (e) { Object.assign(row, prev); THP.ui.alert({ title: 'Status niet gewijzigd', message: wsErr(e) }); }
  WS.saving = 0; wsSetNew(wsNewOf(WS.rows || [])); render();
}
async function wsNotes(id) {
  const row = (WS.rows || []).find(r => String(r.id) === String(id)), ta = document.getElementById('wsNotes'); if (!row || !ta || WS.saving) return;
  const v = ta.value.trim() || null; if (v === (row.admin_notes || null)) return THP.ui.toast('Opgeslagen', { type: 'ok' });
  WS.saving = row.id; const btn = document.querySelector('[data-wsn]'); if (btn) btn.disabled = true;
  try { await wsPatch(row, { admin_notes: v }); THP.ui.toast('Opgeslagen', { type: 'ok' }); }
  catch (e) { THP.ui.alert({ title: 'Notitie niet opgeslagen', message: wsErr(e) }); }
  WS.saving = 0; if (btn) btn.disabled = false;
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
    wsRtSend({ topic: 'realtime:thp-applications', event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: '*', schema: 'public', table: WS_T }] }, access_token: tok } });
    WSR.hb = setInterval(() => wsRtSend({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25000);
  };
  w.onmessage = m => {
    let d; try { d = JSON.parse(m.data); } catch (e) { return; }
    if (d.event === 'phx_reply' && d.topic === 'realtime:thp-applications' && d.payload) { WSR.joined = d.payload.status === 'ok'; if (WSR.joined) WSR.retry = 0; }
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
setInterval(() => { if (!document.hidden && wsAdmin()) wsCount(); }, 120000);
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
const wsTile = (href, icon, label, sub, o = {}) => `<a class="thp-tile${o.cls ? ' ' + o.cls : ''}" href="${href}"${o.ext ? ' target="_blank" rel="noopener"' : ''}${o.id ? ` data-ws="${o.id}"` : ''}><span class="thp-tile__icon">${ic(icon)}</span><span class="thp-tile__label">${esc(label)}</span>${sub ? `<span class="thp-tile__sub">${esc(sub)}</span>` : ''}</a>`;
const wsPill = s0 => { const st = wsSt(s0); return `<span class="ws-st ws-st--${esc(st)}">${esc(WS_STL[st] || st)}</span>`; };
/* stats that the chips do not show already: intake per period, number of diensten, median response time (created to reviewed) */
const wsDur = ms => { const h = ms / 3600000; return h < 1 ? Math.max(1, Math.round(ms / 60000)) + 'm' : h < 48 ? Math.round(h) + 'u' : Math.round(h / 24) + 'd'; };
function wsStats(rows) {
  const ago = d => Date.now() - d * 86400000, rt = rows.filter(r => r.reviewed_at).map(r => new Date(r.reviewed_at) - new Date(r.created_at)).filter(x => x >= 0).sort((a, b) => a - b);
  const med = rt.length ? wsDur(rt.length % 2 ? rt[rt.length >> 1] : (rt[rt.length / 2 - 1] + rt[rt.length / 2]) / 2) : '0';
  const S = [['7 dagen', rows.filter(r => new Date(r.created_at) >= ago(7)).length], ['30 dagen', rows.filter(r => new Date(r.created_at) >= ago(30)).length], ['Pijlers', new Set(rows.map(r => wsPil(r.goal)).filter(Boolean)).size], ['Reactietijd', med]];
  return `<div class="ws-stats">${S.map(([l, n]) => `<div class="ws-stat"><b>${WS.rows === null ? '' : n}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
}
function wsList() {
  const rows = WS.rows || [], cnt = k => rows.filter(r => wsSt(r.status) === k).length;
  const pset = new Set(rows.map(r => wsPil(r.goal)).filter(Boolean)), pils = [...WS_PIL.filter(x => pset.has(x)), ...[...pset].filter(x => !WS_PIL.includes(x)).sort()];
  if (WS.d && !pils.includes(WS.d)) WS.d = '';
  const list = rows.filter(r => (!WS.f || wsSt(r.status) === WS.f) && (!WS.d || wsPil(r.goal) === WS.d));
  const chips = [['', 'Alle', rows.length], ...WS_ST.map(([k, l]) => [k, l, cnt(k)])];
  return `<div class="chips ws-chips" role="tablist" aria-label="Status">${chips.map(([k, l, n]) => `<button type="button" class="chip" role="tab" data-wsf="${k}" aria-selected="${WS.f === k}">${esc(l)} <small>${n}</small></button>`).join('')}</div>
    ${pils.length > 1 ? `<div class="chips ws-chips ws-svc" role="tablist" aria-label="Pijler">${[['', 'Alle pijlers'], ...pils.map(k => [k, k])].map(([k, l]) => `<button type="button" class="chip" role="tab" data-wsd="${esc(k)}" aria-selected="${WS.d === k}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${WS.err ? `<p class="au-err">${esc(WS.err)}</p>` : ''}
    <div class="ws-list">${list.length ? list.map(r => { const sv = wsPil(r.goal) || wsSvc(wsSvcKey(r.source)); return `<a class="ws-card${wsSt(r.status) === 'nieuw' ? ' is-new' : ''}" href="#/website/r/${esc(r.id)}" data-wsr="${esc(r.id)}">
      <span class="ws-c1"><b>${esc(r.full_name)}</b><time datetime="${esc(r.created_at)}">${wsAgo(r.created_at)}</time></span>
      <span class="ws-c2">${sv ? `<span class="ws-tag">${esc(sv)}</span>` : ''}${r.city ? `<span>${esc(r.city)}</span>` : ''}${r.age ? `<span>${esc(String(r.age))}</span>` : ''}</span>
      <span class="ws-c3"><span class="ws-msg">${esc(r.motivation)}</span>${wsPill(r.status)}</span></a>`; }).join('') : `<div class="empty ws-empty">${ic('inbox')} ${WS.busy || WS.rows === null ? 'Laden' : 'Geen aanmeldingen'}</div>`}</div>`;
}
/* delete an application (admin-only DELETE policy on applications); return=representation shows whether RLS actually removed the row */
async function wsDelete(id) {
  const row = (WS.rows || []).find(r => String(r.id) === String(id)); if (!row || WS.saving) return;
  if (!await THP.ui.confirm({ title: 'Aanvraag verwijderen?', message: (row.full_name || 'Deze aanvraag') + ' wordt definitief verwijderd.', confirm: 'Verwijderen', danger: true })) return;
  WS.saving = row.id; render();
  try {
    const r = await THP_SB.rest(WS_T + '?id=eq.' + encodeURIComponent(row.id) + '&select=id', { method: 'DELETE', prefer: 'return=representation' });
    if (!r || !r.length) { const e = new Error('Geen rechten.'); e.status = 403; throw e; }
    WS.rows = (WS.rows || []).filter(x => String(x.id) !== String(row.id)); WS.saving = 0; wsSetNew(wsNewOf(WS.rows));
    THP.ui.toast('Aanvraag verwijderd', { type: 'ok' });
    if (/^#\/website\/r\//.test(location.hash)) location.hash = '#/website'; else render();
  } catch (e) { WS.saving = 0; render(); THP.ui.alert({ title: 'Niet verwijderd', message: wsErr(e) }); }
}
function wsDetail(id) {
  const r = (WS.rows || []).find(x => String(x.id) === String(id));
  if (!r) return `<div class="empty">${WS.busy || WS.rows === null ? 'Laden' : 'Aanmelding niet gevonden'}</div>`;
  const kv = (l, v) => v ? `<div class="ld-kv"><span>${l}</span><b>${v}</b></div>` : '';
  const ig = wsIg(r.instagram), me = THP_SB.uid();
  const rev = r.reviewed_by ? (r.reviewed_by === me ? 'Jij' : esc(String(r.reviewed_by).slice(0, 8))) : '';
  return `<div class="page-head app-head"><div class="eyebrow">${ic('inbox')} Apply Now</div><h1 class="h1">${esc(r.full_name)}</h1></div>
    <div class="seg ws-seg" role="radiogroup" aria-label="Status">${WS_ST.map(([k, l]) => `<button type="button" role="radio" aria-checked="${wsSt(r.status) === k}" data-wss="${k}" data-id="${esc(r.id)}"${WS.saving ? ' disabled' : ''}>${esc(l)}</button>`).join('')}</div>
    <section class="card card-pad"><div class="ld-kvs ws-kvs">${kv('Pijler', esc(wsPil(r.goal)))}${kv('Dienst', esc(wsSvc(wsSvcKey(r.source))))}${kv('Ontvangen', esc(wsDT(r.created_at)))}
      ${kv('E-mail', `<a href="mailto:${esc(wsMail(r.email))}">${esc(r.email)}</a>`)}${kv('Telefoon', r.phone ? `<a href="tel:${esc(String(r.phone).replace(/[^\d+]/g, ''))}">${esc(r.phone)}</a>` : '')}
      ${kv('Instagram', ig ? `<a href="https://instagram.com/${esc(encodeURIComponent(ig))}" target="_blank" rel="noopener">@${esc(ig)}</a>` : '')}${kv('Leeftijd', r.age ? esc(String(r.age)) : '')}${kv('Stad', esc(r.city || ''))}
      ${kv('Bron', esc(wsSrc(r.source)))}${kv('Voorwaarden', r.consent ? 'Akkoord' : 'Nee')}${kv('Beoordeeld door', rev)}${kv('Beoordeeld op', esc(wsDT(r.reviewed_at)))}</div></section>
    <section class="card card-pad ws-body"><h3>Motivatie</h3><p>${esc(r.motivation).replace(/\n/g, '<br>')}</p></section>
    <section class="card card-pad ws-notes"><label class="au-f"><span>Notities</span><textarea id="wsNotes" rows="3" maxlength="2000" aria-label="Notities">${esc(r.admin_notes || '')}</textarea></label>
      <div class="btn-row"><button type="button" class="btn-outline btn-sm" data-wsn="${esc(r.id)}">Opslaan</button></div></section>
    <div class="btn-row"><a class="btn-primary btn-sm" href="mailto:${esc(wsMail(r.email))}?subject=${esc(encodeURIComponent('THP Apply Now'))}">${ic('mail')} Mail</a><button type="button" class="btn-outline btn-sm" data-wsx="copy" data-v="${esc(r.email)}">${ic('copy')} Kopieer e-mail</button></div>
    <div class="btn-row ws-delrow"><button type="button" class="btn-sm ws-del" data-wsdel="${esc(r.id)}"${WS.saving ? ' disabled' : ''}>${ic('trash')} Verwijderen</button></div>`;
}
function wsHome() {
  const rows = WS.rows || [];
  return `<div class="page-head app-head"><div class="eyebrow">${ic('globe')} Website</div><h1 class="h1">Website</h1></div>
    <div class="thp-grid ws-grid">${wsTile(WS_SITE, 'globe', 'Live site', 'thp-website', { ext: true, id: 'site' })}${wsTile(WS_REPO, 'git', 'Repo', 'GitHub', { ext: true, id: 'repo' })}</div>
    ${wsStats(rows)}
    <div class="hub-sec"><span>Apply Now</span></div>${wsList()}`;
}
function viewWebsite() {
  if (!wsAdmin()) return `<div class="page-head app-head"><h1 class="h1">Website</h1></div><div class="empty">${ic('lock')} Log in als admin</div><div class="btn-row"><a class="btn-primary btn-sm" href="#/m/14">Inloggen</a></div>`;
  if (WS.rows === null || Date.now() - WS.at > 15000) setTimeout(() => wsLoad(), 0);
  const m = location.hash.match(/^#\/website\/r\/([^/?#]+)/);
  return m ? wsDetail(decodeURIComponent(m[1])) : wsHome();
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-wsf]'); if (f) { WS.f = f.dataset.wsf; render(); return; }
  const d = e.target.closest('[data-wsd]'); if (d) { WS.d = d.dataset.wsd; render(); return; }
  const s = e.target.closest('[data-wss]'); if (s) { wsStatus(s.dataset.id, s.dataset.wss); return; }
  const n = e.target.closest('[data-wsn]'); if (n) { wsNotes(n.dataset.wsn); return; }
  const del = e.target.closest('[data-wsdel]'); if (del) { wsDelete(del.dataset.wsdel); return; }
  const x = e.target.closest('[data-wsx="copy"]'); if (x) { (navigator.clipboard ? navigator.clipboard.writeText(x.dataset.v) : Promise.reject()).then(() => THP.ui.toast('Gekopieerd', { type: 'ok' }), () => THP.ui.toast('Kopiëren mislukt', { type: 'err' })); }
});
