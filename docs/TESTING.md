# Testing guide

## Automated unit tests

```bash
pnpm test          # vitest run — 68 tests across 7 files
pnpm typecheck     # tsc --noEmit
pnpm build         # next build (type checking enabled)
pnpm verify:db     # read-only schema/RLS/grant check for the configured database
```

| File | Covers |
| --- | --- |
| `tests/verify.test.ts` | Anti-fake scoring: exact/near duplicates, timestamp + GPS checks, AI-generator metadata flag (advisory), sensor/community corroboration, clamping |
| `tests/routing.test.ts` | Segment distance, corridor matching, verified vs ambiguous vs unverified ownership routing |
| `tests/validation.test.ts` | Complaint, signup and privileged-action Zod schemas; evidence file magic-byte validation |
| `tests/sensor-pipeline.test.ts` | Drive Mode event verification rules (reject / review / pending / corroborated) and perceptual-hash matching |
| `tests/domain.test.ts` | Role helpers, reviewer status-transition guard, admin-only status lists, status metadata |
| `tests/cron-route.test.ts` | `/api/cron/sla` authorization: 503 unconfigured/short secret, 401 missing/wrong/spoofed header, 200 success (escalation + promotion + analytics), 500 RPC failure |
| `tests/ai-service-client.test.ts` | AI service client: unset URL, `/predict` request + optional `AI_SERVICE_TOKEN` bearer header, 503/`model_loaded:false`/unreachable → null, `/health` health states |

Additional non-Vitest checks for the Python service (run in a temporary venv with `requirements.txt` + `httpx`, 2026-12-31): with `AI_SERVICE_TOKEN` unset `/health` → 200 `degraded` and `/predict` → 503 `MODEL_WEIGHTS is not configured`; with the token set, `/health` stays open (200) while `/predict` and `/model` return 401 `invalid_service_token` without/wrong bearer and succeed with the correct bearer.

## Checks run in this environment (audit pass, 2026-12-31)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `pnpm typecheck` | Passes |
| Unit tests | `pnpm test` | 68 passed (7 files) |
| Production build | `pnpm build` | Passes, types no longer skipped |
| Database verification | `pnpm verify:db` (workspace DB) | 15 pass, 0 warn, 0 fail (`byshbrdqywhexmjolzrj`, migrations 0001–0005) |
| Production deployment probes | `curl` against `https://infrapulse-five.vercel.app` (2026-12-31) | Routes/headers OK; cron 503 (no `CRON_SECRET`); `/api/ai/health` `configured:false`; **`/api/hazards/nearby` valid query → 500 `lookup_failed`** — production schema mismatch, see `docs/PRODUCTION_RUNBOOK.md` |
| Migrations | `node scripts/db-migrate.mjs` | 5 migrations applied; 0005 applied non-destructively (RLS on `schema_migrations`, view grants reduced to SELECT) |
| Public routes | `curl` `/`, `/map`, `/transparency`, `/login`, `/signup`, `/auth/error`, `/forgot-password`, `/reset-password` | 200 |
| Auth guard | `curl` `/dashboard`, `/report`, `/admin`, `/contractor`, `/complaints`, `/profile`, `/notifications` | 307 → `/login?next=…` |
| Response headers | `curl -I /` | `X-Content-Type-Options`, `Referrer-Policy`, `HSTS`, `X-Frame-Options`, `Permissions-Policy`, report-only CSP present |
| Sensor API | `POST /api/sensor/events` without token | 401 `unauthorized` |
| Cron route | `GET /api/cron/sla` without secret | 503 `cron_not_configured` (fails closed) |
| Cron spoof | `GET /api/cron/sla` with `x-vercel-cron: 1` only | 503 — header alone is not accepted |
| Hazards API | `GET /api/hazards/nearby?lat=abc&lng=1` | 400 `valid_lat_lng_required` |
| Browser smoke | `agent-browser` on landing, map, transparency, `/auth/error`, login at 1280×800 and 390×844 | Rendered, no console errors |
| Authenticated E2E (2026-12-31) | Temporary super_admin, citizen and contractor accounts created with the admin API; driven through `agent-browser`; all test rows, storage objects and auth users deleted afterwards | **Passed** — login/logout, role redirects (citizen blocked from `/admin` and `/contractor`), complaint submission with photo + AI screening + routing, same-reporter duplicate blocked with existing ID, admin verify → assign (KMC / Roads & Bridges) → in progress → awaiting confirmation → citizen confirm → resolved, citizen dispute → reopened (resolved_at cleared), repair task create → contractor link/accept/start/before+after photos → completion → comparison review, notifications mark-all-read, profile update, private complaint hidden from an unassigned contractor (404) and visible to staff. DB returned to 0 users / 0 reports afterwards. |

