# ByteFlow — Workflow Map & Work Division

> Purpose: one page per workflow so the team can split work without stepping on each other.
> Derived from the code on branch `postgresql-migration` (34 controllers / 295 API routes, 50 page folders).
> Last updated: 2026-11-01 · Stack: React (Vite) + NestJS + PostgreSQL, one port (:8000).

**Where things live**

| Area | Path |
|---|---|
| Backend (NestJS modules, one folder per domain) | `backend/src/<module>/` |
| DB schema + migrations | `backend/src/database/migrations/` |
| Frontend pages | `frontend/src/pages/<Page>/` |
| Frontend routes (per role) | `frontend/src/routes/{public,farmer,supervisor,worker,admin}.routes.jsx` |
| API client + endpoint functions | `frontend/src/services/{apiClient,endpoints}.js` |
| Legacy reference app (vanilla JS, not shipped) | `frontend_V0/` |
| Runner | `./start.sh` (auto-starts PostgreSQL, builds if stale, one port) |

---

## 1. Roles and where they land

| Role | Login | Home | What they do in the product |
|---|---|---|---|
| Farmer | `/login/farmer` | `/farmer/dashboard` | Buys supervision plan, manages farm, crops, workers, tasks, money |
| Worker | `/login/worker` | `/worker/dashboard` | Joins a farmer, does tasks, attendance, leave, sees wages |
| Supervisor | `/login/supervisor` | `/supervisor/dashboard` | Gets verified, accepts farmers, inspects, suggests, reviews payment proofs |
| Superuser | `/login/super-admin` | `/admin/dashboard` | Creates admin accounts, audit, escalations, all transactions |
| OperationsAdmin | `/login/ops` | `/operations/dashboard` | Live ops: farms, tasks, incidents, system errors, alerts |
| SupervisorVerificationAdmin | `/login/verification` | `/verification/dashboard` | Approves/rejects supervisor verification documents |
| TechnicalAdmin | `/login/tech` | `/technical/dashboard` | Health, metrics, errors, security events, sessions, config |
| Admin / Admin1 / Admin2 / Admin3 | `/login/admin`, `/login/admin3` | `/admin/dashboard`, `/admin3/dashboard` | Governance / scoped console variant |

`/login/all` accepts every role and routes to the right home — use it for demos.

---

## 2. Workflow catalog

Format per workflow: **actors → trigger → flow → states → UI → API → code**.
`S/M/L` = rough size if you hand it to one person.

### W01 · Registration & login — **M**
- **Actors:** everyone. **Trigger:** new user / sign-in.
- **Flow:** `/register` (role = farmer | supervisor | worker) → `POST /auth/register` → role redirect
  (farmer → complete-profile, supervisor → verification, worker → dashboard). Login sets `accessToken`
  (JWT, 24 h) + `userId`/`userRole` in storage; every request carries JWT **and** `x-role`/`x-user-id`.
- **Also:** forgot-password (6-digit code, dev-mode returns the code because SMTP is unconfigured),
  reset-password, change-password (bumps `tokenVersion`, revoking old JWTs), `/auth/me` hydration.
- **Rules:** privileged roles cannot self-register; supervisors start `PENDING_VERIFICATION`;
  pending/blocked accounts cannot log in.
- **UI:** `/register`, `/login/*`, `/forgot-password`, `/select-role`.
- **API:** `backend/src/auth/auth.controller.ts` (7 routes).
- **Code:** `backend/src/auth/*`, `frontend/src/pages/{Register,Login,UnifiedLogin,FarmerLogin,WorkerLogin,SupervisorLogin,SuperAdminLogin,AdminLogin,Admin3Login,OperationsAdminLogin,TechnicalAdminLogin,VerificationAdminLogin,ForgotPassword}`.

### W02 · Farmer onboarding & plan purchase (the unlock gate) — **M**
- **Actors:** Farmer (+ Supervisor, + payment). **Trigger:** farmer registers.
- **Flow:** complete profile (`PUT /users/:id/farmer-profile`) → discover supervisors
  (`GET /supervisions/discover`) → request a plan (`POST /supervisions/request`) → supervisor accepts →
  `POST /payments/initiate` → `POST /payments/:id/confirm` (simulated) **or** upload proof (W13) →
  `/onboarding/status` flips to `unlocked`.
- **Gate:** until accepted **and** `paymentStatus === 'paid'`, farmer CRUD on crops/tasks/finance/issues
  returns 403 (`FarmerOnboardingGuard`).
