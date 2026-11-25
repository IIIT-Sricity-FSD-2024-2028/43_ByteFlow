# ADR-0004 — Supervisor service location and configurable nearby discovery

- **Status:** Accepted (implementation approved via the Mode B plan)
- **Date:** 2026-11-26
- **Supersedes:** any earlier 50 km supervisor-discovery proposal. No 50 km code,
  CR or ADR exists in this repository; the implemented direction is a central
  radius that defaults to **15 km**.
- **Related:** `docs/cr/CR-2026-11-supervisor-location-verification.md`

## Context

Supervisor discovery already existed as a 15 km search, but the feature was
incomplete and partly unsafe:

1. A supervisor's workplace was captured only in Settings; the verification
   form, the reviewer console and the approval gate ignored it.
2. GPS accuracy was captured in the browser but discarded.
3. The farmer-facing nearby response included the supervisor's **exact
   coordinates, street address and PIN**.
4. Generic `GET /users/...` payloads (readable by several roles) included the
   same private location fields.
5. A legacy farmer discovery endpoint (`/supervisions/discover`) bypassed both
   the radius and the coordinate requirement.
6. The 15 km limit was a hard-coded constant duplicated in backend and frontend.
7. Verified legacy supervisors without coordinates were correctly excluded from
   discovery, but nothing marked them as needing completion.

The product requirement is that farmers discover only approved supervisors
whose confirmed service location is within roughly 10–15 km of the farmer's
saved farm, with 15 km as the initial default and the radius changeable centrally.

## Decision

1. **One authoritative current location:** the existing `users.workplace_*`
   columns remain the only current source of truth. No second location table is
   introduced.
2. **Per-version immutable snapshot:** every verification submission stores a
   `workplace` JSON snapshot (coordinates, source, accuracy, timestamp, address)
   on `verification_submissions`. The current point can change later; the
   evidence the reviewer approved cannot. This is the only intentional
   duplication, justified by the existing immutable-audit design.
3. **Persistence additions:** `users.workplace_accuracy_m numeric(8,1)` and the
   submission snapshot, added by migration
   `1793050000000-SupervisorLocationVerification.ts`. No coordinates are
   backfilled or invented.
4. **Location is a verification gate:** the server rejects a submission without
   a valid, confirmed location and blocks approval until one exists. Existing
   `VERIFIED` records are never downgraded; the gate only applies to approval
   transitions.
5. **Capture UX:** a shared Leaflet + OpenStreetMap picker with “Use My
   Location”, click/drag pin, numeric coordinates, structured address and an
   explicit confirm/save step. Manual selection is a complete fallback. Sorting
   and validation are shared with the Settings card and the admin console.
6. **Optional reverse geocoding:** a feature-flagged, cached Nominatim adapter
   behind the backend, used only to suggest an address. It is never required and
   never called by submit/approve.
7. **Central radius:** `SUPERVISOR_DISCOVERY_RADIUS_KM` (default 15, capped at
   100) is read at request time. Clients may request a smaller radius; the
   server clamps to the configured value. Responses report `radiusKm` and
   `maxRadiusKm`, so the frontend never needs a code change when the radius
   changes.
8. **Privacy:** exact coordinates, street address and PIN are removed from the
   farmer discovery projection and from all generic user serialisation. Farmers
   receive distance and locality only. Exact points are available to the
   supervisor (own data) and authorised verification administrators.
9. **Legacy discovery is retired:** all old farmer find-supervisor URLs redirect
   to the radius-enforced nearby page, and `/supervisions/discover` is no longer
   farmer-accessible.

## Alternatives considered

- **PostGIS / database-native geo queries:** PostGIS is not installed in this
  deployment. The existing indexed bounding-box prefilter plus exact Haversine
  is retained; it is adequate for the data volume and is covered by boundary
  tests.
- **A separate `supervisor_locations` table:** rejected — it would duplicate the
  current location and complicate eligibility. The submission snapshot is kept
  separately for audit only.
- **Google Maps / Mapbox:** rejected — paid maps/API keys. Leaflet with OSM tiles
  is free, open-source and keyless.
- **Enforcing location only at approval:** rejected — the reviewer needs the
  location on the submitted application, and a silent submit-then-fail loop is
  exactly the problem this change fixes.
- **Backfilling coordinates from city/address:** rejected — fabricated evidence.
  Verified supervisors without coordinates are flagged and excluded until a real
  point is supplied.
- **Using the supervisor's per-row `service_radius_km` for discovery:** rejected
  — the product rule is one central radius. The legacy column is retained but not
  used by the search.

## Consequences

- Supervisors must save a location before submitting verification. Existing
  pending applicants are unblocked by the existing “Request More Info” flow
  (INFO_REQUESTED reopens the form) or by an administrator backfill.
- Existing verified supervisors without coordinates keep their status but do not
  appear in farmer discovery until they add a point; the verification page and
  Settings show the missing-location state.
- The nearby response shape changed (removed exact location fields). Frontend
  consumers were updated in the same change.
- The map bundle is lazy-loaded as a separate Leaflet chunk; if tiles fail the
  numeric/address fallback still works.
- No paid services or API keys are required. Reverse geocoding is optional and
  off unless configured.
- Rollback: revert the migration (drops the accuracy column and snapshot) and the
  code. No existing coordinates are modified by the migration, so rollback does
  not destroy supervisor locations.

## Verification

Unit/integration: distance/config boundary tests, nearby privacy and eligibility
tests, verification submit/approval location-gate tests, workplace accuracy/admin
backfill tests, sanitisation tests, reverse-geocoder tests. End-to-end API:
19/19 checks (submission snapshot, admin inspection, approval gate, admin
backfill, radius inclusion/exclusion, privacy, legacy endpoint closure,
no-downgrade). Browser: GPS capture, manual fallback, permission denied,
accuracy warning, persistence after reload, admin review/backfill, pre-submit
blocking. Full backend suite: 630/633 passing; the 3 failures are the known
pre-existing UTC-vs-IST flake in `tasks.crop-plan-linkage.spec.ts`.
