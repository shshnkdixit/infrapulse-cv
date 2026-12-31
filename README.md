# InfraPulse

**Every Road Matters. Every Report Counts.**

InfraPulse is a civic road-infrastructure monitoring platform for Kanpur, Uttar Pradesh. Citizens report potholes, cracks, waterlogging and other road hazards with geo-tagged photos; the platform screens the evidence, routes the complaint to the authority that actually owns the road (KMC, PWD, NHAI, KDA), tracks the repair through contractors, and only closes a complaint once the reporter confirms the repair.

Hero line: **Smarter Roads. Safer Journeys.**

## Repository layout

| Path | What it is |
| --- | --- |
| `app/` | Next.js 16 App Router site (public landing, map, transparency dashboard, citizen app, authority desk, contractor dashboard, API routes) |
| `components/` | UI components (shadcn/Base UI primitives + app components) |
| `lib/` | Domain model, validation, server actions, AI/verification, routing engine, sensor pipeline, i18n |
| `supabase/migrations/` | Ordered SQL migrations applied with `scripts/db-migrate.mjs` |
| `ai-service/` | Python FastAPI road-damage detection (YOLO) + image-forensic signals + training scripts |
| `android/` | Native Kotlin "Drive Mode" sensor app |
| `docs/` | Deployment, environment, testing and handover material |

## Quick start

```bash
pnpm install

# apply database migrations (needs POSTGRES_URL_NON_POOLING or POSTGRES_URL from .env.development.local)
set -a && . ./.env.development.local && set +a
node scripts/db-migrate.mjs

pnpm dev
```

Optional services:

- `ai-service/` — `pip install -r requirements.txt && uvicorn app.main:app --port 8000`; set `AI_SERVICE_URL=http://localhost:8000` in the Next.js env.
- `android/` — see [android/README.md](android/README.md).

Environment variables: [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md). Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Production verification and migration runbook: [docs/PRODUCTION_RUNBOOK.md](docs/PRODUCTION_RUNBOOK.md). Testing: [docs/TESTING.md](docs/TESTING.md). Frontend, SEO and language notes: [docs/FRONTEND.md](docs/FRONTEND.md). Full status report: [INFRAPULSE_HANDOVER.md](INFRAPULSE_HANDOVER.md).

## Key capabilities

- Photo complaints with geo-tag, metadata capture and server-side screening.
- **Anti-fake verification engine**: exact SHA-256 duplicates, perceptual (dHash) near-duplicates, capture-time sanity, GPS consistency, metadata/EXIF consistency, screenshot/AI-generator tags, AI damage classification, community corroboration and Drive Mode sensor corroboration → explainable risk score and an admin review queue. Nothing is auto-rejected on an AI-generated flag alone.
- **Drive Mode**: native Android sensor app + `/api/sensor/events` ingestion with idempotent offline sync and a server verification pipeline. Only corroborated clusters become complaints, and always for human review.
- **Smart authority routing** from recorded GIS segments; ambiguous ownership goes to an ownership verification queue. Never inferred from coordinates alone.
- **Repair workflow**: contractor directory, tasks, deadlines, before/progress/after photos, human-reviewed before/after comparison, citizen confirmation / reopen.
- **Notifications & SLA escalation** (`sla_policies`, escalation cron), in-app notifications; email/SMS/push delivery columns exist but no provider is connected yet and nothing claims delivery.
- **Nearby hazards**, **public transparency dashboard**, **analytics & risk scoring**, **Hindi/English language switcher**, RLS on every table, audit logging.

## Honest status

See [INFRAPULSE_HANDOVER.md](INFRAPULSE_HANDOVER.md) for exactly what is implemented, what needs real datasets/models, what needs third-party credentials, and what needs official government integration. No AI predictions, sensor events, notifications, government submissions or analytics are faked anywhere in this codebase.
