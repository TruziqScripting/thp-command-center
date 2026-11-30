/* THP notifications: permission, Web Push subscription (push_subscriptions, app 'cc'), per-user settings (notification_settings),
   per-device topics, device list, test send (thp-push) and local reminders (while open; SW periodic sync where supported). */
'use strict';
const NT_KEY = 'thp-notif-v1', NT_FIRED = 'thp-notif-fired', NT_SUB = 'thp-push-sub';
const THP_VAPID = 'BPieTjf93-6cOZRnk-e6IiqPb-p5vk8idfRIkoNtNCs3fBzsro1iWSUGjjO9usTghCfNPcK-ktd-Iv6yTWZOCDo'; // public key (not a secret)
const NT_TOPICS = [
  { k: 'tasks', l: 'Taken', ic: 'check' },
  { k: 'todo_due', l: 'Deadlines vandaag en morgen', ic: 'calendar', time: 'todo_due_time' },
  { k: 'announcements', l: 'Aankondigingen', ic: 'mega' },
  { k: 'chat', l: 'Chat', ic: 'chat' },
  { k: 'habits', l: 'Habits', ic: 'repeat', time: 'habit_time' },
  { k: 'daily_reflection', l: 'Dagelijkse reflectie', ic: 'sun', time: 'reflection_time' },
  { k: 'daily_pulse', l: 'Daily Pulse', ic: 'cc', time: 'daily_pulse_time', lang: true },
  { k: 'members', l: 'Leden', ic: 'users', admin: true }
];
const NT_DEF = { enabled: false, topics: { tasks: true, todo_due: true, announcements: true, chat: false, habits: false, daily_reflection: false, daily_pulse: false, members: true },
  habit_time: '20:00', reflection_time: '21:00', daily_pulse_time: '08:00', todo_due_time: '09:00', pulse_lang: 'nl', quiet_on: false, quiet_start: '22:00', quiet_end: '07:00', _u: 0 };
