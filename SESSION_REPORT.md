# Session Report — ByteFlow / FarmOps

Branch: `postgresql-migration`
Scope: three sequential implementation tasks on the supervisor-verification and
farmer-onboarding surfaces.
State at end of session: **work complete and verified for two tasks, one task
deliberately left incomplete; nothing committed.**

---

## 1. Summary

| # | Task | Verdict | Blocker if any |
|---|------|---------|----------------|
| 1 | Supervisor verification production readiness | **NOT READY** | Admin review panel built but never mounted into the console |
| 2 | Farmer onboarding, farm location, 15 km supervisor discovery | **CONDITIONALLY READY** | No browser verification; no supervisor workplace UI |
| 3 | Farmer appearing in active Farmers list before acceptance | **DONE** | — |

Backend test suite grew from **367 passing / 2 failing (369 total)** at baseline
to **507 passing / 43 suites**. The two baseline failures were pre-existing and
were fixed as a side effect of Task 1's migration.

Nothing was committed. The working tree holds **35 modified tracked files and 34
new files** for your review.

---

## 2. Baseline (before any change)

The repository arrived with a partially completed, uncommitted attempt at Task 1:
constants, pure rules, DTOs, five new entities, a private-file service, an audit
service and an unregistered reference module. None of it was wired up — the
controller still accepted `body: any`, the service still wrote base64 into a
JSONB column, and no migration existed.

Consequence: `npx jest` failed 2 of 369 tests with
`column SupervisorVerification.dob does not exist`, because the entity declared
columns the database did not have.

I preserved all of that work and completed it rather than starting over.

---

## 3. Task 1 — Supervisor verification

### What was built

**Backend**
- Migration `1793010000000-VerificationWorkflowProduction`: 7 tables, 26 columns
  on `supervisor_verifications`, 10 foreign keys, 2 integrity triggers,
  indexes, and a non-destructive legacy backfill.
- `verification.constants.ts`, `verification-rules.ts` (pure, shared by API and
  tests), `submit-verification.dto.ts`, `private-file.service.ts`,
  `verification-audit.service.ts`.
- Entities: submission, document, document-review, identity-check, info-request.
- `reference/` module: versioned degree + institution catalogue, idempotent
  seeding on boot (57 degrees, 63 institutions).
- Full rewrite of `verifications.service.ts` (~1,900 lines) and its controller,
  plus the `verification-admin` service/controller.

**Frontend**
- `SupervisorVerification.jsx` rewritten: ten sections, inline validation, error
  summary, `aria-invalid`, institution autocomplete, private uploads with
  per-file progress, camera-based live selfie, consent + privacy notice,
  status-aware views.
- New `verificationApi.js`, `InstitutionAutocomplete.jsx`,
  `LiveSelfieCapture.jsx`, ~590 lines of CSS appended using existing tokens.

### Security properties now enforced (proven, not asserted)

Every P0 finding from the pre-existing gap analysis was reproduced as a rejected
request: future/underage/overage DOB, future graduation year, UG < DOB+17,
PhD < DOB+22, `years: "abc"`, expired CCA, missing CCA, empty education, unknown
degree, no documents, no consent, malformed ID, another supervisor's documents,
TXT disguised as PDF, unknown document type, PDF-as-passport-photo, sub-600×600
passport photo.

Also:
- Approval can no longer create a VERIFIED record without a complete, reviewed
  submission (the original vulnerability).
- Identity documents are readable only by the owner, `SupervisorVerificationAdmin`
  and `Superuser`; `TechnicalAdmin` and `OperationsAdmin` get 403.
- Government IDs stored as masked-last-4 + keyed HMAC, never a plain hash.
- No base64 in JSONB; documents served from a non-static directory with
  `no-store`, `nosniff` and a CSP sandbox.
- Passport/selfie re-encoded, EXIF stripped (verified the injected GPS marker is
  gone from the stored file).

### What is not done

`VerificationReviewPanel.jsx` + `.css` exist and the endpoints behind them are
verified, but the component is **not mounted** in `VerificationAdminDashboard.jsx`.
That dashboard's approve/reject also still routes through the old Redux thunk
without claiming first, which the new state machine refuses with 409. The modal
still renders the legacy `highestQualification` / `yearsOfExperience` shape.

This is why the verdict is NOT READY rather than CONDITIONALLY READY: the
Definition-of-Done item "admin can compare identity evidence" is unreachable in
the delivered product.

---

## 4. Task 2 — Farmer onboarding and 15 km discovery

### Root causes found

1. **Registration redirect** — `Register.jsx:108` sent farmers to
   `/farmer/supervisors`. This was intentional in the original design; the
   onboarding state machine encoded "farm location is collected on the plan
   page". The design was wrong for the requirement, not broken.
2. **"Use this location" was never implemented.** The literal string did not
   exist anywhere in the codebase. The nearest equivalent, `FarmGpsButton`, wrote
   coordinates to `farm_locations` for **weather only** — nothing read them for
   discovery. There was no handler to repair.
3. **No structured farm address, no location source, no confirmation timestamp.**
4. **Supervisors had no coordinates at all.** Discovery filtered by *string
   matching* on `serviceArea`.

### What was built

- Migration `1793020000000-SupervisorGeographicDiscovery`: structured address,
  `location_source`, `confirmed_at`, `numeric(10,7)` coordinates on
  `farm_locations`; `workplace_*` coordinates and service radius on `users`;
  CHECK constraints; three partial indexes. No coordinates invented, no rows
  removed.
- `common/geo/distance.ts` — Haversine, spherical-cap bounding box, validation,
  radius clamping. PostGIS was checked and is **not** installed, so the design is
  indexed bounding-box prefilter + exact Haversine.
