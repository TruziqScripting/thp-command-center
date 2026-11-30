/* THP OS account gate: once an admin has signed in on this device, the app only opens with a (cached) admin session.
   Works offline with the cached session. Lock (needs sign-in again) and logout live in Settings › Account.
   Armed by default (v47): the public URL never shows the greeting, tasks or docs without an admin session.
   Only an explicit device opt-out (localStorage thp-gate = '0', used by the mocked test suites) skips it. */
'use strict';
Object.assign(ICON, { x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>' }, ICON);
const GATE_KEY = 'thp-gate', LOCK_KEY = 'thp-locked';
const gateArmed = () => localStorage.getItem(GATE_KEY) !== '0';
const isLocked = () => localStorage.getItem(LOCK_KEY) === '1';
const gateOpen = () => !gateArmed() || (window.THP_SB && THP_SB.session && THP_SB.isAdmin() && !isLocked());
function gatePaint() {
  let el = document.getElementById('gate');
  if (gateOpen()) { if (el) el.remove(); document.body.classList.remove('gated'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); }
  document.body.classList.add('gated');
  const keep = el.querySelector('input[type=password]'); const typed = keep && keep.value;
  el.innerHTML = `<div class="gate-in"><span class="logo top-mark gate-mark" aria-hidden="true"></span>${authForm('THP Command Center')}</div>`;
  if (typed) { const k = el.querySelector('input[type=password]'); if (k) k.value = typed; }
}
window.authRepaint = gatePaint;
function acctCard() {
  const SB = window.THP_SB;
  if (!SB || !SB.session || !SB.isAdmin()) return authForm('Account');
  const sy = window.THP_SYNC;
  return `<section class="card card-pad acct">${cardHead('Account', 'lock', `<span class="badge badge-accent">admin</span>`)}
    <div class="acct-e">${esc(SB.email())}</div>
    <form class="acct-pw" data-acctpw><input type="password" name="pw" minlength="10" autocomplete="new-password" placeholder="Nieuw wachtwoord" aria-label="Nieuw wachtwoord" required><button class="btn-outline btn-sm">${ic('check')} Opslaan</button></form>
    <p class="ld-msg" id="acctMsg"></p>
    <div class="acct-row"><span>Cloud sync</span><span id="syncStatus" class="acct-st">${sy ? syncStatusHtml() : '—'}</span>
      <button type="button" class="btn-ghost btn-sm" data-acct="sync" aria-label="Sync nu">${ic('refresh')}</button>
      <label class="switch" aria-label="Cloud sync aan"><input type="checkbox" data-acct-sync ${!sy || sy.enabled() ? 'checked' : ''}><i></i></label></div>
    <div class="btn-row wrap"><button type="button" class="btn-outline btn-sm" data-acct="lock">${ic('lock')} Vergrendelen</button><button type="button" class="btn-outline btn-sm danger" data-acct="out">${ic('logout')} Uitloggen</button></div></section>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-acct]'); if (!b) return;
  const a = b.dataset.acct;
  if (a === 'lock') { localStorage.setItem(LOCK_KEY, '1'); gatePaint(); }
  else if (a === 'out') { if (!await THP.ui.confirm({ title: 'Uitloggen?', confirm: 'Uitloggen' })) return; await THP_SB.signOut(); }
  else if (a === 'sync' && window.THP_SYNC) THP_SYNC.now(true);
});
document.addEventListener('change', e => { if (e.target.matches('[data-acct-sync]') && window.THP_SYNC) THP_SYNC.setEnabled(e.target.checked); });
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-acctpw]'); if (!f) return;
  e.preventDefault(); const m = document.getElementById('acctMsg');
  try { await THP_SB.setPassword(f.pw.value); f.reset(); if (m) { m.textContent = '✓ Wachtwoord opgeslagen'; m.className = 'ld-msg ok'; } }
  catch (er) { if (m) { m.textContent = typeof AUTH_ERR === 'function' ? AUTH_ERR(er) : er.message; m.className = 'ld-msg err'; } }
});
/* session changes: arm the gate on admin sign-in, clear the lock, start sync */
function gateOnSession() {
  const SB = window.THP_SB;
  if (SB && SB.session && SB.isAdmin()) {
    localStorage.setItem(GATE_KEY, '1'); localStorage.removeItem(LOCK_KEY);
    if (typeof thpLoad === 'function') thpLoad('sync.js').then(() => window.THP_SYNC && THP_SYNC.start()).catch(() => {});
  }
  gatePaint();
}
if (window.THP_SB) {
  THP_SB.onChange(gateOnSession);
  /* signed in with a password earlier and the lock was opened by signing in again: auth.js clears it via onChange */
  gatePaint();
  (async () => {
    if (THP_SB.hashP) await THP_SB.hashP;
    if (THP_SB.hashErr && typeof AUTH !== 'undefined') { AUTH.err = THP_SB.hashErr; gatePaint(); }
    if (THP_SB.session && navigator.onLine) { try { const p = await THP_SB.loadProfile(); if (!p || p.role !== 'admin') THP_SB.forget(); } catch (er) { if (er.status === 401) THP_SB.forget(); } if (typeof render === 'function') render(); }
    gateOnSession();
  })();
}
