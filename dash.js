/* THP OS · Dashboard 'Nu' (taken, nieuws, ecosysteem) + Chats-inbox (lid ↔ leader).
   Bron taken/nieuws (admin-only, nooit in deze publieke repo): kb_docs-rij slug 'cc-dashboard-v1' (data: {tasks, news, notion}) of een JSON-bestand
   (Importeren › bestand). Taken worden idempotent in de lokale takenlijst gezet: id 'nd-<hash titel>' of dezelfde titel = overslaan; nooit overschrijven of verwijderen.
   Nieuws = bron-nieuws + laatste Feed-posts. Chats: chat_channels kind='dm' (één per lid, RLS: admin ziet alles), berichten in chat_messages;
   ongelezen = berichten van het lid na het laatst geopende moment op dit apparaat. */
'use strict';
Object.assign(ICON, {
  chat: '<path d="M4.5 5.5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H10l-4.5 3.5V17h-1a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z"/>',
  send: '<path d="M4 12 20 4l-6 16-2.5-6.5z"/><path d="m11.5 13.5 3-3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5S9.6 5.9 12 3.5z"/>',
  feed: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  ext: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13M17 14v4.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1H10"/>'
});
const DASH_KEY = 'thp-dash-v1', DASH_SLUG = 'cc-dashboard-v1', CH_READ = 'thp-chat-read-v1';
const MEMBERS_URL = 'https://truziqscripting.github.io/thp-members/', SITE_URL = 'https://truziqscripting.github.io/thp-website/';
const dRd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const dWr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const DASH = { src: dRd(DASH_KEY, null), at: 0, busy: false, feed: null, chats: null, chAt: 0, chBusy: false, th: null, thBusy: false };
const dAdmin = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const dNorm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, ' ').trim();
const dHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
const dWait = t => !!t.waiting || /wacht op omar/i.test(t.status_src || '');
const dPrio = t => ({ P1: 1, P2: 2, P3: 3 })[t.priority] || 4;
const dTime = s => { const d = new Date(String(s).replace(' ', 'T')); if (isNaN(d)) return ''; const t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); };
const dFirst = b => { const p = String(b || '').trim().split(/\n{2,}/); return (p.length > 1 && p[0].length <= 90 && !p[0].includes('\n') ? p[0] : p[0].split('\n')[0]).slice(0, 90); };

