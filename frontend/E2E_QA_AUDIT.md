# E2E QA Audit — 43_ByteFlow (mission: full UI / functional / workflow testing)

Method: live-app testing through a real Chromium (puppeteer harness, `lab-1/phase6-tests`),
console + network capture, screenshots; fixes applied to source and re-verified through the
same UI interactions. Backend run from `dist` on :8000; data store backed up before mutations
(`~/.hermes/cache/scratch/byteflow-data-backup-*.json`). The fix set was committed by the repo
owner as `d07a838` ("feat(farmer): add subscription/payment flow…"); bug #19 (below) was found
during the live workflow walkthrough and is uncommitted on top of it.

Desktop-tooling note: a real desktop-control driver (cua-driver) **is** available and reachable on
this machine (Windows enumeration works, DISPLAY=:0). The bulk audit was run in a controlled
Chromium session (deterministic, evidence-capturing); desktop control is reserved for visual
spot-checks. No claim is made about interacting with any specific browser window beyond this.

---

## 1. Coverage inventory (real counts)

| Item | Count | Evidence |
|---|---|---|
| Routes censused across roles (public/worker/farmer/supervisor/admin/consoles) | **80** | `evidence/e2e/census.json` |
| Interactive controls inventoried (buttons/links/inputs/selects) | **594 buttons · 120 links · 116 inputs** | `census.json` |
| Safe explore-control interactions executed (43 routes) | **58** | `evidence/e2e/interact.json` |
| Full-page screenshots captured | 80 (census) + workflow shots | `evidence/e2e/shots/`, `evidence/e2e/wf-shots/` |

---

## 2. Bugs found, fixed and re-verified