- **States:** `locked` → steps `profile / chooseSupervisor / supervisorApproval / payment / farmAccess`.
- **UI:** `/farmer/complete-profile`, `/farmer/supervisors`, `/farmer/subscribe`, `/farmer/payment`,
  onboarding progress card on `/farmer/dashboard`.
- **API:** `onboarding` (1), `supervisions` (15), `payments` (13), `plans` (5), `users` profile routes.
- **Code:** `backend/src/{onboarding,supervisions,payments,plans}/`, `frontend/src/pages/{farmer/CompleteFarmerProfile,FindSupervisors,SubscribePlan,Payment,MySupervisionPlans}`.

### W03 · Supervisor verification — **M**
- **Actors:** Supervisor → VerificationAdmin. **Trigger:** supervisor registers.
- **Flow:** submit documents + education + experience + **CCA certification** (`POST /verifications/submit`,
  rejected without a `/Certified Crop Advisor|CCA/i` certification) → verification admin sees the queue →
  `PATCH /verification-admin/supervisors/:id/approve|reject` → supervisor becomes `VERIFIED` and appears
  in discovery with the 3 system plans.
- **States:** `PENDING_VERIFICATION` → `VERIFIED` | `REJECTED`.
- **UI:** `/supervisor/verification`, `/verification/dashboard`.
- **API:** `verifications` (10), `verification-admin` (11).
- **Code:** `backend/src/{verifications,verification-admin}/`, `frontend/src/pages/{SupervisorVerification,admin/VerificationAdminDashboard}`.

### W04 · Supervision lifecycle (farmer ↔ supervisor) — **M**
- **Actors:** Farmer, Supervisor, (Admin/Superuser sweep).
- **Flow:** request → supervisor accepts / rejects / asks for changes (`changes_requested`) → farmer
  resubmits or requests again → accepted supervision stays live until cancelled/expired.
  `POST /supervisions/admin/expire-sweep` expires stale requests.
- **Capacity:** each supervisor has 3 system plans × 3 farmers = **9 slots**; a full plan cannot be bought.
- **States:** `pending`, `accepted`, `rejected`, `cancelled`, `changes_requested`, `expired`.
- **UI:** `/farmer/supervisors`, `/farmer/my-plans`, `/supervisor/dashboard` (incoming requests).
- **API:** `backend/src/supervisions/supervisions.controller.ts`.
- **Code:** `backend/src/supervisions/*`, `frontend/src/pages/{FindSupervisors,MySupervisionPlans,SupervisorDashboard}`.

### W05 · Farmer profile, crops & crop timeline — **M**
- **Actors:** Farmer (+ Supervisor for timelines). **Trigger:** add/edit a crop or plan a season.
- **Flow:** profile save syncs `profile.crops` into live crop records → crop CRUD (season **required**:
  Kharif/Rabi/Zaid) → crop timeline generated/edited by supervisor → farmer confirms.
- **States:** crops `planned → sown → growing → ready → harvested`; timeline `draft → submitted → completed`.
- **UI:** `/farmer/crops`, `/farmer/crop-timeline`, `/farmer/settings`, `/supervisor/crop-timelines`.
- **API:** `crops` (12 routes: CRUD + `/timeline`, `/timeline/confirm`, `/timeline/request`).
- **Code:** `backend/src/crops/*`, `frontend/src/pages/{farmer/CropPlanning,CropTimeline,ProfileSettingFarmer,CropTimelines}`.

### W06 · Worker recruitment (farmer ↔ worker) — **S/M**
- **Actors:** Farmer, Worker. **Trigger:** worker needs a farm, or farmer needs hands.
- **Two paths:** worker asks (`POST /worker-farmer-requests/worker/request-farmer`) → farmer accepts;
  or farmer invites by email/phone → worker accepts. Unassign requires no active tasks.
- **States:** `pending` → `accepted` / `rejected` / `ended`.
- **UI:** `/worker/find-farmer`, `/worker/requests`, `/farmer/workers`, `/farmer/workers/add`.
- **API:** `worker-farmer-requests` (9 routes), `users` (`PUT /users/:id`, `PATCH /users/:id/unassign-worker`).
- **Note:** a farmer-created worker gets a `generatedPassword` and logs in with **phone + password**.

### W07 · Attendance, geofence & leave — **M**
- **Actors:** Worker, Farmer (approver). **Trigger:** start/end of work day.
- **Flow:** check-in → `pending_checkin` → farmer approves → worker can check out (`pending_checkout`) →
  approved. Rejection path exists for both. Farm location is set by the farmer and used for the geofence.