## Manual test script (after sign-in)

1. **Signup/login** — create an account; the first account is `super_admin`. Confirm the profile row exists in `user_profiles`.
2. **Complaint submission** — `/report`: pick a road, add a photo with GPS, submit. Verify: complaint gets `IP-xxxxxx`, status moves to `pending_review`, a `image_verification_results` row exists with `perceptual_hash`, and `ownership_verification_queue` gets an item when the road is unverified/ambiguous.
3. **Duplicate detection** — submit the same photo again (another account or complaint): `exact_duplicate` and a suspicion flag.
4. **Authenticity review** — Admin → Authenticity: inspect the risk score, reasons and signals; use "Clear for normal handling".
5. **Ownership queue** — Admin → Ownership: choose an authority, tick "also mark segment verified", resolve. Complaint moves to `authority_assigned`.
6. **Repairs** — Admin → Repairs: add a contractor (email matching an existing user), link the login, create a task. Sign in as that contractor: `/contractor` → accept → start → upload a **before** and an **after** photo (both are required) → submit completion. Complaint moves to `awaiting_confirmation`; the reporter gets a notification. Confirm on the complaint page → `resolved`; or dispute → `reopened`.
7. **Comparison review** — Admin → Repairs shows the before/after comparison; record a verdict.
8. **Sensor API** — sign in, get the access token, POST a batch:
   ```bash
   curl -X POST "$BASE/api/sensor/events" \
     -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
     -d '{"device":{"device_id":"test-device-0001","platform":"android","app_version":"2.0.0"},"consent":true,
          "events":[{"client_event_id":"evt-00000001","detected_at":"2026-12-31T10:00:00.000Z","latitude":26.46,"longitude":80.34,
                     "classification":"pothole","confidence":0.8,"peak_accel_mps2":14.2,"peak_gyro_rads":1.1}]}'
   ```
   Repeating the same request returns `duplicates` instead of new rows. A single uncorroborated event stays `pending`; two more nearby events make them `corroborated`; Admin → Sensors → "Promote corroborated events" creates a `pending_review` complaint tagged `source = 'sensor'` (or links to an existing nearby complaint).
9. **SLA** — set a `sla_policies` row to 0 hours or backdate a complaint, call Admin → Analytics → "Run SLA check" (or the cron route). Expect an `escalations` row, status `escalated` and notifications.
10. **Nearby hazards** — `/map` → "Find nearby hazards" after allowing location.
11. **Transparency** — `/transparency` reflects live counts; no private data appears.
12. **Language** — switch EN/हिं in the header or sidebar; navigation/status labels change and persist via the `ip_lang` cookie.

## Verified in the authenticated E2E pass (2026-12-31)

- Sign-up trigger and role bootstrap (`super_admin` for the first account, `citizen` afterwards), email mirrored to `user_profiles`.
- Complaint submission, AI screening status (`ai_status = failed` because the Vercel AI Gateway team has no credit; complaint still saved for manual review), perceptual hash, duplicate blocking, verified routing vs ownership queue.
- Admin review/assignment lifecycle, citizen confirm and dispute, contractor repair workflow with before/after evidence and comparison review, notifications, profile update, private-complaint access control.
- All temporary accounts, rows and uploaded files were removed after the run; production DB is back to 0 users / 0 reports with seed data intact.

## Not verified here

- Android build/run (no JDK/Android SDK in this sandbox).
- AI service runtime with real weights (none trained; Python syntax only checked by construction).
- AI Gateway vision fallback (team has no gateway credit; needs billing enabled or `AI_SERVICE_URL`).
- Email/SMS/push delivery (no provider connected, no Resend/Twilio/FCM keys).
- Cron route executed end-to-end (needs `CRON_SECRET` set in the Vercel project).
