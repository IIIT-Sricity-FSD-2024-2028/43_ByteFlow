# ByteFlow — Worker-first React Conversion & Integration Plan

**Your order:** convert the vanilla Worker pages → push branch `worker-react` → branch `react-integration` and merge everyone's branches into it → land on `main`.

**Branch names:** `worker-react` (your slice + shared scaffolding), `react-integration` (all branches merged), `main` (only touched in Phase 3).
**Parked for later:** the one-port serving change (Phase 4) — not part of the main flow.

---

## 0. Pre-flight (before the first line of React code)

```bash
git switch main && git status                    # clean the working tree
git checkout -- backend/data/byteflow-data.json  # tracked runtime data — keep it out of merges
git fetch --all --prune
git for-each-ref --format='%(refname:short) | %(committerdate:short) | %(authorname)' refs/remotes/origin
```

Audit each teammate's branch once — it decides later how you merge it:

```bash
B=origin/<their-branch>                          # repeat per branch
BASE=$(git merge-base main $B)
git merge-base --is-ancestor $BASE main && echo "FRESH" || echo "STALE (main was rewritten)"
git ls-tree --name-only $B frontend/src/ | head  # has the new layout, or old react-conversion/?
git log --oneline main..$B | head -20
```

- **STALE base** (branched before the main rewrite — `backup/pre-bot-trailer-cleanup` / old `origin/main` `e8fe48a`) → that owner rebases *their own* branch before you merge it:
  `git rebase --onto origin/worker-react <old-base> <branch> && git push --force-with-lease`
- **Old `react-conversion/` layout** → owner moves those files to `frontend/src/**` in the same push.

No remote writes happen in Phase 0 except a teammate force-pushing **their own** branch.

---

## 1. Phase 1 — Worker conversion on `worker-react`

```bash
git switch -c worker-react main
```

### 1a. Shared scaffolding that ships inside this branch

Your pages need it, and every later merge builds on it, so it goes here rather than in a separate branch:

| File | Purpose | Reuse |
|---|---|---|
| `frontend/src/services/apiClient.js` | fetch wrapper: `Authorization`, `x-role`, `x-user-id`; unwrap `res.data.data`; 401 → clear session + `/login`; 3× retry | port from `frontend_V0/api-client.js` |
| `frontend/src/services/storage.js` | same localStorage keys as V0 (`accessToken`, `userId`, `userRole`, …) | `api-client.js:385-397` |
| `frontend/src/services/socket.js` | `socket.io-client`, `registerSocket(role, id)`, `on/off` | V0 sockets |
| `frontend/src/routes/roles.js` | role constants + `rolePaths` map | `api-client.js:947-983` |
| `frontend/src/routes/ProtectedRoute.jsx`, `RoleRoute.jsx` | auth + role gate | — |
| `frontend/src/features/auth/AuthContext.jsx` + `useAuth.js` | login/logout, session hydration | — |
| `frontend/src/app/router.jsx` | composes **one route file per role** (kills 5-way conflicts) | — |
| `frontend/src/components/layout/AppLayout.jsx` | header + sidebar shell (Sidebar already has per-role menus) | `components/layout/Sidebar/` |
| `frontend/src/routes/worker.routes.js` | **your** route table, nobody else edits it | — |
| `frontend/src/routes/{farmer,supervisor,admin}.routes.js` | empty stubs the other owners fill in | — |
| `frontend/src/styles/variables.css`, `global.css` | design tokens from the vanilla stylesheet | `frontend_V0/global/global.css` |
| `frontend/vite.config.js` | proxy `/api`, `/socket.io` (ws), `/uploads` → `http://localhost:8000` | — |
| `frontend/CONVERSION.md` | 1-page "where to put your page" rulebook for the team | new |

```jsx
// src/app/router.jsx — written once, imports stay stable forever
export default createBrowserRouter([
  { path: '/login', element: <Login /> },
  { element: <ProtectedRoute><AppLayout /></ProtectedRoute>, children: [
      ...workerRoutes, ...farmerRoutes, ...supervisorRoutes, ...adminRoutes ] },
])
```