const NT = { devices: null, busy: false, err: '' };
const ntRead = () => { try { const j = JSON.parse(localStorage.getItem(NT_KEY)) || {}; return { ...NT_DEF, ...j, topics: { ...NT_DEF.topics, ...(j.topics || {}) } }; } catch (e) { return { ...NT_DEF }; } };
const ntWrite = p => { p._u = Date.now(); try { localStorage.setItem(NT_KEY, JSON.stringify(p)); } catch (e) {} };
const ntSignedIn = () => !!(window.THP_SB && THP_SB.session && THP_SB.isAdmin());
const ntStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ntIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/* What the device can do: 'ok' | 'install' (iOS outside home screen) | 'unsupported' | 'denied' */
function ntSupport() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return ntIOS() && !ntStandalone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}
const ntPushOk = () => 'PushManager' in window && !!THP_VAPID;
const ntTime = v => /^\d\d:\d\d/.test(v || '') ? String(v).slice(0, 5) : '';
const ntSql = v => v ? v + ':00' : null;
/* ---------- server ---------- */
async function ntPull() {
  if (!ntSignedIn() || !navigator.onLine) return;
  try {
    const r = (await THP_SB.rest('notification_settings?select=enabled,habit_time,reflection_time,daily_pulse_time,pulse_lang,quiet_start,quiet_end,updated_at&member_id=eq.' + THP_SB.uid()))[0];
    if (!r) return;
    const p = ntRead(), ru = Date.parse(r.updated_at) || 0;
    if (ru <= p._u) return;
    Object.assign(p, { enabled: !!r.enabled && p.enabled, habit_time: ntTime(r.habit_time) || p.habit_time, reflection_time: ntTime(r.reflection_time) || p.reflection_time, daily_pulse_time: ntTime(r.daily_pulse_time) || p.daily_pulse_time,
      pulse_lang: r.pulse_lang || p.pulse_lang, quiet_on: !!(r.quiet_start && r.quiet_end), quiet_start: ntTime(r.quiet_start) || p.quiet_start, quiet_end: ntTime(r.quiet_end) || p.quiet_end });
    try { localStorage.setItem(NT_KEY, JSON.stringify({ ...p, _u: ru })); } catch (e) {}
  } catch (e) {}
}
let ntPushT = null;
function ntSave(p, quiet) {
  ntWrite(p); ntSchedule();
  clearTimeout(ntPushT); ntPushT = setTimeout(() => ntPush(p).catch(e => { if (!quiet) THP.ui.toast('Niet opgeslagen in de cloud: ' + e.message, { type: 'err' }); }), 500);
}
async function ntPush(p) {
  if (!ntSignedIn() || !navigator.onLine) return;
  await THP_SB.rest('notification_settings?on_conflict=member_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: [{ member_id: THP_SB.uid(), enabled: !!p.enabled, habit_time: ntSql(p.habit_time), reflection_time: ntSql(p.reflection_time), daily_pulse_time: ntSql(p.daily_pulse_time), pulse_lang: p.pulse_lang === 'en' ? 'en' : 'nl',
      quiet_start: p.quiet_on ? ntSql(p.quiet_start) : null, quiet_end: p.quiet_on ? ntSql(p.quiet_end) : null }] });
  await ntSyncTopics(p);
}
const ntTopicList = p => NT_TOPICS.filter(t => p.topics[t.k] && (!t.admin || ntSignedIn())).map(t => t.k);
const b64u = s => { const pad = '='.repeat((4 - s.length % 4) % 4), b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const ntDevName = () => { const u = navigator.userAgent; return (/iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Browser') + ' · ' + (/Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : '') + (ntStandalone() ? ' · app' : ''); };
async function ntSubscribe() {
  if (!ntPushOk()) return null;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(THP_VAPID) });
  localStorage.setItem(NT_SUB, sub.endpoint);
  return sub;
}
async function ntSyncTopics(p) {
  if (!ntSignedIn() || !ntPushOk() || !p.enabled || Notification.permission !== 'granted') return;
  const sub = await ntSubscribe(); if (!sub) return;
  const j = sub.toJSON(), topics = ntTopicList(p), ep = encodeURIComponent(sub.endpoint);
  const upd = await THP_SB.rest('push_subscriptions?endpoint=eq.' + ep, { method: 'PATCH', prefer: 'return=representation', body: { topics, p256dh: j.keys.p256dh, auth: j.keys.auth, device: ntDevName(), app: 'cc' } });
  if (!upd || !upd.length) await THP_SB.rest('push_subscriptions', { method: 'POST', prefer: 'return=minimal', body: [{ member_id: THP_SB.uid(), endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, app: 'cc', topics, device: ntDevName() }] });
}
async function ntUnsubscribe() {
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { if (ntSignedIn()) await THP_SB.rest('push_subscriptions?endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE' }).catch(() => {}); await sub.unsubscribe(); }
  } catch (e) {}
  localStorage.removeItem(NT_SUB);
}
async function ntDevices(force) {
  if (!ntSignedIn() || (NT.devices && !force)) return;
  try { NT.devices = await THP_SB.rest('push_subscriptions?select=id,device,app,endpoint,created_at,last_used_at&order=created_at.desc'); NT.err = ''; } catch (e) { NT.devices = []; NT.err = e.message; }
  if (/\/notif/.test(location.hash)) render();
}
/* master toggle */
async function ntSetEnabled(on) {
  const p = ntRead();
  if (on) {
    if (ntSupport() !== 'ok') return render();
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') { p.enabled = false; ntWrite(p); render(); return; }
    p.enabled = true; ntWrite(p);
    try { await ntPush(p); } catch (e) { THP.ui.toast('Push niet ingesteld: ' + e.message, { type: 'err' }); }
  } else { p.enabled = false; ntWrite(p); await ntUnsubscribe(); try { await ntPush(p); } catch (e) {} }
  ntSchedule(); NT.devices = null; ntDevices(true); render();
}
/* test: server push to my own devices; local notification when the server is unreachable */
async function ntTest() {
  const local = async () => { const reg = await navigator.serviceWorker.ready; await reg.showNotification('THP Command Center', { body: 'Testmelding', icon: 'icons/icon-192-v4.png', badge: 'icons/icon-192-v4.png', tag: 'thp-test', data: { url: './#/m/14/notif' } }); };
  if (Notification.permission !== 'granted') return THP.ui.toast('Meldingen staan uit', { type: 'err' });
  if (ntSignedIn() && navigator.onLine && localStorage.getItem(NT_SUB)) {
    try {
      const r = await fetch(THP_SB.url + '/functions/v1/thp-push', { method: 'POST', headers: { apikey: THP_SB.key, Authorization: 'Bearer ' + await THP_SB.token(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: 'tasks', title: 'THP Command Center', body: 'Testmelding', url: './#/m/14/notif', member_ids: [THP_SB.uid()] }) });
      if (r.ok) return THP.ui.toast('Testmelding verstuurd', { type: 'ok' });
      throw new Error('HTTP ' + r.status);
    } catch (e) { await local(); return THP.ui.toast('Push-server niet bereikbaar · lokale testmelding', { type: 'err' }); }
  }
  await local(); THP.ui.toast('Lokale testmelding', { type: 'ok' });
}
/* manual push (Leden composer) */
async function thpPushSend(msg) {
  const r = await fetch(THP_SB.url + '/functions/v1/thp-push', { method: 'POST', headers: { apikey: THP_SB.key, Authorization: 'Bearer ' + await THP_SB.token(), 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
  if (!r.ok) { let m = 'HTTP ' + r.status; try { const j = await r.json(); m = j.error || j.message || m; } catch (e) {} throw new Error(m); }
  return r.json().catch(() => ({}));
}
/* ---------- local reminders ---------- */
const ntToday = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ntMin = hm => { const [h, m] = String(hm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
function ntQuiet(p, d = new Date()) { if (!p.quiet_on) return false; const n = d.getHours() * 60 + d.getMinutes(), a = ntMin(p.quiet_start), b = ntMin(p.quiet_end); return a <= b ? n >= a && n < b : n >= a || n < b; }
function ntDue(p) { // reminders for today: [{k, at(ms), title, body}]
  const out = [], d0 = new Date(); d0.setHours(0, 0, 0, 0); const at = hm => d0.getTime() + ntMin(hm) * 60000;
  const pushOn = !!localStorage.getItem(NT_SUB); // server sends habits/reflection/pulse when push is on
  if (p.topics.todo_due && typeof state !== 'undefined') {
    const td = ntToday(), tm = ntToday(new Date(Date.now() + 864e5)), open = state.tasks.filter(t => t.status !== 'Completed' && t.deadline);
    const a = open.filter(t => t.deadline <= td).length, b = open.filter(t => t.deadline === tm).length;
    if (a || b) out.push({ k: 'todo_due', at: at(p.todo_due_time), title: 'Deadlines', body: [a ? `${a} vandaag` : '', b ? `${b} morgen` : ''].filter(Boolean).join(' · '), url: './#/m/09' });
  }
  if (!pushOn) {
    if (p.topics.habits) out.push({ k: 'habits', at: at(p.habit_time), title: 'Habits', body: p.pulse_lang === 'en' ? 'Time to check your habits' : 'Tijd om je habits af te vinken', url: './#/home' });
    if (p.topics.daily_reflection) out.push({ k: 'daily_reflection', at: at(p.reflection_time), title: p.pulse_lang === 'en' ? 'Daily reflection' : 'Dagelijkse reflectie', body: p.pulse_lang === 'en' ? 'How was today?' : 'Hoe was vandaag?', url: './#/academy/story' });
    if (p.topics.daily_pulse) out.push({ k: 'daily_pulse', at: at(p.daily_pulse_time), title: 'Daily Pulse', body: 'Live the Moment. Embrace the Shock. Feel the Pulse.', url: './#/widget' });
  }
  return out;
}
async function ntTick() {
  const p = ntRead(); if (!p.enabled || !('Notification' in window) || Notification.permission !== 'granted') return;
  let fired = {}; try { fired = JSON.parse(localStorage.getItem(NT_FIRED)) || {}; } catch (e) {}
  const td = ntToday(), now = Date.now();
  for (const r of ntDue(p)) {
    if (fired[r.k] === td || now < r.at || now - r.at > 3 * 3600e3 || ntQuiet(p)) continue;
    fired[r.k] = td; localStorage.setItem(NT_FIRED, JSON.stringify(fired));
    try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(r.title, { body: r.body, icon: 'icons/icon-192-v4.png', tag: 'thp-' + r.k, data: { url: r.url } }); } catch (e) {}
  }
}
/* hand today's schedule to the SW (periodic background sync where the browser supports it) */
async function ntSchedule() {
  try {
    const p = ntRead(), c = await caches.open('thp-reminders');
    const list = p.enabled ? ntDue(p).filter(r => !ntQuiet(p, new Date(r.at))) : [];
    await c.put('/__thp_reminders', new Response(JSON.stringify({ day: ntToday(), list }), { headers: { 'Content-Type': 'application/json' } }));
    const reg = await navigator.serviceWorker.ready;
    if (p.enabled && 'periodicSync' in reg) await reg.periodicSync.register('thp-reminders', { minInterval: 3600e3 }).catch(() => {});
  } catch (e) {}
}
setInterval(ntTick, 60000); setTimeout(() => { ntTick(); ntSchedule(); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) ntTick(); });
if (window.THP_SB) THP_SB.onChange(() => { NT.devices = null; if (ntSignedIn()) ntPull().then(() => ntPush(ntRead()).catch(() => {})); });
window.THP_NOTIFY = { read: ntRead, save: ntSave, setEnabled: ntSetEnabled, test: ntTest, send: thpPushSend, devices: ntDevices, support: ntSupport, topics: NT_TOPICS };
