/* THP OS · Ecosysteem → Widgets (#/ecosystem/widgets).
   One equal-size card per widget (CC, Quote, Leden): live preview, install, key management and a status line.
   Reuses widget.js (wgPreview, options, wgCopy, sync on/off, dpFetch/data-dpcopy, wgClip) and THP_SB for the members' own keys.
   Pure black & white: light #FFFFFF/#F2F2F2, dark #000000/#1C1C1C, alpha borders; red only on the dialog's danger button. */
'use strict';
const ECOW = { lang: 'nl', q: {}, qp: {}, keys: null, keysErr: '', busy: false, reveal: false, newKey: '', prog: null, progP: null };
const ECOW_MEMBERS_URL = 'https://truziqscripting.github.io/thp-members/#/a/widget';
const ECOW_RPC = WG.API.replace(/\/widget_snapshots$/, '/rpc/');
const ecowDay = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const ecowOn = () => /^#\/ecosystem\/widgets(\/|$)/.test(location.hash);
const ecowSB = () => (window.THP_SB && THP_SB.session ? THP_SB : null);
/* in-app dialog (ui.js); minimal in-app fallback if ui.js is missing. Never native confirm/alert. */
function ecowUi() {
  if (window.THP && THP.ui && THP.ui.confirm) return THP.ui;
  const open = (o, two) => new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'ui-dlg thp-dlg eco-dlg';
    d.innerHTML = `<form method="dialog" class="ui-sheet"><h3 class="ui-t"></h3><p class="ui-m"></p><div class="ui-btns">${two ? '<button value="0" class="ui-b no">Annuleren</button>' : ''}<button value="1" class="ui-b ui-ok ok${o.danger ? ' danger' : ''}"></button></div></form>`;
    d.querySelector('.ui-t').textContent = o.title || ''; d.querySelector('.ui-m').textContent = o.message || ''; d.querySelector('.ui-ok').textContent = o.confirm || 'OK';
    document.body.appendChild(d); d.addEventListener('close', () => { res(d.returnValue === '1'); d.remove(); });
    try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
  });
  return { confirm: o => open(o, true), alert: o => open(o, false).then(() => {}), toast: () => {} };
}
/* Daily Pulse of today via RPC daily_pulse_quote(p_lang, p_date) → {no,total,theme,text}; same quote as the CC and the push */
function ecowQuote(lang) {
  const k = lang + ':' + ecowDay();
  if (ECOW.q[k] || ECOW.qp[k]) return ECOW.q[k] || null;
  ECOW.qp[k] = fetch(ECOW_RPC + 'daily_pulse_quote', { method: 'POST', headers: { apikey: WG.PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_lang: lang, p_date: ecowDay() }) })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => { ECOW.q[k] = j && j.text ? j : { err: 'Geen quote' }; }, e => { ECOW.q[k] = { err: navigator.onLine ? 'Quote niet geladen' : 'Offline' }; })
    .then(() => { ECOW.qp[k] = null; ecowPaint(); });
  return null;
}
/* members' own widget keys (widget_keys via RLS; create_widget_key / revoke_widget_key RPC) */
async function ecowLoadKeys() {
  const SB = ecowSB(); if (!SB) { ECOW.keys = null; return; }
  try { ECOW.keys = await SB.rest('widget_keys?select=id,label,created_at,revoked_at&revoked_at=is.null&order=created_at.desc') || []; ECOW.keysErr = ''; }
  catch (e) { ECOW.keys = []; ECOW.keysErr = 'Sleutels niet geladen (' + (e.message || e) + ')'; }
  ecowPaint();
}
function ecowLoadProg() {
  const SB = ecowSB(); if (!SB || ECOW.progP) return;
  ECOW.progP = SB.rpc('my_progress').then(j => { ECOW.prog = j || null; }, () => { ECOW.prog = null; }).then(ecowPaint);
}
const ecowDate = t => t ? new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const ecowAgo = t => { if (!t) return 'nog nooit'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'zojuist' : m < 60 ? m + ' min geleden' : new Date(t).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const ecowMask = k => k ? k.slice(0, 8) + '…' + k.slice(-4) : '';
const ecowQno = lang => { const q = ECOW.q[lang + ':' + ecowDay()]; return q && q.no ? `#${q.no}/${q.total || 50}` : q && q.err ? '—' : '…'; };
const ecowStat = (k, v) => `<span class="eco-st"><span class="eco-st__k">${k}</span> <b>${v}</b></span>`;

/* ---------- previews ---------- */
function ecowQuotePrev(lang, dark) {
  const q = ECOW.q[lang + ':' + ecowDay()];
  const hd = `<div class="eco-q__hd">${wgLogo('mark', 'eco-mark')}<span>DAILY PULSE</span></div>`;
  const body = q && q.text ? `${hd}<div class="eco-q__tx">${esc(q.text)}</div><div class="eco-q__ft"><span>${esc(q.theme || 'Daily Pulse')}</span><span>${q.no}/${q.total || 50}</span></div>`
    : `${hd}<div class="eco-q__tx eco-mute">${q && q.err ? esc(q.err) : 'Quote van vandaag laden…'}</div>`;
  return `<div class="wgx-stage${dark ? ' dark' : ''}"><div class="eco-q${dark ? ' is-dark' : ''}" aria-label="Voorbeeld quote-widget">${body}</div></div>`;
}
function ecowMemberPrev(dark) {
  const p = ECOW.prog, live = !!p, h = (p && p.habits) || { active: 3, done_today: 2, best_streak: 5 }, t = (p && p.todos) || { open: 4, due_today: 1 };
  const tools = p && p.counts ? Object.values(p.counts).reduce((a, n) => a + (+n || 0), 0) : 12, streak = p ? p.streak || 0 : 5;
  const q = ECOW.q['nl:' + ecowDay()];
  return `<div class="wgx-stage${dark ? ' dark' : ''}"><div class="eco-m${dark ? ' is-dark' : ''}" aria-label="Voorbeeld ledenwidget">
    <div class="eco-m__hd"><span>${wgLogo('mark', 'eco-mark')}<i>${esc(live ? (p.name || 'Jij') : 'Voorbeeld')}</i></span><em>${live ? 'live' : 'voorbeeld'}</em></div>
    <div class="eco-m__row"><div><b>${streak}</b><small>streak</small></div><div><b>${h.done_today || 0}/${h.active || 0}</b><small>habits</small></div><div><b>${t.open || 0}</b><small>to-do's</small></div><div><b>${tools}</b><small>THP Tools</small></div></div>
    <div class="eco-m__q">${q && q.text ? esc(q.text) : 'Daily Pulse van vandaag'}</div></div></div>`;
}

/* ---------- cards ---------- */
function ecowCardCC(dark) {
  const s = wgLoad(), o = wgOpts();
  const keyCtl = s.key
    ? `<div class="eco-key"><code data-ecow="cckey">${esc(ECOW.reveal ? s.key : ecowMask(s.key))}</code>
       <button type="button" class="btn-outline btn-sm" data-ecow-act="reveal" aria-pressed="${ECOW.reveal}">${ECOW.reveal ? 'Verberg' : 'Toon'}</button>
       <button type="button" class="btn-outline btn-sm danger" data-wgact="off">${ic('x')} Intrekken</button></div>`
    : `<div class="eco-key"><span class="eco-mute">Nog geen sleutel</span><button type="button" class="btn-primary btn-sm" data-wgact="on">${ic('plus')} Sleutel maken</button></div>`;
  return `<section class="thp-tile eco-wcard" data-ecow-card="cc" aria-labelledby="ecoT-cc">
    <header class="eco-wcard__hd"><span class="thp-tile__icon">${ic('phone')}</span><div><h2 class="eco-wcard__t" id="ecoT-cc">CC-widget</h2><p class="eco-wcard__d">Taken, deadlines en notities</p></div></header>
    <div class="eco-prev" id="wgxPreview">${wgPreview(o)}</div>
    <details class="eco-more"><summary>Opties</summary><div class="wgx-opts">${['lang', 'theme', 'list', 'tasks', 'notes', 'size'].map(k => wgoSeg(k, o)).join('')}</div><p class="wgx-sum" id="wgxSum" aria-live="polite">${wgoSummary(o)}</p></details>
    <button type="button" class="wgx-copy" data-wgact="copy">${ic('copy')} Installeren: kopieer script</button>
    <details class="wg-manual eco-more"><summary>Handmatig kopiëren</summary><textarea id="wgScriptText" readonly rows="5" aria-label="Widget-script"></textarea></details>
    <div class="eco-sec">Sleutel</div>${keyCtl}
    <p class="eco-status" data-ecow="ccstatus">${ecowStat('Sleutel', s.key ? (s.on ? 'actief' : 'uit') : 'geen')} · ${ecowStat('Laatst gesynct', s.key ? (s.err ? esc(s.err) : ecowAgo(s.last)) : '—')} · ${ecowStat('Quote vandaag', `<span data-ecow="qno-nl">${ecowQno('nl')}</span>`)}</p>
  </section>`;
}
function ecowCardQuote(dark) {
  const L = ECOW.lang;
  return `<section class="thp-tile eco-wcard" data-ecow-card="quote" aria-labelledby="ecoT-q">
    <header class="eco-wcard__hd"><span class="thp-tile__icon">${ic('phone')}</span><div><h2 class="eco-wcard__t" id="ecoT-q">Quote-widget</h2><p class="eco-wcard__d">Daily Pulse</p></div></header>
    <div class="eco-prev" data-ecow="qprev">${ecowQuotePrev(L, dark)}</div>
    <div class="wgx-seg eco-lang" role="radiogroup" aria-label="Taal van de preview">${['nl', 'en'].map(l => `<button type="button" role="radio" data-ecow-lang="${l}" aria-checked="${L === l}">${l === 'nl' ? 'Nederlands' : 'English'}</button>`).join('')}</div>
    <button type="button" class="wgx-copy" data-dpcopy>${ic('copy')} Installeren: kopieer script</button>
    <div class="eco-links"><a class="btn-outline btn-sm" href="widget/quote.html" target="_blank" rel="noopener">${ic('chev')} Opties &amp; kopiëren</a><a class="btn-outline btn-sm" href="widget/THP-Quote.js" target="_blank" rel="noopener">${ic('down')} Bekijk script</a></div>
    <div class="eco-sec">Sleutel</div><div class="eco-key"><span class="eco-mute">Niet nodig</span></div>
    <p class="eco-status" data-ecow="qstatus">${ecowStat('Sleutel', 'niet nodig')} · ${ecowStat('Quote vandaag', `<span data-ecow="qno-${L}">${ecowQno(L)}</span>`)}</p>
  </section>`;
}
function ecowKeysHtml() {
  const SB = ecowSB();
  if (!SB) return `<div class="eco-key"><span class="eco-mute">Niet ingelogd</span></div>`;
  if (ECOW.keys === null) return `<div class="eco-key"><span class="eco-mute">Sleutels laden…</span></div>`;
  const list = ECOW.keys.map(k => `<li class="eco-kl"><span><b>${esc(k.label || 'Widget-sleutel')}</b><small>Gemaakt ${ecowDate(k.created_at)}</small></span>
    <button type="button" class="btn-outline btn-sm danger" data-ecow-act="mrevoke" data-id="${esc(k.id)}" data-label="${esc(k.label || 'Widget-sleutel')}">${ic('x')} Intrekken</button></li>`).join('');
  return `${ECOW.keysErr ? `<p class="eco-mute">${esc(ECOW.keysErr)}</p>` : ''}
    ${ECOW.newKey ? `<div class="eco-new"><p>Nieuwe sleutel, alleen nu zichtbaar:</p><code data-ecow="mnewkey">${esc(ECOW.newKey)}</code><div class="eco-links"><button type="button" class="btn-outline btn-sm" data-ecow-act="mcopy">${ic('copy')} Kopieer</button><button type="button" class="btn-ghost btn-sm" data-ecow-act="mhide">Verberg</button></div></div>` : ''}
    ${list ? `<ul class="eco-klist">${list}</ul>` : `<div class="eco-key"><span class="eco-mute">Nog geen eigen ledensleutel.</span></div>`}
    <button type="button" class="btn-outline btn-sm eco-mk" data-ecow-act="mcreate"${ECOW.busy ? ' disabled' : ''}>${ic('plus')} Sleutel maken</button>`;
}
function ecowCardMember(dark) {
  const n = ECOW.keys ? ECOW.keys.length : null;
  return `<section class="thp-tile eco-wcard" data-ecow-card="leden" aria-labelledby="ecoT-m">
    <header class="eco-wcard__hd"><span class="thp-tile__icon">${ic('users')}</span><div><h2 class="eco-wcard__t" id="ecoT-m">Ledenwidget</h2><p class="eco-wcard__d">Voortgang, habits, to-do's en Daily Pulse</p></div></header>
    <div class="eco-prev" data-ecow="mprev">${ecowMemberPrev(dark)}</div>
    <a class="wgx-copy" href="${ECOW_MEMBERS_URL}" target="_blank" rel="noopener">${ic('chev')} Open in de ledenapp</a>
    <div class="eco-sec">Jouw eigen ledensleutels</div><div data-ecow="mkeys">${ecowKeysHtml()}</div>
    <p class="eco-status" data-ecow="mstatus">${ecowStat('Sleutel', n === null ? (ecowSB() ? '…' : 'niet ingelogd') : n ? n + ' actief' : 'geen')} · ${ecowStat('Laatst gebruikt', 'niet bijgehouden')} · ${ecowStat('Quote vandaag', `<span data-ecow="qno-nl">${ecowQno('nl')}</span>`)}</p>
  </section>`;
}
const ecowDark = () => { const m = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); return m ? (parseInt(m[1], 16) + parseInt(m[2], 16) + parseInt(m[3], 16)) / 3 < 128 : matchMedia('(prefers-color-scheme: dark)').matches; };
function viewEcoWidgets() {
  ecowStyle(); wgxStyle();
  wgFetchScript().catch(() => {}); dpFetch().catch(() => {});
  ecowQuote('nl'); ecowQuote(ECOW.lang);
  if (ecowSB()) { if (ECOW.keys === null && !ECOW._kl) { ECOW._kl = 1; ecowLoadKeys().finally(() => { ECOW._kl = 0; }); } ecowLoadProg(); }
  const dark = ecowDark();
  return `<div class="eco-w${dark ? ' is-dark' : ''}"><div class="page-head eco-head"><div class="eyebrow">${ic('layers')} Ecosysteem</div><h1 class="h1">Widgets</h1>${wgLogo('word', 'eco-word')}</div>
    <div class="thp-grid eco-wgrid">${ecowCardCC(dark)}${ecowCardQuote(dark)}${ecowCardMember(dark)}</div></div>`;
}
/* targeted repaint (keeps open <details> and button feedback) */
function ecowPaint() {
  if (!ecowOn()) return; const dark = ecowDark();
  document.querySelectorAll('[data-ecow^="qno-"]').forEach(el => { el.textContent = ecowQno(el.dataset.ecow.slice(4)); });
  const qp = document.querySelector('[data-ecow="qprev"]'); if (qp) qp.innerHTML = ecowQuotePrev(ECOW.lang, dark);
  const mp = document.querySelector('[data-ecow="mprev"]'); if (mp) mp.innerHTML = ecowMemberPrev(dark);
  const mk = document.querySelector('[data-ecow="mkeys"]'); if (mk) mk.innerHTML = ecowKeysHtml();
  const ms = document.querySelector('[data-ecow="mstatus"]'), n = ECOW.keys ? ECOW.keys.length : null;
  if (ms) ms.innerHTML = `${ecowStat('Sleutel', n === null ? (ecowSB() ? '…' : 'niet ingelogd') : n ? n + ' actief' : 'geen')} · ${ecowStat('Laatst gebruikt', 'niet bijgehouden')} · ${ecowStat('Quote vandaag', `<span data-ecow="qno-nl">${ecowQno('nl')}</span>`)}`;
}
document.addEventListener('click', async e => {
  if (!ecowOn()) return;
  const lb = e.target.closest('[data-ecow-lang]');
  if (lb) { ECOW.lang = lb.dataset.ecowLang; document.querySelectorAll('[data-ecow-lang]').forEach(b => b.setAttribute('aria-checked', String(b === lb)));
    ecowQuote(ECOW.lang); const st = document.querySelector('[data-ecow="qstatus"]'); if (st) st.innerHTML = `${ecowStat('Sleutel', 'niet nodig')} · ${ecowStat('Quote vandaag', `<span data-ecow="qno-${ECOW.lang}">${ecowQno(ECOW.lang)}</span>`)}`; ecowPaint(); return; }
  const b = e.target.closest('[data-ecow-act]'); if (!b) return;
  const a = b.dataset.ecowAct, SB = ecowSB(), ui = ecowUi();
  if (a === 'reveal') { ECOW.reveal = !ECOW.reveal; render(); }
  else if (a === 'mhide') { ECOW.newKey = ''; ecowPaint(); }
  else if (a === 'mcopy') { wgClip(ECOW.newKey).then(ok => { if (ui.toast) ui.toast(ok ? 'Sleutel gekopieerd' : 'Kopiëren mislukt', { type: ok ? 'ok' : 'err' }); }); }
  else if (a === 'mcreate' && SB && !ECOW.busy) {
    if (!await ui.confirm({ title: 'Nieuwe widget-sleutel?', message: 'Je krijgt een sleutel voor je eigen ledenwidget. Hij is maar één keer zichtbaar en kan alleen jouw voortgang, habits en to-do\'s lezen.', confirm: 'Sleutel maken', cancel: 'Annuleren' })) return;
    ECOW.busy = true; ecowPaint();
    try { const k = await SB.rpc('create_widget_key', { p_label: 'THP OS' }); ECOW.newKey = typeof k === 'string' ? k : ''; await ecowLoadKeys(); }
    catch (err) { await ui.alert({ title: 'Sleutel maken mislukt', message: String(err.message || err) }); }
    ECOW.busy = false; ecowPaint();
  }
  else if (a === 'mrevoke' && SB) {
    if (!await ui.confirm({ title: 'Sleutel intrekken?', message: `"${b.dataset.label}" werkt daarna niet meer. Een widget met deze sleutel toont geen data meer tot je een nieuwe sleutel maakt.`, confirm: 'Intrekken', cancel: 'Annuleren', danger: true })) return;
    try { await SB.rpc('revoke_widget_key', { p_id: b.dataset.id }); ECOW.newKey = ''; await ecowLoadKeys(); if (ui.toast) ui.toast('Sleutel ingetrokken', { type: 'ok' }); }
    catch (err) { await ui.alert({ title: 'Intrekken mislukt', message: String(err.message || err) }); }
  }
});
if (window.THP_SB && THP_SB.onChange) THP_SB.onChange(() => { ECOW.keys = null; ECOW.prog = null; ECOW.progP = null; if (ecowOn()) render(); });

