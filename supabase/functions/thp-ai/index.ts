// THP Command Center — AI chat proxy (Supabase Edge Function "thp-ai").
// Keeps the LLM API key server-side. Works with any OpenAI-compatible chat API (OpenAI, xAI, …).
//
// Secrets (Supabase Dashboard → Edge Functions → Secrets):
//   API_KEY            required  provider API key (e.g. OpenAI "sk-…" or xAI "xai-…")
//   PROVIDER_BASE_URL  optional  default https://api.openai.com/v1   (xAI: https://api.x.ai/v1)
//   MODEL              optional  default gpt-4o-mini                  (xAI: e.g. a current Grok model id)
//   APP_TOKEN          optional  if set, requests must send header "x-thp-token: <APP_TOKEN>"
//   ALLOWED_ORIGINS    optional  comma list, default https://truziqscripting.github.io
//   RATE_LIMIT         optional  requests per 10 minutes per IP (default 40)

const env = (k: string, d = "") => (Deno.env.get(k) ?? d).trim();
const ORIGINS = env("ALLOWED_ORIGINS", "https://truziqscripting.github.io").split(",").map((s) => s.trim()).filter(Boolean);
const BASE = env("PROVIDER_BASE_URL", "https://api.openai.com/v1").replace(/\/+$/, "");
const MODEL = env("MODEL", "gpt-4o-mini");
const LIMIT = parseInt(env("RATE_LIMIT", "40"), 10) || 40;
const WINDOW = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function cors(origin: string | null): Record<string, string> {
  const ok = origin && ORIGINS.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-thp-token, authorization, apikey, x-client-info",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
const json = (body: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json" } });

function limited(ip: string): boolean {
  const now = Date.now(), list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > LIMIT;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const h = cors(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (origin && !ORIGINS.includes(origin)) return json({ error: "origin_not_allowed" }, 403, h);

  const appToken = env("APP_TOKEN");
  const configured = !!env("API_KEY");
  if (req.method === "GET") return json({ ok: true, configured, model: configured ? MODEL : null, tokenRequired: !!appToken }, 200, h);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, h);

  if (appToken && req.headers.get("x-thp-token") !== appToken) return json({ error: "bad_token" }, 401, h);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "anon";
  if (limited(ip)) return json({ error: "rate_limited" }, 429, h);
  if (!configured) return json({ error: "not_configured", message: "AI is not connected yet: set the API_KEY secret." }, 503, h);

  let body: { messages?: { role: string; content: string }[]; stream?: boolean; temperature?: number };
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400, h); }
  const msgs = (body.messages ?? []).filter((m) => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-30).map((m) => ({ role: m.role, content: m.content.slice(0, 24000) }));
  if (!msgs.length) return json({ error: "no_messages" }, 400, h);
  const total = msgs.reduce((n, m) => n + m.content.length, 0);
  if (total > 80000) return json({ error: "too_long" }, 413, h);

  const stream = body.stream !== false;
  const upstream = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("API_KEY")}` },
    body: JSON.stringify({ model: MODEL, messages: msgs, stream, temperature: typeof body.temperature === "number" ? body.temperature : 0.6, max_tokens: 1500 }),
  }).catch((e) => new Response(JSON.stringify({ error: "upstream_unreachable", message: String(e) }), { status: 502 }));

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return json({ error: "upstream_error", status: upstream.status, message: text.slice(0, 500) }, 502, h);
  }
  if (!stream) return json(await upstream.json(), 200, h);
  return new Response(upstream.body, { headers: { ...h, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" } });
});
