# Production runbook — InfraPulse deployment verification

_Verified from outside on 2026-12-31 (no credentials for the production Vercel project or its Supabase project were available in the workspace)._

## 0. Current production snapshot

| Item | What was observed | Meaning |
| --- | --- | --- |
| Live URL | `https://infrapulse-five.vercel.app/` → 200; `/map`, `/transparency`, `/login`, `/signup`, `/auth/error`, `/forgot-password`, `/reset-password` → 200; `/dashboard`, `/admin`, `/contractor`, `/complaints`, `/report`, `/profile`, `/notifications` → 307 to `/login?next=…` | Post-audit code is live and guards work |
| Security headers | `Content-Security-Policy-Report-Only`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `Permissions-Policy` present | PR #5 build is deployed |
| Supabase project used by the live site | `ugdzufklooqhprqzlnmt` (from the CSP `connect-src` header) | **Different from the workspace integration**, which targets `byshbrdqywhexmjolzrj` |
| Supabase URL + anon key in production | `POST /api/sensor/events` with a bad bearer token returns `401 {"error":"unauthorized"}` (not a 500) | Client creation works; auth endpoint reachable |
| Migration 0005 on production | **Not verified** — no production DB credentials in the workspace | See §2 |
| `GET /api/hazards/nearby?lat=26.45&lng=80.33&radius=1000` | Production → **500 `{"error":"lookup_failed"}`**; workspace DB → 200 `{"hazards":[],"radius_m":1000}` | ⚠ Production schema or grants differ from the repository migrations — see §2/§3 |
| `GET /api/cron/sla` (no header / wrong bearer / `x-vercel-cron: 1`) | All → **503 `cron_not_configured`** | `CRON_SECRET` is **not set** in the production project |
| `GET /api/ai/health` | `configured:false, detail:"AI_SERVICE_URL is not configured…"` | No FastAPI service connected |
| AI Gateway (vision fallback) | Workspace team returns a billing error ("To use free AI Gateway credit, add a credit card…"); production team not testable from here | Complaints still save with `ai_status='failed'`; see §5 |
| `main` deployment | Commit `1343ae3` built successfully on both linked Vercel projects (`infrapulse-cv` and `infrapulse`) | Latest main is deployed; see §7 |

## 1. Identify the Supabase project used by production

```bash
curl -sI https://infrapulse-five.vercel.app/ | grep -i content-security-policy
# connect-src ... https://ugdzufklooqhprqzlnmt.supabase.co   ← production Supabase project ref
```

Cross-check in the Vercel dashboard for the project that owns `infrapulse-five.vercel.app`: **Settings → Environment Variables → `NEXT_PUBLIC_SUPABASE_URL`** must contain `ugdzufklooqhprqzlnmt`.

> Workspace `.env.development.local` and all earlier migration/E2E work targeted `byshbrdqywhexmjolzrj`. Never run workspace commands against production by accident — check the ref first (the scripts print it).

## 2. Verify whether migration `0005_harden_internal_grants.sql` is applied to production

### Option A — Supabase SQL editor (read-only; paste and run)

```sql
-- 1. Which migrations are recorded? (0005_harden_internal_grants.sql should be listed)
select name, applied_at from public.schema_migrations order by 1;

-- 2. 0005 effects: RLS on schema_migrations, and its grants removed
select c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('schema_migrations', 'public_report_map');

select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) privs
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('schema_migrations', 'public_report_map')
  and grantee in ('anon', 'authenticated')
group by 1, 2 order by 1, 2;

-- 3. Functions the public endpoints depend on (nearby hazards 500 investigation)
select p.proname,
       has_function_privilege('anon', p.oid, 'execute') as anon_exec,
       has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('nearby_public_hazards', 'get_public_stats', 'get_public_dashboard', 'run_sla_escalation')
order by 1;

-- 4. Is the view the hazards RPC reads present?
select table_name from information_schema.views
where table_schema = 'public' and table_name = 'public_report_map';
```

Expected after 0005 + full schema:

