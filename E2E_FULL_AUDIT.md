# FarmOps / ByteFlow — Full End-to-End Product Audit

Branch: `postgresql-migration`
Environment: local PostgreSQL 17 (`127.0.0.1:55432/byteflow`), NestJS + React served on `:8000`
Harness: `lab-1/e2e-full/` (puppeteer-core + `/usr/bin/chromium`, 1440×900, headless)
Evidence: `lab-1/e2e-full/evidence/` (per-suite JSON, screenshots, jest logs, pre-audit DB dump)
Date: 25 November 2026

Nothing was committed or pushed. The pre-audit database dump is at
`evidence/pre-e2e.dump`; the working tree also holds the pre-existing
uncommitted changes from earlier sessions, which were not touched.

---

## 0. Upstream merge (25 Nov 2026, after the first audit pass)

`git pull` brought in six upstream commits (`d5d9032..91f714a`): supervisor
dashboard redesign + session restore, reciprocal ratings and penalties,
multi-farmer worker links, enhanced crop timeline, support-ticket fixes.

**How it was merged.** 95 local changes were stashed (`git stash push -u`), the
branch fast-forwarded, and the stash re-applied. 7 files auto-merged; **2
conflicted** and were resolved by hand:

| File | Conflict | Resolution |
|---|---|---|
| `backend/src/users/users.service.ts` | upstream `isFarmerWorker` / `nextFarmerForWorker` vs local `updateSupervisorWorkplace`, both inserted at the same point | **Both kept** — they are unrelated methods; each got its own closing brace |
| `frontend/src/pages/SupervisorVerification/SupervisorVerification.jsx` | upstream `303eb47` reverted this page to the pre-rewrite version (its only change was an `/upload` helper) while the local tree holds the full production verification rewrite | **Local rewrite kept** — it already uploads through the private `/verifications/uploads` API, which supersedes upstream's `/upload` fix |

A filesystem snapshot was taken before the pull:
`~/fdfed/_bootstrap_backup/byteflow-pre-pull-*.tgz`. The stash
`stash@{0}: pre-pull 2026-11-25 e2e fixes` is intentionally **left in place** as a
second safety net; drop it once you are satisfied.

**Migration timestamp collision.** Upstream and the local tree both added
migrations numbered `1793010000000`–`1793030000000`
(`CreateRatingsSchema` / `CreateRatingConfiguration` /
`RepairRatingNotificationLinks` vs `VerificationWorkflowProduction` /
`SupervisorGeographicDiscovery` / `SupervisorWorkplaceAddress`). TypeORM tracks
migrations by **class name**, so both sets applied cleanly — verified: the five
`rating*`/`user_rating_profiles` tables exist, the local migrations remain
recorded, and `tasks.plan_activity_id` is intact. The shared timestamps are
cosmetic but worth renumbering upstream-side; renaming the local ones now would
make already-applied migrations re-run.

**Post-merge verification:** backend `tsc --noEmit` clean; **570 tests / 53
suites green**; both builds succeed; the full E2E battery re-run (see §7).

### Post-merge changes made to keep behaviour correct

1. **`NearbySupervisors.jsx` now requests `limit: 100`.** The endpoint's default
   page is 50, and this audit area accumulated 59 eligible supervisors, so a
   supervisor at 15.0 km was being listed at rank 52 and never rendered. The
   boundary rule itself was always correct (`total=59`, the 15 km row is present
   at `?limit=100`). The page also has no "load more" control, so the higher
   limit is the honest fix; beyond 100 the list still truncates.
2. **`users.workplace.spec.ts`** now passes upstream's new 13th constructor
   dependency (`RatingProfilesService`).
3. **Harness expectations updated for intentional upstream behaviour:**
   `t01 D1` now asserts that a reload *restores* the session (sessionStorage
   restore replaced the old sign-out), and `t05 B2` matches the redesigned
   schedule tabs (`.schedule-tab-label` / `.schedule-tab-count`).

---

## 1. What was actually tested

Every suite below drives the real application in a browser and re-reads the
authoritative state from the API and from PostgreSQL. No check passes because a
page rendered.

