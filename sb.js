/* THP Supabase client (no SDK): auth session, REST, RPC and Storage for the admin CC.
   Shared on purpose: window.THP_SB is the one client + session for Leden, Cloud, sync and future add-ons
   (Academy, Habits, To do, Notes, the widget-key configurator). Session is kept in localStorage, so the app opens offline. */
'use strict';
(() => {
  const URL_ = 'https://jspsfhpuxuqzimhobhfv.supabase.co', KEY = 'sb_publishable_JiKTqi1h-CSCGFnQT-OyeQ_WZn5I3C2'; // public client key (not a secret)
  const SKEY = 'thp-sb-session', PKEY = 'thp-sb-profile';
  const rd = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const wr = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const subs = new Set();
  /* One session for both THP apps on this origin: the members app (supabase-js, storageKey 'thpm-auth') and the CC read and write the same
     stored session, so signing in on either works for both and a refresh by one is picked up by the other (no stale refresh tokens). */
  const SHARED = 'thpm-auth';
  const fromShared = () => { const j = rd(SHARED); return j && j.access_token && j.refresh_token && j.user && j.user.id ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || 0, user: { id: j.user.id, email: j.user.email }, raw: j.user } : null; };
  const pick = () => { const a = rd(SKEY), b = fromShared(); if (a && b && b.user.id === a.user.id) return (b.expires_at || 0) >= (a.expires_at || 0) ? b : a; return b || a; };
  const SB = { url: URL_, key: KEY, session: pick(), profile: rd(PKEY), BUCKET: 'admin-cloud' };
  if (SB.profile && SB.session && SB.profile.id !== SB.session.user.id) SB.profile = null;
  const emit = () => subs.forEach(f => { try { f(SB.session, SB.profile); } catch (e) {} });
  SB.onChange = f => { subs.add(f); return () => subs.delete(f); };
  SB.uid = () => SB.session && SB.session.user && SB.session.user.id || null;
  SB.email = () => SB.session && SB.session.user && SB.session.user.email || '';
  SB.isAdmin = () => !!(SB.profile && SB.profile.role === 'admin' && SB.profile.id === SB.uid());
  const errOf = async r => { let j = null; try { j = await r.json(); } catch (e) {} const m = j && (j.msg || j.message || j.error_description || j.error) || ('HTTP ' + r.status); const e = new Error(m); e.status = r.status; e.code = j && j.code; return e; };
  function setSession(j) {
    if (!j || !j.access_token) { SB.session = null; wr(SKEY, null); return; }
    const exp = j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), raw = j.user && Object.keys(j.user).length > 2 ? j.user : (SB.session && SB.session.raw) || j.user;
    SB.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: exp, user: { id: j.user.id, email: j.user.email }, raw };
    wr(SKEY, SB.session);
    wr(SHARED, { access_token: j.access_token, token_type: 'bearer', expires_in: Math.max(0, exp - Math.floor(Date.now() / 1000)), expires_at: exp, refresh_token: j.refresh_token, user: raw });
  }
  /* forget the session in the CC only (e.g. a non-admin member session from the members app): never signs the members app out */
  const IGN = 'thp-sb-ignored';
  SB.forget = () => { const u = SB.uid(); SB.session = null; SB.profile = null; wr(SKEY, null); wr(PKEY, null); if (u) wr(IGN, u); };
  if (SB.session && SB.session.user.id === rd(IGN)) SB.session = null;
  async function auth(path, body, method = 'POST', bearer) {
    const r = await fetch(URL_ + '/auth/v1/' + path, { method, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw await errOf(r);
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  let refreshing = null;
  SB.refresh = () => refreshing || (refreshing = (async () => {
    // the members app may have refreshed already: adopt its newer session instead of reusing an old refresh token
    const sh = fromShared(); if (sh && SB.session && sh.user.id === SB.session.user.id && sh.refresh_token !== SB.session.refresh_token && sh.expires_at - 60 > Date.now() / 1000) { SB.session = sh; wr(SKEY, sh); return; }
    try { const j = await auth('token?grant_type=refresh_token', { refresh_token: SB.session.refresh_token }); setSession(j); }
    catch (e) { if (e.status === 400 || e.status === 401) { setSession(null); emit(); } throw e; }
    finally { refreshing = null; }
  })());
  SB.token = async () => {
    if (!SB.session) throw Object.assign(new Error('Niet ingelogd'), { status: 401 });
    if (SB.session.expires_at - 60 < Date.now() / 1000) await SB.refresh();
    return SB.session.access_token;
  };
  /* After any sign-in: load the profile and refuse non-admins */
  async function afterSignIn(j) {
    wr(IGN, null); setSession(j);
    const p = await SB.loadProfile();
    if (!p || p.role !== 'admin') { SB.forget(); throw Object.assign(new Error('Geen admin-account'), { code: 'not_admin' }); }
    emit(); return p;
  }
  SB.loadProfile = async () => {
    const rows = await SB.rest('profiles?select=id,display_name,role&id=eq.' + SB.uid());
    SB.profile = rows && rows[0] || null; wr(PKEY, SB.profile); return SB.profile;
  };
  SB.signInPassword = (email, password) => auth('token?grant_type=password', { email, password }).then(afterSignIn);
  /* E-mail links come back to this app (allowed redirect: …/thp-command-center/**) */
  const back = () => encodeURIComponent(location.origin + location.pathname);
  SB.sendCode = email => auth('otp?redirect_to=' + back(), { email, create_user: false }); // magic link (and a code where the template has one)
  SB.verifyCode = (email, token) => auth('verify', { type: 'email', email, token }).then(afterSignIn);
  SB.sendReset = email => auth('recover?redirect_to=' + back(), { email });
  /* Have I Been Pwned range API (k-anonymity: only the first 5 hex chars of the SHA-1 leave the device) → times seen in breaches */
  SB.pwned = async password => {
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password)))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'Add-Padding': 'true' } });
    if (!r.ok) throw new Error('Wachtwoordcontrole niet bereikbaar');
    const line = (await r.text()).split('\n').find(l => l.startsWith(h.slice(5)));
    return line ? parseInt(line.split(':')[1], 10) || 0 : 0;
  };
  SB.PW_MIN = 10;
  SB.setPassword = async password => {
    if (String(password).length < SB.PW_MIN) throw Object.assign(new Error('Minimaal ' + SB.PW_MIN + ' tekens.'), { code: 'pw_short' });
    if (await SB.pwned(password) > 0) throw Object.assign(new Error('Dit wachtwoord komt voor in bekende datalekken. Kies een ander.'), { code: 'pw_pwned' });
    await auth('user', { password }, 'PUT', await SB.token());
  };
  SB.signOut = async quiet => { const t = SB.session && SB.session.access_token; setSession(null); wr(SHARED, null); SB.profile = null; wr(PKEY, null); if (t) auth('logout?scope=local', null, 'POST', t).catch(() => {}); if (!quiet) emit(); };
  /* Links from auth e-mails come back as #access_token=…&type=… (recovery / magiclink): take the session, then clean the hash */
  SB.fromHash = async () => {
    const h = location.hash; if (!/access_token=/.test(h)) return null;
    const q = new URLSearchParams(h.replace(/^#\/?/, '')), type = q.get('type') || '';
    history.replaceState(null, '', location.pathname + location.search + (type === 'recovery' ? '#/m/14/account' : '#/home'));
    const at = q.get('access_token');
    const u = await fetch(URL_ + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + at } }).then(r => r.ok ? r.json() : null);
    if (!u) return null;
    await afterSignIn({ access_token: at, refresh_token: q.get('refresh_token'), expires_at: +q.get('expires_at') || 0, expires_in: +q.get('expires_in') || 3600, user: u });
    return type;
  };
  if (/access_token=/.test(location.hash)) SB.hashP = SB.fromHash().catch(e => { SB.hashErr = e.message; });
  if (/error_description=/.test(location.hash)) { SB.hashErr = decodeURIComponent((location.hash.match(/error_description=([^&]+)/) || [])[1] || '').replace(/\+/g, ' '); history.replaceState(null, '', location.pathname + '#/home'); }

  /* REST + RPC (PostgREST) */
  SB.rest = async (path, { method = 'GET', body, prefer, range } = {}) => {
    const go = async tok => fetch(URL_ + '/rest/v1/' + path, { method, headers: { apikey: KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}), ...(range ? { Range: range } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    let r = await go(await SB.token());
    if (r.status === 401 && SB.session) { await SB.refresh(); r = await go(SB.session.access_token); }
    if (!r.ok) throw await errOf(r);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  SB.rpc = (fn, args = {}) => SB.rest('rpc/' + fn, { method: 'POST', body: args });

  /* Storage (bucket admin-cloud; every path under <uid>/) */
  const enc = p => String(p).split('/').map(encodeURIComponent).join('/');
  const sreq = async (path, opt = {}) => {
    const r = await fetch(URL_ + '/storage/v1/' + path, { ...opt, headers: { apikey: KEY, Authorization: 'Bearer ' + await SB.token(), ...(opt.json ? { 'Content-Type': 'application/json' } : {}), ...(opt.headers || {}) }, body: opt.json ? JSON.stringify(opt.json) : opt.body });
    if (!r.ok) throw await errOf(r); return r;
  };
  const CHUNK = 6 * 1024 * 1024; // Supabase resumable uploads use 6 MB chunks
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  function xhr(method, url, headers, body, onProgress) {
    return new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open(method, url);
      Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
      if (onProgress && x.upload) x.upload.onprogress = e => onProgress(e.loaded);
      x.onload = () => x.status < 300 ? ok(x) : no(Object.assign(new Error(((() => { try { const j = JSON.parse(x.responseText); return j.message || j.error; } catch (e) { return ''; } })()) || 'HTTP ' + x.status), { status: x.status }));
      x.onerror = () => no(new Error('Netwerkfout')); x.onabort = () => no(new Error('Gestopt'));
      x.send(body);
    });
  }
  const mkStorage = B => { const storage = {
    bucket: () => B,
    root: () => SB.uid() + '/',
    async list(prefix) {
      const out = []; let offset = 0;
      for (;;) {
        const r = await sreq('object/list/' + B, { method: 'POST', json: { prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } } });
        const j = await r.json(); out.push(...j); if (j.length < 1000) break; offset += 1000;
      }
      return out;
    },
    async listAll(prefix) { // every object under a folder (recursive)
      const out = [];
      for (const it of await storage.list(prefix)) { const p = prefix + it.name; if (it.id) out.push(p); else out.push(...await storage.listAll(p + '/')); }
      return out;
    },
    /* Upload with progress. Up to 6 MB: one request. Bigger: resumable (TUS) in 6 MB chunks; a failed chunk is retried from the server's offset. */
    async upload(path, blob, { onProgress, upsert = true, signal } = {}) {
      const type = blob.type || 'application/octet-stream', tok = await SB.token();
      if (blob.size <= CHUNK) {
        await xhr('POST', URL_ + '/storage/v1/object/' + B + '/' + enc(path), { apikey: KEY, Authorization: 'Bearer ' + tok, 'x-upsert': String(upsert), 'Content-Type': type }, blob, onProgress);
        onProgress && onProgress(blob.size); return path;
      }
      const meta = `bucketName ${b64(B)},objectName ${b64(path)},contentType ${b64(type)},cacheControl ${b64('3600')}`;
      const c = await xhr('POST', URL_ + '/storage/v1/upload/resumable', { apikey: KEY, Authorization: 'Bearer ' + tok, 'Tus-Resumable': '1.0.0', 'Upload-Length': String(blob.size), 'Upload-Metadata': meta, 'x-upsert': String(upsert) }, null);
      let loc = c.getResponseHeader('Location'); if (!loc) throw new Error('Upload kon niet starten');
      if (loc.startsWith('/')) loc = URL_ + loc;
      let off = 0, tries = 0;
      while (off < blob.size) {
        if (signal && signal.aborted) throw new Error('Gestopt');
        try {
          const end = Math.min(off + CHUNK, blob.size), base = off;
          const x = await xhr('PATCH', loc, { apikey: KEY, Authorization: 'Bearer ' + await SB.token(), 'Tus-Resumable': '1.0.0', 'Upload-Offset': String(off), 'Content-Type': 'application/offset+octet-stream' }, blob.slice(off, end), n => onProgress && onProgress(base + n));
          off = +x.getResponseHeader('Upload-Offset') || end; tries = 0;
        } catch (e) {
          if (++tries > 4) throw e;
          await new Promise(r => setTimeout(r, 800 * tries));
          try { const h = await xhr('HEAD', loc, { apikey: KEY, Authorization: 'Bearer ' + await SB.token(), 'Tus-Resumable': '1.0.0' }, null); off = +h.getResponseHeader('Upload-Offset') || off; } catch (er) {}
        }
      }
      onProgress && onProgress(blob.size); return path;
    },
    async download(path) { return (await sreq('object/authenticated/' + B + '/' + enc(path))).blob(); },
    async signedUrl(path, expiresIn = 3600) { const j = await (await sreq('object/sign/' + B + '/' + enc(path), { method: 'POST', json: { expiresIn } })).json(); return URL_ + '/storage/v1' + (j.signedURL || j.signedUrl); },
    async move(from, to) { await sreq('object/move', { method: 'POST', json: { bucketId: B, sourceKey: from, destinationKey: to } }); },
    async remove(paths) { if (paths.length) await sreq('object/' + B, { method: 'DELETE', json: { prefixes: paths } }); }
  }; return storage; };
  SB.storage = mkStorage(SB.BUCKET);
  SB.bucket = name => mkStorage(name); // same API on another bucket (course-media, content-media); access is enforced by storage RLS
  window.THP_SB = SB;
  window.addEventListener('storage', e => {
    if (e.key === SKEY) { SB.session = rd(SKEY); SB.profile = rd(PKEY); emit(); }
    else if (e.key === SHARED) { const sh = fromShared(); if (!sh) return; if (SB.session && sh.user.id === SB.session.user.id) { SB.session = sh; wr(SKEY, sh); } else if (!SB.session && sh.user.id !== rd(IGN)) { SB.session = sh; wr(SKEY, sh); SB.loadProfile().then(p => { if (!p || p.role !== 'admin') SB.forget(); emit(); }).catch(() => {}); } }
  });
})();
