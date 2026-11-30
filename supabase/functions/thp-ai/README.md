> **Unused since app v23.** Omar decided AI answer generation isn't needed; the app's *Pulse AI* is now a local search (Kennisbank) with no network calls. This function stays deployed but the app no longer calls it. Kept here for reference only.

# thp-ai — AI chat proxy for THP Command Center

Deployed to Supabase project `thp-command-center` (ref `jspsfhpuxuqzimhobhfv`, Frankfurt, free plan):
`https://jspsfhpuxuqzimhobhfv.supabase.co/functions/v1/thp-ai` (JWT verification off; the function checks origin, optional app token and a per-IP rate limit itself).

- `GET`  → `{ ok, configured, model, tokenRequired }` (health / connection check)
- `POST` → `{ messages: [{role, content}], stream: true }` → OpenAI-compatible SSE stream

## Secrets (Dashboard → Project → Edge Functions → Secrets)
| Name | Required | Example |
|---|---|---|
| `API_KEY` | yes | your OpenAI (`sk-…`) or xAI (`xai-…`) key |
| `PROVIDER_BASE_URL` | no (default `https://api.openai.com/v1`) | `https://api.x.ai/v1` for xAI |
| `MODEL` | no (default `gpt-4o-mini`) | a current model id of the provider |
| `APP_TOKEN` | no | any random string; then enter the same token in the app under Settings → AI |
| `ALLOWED_ORIGINS` | no | default `https://truziqscripting.github.io` |
| `RATE_LIMIT` | no | requests per 10 min per IP, default 40 |

CLI alternative: `supabase secrets set API_KEY=... --project-ref jspsfhpuxuqzimhobhfv`
Redeploy: `supabase functions deploy thp-ai --no-verify-jwt --project-ref jspsfhpuxuqzimhobhfv`