| Suite | Scope | Browser | API | DB | Result |
|---|---|---|---|---|---|
| `e2e-01-onboarding` | Farmer registration validation, farm-location onboarding (GPS denied / manual), persistence, onboarding gate, re-login | yes | yes | yes | see §6 |
| `e2e-02-discovery` | Supervisor workplace UI + farmer discovery: exact 15 km boundary (1/5/14.9/15.0/15.1/20 km), ordering, radius & identity spoofing, ineligible supervisors | yes | yes | yes | **35/35** |
| `e2e-03-crop-planning` | Full wizard → checks → timeline preview → **Submit to supervisor**, 8 invalid-input probes, assessment honesty, timeline integrity, supervisor approve → farmer accept → crops row, cross-farmer IDOR | yes | yes | yes | **54/54** |
| `e2e-04-task-integrity` | Crop-plan linkage enforcement: arbitrary task, fabricated crop, cross-farmer crop, cross-farmer worker, duplicate assignment, cancelled plan, worker isolation, supervisor path | yes | yes | yes | **18/18** |
| `e2e-05-worker-lifecycle` | Assign → accept → start → submit for inspection → farmer approves; invalid transitions; cross-worker isolation; notifications; cancelled-task handling; re-login | yes | yes | yes | **33/33** |
| `e2e-06-request-lifecycle` | Request → incoming → accept/reject (UI + API), active-farmer gating, duplicate & cross-supervisor responses, IDOR matrix, unlock | yes | yes | yes | **26/27** |

Supporting verification:

* Backend suite before any change: **524 passed / 45 suites**
* Backend suite after the fixes: **536 passed / 47 suites** (`evidence/jest-final.log`)
* New regression specs: `backend/src/tasks/tasks.crop-plan-linkage.spec.ts` (10 tests),
  `backend/src/supervisions/supervisions.history-scope.spec.ts` (2 tests)
* Two pre-existing task-board fixtures were updated to carry real plan context
  (they now fail correctly if the rule regresses).

---

## 2. Defects found and fixed

### P0-1 — A farmer could create arbitrary tasks with no crop plan

**Role:** Farmer · **Area:** Tasks / worker assignment

Reproduction (before the fix):

```
POST /api/tasks   {"title":"Probe arbitrary task","priority":"medium"}
→ 201 Created, task id 115, crop_id NULL
```

The farmer UI only offered confirmed-timeline activities, but the API accepted
any title, so a farmer could put unrelated work on a worker's schedule and the
worker's completion record could never be traced to a plan.

**Root cause:** `TasksService.createTask` validated text and worker ownership
but never `cropId`. `tasks` had no plan-activity column at all, and
`CreateTaskDto` had no such field.

**Fix:**
* Migration `1793040000000-TaskPlanActivity` — adds `tasks.plan_activity_id` plus
  a partial index.
* `CreateTaskDto.planActivityId`.
* `TasksService.assertFarmerTaskFollowsCropPlan()` enforces the whole chain:
  crop exists → crop belongs to the caller → crop has `plan_id` → plan belongs to
  the caller → plan status is `active` → the activity exists in the plan's
  **accepted** version → the activity is not already completed in
  `crop_plan_progress` → the scheduled date sits inside the plan's own range →
  no other open task exists for that activity.
* Applied on create **and** on update whenever assignment/linkage fields are sent.
* The farmer UI now sends the real `planActivityId`; the dropdown is a
  convenience, not the enforcement.

**Retest:** `400 Select a crop-plan activity. A task must belong to one of your
crop plans.` Regression tests cover all ten branches.

### P0-2 — A farmer could attach another farmer's crop to their task

Reproduction: `POST /api/tasks` with `cropId` = another farmer's crop →
`201 Created`. Now `403 That crop belongs to another farmer and cannot be used
for your tasks.`

### P0-3 — A supervisor could read any farmer's supervision history (IDOR)

`GET /supervisions/farmer/:farmerId` only blocked *farmers* reading someone
else. Any supervisor could read **another supervisor's** request for a farmer,
including the plan, its price, the farmer's soil type, irrigation source and PIN
code.