- **Leave:** worker applies (`POST /leaves`) → farmer/supervisor approves or rejects.
- **States:** `pending_checkin`, `present`, `pending_checkout`, `approved`, `rejected`; leave `pending/approved/rejected`.
- **UI:** `/worker/attendance`, `/worker/leave`, `/farmer/attendance`, `/supervisor/worker-attendance`.
- **API:** `attendance` (10), `leaves` (5).
- **Code:** `backend/src/{attendance,leaves}/`, `frontend/src/pages/{Worker/Attendance,WorkerAttendance,farmer/Attendance}`.

### W08 · Task lifecycle — **M**
- **Actors:** Farmer/Supervisor create, Worker executes, Farmer reviews.
- **Flow:** create task (crop/location/priority `low|medium|high`) → assign worker **by id** →
  worker `PATCH /tasks/:id/status` (`in-progress`) → `POST /tasks/:id/submit-review` (completion report) →
  `POST /tasks/:id/review` (approve/reject) → `completed` or back to work. Cancel/delete are owner-only.
- **States:** `pending → in-progress → pending-review → completed` (or `cancelled`).
- **UI:** `/farmer/tasks`, `/supervisor` task screens, `/worker/schedule`, `/worker/tasks/:taskId`.
- **API:** `tasks` (13 routes).
- **Code:** `backend/src/tasks/*`, `frontend/src/pages/{farmer/FarmerTasks,MySchedule,Worker/WorkerDashboard}`.

### W09 · Issues / complaints — **M**
- **Actors:** Worker, Farmer, Supervisor, Admin. **Trigger:** something breaks (crop, water, equipment, resource).
- **Flow:** create with category/priority (+ photo attachment, stored in a private dir served only through
  an authenticated endpoint) → assign → status updates → resolve → reopen if it recurs → escalate
  (farmer/worker up to supervisor/admin) → admin acknowledges escalation.
- **States:** `open`, `in-progress`, `resolved`, `closed`, `escalated`.
- **UI:** `/farmer/issues`, `/supervisor/issues`, `/supervisor/report-issue`, `/worker/issues`,
  `/worker/issues/new`, admin consoles.
- **API:** `issues` (16 routes incl. `/:id/attachment`, `/:id/reopen`, `/:id/escalate`, `/:id/escalation`).
- **Code:** `backend/src/issues/*`, `frontend/src/components/Issues/*`, `frontend/src/pages/{farmer/Issues,Worker/Issues,ReportAnalytics}`.

### W10 · Inspections & supervisor suggestions — **M**
- **Actors:** Farmer requests, Supervisor performs. **Trigger:** farmer wants a visit/audit.
- **Flow:** farmer `POST /inspections/requests` → supervisor responds (accept/reject) → supervisor records
  an inspection (`POST /inspections`, starts as `draft`) with findings and recommendations → marks it
  `submitted` → `completed` → creates **suggestions** for the farmer → farmer dashboard/warnings show them.
- **States:** inspection request `pending/accepted/rejected`; inspection `draft/submitted/completed`.
- **UI:** `/farmer/inspections`, `/supervisor/inspections`, `/supervisor/farmer-details`.
- **API:** `inspections` (11), `suggestions` (7).
- **Code:** `backend/src/{inspections,suggestions}/`, `frontend/src/pages/{farmer/Inspections,InspectSupervisor,SupervisorHome}`.

### W11 · Farmer warnings — **S (partly synthetic)**
- **Actors:** Farmer. **Trigger:** dashboard card / `/farmer/warnings`.
- **Reality:** no warnings table — the page is assembled from attendance, leave and inspection data with a
  **hard-coded fallback list** (`warningFallback.js`) plus client-side "take action" form.
- **Good first task for a new owner:** model warnings server-side (source, severity, action, resolved-at).
- **UI:** `/farmer/warnings`, `/warnings/view-details/:id`, `/warnings/take-action/:id`.
- **Code:** `frontend/src/pages/WarningsAlerts/*`, `frontend/src/pages/FarmerDashboard/components/WarningsList.jsx`.

### W12 · Payments — plan subscription, proof review, transactions — **M**
- **Actors:** Farmer pays, Supervisor reviews proof, Admin/Superuser see all.
- **Flow:** `initiate` (status `pending`) → simulated `confirm` (**paid**) **or** farmer uploads a payment
  proof → supervisor inbox (`GET /payments/proof/inbox`) → `PATCH /payments/:id/proof/review`
  (`confirmed` / `rejected`) → confirmation flips the farmer's `paymentStatus` flag used by the onboarding gate.
