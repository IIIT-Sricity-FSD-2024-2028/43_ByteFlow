# FarmOps

FarmOps connects farmers, field workers, supervisors and operations staff. Farmers manage crop plans, activities, labour and supervision subscriptions. Supervisors review farms and advise farmers. Workers track assignments and staff manage verification, accounts and support.

| Directory | Contents |
|---|---|
| `landing/` | Public illustrated landing page, built with React and Vite |
| `frontend/` | Role-based React application with Redux Toolkit, React Router and Leaflet |
| `backend/` | NestJS REST API, TypeScript, TypeORM migrations, PostgreSQL and integration tests |
| `docs/` | Product workflows, design and technical decisions |
| `package.json` | Commands that coordinate the three independently installed packages |

## 1. Install the tools

Use **Node.js 24 with its bundled npm** and **PostgreSQL 17** for local development. Node 22.12+ on the 22.x line also meets Vite's engine requirement. The project uses npm lockfiles and does not pin a separate npm minimum. The validation environment used Node 24.1 and npm 11.3.

| System | Installation |
|---|---|
| macOS | Install the Node 24 macOS installer. Install Git with `xcode-select --install` if needed. With Homebrew installed, run `brew install postgresql@17`. [Node downloads](https://nodejs.org/en/download) · [Homebrew](https://brew.sh/) · [PostgreSQL 17 formula](https://formulae.brew.sh/formula/postgresql@17) |
| Windows | Install Git for Windows, the Node 24 Windows installer and the PostgreSQL 17 Windows installer. Include the server and command-line tools, remember the database administrator password and note the selected port (usually 5432). Open a new PowerShell window after installation. [Git](https://git-scm.com/downloads/win) · [Node downloads](https://nodejs.org/en/download) · [PostgreSQL installer](https://www.postgresql.org/download/windows/) |
| Linux | Install Git through your package manager (Ubuntu/Debian: `sudo apt install git`). Use the Node download page's Linux instructions for version 24. On Ubuntu, enable the PostgreSQL package repository for your release using the official instructions, then run `sudo apt install postgresql-17 postgresql-client-17`. For other distributions select the corresponding PostgreSQL packages. [Node downloads](https://nodejs.org/en/download) · [Ubuntu PostgreSQL packages](https://www.postgresql.org/download/linux/ubuntu/) · [Other distributions](https://www.postgresql.org/download/linux/) |

Check `git --version`, `node --version` and `npm --version` in your terminal. For PostgreSQL, check `psql --version` from its bin directory, or open **SQL Shell (psql)** from the Windows Start menu. On Homebrew use `"$(brew --prefix postgresql@17)/bin/psql" --version`.

## 2. Clone FarmOps

```sh
git clone --branch farmops-v2 --single-branch https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow.git FarmOps
cd FarmOps
```

Run the remaining shell commands from this **FarmOps** directory. Choose **one** database setup below.

### A. Project-local database on macOS or Linux

Run as your normal user. On a fresh clone, leave `backend/.env` absent so setup can write matching credentials.

```sh
npm run setup
```

This installs dependencies from all three lockfiles, initializes a private PostgreSQL cluster under `backend/.pgdata`, starts it on `127.0.0.1:55433`, creates `farmops_dev`, generates local secrets and runs migrations. The helper discovers PostgreSQL 17 in Homebrew and Debian-style installations. For another Unix installation, set `PGBIN` to the directory containing the version 17 `initdb`, `pg_ctl` and `psql` executables before running any database helper.

### B. Windows native installation or an independently managed PostgreSQL service

The project-local helper looks for a Unix executable named `initdb` and assumes Unix permissions. On native Windows use the installed PostgreSQL service and the procedure below. The same procedure works with a separately managed server on macOS or Linux.

1. Start PostgreSQL 17 through Windows **Services** or your system's PostgreSQL service manager. Open **SQL Shell (psql)** and connect to the local server as its administrative user, usually `postgres`, in the `postgres` database. On Linux with peer authentication, use `sudo -u postgres psql`.
2. On a **new local development server**, enter these commands at the **psql prompt**. The password command prompts privately. Use a unique password from your password manager. The development role has database-creation permission for integration tests.

```sql
CREATE ROLE farmops LOGIN CREATEDB;
\password farmops
CREATE DATABASE farmops_dev OWNER farmops;
\q
```

3. Back in the FarmOps project terminal, install the dependencies. Each package has its own lockfile.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm ci --prefix landing
```

4. Copy `backend/.env.example` to `backend/.env` using `Copy-Item backend/.env.example backend/.env` in PowerShell or `cp backend/.env.example backend/.env` on macOS/Linux. Set `DATABASE_URL` to match your service, for example `postgresql://farmops:YOUR_ENCODED_PASSWORD@127.0.0.1:5432/farmops_dev`. Replace the placeholder and percent-encode special URL characters in the password. Set `JWT_SECRET` to a fresh value generated locally with:

```sh
node -p "require('node:crypto').randomBytes(48).toString('hex')"
```

5. Apply the schema and check migration status:

```sh
npm run db:migrate
npm --prefix backend run migration:show
```

Use the service manager for this setup. The `db:setup`, `db:start` and `db:stop` scripts manage only the project-local cluster.

## 3. Local environment settings

The three tracked templates are `backend/.env.example`, `frontend/.env.example` and `landing/.env.example`. Keep credentials in your private `.env` files. The browser apps already default to the local URLs below. To override them, copy the corresponding template to `.env` in the same directory. Vite exposes `VITE_*` values to the browser.

| Backend variable | Purpose and local setting |
|---|---|
| `NODE_ENV` (required) | Use `development` locally. Password recovery codes appear in the API terminal in development. Production email delivery requires a mail integration. |
| `DATABASE_URL`, `JWT_SECRET` (required) | Connection URL and session signing secret from step 2. The secret must be at least 32 characters. |
| `CORS_ORIGINS` (required) | Allowed browser origins, comma-separated. Use `http://localhost:5190` for the default app. |
| `PORT`, `SESSION_TTL_HOURS`, `AUTH_RATE_LIMIT` | API port, session lifetime and authentication rate limit. Defaults: `3100`, `24`, `10`. |
| `DB_SSL`, `DB_LOG` | TLS and SQL logging switches. Both default to `false` locally. |
| `PAYMENT_DEMO` | Set to `true` for local subscription checkout. The internal gateway simulates payments and refunds without cards, money or gateway credentials. Disabled if omitted. |
| `SUPERVISOR_DISCOVERY_RADIUS_KM` | Search distance between a farm and supervisor workplace. Default: `15`. |
| `UPLOAD_DIR`, `VERIFICATION_RESUBMIT_COOLDOWN_SECONDS` | Optional private document directory (default `backend/storage/uploads`) and verification retry delay (default `30` seconds). |
| `GEOCODER_URL` | Nominatim-compatible location search. Default: `https://nominatim.openstreetmap.org`. An empty value disables place search and address checks. |
| `SOILGRIDS_URL`, `WEATHER_FORECAST_URL`, `WEATHER_ALERTS_URL`, `WEATHER_CYCLONE_URL` | Optional provider overrides. Leave unset for SoilGrids, Open-Meteo, NDMA Sachet and GDACS. These feeds and OpenStreetMap tiles need internet access. The default integrations require no API keys. |
| `WEATHER_MONITOR_MS`, `CROP_COSTS_FILE` | Optional weather polling interval (default 900000 ms in development) and replacement crop-cost CSV. Leave unset to use the bundled reference data. |

Frontend uses `VITE_API_URL=http://localhost:3100/api` and `VITE_LANDING_URL=http://localhost:5180`. Landing uses `VITE_APP_URL=http://localhost:5190`. Restart the affected process after editing its environment. Preserve the database, private uploads, backups, generated `backend/.pgpassword` and local environment files outside Git.

## 4. Start the applications

With the database running, open **three terminals** in the FarmOps directory. Leave each process running.

| Terminal | Command | Open |
|---|---|---|
| 1 — API | `npm run dev:api` | [Swagger API documentation](http://localhost:3100/api/docs) · API base `http://localhost:3100/api` |
| 2 — application | `npm run dev:web` | [Log in](http://localhost:5190/login) · [Register](http://localhost:5190/register) |
| 3 — public site | `npm run dev:landing` | [FarmOps landing page](http://localhost:5180) |

## 5. Create accounts and sign in

**First Super Admin.** After migrations, open a fourth terminal and run `npm run provision:super-admin`. Enter your name, email and a unique password at the hidden password prompt. Use at least eight characters, including a letter and a digit, with no leading or trailing spaces and at most 72 UTF-8 bytes. Save the password in your password manager. The command refuses to provision a second Super Admin. Sign in through the application login page.

**Staff.** As Super Admin, open **Accounts**, create a staff account and select its role (Verification Admin, Operations Admin, Technical Admin or customer support agent). Give the recipient their temporary password privately and ask them to change it in **Account** after logging in.

**Public roles.** Choose a role on the registration page, create the account and follow its onboarding prompts. To exercise the entire farmer journey on an empty installation, onboard a supervisor first.

1. **Supervisor** — Complete the application with workplace location and supporting documents. A Super Admin or Verification Admin reviews it under **Supervisor verification**. If rejected, correct the application and resubmit after the cooldown. After approval, make a supervision plan available under **Supervision plans**.
2. **Farmer** — Complete the farmer profile and locate the farm. Choose a plan from a verified supervisor within the configured radius and submit the request. The supervisor accepts it under **Requests**. Return as the farmer and complete demo checkout to activate the subscription and unlock the dashboard. Expiry makes the farm read-only until renewal.
3. **Worker** — Register as a Worker and complete the worker profile to enter the worker portal.

## 6. Test, build and restart

Use a **dedicated local development cluster** for the full suite. Backend integration tests create and forcibly drop fixed-name test databases on the server in `DATABASE_URL`. The configured role needs permission to create databases. Keep valuable data off that test server.

```sh
npm test
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix landing run build
```

The root test command builds and tests the backend, then runs frontend tests. The frontend tests alone run with `npm --prefix frontend test`. Each production build writes to that package's `dist/`.

**Stop:** Press Ctrl+C in each of the three server terminals. For the project-local cluster, run `npm run db:stop`. An independently managed database can stay running or be stopped through its service manager.

**Restart:** Run `npm run db:start` for the project-local cluster, or start your PostgreSQL service for setup B. Run `npm run db:migrate` after pulling migration changes, then repeat the three startup commands. Existing accounts and data persist between runs.

## Troubleshooting

| Symptom | What to check |
|---|---|
| PostgreSQL tools missing | Check version 17 is installed, including the server binaries. On Unix set `PGBIN` to the actual bin directory. On native Windows follow setup B. |
| Connection refused or password authentication failed | Check the database is running and compare the host, port, database and encoded password with `backend/.env`. The helper uses 55433, while many installed services use 5432. For the helper run `npm --prefix backend run db:status` and inspect `backend/.pgdata/server.log`. |
| Table missing or login fails on a fresh database | Run migrations against the intended database, then provision or register an account. A fresh database has no default login. |
| Port already in use | Stop the previous FarmOps process with Ctrl+C. Identify another listener using `lsof -i :5190` on macOS, `ss -ltnp` on Linux or `Get-NetTCPConnection -LocalPort 5190` in PowerShell. Substitute the reported port. If 55433 belongs to another database, use setup B on a free port. |
| Vite/Nest missing or engine error | Verify Node and npm versions, then repeat the three per-package `npm ci` commands. If PowerShell blocks npm.ps1, use `npm.cmd` in place of `npm`. |
| Invalid environment or browser cannot reach API | Verify file names (especially accidental `.env.txt`), secret length, API URL including `/api`, and exact allowed origin. Use `localhost` consistently in the browser. Restart changed services. |
| No supervision plans or checkout disabled | Check supervisor approval, workplace and farm coordinates, discovery radius, available plans and request acceptance. Set `PAYMENT_DEMO=true` for local checkout and restart the API. |