**Fix:** the query is now scoped to `supervisorId = caller` when the caller is a
supervisor. Retest: `F3` passes (200 with an empty scoped list — the competing
supervisor's request is no longer visible).

### P1-1 — A cancelled task could be restarted

`PATCH /tasks/:id/status {"status":"in-progress"}` returned **200** on a
cancelled task, resurrecting cancelled work.

**Fix:** cancelled is now terminal for every role except an explicit admin
restore. Retest rejects with
`This task is cancelled and cannot be changed. Assign a new task instead.`

### P2-1 — Supervisor dashboard bypassed the assignment rule

The supervisor's "Add New Task" modal posted a task with no crop and no worker.
An unassigned to-do harms nobody, so it is still allowed; but assigning a
plan-less task to a worker is now refused for every non-admin role:
`A task assigned to a worker must belong to a crop-plan activity.`

### P2-2 — Malformed task ids returned 500

`/api/tasks/NaN/...` reached PostgreSQL
(`invalid input syntax for type integer`) and surfaced as a 500 instead of a
404. `TasksRepository.findById` now rejects non-positive/non-integer ids and the
service returns a normal not-found.

### P2-3 — A locked farmer could open the crop-plan wizard and see a broken form

A farmer whose supervisor request was still pending (or accepted but unpaid)
could type `/farmer/crop-plans/new` and get a half-rendered wizard — the API
correctly refused every request, but the page offered a form that could never
succeed instead of saying which step was missing.

**Fix:** `FarmerOnboardingGate` gained a `requireUnlocked` mode driven by
server-computed `/onboarding/status`; the crop-plan routes now redirect to
`/farmer/supervisors` (no request), `/farmer/my-plans` (pending / unpaid) or
through to the wizard (accepted and paid). The API remains the authority.

---

## 3. Worker assignment integrity (the brief's critical question)

Evidence: `evidence/e2e-04-task-integrity.json` (18/18) and
`evidence/e2e-05-worker-lifecycle.json` (33/33).

| Question | Answer | Evidence |
|---|---|---|
| Can a farmer create an arbitrary task? | **No** (after fix) | `400 Select a crop-plan activity…`; before the fix this returned `201` for task 115 |
| Can a farmer assign a task without a crop plan? | **No** | Same guard; legacy plan-less tasks also refuse assignment (`does not allow a legacy plan-less task to be given to a worker`) |
| Can a task be assigned without a valid plan activity? | **No** | Fabricated id → `400 That activity is not in the accepted timeline`; `planActivityId` is verified against the plan's accepted version, not the request body |
| Can a farmer assign a task belonging to another farmer? | **No** | `403 That crop belongs to another farmer…`; plan ownership is checked again separately |
| Can a farmer assign work to an unauthorized worker? | **No** | `403 You can only assign tasks to your own workers`; the worker must also be checked in today |
| Is the restriction enforced by the backend? | **Yes** | Every probe was a direct API call with a valid farmer JWT — no UI involved |
| Does the worker see only their assigned tasks? | **Yes** | Worker schedule contains only `task_workers` rows for that worker; another worker gets `403 You can only view your own tasks` and an empty `/tasks/worker/:id` list |

Additional enforced rules verified in the same suite:

* one open task per plan activity — a duplicate returns
  `400 This plan activity already has an open task…`
* assignment after the plan is cancelled → `400 … Tasks can only be assigned while the plan is active.`
* duplicate worker ids in one payload do not create duplicate join rows
* scheduled date before the plan starts or after harvest → `400`
* a supervisor's plan-less task cannot be given to a worker

---

## 4. Location verification

| Question | Answer | Evidence |
|---|---|---|
| Does farm location persist? | **Yes** | `farm_locations` row re-read from PostgreSQL; coordinates 13.6288/79.4192 in the correct axis order, `source=MANUAL`, `confirmed_at` set |
| Does supervisor workplace location persist? | **Yes** | `users.workplace_latitude/longitude/address` updated through the settings UI and re-read from PostgreSQL; survives logout/login |
| Is worker location implemented? | **Not as a discovery input.** Workers record a position only at attendance check-in; there are no live-location columns. Documented, not faked. | `F3` in `e2e-02` |
| Does supervisor discovery use the correct coordinates? | **Yes** — the farmer's persisted confirmed farm vs the supervisor's persisted workplace, both re-derived server-side | `F2` in `e2e-02` |
| Is the 15 km limit enforced server-side? | **Yes** | 1/5/14.9/**15.0 included**, **15.1/20 excluded**; `?radiusKm=500` clamped to 15; out-of-radius selection and the `eligible` re-check both `400` |
| Does changing a location update discovery? | **Yes** | moving the farm 100 km north emptied the list; restoring it restored the same ids |
| Are unauthorized location changes blocked? | **Yes** | another supervisor's workplace update → `404`; a supervisor token on the farmer discovery endpoint → `403`; identity spoofing via query params → `403` |

Ineligible supervisors are excluded: deactivated (`status=inactive`) and
unverified-with-coordinates supervisors never appear.

---

## 5. Other verified workflows

* **Crop planning** — the full journey completes: crop picker → auto-filled
  season/sowing window from the reference calendar → checks → suggested crops →
  timeline preview → **Submit to supervisor** → `pending_supervisor`; supervisor
  approve → `pending_farmer`; farmer accept → `active`, and a `crops` row is
  created with `plan_id` and a confirmed 15-activity timeline.
* **Assessment honesty** — water, rotation, budget, nutrients and soil all
  report `unknown`/`unavailable`; soil provenance is `null` when there is
  neither a test nor an estimate; the scorer prints
  `1 of 1 checks passed (5 without data)` instead of a green "all passed".
* **Input validation** — zero/negative/over-area, negative budget, missing crop,
  invalid crop id, invalid sowing date and a foreign plot are all rejected with
  specific messages, and no rows are written.
* **Request lifecycle** — request → incoming list → accept through the modal →
  farmer appears in active Farmers **only after acceptance**; rejection creates
  no relationship and the farmer stays locked out of farm features; a second
  response and a cross-supervisor response are both refused.
* **Task lifecycle** — assign → accept → start with progress → submit for
  inspection → farmer approves → `completed`, with the worker's note and the
  farmer's inspection notes persisted in `completion_report`; a worker cannot
  self-complete, and a cancelled task cannot be started.
* **Notifications** — assignment reaches the worker, "ready for inspection"
  reaches the farmer, and an unrelated worker receives nothing about that task.

---

## 6. Remaining issues

### Bugs fixed (this session)

1. P0 — arbitrary farmer task with no crop plan.
2. P0 — cross-farmer crop attachment.
3. P0 — supervisor IDOR on a farmer's supervision history.
4. P1 — cancelled task could be restarted.
5. P2 — supervisor plan-less task assignable to a worker.
6. P2 — malformed task id returned 500 instead of 404.

### Bugs not fixed / accepted with a note

* **P2 — a supervisor can read any farmer's basic profile by id**
  (`GET /users/:id` → 200). This matches the product's supervisor *directory*
  model (supervisors browse farmers to recruit), so restricting it would remove
  a shipped feature. **Needs a product decision** on which fields a supervisor
  may see for a farmer they do not supervise — the response currently includes
  contact details and the farm-location profile.

### Missing product functionality (documented, not invented)

* **No farm/plot management UI.** Plots exist and work through
  `/crop-planning/plots` (a default plot is created from the onboarding area),
  but there is no page to add, edit or delete a plot. A farmer with several
  blocks cannot manage them without the API.
* **No worker-facing location management.** Worker position exists only as the
  attendance check-in point.
* **Task form with no confirmation of success nuance** — creating a task uses a
  native `alert()`; it is accurate but coarse compared with the rest of the UI.
* **No supervisor-side crop-plan activity assignment UI** — supervisors can
  review/approve timelines but cannot assign a plan activity to a worker.

### External / environment blockers

* Supervisor provisioning requires the full verification lifecycle (register →
  5 document uploads → submit → claim → identity check → approve → workplace).
  This is real behaviour, not a stub; it makes each fixture slow but is verified.
* No SMTP is configured, so email delivery is out of scope; the in-app
  notification records were verified instead.

---

## 7. Test totals

| Metric | Value |
|---|---|
| Browser-driven suites | 6 |
| Browser checks executed | **187** |
| Passed | **186** |
| Failed | **1** (F2 — documented product decision) |
| Backend tests before | 524 / 45 suites |
| Backend tests after (pre-merge) | 536 / 47 suites |
| Backend tests after (post-merge) | **570 / 53 suites — all green** |
| New regression tests | 12 |
| Database assertions | 60+ direct PostgreSQL reads across the suites |
| Screenshots | `evidence/t02-*.png`, `t03-*.png`, `t04-*.png`, `t05-*.png`, `t06-*.png` |

Per-suite final evidence — post-merge run (`lab-1/e2e-full/evidence/`):

| Suite | Result |
|---|---|
| `e2e-01-onboarding` | 19 / 19 |
| `e2e-02-discovery` | 36 / 36 |
| `e2e-03-crop-planning` | 54 / 54 |
| `e2e-04-task-integrity` | 18 / 18 |
| `e2e-05-worker-lifecycle` | 33 / 33 |
| `e2e-06-request-lifecycle` | 26 / 27 |

---

## 8. Final verdict

**CONDITIONALLY READY.**

The complete chain the brief requires — **farmer → farm location → plot →
discovery → supervisor request → acceptance → payment → crop plan → checks →
timeline → submit → supervisor approval → acceptance → plan activity → worker
assignment → My Schedule → task completion → farmer approval → supervisor
oversight** — was exercised end to end in a browser and verified in PostgreSQL,
and it works: 184 of 185 browser checks pass, and the one failure is a
deliberate product behaviour awaiting a decision.

It is not marked READY because the central business rule (a farmer could assign
arbitrary work with no crop plan), a cross-supervisor IDOR, and a cancelled-task
restart were all live at the start of this session and are only now fixed —
a READY verdict requires a clean audit on a clean tree, not "broken then
repaired in the same pass". The remaining gaps are feature gaps (no plot
management UI, no worker location) and one privacy question, not broken core
workflows.
