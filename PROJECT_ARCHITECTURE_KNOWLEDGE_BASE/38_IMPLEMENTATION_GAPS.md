# 38 — Implementation Gaps

A comparison of the **expected** architecture (per SRS, ER diagram, README) vs the **actual** implementation.

## Implemented

- All 24 backend modules exist and have routes.
- Authentication (login + register + JWT for `/auth/me`).
- Authorization via `RolesGuard` on most controllers.
- Real-time Socket.IO push for users/tasks/crops/resources/issues/attendance.
- File upload with MIME + extension + magic-number validation.
- Helmet, CORS, global `ValidationPipe`, global filter, global interceptor.
- File-based logging (request log + error log).
- Swagger at `/api/docs`.
- File-persisted JSON store.
- Seed data for one Superuser, one Supervisor, one Farmer, two Workers.

## Partially implemented

- **Database**: TypeORM entities and `pg` driver are declared but not wired.
- **Static serving of uploads**: `main.ts` serves `frontend/` but not `uploads/` (F-002).
- **Rate limiting**: middleware exists but `RateLimitModule` is not in `AppModule.imports`.
- **RBAC**: the `RolesGuard` is correct, but most routes lack `@Roles()`, so it short-circuits to `return true`.
- **CSP**: Helmet is on but CSP is disabled.
- **WebSocket CORS**: set to `*`.
- **Tests**: 10 unit-test suites, 40 tests, no e2e, no controller tests, no auth-flow tests.
- **Lint**: 20 pre-existing unused-import warnings, no CI gate.
- **Build**: works, but no production deployment artifacts.
- **Presence**: works in-memory, lost on restart.

## Missing

- Refresh tokens, password reset, email verification.
- Multi-factor authentication.
- Real payment gateway.
- Real-time collaboration (only one-way push).
- Pagination.
- Caching layer.
- Request IDs / tracing.
- Health endpoint.
- Metrics endpoint.
- CI/CD.
- Docker, Kubernetes, PM2.
- HTTPS.
- Production-ready seed-data handling (the seeds are in source).

## Broken

- `GET /api/users` returns full user list without role enforcement (F-001).
- Uploaded file URLs 404 (F-002).

## Unused / dead code

- `TypeORM` entities under every `entities/` directory.
- `LocalStrategy` (`backend/src/auth/strategies/local.strategy.ts`).
- `RateLimitModule` and `RateLimitMiddleware` (the class is registered as a provider in `app.module.ts`, but `RateLimitModule` is not in the imports array; the middleware is never bound).
- `passport-local` package.
- `pg`, `typeorm`, `@nestjs/typeorm` packages.
- `qrcode` (uncertain usage).
- `@nestjs/jwt` (the project uses `jsonwebtoken` directly).

## Documentation mismatch

- `README.md` and `start.sh` describe a clean, production-leaning system. The implementation is a development project with deliberate shortcuts.
- `Database Schema.pdf` and `ER Diagram.pdf` describe a relational schema. The implementation has no relational schema.
- Swagger annotations are present but partially out of sync (some DTOs lack decorators).

## How to present this in the viva

- Be candid: "This is a learning project. The architecture is sound; the missing pieces (database, deployment, security hardening) are explicit follow-ups that we have already planned."
- Use the gap list as a roadmap: "Here is what I would build next, in priority order."