Housekeeping in the same branch: delete the throwaway `src/App.jsx` state-router, fix/remove the broken `src/components/index.js` barrel, kill the dead `../global/index.html` logout redirect in `WorkerDashboard.jsx:67`.

### 1b. Worker pages to convert

Collapse the vanilla duplicates — one live page each, drop the clones:

| New React page | Source of truth | Endpoints (all exist) |
|---|---|---|
| `Worker/Dashboard` | `worker-dashboard/` | `GET /tasks/worker/:id`, `GET /attendance/user/:id`, `GET /worker-farmer-requests/worker/my-invitations`, `POST /attendance/check-in`, `PATCH /attendance/check-out`, `GET /messages/user/:id` |
| `Worker/MySchedule` + task actions (View / Start / UpdateProgress / MarkComplete) | `worker-dashboard/my-schedule/` + `buttons/*` | `GET /tasks/:id`, `PATCH /tasks/:id/status`, `PUT /tasks/:id` |
| `Worker/Attendance` (calendar + leave modal) | `worker-attendance/` (not `worker-dashboard/attendance/`) | `GET /attendance/user/:id`, `GET /leaves/:userId`, `POST /leaves` |
| `Worker/Wages` | `worker-wages/` (not the broken `my-wages/`) | `GET /worker-payments/my-payments`, `GET /attendance/user/:id` |
| `Worker/ReportIssue` + `Worker/MyIssues` | `report-new-issue-worker/` (collapse `reported-issue-worker/` + `my-reported-issues/`) | `POST /issues`, `GET /issues` (filter `reportedBy`) |
| `Worker/Requests` | `worker-requests/` | `GET …/worker/my-invitations`, `…/my-requests`, `PATCH …/invitations/:id/respond` |
| `Worker/FindFarmer` | `worker-farmer-selection/` | `GET /users/role/Farmer`, `POST …/worker/request-farmer` |
| `Worker/ApplyLeave` | `apply-leave/` (not the stub under `buttons/`) | `POST /leaves` + socket `leaves:change` |
| Worker login | `worker-login/` | `POST /auth/login` (reject if `role !== 'Worker'`) |

Sockets: `registerSocket('Worker', id)` + `tasks:change`, `attendance:change`, `checkin:approved`, `checkout:approved`, `attendance:rejected`, `leave:approved|rejected`.
Don't inherit: the dead `my-wages/` page, the `PATCH /attendance/approve {userId}` 403 mismatch, the farmer navbar in `reported-issue-worker/`.
Reuse from main: `TaskCard`, `WeeklyAttendance`, `Notifications`, `WeatherWidget`, `BackButton`.

### 1c. Gate, then push

```bash
cd frontend && npm ci && npm run build     # must pass
npm run dev                                # 5173, proxying /api → backend on 8000
# login 9876543215 / worker123 and click through the pages
git push -u origin worker-react
```

Backend stays on its current start flow (port 8000) — dev testing goes through the Vite proxy, so no backend change is needed at this stage. **This is the first remote write** — a brand-new branch. Nothing existing is modified.

---

## 2. Phase 2 — `react-integration` takes every branch

```bash
git switch -c react-integration origin/worker-react   # your slice is the base
```

Then, one branch at a time, easiest first:

```bash
git switch react-integration
git merge --no-ff origin/<their-branch> -m "merge(<owner>): <role> slice into react-integration"
cd frontend && npm ci && npm run build     # gate
# smoke-test that role's login (see §5), then continue to the next branch
```

Tell the team before this phase:

> Rebase onto `origin/worker-react` — `git fetch && git rebase --onto origin/worker-react <your-old-base> <your-branch>` — so you get the shared router + `services/apiClient`. Move any files you made under `react-conversion/` into `frontend/src/…`. Then push your branch and open a PR with **base `react-integration`**. Build only inside `frontend/src/features/<domain>/` and `frontend/src/pages/<Role>/`, register routes in **your** `routes/<role>.routes.js`, never edit `app/router.jsx`, `services/*` or `package.json`. Commit with your GitHub email and never squash.

**Conflict playbook**