- `schema_migrations` lists `0001…0005`;
- `relrowsecurity = true` for `schema_migrations`;
- **no rows** for `schema_migrations` grants; `public_report_map` has only `SELECT` for `anon`/`authenticated`;
- `nearby_public_hazards`, `get_public_stats`, `get_public_dashboard` → `anon_exec = true`; `run_sla_escalation` → `false`;
- view `public_report_map` exists.

### Option B — read-only script (from any machine with the production DB URL)

```bash
POSTGRES_URL_NON_POOLING="<production connection string>" node scripts/verify-db.mjs
```

`scripts/verify-db.mjs` only runs `SELECT`s. It prints the project ref read from the connection user (pooler usernames are `postgres.<ref>`), then PASS/WARN/FAIL for tables, migration rows, RLS, grants, functions, the private storage bucket and current row counts (so you have a before/after record). Exit code is non-zero on any FAIL.

Reference: the same script against the workspace project prints **15 pass, 0 warn, 0 fail** (`byshbrdqywhexmjolzrj`, migrations 0001–0005).

### What the production 500 on `/api/hazards/nearby` suggests

The route calls the `nearby_public_hazards` RPC through the public (anon) Supabase client and returns `500 lookup_failed` whenever Supabase returns an error. On the workspace database the same call returns 200. The most likely causes, in order:

1. `nearby_public_hazards` (or the `public_report_map` view it reads) does not exist in `ugdzufklooqhprqzlnmt` → migrations 0001–0004 were never applied there;
2. the function exists but `anon` lacks `EXECUTE` (an older grant setup);
3. the function exists but its signature differs.

All three are fixed by the procedure in §3; step 2 above tells you which one it is.

## 3. Safe, non-destructive migration procedure (only if §2 shows gaps)

Nothing in this repository drops tables, deletes rows or resets data. Every statement uses `if not exists`, `create or replace`, `on conflict do nothing` or `grant/revoke`. Each migration file runs inside a transaction in `scripts/db-migrate.mjs`; on the first error the transaction rolls back and the script exits with code 1.

1. **Back up first** — Supabase Dashboard → Database → Backups (or `pg_dump "$PROD_DB_URL" > prod-backup.sql`). Confirm the backup completed.
2. **Record row counts** — run `node scripts/verify-db.mjs` (or paste the §2 SQL) and note the counts for `authorities`, `departments`, `road_segments`, `sla_policies`, `user_profiles`, `road_reports`, `damage_evidence`, `repair_tasks`, `sensor_events`, `audit_logs`.
3. **Apply** — with the **production** connection string (look for `ugdzufklooqhprqzlnmt` in the Supabase dashboard → Connect → "Session pooler" / direct connection string):
   ```bash
   set -a && . ./.env.development.local && set +a   # only for PATH/tools; do NOT reuse workspace DB vars
   export POSTGRES_URL_NON_POOLING="<paste the PRODUCTION connection string here>"
   node scripts/db-migrate.mjs
   ```
   - If `schema_migrations` already lists 0001–0004, only `0005_harden_internal_grants.sql` runs.
   - If `schema_migrations` is empty but the schema is actually present, `db-migrate.mjs` will try 0001 first. It is idempotent for objects with the same shape; if a pre-existing object differs, that migration rolls back and you should instead paste just `supabase/migrations/0005_harden_internal_grants.sql` in the SQL editor (safe to run — idempotent).
   - `0004_profile_email.sql` adds `user_profiles.email` and a `unique (lower(email))` index; if production somehow has duplicate emails on `user_profiles` the transaction rolls back without changes — resolve duplicates and re-run.
4. **Verify** — re-run `node scripts/verify-db.mjs`; expect 0 fail. Re-check row counts against step 2 (must be identical or higher, never lower).
5. **Re-test the hazards endpoint**:
   ```bash
   curl -s -w "\n%{http_code}\n" "https://infrapulse-five.vercel.app/api/hazards/nearby?lat=26.45&lng=80.33&radius=1000"
   # expect 200 {"hazards":[...],"radius_m":1000}
   ```
   No redeploy is needed for a SQL-only migration; API routes read the database at request time.

## 4. `CRON_SECRET` and the SLA cron

Production observation: `GET /api/cron/sla` returns `503 cron_not_configured` for every request, i.e. `CRON_SECRET` is missing. `vercel.json` schedules the route once a day at 00:00 UTC (Hobby accounts cannot use hourly cron; the build fails).

