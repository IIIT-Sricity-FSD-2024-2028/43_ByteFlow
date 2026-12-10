# FarmOps

| Folder | What it is | Local address |
|---|---|---|
| `landing` | Public landing page (React, Vite) | http://localhost:5180 |
| `frontend` | Signed-in app (React, Vite, Redux Toolkit) | http://localhost:5190/farmer |
| `backend` | REST API (NestJS, TypeORM) | http://localhost:3100/api, docs at `/api/docs` |
| `docs` | Product, design and technical decisions | |

Needs Node 24 (or 22.12+) and PostgreSQL 17 (`brew install postgresql@17`).

```bash
npm run setup      # once: install, create the local database, migrate
npm run db:start   # after a reboot
npm run db:migrate # after pulling changes
npm run dev:api
npm run dev:web
npm run dev:landing
```

The database lives in `backend/.pgdata` on port 55433 (`farmops_dev`), separate from the original FarmOps database.

Frontend layout (`frontend/src`): `app` (store, routes), `layout`, `components`, `features`, `services` (API client), `config`, `utils`, `styles`.

## Accounts

- Farmers, Workers and Supervisors register at http://localhost:5190/register.
- Forgot password: email is not set up yet, so with `NODE_ENV=development` the 6-digit code is printed in the API terminal. Production sends nothing until a mail provider is added.
- Create the first Super Admin once with `npm run provision:super-admin` (prompts for name, email and password).
- Sign in as the Super Admin to create staff accounts under Accounts. All staff use the same login page and get the tools their role permits.
- Farmers set up their profile and farm location, request a plan from a verified supervisor within 15 km, and pay through the demonstration gateway once accepted. That opens the dashboard. Set `PAYMENT_DEMO=true` in `backend/.env`; no real money moves.
- Workers complete a profile to reach their portal. Supervisors submit an application, which a Super Admin or Verification Admin reviews under Supervisor verification. Uploaded documents are stored in `backend/storage/uploads`.
- Subscriptions end on their end date: the farm turns read-only, and renewal, cancellation with a mock refund and choosing another supervisor are under Supervision.
- Wage rules (minimum wage, overtime) are entered by the Super Admin under Wage rules, from official sources. None are shipped.
- Help articles and support targets are managed by the Super Admin under Knowledge base and Support management.
- Live updates use one long-lived `/api/events` request per open tab.
- All tests (needs the database running): `npm test`.
- Security events are stored in the `audit_logs` table.
