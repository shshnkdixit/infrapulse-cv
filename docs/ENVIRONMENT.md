# Environment variables

Values are injected into `.env.development.local` by the connected integrations. Do not commit them.

| Variable | Required | Used by | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | web | Supabase project URL (injected by the Supabase integration) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | web | Public publishable key (`sb_publishable_…`). Supersedes the legacy anon key; see `lib/supabase/config.ts`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy fallback | web | Accepted only when `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is unset, so older deployments keep working. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | server actions, API routes | Service-role key. **Server-only**, never exposed to the browser. RLS bypass: every caller authorises the user first. |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` | Yes | auth emails | v0 preview redirect proxy for confirmation/reset links |
| `POSTGRES_URL_NON_POOLING` / `POSTGRES_URL` | Migrations | `scripts/db-migrate.mjs` | Only needed when applying migrations locally |
| `AI_SERVICE_URL` | Optional | verification | Base URL of `ai-service` (e.g. `http://localhost:8000`). Unset → AI Gateway vision fallback only. When neither `AI_SERVICE_URL` nor a gateway credential is available, complaints are saved with `ai_status = 'not_configured'` and wait for manual review. |
| `AI_SERVICE_TOKEN` | Optional | verification | Shared secret sent as `Authorization: Bearer <token>` to `/predict` and `/health`. Must match the AI service's own `AI_SERVICE_TOKEN`. Leave unset on both sides when the service is only reachable on a private network. |
| `AI_GATEWAY_API_KEY` / `VERCEL_OIDC_TOKEN` | Auto | AI Gateway | Supplied by the runtime; vision fallback uses `google/gemini-3.5-flash-lite`. The AI Gateway needs billing/credit on the Vercel team — without it the vision call fails, the complaint is still saved, and `ai_status` is recorded as `failed` for manual review (verified 2026-12-31: free credit was not available on this team). |
| `CRON_SECRET` | Yes, for the cron route | `/api/cron/sla` | Bearer secret, minimum 16 characters. The route fails closed (503 `cron_not_configured`) until it is set. Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically once the variable exists; the `x-vercel-cron` header alone is not accepted. `vercel.json` schedules it daily because Hobby accounts reject hourly cron schedules at build time. |

AI service (`ai-service/.env` or environment):

| Variable | Default | Notes |
| --- | --- | --- |
| `MODEL_WEIGHTS` | empty | Path to trained YOLO weights. Empty → `/predict` returns 503 `model_not_loaded`. |
| `MODEL_REGISTRY` | `models/registry.json` | Version/metrics registry |
| `DEFAULT_CONF_THRESHOLD` | `0.35` | Detection confidence floor |
| `AI_SERVICE_TOKEN` | empty | Optional shared secret. When set, `/predict` and `/model` require `Authorization: Bearer <token>` (401 otherwise); `/health` stays open. Set the same value in the Vercel project. |

Android (`android/gradle.properties`):

| Property | Notes |
| --- | --- |
| `INFRAPULSE_API_BASE_URL` | Deployed web URL |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | Public anon key (safe to ship; RLS and server auth protect data) |
