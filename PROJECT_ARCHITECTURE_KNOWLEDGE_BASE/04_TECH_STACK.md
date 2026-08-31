# 04 — Tech Stack

Everything listed here is **observed in `backend/package.json`, `backend/src/main.ts`, or `frontend/api-client.js`**. No assumptions.

## Backend

### Runtime
- Node.js (assumed 18+; required for NestJS 10). Specific version is not pinned in the repo.
- TypeScript `^5.1.3`.

### Framework
- `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` — all `^10.0.0`.
- `@nestjs/platform-socket.io` `^10.4.22` and `@nestjs/websockets` `^10.4.22` — Socket.IO integration.
- `socket.io` `^4.8.3` — server side.
- `helmet` `^8.3.0` — security headers.
- `rxjs` `^7.8.2`.

### Persistence (declared)
- `@nestjs/typeorm` `^11.0.1`, `typeorm` `^0.3.28`, `pg` `^8.20.0`. **Not wired in `app.module.ts` — dead code.**
- Actual runtime persistence: a JSON file via `fs.writeFileSync` (`backend/src/common/data-file.ts`).

### Auth
- `@nestjs/passport` `^10.0.3`, `passport` `^0.7.0`.
- `passport-jwt` `^4.0.1`, `passport-local` `^1.0.0`.
- `@nestjs/jwt` `^10.2.0`, `jsonwebtoken` `^9.0.2`.
- `bcryptjs` `^2.4.3` for password hashing.

### Validation
- `class-validator` `^0.14.0`, `class-transformer` `^0.5.1`. Used by global `ValidationPipe` and DTOs.

### API documentation
- `@nestjs/swagger` `^7.0.0`, `swagger-ui-express` `^5.0.0`. Served at `/api/docs`.

### Other
- `qrcode` `^1.5.4` (no obvious caller — likely a supervisor QR feature that isn't fully wired).
- `reflect-metadata` `^0.1.13`.

## Frontend

- Plain HTML + vanilla JavaScript. **No framework.**
- `api-client.js` is the single SDK (852 lines, ~28 KB).
- Socket.IO client is loaded from `/socket.io/socket.io.js` (served by the backend) with a CDN fallback.
- No bundler, no npm runtime dependencies. `frontend/package-lock.json` exists but no `frontend/package.json`.
- Two helper scripts: `figma-api.js`, `figma-example.js` (development-only, not used by the app).

## Tooling

- `@nestjs/cli` `^10.0.0` — `nest build`, `nest start`.
- ESLint `^8.42.0` + `@typescript-eslint` and `prettier`.
- Jest `^29.5.0` + `ts-jest`, `supertest` for unit tests.
- `start.sh` (POSIX) and `start.bat` (Windows) for local launch.

## OS-level utilities used

- `node`, `npm` (required by `start.sh`).
- `python3` (optional helper inside `start.sh` for free-port detection).
- `curl` (used to poll readiness).
- `pgrep`, `kill` (used by `start.sh stop`).

## What is NOT in the stack

- No React / Vue / Angular / Svelte.
- No Redux, Zustand, Pinia.
- No Tailwind / Bootstrap CSS framework. (Pages use inline styles.)
- No GraphQL.
- No message broker (RabbitMQ, Kafka, Redis pub/sub).
- No real database engine.
- No container files (Dockerfile, docker-compose.yml).
- No CI/CD.
- No external analytics, Sentry, Datadog, etc.
