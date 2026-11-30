/* THP OS · iOS/native glue (v40): deep links (#/task/<id>, ?action=…), share sheet, .ics export, app badge, admin push composer. */
'use strict';
const IOS_BADGE = 'thp-badge-v1';
const iosBase = () => location.origin + location.pathname;
/* ---------- share ---------- */
async function thpShare({ title = 'THP', text = '', url = '' } = {}) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; } }
  try { await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n')); THP.ui.toast('Link gekopieerd', { type: 'ok' }); return true; }
  catch (e) { await THP.ui.prompt({ title: 'Link', value: url || text }); return false; }
}
/* ---------- .ics ---------- */
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const icsFold = l => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const icsDate = d => String(d).replace(/-/g, '');
const icsStamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
function icsBuild(tasks) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//THP//Command Center//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:THP deadlines'];
  tasks.filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.deadline || '')).forEach(t => {
    const end = new Date(t.deadline + 'T12:00:00'); end.setDate(end.getDate() + 1);
    L.push('BEGIN:VEVENT', 'UID:' + t.id + '@thp-command-center', 'DTSTAMP:' + icsStamp(), 'DTSTART;VALUE=DATE:' + icsDate(t.deadline), 'DTEND;VALUE=DATE:' + end.toLocaleDateString('sv').replace(/-/g, ''),
      'SUMMARY:' + icsEsc(t.title), 'DESCRIPTION:' + icsEsc([t.status && 'Status: ' + t.status, t.desc].filter(Boolean).join('\n')), 'URL:' + iosBase() + '#/task/' + t.id,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(t.title), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.map(icsFold).join('\r\n') + '\r\n';
}
async function icsExport(tasks, name) {
  const withDl = tasks.filter(t => t.deadline); if (!withDl.length) return THP.ui.toast('Geen deadlines', { type: 'err' });
  const blob = new Blob([icsBuild(withDl)], { type: 'text/calendar' }), fname = (name || 'thp-deadlines').replace(/[^\w-]+/g, '-').slice(0, 60) + '.ics';
  const file = typeof File === 'function' ? new File([blob], fname, { type: 'text/calendar' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: fname }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = fname; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
/* ---------- app badge (overdue + due today) ---------- */
const iosBadgeOn = () => localStorage.getItem(IOS_BADGE) !== '0';
function iosBadge() {
  if (!('setAppBadge' in navigator)) return;
  try {
    if (!iosBadgeOn()) { navigator.clearAppBadge(); return; }
    const td = today(), n = state.tasks.filter(t => t.status !== 'Completed' && t.deadline && t.deadline <= td).length + (typeof WS_NEW === 'function' ? WS_NEW() : 0);
    n ? navigator.setAppBadge(n).catch(() => {}) : navigator.clearAppBadge().catch(() => {});
  } catch (e) {}
}
/* ---------- deep links ---------- */
function iosDeepLink() {
  const q = new URLSearchParams(location.search), act = q.get('action');
  if (act) {
    history.replaceState(null, '', location.pathname + (location.hash || ''));
    if (act === 'new-task') { location.hash = '#/m/09'; setTimeout(() => openForm('tasks', null), 250); }
    else if (act === 'new-note') { location.hash = '#/notes'; setTimeout(() => { const b = document.querySelector('[data-nact="new"]'); b && b.click(); }, 400); }
    else if (act === 'search') location.hash = '#/kb';
    else if (act === 'cloud') location.hash = '#/cloud';
  }
  const m = location.hash.match(/^#\/task\/([\w-]+)$/);
  if (m) { const id = m[1]; location.replace('#/m/09'); setTimeout(() => { if (state.tasks.some(t => t.id === id)) openForm('tasks', id); else THP.ui.toast('Taak niet gevonden', { type: 'err' }); }, 250); }
}
window.addEventListener('hashchange', () => { if (/^#\/task\//.test(location.hash)) iosDeepLink(); });
/* ---------- admin push composer (#/m/14/push) ---------- */
const PUSH_TOPICS = [['announcements', 'Aankondiging'], ['tasks', 'Taken'], ['chat', 'Chat'], ['habits', 'Habits'], ['daily_reflection', 'Dagelijkse reflectie'], ['daily_pulse', 'Daily Pulse'], ['members', 'Leden']];
function viewPushCompose() {
  const head = `<div class="page-head"><h1 class="h1">Pushbericht</h1></div>`;
  if (!(window.THP_SB && THP_SB.session && THP_SB.isAdmin())) return head + (typeof authForm === 'function' ? authForm('Pushbericht') : '');
  const opt = (arr, v) => arr.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return head + `<form class="card card-pad bk-edit" data-pushform>
    <div class="co-3"><label class="au-f"><span>Onderwerp</span><select name="topic">${opt(PUSH_TOPICS, 'announcements')}</select></label>
      <label class="au-f"><span>Pijler</span><select name="pillar">${opt([['', 'Iedereen'], ['Academy', 'Academy'], ['Lifestyle', 'Lifestyle'], ['Movement', 'Movement'], ['Apparel', 'Apparel']], '')}</select></label>
      <label class="au-f"><span>Minimale rol</span><select name="min_role">${opt([['', 'Alle'], ['leader', 'leader'], ['admin', 'admin']], '')}</select></label></div>
    <label class="au-f"><span>Titel</span><input name="title" required maxlength="80" value="THP"></label>
    <label class="au-f"><span>Bericht</span><textarea name="body" rows="3" required maxlength="240"></textarea></label>
    <label class="au-f"><span>Link</span><select name="url">${opt([['https://truziqscripting.github.io/thp-members/', 'Ledenapp'], ['./', 'Command Center']], '')}</select></label>
    <div class="form-acts"><span class="spacer"></span><button class="btn-primary">${ic('send')} Versturen</button></div></form>`;
}
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-pushform]'); if (!f) return;
  e.preventDefault();
  const msg = { topic: f.topic.value, title: f.title.value.trim(), body: f.body.value.trim(), url: f.url.value, ...(f.pillar.value ? { pillar: f.pillar.value } : {}), ...(f.min_role.value ? { min_role: f.min_role.value } : {}) };
  if (!msg.title || !msg.body) return;
  const who = [f.pillar.value || 'alle leden', f.min_role.value && 'rol ≥ ' + f.min_role.value].filter(Boolean).join(' · ');
  if (!await THP.ui.confirm({ title: 'Pushbericht versturen?', message: `${msg.title}: ${msg.body}\n\nNaar: ${who} (onderwerp ${f.topic.selectedOptions[0].text})`, confirm: 'Versturen' })) return;
  const btn = f.querySelector('.btn-primary'); btn.disabled = true;
  try { const j = await THP_NOTIFY.send(msg); const n = j && (j.sent ?? j.delivered ?? j.count); THP.ui.toast('Verstuurd' + (n != null ? ' · ' + n : ''), { type: 'ok' }); f.body.value = ''; }
  catch (er) { THP.ui.toast('Push mislukt: ' + er.message, { type: 'err' }); }
  btn.disabled = false;
});
/* ---------- buttons ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ios]'); if (!b) return;
  const a = b.dataset.ios, t = b.dataset.id && state.tasks.find(x => x.id === b.dataset.id);
  if (a === 'share-task' && t) thpShare({ title: t.title, text: t.title + (t.deadline ? ' · deadline ' + t.deadline : ''), url: iosBase() + '#/task/' + t.id });
  else if (a === 'ics-task' && t) icsExport([t], t.title);
  else if (a === 'ics-all') icsExport(state.tasks.filter(x => x.status !== 'Completed'), 'thp-deadlines');
});
document.addEventListener('change', e => { if (e.target.matches('[data-ios="badge"]')) { localStorage.setItem(IOS_BADGE, e.target.checked ? '1' : '0'); iosBadge(); } });
if (typeof osAfterRender === 'function') { const _ar = osAfterRender; osAfterRender = function (mod) { _ar(mod); iosBadge(); }; } // eslint-disable-line no-global-assign
document.addEventListener('visibilitychange', () => { if (!document.hidden) iosBadge(); });
/* ---------- keyboard-safe sheets: track the visual viewport (iOS keyboard) ---------- */
(() => {
  const vv = window.visualViewport, root = document.documentElement; if (!vv) return;
  let raf = 0;
  const upd = () => { raf = 0; const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)); root.style.setProperty('--kb', kb + 'px'); root.style.setProperty('--vvh', Math.round(vv.height) + 'px'); root.classList.toggle('kb-open', kb > 80);
    const a = document.activeElement; if (kb > 80 && a && a.closest && a.closest('#modal')) a.scrollIntoView({ block: 'nearest' }); };
  const q = () => { if (!raf) raf = requestAnimationFrame(upd); };
  vv.addEventListener('resize', q); vv.addEventListener('scroll', q); window.addEventListener('orientationchange', q); upd();
})();
{ const m = document.getElementById('modal'); if (m) m.addEventListener('close', () => { const f = document.getElementById('modalForm'); if (f) f.className = ''; }); }
window.THP_IOS = { share: thpShare, ics: icsBuild, exportIcs: icsExport, badge: iosBadge };
setTimeout(iosDeepLink, 0);
