# InfraPulse — Handover (Part 1 + Part 2)

_Last updated: 2026-12-31_

## 0. Part 3 — Production-readiness audit (2026-12-31)

A full audit pass fixed security, workflow and reliability defects without changing the schema or architecture:

- **Access control**: contractors can only open complaints they hold a repair task for (no longer every complaint/evidence/internal note); `/contractor` added to the auth proxy; disabled accounts are rejected on the sensor API; contractor linking can no longer demote staff/admin accounts.
- **Cron auth**: `/api/cron/sla` now fails closed and only accepts `Authorization: Bearer $CRON_SECRET` (timing-safe). The spoofable `x-vercel-cron` marker alone is rejected. `CRON_SECRET` must be set in Vercel; `vercel.json` schedules the route daily (Vercel Hobby rejects hourly cron at build).
- **Review workflow**: `reviewComplaintAction` validates input with Zod, enforces the lifecycle guard (`canReviewerSetStatus`) and restricts reject/duplicate/resolved to admins. Review console options are filtered per role and per current status. Assignment validates department↔authority and no longer moves in-progress complaints backwards.
- **Server-action validation**: ownership resolution, contractor creation, repair task creation, evidence upload, completion, comparison review, suspicion clearing and contractor linking all validate with Zod. Completion requires both before and after photos; cancelled/completed tasks cannot receive evidence.
- **Complaints**: same-reporter duplicate submissions (same category within 75 m, or re-using their own photo) are blocked with the existing complaint ID; a failed evidence upload rolls back the complaint; AI status reports `not_configured` vs `failed` honestly; submissions are rate-limited per user; reopening clears `resolved_at`; HEIC photos are converted for AI analysis only.
- **Anti-fake engine**: an AI-generator metadata tag now reaches the review queue (still flagged, never auto-rejected).
- **Public pages**: the landing hero no longer shows a fabricated complaint/confidence; `/auth/error` page added; global `not-found`, app `loading` skeleton and `error` boundary added; response headers (nosniff, referrer, HSTS, frame, permissions, report-only CSP) in `next.config.mjs`; login/confirmation redirects hardened against protocol-relative/backslash tricks.
- **Notifications/analytics pages**: complaints list confirmation badge uses a real count; admin queue paginated (40/page); sensors totals use a count query; audit log no longer links non-report entities to a broken URL; SLA button only shown to admins.
- **Android Drive Mode**: foreground service calls `startForeground` before any consent/permission early-return (fixes Android 12+ crash); rejected sensor events are recorded as synced instead of retried forever; `SyncWorker` only marks events synced once the server confirmed, rejected or deduplicated them.
- **AI service**: HEIC accepted in config, content-type parameters stripped.
- **Database hardening**: `0005_harden_internal_grants.sql` enables RLS and revokes anon/authenticated access on `schema_migrations` (previously unprotected via default grants) and reduces `public_report_map` privileges to `SELECT` only. No data was changed or deleted.
- **Deployment**: `vercel.json` schedules the SLA cron daily (`0 0 * * *`); an hourly schedule made the Vercel Hobby build fail. The PR preview build was re-run and passed on both linked Vercel projects.
- **Tests**: Vitest added (`pnpm test`, 51 tests). `next.config.mjs` no longer sets `typescript.ignoreBuildErrors`; `pnpm typecheck` and `pnpm build` pass.
- **Authenticated E2E (temporary accounts, cleaned up)**: verified login, role redirects, complaint submission + routing + duplicate block, admin verify/assign/lifecycle, citizen confirm and reopen, contractor accept/start/before+after/completion, comparison review, notifications, profile update, and private-complaint access control. Production DB returned to 0 users / 0 reports with seeds intact.
- **AI Gateway finding**: the gateway credential exists but the Vercel team has no gateway credit, so vision analysis fails with a billing error. Complaints are saved with `ai_status = 'failed'` and `image_verification_results.status = 'failed'` for manual review — nothing is faked. Enable AI Gateway billing or deploy `ai-service` and set `AI_SERVICE_URL`.
- **Production vs workspace Supabase**: the workspace `.env.development.local` (and the migration + E2E above) target Supabase project `byshbrdqywhexmjolzrj`, while the live deployment at `infrapulse-five.vercel.app` serves a different Supabase project (`ugdzufklooqhprqzlnmt`, visible in its CSP `connect-src`). The production database was **not** touched. To finish hardening production: apply `supabase/migrations/0005_harden_internal_grants.sql` to that project (`node scripts/db-migrate.mjs` with its `POSTGRES_URL_NON_POOLING`, or paste the file in the Supabase SQL editor) and add `CRON_SECRET` to the production Vercel project's environment variables.

Still open and honest: no YOLO weights, no sensor TFLite model, Android not compiled here, no AI Gateway credit (so vision fallback is not operational yet), no email/SMS/push provider, no government API, partial i18n, in-process rate limiting.

## 0b. Production deployment verification (2026-12-31)

Full details and copy-paste procedures: `docs/PRODUCTION_RUNBOOK.md`.

