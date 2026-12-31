# Deployment guide

## Web app (Next.js on Vercel)

1. Push the branch and open a Pull Request; Vercel creates a Preview deployment.
2. Confirm the Supabase integration env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) exist for the environment.
3. Add optional vars: `AI_SERVICE_URL`. Add `CRON_SECRET` (at least 16 characters, e.g. `openssl rand -hex 24`) — required before the cron route will run anything.
4. Run migrations against the target database once:
   ```bash
   set -a && . ./.env.development.local && set +a
   node scripts/db-migrate.mjs
   ```
   Then verify the schema, RLS and grants with the read-only checker:
   ```bash
   node scripts/verify-db.mjs
   ```
   For a production project, follow the preflight/backup steps in [docs/PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md) §2–§3 — never point workspace variables at the wrong Supabase project.
5. `vercel.json` schedules `GET /api/cron/sla` once a day (00:00 UTC). Vercel Hobby accounts only allow daily cron jobs — an hourly schedule (`0 * * * *`) makes the Vercel build fail. On Pro, change the schedule to hourly. Vercel attaches `Authorization: Bearer $CRON_SECRET` automatically once the variable is set on the project; an external scheduler must send the same header. Without `CRON_SECRET` the route answers 503 and does nothing.
6. First user to sign up becomes `super_admin` (bootstrap). Use Admin → Users & roles to grant roles afterwards.

### Storage

The `report-evidence` bucket is private (10 MB limit, JPEG/PNG/WebP/HEIC). Evidence is served via short-lived signed URLs generated server-side.

## AI service

```bash
cd ai-service
docker build -t infrapulse-ai .
docker run -p 8000:8000 -v "$PWD/models:/srv/models" infrapulse-ai
```

Deploy the container to any host that can run Python 3.12 (GPU optional). Set `MODEL_WEIGHTS` to the weights path inside the container and mount `models/`. Point `AI_SERVICE_URL` in Vercel at the public HTTPS URL. For a publicly reachable host, also set `AI_SERVICE_TOKEN` to the same long random secret on both the service (protects `/predict` and `/model`) and the Vercel project (sent as `Authorization: Bearer`). `/health` stays open for liveness probes. See [docs/PRODUCTION_RUNBOOK.md](PRODUCTION_RUNBOOK.md) §5 for the complete variable matrix and verification commands.

## Android

See [android/README.md](../android/README.md). The app needs the deployed web URL and the Supabase anon key at build time.

## Security checklist

- Service-role key never shipped to the client.
- RLS enabled on every table; anon has no access to private tables.
- `report-evidence` bucket is private.
- All server actions authorise against the session role (`requireUser` / `requireStaff` / `requireAdmin` / `requireContractor`).
- Privileged profile fields (`role`, `is_active`) cannot be changed by anon/authenticated via the API (trigger guard).
- Cron routes require `Authorization: Bearer $CRON_SECRET`; the route fails closed when the secret is missing.
- Contractors can only open complaints they have a repair task for; private complaints and internal notes stay hidden from everyone else.
- Admin-only review decisions: rejecting a complaint, marking it duplicate, or closing it as resolved requires an admin or super admin. Department officers can move complaints through the repair lifecycle only.
- All server-action inputs are validated with Zod (`lib/validation.ts`), including reviewer, assignment, ownership, contractor and repair-task actions.
- Response headers set in `next.config.mjs`: `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, and a report-only CSP starter.
- Sensor and hazards endpoints rate-limited; complaint submissions are rate-limited per user (12/hour, in-process). Consider distributed limiting at scale.
- Storage: `report-evidence` is private with no anon/authenticated policies; uploads and signed URLs go through the server only.