| Path | Resolution |
|---|---|
| `app/router.jsx`, `main.jsx`, `App.jsx` | keep your version; re-add the role's `routes/<role>.routes.js` import if missing |
| `package.json` / `package-lock.json` | take yours, then `npm install` to regenerate the lock |
| `routes/<role>.routes.js` | should never conflict — one owner per file |
| `backend/data/byteflow-data.json` | stop the backend, `git checkout --ours -- <file>` (runtime data) |
| `backend/src/**` | frozen for everyone (serving change is parked, see Phase 4) |

No squash anywhere: `--no-ff` is what keeps each teammate's author name, email and date on their commits.

---

## 3. Phase 3 — Land on `main` (the only main touch)

```bash
git switch main
git merge --no-ff react-integration -m "merge: React migration v1 (worker, farmer, supervisor, admin)"
git tag -a v1-react -m "React v1"
git push origin main --tags
git push -u origin react-integration      # keep the integration branch as a record
```

Additive/fast-forward push — no force, no history rewrite. Main is now the merged result; `frontend_V0/` can be deleted in a separate follow-up commit once the demo passes.

---

## 4. Later (parked) — one-port serving

Pick this up when you want the demo to run like the old app (React served by the backend on a single port instead of the Vite dev server):

```ts
// backend/src/main.ts — replace the frontend mount (~line 80)
const distPath = path.join(__dirname, "..", "..", "frontend", "dist");
if (fs.existsSync(distPath)) {
  app.useStaticAssets(distPath);
  app.use((req, res, next) => {                       // SPA fallback, /api untouched
    const p = req.path;
    if (req.method !== "GET" || p.startsWith("/api") || p.startsWith("/uploads") || p.startsWith("/socket.io")) return next();
    res.sendFile(path.join(distPath, "index.html"));
  });
}
```

- Do it on its own branch off `main` (e.g. `serve-react-dist`) once Phase 3 has landed — it's a backend change, so it deserves its own reviewable commit.
- `frontend/dist` is gitignored → run `cd frontend && npm run build` before demoing at `http://localhost:8000/`.
- Until then, dev/demo = `npm run dev` (5173) + backend (8000), which the Vite proxy wires together.

---

## 5. Verification

**After every merge:** `npm ci && npm run build` (unresolved imports are the #1 merge regression), then log in as that role and click its top 3 pages.
**Before Phase 3 — full smoke matrix** (accounts from `backend/src/common/data-store.ts`):

| Role | Credentials |
|---|---|
| Worker Ramu / Priya | `9876543215` / `9876543216`, password `worker123` |
| Farmer | `farmer@farmops.com` / `farmer123` |
| Supervisor | `supervisor@farmops.com` / `supervisor123` |
| Superuser | `superadmin@farmops.com` / `superadmin123` |
| OperationsAdmin | `opsadmin@farmops.com` / `opsadmin123` |
| TechnicalAdmin | `techadmin@farmops.com` / `techadmin123` |
| VerificationAdmin | `verifyadmin@farmops.com` / `verifyadmin123` |

**One-port check:** deferred to Phase 4.
**Session check:** delete `accessToken` → next call must land on `/login`, not the old `../global/index.html`.
**Credit check:** `git shortlog -sne main` shows each teammate's commit count on main.

---

## 6. Facts to keep in mind

- **GitHub touches:** Phase 1 pushes `worker-react` (new branch); Phase 2 pushes `react-integration` (new branch) + teammates' branches; Phase 3 is the only `main` push — additive, no force. The only force-push anywhere is a teammate updating **their own** branch after a rebase (`--force-with-lease`).
- **Commit credit:** merges preserve author + date; squash/rebase-merge erases it. GitHub's contribution graph only counts commits reachable from `main`, so Phase 3 is what makes their work visible on their profiles.
- **Author email:** commits as `name@example.com` never show on GitHub — teammates should set `git config user.email` to their GitHub address (their own branch can be fixed with `git rebase -r origin/worker-react --exec 'git commit --amend --no-edit --reset-author'`).
- **Your worker-only scope leaves these vanilla pages unowned:** `worker-management-farmer`, `worker-details-farmer`, `add-new-worker`, `worker-payments`, `attendance-management`, `farmer-wages-management`, `assign-task` — assign them or they ship missing.
- **Backend stays untouched** through Phases 1–3 (only `backend/data/byteflow-data.json` conflicts are handled).
