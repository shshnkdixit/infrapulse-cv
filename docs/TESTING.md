# Testing guide

## Checks run in this environment

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `pnpm exec tsc --noEmit` | Passes |
| Migrations | `node scripts/db-migrate.mjs` | 4 migrations applied idempotently |
| Public routes | `curl` `/`, `/login`, `/map`, `/transparency` | 200 |
| Auth guard | `curl` `/dashboard`, `/report`, `/admin` | 307 → `/login?next=…` |
| Suspicious routes | `/admin/authenticity`, `/admin/ownership`, `/admin/repairs`, `/admin/sensors`, `/admin/analytics`, `/contractor` | Redirect to `/login` when signed out; render when signed in with the right role |
| Sensor API | `POST /api/sensor/events` without token | 401 `unauthorized` |
| Cron route | `GET /api/cron/sla` without secret | 401 `unauthorized` |

## Manual test script (after sign-in)

1. **Signup/login** — create an account; the first account is `super_admin`. Confirm the profile row exists in `user_profiles`.
2. **Complaint submission** — `/report`: pick a road, add a photo with GPS, submit. Verify: complaint gets `IP-xxxxxx`, status moves to `pending_review`, a `image_verification_results` row exists with `perceptual_hash`, and `ownership_verification_queue` gets an item when the road is unverified/ambiguous.
3. **Duplicate detection** — submit the same photo again (another account or complaint): `exact_duplicate` and a suspicion flag.
4. **Authenticity review** — Admin → Authenticity: inspect the risk score, reasons and signals; use "Clear for normal handling".
5. **Ownership queue** — Admin → Ownership: choose an authority, tick "also mark segment verified", resolve. Complaint moves to `authority_assigned`.
6. **Repairs** — Admin → Repairs: add a contractor (email matching an existing user), link the login, create a task. Sign in as that contractor: `/contractor` → accept → start → upload a **before** and an **after** photo → submit completion. Complaint moves to `awaiting_confirmation`; the reporter gets a notification. Confirm on the complaint page → `resolved`; or dispute → `reopened`.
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

## Not verified here

- Android build/run (no JDK/Android SDK in this sandbox).
- AI service runtime with real weights (none trained; Python syntax only checked by construction).
- Email/SMS/push delivery (no provider connected).
- Production `next build` (run `pnpm build` in CI).