To enable it:

1. Generate a secret (never commit it): `openssl rand -hex 24`
2. Vercel dashboard → the production project serving `infrapulse-five.vercel.app` → **Settings → Environment Variables** → add `CRON_SECRET` for **Production** (repeat for Preview if you use preview cron tests). Do not replace any existing variables.
3. Trigger a redeploy of `main` (env changes only apply to new deployments).
4. Verify (no secret is printed):
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://infrapulse-five.vercel.app/api/cron/sla          # 401
   curl -s -o /dev/null -w "%{http_code}\n" -H "x-vercel-cron: 1" https://infrapulse-five.vercel.app/api/cron/sla   # 401
   curl -s -w "\n%{http_code}\n" -H "Authorization: Bearer $CRON_SECRET" https://infrapulse-five.vercel.app/api/cron/sla
   # 200 {"sla":{"escalated":…,"reminded":…,"ran_at":…},"promotion":{…},"analytics_refreshed":true}
   ```
5. Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically once the variable exists on the project. An external scheduler must send the same header.

Authorization behaviour is covered by `tests/cron-route.test.ts` (503 unconfigured/short secret, 401 missing/wrong/spoofed header, 200 success, 500 RPC failure). The 200 branch on the live URL can only be confirmed after you set the variable.

## 5. AI Gateway billing failure and connecting the FastAPI YOLO service

### What fails today

- The workspace Vercel team has AI Gateway credentials (`VERCEL_OIDC_TOKEN`) but no gateway credit. The exact failure logged by the app:
  `To use free AI Gateway credit, add a credit card in the Vercel dashboard at https://vercel.com/<team>/~/ai-gateway?modal=add-credit-card.`
- Behaviour is honest: the complaint is still saved, `road_reports.ai_status = 'failed'`, `image_verification_results.status = 'failed'`, and the reviewer sees "AI verification failed" in Admin → complaint. No fake detections are produced.
- Production currently reports `AI_SERVICE_URL` unset (`/api/ai/health`), so only the gateway path would be tried there.

### Option A — enable the AI Gateway fallback

Vercel dashboard → the team that owns the production project → **AI Gateway → add a credit card / billing**. No code change is needed; the vision model is `google/gemini-3.5-flash-lite` (`lib/ai/detect.ts`).

### Option B — deploy the FastAPI YOLO service (recommended once weights exist)

The service has no trained weights checked in (see §6), so `/predict` answers `503 model_not_loaded` until you train/register a detector. Deploy steps:

1. Train and register weights (see `ai-service/README.md` → "Training a detector"): produces `ai-service/models/road_damage_yolo.pt` and updates `ai-service/models/registry.json` with the measured metrics. Until then `/health` reports `degraded` and `/predict` returns 503.
2. Build and run the container on any host with a public HTTPS URL (Cloud Run, Fly.io, Railway, a GPU VM):
   ```bash
   cd ai-service
   docker build -t infrapulse-ai .
   docker run -p 8000:8000 \
     -e AI_SERVICE_TOKEN="<long random secret>" \
     -v "$PWD/models:/srv/models" \
     infrapulse-ai
   ```
   `MODEL_WEIGHTS=/srv/models/road_damage_yolo.pt` and `MODEL_REGISTRY=/srv/models/registry.json` are already set in the image.
3. Environment for the **AI service**:

   | Variable | Value | Purpose |
   | --- | --- | --- |
   | `MODEL_WEIGHTS` | `/srv/models/road_damage_yolo.pt` | Trained YOLO weights; missing → 503 `model_not_loaded` |
   | `MODEL_REGISTRY` | `/srv/models/registry.json` | Version/dataset/metrics registry |
   | `DEFAULT_CONF_THRESHOLD` | `0.35` | Detection confidence floor |
   | `AI_SERVICE_TOKEN` | long random secret (optional but recommended for a public host) | When set, `/predict` and `/model` require `Authorization: Bearer <token>`; `/health` stays open for liveness probes |

