/* THP OS · Leden: admin members dashboard on the THP member database (Supabase, via THP_SB; admin only via RLS/RPC).
   Private member content (notes, to-dos, Academy entries) is never read — only counts from admin RPCs. */
'use strict';
const LD = { tab: 'members', q: '', role: '', pillar: '', mem: '', members: null, stats: null, err: '', prog: {}, mod: 'posts', events: null, ev: null, evMsg: '', posts: null, comments: null, chats: null, dels: null, busy: false, draft: { title: '', body: '', link: '', pillar: '', announcement: false, pinned: false, push: true }, edit: null, msg: '' };
const LD_PILLARS = ['Academy', 'Lifestyle', 'Movement'], LD_ROLES = ['lid', 'leader', 'admin'], LD_TOOLS = { map: 'Pulse Mapping', moment: 'Moment Timeline', trigger: 'Trigger Journal', story: 'Story Reflection', daily: 'Daily Reflection', challenge: 'Challenges' };
const ldAgo = t => { if (!t) return '—'; const s = (Date.now() - new Date(t)) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + 'm' : s < 86400 ? Math.round(s / 3600) + 'u' : s < 86400 * 60 ? Math.round(s / 86400) + 'd' : new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: '2-digit' }); };
/* Feed-opmaak (zoals de ledenapp leest): titel + lege regel + tekst + lege regel + link (https:// of #/-deeplink) */
const LD_LINK = /^(https:\/\/\S+|\.?\/?#\/[\w\/-]*)$/;
const ldParse = b => { const p = String(b || '').replace(/\r/g, '').trim().split(/\n{2,}/); let title = '', link = '';
  if (p.length > 1 && LD_LINK.test(p[p.length - 1].trim())) link = p.pop().trim(); if (p.length > 1 && p[0].length <= 90 && !p[0].includes('\n')) title = p.shift(); return { title, body: p.join('\n\n'), link }; };
const ldJoin = d => [d.title, d.body, d.link].map(x => String(x || '').trim()).filter(Boolean).join('\n\n');
const ldDate = t => t ? new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const ldName = m => m ? (m.display_name || (m.email || '').split('@')[0] || 'Lid') : 'Lid';
const ldErr = e => { const m = String(e && e.message || e); return /admin only|42501|permission/i.test(m) ? 'Geen admin-rechten voor deze gegevens.' : /failed to fetch|network/i.test(m) ? 'Geen verbinding.' : m; };
async function ldLoad(force) {
  if (LD.busy || (!force && LD.members)) return;
  LD.busy = true; LD.err = '';
  try { [LD.members, LD.stats] = await Promise.all([THP_SB.rpc('admin_members'), THP_SB.rpc('admin_stats')]); }
  catch (e) { LD.err = ldErr(e); LD.members = LD.members || []; }
  LD.busy = false; render();
}
async function ldTab(force) {
  try {
    if (LD.tab === 'mod') {
      const k = LD.mod; if (!force && LD[k]) return;
      const q = { posts: 'feed_posts?select=id,body,pillar,hidden,announcement,pinned,created_at,member_id,author:profiles!feed_posts_member_id_fkey(display_name)&order=pinned.desc,created_at.desc&limit=60',
        comments: 'feed_comments?select=id,body,hidden,created_at,post_id,author:profiles!feed_comments_member_id_fkey(display_name)&order=created_at.desc&limit=60',
        chats: 'chat_messages?select=id,body,deleted,created_at,channel:chat_channels!chat_messages_channel_id_fkey(name),author:profiles!chat_messages_member_id_fkey(display_name)&order=created_at.desc&limit=60' }[k];
      LD[k] = await THP_SB.rest(q);
    } else if (LD.tab === 'del') { if (!force && LD.dels) return; LD.dels = await THP_SB.rest('deletion_requests?select=member_id,requested_at&order=requested_at.asc'); }
    else if (LD.tab === 'events') { if (!force && LD.events) return; LD.events = await THP_SB.rest('events?select=id,title,starts_at,ends_at,location,pillar,details,published&order=starts_at.desc&limit=100'); }
    else if (LD.tab === 'feed') { if (!force && LD.posts) return; LD.posts = await THP_SB.rest('feed_posts?select=id,body,pillar,hidden,announcement,pinned,created_at,member_id,author:profiles!feed_posts_member_id_fkey(display_name)&order=pinned.desc,created_at.desc&limit=20'); }
  } catch (e) { LD.err = ldErr(e); const k = LD.tab === 'mod' ? LD.mod : LD.tab === 'del' ? 'dels' : LD.tab === 'events' ? 'events' : 'posts'; LD[k] = LD[k] || []; }
  render();
}
function ldKpi() {
  const s = LD.stats || {}, t = (n, l) => `<div class="ts"><b>${n == null ? '–' : n}</b><span>${l}</span></div>`;
  return `<div class="tc-stats ld-kpi">${t(s.members, 'Leden')}${t(s.paid, 'Betaald')}${t(s.active_7d, 'Actief 7d')}${t(s.new_7d, 'Nieuw 7d')}</div>`;
}
function ldTabs() {
  const n = (LD.members || []).filter(m => m.deletion_requested_at).length;
  const T = [['members', 'Leden', '#/leden'], ['feed', 'Feed', '#/leden/feed'], ['events', 'Events', '#/leden/events'], ['mod', 'Moderatie', '#/leden/mod'], ['del', 'Verzoeken' + (n ? ` <small>${n}</small>` : ''), '#/leden/del'], ['chat', 'Chat' + (typeof chUnread === 'function' && chUnread() ? ` <small>${chUnread()}</small>` : ''), '#/chat']];
  return `<div class="chips ld-tabs" role="tablist">${T.map(([k, l, h]) => `<a class="chip" role="tab" href="${h}" aria-selected="${LD.tab === k}">${l}</a>`).join('')}</div>`;
}
const ldSel = (k, label, opts) => `<label class="ld-sel"><span class="sr-only">${label}</span><select data-ldf="${k}">${[['', label], ...opts].map(([v, l]) => `<option value="${esc(v)}"${LD[k] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
function ldList() {
  const q = LD.q.trim().toLowerCase();
  const list = (LD.members || []).filter(m => (!q || [m.display_name, m.email].some(x => String(x || '').toLowerCase().includes(q)))
    && (!LD.role || m.role === LD.role) && (!LD.pillar || (m.pillars || []).includes(LD.pillar)) && (!LD.mem || m.membership === LD.mem));
  return `<div class="ld-filters"><label class="field ld-q">${ic('search')}<input type="search" id="ldQ" placeholder="Zoek lid" value="${esc(LD.q)}" aria-label="Zoek lid"></label>
    ${ldSel('role', 'Rol', LD_ROLES.map(r => [r, r]))}${ldSel('pillar', 'Pijler', LD_PILLARS.map(p => [p, p]))}${ldSel('mem', 'Plan', [['free', 'Free'], ['paid', 'Paid']])}</div>
    <section class="card ld-list">${list.length ? list.map(m => `<a class="ld-row" href="#/leden/m/${esc(m.id)}"><span class="ld-av">${m.avatar_url && /^https:\/\//.test(m.avatar_url) ? `<img src="${esc(m.avatar_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc(ldName(m).charAt(0).toUpperCase())}</span>
      <span class="ld-main"><b>${esc(ldName(m))}${m.deletion_requested_at ? ` ${ic('trash', 'ld-flag')}` : ''}</b><small>${esc(m.email || '')}</small>
      <span class="ld-tags">${badge(m.role || 'lid', m.role === 'admin' ? 'accent' : m.role === 'leader' ? 'white' : 'grey')}${badge(m.membership === 'paid' ? 'Paid' + (m.membership_until ? ', ' + ldDate(m.membership_until) : '') : 'Free', m.membership === 'paid' ? 'accent' : 'grey')}${(m.pillars || []).map(p => `<span class="ld-pil">${esc(p)}</span>`).join('')}</span></span>
      <span class="ld-act">${ldAgo(m.last_activity_at)}</span></a>`).join('') : `<div class="empty">${LD.busy ? 'Laden…' : 'Geen leden'}</div>`}</section>`;
}
function ldDetail(id) {
  const m = (LD.members || []).find(x => x.id === id);
  if (!m) return `<div class="empty">${LD.busy ? 'Laden…' : 'Lid niet gevonden'}</div>`;
  const p = LD.prog[id];
  if (p === undefined) { LD.prog[id] = null; THP_SB.rpc('admin_member_progress', { p_member: id }).then(r => { LD.prog[id] = r || {}; render(); }, e => { LD.prog[id] = { err: ldErr(e) }; render(); }); }
  const kv = (l, v) => `<div class="ld-kv"><span>${l}</span><b>${v}</b></div>`;
  const ac = p && p.academy ? Object.entries(p.academy) : [];
  const habits = p && Array.isArray(p.habits) ? p.habits : [];
  const best = habits.reduce((s, h) => Math.max(s, +h.streak || 0), 0), checks = habits.reduce((s, h) => s + (+h.checks_7d || 0), 0);
  return `<div class="ld-head"><span class="ld-av lg">${esc(ldName(m).charAt(0).toUpperCase())}</span><div><h1 class="h1">${esc(ldName(m))}</h1><small>${esc(m.email || '')}</small></div></div>
    ${m.deletion_requested_at ? `<div class="ld-warn">${ic('trash')} Verwijderverzoek, ${ldDate(m.deletion_requested_at)}</div>` : ''}
    <form class="card card-pad ld-edit" data-ldedit="${esc(m.id)}"><div class="ld-grid3">
      <label><span>Rol</span><select name="role">${LD_ROLES.map(r => `<option${m.role === r ? ' selected' : ''}>${r}</option>`).join('')}</select></label>
      <label><span>Lidmaatschap</span><select name="membership">${['free', 'paid'].map(r => `<option value="${r}"${m.membership === r ? ' selected' : ''}>${r === 'paid' ? 'Paid' : 'Free'}</option>`).join('')}</select></label>
      <label><span>Tot</span><input type="date" name="until" value="${m.membership_until ? String(m.membership_until).slice(0, 10) : ''}"></label></div>
      <div class="form-acts"><span class="ld-msg" id="ldEditMsg"></span><span class="spacer"></span><button class="btn-primary btn-sm">${ic('check')} Opslaan</button></div></form>
    <section class="card card-pad"><div class="ld-kvs">${kv('Lid sinds', ldDate(m.joined_at))}${kv('Laatst ingelogd', ldAgo(m.last_sign_in_at))}${kv('Laatst actief', ldAgo(m.last_activity_at))}${kv('Pijlers', esc((m.pillars || []).join(', ') || '—'))}
      ${kv('Open to-do’s', p && p.todos_open != null ? p.todos_open : m.todos_open)}${kv('Afgerond', p && p.todos_done != null ? p.todos_done : m.todos_done)}${kv('Notes', p && p.notes != null ? p.notes : m.notes)}${kv('Posts', m.feed_posts)}${kv('Chat 7d', m.chat_messages_7d)}${kv('Widget-keys', m.widget_keys_active)}</div></section>
    <section class="card card-pad">${cardHead('Habits', 'checklist', `<span class="ld-sum">${habits.length}, beste reeks ${best}, ${checks}× 7d</span>`)}
      ${p === null || p === undefined ? '<div class="empty">Laden…</div>' : p.err ? `<p class="au-err">${esc(p.err)}</p>` : habits.length ? habits.map(h => `<div class="ld-hab"><span>${esc(h.title)}${h.pillar ? ` <small>${esc(h.pillar)}</small>` : ''}</span><b>${+h.streak || 0}d</b><small>${+h.checks_7d || 0}×/7d</small></div>`).join('') : '<div class="empty">Geen habits</div>'}</section>
    <section class="card card-pad">${cardHead('THP Tools', 'academy', `<span class="ld-sum">${ac.length ? ac.reduce((t, [, n]) => t + +n, 0) : m.academy_entries}, ${p && p.academy_last ? ldAgo(p.academy_last) : '—'}</span>`)}
      ${ac.length ? `<div class="ld-kvs">${ac.map(([k, n]) => kv(esc(LD_TOOLS[k] || k), n)).join('')}</div>` : `<div class="empty">${p ? 'Geen items' : 'Laden…'}</div>`}</section>`;
}
const ldPostRow = (x, mod) => `<div class="ld-post${x.hidden ? ' is-hidden' : ''}"><div class="ld-pm"><b>${esc(x.author && x.author.display_name || 'Lid')}</b><span>${ldAgo(x.created_at)}${x.pillar ? ', ' + esc(x.pillar) : ''}${x.channel ? ', #' + esc(x.channel.name || '') : ''}</span>
  ${x.pinned ? `<span class="badge badge-accent">${ic('pin')}</span>` : ''}${x.announcement ? badge('Aankondiging', 'white') : ''}${x.hidden ? badge('Verborgen', 'grey') : ''}</div>
  ${(() => { if (mod !== 'posts') return `<p class="ld-body">${esc(x.body || '')}</p>`; const d = ldParse(x.body); return `${d.title ? `<b class="ld-ti">${esc(d.title)}</b>` : ''}<p class="ld-body">${esc(d.body)}</p>${d.link ? `<span class="ld-lk">${ic('link')} ${esc(d.link)}</span>` : ''}`; })()}<div class="ld-acts">${mod === 'chats' ? '' : `<button type="button" class="btn-ghost btn-sm" data-ldm="hide" data-k="${mod}" data-id="${x.id}">${ic(x.hidden ? 'eye' : 'eyeoff')} ${x.hidden ? 'Tonen' : 'Verbergen'}</button>`}
  ${mod === 'posts' ? `<button type="button" class="btn-ghost btn-sm" data-ldm="pinned" data-k="posts" data-id="${x.id}" aria-pressed="${!!x.pinned}">${ic('pin')} ${x.pinned ? 'Losmaken' : 'Vastzetten'}</button><button type="button" class="btn-ghost btn-sm" data-ldm="announcement" data-k="posts" data-id="${x.id}" aria-pressed="${!!x.announcement}">${ic('mega')} ${x.announcement ? 'Geen aankondiging' : 'Aankondiging'}</button>` : ''}
  ${mod === 'posts' ? `<button type="button" class="btn-ghost btn-sm" data-ldedit-post="${x.id}">${ic('edit')} Bewerken</button>` : ''}<button type="button" class="btn-ghost btn-sm ld-del" data-ldm="del" data-k="${mod}" data-id="${x.id}">${ic('trash')} Verwijderen</button></div></div>`;
function ldFeed() {
  const d = LD.draft, ed = LD.edit;
  return `<form class="card card-pad ld-comp" data-ldpost>${ed ? `<div class="ld-edit-h">${ic('edit')} Bewerken<span class="spacer"></span><button type="button" class="btn-ghost btn-sm" data-ldcancel>Annuleren</button></div>` : ''}
    <input name="title" maxlength="90" placeholder="Titel" value="${esc(d.title || '')}" aria-label="Titel">
    <textarea name="body" rows="4" maxlength="4800" placeholder="Bericht" required aria-label="Bericht">${esc(d.body)}</textarea>
    <input name="link" maxlength="300" placeholder="Link of #/deeplink" value="${esc(d.link || '')}" aria-label="Link" inputmode="url">
    <div class="ld-cr">${ldSel2('pillar', [['', 'Hele community'], ...(d.pillar && !LD_PILLARS.includes(d.pillar) ? [...LD_PILLARS, d.pillar] : LD_PILLARS).map(p => [p, p])], d.pillar)}
    <label class="ld-sw"><span>Aankondiging, push</span><span class="switch"><input type="checkbox" name="announcement"${d.announcement ? ' checked' : ''}><i></i></span></label>
    <label class="ld-sw"><span>Vastzetten</span><span class="switch"><input type="checkbox" name="pinned"${d.pinned ? ' checked' : ''}><i></i></span></label>
    ${ed ? '' : `<label class="ld-sw"><span>Push zonder aankondiging</span><span class="switch"><input type="checkbox" name="push"${d.push ? ' checked' : ''}><i></i></span></label>`}</div>
    <div class="form-acts"><span class="ld-msg">${esc(LD.msg)}</span><span class="spacer"></span><button class="btn-primary">${ic(ed ? 'check' : 'share')} ${ed ? 'Opslaan' : 'Plaatsen'}</button></div></form>
    <div class="hub-sec"><span>Geplaatst</span></div><section class="card ld-mod">${LD.posts ? LD.posts.map(x => ldPostRow(x, 'posts')).join('') || '<div class="empty">Nog geen posts</div>' : '<div class="empty">Laden…</div>'}</section>`;
}
const ldSel2 = (name, opts, v) => `<select name="${name}" aria-label="Doelgroep">${opts.map(([k, l]) => `<option value="${esc(k)}"${v === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
function ldMod() {
  const k = LD.mod, list = LD[k];
  return `<div class="ld-seg" role="tablist">${[['posts', 'Posts'], ['comments', 'Reacties'], ['chats', 'Chat']].map(([v, l]) => `<button type="button" role="tab" aria-selected="${k === v}" data-ldmod="${v}">${l}</button>`).join('')}</div>
    <section class="card ld-mod">${list ? list.map(x => ldPostRow(x, k)).join('') || '<div class="empty">Leeg</div>' : '<div class="empty">Laden…</div>'}</section>`;
}
function ldDels() {
  const by = id => (LD.members || []).find(m => m.id === id);
  return `<section class="card ld-list">${LD.dels ? LD.dels.map(d => { const m = by(d.member_id); return `<div class="ld-row"><a class="ld-main" href="#/leden/m/${esc(d.member_id)}"><b>${esc(ldName(m))}</b><small>${esc(m ? m.email : d.member_id)}</small><span class="ld-tags">${badge(ldDate(d.requested_at), 'white')}</span></a>
    <button type="button" class="btn-ghost btn-sm ld-del" data-ldd="${esc(d.member_id)}">${ic('x')} Sluiten</button></div>`; }).join('') || '<div class="empty">Geen verzoeken</div>' : '<div class="empty">Laden…</div>'}</section>`;
}
function viewLeden() {
  const SB = window.THP_SB, h = location.hash;
  if (!SB || !SB.session || !SB.isAdmin()) return `<div class="page-head"><h1 class="h1">Leden</h1></div>${authForm('Leden')}`;
  const mm = h.match(/^#\/leden\/m\/([\w-]+)/);
  LD.tab = mm ? 'member' : /^#\/leden\/feed/.test(h) ? 'feed' : /^#\/leden\/events/.test(h) ? 'events' : /^#\/leden\/mod/.test(h) ? 'mod' : /^#\/leden\/del/.test(h) ? 'del' : 'members';
  ldLoad(); if (LD.tab !== 'members' && LD.tab !== 'member') ldTab();
  if (mm) return ldDetail(mm[1]);
  return `<div class="page-head ld-top"><h1 class="h1">Leden</h1><span class="ld-tb"><button type="button" class="icon-btn" data-ldr aria-label="Vernieuwen">${ic('refresh')}</button><button type="button" class="icon-btn" data-ldout aria-label="Uitloggen">${ic('logout')}</button></span></div>${ldKpi()}${ldTabs()}
    ${LD.err ? `<p class="au-err" role="alert">${esc(LD.err)}</p>` : ''}${LD.tab === 'feed' ? ldFeed() : LD.tab === 'events' ? ldEvents() : LD.tab === 'mod' ? ldMod() : LD.tab === 'del' ? ldDels() : ldList()}`;
}
/* ---------- events: aanmaken, bewerken, publiceren (tabel events: title, starts_at, ends_at, location, pillar, details {text,url}, published; RLS events_admin). Oude rijen: details.pillar als terugval ---------- */
const LD_EVP = ['Academy', 'Lifestyle', 'Movement'];
const ldLocal = t => { if (!t) return ''; const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const ldEvP = r => (r && (r.pillar || (r.details && r.details.pillar))) || '';
const ldEvWhen = t => new Date(t).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function ldEvents() {
  const ed = LD.ev, x = ed && ed !== 'new' ? (LD.events || []).find(r => r.id === ed) : null, dt = (x && x.details) || {}, xp = ldEvP(x);
  const form = ed ? `<form class="card card-pad ld-comp" data-ldevent="${esc(x ? x.id : '')}"><div class="ld-edit-h">${ic('edit')} ${x ? 'Event bewerken' : 'Nieuw event'}<span class="spacer"></span><button type="button" class="btn-ghost btn-sm" data-ldevx>Annuleren</button></div>
    <input name="title" maxlength="120" placeholder="Titel" required value="${esc(x ? x.title : '')}" aria-label="Titel">
    <input name="starts" type="datetime-local" required value="${esc(x ? ldLocal(x.starts_at) : '')}" aria-label="Datum en tijd">
    <input name="ends" type="datetime-local" value="${esc(x && x.ends_at ? ldLocal(x.ends_at) : '')}" aria-label="Eindtijd (optioneel)" title="Eindtijd (optioneel)">
    <input name="location" maxlength="160" placeholder="Plek" value="${esc(x && x.location || '')}" aria-label="Plek">
    <textarea name="text" rows="4" maxlength="2000" placeholder="Uitleg" aria-label="Uitleg">${esc(dt.text || '')}</textarea>
    <input name="url" maxlength="300" placeholder="Link (https://)" inputmode="url" value="${esc(dt.url || '')}" aria-label="Link">
    <div class="ld-cr">${ldSel2('pillar', [['', 'Geen pijler'], ...LD_EVP.map(p => [p, p])], LD_EVP.includes(xp) ? xp : '').replace('aria-label="Doelgroep"', 'aria-label="Pijler"')}
    <label class="ld-sw"><span>Gepubliceerd</span><span class="switch"><input type="checkbox" name="published"${x ? (x.published ? ' checked' : '') : ' checked'}><i></i></span></label></div>
    <div class="form-acts"><span class="ld-msg">${esc(LD.evMsg)}</span><span class="spacer"></span><button class="btn-primary">${ic('check')} Opslaan</button></div></form>`
    : `<div class="form-acts ld-evnew"><span class="ld-msg">${esc(LD.evMsg)}</span><span class="spacer"></span><button type="button" class="btn-primary" data-ldevnew>${ic('plus')} Nieuw event</button></div>`;
  const row = r => `<div class="ld-post${r.published ? '' : ' is-hidden'}"><div class="ld-pm"><b>${esc(r.title)}</b><span>${esc(ldEvWhen(r.starts_at))}${r.ends_at ? ' tot ' + esc(ldEvWhen(r.ends_at)) : ''}</span>${ldEvP(r) ? badge(ldEvP(r), 'white') : ''}${r.published ? badge('Gepubliceerd', 'accent') : badge('Concept', 'grey')}</div>
    ${r.location ? `<p class="ld-body">${esc(r.location)}</p>` : ''}<div class="ld-acts"><button type="button" class="btn-ghost btn-sm" data-ldevpub="${esc(r.id)}">${ic(r.published ? 'eyeoff' : 'eye')} ${r.published ? 'Intrekken' : 'Publiceren'}</button>
    <button type="button" class="btn-ghost btn-sm" data-ldevedit="${esc(r.id)}">${ic('edit')} Bewerken</button><button type="button" class="btn-ghost btn-sm ld-del" data-ldevdel="${esc(r.id)}">${ic('trash')} Verwijderen</button></div></div>`;
  return `${form}<div class="hub-sec"><span>Events</span></div><section class="card ld-mod">${LD.events ? LD.events.map(row).join('') || '<div class="empty">Nog geen events</div>' : '<div class="empty">Laden…</div>'}</section>`;
}
document.addEventListener('input', e => { if (e.target.id === 'ldQ') { LD.q = e.target.value; const p = e.target.selectionStart; render(); const i = document.getElementById('ldQ'); if (i) { i.focus(); try { i.setSelectionRange(p, p); } catch (er) {} } } });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.ldf; if (k) { LD[k] = e.target.value; render(); } });
document.addEventListener('click', async e => {
  if (e.target.closest('[data-ldout]')) { if (await THP.ui.confirm({ title: 'Uitloggen?', confirm: 'Uitloggen' })) { LD.members = LD.stats = null; THP_SB.signOut(); } return; }
  if (e.target.closest('[data-ldr]')) { LD.members = LD.posts = LD.comments = LD.chats = LD.dels = null; LD.prog = {}; ldLoad(true); return; }
  if (e.target.closest('[data-ldevnew]')) { LD.ev = 'new'; LD.evMsg = ''; render(); return; }
  if (e.target.closest('[data-ldevx]')) { LD.ev = null; LD.evMsg = ''; render(); return; }
  const ee = e.target.closest('[data-ldevedit]'); if (ee) { LD.ev = ee.dataset.ldevedit; LD.evMsg = ''; render(); window.scrollTo(0, 0); return; }
  const ep2 = e.target.closest('[data-ldevpub]');
  if (ep2) { const x = (LD.events || []).find(r => r.id === ep2.dataset.ldevpub); if (!x) return;
    try { const r = await THP_SB.rest('events?id=eq.' + x.id + '&select=id,published', { method: 'PATCH', body: { published: !x.published }, prefer: 'return=representation' }); if (!r || !r.length) throw new Error('Niet opgeslagen'); x.published = r[0].published; LD.evMsg = ''; } catch (er) { LD.evMsg = ldErr(er); } render(); return; }
  const ed2 = e.target.closest('[data-ldevdel]');
  if (ed2) { if (!await THP.ui.confirm({ title: 'Event verwijderen?', message: 'Dit kan niet ongedaan worden gemaakt.', confirm: 'Verwijderen', danger: true })) return;
    try { await THP_SB.rest('events?id=eq.' + ed2.dataset.ldevdel, { method: 'DELETE' }); LD.events = (LD.events || []).filter(r => r.id !== ed2.dataset.ldevdel); if (LD.ev === ed2.dataset.ldevdel) LD.ev = null; LD.evMsg = ''; } catch (er) { LD.evMsg = ldErr(er); } render(); return; }
  const ep = e.target.closest('[data-ldedit-post]');
  if (ep) { const x = (LD.posts || []).find(r => r.id === ep.dataset.ldeditPost); if (!x) return; const d = ldParse(x.body);
    LD.edit = x.id; LD.draft = { ...d, pillar: x.pillar || '', announcement: !!x.announcement, pinned: !!x.pinned, push: false }; if (LD.tab !== 'feed') location.hash = '#/leden/feed'; else { render(); window.scrollTo(0, 0); } return; }
  if (e.target.closest('[data-ldcancel]')) { LD.edit = null; LD.draft = { title: '', body: '', link: '', pillar: '', announcement: false, pinned: false, push: true }; render(); return; }
  const sg = e.target.closest('[data-ldmod]'); if (sg) { LD.mod = sg.dataset.ldmod; render(); ldTab(); return; }
  const dd = e.target.closest('[data-ldd]');
  if (dd) { if (!await THP.ui.confirm({ title: 'Verwijderverzoek sluiten?', message: 'Het account en de gegevens blijven bestaan.', confirm: 'Sluiten' })) return;
    try { await THP_SB.rest('deletion_requests?member_id=eq.' + dd.dataset.ldd, { method: 'DELETE' }); LD.dels = LD.dels.filter(x => x.member_id !== dd.dataset.ldd); const m = (LD.members || []).find(x => x.id === dd.dataset.ldd); if (m) m.deletion_requested_at = null; } catch (er) { LD.err = ldErr(er); } render(); return; }
  const b = e.target.closest('[data-ldm]'); if (!b) return;
  const k = b.dataset.k, id = b.dataset.id, act = b.dataset.ldm, table = { posts: 'feed_posts', comments: 'feed_comments', chats: 'chat_messages' }[k];
  const lists = [LD[k], k === 'posts' ? LD.posts : null].filter(Boolean), x = lists.map(l => l.find(r => r.id === id)).find(Boolean); if (!x) return;
  try {
    if (act === 'del') {
      if (!await THP.ui.confirm({ title: 'Definitief verwijderen?', confirm: 'Verwijderen', danger: true })) return;
      await THP_SB.rest(`${table}?id=eq.${id}`, { method: 'DELETE' });
      if (LD[k]) LD[k] = LD[k].filter(r => r.id !== id); if (k === 'posts' && LD.posts) LD.posts = LD.posts.filter(r => r.id !== id);
    } else {
      const f = act === 'hide' ? 'hidden' : act, v = !x[f];
      const r = await THP_SB.rest(`${table}?id=eq.${id}`, { method: 'PATCH', body: { [f]: v }, prefer: 'return=representation' });
      if (!r || !r.length || r[0][f] !== v) throw new Error('Niet opgeslagen');
      lists.forEach(l => { const y = l.find(q => q.id === id); if (y) y[f] = v; });
    }
  } catch (er) { LD.err = ldErr(er); }
  render();
});
document.addEventListener('submit', async e => {
  const ed = e.target.closest('[data-ldedit]');
  if (ed) {
    e.preventDefault(); const id = ed.dataset.ldedit, msg = document.getElementById('ldEditMsg');
    const body = { role: ed.role.value, membership: ed.membership.value, membership_until: ed.until.value ? new Date(ed.until.value + 'T23:59:59').toISOString() : null };
    try {
      const r = await THP_SB.rest('profiles?id=eq.' + id + '&select=id,role,membership,membership_until', { method: 'PATCH', body, prefer: 'return=representation' });
      const row = r && r[0]; if (!row || row.role !== body.role || row.membership !== body.membership) throw new Error('Niet opgeslagen');
      Object.assign((LD.members || []).find(x => x.id === id) || {}, row); THP_SB.rpc('admin_stats').then(s => { LD.stats = s; }, () => {});
      if (msg) { msg.textContent = '✓ Opgeslagen'; msg.className = 'ld-msg ok'; }
    } catch (er) { if (msg) { msg.textContent = ldErr(er); msg.className = 'ld-msg err'; } }
    return;
  }
  const ef = e.target.closest('[data-ldevent]');
  if (ef) {
    e.preventDefault(); const id = ef.dataset.ldevent, title = ef.title.value.trim(), when = ef.starts.value, url = ef.url.value.trim();
    if (!title || !when) return;
    if (url && !/^https:\/\/\S+$/.test(url)) { LD.evMsg = 'Link moet met https:// beginnen'; const m = ef.querySelector('.ld-msg'); if (m) m.textContent = LD.evMsg; return; }   // geen render: ingevulde velden blijven staan
    const end = ef.ends.value, s0 = new Date(when), e0 = end ? new Date(end) : null;
    if (e0 && e0 < s0) { LD.evMsg = 'Eindtijd ligt voor de starttijd'; const m = ef.querySelector('.ld-msg'); if (m) { m.textContent = LD.evMsg; m.className = 'ld-msg err'; } return; }
    const old = id ? ((LD.events || []).find(r => r.id === id) || {}).details || {} : {}, details = { ...old }; delete details.pillar;   // pijler staat nu in de kolom events.pillar
    [['text', ef.text.value.trim()], ['url', url]].forEach(([k, v]) => { if (v) details[k] = v; else delete details[k]; });
    const pil = LD_EVP.includes(ef.pillar.value) ? ef.pillar.value : null;
    const body = { title, starts_at: s0.toISOString(), ends_at: e0 ? e0.toISOString() : null, location: ef.location.value.trim() || null, pillar: pil, details: Object.keys(details).length ? details : null, published: ef.published.checked };
    try {
      const r = id ? await THP_SB.rest('events?id=eq.' + id + '&select=id,title,starts_at,ends_at,location,pillar,details,published', { method: 'PATCH', body, prefer: 'return=representation' })
        : await THP_SB.rest('events?select=id,title,starts_at,ends_at,location,pillar,details,published', { method: 'POST', body, prefer: 'return=representation' });
      if (!r || !r.length) throw new Error('Niet opgeslagen');
      LD.events = [r[0], ...(LD.events || []).filter(x => x.id !== r[0].id)].sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at)); LD.ev = null; LD.evMsg = '✓ Opgeslagen'; setTimeout(() => { LD.evMsg = ''; }, 3000);
    } catch (er) { LD.evMsg = ldErr(er); const m = ef.querySelector('.ld-msg'); if (m) { m.textContent = LD.evMsg; return; } }
    render(); return;
  }
  const pf = e.target.closest('[data-ldpost]'); if (!pf) return;
  e.preventDefault();
  const dr = { title: pf.title.value.trim(), body: pf.body.value.trim(), link: pf.link.value.trim(), pillar: pf.pillar.value || '', announcement: pf.announcement.checked, pinned: pf.pinned.checked, push: !!(pf.push && pf.push.checked) };
  LD.draft = dr; if (!dr.body) return;
  if (dr.link && !LD_LINK.test(dr.link)) { LD.msg = 'Link moet met https:// of #/ beginnen'; render(); return; }
  const d = { body: ldJoin(dr), pillar: dr.pillar || null, announcement: dr.announcement, pinned: dr.pinned };
  try {
    if (LD.edit) {
      const r = await THP_SB.rest('feed_posts?id=eq.' + LD.edit + '&select=id', { method: 'PATCH', body: d, prefer: 'return=representation' });
      if (!r || !r.length) throw new Error('Niet opgeslagen'); LD.msg = '✓ Opgeslagen';
    } else {
      const r = await THP_SB.rest('feed_posts?select=id', { method: 'POST', body: { ...d, member_id: THP_SB.uid() }, prefer: 'return=representation' });
      // aankondigingen pusht de server zelf; een losse push alleen voor gewone posts (nooit dubbel)
      if (dr.push && !d.announcement && window.THP_NOTIFY) THP_NOTIFY.send({ topic: 'announcements', title: dr.title || 'THP', body: (dr.title ? dr.body : d.body).slice(0, 160), url: (typeof MEMBERS_URL !== 'undefined' ? MEMBERS_URL : 'https://truziqscripting.github.io/thp-members/') + '#/feed/' + ((r && r[0] && r[0].id) || ''), ...(d.pillar ? { pillar: d.pillar } : {}) })
        .then(() => THP.ui.toast('Pushmelding verstuurd', { type: 'ok' }), er => THP.ui.toast('Push mislukt: ' + er.message, { type: 'err' }));
      LD.msg = '✓ Geplaatst';
    }
    LD.edit = null; LD.draft = { title: '', body: '', link: '', pillar: '', announcement: false, pinned: false, push: true }; LD.posts = null; LD.feed = null;
    if (typeof DASH !== 'undefined') DASH.at = 0; ldTab(true); setTimeout(() => { LD.msg = ''; }, 3000);
  } catch (er) { LD.msg = ldErr(er); render(); }
});