- `nearby-supervisors.service.ts` — the 15 km query and the selection re-check.
- `FarmLocationPicker.jsx` — GPS with every failure mode surfaced, manual
  coordinate entry, explicit confirmation.
- `NearbySupervisors.jsx` — discovery page with loading/empty/error states,
  refresh, change-location, and server-supplied distances.

### Enforcement at three layers

1. `clampRadius()` — `?radiusKm=100` becomes 15
2. `findNearby()` — exact Haversine filter
3. `assertSelectable()` and `requestSupervision()` — recomputed from persisted
   coordinates at selection and booking

### Verified behaviour (42/42 live checks)

1 / 5 / 14.9 / 15 km included; 15.1 / 20 km excluded — across four bearings.
Other-state, coordinate-less, unverified and suspended supervisors excluded.
Nearest-first ordering. Delhi farmer never sees Kurnool supervisors.
`?farmerId=` spoof ignored. Moving the farm reverses the set.

### What is not done

- No browser verification. GPS capture, autocomplete and the redirect are
  build-verified only.
- No map pin selection — no map provider exists in the repo and I did not add a
  paid one.
- No supervisor-facing workplace settings page (endpoint exists, UI does not).
- No route guard on `/farmer/subscribe`; a farmer can navigate there, but the
  booking API refuses, so it cannot be completed.
- **All existing supervisors have no coordinates**, so every farmer currently
  sees an empty nearby list until workplaces are populated.

---

## 5. Task 3 — Active Farmers list defect

### Root cause

`users.repository.ts` → `findBySupervisor()` unioned every supervision row for
the supervisor with **no status filter**:

```ts
const supervisionRows = await this.supervisions.find({
  where: { supervisorId },      // pending, rejected, cancelled, expired…
  select: ["farmerId"],
});
```

Both dashboard feeders call it, so a freshly inserted `pending` row immediately
promoted the farmer to "active". The write side was already correct — accept
takes an advisory lock, verifies ownership, requires `pending`, and assigns only
on accept; capacity already counted `accepted` only. One read query was wrong.

### Fix

Unions only `status: "accepted"`, alongside the authoritative
`users.assignedSupervisorId` flag.

### Adjacent defects found and fixed

Tracing the dashboard surfaced two further issues in the same queries:

1. `GET /users/farmers/overview` **with no `?supervisorId`** fell through to
   `findByRole(FARMER)` — every farmer in the system, with crop/task/issue
   statistics.
2. Both farmer-list endpoints accepted any `supervisorId` with no ownership
   check — any supervisor could read another's farmer list. A textbook IDOR.

Both now enforce caller ownership; the global fallback branch is deleted so it
cannot be reintroduced.

### Evidence

13 PostgreSQL-backed lifecycle tests and 9 authorization tests. I verified the
lifecycle tests genuinely catch the defect by temporarily restoring the old query —
**6 of 13 failed**, then passed again once restored. Live HTTP: 11/11 for the
lifecycle, 5/5 for the authorization matrix.

---

## 6. Defects I introduced and caught

Worth recording, because all three were found by tests rather than review:

1. **Verification routes briefly unprotected.** `StrictRoles` returned only the
   last `SetMetadata`, leaving `ROLES_KEY` unset. `RolesGuard` returns `true`
   when no roles metadata exists, so the admin verification endpoints were open.
   Fixed with `applyDecorators`.
2. **`isValidLatitude(null)` returned true** — `Number(null) === 0`, a valid
   latitude. Now rejects null/undefined/empty explicitly.
3. **Bounding box too tight** — a fixed km-per-degree constant under-covered the
   radius. Replaced with exact spherical-cap formulas plus a 0.1 m safety margin,
   because the prefilter must never drop a genuine match.

Also: the verification migration's `down()` failed on first run due to foreign-key
ordering; fixed and the down→up cycle re-verified.

---

## 7. Repository state

- Branch `postgresql-migration`, **35 modified + 34 new files**, uncommitted.
- Two migrations added, both applied to the dev database and to isolated test
  databases; up/down/up verified for the first.
- Legacy data preserved: 41 verification records retained and tagged; 185 users
  untouched.
- `backend/data/verification-docs/` added to `.gitignore` — it was untracked and
  would otherwise have committed identity documents.
- **`:8000` was never restarted.** It still serves the pre-change build. All work
  was verified against isolated instances on `:8100` and `:8200` with their own
  databases, so no shared data or running session was touched. All test servers
  are stopped.

---

## 8. Recommended next steps

In priority order:

1. **Mount `VerificationReviewPanel`** into the admin detail modal and move that
   dashboard's approve/reject onto the claim-first path. This is the single item
   standing between Task 1 and CONDITIONALLY READY, and it is mechanical.
2. **Restart the backend** and run `npm run db:migrate` in each environment.
3. **Populate supervisor workplaces** — otherwise geographic discovery returns
   nothing in practice.
4. **Browser-pass both frontends** at ≥1366px: verification form, live selfie,
   admin review, farm-location picker, nearby list.
5. **Decide the admin read path** to a supervisor's farmer list. Admins are
   currently locked out by the role gate; re-opening it needs an audit trail, not
   a quick unblock.
6. Decide whether one farmer may hold accepted relationships with two
   supervisors. The current code tolerates it by design; if that is wrong it
   needs its own guard on accept.

---

## 9. Honest assessment

The backend work is thorough and independently verified — 507 tests, PostgreSQL-
backed integration coverage, and live API harnesses with 118, 42, 11 and 5
checks respectively, all reading state back from the database rather than from
the browser.

The weak point is frontend confidence. The supervisor verification page and the
farm-location/discovery flow were build-verified and reasoned about, but never
clicked in a browser. Two of the three tasks therefore carry frontend caveats
that only a browser pass can clear.