4. Environment for the **Vercel production project** (add, do not overwrite):

   | Variable | Value |
   | --- | --- |
   | `AI_SERVICE_URL` | `https://<your-service-host>` (no trailing slash) |
   | `AI_SERVICE_TOKEN` | the **same** secret as the service (omit on both sides if you keep the service on a private network) |

   Redeploy after adding them.
5. Verify:
   ```bash
   curl -s https://<your-service-host>/health            # {"status":"ok","model_loaded":true,...}
   curl -s https://infrapulse-five.vercel.app/api/ai/health
   # {"configured":true,"reachable":true,"model_loaded":true,"model_version":"…","dataset":"…"}
   ```
   When the service is reachable and `model_loaded` is false, the app still falls back to the vision gateway (Option A). When neither works, `ai_status` is `failed`/`not_configured` and the complaint waits for manual review.

The web client sends the bearer header only when `AI_SERVICE_TOKEN` is set (`lib/ai/service.ts`), and the FastAPI side compares it with `hmac.compare_digest` (`ai-service/app/main.py`). This is covered by `tests/ai-service-client.test.ts`.

## 6. Missing model assets status (verified in the repository)

- **YOLO weights** — not present. `ai-service/models/registry.json` has `"active": null`, `"models": {}`; `ai-service/README.md` states "No model weights are bundled" and `/predict` returns `503 model_not_loaded` until `MODEL_WEIGHTS` points at trained weights (done).
- **Sensor TFLite model** — not present. `android/app/src/main/assets/README.md` lists the two required files (`sensor_classifier.tflite`, `sensor_labels.txt`); `EventClassifier.kt` returns `null` when they are missing, so Drive Mode emits no events (no fake detections); `android/README.md` documents training + conversion.
- **Admin UI** — Admin → Sensors & AI shows "Trained model: Not loaded" and the AI health detail; the landing/hero claims were removed in the audit.
- **Training data** — no labelled dataset is checked in; `ai-service/training/train_yolo.py` expects a licensed RDD2022-style YOLO dataset, and `train_sensor_baseline.py` expects a labelled sensor CSV.

## 7. Deployment mapping (main → Vercel production project)

- `main` HEAD `1343ae3` (and the merged fix commit `bbc9918`) show successful Vercel status contexts for both projects wired to the repository: `infrapulse-cv` and `infrapulse`.
- The live site serves the post-audit build (new headers, `/auth/error`, fail-closed cron), so the production alias points at a deployment of current `main`.
- The Vercel dashboard is not accessible from the workspace (no Vercel token), so the exact project-ID ↔ domain mapping and production env values could not be listed from here. Confirm in Vercel → project → Domains that `infrapulse-five.vercel.app` is assigned to the project whose `NEXT_PUBLIC_SUPABASE_URL` is `…ugdzufklooqhprqzlnmt.supabase.co`.

## 8. Local verification run for this pass

| Command | Result |
| --- | --- |
| `pnpm typecheck` | pass |
| `pnpm test` | 68 tests in 7 files pass (adds cron-route auth tests and AI-service client tests) |
| `pnpm build` | pass |
| `node scripts/verify-db.mjs` (workspace DB) | 15 pass, 0 warn, 0 fail |
| `GET /api/hazards/nearby?lat=26.45&lng=80.33&radius=1000` (workspace `next dev`) | 200 `{"hazards":[],"radius_m":1000}` |
| Production endpoint probes (§0) | as listed |

## 9. Remaining blockers and manual steps for you

1. Apply the repository migrations to the production Supabase project `ugdzufklooqhprqzlnmt` (§2 preflight, §3 procedure). This should resolve the `/api/hazards/nearby` 500 and apply 0005. **The workspace cannot do this — its credentials only reach `byshbrdqywhexmjolzrj`.**
2. Add `CRON_SECRET` to the production Vercel project and redeploy (§4); then run the 200 verification command.
3. For AI damage detection: either enable AI Gateway billing on the production team (Option A) or deploy `ai-service` with trained YOLO weights, set `AI_SERVICE_URL` (+ optional `AI_SERVICE_TOKEN`) in Vercel (§5).
4. Train and ship the sensor TFLite model and build the Android APK (`android/README.md`).
5. Email/SMS/push providers and any official authority API remain unconnected by design.