/* ---- bron + import ---- */
function dashSet(data, from) {
  if (!data || !Array.isArray(data.tasks || data.news ? (data.tasks || []) : null)) return false;
  DASH.src = { tasks: data.tasks || [], news: data.news || [], notion: data.notion || '', from, at: Date.now() }; dWr(DASH_KEY, DASH.src); return true;
}
async function dashLoad(force) {
  if (DASH.busy || !dAdmin() || !navigator.onLine || (!force && Date.now() - DASH.at < 60000)) return;
  DASH.busy = true; DASH.at = Date.now();
  try { const r = await THP_SB.rest('kb_docs?select=data,version&slug=eq.' + DASH_SLUG); if (r && r[0]) dashSet(r[0].data || {}, 'kb'); } catch (e) {}
  try { DASH.feed = await THP_SB.rest('feed_posts?select=id,body,created_at,announcement,pinned&hidden=eq.false&order=created_at.desc&limit=5'); } catch (e) { DASH.feed = DASH.feed || []; }
  DASH.busy = false; chLoad(); render();
}
function dashPlan() {
  const src = DASH.src; if (!src) return [];
  const ids = new Set(state.tasks.map(t => t.id)), titles = new Set(state.tasks.map(t => dNorm(t.title))), seen = new Set();
  return (src.tasks || []).filter(t => t && t.title).map(t => ({ t, id: 'nd-' + dHash(dNorm(t.title)), n: dNorm(t.title) }))
    .filter(x => !ids.has(x.id) && !titles.has(x.n) && !seen.has(x.n) && seen.add(x.n))
    .map(({ t, id }) => { const wait = /wacht op omar/i.test(t.status || '') || t.owner === 'Omar';
      return { id, created: Date.now(), title: String(t.title).trim(), status: TASK_STATUSES.includes(t.status) ? t.status : 'Planned', deadline: t.deadline || '', pillar: '',
        desc: [t.priority, t.owner && 'Eigenaar: ' + t.owner, wait && 'Wacht op Omar', t.notion && 'Notion: ' + t.notion].filter(Boolean).join('\n'),
        priority: t.priority || '', owner: t.owner || '', waiting: wait, notion_url: t.notion || '', source: 'notion-dashboard' }; });
}
function dashImport() {
  const add = dashPlan(); if (!add.length) return THP.ui.toast('Alles staat er al in', { type: 'info' });
  add.forEach(t => state.tasks.push(t)); save(); render();
  if (window.THP_SYNC && THP_SYNC.enabled()) setTimeout(() => THP_SYNC.now(), 500);
  THP.ui.toast(`${add.length} ${add.length === 1 ? 'taak' : 'taken'} geïmporteerd`, { type: 'ok' });
}
async function dashFile(file) {
  let j; try { j = JSON.parse(await file.text()); } catch (e) { return THP.ui.alert({ title: 'Importeren', message: 'Geen geldig JSON-bestand.' }); }
  if (!dashSet(j, 'file')) return THP.ui.alert({ title: 'Importeren', message: 'Geen taken of nieuws gevonden.' });
  const n = dashPlan().length;
  if (n && await THP.ui.confirm({ title: 'Importeren', message: `${n} nieuwe ${n === 1 ? 'taak' : 'taken'}`, confirm: 'Importeren' })) dashImport(); else render();
}

/* ---- weergave ---- */
const dashNotion = () => (DASH.src && (DASH.src.notion || ((DASH.src.tasks || []).find(t => t.notion) || {}).notion)) || 'https://app.notion.com/';
const dRow = (o) => `<${o.href ? `a href="${esc(o.href)}"${o.ext ? ' target="_blank" rel="noopener"' : ''}` : `button type="button"${o.attrs || ''}`} class="dn-row${o.cls ? ' ' + o.cls : ''}"${o.href && o.attrs ? o.attrs : ''}>
  <span class="dn-ic">${o.icon}</span><span class="dn-tx"><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.right || ''}${o.ext ? ic('ext', 'dn-go') : ic('chev', 'dn-go')}</${o.href ? 'a' : 'button'}>`;
