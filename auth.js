/* Sign-in form for the admin CC (THP_SB). Used by the app gate (lock.js), Leden, Cloud and Settings. Inline errors only. */
'use strict';
const AUTH = { mode: 'pw', email: '', msg: '', err: '', busy: false };
const AUTH_ERR = e => {
  const m = String(e && e.message || e || '');
  if (e && e.code === 'not_admin') return 'Dit account heeft geen admin-rechten.';
  if (e && (e.code === 'pw_short' || e.code === 'pw_pwned')) return m;
  if (/password should be|weak password/i.test(m)) return 'Wachtwoord is te zwak.';
  if (/invalid login credentials/i.test(m)) return 'E-mail of wachtwoord klopt niet.';
  if (/email not confirmed/i.test(m)) return 'E-mailadres is nog niet bevestigd.';
  if (/token has expired|invalid/i.test(m) && AUTH.mode === 'code') return 'Code klopt niet of is verlopen.';
  if ((e && (e.status === 429 || /over_email_send_rate_limit|email_rate/i.test(e.code || ''))) || /email rate limit|over_email_send/i.test(m)) { AUTH.mode = 'pw'; return 'Er zijn te veel inlog-e-mails verstuurd. Log in met je wachtwoord; een nieuwe inloglink kan pas later weer.'; }
  if (/rate limit|too many|security purposes/i.test(m)) return 'Te veel pogingen. Probeer het over een minuut opnieuw.';
  if (/failed to fetch|netwerk|network/i.test(m) || !navigator.onLine) return 'Geen verbinding.';
  return m || 'Inloggen mislukt.';
};
const auRender = () => { render(); if (window.authRepaint) authRepaint(); };
function authForm(title = 'Inloggen') {
  // signed in (shared session) but the admin profile is still loading: never show a second login
  if (window.THP_SB && THP_SB.session && !THP_SB.profile && navigator.onLine) return `<div class="card card-pad au-card"><div class="empty"><span class="lz-spin sm"></span></div></div>`;
  const a = AUTH, dis = a.busy ? ' disabled' : '';
  const email = `<label class="au-f"><span>E-mail</span><input type="email" name="email" autocomplete="username" inputmode="email" required value="${esc(a.email)}"></label>`;
  const body = a.mode === 'code-sent'
    ? `<label class="au-f"><span>Code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="btn-primary au-go"${dis}>Bevestigen</button>`
    : a.mode === 'code' || a.mode === 'reset'
      ? `${email}<button class="btn-primary au-go"${dis}>${a.mode === 'code' ? 'Stuur inloglink' : 'Stuur resetlink'}</button>`
      : `${email}<label class="au-f"><span>Wachtwoord</span><input type="password" name="password" autocomplete="current-password" required></label><button class="btn-primary au-go"${dis}>Inloggen</button>`;
  const alt = a.mode === 'pw' ? `<button type="button" class="btn-ghost btn-sm" data-au="code">Inloglink per e-mail</button><button type="button" class="btn-ghost btn-sm" data-au="reset">Wachtwoord vergeten</button>`
    : `<button type="button" class="btn-ghost btn-sm" data-au="pw">Met wachtwoord</button>`;
  return `<form class="card card-pad au-card" data-auform><h2 class="h2">${ic('lock')} ${esc(title)}</h2>${body}
    ${a.err ? `<p class="au-err" role="alert">${esc(a.err)}</p>` : ''}${a.msg ? `<p class="au-ok" role="status">${esc(a.msg)}</p>` : ''}<div class="au-alt">${alt}</div></form>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-au]'); if (!b) return;
  e.preventDefault(); const f = b.closest('form'); if (f && f.email) AUTH.email = f.email.value.trim();
  Object.assign(AUTH, { mode: b.dataset.au, err: '', msg: '' }); auRender();
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-auform]'); if (!f) return;
  e.preventDefault(); if (AUTH.busy) return;
  const SB = window.THP_SB; if (f.email) AUTH.email = f.email.value.trim();
  Object.assign(AUTH, { busy: true, err: '', msg: '' }); auRender();
  try {
    if (AUTH.mode === 'pw') { await SB.signInPassword(AUTH.email, f.password.value); AUTH.mode = 'pw'; }
    else if (AUTH.mode === 'code') { await SB.sendCode(AUTH.email); AUTH.mode = 'code-sent'; AUTH.msg = 'Inloglink verstuurd naar ' + AUTH.email; }
    else if (AUTH.mode === 'code-sent') { await SB.verifyCode(AUTH.email, f.code.value.trim()); AUTH.mode = 'pw'; }
    else if (AUTH.mode === 'reset') { await SB.sendReset(AUTH.email); AUTH.msg = 'Resetlink verstuurd naar ' + AUTH.email; }
  } catch (er) { AUTH.err = AUTH_ERR(er); }
  AUTH.busy = false; auRender();
});
/* Re-render when the session changes (sign-in, sign-out, refresh failure, other tab) */
if (window.THP_SB) THP_SB.onChange(() => { if (typeof render === 'function') render(); });
