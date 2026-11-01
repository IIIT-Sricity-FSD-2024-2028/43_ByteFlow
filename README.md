# Farm Operations & Activity Management Platform

## Project Overview
A React-based platform connecting farmers, workers, and supervisors to manage farm activities, crop planning, resources, labor, and finances efficiently.

## Key Features

**Farmer Features**
- Crop planning, activity timelines, and reminders
- Weather alerts and crop disease guidance
- Resource and financial management
- Farm reports, analytics, and worker management
- Fertilizer, pesticide, and weed management guidance

**Supervisor Features**
- Farmer communication and chat
- Profile and farm records management
- Inspections, follow-ups, and to-do lists

**Worker Features**
- Attendance and leave management
- Wage tracking and payment history
- Task schedules and daily to-do lists
- Field issue and safety reporting

## Technology & Project Structure
**Technology:** React.js, JavaScript, CSS

- `frontend/` — Contains the React application, including pages, components, hooks, routing, API services, styles, and utilities.






## Individual Contribution

**Contributor:** Tejoram GV (`tejoramgv`)  
**Repository:** [43_ByteFlow](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow)  
**Branch:** `react-conversion`  
**Period:** October 1–17, 2026

Authored **9 commits affecting 121+ unique files**, primarily focused on React frontend development.

1. **React Application:** Built the application structure, reusable hooks, shared components, services, styles, and role-specific pages.
2. **Authentication & Routing:** Implemented protected routes, role-based redirects, registration fixes, and logout flows.
3. **Supervisor Features:** Developed approval-status routing, dynamic analytics, and chat improvements.
4. **Worker Features:** Improved dashboards, attendance, wages, schedules, issue reporting, and leave pages.
5. **Integration:** Resolved merge conflicts and integrated teammates' frontend contributions.
6. **Testing:** Added worker dashboard testing support and supervisor approval-guard tests.

**Attribution:** Items 1–4 describe my authored work. Merge contributions are limited to conflict resolution; teammates retain credit for their original features.

## Setup and Run

Run these steps from the project root:

ByteFlow now persists all business data in **PostgreSQL**. The old
`backend/data/byteflow-data.json` file is only a migration backup and is never
read by the application.

### 1. Database

ByteFlow uses a user-owned PostgreSQL 17 cluster on port **55432**. The same
commands work on Linux, macOS, and Windows:

```bash
cd backend
npm run db:setup      # one-time: cluster + byteflow/byteflow_test + backend/.env
npm run db:start      # after a reboot (init already starts it)
npm run db:migrate    # apply versioned migrations
npm run db:import -- --file data/byteflow-data.json --confirm   # once, if migrating legacy data
npm run db:seed       # additive demo accounts; safe to rerun
```

`db:setup` generates `backend/.pgpassword` and fills `DATABASE_URL`,
`TEST_DATABASE_URL`, and `JWT_SECRET` in `backend/.env` when they are missing.

**Windows without an installer:** unpack the official PostgreSQL 17 binaries
once into `backend/.pgbin`; the script detects them automatically:

```powershell
New-Item -ItemType Directory -Force backend\.pgbin | Out-Null
curl.exe -L -o "$env:TEMP\pg17.zip" https://get.enterprisedb.com/postgresql/postgresql-17.11-1-windows-x64-binaries.zip
tar.exe -xf "$env:TEMP\pg17.zip" -C backend\.pgbin pgsql/bin pgsql/lib pgsql/share
```

On Linux, install `postgresql-17` (for example `sudo apt install postgresql-17`)
or set `PGBIN` to the directory containing `initdb`, `pg_ctl`, and `psql`.

An existing cluster is always driven by the PostgreSQL major that created it
(`backend/.pgdata/PG_VERSION`), even when a newer release is also installed —
data directories are not readable across majors. If that major is missing, the
script stops with instructions instead of failing inside `pg_ctl`; either
install it or reset the local cluster with
`rm -rf backend/.pgdata backend/.pgsocket && npm run db:setup` (deletes local data).

For a team-shared database, see `docs/DATABASE_TEAM_SETUP.md`. Full database
documentation, schema, import, backup, and rollback instructions are in
`docs/DATABASE.md`.

Further reading:

- `docs/DATABASE_TEAM_SETUP.md` — shared database vs. per-machine PostgreSQL
- `docs/MIGRATION_REPORT.md` — JSON→PostgreSQL migration counts, fixes, limitations
- `docs/E2E_DB_WORKFLOW.md` — the verified end-to-end UI scenario and evidence

### 2. Start the platform

```bash
./start.sh
```

First run on a fresh clone? `./start.sh setup` does the whole §1 in one shot — creates the local
PostgreSQL cluster, writes `DATABASE_URL`/`TEST_DATABASE_URL` into `backend/.env`, applies migrations
and seeds the demo accounts. Then `./start.sh` starts the app (it also restarts the cluster if it is
down and refuses to boot on a placeholder or unreachable database).

- UI + API: `http://localhost:<port>/`
- Swagger: `http://localhost:<port>/api/docs`
- Runtime logs: `backend/logs/app-YYYY-MM-DD.log`
- Error logs: `backend/logs/error-YYYY-MM-DD.log`
- Uploads: `backend/uploads` (served at `/uploads/<filename>`)

The script builds the React app and the NestJS backend, applies pending
migrations on boot, and fails with a clear message if the database is
unreachable. `ALLOW_TEST_DATE` is **false** by default; the dev-only test date
bar is compiled only when the frontend is built with
`VITE_ALLOW_TEST_DATE=true`.

### 3. Tests

```bash
cd backend
npm test              # unit + database integration tests (byteflow_test)
npm run test:e2e      # Nest app + supertest against byteflow_test
npm run build

cd ../frontend
npm run build
```

### 4. Frontend-only development

If you only need the React dev server while an API is already running:

```bash
cd frontend
npm install
npm run dev
```

Set `VITE_API_BASE` in `frontend/.env` if the API is not on the same origin
(see `frontend/.env.example`).

### Demo accounts (created by `npm run db:seed`)

| Role | Login | Password |
|---|---|---|
| Superuser | `superadmin@farmops.com` | `superadmin123` |
| Verification Admin | `verifyadmin@farmops.com` | `verifyadmin123` |
| Operations Admin | `opsadmin@farmops.com` | `opsadmin123` |
| Technical Admin | `techadmin@farmops.com` | `techadmin123` |
| Farmer | `farmer@farmops.com` | `farmer123` |
| Supervisor | `supervisor@farmops.com` | `supervisor123` |
| Worker | phone `9876543215` / `9876543216` | `worker123` |

Change these credentials before exposing a shared deployment.
