/* THP Downloader: paste a social media / media link -> public info, thumbnail, direct media download,
   save into Files or the "Content Library" in Docs. Uses the free Supabase Edge Function "thp-media"
   (official oEmbed + Open Graph only). No DRM/protection circumvention, no platform video extraction. */
'use strict';
const DL = {
  FN: 'https://jspsfhpuxuqzimhobhfv.supabase.co/functions/v1/thp-media',
  ANON: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpzcHNmaHB1eHVxemltaG9iaGZ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMzc4NjEsImV4cCI6MjExMTYxMzg2MX0.H0Qu9DfAo-t-7nnpIYYyIFYn-2SMopPOxD5JkwfhwNY', // public anon key (not a secret)
  url: '', res: null, busy: false, err: '', msg: ''
};
const DL_RECENT = 'thp-dl-recent';
const DL_PLATFORMS = [
  ['YouTube', 'Title, channel, thumbnail', 'No (not exposed; against YouTube terms) — use YouTube Studio for your own uploads'],
  ['TikTok', 'Title, creator, cover (when TikTok provides it)', 'No — use TikTok “Save video” or Download your data'],
  ['Instagram', 'Caption & preview image (when public)', 'No — use Instagram “Download your information”'],
  ['X (Twitter)', 'Post text, author, image', 'No (not exposed)'],
  ['Facebook', 'Title (often limited)', 'No'],
  ['Vimeo / SoundCloud', 'Title, creator, artwork', 'Only where the owner enabled downloads (on their site)'],
  ['Pinterest / Reddit', 'Title & preview image', 'Images: yes via “Save image”'],
  ['Direct file link (.mp4, .mp3, .jpg…)', 'File name & type', 'Yes — download or save to Files (max 60 MB via helper)']
];
const dlRecent = () => { try { return JSON.parse(localStorage.getItem(DL_RECENT) || '[]'); } catch (e) { return []; } };
function dlRemember(r) { try { localStorage.setItem(DL_RECENT, JSON.stringify([{ url: r.url, title: r.title || r.url, platform: r.platformName, at: Date.now() }, ...dlRecent().filter(x => x.url !== r.url)].slice(0, 8))); } catch (e) {} }
const dlApi = (params, opts = {}) => fetch(DL.FN + '?' + new URLSearchParams(params), { headers: { Authorization: 'Bearer ' + DL.ANON, apikey: DL.ANON }, ...opts });
const MEDIA_RE = /\.(mp4|m4v|mov|webm|mp3|m4a|aac|wav|ogg|opus|flac|jpe?g|png|gif|webp|avif)(\?|#|$)/i;

function viewDownloader() {
  const r = DL.res, rec = dlRecent();
  return `<div class="page-head app-head"><div class="eyebrow">${ic('dl')} THP OS · Downloader</div><h1 class="h1">Link Downloader</h1><p class="lead">Paste a link from social media or a direct file. Get the info and thumbnail, download direct files, or save it to your Content Library.</p></div>
    <div class="dl-legal">${ic('info')}<span><b>Alleen voor je eigen content of content waarvoor je toestemming hebt.</b> Respecteer auteursrecht en de regels van elk platform.</span></div>
    <form class="dl-form" data-dlform><label class="pulse-search">${ic('chain')}<input id="dlUrl" type="url" inputmode="url" placeholder="Paste a link (TikTok, Instagram, YouTube, X, .mp4 …)" value="${esc(DL.url)}" autocomplete="off" enterkeyhint="go" aria-label="Link"></label>
      <div class="btn-row"><button type="submit" class="btn-primary"${DL.busy ? ' disabled' : ''}>${ic('search')} ${DL.busy ? 'Checking…' : 'Check link'}</button>${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn-outline" data-dl="paste">Paste</button>` : ''}</div></form>
    ${DL.err ? `<div class="card card-pad dl-err">⚠ ${esc(DL.err)}</div>` : ''}
    ${r ? dlResultCard(r) : ''}
    ${rec.length && !r ? `<section class="card card-pad"><div class="ns-h">${ic('history')} Recent links</div><div class="kb-recent">${rec.map(x => `<button type="button" class="chip" data-dl="recent" data-url="${esc(x.url)}">${esc(x.platform || '')} · ${esc(String(x.title).slice(0, 40))}</button>`).join('')}</div></section>` : ''}
    <section class="card card-pad"><details class="dl-what"${r ? '' : ' open'}><summary>${ic('layers')} What works per platform</summary>
      <div class="dl-table">${DL_PLATFORMS.map(([p, i, m]) => `<div class="dl-tr"><b>${p}</b><span><small>Info</small>${i}</span><span><small>Media file</small>${m}</span></div>`).join('')}</div>
      <p class="hint">Info comes from each platform’s official public embed data (oEmbed) and public preview tags, via a small free helper in your own Supabase project. Nothing is logged or stored there.</p></details></section>`;
}
function dlResultCard(r) {
  const media = r.media || [];
  return `<section class="card dl-res"><div class="dl-top">${r.thumbnail ? `<img class="dl-thumb" src="${esc(r.thumbnail)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : `<div class="dl-thumb ph">${ic(r.platform === 'direct' ? 'dl' : 'chain')}</div>`}
    <div class="dl-meta"><span class="badge badge-accent">${esc(r.platformName || 'Link')}</span><b class="dl-title">${esc(r.title || r.url)}</b>${r.author ? `<span class="hint">${esc(r.author)}</span>` : ''}</div></div>
    ${r.text || r.description ? `<p class="dl-desc">${esc(String(r.text || r.description).slice(0, 400))}</p>` : ''}
    ${media.length ? `<div class="dl-media">${media.map((m, i) => `<div class="dl-m"><span>${ic(/^audio/.test(m.type) ? 'cc' : /^image/.test(m.type) ? 'image' : 'dl')} ${esc(m.label)} · ${esc(m.type)}${m.size ? ' · ' + fmtSize(m.size) : ''}</span><div class="btn-row"><button type="button" class="btn-primary btn-sm" data-dl="get" data-i="${i}">${ic('down')} Download</button><button type="button" class="btn-outline btn-sm" data-dl="save" data-i="${i}">${ic('files')} Save to Files</button></div></div>`).join('')}</div>` : ''}
    <div class="dl-note">${ic('info')}<span>${esc(r.note || (media.length ? 'Direct media found.' : 'No downloadable media file is publicly exposed for this link.'))}</span></div>
    ${DL.msg ? `<div class="dl-msg">${esc(DL.msg)}</div>` : ''}
    <div class="btn-row wrap"><button type="button" class="btn-primary" data-dl="library">${ic('doc')} Save to Content Library</button>${r.thumbnail ? `<button type="button" class="btn-outline" data-dl="thumb">${ic('image')} Save thumbnail</button>` : ''}<a class="btn-outline" href="${esc(r.url)}" target="_blank" rel="noopener">${ic('ext')} Open original</a><button type="button" class="btn-ghost" data-dl="clear">New link</button></div></section>`;
}
async function dlCheck(url) {
  url = String(url || '').trim(); if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  DL.url = url; DL.busy = true; DL.err = ''; DL.msg = ''; DL.res = null; render();
  try {
    let host = ''; try { host = new URL(url).hostname; } catch (e) { throw new Error('This is not a valid link.'); }
    const r = await dlApi({ url });
    const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || ('Helper error ' + r.status));
    DL.res = j; dlRemember(j);
  } catch (e) {
    // Offline or helper unavailable: direct media links still work client-side
    if (MEDIA_RE.test(url)) { DL.res = { url, platform: 'direct', platformName: 'Direct file', title: decodeURIComponent(url.split('?')[0].split('/').pop()), media: [{ url, type: 'application/octet-stream', label: 'Original file' }], note: 'Direct file link.' }; }
    else DL.err = (e.message || String(e)) + (navigator.onLine ? '' : ' (you are offline)');
  }
  DL.busy = false; render();
}
async function dlFetchBlob(url) {
  // 1) via the helper (handles sites without CORS, max 60 MB) 2) straight from the site (works when it allows CORS, any size)
  let msg = '';
  try { const r = await dlApi({ action: 'proxy', url }); if (r.ok) return await r.blob(); msg = 'Download failed (' + r.status + ')'; try { msg = (await r.json()).error || msg; } catch (e) {} } catch (e) { msg = 'Helper unreachable'; }
  try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) return await r.blob(); } catch (e) {}
  throw new Error(msg + '. Open the original and save it from there.');
}
const dlName = (r, m, blob) => { const ext = (blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace('mpeg', 'mp3').replace('quicktime', 'mov').split(';')[0]; const n = (m && /\.[a-z0-9]{2,4}$/i.test(decodeURIComponent(m.url.split('?')[0].split('/').pop())) ? decodeURIComponent(m.url.split('?')[0].split('/').pop()) : safeName((r.title || r.platformName || 'download').slice(0, 60)) + '.' + ext); return safeName(n); };
function dlSetMsg(m) { DL.msg = m; const el = document.querySelector('.dl-msg'); if (el) el.textContent = m; else render(); }
document.addEventListener('submit', e => { const f = e.target.closest('[data-dlform]'); if (!f) return; e.preventDefault(); dlCheck(document.getElementById('dlUrl').value); });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-dl]'); if (!b) return;
  const a = b.dataset.dl, r = DL.res;
  if (a === 'paste') { try { const t = await navigator.clipboard.readText(); if (t) { document.getElementById('dlUrl').value = t.trim(); dlCheck(t); } } catch (er) {} return; }
  if (a === 'recent') { dlCheck(b.dataset.url); return; }
  if (a === 'clear') { DL.res = null; DL.url = ''; DL.msg = ''; render(); setTimeout(() => document.getElementById('dlUrl')?.focus(), 50); return; }
  if (!r) return;
  b.disabled = true;
  try {
    if (a === 'get' || a === 'save') {
      const m = r.media[+b.dataset.i]; dlSetMsg('Downloading…');
      const blob = await dlFetchBlob(m.url), name = dlName(r, m, blob);
      if (a === 'get') { saveBlob(blob, name); dlSetMsg(`✓ ${name} (${fmtSize(blob.size)}) downloaded`); }
      else { await saveToFiles(blob, name, 'Downloader'); dlSetMsg(`✓ ${name} saved in Files`); }
    } else if (a === 'thumb') {
      dlSetMsg('Saving thumbnail…'); const blob = await dlFetchBlob(r.thumbnail), name = safeName((r.title || r.platformName || 'thumbnail').slice(0, 50)) + '-thumbnail.' + ((blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'));
      await saveToFiles(blob, name, 'Downloader'); dlSetMsg(`✓ Thumbnail saved in Files`);
    } else if (a === 'library') {
      dlSetMsg('Saving…');
      const d = await createDoc({ title: r.title ? String(r.title).slice(0, 120) : r.url, folder: 'Content Library', status: 'Draft', html: '' });
      let img = ''; if (r.thumbnail) { try { const blob = await dlFetchBlob(r.thumbnail); const [f] = await addDocFiles(d, [new File([blob], 'thumbnail.' + ((blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')), { type: blob.type })], true); img = `<p><img data-file="${f.id}" alt="thumbnail"></p>`; } catch (er) {} }
      d.html = docSanitize(`${img}<table><tbody><tr><th>Platform</th><td>${esc(r.platformName || '')}</td></tr>${r.author ? `<tr><th>Creator</th><td>${r.authorUrl ? `<a href="${esc(r.authorUrl)}">${esc(r.author)}</a>` : esc(r.author)}</td></tr>` : ''}<tr><th>Link</th><td><a href="${esc(r.url)}">${esc(r.url)}</a></td></tr><tr><th>Saved</th><td>${new Date().toLocaleString('nl-NL')}</td></tr></tbody></table>${r.text || r.description ? `<h2>Text</h2><p>${esc(r.text || r.description)}</p>` : ''}<h2>Notes</h2><p><br></p>`);
      await saveDoc(d); location.hash = '#/doc/' + d.id;
    }
  } catch (er) { dlSetMsg('⚠ ' + (er.message || er)); }
  b.disabled = false;
});
