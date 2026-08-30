# Farmer <-> Worker Workflow Audit

Audit date: 2026-08-30
Repo: 43_ByteFlow (commit `f2efcb0` + in-progress admin rename, which is out of scope here)

This audit compares the existing project against the full
Farmer<->Worker assignment workflow requirements. It identifies what is already
implemented, what is partial, and what is missing/broken — so that only the
missing pieces get built.

Conventions used: worker/farmer assignment requests are stored in the
`worker-farmer-requests` module with lowercase states `pending`, `accepted`,
`rejected` (plus `cancelled`). The persistent link is the single scalar
`user.assignedFarmerId`.

## Verdict table

| # | Requirement | Already Implemented? | Location | Complete? | Action |
|---|---|---|---|---|---|
| 1 | Worker registration | Yes | auth.service.ts:103-181; register/ | Yes | Reuse |
| 2 | Worker login (state-aware routing by assignment/invitation) | Partial | auth.service.ts:87-100; worker-login/script.js:47-55; unified-login/script.js:77-83 | Partial | Fix |
| 3 | Worker can view list of available farmers | Partial | users.controller.ts:68-81, users.repository.ts:74-78 (<- no dedicated endpoint) | Partial | Fix/Implement |
| 4 | Worker -> Farmer request (PENDING) | Yes | worker-farmer-requests.service.ts:32-99 | Yes | Reuse |
| 5 | Farmer Worker Management (view pending requests) | Yes | worker-farmer-requests.service.ts:203-210; worker-management-farmer/ | Yes | Reuse |
| 6 | Farmer accepts worker request (assign + persist) | Yes | worker-farmer-requests.service.ts:262-307 | Yes | Reuse |
| 7 | Farmer rejects worker request | Yes | worker-farmer-requests.service.ts:295-299 | Yes | Reuse |
| 8 | Farmer -> Worker invitation by email | Yes | worker-farmer-requests.service.ts:101-177; add-new-worker/ | Yes | Reuse |
| 9 | Farmer -> Worker invitation by phone | Yes | worker-farmer-requests.service.ts:111-119 (email-or-phone detection) | Yes | Reuse |
| 10 | Worker receives farmer invitation (login) | Partial | worker-requests/script.js:43-76; worker-dashboard/script.js:38-48 | Partial | Fix |
| 11 | Worker accepts invitation (assign + persist) | Yes | worker-farmer-requests.service.ts:212-260; worker-requests/script.js:117-134 | Yes | Reuse |
| 12 | Worker rejects invitation | Yes | worker-farmer-requests.service.ts:248-256 | Yes | Reuse |
| 13 | Worker login routing branch for pending invitation | No | unified-login/script.js:77-83 (no invitation branch) | No | Implement |
| 14 | Assignment persistence across restart | Partial / Broken | data-store.ts:500-528 (requests never reloaded); data-file.ts:33-47 | No | Fix |
| 15 | Server-side authorization / ownership | Yes | roles.guard.ts:20-73; worker-farmer-requests.service.ts:225, 275, 319 | Yes | Reuse |
| 16 | Duplicate request prevention (same farmer) | Yes | worker-farmer-requests.service.ts:49-69, 127-147 | Yes | Reuse |
| 17 | Duplicate request prevention (different farmers, parallel pending) | No | worker-farmer-requests.service.ts:60,138 (same farmer only) | No | Implement |
| 18 | One-worker-one-farmer constraint (final assignment) | Yes | user.entity.ts:44-45 (single scalar) | Yes | Reuse |
| 19 | One-worker-one-farmer (pending lifecycle auto-cleanup) | No | worker-farmer-requests.service.ts:292 (competing pendings not cancelled) | No | Implement |
| 20 | Worker dashboard only loads when assigned | Partial | worker-dashboard/script.js:38-48 (only invitation gate; no assignment gate) | Partial | Fix |
| 21 | Farmer sees ONLY own assigned workers | Partial / No | worker-management-farmer/worker-management-farmer.js:107-113 (lists all workers) | No | Fix/Implement |
| 22 | Request/status states PENDING/ACCEPTED/REJECTED | Yes | worker-farmer-requests.service.ts:89,167,241,288,296 (lowercase) | Yes | Reuse |
| 23 | Search farmers | Yes | worker-farmer-selection/script.js:176-190 | Yes | Reuse |
| 24 | API client functions wired to backend endpoints | Yes | api-client.js:459-470 | Yes | Reuse |

## Key findings — what is NOT working / missing

### A. Persistence — REQUEST STATE IS LOST ON RESTART (most critical)
- Every request/write calls `saveStore()` and the whole store is serialized to
  `backend/data/byteflow-data.json` (`data-store.ts:382-384`, `data-file.ts:33-47`).
- BUT `initStore()` (`data-store.ts:500-528`) reloads `users`, `crops`, `tasks`, etc.
  and **does not reload `workerFarmerRequests`**, and the seed data does not define a
  `workerFarmerRequests` collection or its id counter.
- Result: pending/accepted/rejected requests and invitations are **in-memory only**
  and lost every backend restart. The persistent assignment half
  (`users[].assignedFarmerId`) does survive because `users` is reloaded.
- Action: load/seed `workerFarmerRequests` (+ its id counter) in `initStore`/seed.

### B. Worker login routing is not fully state-aware
- `unified-login/script.js:77-83` handles only two worker cases: assigned ->
  dashboard, not assigned -> farmer-selection. There is **no branch for a pending
  farmer invitation** (should route to the invitation page).
- `worker-login/script.js:47-55` (the primary landing entry) always sends the worker
  straight to the worker dashboard regardless of assignment state.
- Action: add an invitation branch and make the worker login path state-aware.

### C. Farmer's "assigned workers" list is not scoped
- `worker-management-farmer/worker-management-farmer.js:107-113` lists ALL workers via
  `api.getUsersByRole('Worker')`, not the farmer's own. No `getAssignedWorkers`
  endpoint/function exists, even though `assignedFarmerId`/`createdBy` are tracked.
- Action: add an assignment-scoped endpoint and use it.

### D. Competing / duplicate requests across different farmers
- The duplicate check only matches the SAME (workerId, farmerId) pair
  (`worker-farmer-requests.service.ts:60`, `:138`).
- A worker can therefore hold simultaneous pending requests to multiple farmers; and
  when one farmer accepts, competing pending requests to other farmers are **not**
  auto-cancelled/rejected (`:292` only sets `assignedFarmerId`).
- Action: reject duplicate pending state across farmers, or cancel competing
  requests on assignment.

### E. Worker dashboard has no hard assignment gate
- Unassigned workers who hit `worker-dashboard/` are not bounced to farmer selection;
  they see a working dashboard with no tasks (only the invitation redirect exists).
- Action: gate dashboard on `assignedFarmerId`.

## Fully working and to be REUSED (do not rebuild)
Worker registration, worker->farmer request, farmer pending/accept/reject,
farmer invite by email/phone, worker accept/reject invitation, state model,
server-side authorization, API client wiring, search farmers, duplicate-same-farmer
prevention, one-worker-one-farmer final assignment.