- **Production Supabase project** is `ugdzufklooqhprqzlnmt` (from the live CSP `connect-src`); the workspace `.env` targets `byshbrdqywhexmjolzrj`. Nothing was changed in production from the workspace.
- **`GET /api/hazards/nearby?lat=26.45&lng=80.33&radius=1000` returns 500 `lookup_failed` in production** (200 on the workspace DB) → production schema/grants differ from `supabase/migrations`; apply migrations there using the runbook (§2 preflight, §3 backup → `db-migrate.mjs` → `verify-db.mjs`).
- **`CRON_SECRET` is not set in production** (`/api/cron/sla` → 503 for every request). Cron authorization is covered by `tests/cron-route.test.ts`; set the secret in Vercel and redeploy, then verify 401/200.
- **`AI_SERVICE_URL` is not set in production** (`/api/ai/health` → `configured:false`). AI Gateway needs billing credit on the owning team; alternatively deploy `ai-service`, train weights, and set `AI_SERVICE_URL` (+ optional new `AI_SERVICE_TOKEN` shared secret, supported on both sides).
- **New tooling**: `scripts/verify-db.mjs` (read-only schema/RLS/grant checker, `pnpm verify:db`; workspace DB: 15 pass / 0 fail), optional `AI_SERVICE_TOKEN` auth for the AI service, and 68 unit tests (was 51).
- **Deployment**: `main` HEAD `1343ae3` built successfully on both linked Vercel projects; the live site serves the post-audit build. Exact project-ID ↔ domain mapping and Vercel env values cannot be listed from the workspace (no Vercel token).

## 1. What exists in this repository

- **Part 1 (web platform)** — Next.js 16 App Router app: landing page, live public map, auth (Supabase email + password), citizen dashboard/reporting, complaint timeline, authority desk (review, assignment, authorities, users/roles, audit log), notifications, profile.
- **Part 2 (advanced AI, sensors, automation)** — added in this continuation:
  - Reconstructed and applied the full Postgres schema (the connected Supabase project had **0 tables**; migrations are now in `supabase/migrations/` and were applied).
  - FastAPI YOLO detection service with model registry, honest 503 until weights exist (`ai-service/`).
  - Upgraded anti-fake verification engine (dHash near-duplicates via `sharp`, metadata signals, sensor/community corroboration, explainable score).
  - Drive Mode sensor backend (ingestion API, verification pipeline, promotion to complaints, admin page) + native Kotlin Android app (`android/`).
  - Smart authority routing engine + ownership verification queue.
  - Contractor/repair workflow (directory, tasks, evidence uploads, before/after comparison review, citizen confirm/reopen) + contractor dashboard.
  - SLA policies + escalation/reminder function + protected cron route (`/api/cron/sla`).
  - Authority submission package generator (manual submission only, clearly labelled).
  - Nearby hazards API + map UI; public transparency dashboard; admin analytics.
  - Hindi/English language infrastructure (cookie-based switcher; nav, statuses, severities, priorities, header CTAs translated).

## 2. Database changes

Migrations in `supabase/migrations/`, applied via `node scripts/db-migrate.mjs` (see `schema_migrations` table).

- `0001_part1_core.sql` — user_profiles (with email, role guard trigger, signup trigger with first-user super_admin bootstrap), authorities, departments, maintenance_zones, road_segments (with corridor geometry), officers, contractors, road_reports, damage_evidence, complaint_updates, complaint_assignments, image_verification_results, duplicate_report_groups, notifications, audit_logs, public_analytics, sla_policies, views/RPCs (`public_report_map`, `get_public_stats`, `refresh_public_analytics`, `log_audit_event`, `get_public_dashboard` seed later), RLS + grants, storage bucket `report-evidence`, seed data (4 authorities, 6 departments, 7 zones, 15 road segments, 4 SLA policies).
- `0002_part2_advanced.sql` — sensor_devices, sensor_sessions, sensor_events, ownership_verification_queue, repair_tasks, repair_evidence, repair_comparisons, notification_deliveries, escalations, authority_submission_packages; verification columns (`perceptual_hash`, `perceptual_distance`, `metadata_signals`, `gps_distance_m`, `sensor_corroboration_count`, `ai_generated_*` reserved), `road_reports.sensor_corroborated`, `road_reports.review_status`; `get_public_dashboard()`, `nearby_public_hazards()`, `run_sla_escalation()`; RLS.
- `0003_report_source.sql` — `road_reports.source` (`citizen` | `sensor`).
- `0004_profile_email.sql` — `user_profiles.email` mirror + unique index, trigger updated.
- `0005_harden_internal_grants.sql` — RLS + revoke anon/authenticated on `schema_migrations`; `public_report_map` reduced to `SELECT` only.

The schema is reconstructed from application usage; if a Part 1 migration existed elsewhere, diff it before replaying on another project.

## 3. APIs created