const dCount = n => n ? `<span class="dn-n">${n}</span>` : '';
function dashOpen() {
  return state.tasks.filter(t => t.status !== 'Completed').sort((a, b) => (dWait(b) - dWait(a)) || (dPrio(a) - dPrio(b)) || ((b.status === 'In Progress') - (a.status === 'In Progress')) || ((b.created || 0) - (a.created || 0)));
}
function dashNews() {
  const n = ((DASH.src && DASH.src.news) || []).map(x => ({ title: x.title, at: String(x.date || '').replace(' ', 'T'), href: '' }));
  const f = (DASH.feed || []).map(p => ({ title: dFirst(p.body), at: p.created_at, href: '#/leden/feed', feed: true }));
  return n.concat(f).filter(x => x.title).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5);
}
const chUnread = () => (DASH.chats || []).reduce((s, c) => s + c.unread, 0);
function dashNu() {
  if (dAdmin()) dashLoad();
  const plan = dashPlan(), open = dashOpen(), wait = open.filter(dWait).length, news = dashNews(), un = chUnread();
  const notion = dashNotion();
  return `<section class="card dn-card" id="dashNu"><div class="dn-h"><h2 class="h2">${ic('bolt')}Nu</h2></div>
    ${plan.length ? dRow({ icon: ic('dl'), title: 'Importeren', sub: `${plan.length} nieuwe ${plan.length === 1 ? 'taak' : 'taken'}`, attrs: ' data-dash="import"', cls: 'dn-imp' }) : ''}
    ${!DASH.src ? `<label class="dn-row dn-file"><span class="dn-ic">${ic('upload')}</span><span class="dn-tx"><b>Taken & nieuws</b><small>Bestand kiezen</small></span>${ic('chev', 'dn-go')}<input type="file" id="dashFile" accept=".json,application/json" hidden></label>` : ''}
    <div class="dn-sec"><span>Taken</span>${wait ? `<small>${wait} wacht op jou</small>` : ''}</div>
    <div class="dn-list">${open.slice(0, 6).map(t => `<button type="button" class="dn-row dn-task" data-act="edit" data-col="tasks" data-id="${esc(t.id)}"><span class="dn-ic">${taskCircle(t.status)}</span><span class="dn-tx"><b>${esc(t.title)}</b></span>${dWait(t) ? '<span class="dn-pill">Omar</span>' : t.priority ? `<span class="dn-p">${esc(t.priority)}</span>` : ''}</button>`).join('') || '<div class="dn-empty">Geen open taken</div>'}
      ${dRow({ icon: ic('tasks'), title: 'Alle taken', href: '#/m/09', right: dCount(open.length), attrs: ' data-tf="All"' })}</div>
    <div class="dn-sec"><span>Nieuws</span></div>
    <div class="dn-list">${news.map(x => `<${x.href ? `a href="${x.href}"` : 'div'} class="dn-row dn-news"><span class="dn-dot"></span><span class="dn-tx"><b>${esc(x.title)}</b></span><small class="dn-t">${esc(dTime(x.at))}</small></${x.href ? 'a' : 'div'}>`).join('') || '<div class="dn-empty">Geen nieuws</div>'}</div>
    <div class="dn-sec"><span>Ecosysteem</span></div>
    <div class="dn-list">
      ${dRow({ icon: ic('chat'), title: 'Chat', href: '#/chat', right: un ? `<span class="dn-badge">${un}</span>` : '' })}
      ${dRow({ icon: ic('feed'), title: 'Feed', href: '#/leden/feed', sub: DASH.feed && DASH.feed[0] ? dFirst(DASH.feed[0].body) : '' })}
      ${dRow({ icon: ic('users'), title: 'Ledenapp', href: MEMBERS_URL, ext: true })}
      ${dRow({ icon: ic('phone'), title: 'Widgets', href: '#/ecosystem/widgets' })}
      ${dRow({ icon: ic('layers'), title: 'Website manager', href: '#/website' })}
      ${dRow({ icon: ic('globe'), title: 'Website', href: SITE_URL, ext: true })}
      ${dRow({ icon: ic('doc'), title: 'Notion', href: notion, ext: true })}</div></section>`;
}
/* compacte regels op Home */
function dashHomeRows() {
  if (dAdmin()) dashLoad();
  const open = dashOpen(), wait = open.filter(dWait).length, un = chUnread(), plan = dashPlan().length, news = dashNews()[0];
  return `<section class="card dn-card dn-home"><div class="dn-list">
    ${dRow({ icon: ic('bolt'), title: 'Nu', href: '#/m/00', sub: [wait ? wait + ' wacht op jou' : open.length + ' open', plan ? plan + ' nieuw' : ''].filter(Boolean).join(' · ') })}
    ${dRow({ icon: ic('chat'), title: 'Chat', href: '#/chat', right: un ? `<span class="dn-badge">${un}</span>` : '' })}
    ${news ? dRow({ icon: ic('feed'), title: news.title, href: '#/m/00', sub: dTime(news.at) }) : ''}</div></section>`;
}

