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
  ['Direct file link (.mp4, .mp3, .jpg…)', 'File name & type', 'Yes — the full file (max 100 MB via helper)'],
  ['X (Twitter)', 'Post text, author', 'Photos: yes (original size). Video: no — cover image'],
  ['Pinterest', 'Pin title', 'Pin image: yes (original size)'],
  ['Imgur', 'Title', 'Image / video: yes (i.imgur.com)'],
  ['Reddit', 'Post title', 'i.redd.it images, galleries and v.redd.it video (video without sound + separate audio track): yes'],
  ['YouTube', 'Title, channel', 'No (against YouTube terms) — thumbnail as JPG'],
  ['TikTok', 'Title, creator', 'No — cover image as JPG'],
  ['Instagram / Facebook', 'Preview (when public)', 'No — preview image as JPG when available'],
  ['Vimeo / SoundCloud', 'Title, creator', 'No (only on their own site when the owner allows it) — thumbnail / artwork as JPG']
];
const dlRecent = () => { try { return JSON.parse(localStorage.getItem(DL_RECENT) || '[]'); } catch (e) { return []; } };
function dlRemember(r) { try { localStorage.setItem(DL_RECENT, JSON.stringify([{ url: r.url, title: r.title || r.url, platform: r.platformName, at: Date.now() }, ...dlRecent().filter(x => x.url !== r.url)].slice(0, 8))); } catch (e) {} }
const dlApi = (params, opts = {}) => fetch(DL.FN + '?' + new URLSearchParams(params), { headers: { Authorization: 'Bearer ' + DL.ANON, apikey: DL.ANON }, ...opts });
const MEDIA_RE = /\.(mp4|m4v|mov|webm|mp3|m4a|aac|wav|ogg|opus|flac|jpe?g|png|gif|webp|avif)(\?|#|$)/i;

function viewDownloader() {
  const r = DL.res, rec = dlRecent();
  return `<div class="page-head app-head"><div class="eyebrow">${ic('dl')} THP OS · Downloader</div><h1 class="h1">Downloader</h1></div>
    <div class="dl-legal">${ic('info')}<span>Alleen eigen content of met toestemming.</span></div>
    <form class="dl-form" data-dlform><label class="pulse-search">${ic('chain')}<input id="dlUrl" type="url" inputmode="url" placeholder="Link" value="${esc(DL.url)}" autocomplete="off" enterkeyhint="go" aria-label="Link"></label>
      <div class="btn-row"><button type="submit" class="btn-primary"${DL.busy ? ' disabled' : ''}>${ic('search')} ${DL.busy ? 'Checking…' : 'Check link'}</button>${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn-outline" data-dl="paste">Paste</button>` : ''}</div></form>
    ${DL.err ? `<div class="card card-pad dl-err">⚠ ${esc(DL.err)}</div>` : ''}
    ${r ? dlResultCard(r) : ''}
    ${rec.length && !r ? `<section class="card card-pad"><div class="ns-h">${ic('history')} Recent links</div><div class="kb-recent">${rec.map(x => `<button type="button" class="chip" data-dl="recent" data-url="${esc(x.url)}">${esc(x.platform || '')} · ${esc(String(x.title).slice(0, 40))}</button>`).join('')}</div></section>` : ''}`;
}
const DL_KIND = t => /^video/.test(t) ? 'Video' : /^audio/.test(t) ? 'Audio' : 'Image';
function dlAssets(r) {
  const media = (r.media || []).map((m, i) => ({ ...m, k: 'm', i }));
  const hasImg = media.some(m => /^image/.test(m.type));
  const imgs = (r.images || []).filter(x => !(hasImg && /cover|preview/i.test(x.label))).map((m, i) => ({ ...m, k: 'i', i, thumb: true }));
  if (!media.length && !imgs.length && r.thumbnail) imgs.push({ url: r.thumbnail, type: 'image/jpeg', label: 'Thumbnail', k: 't', i: 0, thumb: true });
  return [...media, ...imgs];
}
const dlAsset = (r, k, i) => dlAssets(r).find(a => a.k === k && a.i === +i);
function dlResultCard(r) {
  const as = dlAssets(r), last = DL.last;
  return `<section class="card dl-res"><div class="dl-top">${r.thumbnail ? `<img class="dl-thumb" src="${esc(r.thumbnail)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : `<div class="dl-thumb ph">${ic(r.platform === 'direct' ? 'dl' : 'chain')}</div>`}
    <div class="dl-meta"><span class="badge badge-accent">${esc(r.platformName || 'Link')}</span><b class="dl-title">${esc(r.title || r.url)}</b>${r.author ? `<span class="hint">${esc(r.author)}</span>` : ''}</div></div>
    ${r.videoBlocked ? `<div class="dl-blocked">${ic('x')}<span>Video niet beschikbaar</span></div>` : ''}
    ${as.length ? `<div class="dl-media">${as.map(a => `<div class="dl-m"><span class="dl-ml">${ic(/^audio/.test(a.type) ? 'cc' : /^image/.test(a.type) ? 'image' : 'dl')}<b>${esc(a.label)}</b><small>${a.thumb ? 'JPG' : esc((a.type.split('/')[1] || '').replace('mpeg', 'mp3').replace('jpeg', 'jpg').toUpperCase())}${a.size ? ' · ' + fmtSize(a.size) : ''}</small></span><button type="button" class="btn-primary btn-sm" data-dl="get" data-k="${a.k}" data-i="${a.i}">${ic('down')} Download</button></div>`).join('')}</div>` : `<div class="dl-note">${ic('x')}<span>No file</span></div>`}
    <div class="dl-msg">${esc(DL.msg)}</div>
    ${last ? `<div class="btn-row wrap dl-done"><a class="btn-outline btn-sm" href="#/m/11">${ic('files')} Files</a><button type="button" class="btn-outline btn-sm" data-dl="device">${ic('down')} Save to device</button>${/^video|^audio\/(mp4|ogg|wav|flac|webm)/.test(last.type) ? `<button type="button" class="btn-outline btn-sm" data-dl="mp3">${ic('cc')} Make MP3</button>` : ''}</div>` : ''}
    <div class="btn-row wrap"><button type="button" class="btn-outline" data-dl="library">${ic('doc')} Content Library</button><a class="btn-outline" href="${esc(r.url)}" target="_blank" rel="noopener">${ic('ext')} Original</a><button type="button" class="btn-ghost" data-dl="clear">New link</button></div></section>`;
}
/* Reddit blocks server-side requests; the public post JSON is read from the user's own browser instead */
async function dlRedditClient(j) {
  const m = String(j.url).match(/\/comments\/([a-z0-9]+)/i) || String(j.url).match(/redd\.it\/([a-z0-9]+)$/i); if (!m) return;
  try {
    const d = await (await fetch(`https://www.reddit.com/comments/${m[1]}.json?raw_json=1`)).json();
    const p = d?.[0]?.data?.children?.[0]?.data || {}, s = (p.crosspost_parent_list || [])[0] || p, media = j.media = j.media || [], add = a => { if (a.url && !media.some(x => x.url === a.url)) media.push(a); };
    const rv = (s.secure_media || s.media || {}).reddit_video || (s.preview || {}).reddit_video_preview;
    if (rv && rv.fallback_url) { const v = rv.fallback_url.replace(/\?.*$/, ''); add({ url: v, type: 'video/mp4', label: `Video ${rv.height ? rv.height + 'p ' : ''}(no sound)` }); const id = (v.match(/v\.redd\.it\/([^/]+)/) || [])[1]; if (id) add({ url: `https://v.redd.it/${id}/DASH_AUDIO_128.mp4`, type: 'audio/mp4', label: 'Audio track' }); }
    const dest = s.url_overridden_by_dest || s.url || '';
    if (/^https:\/\/(i\.redd\.it|i\.imgur\.com)\//.test(dest) && MEDIA_RE.test(dest)) add({ url: dest, type: /\.(mp4|gifv)/i.test(dest) ? 'video/mp4' : 'image/' + ((dest.match(/\.(\w+)(\?|$)/) || [])[1] || 'jpeg').replace('jpg', 'jpeg'), label: 'Image' });
    Object.values(s.media_metadata || {}).forEach((x, i) => { const u = x.s && (x.s.u || x.s.gif); if (u) add({ url: u, type: x.m || 'image/jpeg', label: `Image ${i + 1}` }); });
    const pv = (((s.preview || {}).images || [])[0] || {}).source; if (pv && pv.url) { j.thumbnail = j.thumbnail || pv.url; j.images = j.images || []; j.images.push({ url: pv.url, type: 'image/jpeg', label: 'Preview image' }); }
    j.title = j.title || p.title; j.author = j.author || (p.author ? 'u/' + p.author : '');
  } catch (e) {}
}
/* Thumbnails/covers are always saved as JPG */
async function dlToJpg(blob) {
  if (blob.type === 'image/jpeg') return blob;
  try { const bm = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0);
    return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('JPG conversion failed')), 'image/jpeg', 0.92)); } catch (e) { return blob; }
}
async function dlCheck(url) {
  url = String(url || '').trim(); if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  DL.url = url; DL.busy = true; DL.err = ''; DL.msg = ''; DL.res = null; DL.last = null; render();
  try {
    let host = ''; try { host = new URL(url).hostname; } catch (e) { throw new Error('This is not a valid link.'); }
    const r = await dlApi({ url });
    const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || ('Helper error ' + r.status));
    if (j.platform === 'reddit' && !(j.media || []).length) await dlRedditClient(j);
    DL.res = j; DL.last = null; dlRemember(j);
  } catch (e) {
    // Offline or helper unavailable: direct media links still work client-side
    if (MEDIA_RE.test(url)) { DL.res = { url, platform: 'direct', platformName: 'Direct file', title: decodeURIComponent(url.split('?')[0].split('/').pop()), media: [{ url, type: 'application/octet-stream', label: 'File' }] }; }
    else DL.err = (e.message || String(e)) + (navigator.onLine ? '' : ' (you are offline)');
  }
  DL.busy = false; render();
}
async function dlFetchBlob(url) {
  // 1) via the helper (handles sites without CORS, max 100 MB) 2) straight from the site (works when it allows CORS, any size)
  let msg = '';
  try { const r = await dlApi({ action: 'proxy', url }); if (r.ok) return await r.blob(); msg = 'Download failed (' + r.status + ')'; try { msg = (await r.json()).error || msg; } catch (e) {} } catch (e) { msg = 'Helper unreachable'; }
  try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) return await r.blob(); } catch (e) {}
  throw new Error(msg);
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
  if (a === 'device') { if (DL.last) saveBlob(DL.last.blob, DL.last.name); return; }
  b.disabled = true;
  try {
    if (a === 'get') {
      const m = dlAsset(r, b.dataset.k, b.dataset.i); if (!m) throw new Error('Not found');
      dlSetMsg('Downloading…');
      let blob = await dlFetchBlob(m.url);
      if (m.thumb) blob = await dlToJpg(blob);
      else if ((!blob.type || /octet/.test(blob.type)) && m.type && !/octet/.test(m.type)) blob = new Blob([blob], { type: m.type });
      let name = dlName(r, m.thumb ? null : m, blob);
      if (m.thumb) name = safeName((r.title || r.platformName || 'image').slice(0, 50)) + '-' + safeName(m.label.toLowerCase()) + '.jpg';
      else if (!/\.[a-z0-9]{2,4}$/i.test(name) || /\.(php|html?|aspx?)$/i.test(name)) name = name.replace(/\.[^.]*$/, '') + '.' + ((blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace('mpeg', 'mp3').split(';')[0]);
      const f = await saveToFiles(blob, name, 'Downloader');
      DL.last = { blob, name, type: blob.type, id: f.id }; DL.msg = `✓ ${name} (${fmtSize(blob.size)}) saved in Files`; render();
    } else if (a === 'mp3') {
      const L = DL.last; if (!L) return; dlSetMsg('Making MP3…');
      const ab = await decodeAudio(new File([L.blob], L.name, { type: L.type }), 2), mp3 = await toMp3(ab, 2, 192), name = baseName(L.name) + '.mp3';
      await saveToFiles(mp3, name, 'Downloader'); DL.last = { blob: mp3, name, type: mp3.type }; DL.msg = `✓ ${name} (${fmtSize(mp3.size)}) saved in Files`; render();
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
