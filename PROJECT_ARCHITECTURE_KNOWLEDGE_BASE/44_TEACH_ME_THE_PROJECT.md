# 44 — Teach Me The Project

A progressive deep-dive. Each level adds depth.

## Level 1 — 5 minutes

ByteFlow is a NestJS web app for managing a small farm. The backend and the static HTML/JS frontend are served from the same Node process on a single port. State is held in memory and persisted to a JSON file. There is no relational database. Users log in with email or phone + password and get a JWT. Business endpoints use a custom header scheme (`x-role` and `x-user-id`) instead of JWT for authorization. A Socket.IO gateway pushes change events (e.g. "a new task was created") to connected clients. There are 24 feature modules. The seed data includes one Superuser, one Supervisor, one Farmer, and two Workers.

## Level 2 — 15 minutes

Add the major components:

- **Bootstrap**: `backend/src/main.ts` wires Helmet, CORS, JSON body parsing, global `ValidationPipe`, Swagger, static frontend serving, and starts the NestJS app.
- **Root module**: `backend/src/app.module.ts` imports the 24 feature modules and registers a global `ResponseInterceptor` and a global `ValidationExceptionFilter`. It also binds `RequestLoggingMiddleware` to 4 controllers.
- **Authentication**: `backend/src/auth/` has the JWT issue/verify, login, register, and a `JwtAuthGuard` for `GET /auth/me`.
- **Authorization**: `backend/src/common/guards/roles.guard.ts` reads `x-role` + `x-user-id`, re-checks the user, and applies `@Roles(...)` metadata.
- **Persistence**: `backend/src/common/data-store.ts` and `data-file.ts` provide the in-memory store and JSON file IO.
- **Frontend SDK**: `frontend/api-client.js` is the only piece of frontend code that talks to the backend. It also manages the JWT in `localStorage`, the role/user-id headers, and the Socket.IO connection.

## Level 3 — 30 minutes

Add the architecture:

- **Layered**: controller → service → repository → in-memory store → JSON file.
- **Module per feature**: each business domain has its own folder under `backend/src/`.
- **DTO + Validation**: every input is a class-validated DTO; the global `ValidationPipe` enforces them.
- **Response envelope**: every successful response is wrapped by `ResponseInterceptor` into `{ success, data, message }`.
- **Error envelope**: every error is shaped by `ValidationExceptionFilter` into `{ success, data: null, message, errors? }`.
- **Real-time**: `BroadcastGateway` is a Socket.IO server; services call `broadcastXxxChange(...)` after a mutation, and the gateway fans out to room-based subscribers.
- **Frontend routing**: the backend serves the entire `frontend/` directory as static; each page is its own folder. Routing is purely URL → folder.
- **Why this works**: small surface, in-memory, file-backed, no distributed concerns, easy to demo end-to-end.

## Level 4 — 1 hour

Add API + backend + database detail:

- **API surface**: ~120 REST endpoints under `/api/*`. Documented in Swagger at `/api/docs`. Three endpoints have explicit role decorators: `GET /users/farmers/overview` (Supervisor), `GET /api/...` (etc.). All others rely on `RolesGuard` short-circuiting when no `@Roles()` is set.
- **Backend modules**: auth, users, farmers, tasks, crops, resources, issues, attendance, wages, leaves, messages, inspections, suggestions, finance, verifications, plans, supervisions, agribazaar, analytics, onboarding, payments, upload, presence, common.
- **In-memory store**: 17 arrays plus ID counters. No relations enforced, no indexes, no transactions.
- **File IO**: `fs.writeFileSync` on every mutation. Synchronous and blocking. The file grows with usage.
- **DTOs**: many, but not all controllers declare them. Where they exist, `class-validator` enforces the contract.
- **WebSocket protocol**: see `18_SERVICE_COMMUNICATION.md`.

## Level 5 — 2 hours

Add auth + RBAC + middleware + workflows:

- **Auth flow**: see `flows/01_LOGIN_FLOW.md` and `flows/02_AUTHENTICATED_REQUEST_FLOW.md`.
- **RBAC**: see `11_AUTHORIZATION_RBAC.md`. The custom-header scheme is the most interesting thing in the system.
- **Middleware**: see `12_MIDDLEWARE.md`. There is only one active middleware (request logger) and one that exists but is not wired (rate limit).
- **Exception handling**: see `16_EXCEPTION_HANDLING.md`. One global filter handles everything; unknown errors are turned into safe 500s.
- **Validation**: see `15_PIPES_VALIDATION.md`. Global pipe; DTO-driven; rejects unknown extra fields.
- **Workflows**: see `flows/`. The major ones are registration, login, task creation, attendance check-in, supervision discovery, and file upload.

## Level 6 — Deep dive

Read these files in order:

1. `backend/src/main.ts` — bootstrap.
2. `backend/src/app.module.ts` — module graph.
3. `backend/src/common/data-store.ts` — the "database".
4. `backend/src/common/data-file.ts` — JSON IO.
5. `backend/src/auth/auth.service.ts` — auth flow.
6. `backend/src/common/guards/roles.guard.ts` — authz.
7. `backend/src/common/interceptors/response.interceptor.ts` — response shaping.
8. `backend/src/common/filters/validation-exception.filter.ts` — error shaping.
9. `backend/src/common/middleware/request-logger.middleware.ts` — request log.
10. `backend/src/common/gateways/broadcast.gateway.ts` — WebSocket fan-out.
11. `backend/src/users/users.controller.ts` + `users.service.ts` + `users.repository.ts` — canonical feature module.
12. `backend/src/upload/upload.controller.ts` + `upload.service.ts` — file upload.
13. `frontend/api-client.js` — the SDK.

Then read the audit (`audit-report/19-independent-audit.md`) for the F-001 / F-002 / F-003 findings and the score matrix.