| Route | Auth | Purpose |
| --- | --- | --- |
| `POST /api/sensor/events` | Supabase user Bearer token | Batch ingest Drive Mode events (max 200, zod-validated, rate-limited 30/min/user, idempotent on device+client id, verification pipeline) |
| `GET /api/sensor/events?device_id=` | Supabase user Bearer token | Event statuses for a device |
| `GET /api/hazards/nearby?lat&lng&radius&category` | public, IP rate-limited | Verified public hazards near a point |
| `GET/POST /api/cron/sla` | `Authorization: Bearer $CRON_SECRET` only (fails closed, 503 if unset) | Runs SLA escalation/reminders + promotes corroborated sensor clusters + refreshes public analytics |
| `GET /api/ai/health` | public | Reports whether `AI_SERVICE_URL` is configured/reachable and a model is loaded |

Server actions (`'use server'`): `lib/actions/reports.ts` (create complaint, confirm/dispute resolution), `lib/actions/admin.ts`, `lib/actions/account.ts`, `lib/actions/auth.ts`, `lib/actions/ops.ts` (ownership resolution, contractors, repair tasks, evidence upload, completion, comparison review, clear suspicion, submission package, sensor promotion, SLA run, contractor linking).

## 4. Completed features

- Auth, roles, RLS, audit log, notifications (in-app).
- Photo complaint submission with SHA-256 exact duplicate + perceptual near-duplicate detection, timestamp/GPS/metadata checks, AI damage analysis (self-hosted service → AI Gateway vision fallback → manual review), explainable suspicion score, suspicious review queue with "clear" action.
- Routing engine: verified segment selection → verified authority; ambiguous/unmatched → ownership queue; coordinates never assign an authority alone.
- Repair workflow with contractor records, tasks, evidence uploads to the `report-evidence` bucket, human before/after review, citizen confirmation → resolved / reopen.
- Sensor ingestion + verification pipeline + promotion to `pending_review` complaints for human review; Android Drive Mode app source (service, filtering, feature extraction, TFLite hook, Room, WorkManager sync, consent UI).
- SLA policies, escalation and reminders (DB function + cron route + admin button).
- Nearby hazards, transparency dashboard, admin analytics, authority submission packages.
- Hindi/English switcher and translated navigation/status/severity/priority labels.

## 5. Pending / requires external inputs

| Area | Status | What is needed |
| --- | --- | --- |
| Road-damage detector weights | **Not trained** | Download RDD2022 (check licence), run `ai-service/training/train_yolo.py`, register metrics, set `MODEL_WEIGHTS` + `AI_SERVICE_URL`. Until then the gateway vision model is used, and `/predict` returns 503 `model_not_loaded`. |
| Sensor classifier (TFLite) | **Not trained** | Collect labelled sensor windows, run `train_sensor_baseline.py`, convert to `sensor_classifier.tflite`, add to `android/app/src/main/assets/`. Until then Drive Mode emits nothing (by design). |
| Android build | Source complete, **not compiled here** (no JDK/Android SDK in the sandbox) | Build with JDK 17 + Android SDK 35 as in `android/README.md`. |
| Email/SMS/push delivery | **Not connected** | `notification_deliveries` table is ready; wire Resend/Twilio/FCM adapters and record provider-confirmed status. Nothing is currently sent or claimed sent. |
| Official government submission | **Not integrated** | No authority API exists; the submission package is for authorised manual submission. InfraPulse IDs are not government complaint IDs. |
| Before/after AI comparison | Human review only | Optional: add an image-diff model; current comparisons are queued for a person (`repair_comparisons`). |
| i18n coverage | Partial | Nav, statuses, severities, priorities, header CTAs translated; long-form page copy, forms, validation messages and help text are still English-only. |
| Complaint rate limiting | Partial | Sensor API and hazards API are rate-limited in memory; complaint submission relies on auth + Supabase limits. Add distributed limiting for production. |
| Perceptual hash archive scan | Scans the latest 1,500 hashes in JS | Move to pgvector or a bucketed index when the archive grows. |

## 6. Running it

- Web: `pnpm install && pnpm dev` (after migrations).
- AI service: see `ai-service/README.md`.
- Android: see `android/README.md`.
- Cron: configure a scheduler to hit `/api/cron/sla` with `Authorization: Bearer $CRON_SECRET`.

## 7. Known limitations / caveats

- Verification signals are advisory; no classifier, metadata check or GPS comparison proves authenticity. The platform flags for humans and never auto-rejects on an AI-generated-image tag.
- Severity from the YOLO service is a documented bounding-box area heuristic (`severity_model: "heuristic"`), not a trained severity model.
- `perceptual_distance` matching uses dHash; very heavy crops may not match.
- First registered user becomes `super_admin` (bootstrap). Change roles via Admin → Users & roles afterwards.
- Public transparency numbers come from `public_analytics` refreshed at complaint creation/cron; widget-level aggregates are computed live.

## 8. Next recommended steps

1. Train and evaluate the YOLO detector on a licensed dataset; record measured metrics in `ai-service/models/registry.json`.
2. Collect Drive Mode data, label it, train + export the TFLite classifier, ship the asset.
3. Build and sideload the Android app; run a pilot drive on known roads to calibrate thresholds.
4. Connect an email/SMS provider (Resend) and populate `notification_deliveries` with provider-confirmed statuses.
5. Expand Hindi translations to forms, validation messages and help content.
6. Move perceptual-hash search to pgvector; add distributed rate limiting.