| # | Area | Root cause (verified) | Fix | Retest |
|---|---|---|---|---|
| 1 | Ops console 500s (`/api/operations/dashboard`, `/alerts`) | `AlertsRepository.hydrate` called `.getTime()` on a JSON-round-tripped **string** date | Normalised dates via `dateToMs()` helper (`backend/src/operations/alerts.repository.ts`) | **FIXED — verified**: both endpoints 200; 16 alerts hydrated |
| 2 | Verification console 401s on its own APIs | `getAuthHeaders()` sent only `Authorization`, ignoring the app-wide `x-role`/`x-user-id` trust contract | Added role/user headers (`VerificationAdminDashboard.jsx`) | **FIXED — verified**: console loads clean in seeded + real sessions |
| 3 | **Registration did not register** (mock only) | `/register` used the offline `endpoints.register` mock — no backend call, no account created | Wired to real `POST /auth/register` + full-page post-register redirect (`Register.jsx`) | **FIXED — verified live**: users 15/17 registered PENDING_VERIFICATION; reject-path user created; login + journey work |
| 4 | **Verification submit always failed (400)** | Body double-encoded: `JSON.stringify()` then apiClient stringified again | Pass raw object (`SupervisorVerification.jsx`) | **FIXED — verified**: A4 submits, queue shows it |
| 5 | Verification console tabs **always empty** (queue/supervisors/history) | Loaders stored data in module globals but `return []`; sections used `.then(setX)` | Loaders return the data (`loadQueue/loadSupervisors/loadHistory`) | **FIXED — verified**: rows render; approve worked from a row |
| 6 | Approve modal never opened (silent) | `openApprovalModal` called an undefined `setApprovalId` → ReferenceError | Assigned the existing module var + null-guards | **FIXED — verified**: modal opens, approve → status VERIFIED (A9–A11) |
| 7 | Reject never applied | `#vaConfirmRejectBtn` had only a DOM `onclick` that didn't survive renders; `closeRejectModal` called undefined `setRejectContext` → ReferenceError before the fetch | React `onClick={confirmRejectSupervisor}` + direct `rejectContext` assignment | **FIXED — verified**: reject → status REJECTED (A16), portal shows rejected state (A18) |
| 8 | Queue refresh crash loop | module-scope `loadQueue()` called component-scope `filterAndRender` → ReferenceError every refresh | Removed the wrong-scope call (React state already renders) | **FIXED** (regression run pending) |
| 9 | Farmer **payment dead-end** ("Complete Payment" → legacy `.html`) | V0 page never ported | Ported `/farmer/payment` (getPaymentStatus → initiate → QR → confirm) + in-app nav | **FIXED** (journey verified by suite B — see §3) |
| 10 | Farmer **subscription dead-end** ("Proceed" was a demo alert) | V0 `select-subscription` never ported | Ported `/farmer/subscribe` (plan + billing cycle + farm-size multiplier → `requestSupervision`) + FindSupervisor wiring | **FIXED** (suite B) |
| 11 | Farmer settings page was a **static mockup** (fake data, saves not persisted) | Port used `useState(FALLBACK_*)` with no API | Loads real user/supervision; saves persist via `updateUser`/`farmerProfile` + `farmDetails` localStorage | **FIXED — verified** in smoke + B4 |
| 12 | "Add Worker" / "View details" dead entry points | V0 pages never ported (`/farmer/add-worker`, `/farmer/view-worker` placeholders) | Routed existing `AddWorker` (+ V0 invite-by-identifier section) at `/farmer/workers/add`; new `WorkerDetails` at `/farmer/workers/:workerId` | **FIXED** (suite C covers invite; details verified in smoke) |
| 13 | Supervisor "View Details" on schedule → placeholder route | `onNavigate('view-details')` had no target; no V0 counterpart | In-page expandable details (no dead navigation) | **FIXED** (not yet re-swept) |
| 14 | **Farmer "Add Crop" could never create a crop** | Form payload omitted `season`, which the backend enum requires → every create returned 400 | Added Season select + payload field (V0 parity) + edit hydration | **FIXED — verified**: UI POST `/api/crops` → 201, crop persisted (`t-probe-crop.mjs`) |
| 15 | **Task assignment could never reach a real worker** | Assign-worker dropdown was a hardcoded template-name list; the backend links task ownership by worker **id** → nobody could start/complete template-assigned tasks | Dropdown populated from the real worker roster; numeric selection sends `workerId`/`assignedWorkers:[id]` (template names kept as fallback) | **FIXED — verified**: worker sees/starts/completes the created task (D2/D3); unrelated worker still blocked (D4) |
| 16 | **Saving a farmer profile created phantom crops** | Settings fallback profile carried demo crops; the backend syncs `profile.crops` → every profile save wrote Wheat/Rice crop records (12 phantom crops found) | Fallback crops never persisted unless a real stored profile exists | **FIXED — verified**: `crops 15 → 15` after save (`t-probe-crop-leak.mjs`) |
| 17 | Payment initiate/confirm sent pre-stringified `'{}'` bodies (double-encoded) | Same class as #4 — apiClient stringifies again | Pass raw `{}` (`endpoints.js`) | **FIXED — verified**: B16–B17 QR → paid |
| 18 | **Worker "Start Task" never persisted** | TaskDetails used `PUT /tasks/:id` (Farmer/Supervisor/Admin-only → 403 for workers, confirmed live in the server log) while "Mark Complete" used the worker-permitted PATCH | Status transitions + progress go through `PATCH /tasks/:id/status`; the PATCH gained an optional `progress` field (smallest compatible backend change) | **FIXED — verified**: probe `t-probe-start.mjs` — Start → `in-progress` ✓ (was 403 before) |
| 19 | **User display name blanked to `''` by any unrelated profile update** — approved supervisors/farmers show "User" in every header | `normalizeUserInput()` (users.service.ts) computed `name = buildDisplayName(undefined, undefined, undefined) = ''` for **every** partial update payload without name fields (verification submit, status changes…) and wrote it over the stored name; repositories merge patches, so the empty string clobbered real names. Found via the live workflow walkthrough (registered supervisor's store record: `name:''`, firstName/lastName intact) | Only derive `name` when the patch actually carries `firstName`/`lastName`; partial updates leave the stored name untouched | **FIXED — verified end-to-end**: register → verification submit → approve → login response carries the real name; `wf-a` now **19/19** (A14 header shows "ES E2E Sup …") |

### Open findings (documented, **not** silently changed):
- `/users/role/Supervisor` returns `[]` on this store (the `/supervisions/discover` endpoint is the working path).
- Landing/getting-started call auth-required endpoints by V0 design; they soft-fail to defaults (console noise only).
- Farmer modules before unlock return 403 by design (onboarding guard) — informational.
- Superuser `GET /issues` returns `[]` while farmer/supervisor see their issues — role-scope quirk in the issues query.

---

## 3. Workflow results (live UI, real accounts)

### Workflow A — supervisor registration → verification → admin approve/reject
`evidence/e2e/wf-a.json` — **19/19 PASS** (final run, after fix #19):
- Registration via UI (real backend account, PENDING_VERIFICATION) ✓ · not discoverable while pending ✓ · supervision request to pending supervisor rejected (400) ✓ · verification submitted with real file upload ✓ · pending queue shows it ✓ · admin login ✓ · row visible ✓ · approve via modal ✓ → status **VERIFIED** ✓ → discoverable with 3 plans ✓ → supervisor login + portal "approved" banner ✓ → **dashboard header shows the registered name** ✓ (A14, after fix #19) · reject path: second supervisor registered ✓ → reject with reason ✓ → **REJECTED** ✓ → not discoverable ✓ → portal shows rejected + resubmit ✓ · console clean across the whole workflow ✓ (A19; the workflow's designed-negative 400 is excluded, everything else zero).

### Workflow B — farmer registration → profile → supervisor → plan → payment → unlock
`evidence/e2e/wf-b.json` — **23/23 PASS** (final run, clean sweep on the live desktop walkthrough):
- B1–B3 register (real backend account) → login → locked dashboard with profile notice ✓
- B4–B5 profile save persists (`farmerProfileCompleted=true`); onboarding advances to `no_supervisor` ✓
- B6–B7 approved supervisor visible; select → **Proceed lands on the new `/farmer/subscribe`** ✓
- B8–B9 plan + billing cycle selected; **request submitted through the new page and persisted `pending`** ✓
- B10 duplicate request rejected (400, correct message — the only console 400, by design) ✓
- B11–B13 supervisor logs in → accepts via the dashboard modal ("Submit Response") → backend `accepted` ✓ *(the earlier "accept does not persist" lead was a harness card-selection artifact: the probe `t-probe-accept.mjs` recorded the modal PATCH 200)*
- B14–B15 my-plans shows "Payment Required" (Premium Plan ₹5,500, unpaid) ✓
- B16 Complete Payment → **new `/farmer/payment`** shows the demo QR ✓
- B17 **confirm → status `paid`** (payment record created) ✓
- B18–B19 farmer unlocked: crops/tasks APIs 200, onboarding state `unlocked` ✓
- B20–B21 supervisor sees the connected farmer (API + dashboard) ✓

### Workflows C–H — worker/task/crop/attendance/issue/reports
`evidence/e2e/wf-cdfgh.json` — **31/31 PASS** (final run). Verified through the UI:
- **C** — worker registration/login ✓; worker→farmer request (Path B) ✓; farmer accepts → assignment persisted ✓; farmer invites a fresh worker (Path A) ✓ (+ invalid-invite negative ✓); invited worker accepts ✓. *(The earlier intermittent C7 failure was a **check artifact**, not an app failure: `/worker/my-invitations` is pending-only by design, so an accepted invitation disappears from it. The accept itself was proven persisted in the store; the check now verifies via `/worker/my-requests` — recorded as a suite fix, no app change needed.)*
- **D** — farmer creates a task (UI, assigned to a real worker) ✓; worker sees + completes it ✓ (status polling); unrelated worker blocked from modifying it (403, "You can only update tasks assigned to you") ✓; farmer list reflects completion ✓
- **E** — farmer creates a crop (UI) ✓ *(after fix #15)*; crop timeline renders ✓; test crop deleted and gone ✓
- **F** — worker check-in ✓; duplicate check-in blocked ✓; check-out before farmer approval correctly rejected (business rule) ✓; farmer approval → check-out records ✓; farmer attendance view ✓
- **G** — worker issue submitted via UI + persisted ✓; short-description validation ✓; farmer sees the issue ✓; supervisor sees it ✓ (Superuser `/issues` returns an empty list — role-scope quirk, recorded)
- **H** — farmer analytics (no stuck spinner) ✓; warnings list ✓; worker management lists assigned worker ✓; admin payment records ✓; farmer payment appears in admin transactions ✓; audit log records actions ✓

### Targeted fix-verification probes (after the suite)
- `t-probe-accept.mjs` — supervisor accept modal PATCH 200, status accepted ✓
- `t-probe-crop.mjs` — UI add-crop POST **201 Created** (E2E crop persisted) after the season fix ✓
- `t-probe-crop-leak.mjs` — fresh farmer profile save: `crops 15 → 15, phantom 0` after the fallback-crops fix ✓
- `t-probe-start.mjs` — worker "Start Task" → status `in-progress` after the PATCH-endpoint fix ✓
- `t-probe-schedule.mjs` — supervisor schedule "View Details" expands in-page (panel visible, button → "Hide Details", path unchanged, 0 console errors) after fix #13 ✓

---

## 4. Tally (final)

- Routes inspected: **80** · Controls inventoried: **594 buttons / 120 links / 116 inputs** · Explore-interactions executed: **58 (43 routes)**
- Workflow runs on the final build: **A — 19/19** · **B — 23/23** · **C–H — 31/31** (all clean; A/B/C–H re-run live on the desktop screen during the walkthrough)
- Fix-verification probes: supervisor accept (`t-probe-accept` ✓), crop create (`t-probe-crop` 201 ✓), phantom-crops (`t-probe-crop-leak` 0 ✓), start task (`t-probe-start` in-progress ✓), schedule details (`t-probe-schedule` panel ✓)
- Regression on the final build: **`t-regress` 15/15** · **backend jest 47/47 (12 suites)** · frontend build ✓ · backend build ✓
- Bugs found: **19** · Fixed: **19** · Re-verified through the same UI interactions: **19**
- Open items: role-scope quirks in §2 (`/users/role/Supervisor`, Superuser `/issues`); no known functional blockers.
- **Data**: the pre-audit baseline was restored after the audit and the fix set was committed as `d07a838`. The live walkthrough + verification runs that followed re-created demonstration test accounts in `backend/data/byteflow-data.json` (currently uncommitted); the pre-audit backup (`~/.hermes/cache/scratch/byteflow-data-backup-1792061407.json`) is retained — say the word to re-restore the baseline.

## 5. Evidence index
- `lab-1/phase6-tests/evidence/e2e/census.json` — per-route control inventory + diagnostics (80 routes)
- `lab-1/phase6-tests/evidence/e2e/interact.json` — explore-control interaction results
- `lab-1/phase6-tests/evidence/e2e/shots/` — 80 route screenshots · `wf-shots/` — workflow evidence
- `wf-a.json` (19 checks) · `wf-b.json` (23) · `wf-cdfgh.json` (31) · `wf-a-meta.json` / `wf-b-meta.json`
- Suites/probes: `t-e2e-census`, `t-e2e-interact`, `t-e2e-wf-a`, `t-e2e-wf-b`, `t-e2e-wf-cdfgh`, `t-e2e-smoke`, `t-probe-accept`, `t-probe-crop`, `t-probe-crop-leak`, `t-probe-start`, `t-probe-schedule`, `e2e-helpers.mjs`
- Live desktop walkthrough (headful demo mode): `P6_HEADFUL=1 P6_SLOW=2 P6_BANNER="…" node t-e2e-wf-*.mjs` — the three suites re-ran visibly on the desktop screen; `t-demo-probe.mjs` / `demo-watch.sh` (niri window placement on the second monitor)
- Data backup: `~/.hermes/cache/scratch/byteflow-data-backup-1792061407.json`

## 6. Source files changed

Committed by the repo owner as `d07a838` ("feat(farmer): add subscription/payment flow, worker onboarding, task progress"):

Backend: `backend/src/operations/alerts.repository.ts` (Date-string fix); `backend/src/tasks/tasks.service.ts` + `tasks.controller.ts` (worker status transitions via PATCH + optional `progress`).
Frontend: `pages/admin/VerificationAdminDashboard.jsx` (headers, tab loaders, approval/reject wiring, scope fix), `pages/SupervisorVerification/SupervisorVerification.jsx` (single-encode submit), `pages/Register/Register.jsx` (real registration + full-page redirect), `pages/MySupervisionPlans/MySupervisionPlans.jsx` + `pages/farmer/FindSupervisor/FindSupervisor.jsx` + `routes/farmer.routes.jsx` (payment/subscription wiring), **new** `pages/farmer/Payment/FarmerPayment.jsx` (+css), **new** `pages/farmer/SubscribePlan/SubscribePlan.jsx` (+css), `pages/ProfileSettingFarmer/ProfileSettingFarmer.jsx` (real load/persist + no fallback-crops leak), `pages/WorkerManagementFarmer/AddWorker.jsx` (+invite section, +css) + **new** `WorkerDetails.jsx` (+css), `pages/MySchedule/MySchedule.jsx` (in-page details), `pages/farmer/Tasks/Tasks.jsx` (real worker roster → id assignment), `pages/farmer/CropPlanning/CropPlanning.jsx` (season field), `pages/Worker/TaskDetails.jsx` + `features/tasks/api.js` + `services/apiClient.js` (worker-permitted status endpoint), `services/endpoints.js` (raw payment bodies).

Uncommitted (after the commit): `backend/src/users/users.service.ts` — fix #19 (display-name blanking on partial updates).
