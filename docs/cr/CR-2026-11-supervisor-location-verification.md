# CR-2026-11 — Supervisor location at verification + configurable discovery

- **Type:** Mode B existing-project change
- **Status:** Implemented, verified, ready for human review
- **Date:** 2026-11-26
- **Plan:** `~/.commandcode/plans/supervisor-location-verification-discovery.md`
- **ADR:** `docs/adr/ADR-0004-supervisor-service-location-and-configurable-discovery.md`
- **Supersedes:** any 50 km proposal (none found in-repo); default radius is 15 km.

## Scope

Extend the existing supervisor verification workflow with a required
farm/service location, persist GPS accuracy, show the location to the
verification administrator, gate approval on it, and harden farmer discovery:
configuration-driven radius, privacy-safe response, and closure of the legacy
radius bypass.

Out of scope: live tracking, paid maps, registration redesign, unrelated
payments/crops/workers, or downgrading existing verified supervisors.

## Dependencies assessment

- **Leaflet 1.9.4 + OpenStreetMap tiles:** free, BSD-2, no API key, no paid
  provider. Lazy-loaded as a separate chunk (≈44 kB gzip). The previous stack had
  no map library; Google/Mapbox were rejected as paid.
- **Nominatim (optional):** free reverse geocoding behind
  `REVERSE_GEOCODING_ENABLED`/`NOMINATIM_USER_AGENT`; cached, 3 s timeout,
  manual-address fallback. Disabled by default so no unsolicited external calls.
- No other new runtime dependency.

## Data/schema changes

Migration `backend/src/database/migrations/1793050000000-SupervisorLocationVerification.ts`:

- `users.workplace_accuracy_m numeric(8,1)` with a 0–100000 check.
- `users.workplace_source` check (`GPS|MANUAL|LEGACY`).
- `verification_submissions.workplace jsonb` (immutable per-version snapshot).
- No coordinate backfill; no status changes to existing supervisors.

Current location fields (`workplace_latitude/longitude numeric(10,7)`, address
parts, source, confirmed, set_at) were already present and remain the single
source of truth.

## API changes

| Method/path | Change |
|---|---|
| `GET /users/me/workplace` | Shaped response adds `accuracyM`, `maxRadiusKm`, `locationComplete` |
| `PUT /users/me/workplace` | Accepts GPS `accuracyM`; returns the shaped view |
| `GET /users/me/workplace/reverse-geocode` | New optional address suggestion |
| `PUT /users/:id/workplace` | New admin backfill (VerificationAdmin/Superuser), audited |
| `POST /verifications/submit` | Rejects missing/unconfirmed location with `fieldErrors.workplace`; writes snapshot |
| `GET /verifications/my-status` | Adds `workplace`, `workplaceRequired` |
| `GET /verifications/:id` | Adds current `workplace`, `submissionWorkplace`, `workplaceChangedAfterSubmission`, `locationComplete` |
| `PATCH /verifications/:id/approve` | Location blocker; audit records the confirmed point |
| verification lists | Add `locationComplete` and locality/source/accuracy summary |
| `GET /supervisions/nearby` | Removes exact coordinates/street/PIN; keeps distance + locality; configured radius |
| `GET /supervisions/nearby/:id/eligible` | Configured radius |
| `GET /supervisions/discover` | No longer farmer-accessible (403); admin/supervisor directory only |

Privacy: generic user serialisation now strips all `workplace*` and
`serviceRadiusKm` fields; legitimate reads use the dedicated endpoints.

## Configuration

```env
SUPERVISOR_DISCOVERY_RADIUS_KM=15
REVERSE_GEOCODING_ENABLED=false
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
NOMINATIM_USER_AGENT=
```

The server clamps any client `radiusKm` to the configured value. Changing the
env changes discovery without a frontend edit; responses carry the live values.

## UI changes

- **Supervisor verification:** new “Farm / service location” section (after
  institution), editable form, pre-submit validation, progress step, read-only
  summary for PENDING/UNDER_REVIEW, and a completion card for verified
  supervisors with no coordinates.