const ECOW_CSS = `
.eco-w{--eb:#FFFFFF;--es:#F2F2F2;--ef:#000000;--el:rgba(0,0,0,.12);--el2:rgba(0,0,0,.28);--em:rgba(0,0,0,.58)}
.eco-w.is-dark{--eb:#000000;--es:#1C1C1C;--ef:#FFFFFF;--el:rgba(255,255,255,.16);--el2:rgba(255,255,255,.34);--em:rgba(255,255,255,.62)}
.eco-lead{margin:-4px 0 14px;color:var(--em);font-size:15px;line-height:1.4}
.eco-wgrid.thp-grid{--tile-min:300px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:12px;align-items:stretch;margin:0 0 16px}
@media (min-width:1100px){.eco-wgrid.thp-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
/* card: works with tiles.css (.thp-tile hover) and without it (fallback below) */
.thp-tile.eco-wcard{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:10px;height:auto;min-width:0;overflow:visible;padding:14px;border-radius:18px;background:var(--eb);color:var(--ef);border:1px solid var(--el);box-shadow:0 1px 2px rgba(0,0,0,.05);text-align:left;font:inherit;line-height:1.4;
  transition:transform 160ms cubic-bezier(.34,1.56,.64,1),box-shadow 160ms ease,border-color 160ms ease}
.thp-tile.eco-wcard:active{transform:none}
@media (hover:hover) and (pointer:fine){.thp-tile.eco-wcard:hover{transform:translateY(-2px);border-color:var(--el2);box-shadow:0 8px 20px -10px rgba(0,0,0,.35)}}
@media (prefers-reduced-motion:reduce){.thp-tile.eco-wcard{transition:none}.thp-tile.eco-wcard:hover{transform:none}}
.eco-wcard__hd{display:flex;gap:10px;align-items:flex-start}
.eco-wcard .thp-tile__icon{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:var(--ef);color:var(--eb)}
.eco-wcard .thp-tile__icon .ic{width:19px;height:19px}
.eco-wcard__t{margin:0;font-family:var(--display);font-weight:600;font-size:18px;line-height:1.2}
.eco-wcard__d{margin:2px 0 0;font-size:13.5px;color:var(--em)}
.eco-prev{min-height:206px;display:flex;flex-direction:column;justify-content:center}
.eco-prev .wgx-stage{margin:0;min-height:206px;background:#F2F2F2}.eco-prev .wgx-stage.dark{background:#1C1C1C}
.eco-w .wgx-copy{text-decoration:none;margin-top:0;background:var(--ef);color:var(--eb);box-shadow:none}
.eco-w .wgx-copy.ok{background:var(--eb);color:var(--ef);box-shadow:inset 0 0 0 2px var(--ef)}.eco-w .wgx-copy.err{background:var(--es);color:var(--ef)}
.eco-w .wgx-opts{background:var(--es)}
.eco-w .wgx-seg{background:var(--es)}.eco-w .wgx-seg button{color:var(--ef);font-family:var(--body)}.eco-w .wgx-seg button[aria-checked=true]{background:var(--ef);color:var(--eb)}
.eco-more>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:600;font-size:14px;color:var(--ef)}
.eco-more textarea{width:100%;box-sizing:border-box;font-size:16px;border-radius:10px;border:1px solid var(--el);background:var(--es);color:var(--ef)}
.eco-sec{margin-top:4px;font-family:var(--display);font-weight:600;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--em)}
.eco-key{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:44px}
.eco-key code,.eco-new code{flex:1 1 140px;min-width:0;padding:10px;border-radius:10px;background:var(--es);color:var(--ef);font-size:13px;overflow-wrap:anywhere}
.eco-w .btn-sm,.eco-w .btn-outline,.eco-w .btn-primary,.eco-w .btn-ghost,.eco-w .wgx-copy,.eco-w .wgx-seg button{min-height:44px}
.eco-w .btn-outline{background:var(--eb);color:var(--ef);border:1px solid var(--el2)}.eco-w .btn-primary{background:var(--ef);color:var(--eb);border:1px solid var(--ef)}
.eco-w .btn-ghost{background:transparent;color:var(--ef)}
.eco-links{display:flex;flex-wrap:wrap;gap:8px}
.eco-klist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.eco-kl{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 6px 6px 10px;border-radius:12px;background:var(--es)}
.eco-kl small{display:block;color:var(--em);font-size:12px}
.eco-new{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:12px;border:1px solid var(--el2)}.eco-new p{margin:0;font-size:13px}
.eco-mk{align-self:flex-start}
.eco-mute{color:var(--em);font-size:13.5px}.eco-note{margin:0}
.eco-status{margin:auto 0 0;padding-top:10px;border-top:1px solid var(--el);font-size:12.5px;color:var(--em);line-height:1.6}
.eco-st b{color:var(--ef);font-weight:600}
.eco-lang{display:flex}
/* quote + member previews (pure black & white) */
.eco-q,.eco-m{box-sizing:border-box;width:min(330px,100%);min-height:160px;padding:14px 16px;border-radius:22px;background:#FFFFFF;color:#000000;box-shadow:0 10px 30px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:8px}
.eco-q.is-dark,.eco-m.is-dark{background:#000000;color:#FFFFFF}
.eco-q__th{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.55}
.eco-q__tx{font-family:var(--display);font-weight:600;font-size:18px;line-height:1.25;flex:1}
.eco-q__ft,.eco-m__hd{display:flex;justify-content:space-between;align-items:center;font-size:9.5px;font-weight:700;letter-spacing:.05em}
.eco-q__ft,.eco-m__hd em,.eco-m__hd i{opacity:.55}.eco-m__hd i{font-style:normal}
.eco-q__hd{display:flex;align-items:center;gap:8px;font-size:9.5px;font-weight:700;letter-spacing:.05em}.eco-q__hd span{opacity:.55}
.eco-m__hd>span{display:inline-flex;align-items:center;gap:7px}
.eco-mark{display:block;flex:none;width:27px;height:13px;color:currentColor}
.eco-word{display:block;width:150px;height:8px;margin-top:6px;color:var(--ef)}
.eco-m__hd em{font-style:normal}
.eco-m__row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.eco-m__row div{background:rgba(0,0,0,.06);border-radius:10px;padding:6px 7px}.eco-m.is-dark .eco-m__row div{background:#1C1C1C}
.eco-m__row b{display:block;font-size:16px;font-weight:800}.eco-m__row small{font-size:9.5px;opacity:.62}
.eco-m__q{font-size:12.5px;font-weight:600;line-height:1.3;opacity:.85}
.eco-w{padding-bottom:env(safe-area-inset-bottom,0px)}`;
function ecowStyle() { if (!document.getElementById('ecowStyle')) { const st = document.createElement('style'); st.id = 'ecowStyle'; st.textContent = ECOW_CSS; document.head.appendChild(st); } }
