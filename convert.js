/* THP Converter: client-side file converter + file maker. Nothing is uploaded.
   Images (canvas), Images -> PDF (built-in PDF writer), PDF -> images (pdf.js, lazy),
   Audio/Video -> MP3/WAV (Web Audio + lamejs, lazy), video tools (ffmpeg.wasm single-thread, lazy ~32 MB),
   documents (md/html/txt/docx) and a file maker. Results: download or save into Files. */
'use strict';
const CV = { out: [], ff: null, ffLoading: null, busy: false };
const CV_TOOLS = [
  { id: 'image', name: 'Images', sub: 'PNG · JPG · WEBP · HEIC → resize & compress', icon: 'image' },
  { id: 'img2pdf', name: 'Images → PDF', sub: 'Photos or scans into one PDF', icon: 'doc' },
  { id: 'pdf2img', name: 'PDF → images', sub: 'Every page as JPG or PNG', icon: 'image' },
  { id: 'audio', name: 'MP4 → MP3', sub: 'Audio from video · MP3 / WAV / M4A', icon: 'cc' },
  { id: 'video', name: 'Video tools', sub: 'Trim, compress, GIF (ffmpeg)', icon: 'convert' },
  { id: 'doc', name: 'Documents', sub: 'Markdown · HTML · TXT · Word', icon: 'doc' },
  { id: 'maker', name: 'File maker', sub: 'Create txt, md, csv, json, html', icon: 'plus' }
];
const cvTool = () => (location.hash.match(/^#\/convert\/(\w+)/) || [])[1] || '';
function loadScript(src) { return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src + ' (offline?)')); document.head.appendChild(s); }); }
async function saveToFiles(blob, name, src = 'Converter') {
  const f = { id: uid(), name, type: blob.type || 'application/octet-stream', size: blob.size, cat: guessCat({ name, type: blob.type || '' }), src, created: Date.now(), blob };
  await NDB.put('files', f); NFILES.push(f); askPersist(); return f;
}
const baseName = n => String(n || 'file').replace(/\.[^.]+$/, '');
const fileIn = (id, accept, multiple, label) => `<label class="cv-drop" for="${id}">${ic('up')}<span><b>${label}</b><small id="${id}Name">Tap to choose${multiple ? ' (multiple allowed)' : ''}</small></span><input type="file" id="${id}" accept="${accept}" ${multiple ? 'multiple' : ''} hidden></label>`;
const selF = (id, label, opts, v) => `<label class="ns-field"><span>${label}</span><select id="${id}">${opts.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;

function viewConvert() {
  const t = cvTool(), tool = CV_TOOLS.find(x => x.id === t);
  const head = `<div class="page-head app-head"><div class="eyebrow">${ic('convert')} THP OS · Converter</div><h1 class="h1">${tool ? esc(tool.name) : 'Converter'}</h1><p class="lead">${tool ? esc(tool.sub) : 'Convert and make files right on your phone. Nothing is uploaded — files stay on this device.'}</p></div>`;
  if (!tool) return head + `<div class="cv-grid">${CV_TOOLS.map(x => `<a class="cv-tool card" href="#/convert/${x.id}"><span class="cv-ic">${ic(x.icon)}</span><span class="cv-t">${esc(x.name)}</span><span class="cv-s">${esc(x.sub)}</span></a>`).join('')}</div>
    <section class="card card-pad"><div class="ns-h">${ic('info')} Good to know</div><ul class="cv-notes"><li>Images, PDF, documents and MP4 → MP3 work offline after the first load.</li><li>Video tools download the ffmpeg engine once (about 32 MB) when you first use them. Best with Wi-Fi; keep videos short (under ~100 MB) on iPhone.</li><li>Results can be downloaded or saved into <a class="link" href="#/m/11">Files</a>.</li></ul></section>`;
  return head + `<a class="back-link" href="#/convert">${ic('left')} All tools</a><section class="card card-pad cv-panel" data-tool="${t}">${cvPanel(t)}</section>
    <section class="card card-pad cv-results" id="cvResults" ${CV.out.length ? '' : 'hidden'}><div class="ns-h">${ic('down')} Results</div><div id="cvOut">${CV.out.map(cvOutRow).join('')}</div></section>`;
}
function cvPanel(t) {
  if (t === 'image') return fileIn('cvIn', 'image/*,.heic,.heif', true, 'Choose images') + `<div class="ns-grid">${selF('cvFmt', 'Convert to', [['image/jpeg', 'JPG'], ['image/png', 'PNG'], ['image/webp', 'WEBP']], 'image/jpeg')}
    ${selF('cvMax', 'Max size', [['0', 'Original'], ['3000', '3000 px'], ['2048', '2048 px'], ['1600', '1600 px'], ['1080', '1080 px (social)'], ['720', '720 px']], '0')}
    ${selF('cvQ', 'Quality', [['0.92', 'High'], ['0.8', 'Medium'], ['0.65', 'Small file']], '0.92')}</div>${cvGo('Convert images')}<p class="hint">HEIC (iPhone photos) opens in Safari on iPhone/Mac; other browsers can’t read HEIC.</p>`;
  if (t === 'img2pdf') return fileIn('cvIn', 'image/*,.heic,.heif', true, 'Choose images (in page order)') + `<div class="ns-grid">${selF('cvPage', 'Page size', [['a4', 'A4'], ['fit', 'Same as image']], 'a4')}${selF('cvQ', 'Quality', [['0.9', 'High'], ['0.75', 'Medium'], ['0.6', 'Small file']], '0.9')}</div>${cvGo('Make PDF')}`;
  if (t === 'pdf2img') return fileIn('cvIn', 'application/pdf,.pdf', false, 'Choose a PDF') + `<div class="ns-grid">${selF('cvFmt', 'Format', [['image/jpeg', 'JPG'], ['image/png', 'PNG']], 'image/jpeg')}${selF('cvScale', 'Resolution', [['1.5', 'Normal'], ['2.5', 'High'], ['1', 'Small']], '1.5')}</div>${cvGo('Convert pages')}<p class="hint">Uses pdf.js (loaded once, ~1 MB).</p>`;
  if (t === 'audio') return fileIn('cvIn', 'video/*,audio/*,.mp4,.mov,.m4a,.mp3,.wav,.aac', false, 'Choose a video or audio file') + `<div class="ns-grid">${selF('cvFmt', 'Convert to', [['mp3', 'MP3'], ['wav', 'WAV'], ['m4a', 'M4A (ffmpeg)']], 'mp3')}${selF('cvKbps', 'MP3 quality', [['192', '192 kbps'], ['128', '128 kbps'], ['320', '320 kbps']], '192')}${selF('cvCh', 'Channels', [['2', 'Stereo'], ['1', 'Mono (smaller)']], '2')}</div>${cvGo('Extract audio')}<p class="hint">MP3 and WAV are made on your phone without the big engine. Very long files (over ~30 min) may be too large for iPhone memory.</p>`;
  if (t === 'video') return fileIn('cvIn', 'video/*,.mp4,.mov,.webm', false, 'Choose a video') + `<div class="ns-grid">${selF('cvOp', 'Action', [['compress', 'Compress (MP4)'], ['trim', 'Trim (MP4)'], ['mp4', 'Convert to MP4 (H.264)'], ['gif', 'Make GIF'], ['mp3', 'Extract MP3']], 'compress')}
    ${selF('cvRes', 'Resolution', [['720', '720p'], ['480', '480p'], ['1080', '1080p'], ['0', 'Original']], '720')}
    <label class="ns-field"><span>Start (sec)</span><input id="cvStart" type="number" min="0" step="0.1" value="0"></label><label class="ns-field"><span>Length (sec, 0 = all)</span><input id="cvDur" type="number" min="0" step="0.1" value="0"></label></div>
    ${cvGo('Run')}<div class="cv-prog" id="cvProg" hidden><i></i><span></span></div><p class="hint">First use downloads the ffmpeg engine (~32 MB, cached by the browser). Single-threaded: a 1-minute 720p video takes about 1–3 minutes on a recent iPhone.</p>`;
  if (t === 'doc') return fileIn('cvIn', '.md,.markdown,.txt,.html,.htm,.docx,text/*', false, 'Choose a document') + `<div class="ns-grid">${selF('cvFmt', 'Convert to', [['docx', 'Word (.docx)'], ['md', 'Markdown (.md)'], ['html', 'Web page (.html)'], ['txt', 'Text (.txt)'], ['pdf', 'PDF (print)'], ['doc', 'Save as THP Doc']], 'docx')}</div>${cvGo('Convert')}<p class="hint">Word files: text, headings, bold/italic, lists and tables (no images).</p>`;
  if (t === 'maker') return `<div class="ns-grid"><label class="ns-field"><span>File name</span><input id="mkName" value="new-file" autocomplete="off"></label>${selF('mkType', 'Type', [['txt', 'Text (.txt)'], ['md', 'Markdown (.md)'], ['csv', 'Spreadsheet (.csv)'], ['json', 'JSON (.json)'], ['html', 'Web page (.html)']], 'txt')}</div>
    <textarea id="mkBody" class="cv-text" rows="10" placeholder="Type or paste the content…"></textarea><div class="hint" id="mkCheck"></div>
    <div class="btn-row wrap"><button type="button" class="btn-primary" data-cv="make">${ic('down')} Create & download</button><button type="button" class="btn-outline" data-cv="make-save">${ic('files')} Save to Files</button><button type="button" class="btn-outline" data-cv="make-doc">${ic('doc')} Save as Doc</button></div>`;
  return '';
}
const cvGo = label => `<div class="btn-row"><button type="button" class="btn-primary" data-cv="go">${ic('convert')} ${label}</button></div><div class="cv-status" id="cvStatus" role="status"></div>`;
function cvOutRow(o) {
  const prev = /^image\//.test(o.blob.type) ? `<img src="${o.url}" alt="">` : /^audio\//.test(o.blob.type) ? `<audio controls src="${o.url}"></audio>` : /^video\//.test(o.blob.type) ? `<video controls playsinline src="${o.url}"></video>` : `<span class="fc-ext">${esc(extOf(o.name).toUpperCase())}</span>`;
  return `<div class="cv-o" data-o="${o.id}"><div class="cv-prev">${prev}</div><div class="cv-om"><b>${esc(o.name)}</b><small>${fmtSize(o.blob.size)}${o.note ? ' · ' + esc(o.note) : ''}</small>
    <div class="btn-row"><a class="btn-primary btn-sm" href="${o.url}" download="${esc(o.name)}">${ic('down')} Download</a>${o.saved ? `<span class="badge badge-accent">Saved in Files</span>` : `<button type="button" class="btn-outline btn-sm" data-cv="save" data-o="${o.id}">${ic('files')} Save to Files</button>`}${navigator.canShare ? `<button type="button" class="btn-ghost btn-sm" data-cv="share" data-o="${o.id}">Share</button>` : ''}</div></div></div>`;
}
function cvAdd(blob, name, note) {
  const o = { id: uid(), blob, name, note, url: URL.createObjectURL(blob) }; CV.out.unshift(o);
  const box = document.getElementById('cvOut'), sec = document.getElementById('cvResults');
  if (box) { box.insertAdjacentHTML('afterbegin', cvOutRow(o)); sec.hidden = false; }
  return o;
}
const cvStatus = (msg, err) => { const s = document.getElementById('cvStatus'); if (s) { s.textContent = msg; s.classList.toggle('err', !!err); } };
const cvFiles = () => { const i = document.getElementById('cvIn'); return i ? [...i.files] : []; };

/* ---------- Images ---------- */
async function decodeImage(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error(/heic|heif/i.test(file.name + file.type) ? 'This browser can’t open HEIC. Open the app in Safari on iPhone, or set Camera → Formats → Most Compatible.' : 'Could not read this image')); img.src = URL.createObjectURL(file); });
}
function drawTo(img, max, bg) {
  const w0 = img.width || img.naturalWidth, h0 = img.height || img.naturalHeight, k = max && Math.max(w0, h0) > max ? max / Math.max(w0, h0) : 1;
  const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height); return c;
}
const canvasBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Encoding failed')), type, q));
async function convertImages() {
  const files = cvFiles(), type = $('#cvFmt').value, max = +$('#cvMax').value, q = +$('#cvQ').value, ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type];
  let i = 0; for (const f of files) {
    cvStatus(`Converting ${++i}/${files.length}…`);
    const img = await decodeImage(f), c = drawTo(img, max, type === 'image/jpeg' ? '#ffffff' : null);
    let b = await canvasBlob(c, type, q); if (b.type !== type) b = new Blob([b], { type: b.type }); // Safari may fall back to PNG for WEBP
    cvAdd(b, baseName(f.name) + '.' + (b.type === type ? ext : b.type.split('/')[1]), `${c.width}×${c.height}${b.type !== type ? ' · WEBP not supported here, saved as ' + b.type.split('/')[1].toUpperCase() : ''}`);
  }
  cvStatus(`Done: ${files.length} image${files.length > 1 ? 's' : ''}.`);
}

/* ---------- Images -> PDF (built-in writer, JPEG pages) ---------- */
async function imagesToPdf(files, pageMode = 'a4', q = 0.9) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const pages = []; let n = 3;
  for (const f of files) {
    const img = await decodeImage(f), c = drawTo(img, 2600, '#ffffff'), jpg = new Uint8Array(await (await canvasBlob(c, 'image/jpeg', q)).arrayBuffer());
    const iw = c.width, ih = c.height; let pw, ph, w, h, x, y;
    if (pageMode === 'fit') { pw = iw * 0.75; ph = ih * 0.75; w = pw; h = ph; x = 0; y = 0; }
    else { pw = 595.28; ph = 841.89; if (iw > ih) [pw, ph] = [ph, pw]; const m = 24, k = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih); w = iw * k; h = ih * k; x = (pw - w) / 2; y = (ph - h) / 2; }
    const pageN = n++, imgN = n++, cntN = n++, content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    obj(imgN, [`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream']);
    obj(cntN, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    obj(pageN, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /XObject << /Im0 ${imgN} 0 R >> >> /Contents ${cntN} 0 R >>`]);
    pages.push(pageN);
  }
  obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2, [`<< /Type /Pages /Kids [${pages.map(p => p + ' 0 R').join(' ')}] /Count ${pages.length} >>`]);
  const xref = len; push(`xref\n0 ${n}\n0000000000 65535 f \n`);
  for (let i = 1; i < n; i++) push(String(offs[i] || 0).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${n} /Root 1 0 R /Producer (THP OS Converter) >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ---------- PDF -> images (pdf.js, lazy) ---------- */
async function getPdfjs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  await loadScript(base + 'pdf.min.js');
  const w = await (await fetch(base + 'pdf.worker.min.js')).text();
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([w], { type: 'text/javascript' }));
  return window.pdfjsLib;
}
async function pdfToImages() {
  const [f] = cvFiles(), type = $('#cvFmt').value, scale = +$('#cvScale').value; cvStatus('Loading pdf.js…');
  const lib = await getPdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
  for (let p = 1; p <= pdf.numPages; p++) {
    cvStatus(`Page ${p}/${pdf.numPages}…`);
    const page = await pdf.getPage(p), vp = page.getViewport({ scale }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: x, viewport: vp }).promise;
    cvAdd(await canvasBlob(c, type, 0.9), `${baseName(f.name)}-p${p}.${type === 'image/png' ? 'png' : 'jpg'}`, `${c.width}×${c.height}`);
  }
  cvStatus(`Done: ${pdf.numPages} page${pdf.numPages > 1 ? 's' : ''}.`);
}

/* ---------- Audio (Web Audio + lamejs) ---------- */
async function decodeAudio(file, channels) {
  const buf = await file.arrayBuffer(), AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
  try { const ab = await new Promise((res, rej) => { const p = ctx.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); return ab; }
  catch (e) { throw new Error('This file has no audio track the browser can read. Try “Video tools → Extract MP3”.'); }
  finally { try { ctx.close(); } catch (e) {} }
}
function toWav(ab, channels) {
  const ch = Math.min(channels, ab.numberOfChannels), n = ab.length, sr = ab.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => ch === 1 && ab.numberOfChannels > 1 ? mixMono(ab) : ab.getChannelData(c)); let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); o += 2; }
  return new Blob([out.buffer], { type: 'audio/wav' });
}
function mixMono(ab) { const a = ab.getChannelData(0), b = ab.getChannelData(1), m = new Float32Array(a.length); for (let i = 0; i < a.length; i++) m[i] = (a[i] + b[i]) / 2; return m; }
const f2i = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; } return o; };
async function toMp3(ab, channels, kbps) {
  await loadScript('vendor/lame.min.js');
  const ch = Math.min(channels, ab.numberOfChannels), enc = new lamejs.Mp3Encoder(ch, ab.sampleRate, kbps), out = [];
  const L = f2i(ch === 1 && ab.numberOfChannels > 1 ? mixMono(ab) : ab.getChannelData(0)), R = ch > 1 ? f2i(ab.getChannelData(1)) : null, step = 1152 * 20;
  for (let i = 0; i < L.length; i += step) {
    const b = R ? enc.encodeBuffer(L.subarray(i, i + step), R.subarray(i, i + step)) : enc.encodeBuffer(L.subarray(i, i + step));
    if (b.length) out.push(new Uint8Array(b));
    if (i % (step * 20) === 0) { cvStatus(`Encoding MP3… ${Math.round(i / L.length * 100)}%`); await new Promise(r => setTimeout(r, 0)); }
  }
  const e = enc.flush(); if (e.length) out.push(new Uint8Array(e));
  return new Blob(out, { type: 'audio/mpeg' });
}
async function convertAudio() {
  const [f] = cvFiles(), fmt = $('#cvFmt').value, ch = +$('#cvCh').value, kbps = +$('#cvKbps').value;
  if (fmt === 'm4a') return runFfmpeg(f, 'm4a');
  cvStatus('Reading audio…'); const ab = await decodeAudio(f, ch);
  const dur = `${Math.floor(ab.duration / 60)}:${String(Math.round(ab.duration % 60)).padStart(2, '0')}`;
  const b = fmt === 'wav' ? toWav(ab, ch) : await toMp3(ab, ch, kbps);
  cvAdd(b, baseName(f.name) + '.' + fmt, `${dur} · ${fmt === 'mp3' ? kbps + ' kbps' : '16-bit'} · ${ch === 1 ? 'mono' : 'stereo'}`); cvStatus('Done.');
}

/* ---------- ffmpeg.wasm (single-thread core, lazy from jsDelivr) ---------- */
async function fetchBlobUrl(url, type, onProgress) {
  const r = await fetch(url); if (!r.ok) throw new Error('Download failed (' + r.status + ')');
  const total = +r.headers.get('content-length') || 0; let got = 0; const chunks = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; if (onProgress && total) onProgress(got / total); }
  return URL.createObjectURL(new Blob(chunks, { type }));
}
async function getFfmpeg() {
  if (CV.ff) return CV.ff;
  if (CV.ffLoading) return CV.ffLoading;
  CV.ffLoading = (async () => {
    const { FFmpeg } = await import('./vendor/ffmpeg/index.js');
    const ff = new FFmpeg(), base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/';
    const coreURL = await fetchBlobUrl(base + 'ffmpeg-core.js', 'text/javascript');
    const wasmURL = await fetchBlobUrl(base + 'ffmpeg-core.wasm', 'application/wasm', p => cvProgress(p, `Downloading engine ${Math.round(p * 32)} / 32 MB`));
    cvProgress(1, 'Starting engine…'); await ff.load({ coreURL, wasmURL });
    CV.ff = ff; return ff;
  })();
  try { return await CV.ffLoading; } catch (e) { CV.ffLoading = null; throw e; }
}
function cvProgress(p, label) { const el = document.getElementById('cvProg'); if (!el) { cvStatus(label); return; } el.hidden = false; el.querySelector('i').style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; el.querySelector('span').textContent = label; }
async function runFfmpeg(file, op) {
  const ff = await getFfmpeg(), inName = 'in.' + (extOf(file.name) || 'mp4');
  const res = +($('#cvRes') || { value: 720 }).value, start = +($('#cvStart') || { value: 0 }).value || 0, dur = +($('#cvDur') || { value: 0 }).value || 0;
  const onProg = ({ progress }) => cvProgress(progress, `Working… ${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`);
  ff.on('progress', onProg);
  try {
    await ff.writeFile(inName, new Uint8Array(await file.arrayBuffer()));
    const cut = [...(start ? ['-ss', String(start)] : []), ...(dur ? ['-t', String(dur)] : [])], sc = res ? ['-vf', `scale=-2:'min(${res},ih)'`] : [];
    const plans = {
      compress: { out: 'out.mp4', type: 'video/mp4', args: [...cut, '-i', inName, ...sc, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', 'out.mp4'] },
      trim: { out: 'out.mp4', type: 'video/mp4', args: [...cut, '-i', inName, '-c', 'copy', '-movflags', '+faststart', 'out.mp4'] },
      mp4: { out: 'out.mp4', type: 'video/mp4', args: [...cut, '-i', inName, ...sc, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-movflags', '+faststart', 'out.mp4'] },
      gif: { out: 'out.gif', type: 'image/gif', args: [...cut, ...(dur ? [] : ['-t', '6']), '-i', inName, '-vf', `fps=12,scale=${Math.min(res || 480, 480)}:-2:flags=lanczos`, '-loop', '0', 'out.gif'] },
      mp3: { out: 'out.mp3', type: 'audio/mpeg', args: [...cut, '-i', inName, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', 'out.mp3'] },
      m4a: { out: 'out.m4a', type: 'audio/mp4', args: ['-i', inName, '-vn', '-c:a', 'aac', '-b:a', '192k', 'out.m4a'] }
    }, pl = plans[op];
    cvProgress(0, 'Working…');
    const code = await ff.exec(pl.args); if (code !== 0) throw new Error('ffmpeg could not process this file (code ' + code + ')');
    const data = await ff.readFile(pl.out); await ff.deleteFile(inName).catch(() => {}); await ff.deleteFile(pl.out).catch(() => {});
    cvAdd(new Blob([data.buffer], { type: pl.type }), baseName(file.name) + (op === 'compress' ? '-small' : op === 'trim' ? '-trim' : '') + '.' + pl.out.split('.')[1], op);
    cvProgress(1, 'Done.'); cvStatus('Done.');
  } finally { ff.off('progress', onProg); }
}

/* ---------- Documents ---------- */
async function readDocFile(f) {
  const e = extOf(f.name);
  if (e === 'docx') return { html: await docxToHtml(await f.arrayBuffer()) };
  const text = await f.text();
  if (e === 'html' || e === 'htm' || /html/.test(f.type)) { const b = new DOMParser().parseFromString(text, 'text/html'); return { html: b.body.innerHTML, title: b.title }; }
  if (e === 'md' || e === 'markdown') return { html: mdToHtml(text), md: text };
  return { html: text.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''), txt: text };
}
async function convertDoc() {
  const [f] = cvFiles(), to = $('#cvFmt').value, src = await readDocFile(f), html = docSanitize(src.html), title = src.title || baseName(f.name), b = baseName(f.name);
  if (to === 'docx') cvAdd(htmlToDocx(title, html), b + '.docx');
  else if (to === 'md') cvAdd(new Blob([src.md || htmlToMd(html)], { type: 'text/markdown' }), b + '.md');
  else if (to === 'html') cvAdd(new Blob([`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${DOC_CSS}</style></head><body>${html}</body></html>`], { type: 'text/html' }), b + '.html');
  else if (to === 'txt') cvAdd(new Blob([src.txt || htmlToMd(html).replace(/[*#>`|]/g, '').replace(/\n{3,}/g, '\n\n')], { type: 'text/plain' }), b + '.txt');
  else if (to === 'pdf') printHtml(title, html);
  else if (to === 'doc') { const d = await createDoc({ title, html, folder: 'General' }); cvStatus('Saved as a doc.'); location.hash = '#/doc/' + d.id; return; }
  cvStatus('Done.');
}