- **States:** payment `pending/paid/failed/cancelled`; proof `submitted/confirmed/rejected`.
- **UI:** `/farmer/payment`, `/supervisor/payment-proofs`, `/admin/super/payment-records`,
  `/admin/super/transaction-details`.
- **API:** `payments` (13 routes).
- **Code:** `backend/src/payments/*`, `frontend/src/pages/{farmer/Payment,SupervisorPaymentProofs,admin/SuperAdminPaymentRecords}`.

### W13 · Wages & worker payments (two engines) — **M**
- **Actors:** Farmer pays, Worker sees.
- **Engine A `wages`:** `POST /wages/calculate`, `GET /wages/:userId`, `PATCH /wages/:id/paid`
  (supervisor wage screen).
- **Engine B `worker-payments`:** period-based — calculate from **approved attendance inside the period**,
  `POST /worker-payments` → `POST /worker-payments/:id/confirm` (`paymentMethod`, `transactionRef`) →
  payslip PDF for worker/farmer/admin.
- **Decision needed:** keep both or merge into `worker-payments` (they overlap; see §5).
- **UI:** `/farmer/workers/:workerId` (PaymentSection), `/worker/wages`, `/supervisor/worker-wages`.
- **API:** `wages` (3), `worker-payments` (11).
- **Code:** `backend/src/{wages,worker-payments}/`, `frontend/src/pages/{WorkerManagementFarmer/components/PaymentSection,Worker/Wages,WorkerWages}`.

### W14 · Chat & presence — **S/M**
- **Actors:** Farmer ↔ Supervisor (worker read/receipt). **Trigger:** message.
- **Flow:** conversation list → messages (socket.io rooms derived from JWT) → unread counts →
  mark read → delete. Presence endpoint lists online users.
- **UI:** `/farmer/chat`, `/supervisor/chat`, `/worker/dashboard` (messages widget).
- **API:** `messages` (11), `presence` (1); sockets in `frontend/src/services/socket.js`.
- **Code:** `backend/src/{messages,presence}/`, `frontend/src/pages/{ChatWithSupervisor}`.

### W15 · Notifications — **M**
- **Actors:** all. **Trigger:** domain events (supervision, verification, task, attendance, payment, issue…).
- **Flow:** emitters create rows with a **dedupe key** (`(user_id, dedupe_key)` partial unique index);
  bell in `AppLayout` (farmer) / dashboard headers (worker, supervisor) shows unread count →
  deep link per role (`/worker/schedule` vs `/farmer/tasks`) → read one / read all.
- **UI:** `components/layout/NotificationBell.jsx`, `components/Notifications/*`.
- **API:** `notifications` (4 routes).
- **Code:** `backend/src/notifications/*` + emitters inside supervisions, verifications, tasks,
  worker-payments, attendance, issues services.

### W16 · Resources & inventory — **S**
- **Actors:** Farmer, Supervisor, Admin. **Trigger:** stock purchase/consumption.
- **Flow:** CRUD resources (seeds / fertilizer / pesticide / equipment / water / fuel), filters by type,
  low-stock list; dedicated pesticide/fertilizer pages.
- **UI:** `/farmer/resources`, `/farmer/resources/new`, `/farmer/resources/:id/edit`, `/farmer/fertilizers`,
  `/farmer/pesticides`.
- **API:** `resources` (9 routes).
- **Code:** `backend/src/resources/*`, `frontend/src/pages/{ResourceManagement,farmer/*Resources*}`.

### W17 · Finance, reports & analytics — **M**
- **Actors:** Farmer, Supervisor, Admin. **Trigger:** money in/out, period report.
- **Flow:** finance record + expenses → summary → transactions list → CSV/PDF export →
  analytics report per role (yield, spend, attendance) → dashboards.
- **UI:** `/farmer/finance`, `/farmer/analytics`, `/supervisor/analytics`, `/supervisor/report-issue`.
- **API:** `finance` (9), `analytics` (1).
- **Code:** `backend/src/{finance,analytics}/`, `frontend/src/pages/{farmer/FinanceManagement,ReportAnalytics,SupervisorAnalytics}`.

