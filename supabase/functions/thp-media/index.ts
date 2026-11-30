// THP OS · Downloader helper (Supabase Edge Function "thp-media").
// Resolves PUBLIC metadata for a social media link (official oEmbed endpoints + Open Graph tags)
// and proxies public thumbnails / direct media files so the browser can save them (CORS).
// No API keys, no paid services, no DRM or protection circumvention, no platform video extraction.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Expose-Headers": "content-length, content-type, x-thp-name",
};
const UA = "Mozilla/5.0 (compatible; THP-OS/1.0; +https://truziqscripting.github.io/thp-command-center/)";
const BROWSER_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const decodeEntities = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const MAX_PROXY = 60 * 1024 * 1024; // 60 MB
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
async function resolve(u: URL) {
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const p = PLATFORMS.find((x) => x.re.test(host));
  const res: Record<string, unknown> = { url: u.toString(), platform: p?.id || "web", platformName: p?.name || host, media: [] as unknown[], note: p?.note || "" };
  const media = res.media as { url: string; type: string; label: string; size?: number }[];
  // Direct media file?
  if (!p && MEDIA_EXT.test(u.pathname)) {
    let t = "", size = 0;
    try { const h = await fetch(u.toString(), { method: "HEAD", headers: { "User-Agent": BROWSER_UA }, redirect: "follow", signal: AbortSignal.timeout(8000) }); if (h.ok) { t = h.headers.get("content-type") || ""; size = +(h.headers.get("content-length") || 0); } } catch { /* unknown */ }
    const ext = (u.pathname.match(MEDIA_EXT) || [])[1]?.toLowerCase() || "";
    if (!isMediaType(t)) t = /mp4|m4v|mov/.test(ext) ? "video/mp4" : ext === "webm" ? "video/webm" : /mp3/.test(ext) ? "audio/mpeg" : /m4a|aac/.test(ext) ? "audio/mp4" : /wav/.test(ext) ? "audio/wav" : /og/.test(ext) ? "audio/ogg" : /jpe?g/.test(ext) ? "image/jpeg" : ext ? "image/" + ext : "application/octet-stream";
    res.platform = "direct"; res.platformName = "Direct file"; res.title = decodeURIComponent(u.pathname.split("/").pop() || "file");
    media.push({ url: u.toString(), type: t, label: "Original file", size }); res.note = "Direct file link: can be downloaded."; return res;
  }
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
  if (!res.title || !res.thumbnail) {
    try {
      const r = await fetchText(u.toString());
      if (/html/i.test(r.type)) {
        const m = meta(r.text);
        res.title ||= m["og:title"] || m["twitter:title"] || m["html:title"] || "";
        res.description ||= m["og:description"] || m["twitter:description"] || m["description"] || "";
        res.thumbnail ||= m["og:image:secure_url"] || m["og:image"] || m["twitter:image"] || m["twitter:image:src"] || "";
        res.author ||= m["author"] || m["og:site_name"] || "";
        const v = m["og:video:secure_url"] || m["og:video:url"] || m["og:video"] || m["twitter:player:stream"] || "";
        const vt = m["og:video:type"] || m["twitter:player:stream:content_type"] || "";
        if (v && /^https:/i.test(v) && (MEDIA_EXT.test(v) || /^video\/(mp4|webm)/i.test(vt)) && !["youtube", "tiktok", "instagram", "facebook", "x"].includes(String(res.platform))) media.push({ url: v, type: vt || "video/mp4", label: "Video file (public)" });
        res.source = res.source ? res.source + " + Open Graph" : "Open Graph";
      } else if (isMediaType(r.type)) { res.platform = "direct"; res.platformName = "Direct file"; media.push({ url: r.url, type: r.type, label: "Original file" }); }
    } catch (e) { res.pageError = String(e); }
  }
  if (typeof res.thumbnail === "string" && res.thumbnail.startsWith("//")) res.thumbnail = "https:" + res.thumbnail;
  return res;
}
async function proxy(u: URL) {
  const r = await fetch(u.toString(), { headers: { "User-Agent": BROWSER_UA, "Accept": "image/*,video/*,audio/*;q=0.9,*/*;q=0.1" }, redirect: "follow", signal: AbortSignal.timeout(60000) });
  const t = r.headers.get("content-type") || ""; const size = +(r.headers.get("content-length") || 0);
  if (!r.ok) return json({ error: "Source returned " + r.status }, 502);
  if (!isMediaType(t)) { try { await r.body?.cancel(); } catch { /* */ } return json({ error: "Only image, video or audio files can be fetched" }, 415); }
  if (size > MAX_PROXY) { try { await r.body?.cancel(); } catch { /* */ } return json({ error: "File is larger than 60 MB" }, 413); }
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
