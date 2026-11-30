// THP OS · Downloader helper (Supabase Edge Function "thp-media").
// Resolves PUBLIC metadata for a social media link (official oEmbed endpoints + Open Graph tags)
// and proxies public thumbnails / direct media files so the browser can save them (CORS).
// v3: returns real downloadable files ("media") and image assets ("images": thumbnails/covers/photos) per link.
// Only files that are publicly served by the platform itself (direct links, Reddit-hosted media, X/Pinterest/Imgur images, og:video files).
// No API keys, no paid services, no DRM or protection circumvention, no YouTube/TikTok/Instagram/Facebook video extraction.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Expose-Headers": "content-length, content-type, x-thp-name",
};
const UA = "Mozilla/5.0 (compatible; THP-OS/1.0; +https://truziqscripting.github.io/thp-command-center/)";
const BROWSER_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const decodeEntities = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const MAX_PROXY = 100 * 1024 * 1024; // 100 MB (streamed, never buffered)
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const enc = encodeURIComponent;
const PLATFORMS: { id: string; name: string; re: RegExp; oembed?: (u: string) => string; note: string }[] = [
  { id: "youtube", name: "YouTube", re: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/, oembed: (u) => `https://www.youtube.com/oembed?format=json&url=${enc(u)}`, note: "Title, channel and thumbnail. YouTube does not expose video files publicly; downloading videos is against YouTube's terms. Use YouTube Studio to download your own uploads." },
  { id: "tiktok", name: "TikTok", re: /(^|\.)tiktok\.com$/, oembed: (u) => `https://www.tiktok.com/oembed?url=${enc(u)}`, note: "Title, creator and cover image. TikTok does not expose the video file publicly; save your own videos via TikTok's Save video / Download your data." },
  { id: "instagram", name: "Instagram", re: /(^|\.)(instagram\.com|instagr\.am)$/, note: "Instagram's oEmbed needs a Meta app token, so only public preview tags (if Instagram shows them) are available. Download your own posts via Instagram → Your activity → Download your information." },
  { id: "x", name: "X (Twitter)", re: /(^|\.)(twitter\.com|x\.com)$/, oembed: (u) => `https://publish.twitter.com/oembed?omit_script=1&dnt=true&url=${enc(u)}`, note: "Post text and author via X's public oEmbed. Media files are not exposed publicly." },
  { id: "vimeo", name: "Vimeo", re: /(^|\.)vimeo\.com$/, oembed: (u) => `https://vimeo.com/api/oembed.json?url=${enc(u)}`, note: "Title, creator and thumbnail. Downloads only where the owner enabled them on Vimeo." },
  { id: "soundcloud", name: "SoundCloud", re: /(^|\.)soundcloud\.com$/, oembed: (u) => `https://soundcloud.com/oembed?format=json&url=${enc(u)}`, note: "Title, artist and artwork. Downloads only where the artist enabled them on SoundCloud." },
  { id: "facebook", name: "Facebook", re: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/, note: "Facebook's oEmbed needs a Meta app token; only public preview tags are available (often none)." },
  { id: "pinterest", name: "Pinterest", re: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, note: "Pin title and image from public preview tags." },
  { id: "reddit", name: "Reddit", re: /(^|\.)(reddit\.com|redd\.it)$/, oembed: (u) => `https://www.reddit.com/oembed?url=${enc(u)}`, note: "Post title and preview image." },
  { id: "threads", name: "Threads", re: /(^|\.)threads\.(net|com)$/, note: "Public preview tags only." },
  { id: "linkedin", name: "LinkedIn", re: /(^|\.)linkedin\.com$/, note: "Public preview tags only." },
  { id: "imgur", name: "Imgur", re: /(^|\.)imgur\.com$/, note: "Public Imgur media." },
  { id: "spotify", name: "Spotify", re: /(^|\.)(spotify\.com|spotify\.link)$/, oembed: (u) => `https://open.spotify.com/oembed?url=${enc(u)}`, note: "Title, artist and cover art. Spotify audio is DRM-protected and is never downloaded." },
];
function badHost(h: string) {
  return /^(localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i.test(h) || /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1|\[?f[cd])/i.test(h);
}
function parseUrl(raw: string | null) {
  if (!raw) throw new Error("Missing url");
  let s = raw.trim(); if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  const u = new URL(s);
  if (!/^https?:$/.test(u.protocol) || badHost(u.hostname)) throw new Error("URL not allowed");
  return u;
}
const MEDIA_EXT = /\.(mp4|m4v|mov|webm|mp3|m4a|aac|wav|ogg|oga|opus|flac|jpe?g|png|gif|webp|avif|heic)(\?|#|$)/i;
const isMediaType = (t: string) => /^(image|video|audio)\//i.test(t);
function meta(html: string) {
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const k = (tag.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const v = (tag.match(/content\s*=\s*["']([^"']*)["']/i) || [])[1];
    if (k && v != null && !(k.toLowerCase() in out)) out[k.toLowerCase()] = decodeEntities(v);
  }
  const t = html.match(/<title[^>]*>([^<]*)<\/title>/i); if (t) out["html:title"] = decodeEntities(t[1].trim());
  return out;
}
async function fetchText(u: string, max = 1_500_000) {
  const r = await fetch(u, { headers: { "User-Agent": UA, "Accept": "text/html,application/json;q=0.9,*/*;q=0.8", "Accept-Language": "en,nl;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(9000) });
  const reader = r.body?.getReader(); let got = 0; const parts: Uint8Array[] = [];
  if (reader) for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (got > max) { try { await reader.cancel(); } catch { /* */ } break; } }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p.subarray(0, Math.min(p.length, got - o)), o); o += p.length; if (o >= got) break; }
  return { status: r.status, type: r.headers.get("content-type") || "", url: r.url, text: new TextDecoder().decode(buf) };
}
type Asset = { url: string; type: string; label: string; size?: number; kind?: string };
const BLOCKED = ["youtube", "tiktok", "instagram", "facebook"]; // platform videos are never extracted
const extType = (ext: string) => /mp4|m4v|mov/.test(ext) ? "video/mp4" : ext === "webm" ? "video/webm" : /mp3/.test(ext) ? "audio/mpeg" : /m4a|aac/.test(ext) ? "audio/mp4" : /wav/.test(ext) ? "audio/wav" : /flac/.test(ext) ? "audio/flac" : /og|opus/.test(ext) ? "audio/ogg" : /jpe?g/.test(ext) ? "image/jpeg" : ext ? "image/" + ext : "application/octet-stream";
async function head(url: string) {
  try { const h = await fetch(url, { method: "HEAD", headers: { "User-Agent": BROWSER_UA }, redirect: "follow", signal: AbortSignal.timeout(8000) }); return { ok: h.ok, type: h.headers.get("content-type") || "", size: +(h.headers.get("content-length") || 0), url: h.url }; }
  catch { return { ok: false, type: "", size: 0, url }; }
}
async function getJson(url: string, ua = UA) {
  const r = await fetch(url, { headers: { "User-Agent": ua, "Accept": "application/json" }, redirect: "follow", signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(url.split("?")[0] + " " + r.status); return await r.json();
}
const ytId = (u: URL) => (u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v") || (u.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{6,})/) || [])[2] || "").slice(0, 20);
async function resolve(u: URL) {
  const host = u.hostname.replace(/^www\.|^m\.|^old\.|^new\./, "");
  const p = PLATFORMS.find((x) => x.re.test(host));
  const res: Record<string, unknown> = { url: u.toString(), platform: p?.id || "web", platformName: p?.name || host, media: [] as Asset[], images: [] as Asset[], note: p?.note || "" };
  const media = res.media as Asset[], images = res.images as Asset[];
  const addImg = (url: string, label: string, type = "image/jpeg") => { if (url && /^https:/i.test(url) && !images.some((x) => x.url === url)) images.push({ url, type, label }); };
  const addMedia = (a: Asset) => { if (a.url && /^https:/i.test(a.url) && !media.some((x) => x.url === a.url)) media.push(a); };
  // 1) Direct media file (any host, incl. i.redd.it, i.imgur.com, pbs.twimg.com, i.pinimg.com)
  if (MEDIA_EXT.test(u.pathname)) {
    const h = await head(u.toString()); const ext = (u.pathname.match(MEDIA_EXT) || [])[1]?.toLowerCase() || "";
    const t = isMediaType(h.type) ? h.type.split(";")[0] : extType(ext);
    res.platform = "direct"; res.platformName = p ? p.name + " · file" : "Direct file"; res.title = decodeURIComponent(u.pathname.split("/").pop() || "file");
    addMedia({ url: u.toString(), type: t, label: /^video/.test(t) ? "Video" : /^audio/.test(t) ? "Audio" : "Image", size: h.size });
    if (/^image/.test(t)) res.thumbnail = u.toString();
    res.note = "Direct file link."; return res;
  }
  // 2) v.redd.it: official public DASH files (video track + separate audio track)
  if (host === "v.redd.it") {
    try {
      const id = u.pathname.split("/").filter(Boolean)[0];
      const mpd = await fetchText(`https://v.redd.it/${id}/DASHPlaylist.mpd`, 200_000);
      const reps = [...mpd.text.matchAll(/<Representation[^>]*?(?:height="(\d+)")?[^>]*>[\s\S]*?<BaseURL>([^<]+)<\/BaseURL>/g)].map((m) => ({ h: +(m[1] || 0), f: m[2] }));
      const vids = reps.filter((r) => /^DASH_\d+/.test(r.f) || r.h).sort((a, b) => b.h - a.h), aud = reps.find((r) => /audio/i.test(r.f));
      if (vids[0]) addMedia({ url: `https://v.redd.it/${id}/${vids[0].f}`, type: "video/mp4", label: `Video ${vids[0].h ? vids[0].h + "p " : ""}(no sound)` });
      if (aud) addMedia({ url: `https://v.redd.it/${id}/${aud.f}`, type: "audio/mp4", label: "Audio track" });
      res.title = "Reddit video " + id;
    } catch (e) { res.pageError = String(e); }
  }
  // 3) Platform oEmbed (title, creator, thumbnail)
  if (p?.oembed) {
    try {
      const r = await fetchText(p.oembed(u.toString()), 300_000);
      if (r.status === 200) {
        const o = JSON.parse(r.text);
        res.title = decodeEntities(o.title || ""); res.author = decodeEntities(o.author_name || ""); res.authorUrl = o.author_url || ""; res.thumbnail = o.thumbnail_url || "";
        if (p.id === "x" && o.html) res.text = String(o.html).replace(/<a [^>]*>(pic\.twitter\.com[^<]*)<\/a>/g, "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&mdash;.*$/s, "").replace(/&amp;/g, "&").trim();
        res.source = "oEmbed";
      } else res.oembedStatus = r.status;
    } catch (e) { res.oembedError = String(e); }
  }
  // 4) Platform specifics
  try {
    if (p?.id === "youtube") {
      const id = ytId(u);
      if (id) { const mx = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`; const h = await head(mx); res.thumbnail = h.ok ? mx : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; }
    } else if (p?.id === "vimeo" && typeof res.thumbnail === "string") {
      res.thumbnail = res.thumbnail.replace(/_\d+x\d+(\?|$)/, "_1280$1");
    } else if (p?.id === "soundcloud" && typeof res.thumbnail === "string") {
      const big = res.thumbnail.replace(/-t\d+x\d+\./, "-t500x500.");
      res.thumbnail = big;
    } else if (p?.id === "x") {
      // Public embed data that X serves to every embedded post (no login, no key): photos only.
      const id = (u.pathname.match(/\/status(?:es)?\/(\d+)/) || [])[1];
      if (id) {
        const token = ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
        const d = await getJson(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${token}`);
        res.text ||= d.text || ""; res.author ||= d.user?.name || ""; res.handle = d.user?.screen_name || ""; res.date = d.created_at || ""; res.title ||= (d.user?.name ? d.user.name + " on X" : "Post on X");
        (d.photos || []).forEach((ph: { url: string }, i: number) => { const base = ph.url.replace(/\?.*$/, ""); const ext = (base.match(/\.(jpg|jpeg|png|webp)$/i) || [])[1] || "jpg"; addMedia({ url: `${base.replace(/\.(jpg|jpeg|png|webp)$/i, "")}?format=${ext}&name=orig`, type: ext === "png" ? "image/png" : "image/jpeg", label: `Photo ${i + 1}` }); });
        if (d.video) { res.hasVideo = true; addImg(d.video.poster || "", "Video cover"); }
        if (!res.thumbnail) res.thumbnail = d.photos?.[0]?.url || d.video?.poster || d.mediaDetails?.[0]?.media_url_https || "";
      }
    } else if (p?.id === "reddit" && host !== "v.redd.it") {
      const idm = u.pathname.match(/\/comments\/([a-z0-9]+)/i) || (host === "redd.it" ? [0, u.pathname.slice(1)] : null);
      if (idm) {
        const j = await getJson(`https://www.reddit.com/comments/${idm[1]}.json?raw_json=1`, BROWSER_UA);
        const post = j?.[0]?.data?.children?.[0]?.data || {}; const src = post.crosspost_parent_list?.[0] || post;
        res.title ||= post.title || ""; res.author ||= post.author ? "u/" + post.author : "";
        const rv = src.secure_media?.reddit_video || src.media?.reddit_video || src.preview?.reddit_video_preview;
        if (rv?.fallback_url) { addMedia({ url: rv.fallback_url.replace(/\?.*$/, ""), type: "video/mp4", label: `Video ${rv.height ? rv.height + "p " : ""}(no sound)` }); const vid = (rv.fallback_url.match(/v\.redd\.it\/([^/]+)/) || [])[1]; if (vid) addMedia({ url: `https://v.redd.it/${vid}/DASH_AUDIO_128.mp4`, type: "audio/mp4", label: "Audio track", kind: "maybe" }); }
        const dest = src.url_overridden_by_dest || src.url || "";
        if (/^https:\/\/(i\.redd\.it|i\.imgur\.com)\//.test(dest) && MEDIA_EXT.test(dest)) { const ext = (dest.match(MEDIA_EXT) || [])[1]!.toLowerCase(); addMedia({ url: dest, type: extType(ext), label: /gif|mp4/.test(ext) ? "Animation" : "Image" }); }
        if (src.media_metadata) Object.values(src.media_metadata as Record<string, { s?: { u?: string; gif?: string; mp4?: string }; m?: string }>).forEach((m, i) => { const url = m.s?.u || m.s?.gif || ""; if (url) addMedia({ url: url.replace(/&amp;/g, "&"), type: m.m || "image/jpeg", label: `Image ${i + 1}` }); });
        const pv = src.preview?.images?.[0]?.source?.url; if (pv) { res.thumbnail ||= pv; addImg(pv, "Preview image"); }
      }
    } else if (p?.id === "imgur" && !/^\/(a|gallery)\//.test(u.pathname)) {
      const id = u.pathname.split("/").filter(Boolean).pop() || "";
      if (/^[a-zA-Z0-9]{5,8}$/.test(id)) for (const ext of ["mp4", "jpg"]) { const h = await head(`https://i.imgur.com/${id}.${ext}`); if (h.ok && isMediaType(h.type) && !/removed/.test(h.url)) { addMedia({ url: `https://i.imgur.com/${id}.${ext}`, type: h.type.split(";")[0], label: ext === "mp4" ? "Video" : "Image", size: h.size }); break; } }
    }
  } catch (e) { res.platformError = String((e as Error).message || e); }
  // 5) Open Graph fallback (title, image, public og:video file)
  if (!res.title || !res.thumbnail || (!media.length && !BLOCKED.includes(String(res.platform)) && !["youtube", "vimeo", "soundcloud", "x"].includes(String(res.platform)))) {
    try {
      const r = await fetchText(u.toString());
      if (/html/i.test(r.type)) {
        const m = meta(r.text); res.finalUrl = r.url; res.ogImage = m["og:image"] || "";
        res.title ||= m["og:title"] || m["twitter:title"] || m["html:title"] || "";
        res.description ||= m["og:description"] || m["twitter:description"] || m["description"] || "";
        res.thumbnail ||= m["og:image:secure_url"] || m["og:image"] || m["twitter:image"] || m["twitter:image:src"] || "";
        res.author ||= m["author"] || m["og:site_name"] || "";
        const v = m["og:video:secure_url"] || m["og:video:url"] || m["og:video"] || m["twitter:player:stream"] || "";
        const vt = m["og:video:type"] || m["twitter:player:stream:content_type"] || "";
        if (v && /^https:/i.test(v) && (MEDIA_EXT.test(v) || /^video\/(mp4|webm)/i.test(vt)) && !BLOCKED.includes(String(res.platform)) && !["x", "vimeo"].includes(String(res.platform))) addMedia({ url: v, type: (vt || "video/mp4").split(";")[0], label: "Video" });
        if (p?.id === "pinterest" || p?.id === "imgur" || !p) { const img = m["og:image"] || ""; if (img && !media.length) { const orig = img.replace(/\/\d+x(\d+)?\//, "/originals/"); const h = orig !== img ? await head(orig) : { ok: false }; addMedia({ url: h.ok ? orig : img, type: "image/jpeg", label: "Image" }); } }
        res.source = res.source ? res.source + " + Open Graph" : "Open Graph";
      } else if (isMediaType(r.type)) { res.platform = "direct"; res.platformName = "Direct file"; addMedia({ url: r.url, type: r.type.split(";")[0], label: "File" }); }
    } catch (e) { res.pageError = String(e); }
  }
  if (typeof res.thumbnail === "string" && res.thumbnail.startsWith("//")) res.thumbnail = "https:" + res.thumbnail;
  if (p?.id === "spotify") {
    // Spotify: metadata + cover art only (audio is DRM-protected; no ripping, no matching)
    const kind = (new URL(String(res.finalUrl || u.toString())).pathname.match(/\/(track|album|playlist|episode|show|artist)\//) || [])[1] || "";
    res.spotifyType = kind; res.author = ""; res.audioBlocked = true;
    const parts = String(res.description || "").split(" · ").map((s) => s.trim()).filter(Boolean);
    if (["track", "album", "episode"].includes(kind) && parts.length > 1) res.author = parts[0];
    if (res.ogImage) res.thumbnail = res.ogImage; // og:image is the 640px cover
    const t = String(res.thumbnail || ""), id = (t.match(/\/image\/([0-9a-f]{40})$/) || [])[1] || "";
    const up = id.startsWith("ab67616d") ? "ab67616d000082c1" + id.slice(16) : id.startsWith("ab676161") ? "ab6761610000e5eb" + id.slice(16) : id.startsWith("ab67706f00000002") ? "ab67706f00000003" + id.slice(16) : "";
    if (up && up !== id) { const big = "https://i.scdn.co/image/" + up; if ((await head(big)).ok) res.thumbnail = big; }
  }
  if (/abs\.twimg\.com\/.*default-og|redditstatic\.com/.test(String(res.thumbnail || ""))) res.thumbnail = "";
  if (res.thumbnail) addImg(String(res.thumbnail), ["youtube", "vimeo"].includes(String(res.platform)) ? "Thumbnail" : res.platform === "spotify" ? "Cover art" : "Cover image");
  // Platforms whose video/audio is never exposed as a file
  res.videoBlocked = res.platform !== "spotify" && BLOCKED.includes(String(res.platform)) || ["vimeo", "soundcloud"].includes(String(res.platform)) || (res.platform === "x" && !!res.hasVideo);
  return res;
}
async function proxy(u: URL) {
  const r = await fetch(u.toString(), { headers: { "User-Agent": BROWSER_UA, "Accept": "image/*,video/*,audio/*;q=0.9,*/*;q=0.1" }, redirect: "follow", signal: AbortSignal.timeout(140000) });
  let t = (r.headers.get("content-type") || "").split(";")[0];
  if (!isMediaType(t) && /octet-stream|binary/i.test(t) && MEDIA_EXT.test(u.pathname)) t = extType((u.pathname.match(MEDIA_EXT) || [])[1]!.toLowerCase()); const size = +(r.headers.get("content-length") || 0);
  if (!r.ok) return json({ error: "Source returned " + r.status }, 502);
  if (!isMediaType(t)) { try { await r.body?.cancel(); } catch { /* */ } return json({ error: "Only image, video or audio files can be fetched" }, 415); }
  if (size > MAX_PROXY) { try { await r.body?.cancel(); } catch { /* */ } return json({ error: "File is larger than 100 MB" }, 413); }
  let got = 0;
  const limited = r.body!.pipeThrough(new TransformStream({ transform(chunk, ctl) { got += chunk.length; if (got > MAX_PROXY) { ctl.error(new Error("too large")); return; } ctl.enqueue(chunk); } }));
  const h: Record<string, string> = { ...CORS, "Content-Type": t, "Cache-Control": "public, max-age=3600", "x-thp-name": encodeURIComponent(decodeURIComponent(u.pathname.split("/").pop() || "file")) };
  if (size) h["Content-Length"] = String(size);
  return new Response(limited, { status: 200, headers: h });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return json({ error: "GET only" }, 405);
  const q = new URL(req.url).searchParams;
  try {
    const u = parseUrl(q.get("url"));
    if (q.get("action") === "proxy") return await proxy(u);
    return json(await resolve(u));
  } catch (e) { return json({ error: String((e as Error).message || e) }, 400); }
});