### W18 · Superuser governance console — **M**
- **Actors:** Superuser. **Trigger:** run the platform.
- **Flow:** admin accounts CRUD + role/status changes → user search/export → audit log → escalations →
  system report → every transaction (drill-down).
- **UI:** `/admin/super/*` (`accounts`, `users`, `permissions`, `audit`, `escalations`,
  `payment-records`, `transaction-details`).
- **API:** `admin` (15 routes, Superuser only).
- **Code:** `backend/src/admin/*`, `frontend/src/pages/{AdminDashboard/admin/*}`.

### W19 · Verification admin console — **S**
- **Actors:** SupervisorVerificationAdmin. **Flow:** stats → queue → open verification → process →
  approve/reject supervisors → certifications/documents/history tabs.
- **UI:** `/verification/dashboard` (legacy-DOM hybrid component — treat carefully).
- **API:** `verification-admin` (11 routes).
- **Code:** `frontend/src/pages/admin/VerificationAdminDashboard.jsx`.

### W20 · Operations console — **L**
- **Actors:** OperationsAdmin. **Flow:** live stats → farms/tasks/requests followed by ops → inspections →
  issues triage → incidents (create/assign/resolve + notes) → system errors → alerts → system health |
  operations report.
- **UI:** `/operations/dashboard` (also `/ops/dashboard`).
- **API:** `operations` (29 routes) + `technical-errors` (5) shared with W21.
- **Code:** `backend/src/{operations,technical-errors}/`, `frontend/src/pages/admin/OperationsAdminDashboard.jsx`.

### W21 · Technical console — **M**
- **Actors:** TechnicalAdmin. **Flow:** health → metrics → API metrics → errors → security events →
  sessions → uploads → config → activity feed.
- **UI:** `/technical/dashboard` (also `/tech/dashboard`).
- **API:** `system-monitor` (8), `technical-admin` (3), `security-events` (1), `technical-errors` (5).
- **Code:** `backend/src/{system-monitor,technical-admin,security-events,technical-errors}/`,
  `frontend/src/pages/admin/TechnicalAdminDashboard.jsx`.

### W22 · Permissions matrix — **S (not enforced)**
- **Actors:** Superuser / Admin1-3. **Flow:** read matrix, bulk-update role permissions, per-user overrides.
- **Important:** authorization is enforced by **role guards** (`RolesGuard` + `@Roles`); the permission
  matrix is stored and editable but **nothing consults it** outside the module. Decide: enforce, or drop.
- **UI:** `/admin/super/permissions`, `/admin/roles-permissions`.
- **API:** `permissions` (12 routes).
- **Code:** `backend/src/permissions/*`.

### W23 · Uploads — **S (shared)**
- `POST /upload` (multipart) → used by verification documents, issue photos, payment proofs.
  Private dirs are served only through authenticated endpoints. Code: `backend/src/upload/*`.

### W24 · AgriBazaar catalog — **S (read-only)**
- 5 GET routes (`/agribazaar/config|products|search|category/:category|:id`) — a product catalog with a
  demo-mode flag and an external marketplace URL; **no cart, order or checkout**.
- UI surface: `ResourceManagement` (marketplace link) only.
- **Decision:** build a real marketplace or keep as an external link.

---

## 3. Backend module atlas (owner map)

| Module | Routes | Owns |
|---|---|---|
| auth | 7 | register, login, JWT, password reset/change, `/auth/me` |
| users | 19 | profiles, worker roster, paged search, approvals, farmer profile |
| admin | 15 | admin accounts, audit log, escalations, transactions, system report |
| supervisions / plans | 15 / 5 | supervision lifecycle + fixed system plan catalog (3 × 3 capacity) |
| payments | 13 | plan payment, proofs, supervisor earnings, transactions |
| onboarding | 1 | the unlock gate status |
| attendance / leaves | 10 / 5 | check-in/out, geofence, approvals, leave |
| tasks | 13 | task CRUD, assignment, status, review, cancel |
| crops | 12 | crops + timeline workflow |
| issues | 16 | complaints, photos, assignment, escalation, reopen |
| inspections / suggestions | 11 / 7 | visit requests, inspection records, recommendations |
| resources | 9 | inventory |
| finance / analytics | 9 / 1 | money records, exports, reports |
| wages / worker-payments | 3 / 11 | two wage engines (consolidate) |
| worker-farmer-requests | 9 | join/invite/unassign |
| messages / presence / notifications | 11 / 1 / 4 | chat, online, bell |
| verifications / verification-admin | 10 / 11 | supervisor verification |
| operations | 29 | ops console (incidents, alerts, health) |
| technical-admin / system-monitor / security-events / technical-errors | 3 / 8 / 1 / 5 | technical console |
| permissions | 12 | matrix CRUD (unenforced) |
| agribazaar | 5 | read-only catalog |
| upload | 1 | multipart files |

