# Farm Operations & Activity Management Platform

## Overview
The **Farm Operations & Activity Management Platform** is a centralized digital system designed to improve farm productivity, coordination, and decision-making.  
It connects **Farmers**, **Workers**, and **Supervisors** on a single platform to manage daily farm activities, resources, labor, and finances efficiently.

---

## Actors & Roles

### Farmers
Farmers use the platform to plan, monitor, and manage all farm-related activities, including crop planning, labor management, resource usage, and financial tracking.

### Workers
Workers manage daily tasks, mark attendance, track wages, and report field-level issues directly through the platform.

### Supervisors
Supervisors monitor farm operations, provide advisory support, and communicate with farmers to ensure smooth execution of activities.

---

## Features

### Farmer Features
1. Reminders – Alerts for irrigation, fertilization, harvesting, and payments  
2. Warnings – Weather alerts, pest outbreaks, crop diseases, and resource shortages  
3. Crop Planner – Crop selection, sowing schedules, harvesting timelines, and input estimation  
4. Activity Timeline – Chronological view of completed, ongoing, and upcoming activities  
5. Resource Management – Tracking seeds, fertilizers, equipment, and water usage  
6. Financial Management – Expense, income, profit, and loss tracking  
7. Crop Disease & Treatment – Disease identification, symptoms, and treatment recommendations  
8. Farm Reports & Analytics – Yield, productivity, and cost insights  
9. Worker Management – Task assignment, attendance tracking, and labor records  
10. Pesticide & Fertilizer Guidance – Dosage, timing, and safe usage recommendations  
11. Weed Management – Weed identification and control guidance  

---

### Supervisor Features  
1. Communication System (Chat) – Direct messaging between supervisors and farmers  
2. Profile & Records Management – Supervisor profiles and farm/farmer records  
3. Supervisor To-Do List – Inspections, follow-ups, scheduled visits, and advisory tasks  

---

### Worker Features
1. Attendance & Leave Management  
2. Wages Dashboard – Work hours, earnings, and payment history  
3. Flexible Payment Models – Daily, weekly, or task-based payments  
4. Issue Reporting – Equipment damage, crop issues, and safety concerns  
5. Task To-Do List – Assigned tasks and daily work schedules  


### Figma Design
https://www.figma.com/proto/i27CfOFaJJATCMsm7p9YjL/Agriculture?node-id=126-19&p=f&t=jRyXw5KosFo1BHe7-1&scaling=scale-down&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=126%3A19

---

## Setup

ByteFlow now persists all business data in **PostgreSQL**. The old
`backend/data/byteflow-data.json` file is only a migration backup and is never
read by the application.

### 1. Database

```bash
# One-time local cluster (port 55432) + byteflow / byteflow_test databases.
# Writes DATABASE_URL and TEST_DATABASE_URL into backend/.env.
bash backend/scripts/pg-local.sh init

# After a machine reboot, restart the cluster (init is a one-time step):
bash backend/scripts/pg-local.sh start

cd backend
cp .env.example .env        # if .env does not exist yet
# generate a strong JWT secret and paste it into .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

npm run db:migrate          # apply versioned migrations
npm run db:import -- --file data/byteflow-data.json --confirm   # once, if migrating legacy data
npm run db:seed             # additive demo accounts; safe to rerun
```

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