- **Settings:** existing Workplace card now uses the shared form and shows
  dynamic radius, source and accuracy.
- **Admin review:** location section with map, exact point, source, accuracy,
  address, submitted snapshot and a changed-after-submission warning; missing
  location warning plus “Request location” guidance and an audited
  set/correct-location form; queue/list “Location missing” badges.
- **Farmer discovery:** distance + locality only; radius read from the server;
  existing no-farm-location CTA retained; legacy find-supervisor URLs redirect
  to the nearby page.
- **SubscribePlan:** requires a selected supervisor ID; no directory fallback.

## Migration/backfill strategy

1. Read-only inventory of supervisor verification statuses, coordinates and
   confirmed farm locations (run before deployment).
2. Apply the additive migration; no rows are rewritten.
3. Existing VERIFIED supervisors keep their status. `locationComplete` is
   computed; those without coordinates are flagged in admin/supervisor UI and
   excluded from discovery.
4. Pending applicants without coordinates: admin uses “Request More Info” with
   the location guidance (or backfills after confirming the point with them);
   approval is blocked until a location exists.
5. No coordinates are fabricated from addresses or city names.

## Verification evidence

- Backend targeted/full suite: **630/633 passing**; the 3 failures are the
  pre-existing `tasks.crop-plan-linkage.spec.ts` UTC-vs-IST time-of-day flake,
  reproduced on the unchanged code path.
- `npx tsc --noEmit`: clean. Backend build: clean. Frontend build: clean
  (Leaflet split chunk).
- New unit/integration coverage: distance config/boundaries (10/15 km,
  inside/exact/outside × four bearings), nearby eligibility/privacy/sorting,
  submit snapshot + missing-location rejection, approval blocker, admin
  backfill, sanitisation, reverse geocoder.
- API end-to-end: **19/19 checks** — location submission, admin inspection,
  approval with location, blocked approval after removing it, admin backfill,
  farmer inclusion/exclusion, no coordinate/address/PIN leak, farmer no-farm
  guidance, legacy endpoint 403, no downgrade of a verified record.
- Browser (Puppeteer): manual fallback save + reload persistence, GPS capture
  with accuracy warning, permission-denied message with manual fallback still
  available, pre-submit location blocking, admin missing-location state and
  backfill → summary/map.

## Acceptance criteria

| # | Criterion | Evidence |
|---|---|---|
| 1 | GPS capture | Browser GPS test; persisted source `GPS` + accuracy |
| 2 | Manual fallback | Browser manual save; permission-denied test |
| 3 | Persists after re-login | Reload/login test; DB/API read |
| 4 | Admin inspects location | Admin modal map + fields; API detail |
| 5 | Cannot verify without location | Submit 400 + approval blocker tests/E2E |
| 6 | No downgrade | Legacy VERIFIED record remains VERIFIED |
| 7 | No coords excluded | Unit + API nearby exclusion |
| 8 | Inside radius included | Unit/API (1.1 km) |
| 9 | Outside radius excluded | Unit/API (16.6 km, 15.1, 20) |
| 10 | Sorted by distance | Nearby unit test |
| 11 | Server enforces radius | Clamp test (`radiusKm=500` → configured) |
| 12 | Farmer without location CTA | API `requiresFarmLocation`; existing UI CTA |
| 13 | No exact coordinates to farmers | Response-shape + sanitisation + API E2E |
| 14 | Radius configurable | Env override 10 km unit test; server-reported labels |

## Rollback

Revert the migration (drops accuracy + snapshot columns/checks) and the code
change. Existing coordinates, verification statuses and farm locations are not
modified by the migration, so rollback is non-destructive. Leaflet remains an
unused dependency until the frontend changes are reverted.

## Open items / notes

- No Paperclip/Hermes/Claude Reviewer integration exists in this repository;
  independent verification was performed through the automated suites and the
  live browser/API checks above. The approved plan is the human sign-off gate.
- `service_radius_km` on users remains as a legacy column and is intentionally
  not used by discovery.
- Nominatim must comply with its usage policy in production (contact UA, low
  volume); it is optional and cached.
