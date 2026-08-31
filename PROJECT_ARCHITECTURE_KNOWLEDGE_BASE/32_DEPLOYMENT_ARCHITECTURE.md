# 32 — Deployment Architecture

## Local development

The single supported launch path is `start.sh` (POSIX) or `start.bat` (Windows). The script:

1. Verifies `node` and `npm` are on PATH.
2. If `backend/node_modules` is missing, runs `npm install` in `backend/`.
3. Picks a free port starting from `$PORT` (default `8000`), up to 20 attempts.
4. Runs `cd backend && PORT=$port npm run start:dev` in the background, redirecting output to `.run/app.log`.
5. Polls `http://localhost:$port/global/index.html` until it returns 200 (up to 90s).
6. Prints demo credentials and the URLs.
7. On `Ctrl+C` or `stop`, kills the process tree and removes the PID file.

`start.bat` mirrors this for Windows.

## Production

There is **no production deployment configuration in the repository**:

- No `Dockerfile`.
- No `docker-compose.yml`.
- No Kubernetes/Helm manifests.
- No `ecosystem.config.js` (PM2).
- No CI/CD workflows.
- No reverse proxy config (nginx, Caddy, etc.).

The project is intended to be run via `start.sh` on a single machine.

## Build

`npm run build` invokes `nest build`, which compiles TypeScript to `backend/dist/`. `npm run start:prod` runs `node dist/main`.

## Process model

- Single Node.js process.
- No clustering, no `node --cluster`, no PM2.
- A crash takes down the entire app (including the in-memory store; on restart, the JSON file is reloaded).

## Port and process

- `PORT` env var → `main.ts` (default 3000).
- `start.sh` defaults to 8000 and tries 8000–8019.
- PID file: `.run/app.pid`.
- Log file: `.run/app.log` (script-level) + `backend/logs/app-*.log` + `backend/logs/error-*.log`.

## Static assets

- `app.useStaticAssets(path.join(__dirname, '..', '..', 'frontend'))` → frontend served at `/`.
- `backend/uploads/` is **not** served (audit F-002).

## Runtime requirements

- Node.js (version: inferred ≥18 because NestJS 10 requires Node 16+, modern features).
- File system write access to `backend/data/` and `backend/logs/`.
- A `JWT_SECRET` in `.env`.

## What the professor might ask

- **Q: How do you deploy this?**
  A: `start.sh` runs the server. For production, a Dockerfile that copies the project, runs `npm install --omit=dev`, builds, and starts `node dist/main`. A reverse proxy (nginx) would terminate TLS and forward to the Node process.
- **Q: How would you scale it horizontally?**
  A: The in-memory store and JSON file prevent horizontal scaling. The next step is to migrate to Postgres (TypeORM entities already exist), then you can run N Node processes behind a load balancer.
- **Q: Where is the configuration of the runtime?**
  A: `start.sh`, `start.bat`, `.env`, and the `PORT` / `JWT_SECRET` / `CORS_ORIGINS` env vars.