/* ---- Chats ---- */
const chRead = () => dRd(CH_READ, {});
async function chLoad(force) {
  if (DASH.chBusy || !dAdmin() || !navigator.onLine || (!force && Date.now() - DASH.chAt < 30000)) return;
  DASH.chBusy = true; DASH.chAt = Date.now(); DASH.chErr = '';
  try {
    const ch = await THP_SB.rest('chat_channels?select=id,member_id,created_at,member:profiles!chat_channels_member_id_fkey(display_name)&kind=eq.dm&order=created_at.desc&limit=500') || [];
    const ids = ch.map(c => c.id);
    const msgs = ids.length ? await THP_SB.rest(`chat_messages?select=id,channel_id,member_id,body,created_at&deleted=eq.false&channel_id=in.(${ids.join(',')})&order=created_at.desc&limit=2000`) || [] : [];
    const rd = chRead();
    DASH.chats = ch.map(c => { const m = msgs.filter(x => x.channel_id === c.id), t = rd[c.id] ? new Date(rd[c.id]) : 0;
      return { id: c.id, member_id: c.member_id, name: (c.member && c.member.display_name) || 'Lid', last: m[0] || null, at: m[0] ? m[0].created_at : c.created_at, unread: m.filter(x => x.member_id === c.member_id && new Date(x.created_at) > t).length }; })
      .sort((a, b) => new Date(b.at) - new Date(a.at));
  } catch (e) { DASH.chats = DASH.chats || []; DASH.chErr = typeof ldErr === 'function' ? ldErr(e) : String(e.message || e); }
  DASH.chBusy = false; render();
}
async function chThread(id, quiet) {
  if (DASH.thBusy) return; DASH.thBusy = true;
  try { const rows = await THP_SB.rest(`chat_messages?select=id,member_id,body,created_at&deleted=eq.false&channel_id=eq.${encodeURIComponent(id)}&order=created_at.asc&limit=500`) || [];
    const changed = !DASH.th || DASH.th.id !== id || DASH.th.rows.length !== rows.length; DASH.th = { id, rows };
    const rd = chRead(); rd[id] = new Date().toISOString(); dWr(CH_READ, rd); const c = (DASH.chats || []).find(x => x.id === id); if (c) c.unread = 0;
    if (changed || !quiet) { render(); const b = document.querySelector('.ch-msgs'); if (b) b.scrollTop = b.scrollHeight; window.scrollTo(0, document.body.scrollHeight); }
  } catch (e) { DASH.th = { id, rows: [], err: String(e.message || e) }; render(); }
  DASH.thBusy = false;
}
let chPoll = null;
/* push-links: ./#/chat/<id> (canoniek, CC + ledenapp); oude #/chats(/<id>) wordt doorgestuurd */
const chAlias = () => { if (/^#\/chats(\/|$)/.test(location.hash)) { location.replace(location.hash.replace(/^#\/chats/, '#/chat')); return true; } return false; };
chAlias();
function viewChats() {
  if (!dAdmin()) return `<div class="page-head app-head"><h1 class="h1">Chat</h1></div>${typeof authForm === 'function' ? authForm('Chat') : ''}`;
  const m = location.hash.match(/^#\/chat\/([\w-]+)/);
  if (DASH.chats === null || !m) chLoad();
  if (!m) {
    const L = DASH.chats;
    return `<div class="page-head app-head ch-top"><h1 class="h1">Chat</h1><button type="button" class="icon-btn" data-ch="refresh" aria-label="Vernieuwen">${ic('refresh')}</button></div>
      ${DASH.chErr ? `<p class="au-err" role="alert">${esc(DASH.chErr)}</p>` : ''}
      <section class="card dn-card"><div class="dn-list">${L ? L.map(c => `<a class="dn-row ch-row${c.unread ? ' is-new' : ''}" href="#/chat/${esc(c.id)}"><span class="ch-av">${esc(c.name.charAt(0).toUpperCase())}</span><span class="dn-tx"><b>${esc(c.name)}</b><small>${c.last ? (c.last.member_id === c.member_id ? '' : 'Jij: ') + esc(c.last.body.slice(0, 70)) : ''}</small></span><span class="ch-meta"><small>${c.last ? esc(dTime(c.last.created_at)) : ''}</small>${c.unread ? `<span class="dn-badge">${c.unread}</span>` : ''}</span></a>`).join('') || '<div class="dn-empty">Nog geen gesprekken</div>' : '<div class="dn-empty">Laden…</div>'}</div></section>`;
  }
  const id = m[1], c = (DASH.chats || []).find(x => x.id === id), th = DASH.th && DASH.th.id === id ? DASH.th : null;
  if (!th) chThread(id);
  let day = '';
  return `<div class="page-head app-head ch-top"><span class="ch-av">${esc((c ? c.name : 'L').charAt(0).toUpperCase())}</span><h1 class="h1">${esc(c ? c.name : 'Gesprek')}</h1></div>
    <section class="card ch-msgs">${th ? (th.err ? `<p class="au-err">${esc(th.err)}</p>` : th.rows.map(x => { const d = new Date(x.created_at).toDateString(), sep = d !== day; day = d; const own = !c || x.member_id !== c.member_id;
      return `${sep ? `<div class="ch-day">${esc(new Date(x.created_at).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' }))}</div>` : ''}<div class="ch-msg${own ? ' own' : ''}"><div class="ch-b">${esc(x.body).replace(/\n/g, '<br>')}</div><small>${esc(new Date(x.created_at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }))}</small></div>`; }).join('') || '<div class="dn-empty">Nog geen berichten</div>') : '<div class="dn-empty">Laden…</div>'}</section>
    <form class="ch-form" data-chreply="${esc(id)}"><input name="m" maxlength="2000" autocomplete="off" enterkeyhint="send" placeholder="Bericht" aria-label="Bericht"><button class="btn-primary ch-send" aria-label="Versturen">${ic('send')}</button></form>`;
}
document.addEventListener('click', e => {
  const d = e.target.closest('[data-dash]'); if (d && d.dataset.dash === 'import') { e.preventDefault(); dashImport(); return; }
  const c = e.target.closest('[data-ch]'); if (c) { e.preventDefault(); DASH.chAt = 0; chLoad(true); }
});
document.addEventListener('change', e => { if (e.target.id === 'dashFile' && e.target.files[0]) { dashFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-chreply]'); if (!f) return; e.preventDefault();
  const body = f.m.value.trim(), id = f.dataset.chreply; if (!body) return;
  const btn = f.querySelector('button'); btn.disabled = true;
  try { await THP_SB.rest('chat_messages', { method: 'POST', body: { channel_id: id, member_id: THP_SB.uid(), body }, prefer: 'return=minimal' }); f.m.value = ''; DASH.th = null; await chThread(id); DASH.chAt = 0; chLoad(); }
  catch (er) { THP.ui.toast('Versturen mislukt: ' + (er.message || er), { type: 'err' }); }
  btn.disabled = false; const i = document.querySelector('[data-chreply] input'); if (i) i.focus();
});
window.addEventListener('hashchange', () => { if (chAlias()) return; clearInterval(chPoll); chPoll = null; const m = location.hash.match(/^#\/chat\/([\w-]+)/); if (m) chPoll = setInterval(() => { if (document.visibilityState === 'visible') chThread(m[1], true); }, 15000); });
if (window.THP_SB) THP_SB.onChange(() => { DASH.at = 0; DASH.chAt = 0; DASH.chats = null; DASH.th = null; });
THP_APPS.push({ id: 'chat', category: 'core', parent: 'ecosystem', name: 'Chat', icon: 'chat', route: '#/chat', entry: 'viewChats', match: /^#\/chat(\/|$)/, desc: 'Leden ↔ leader' });
window.THP_DASH = { load: dashLoad, plan: dashPlan, import: dashImport, set: dashSet, chats: chLoad };
