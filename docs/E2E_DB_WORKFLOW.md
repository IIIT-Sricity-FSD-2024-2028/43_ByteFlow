# End-to-End Workflow — Database-Backed UI Run

One continuous scenario, driven through the real browser UI against the running
application and the real PostgreSQL database. No API substitution, no direct
inserts. Run ID: **`mvlf9f1z`**.

- Evidence: `lab-1/phase6-tests/evidence/phase7/` (the `lab-1/` directory is
  gitignored local test workspace, so the harness and screenshots are not
  committed; the results are summarized here)
- Machine-readable results: `lab-1/phase6-tests/evidence/phase7/results.json`
- Harness: `lab-1/phase6-tests/t-phase7-db-e2e.mjs`
- Read-only verifier: `lab-1/phase6-tests/t-phase7-shared-verify.mjs`

## Accounts created through the UI

| Role | Name | Email | ID |
|---|---|---|---|
| Supervisor | E2E Supervisor mvlf9f1z | `e2e.sup.mvlf9f1z@byteflow.test` | 76 |
| Farmer | E2E Farmer mvlf9f1z | `e2e.farmer.mvlf9f1z@byteflow.test` | 77 |
| Worker 1 | E2E Worker 1 mvlf9f1z | `e2e.worker1.mvlf9f1z@byteflow.test` | 78 |
| Worker 2 | E2E Worker 2 mvlf9f1z | `e2e.worker2.mvlf9f1z@byteflow.test` | 79 |
| Worker 3 | E2E Worker 3 mvlf9f1z | `e2e.worker3.mvlf9f1z@byteflow.test` | 80 |

Passwords are the shared E2E password (`E2ePass123`), created by the harness.
They are disposable test accounts, not the seeded demo accounts.

## Scenario (all passed)

| Stage | Actions in the UI | Result |
|---|---|---|
| 1a | Supervisor registers | passed |
| 1b | Supervisor submits verification documents | passed |
| 1c | Verification admin logs in, opens Supervisors, approves | passed |
| 1d | Farmer registers and completes the farm profile | passed |
| 1e | Farmer selects the approved supervisor + Standard plan, submits request | passed |
| 1f | Supervisor accepts the supervision request | passed |
| 1g | Farmer uploads subscription payment proof (UTR) | passed |
| 1h | Supervisor confirms the payment proof | passed |
| 1i | Farmer sees onboarding unlocked | passed |
| 2 | Farmer creates 3 crops (Wheat 5 ac, Rice 3.5 ac, Tomato 1.5 ac) | passed |
| 3 | 3 workers register, send join requests; farmer accepts all 3 | passed |
| 4a | Farmer creates 1 task per worker (3 tasks) | passed |
| 4b | Farmer saves the attendance geofence | passed |
| 4c | 3 simulated workdays (2026-10-20..22): each worker checks in, farmer approves; checks out, farmer approves | passed — 18 UI actions, 9 attendance rows |
| 5 | Farmer calculates wages (₹500/day × 3 days = ₹1,500/worker), creates and confirms 3 cash payments | passed — 3 paid `worker_payments` |
| 6 | Supervisor submits an inspection (score 88%, findings, 2 photos) | passed — 2 uploads |
| 6b | Farmer opens the inspection report and sees both photos | passed |
| 7 | Farmer revisits crops, tasks, workers, attendance, inspections after re-login | passed — 3 / 3 / 3 / 3 approved / 1 |

Database rows for the run:

```text
crops            3
tasks            3   (+3 task_workers)
attendance       9   (18 check-in/check-out actions, all approved)
worker_payments  3   (paid, ₹1,500 each; ₹4,500 total)
supervisions     1   (accepted)
inspections      1   (score 88, completed, 2 attachments)
payments         1   (Standard Plan, ₹2,500, paid — subscription)
```

## Persistence and sharing checks (`t-phase7-shared-verify.mjs`)

Run **after a backend restart** and again against a **second API instance on
port 8100 using the same database**:

| Check | 8099 (restarted) | 8100 (second instance) |
|---|---|---|
| Farmer login | pass | pass |
| Crops visible after login and after reload | pass | pass |
| Tasks visible | pass | pass |
| Workers visible | pass | pass |
| Inspection 88% + 2 evidence photos | pass | pass |
| 3 approved attendance rows for 2026-10-22 | pass | pass |
| Worker 1 sees the ₹1,500 paid wage + period | pass | pass |
| Unrelated farmer cannot see this run's tasks | pass | pass |
| Unrelated farmer cannot see this run's inspection | pass | pass |
| Worker denied the verification console | pass | pass |
| **Total** | **15/15** | **15/15** |

The two instances share one PostgreSQL database; the same records were read
from both. The records survived a full backend process restart. No browser
`localStorage` business record was involved: crops, tasks, workers, attendance,
wages and inspections are loaded from the API on every page load.

## No silent fallback

With PostgreSQL stopped, a real login request returned:

```json
{"success":false,"data":null,"message":"Internal server error"}
HTTP 500
```

No stale JSON data was served. The backend stayed alive, and after PostgreSQL
was started again the same login returned `HTTP 201` and the account data.
The legacy JSON file is never read by the running application.

## Reproduce

```bash
# 1. Database (port 55432) + schema + imported data
bash backend/scripts/pg-local.sh init
cd backend && npm run db:migrate && npm run db:import -- --file data/byteflow-data.json --confirm

# 2. Build the test-date UI (only this build exposes the simulated-date bar)
cd ../frontend && VITE_ALLOW_TEST_DATE=true npm run build

# 3. Run the API with the test clock enabled and a raised rate limit
cd ../backend
PORT=8099 ALLOW_TEST_DATE=true RATE_LIMIT_MAX=5000 node dist/main

# 4. Run the connected workflow (new run every time)
cd ../lab-1/phase6-tests
P7_BASE=http://localhost:8099 node t-phase7-db-e2e.mjs

# 5. Re-run the read-only persistence checks (optionally after restarting the
#    backend, or against a second instance on another port)
P7_BASE=http://localhost:8099 node t-phase7-shared-verify.mjs
```

## Notes / limitations

- The simulated work-date header is **disabled by default**
  (`ALLOW_TEST_DATE=false`), and the frontend only renders the bar when built
  with `VITE_ALLOW_TEST_DATE=true`. Production builds omit it.
- The geofence check uses the browser's geolocation under test; this verifies
  the application's distance/gate logic, not physical GPS integrity.
- Payment confirmation records a real `worker_payments` state change but moves
  no real money; cash is the recorded method.
- Uploaded evidence stays under `backend/uploads/`; on multiple hosts that
  directory must be shared (see `docs/DATABASE_TEAM_SETUP.md`).
- The E2E harness creates new disposable accounts on every run (`RUN` suffix).
  It does not delete them; this preserves auditability.