---

## 4. Suggested work division

Each workstream owns its **backend module folder + its frontend pages folder**. Shared files
(`routes/*.jsx`, `services/{apiClient,endpoints}.js`, `components/SidebarNavigation.jsx`,
`components/layout/*`, `common/enums/*`) are the integration points — one person merges those.

| WS | Name | Scope (backend) | Scope (frontend) | Size | Depends on |
|---|---|---|---|---|---|
| WS-1 | **Platform foundation** | auth, users, database/migrations, common guards, upload | `apiClient`, `endpoints`, routing, `AppLayout`, auth context, login pages | L | — |
| WS-2 | **Farmer onboarding & billing** | onboarding, supervisions, plans, payments | complete-profile, supervisors, subscribe, payment, my-plans | M | WS-1 |
| WS-3 | **Supervisor lifecycle** | verifications, verification-admin | supervisor verification + verification console | M | WS-1 |
| WS-4 | **Worker lifecycle & field ops** | worker-farmer-requests, attendance, leaves, tasks | worker dashboard/schedule/attendance/leave, farmer workers/attendance, farmer+supervisor task screens | L | WS-2 (farm must exist) |
| WS-5 | **Crops, resources, inventory** | crops, resources, agribazaar | crop planning/timeline, resources, fertilizers/pesticides | M | WS-2 |
| WS-6 | **Issues, inspections, suggestions, warnings** | issues, inspections, suggestions | farmer/supervisor/worker issue pages, inspections, warnings (make it real) | L | WS-4 |
| WS-7 | **Money** | finance, wages, worker-payments | finance, worker wages, payment section, slips/exports | M | WS-4 (attendance) |
| WS-8 | **Messaging & notifications** | messages, presence, notifications | chat pages, notification bell/toasts, socket client | M | WS-1 |
| WS-9 | **Admin & governance consoles** | admin, permissions | `/admin/super/*`, audit, escalations, permission matrix | M | WS-1 |
| WS-10 | **Ops & technical consoles** | operations, technical-admin, system-monitor, security-events, technical-errors | ops dashboard, technical dashboard | L | WS-1 |
| WS-11 | **Reports & analytics** | analytics, finance exports | dashboards, ReportAnalytics, SupervisorAnalytics | S/M | WS-4, WS-7 |
| WS-12 | **Frontend platform / design system** | — | shared components (Modal, Toast, Dialog, tables, layout), responsive pass | M | — |

**If you have 6 people:** WS-1, (WS-2+WS-3), (WS-4), (WS-5+WS-6), (WS-7+WS-11), (WS-8+WS-9+WS-10),
with WS-12 shared by whoever touches a page.
**If you have 10–12:** one workstream each — cleanest, because no two people touch the same module folder.

**Rules of thumb**
- Assign by **module folder**, not by page — the API surface is where merge conflicts and regressions start.
- Anything that changes a **state machine** (supervision, payment, task, attendance, issue) needs the
  backend owner and the UI owner to agree on the states list before coding.
- `docs/` and `lab-1/` are gitignored — keep design docs at repo root (like this file) if they must be shared.

---

## 5. Known gaps worth turning into work items

| # | Gap | Where | Suggested owner |
|---|---|---|---|
| G1 | Permission matrix is stored but **never enforced** (role guards only) | `backend/src/permissions` | WS-9 + WS-1 |
| G2 | Two overlapping wage engines (`/wages` vs `/worker-payments`) | `backend/src/{wages,worker-payments}` | WS-7 |
| G3 | Farmer warnings are client-side + hard-coded fallback | `frontend/src/pages/WarningsAlerts` | WS-6 |
| G4 | AgriBazaar is a read-only catalog + external link (no cart/orders) | `backend/src/agribazaar` | product decision |
| G5 | Legacy `MasterAdmin` role exists in DB but has no route | `routes/roles.js` | WS-1 (remove or map) |
| G6 | Email is not configured — password reset returns the code in dev-mode | `backend/src/auth/mail.service.ts` | WS-1 / deploy |
| G7 | `docs/` and `lab-1/` are gitignored, so setup/DB docs vanish from a clone | `.gitignore` | whoever owns release |