/* ---------- File maker ---------- */
const MK_TPL = { txt: '', md: '# Title\n\nWrite here…\n\n- Point one\n- Point two\n', csv: 'Name,Status,Pillar\nPULSE drop #1,Planned,Apparel\n', json: '{\n  "name": "THP",\n  "tagline": "Live the Moment. Embrace the Shock. Feel the Pulse."\n}\n', html: '<!doctype html>\n<html>\n<head><meta charset="utf-8"><title>THP</title></head>\n<body>\n  <h1>THE HEART PULSE</h1>\n</body>\n</html>\n' };
const MK_TYPE = { txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', html: 'text/html' };
function makerBlob() {
  const type = $('#mkType').value, body = $('#mkBody').value, name = (safeName($('#mkName').value.trim() || 'new-file').replace(/\.[a-z0-9]+$/i, '')) + '.' + type;
  if (type === 'json') { try { JSON.parse(body || 'null'); } catch (e) { throw new Error('JSON is not valid: ' + e.message); } }
  return { blob: new Blob([body], { type: MK_TYPE[type] + ';charset=utf-8' }), name, type, body };
}

/* ---------- Events ---------- */
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'cvIn') { const n = document.getElementById('cvInName'); if (n) n.textContent = t.files.length ? [...t.files].map(f => `${f.name} (${fmtSize(f.size)})`).join(', ') : 'Tap to choose'; }
  if (t.id === 'mkType') { const b = $('#mkBody'); if (b && (!b.value.trim() || Object.values(MK_TPL).includes(b.value))) b.value = MK_TPL[t.value]; }
});
document.addEventListener('input', e => { if (e.target.id === 'mkBody' && $('#mkType').value === 'json') { const c = $('#mkCheck'); try { JSON.parse(e.target.value || 'null'); c.textContent = '✓ Valid JSON'; c.classList.remove('err'); } catch (er) { c.textContent = '⚠ ' + er.message; c.classList.add('err'); } } });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-cv]'); if (!b) return;
  const a = b.dataset.cv;
  if (a === 'save') { const o = CV.out.find(x => x.id === b.dataset.o); if (!o) return; await saveToFiles(o.blob, o.name); o.saved = true; b.outerHTML = `<span class="badge badge-accent">Saved in Files</span>`; return; }
  if (a === 'share') { const o = CV.out.find(x => x.id === b.dataset.o); if (!o) return; try { await navigator.share({ files: [new File([o.blob], o.name, { type: o.blob.type })], title: o.name }); } catch (er) {} return; }
  if (a.startsWith('make')) {
    try { const m = makerBlob();
      if (a === 'make') { saveBlob(m.blob, m.name); $('#mkCheck').textContent = `✓ ${m.name} created`; }
      else if (a === 'make-save') { await saveToFiles(m.blob, m.name, 'File maker'); $('#mkCheck').textContent = `✓ ${m.name} saved in Files`; }
      else { const html = m.type === 'md' ? mdToHtml(m.body) : m.type === 'html' ? new DOMParser().parseFromString(m.body, 'text/html').body.innerHTML : m.type === 'csv' ? mdToHtml(m.body.trim().split('\n').map((l, i) => '| ' + l.split(',').join(' | ') + ' |' + (i === 0 ? '\n|' + l.split(',').map(() => ' --- ').join('|') + '|' : '')).join('\n')) : `<pre>${esc(m.body)}</pre>`;
        const d = await createDoc({ title: baseName(m.name), html: docSanitize(html) }); location.hash = '#/doc/' + d.id; }
      $('#mkCheck').classList.remove('err');
    } catch (er) { $('#mkCheck').textContent = '⚠ ' + er.message; $('#mkCheck').classList.add('err'); }
    return;
  }
  if (a !== 'go' || CV.busy) return;
  const tool = cvTool(), files = cvFiles();
  if (!files.length) { cvStatus('Choose a file first.', true); return; }
  CV.busy = true; b.disabled = true;
  try {
    if (tool === 'image') await convertImages();
    else if (tool === 'img2pdf') { cvStatus('Building PDF…'); const pdf = await imagesToPdf(files, $('#cvPage').value, +$('#cvQ').value); cvAdd(pdf, (files.length === 1 ? baseName(files[0].name) : 'THP-images') + '.pdf', `${files.length} page${files.length > 1 ? 's' : ''}`); cvStatus('Done.'); }
    else if (tool === 'pdf2img') await pdfToImages();
    else if (tool === 'audio') await convertAudio();
    else if (tool === 'video') await runFfmpeg(files[0], $('#cvOp').value);
    else if (tool === 'doc') await convertDoc();
  } catch (er) { console.warn(er); cvStatus('⚠ ' + (er.message || er), true); }
  CV.busy = false; b.disabled = false;
});
