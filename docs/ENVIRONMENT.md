# Environment variables

Values are injected into `.env.development.local` by the connected integrations. Do not commit them.

| Variable | Required | Used by | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | web | Supabase project URL (injected by the Supabase integration) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | web | Public anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | server actions, API routes | Service-role key. **Server-only**, never exposed to the browser. RLS bypass: every caller authorises the user first. |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` | Yes | auth emails | v0 preview redirect proxy for confirmation/reset links |
| `POSTGRES_URL_NON_POOLING` / `POSTGRES_URL` | Migrations | `scripts/db-migrate.mjs` | Only needed when applying migrations locally |
| `AI_SERVICE_URL` | Optional | verification | Base URL of `ai-service` (e.g. `http://localhost:8000`). Unset → AI Gateway vision fallback only. |
| `AI_GATEWAY_API_KEY` / `VERCEL_OIDC_TOKEN` | Auto | AI Gateway | Supplied by the runtime; vision fallback uses `google/gemini-3.5-flash-lite`. |
| `CRON_SECRET` | Optional | `/api/cron/sla` | Bearer secret for the scheduler. Vercel Cron requests carry `x-vercel-cron: 1` and are accepted without it. Set this before pointing an external scheduler at the route. |

AI service (`ai-service/.env` or environment):

| Variable | Default | Notes |
| --- | --- | --- |
| `MODEL_WEIGHTS` | empty | Path to trained YOLO weights. Empty → `/predict` returns 503 `model_not_loaded`. |
| `MODEL_REGISTRY` | `models/registry.json` | Version/metrics registry |
| `DEFAULT_CONF_THRESHOLD` | `0.35` | Detection confidence floor |

Android (`android/gradle.properties`):

| Property | Notes |
| --- | --- |
| `INFRAPULSE_API_BASE_URL` | Deployed web URL |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | Public anon key (safe to ship; RLS and server auth protect data) |
