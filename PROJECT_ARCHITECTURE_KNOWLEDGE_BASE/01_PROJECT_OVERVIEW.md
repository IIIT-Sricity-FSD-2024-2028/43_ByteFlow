# 01 — Project Overview

## Fact vs Inference

- All facts in this document were extracted from `README.md`, `start.sh`, the contents of `backend/src/`, and the top-level structure of `frontend/`.
- Where the README claims something that the code contradicts, the **code wins** and is noted explicitly.

---

## 1. What this project does

ByteFlow is a **single-deployment web application** for managing a small farm operation. It centralises:

- crop planning and crop timelines
- worker task assignment
- attendance and wages
- leave management
- resource inventory (seeds, fertilizers, pesticides, equipment)
- issue reporting
- messaging between supervisor and farmer
- supervisor verification and supervision-plan selection
- financial records
- an agricultural product catalogue (`agribazaar`) for the marketplace concept

It is built for **three primary user roles** (and one admin role):

| Role | What they do |
| --- | --- |
| `Superuser` (a.k.a. admin) | Approves supervisors, manages users, oversees the platform |
| `Supervisor` | Monitors farmers, performs inspections, sends suggestions, manages supervision plan capacity |
| `Farmer` | Plans crops, assigns tasks, tracks finance, reports issues, finds supervisors |
| `Worker` | Views tasks, checks in/out, applies for leave, sees wages |

Source: `backend/src/common/enums/role.enum.ts`.

## 2. Why it exists

The README frames it as a university FDFED project ("Farm Operations & Activity Management Platform"). The architectural goal is to demonstrate:

- A NestJS backend with clearly separated modules
- A role-aware frontend
- A single-binary deployment (one process serves API + static UI)
- Real-time updates via Socket.IO
- File uploads with safety checks
- Authentication and role-based access control

## 3. Main users / actors

- **Farmers** — primary operators.
- **Workers** — labour on the farm.
- **Supervisors** — agricultural advisors who oversee multiple farmers under a paid plan.
- **Superusers** — the platform administrators.

## 4. Major features (per role)

### Farmer
- Crop planning (`/api/crops`)
- Crop timeline (`/api/crops/:id/timeline`, `/confirm`, `/request`)
- Task assignment to workers (`/api/tasks`)
- Resource management (`/api/resources`)
- Worker management and linking (`/api/users/link-worker`)
- Attendance, wages, leaves (read-only for farmer, write for worker)
- Finance tracker (`/api/finance`)
- Issue reporting (`/api/issues`)
- Supervisor discovery and request (`/api/supervisions/*`)
- Onboarding status (`/api/onboarding/status`)
- Payment flow (`/api/payments/*`)

### Supervisor
- Inspection management (`/api/inspections`, `/api/inspections/requests/*`)
- Suggestion authoring (`/api/suggestions`)
- Plan management (`/api/plans/supervisor/:id`)
- Messaging farmers (`/api/messages`)
- Approve/reject worker attendance and leave
- Receive supervision requests from farmers

### Worker
- View assigned tasks (`/api/tasks/worker/:id`)
- Check in / check out (`/api/attendance/check-in`, `/check-out`)
- Apply for leave (`/api/leaves`)
- View wages (`/api/wages/:id`)
- Report issues (`/api/issues`)

### Superuser
- User management (`/api/users`)
- Approve / reject supervisor registrations (`/api/verifications/supervisors/*`)
- Approve / reject pending users (`/api/users/pending-approvals`)
- Global analytics (`/api/analytics/report`)
- Global finance view

## 5. Overall architecture (1-line)

A **single-process, modular-monolith NestJS application** that also serves the static HTML/JS frontend, with a JSON file standing in for a database and a Socket.IO gateway for real-time push.

Detailed in `03_ARCHITECTURE.md`.

## 6. Frontend technology

- **Plain HTML + vanilla JavaScript** (no framework).
- One `api-client.js` file (`frontend/api-client.js`, 852 lines) acts as the API SDK and the Socket.IO client wrapper.
- Pages are individual sub-folders named after the page (e.g. `frontend/login/`, `frontend/dashboard/`, `frontend/add-fertilizer/`). Each folder contains an `index.html` with its own inline scripts and styles.
- State is held in `localStorage` and in-memory DOM. There is no Redux, no Vue, no React.
- Source: file count and naming pattern under `frontend/`. Confirmed by reading `frontend/api-client.js` and `frontend/global/index.html` (existence checked via `ls`).

## 7. Backend technology

- **NestJS 10** on **Node.js** with **TypeScript 5.1**.
- `backend/src/main.ts` bootstraps the app, registers Helmet, CORS, global `ValidationPipe`, Swagger, static asset serving, and the JSON logger.
- 24 feature modules. See `07_BACKEND_ARCHITECTURE.md`.

## 8. Database

**None, in the production sense.**

- Persistence = a single JSON file at `backend/data/byteflow-data.json` (`backend/src/common/data-file.ts` lines 5–6).
- The in-memory store is initialised in `backend/src/common/data-store.ts` (`initStore()`).
- TypeORM is in `package.json` (`@nestjs/typeorm`, `typeorm`, `pg`) **and** `@Entity` classes exist under each `entities/` directory, but **they are not registered** with `TypeOrmModule.forRoot()` anywhere. Audit confirms these are dead code.

## 9. Authentication

- **JWT** signed with `JWT_SECRET` from `.env`.
- Login: `POST /api/auth/login` accepts email **or** phone + password.
- Password hashing: `bcryptjs`.
- One endpoint enforces JWT: `GET /api/auth/me` (`JwtAuthGuard`).
- Source: `backend/src/auth/auth.service.ts`, `backend/src/auth/strategies/jwt.strategy.ts`, `backend/src/auth/guards/jwt-auth.guard.ts`.

## 10. Authorization

- **Custom header-based RBAC** for every business endpoint via `RolesGuard`.
- Requires headers `x-role` and `x-user-id`.
- `RolesGuard` then re-reads the user from the JSON store and verifies the role matches, preventing simple header spoofing.
- `Roles(...)` decorator on controller methods declares required roles.
- Source: `backend/src/common/guards/roles.guard.ts`, `backend/src/common/decorators/roles.decorator.ts`.

## 11. Middleware

- Global **request logger** (file-based) is registered only for `UsersController`, `TasksController`, `CropsController`, and `PresenceController`. `presence/online` is explicitly excluded (`app.module.ts:90-96`).
- Global **rate limiter** (100 req/min/IP) exists but is **not registered** in `app.module.ts` (file exists, class is never bound).
- Global **Helmet** is on (with CSP disabled).
- Source: `backend/src/app.module.ts`, `backend/src/common/middleware/*`.

## 12. RPC / service communication

- **None.** Service-to-service is plain NestJS constructor injection.
- The only non-HTTP transport is **Socket.IO** for real-time events (`backend/src/common/gateways/broadcast.gateway.ts`).

## 13. External services

- **None** in production. No payment gateway, no email, no SMS, no analytics. `PaymentsService` is a stub that records intent only.
- See `26_EXTERNAL_INTEGRATIONS.md`.

## 14. How the major components communicate

```
Browser (HTML/JS)
   │ HTTP
   ▼
NestJS Controllers  ──► Services ──► in-memory store ──► JSON file
   │                                         ▲
   │  via APP_INTERCEPTOR                     │
   └──► ResponseInterceptor wraps every reply in { success, data, message }
                                                ▲
                       Socket.IO gateway ◄──────┘
                       (pushes users/tasks/crops/resources/issues/attendance changes)
```

## 15. Where to start reading the source code

If you want to trace a real request, start here:

1. `backend/src/main.ts` — bootstrap
2. `backend/src/app.module.ts` — module wiring
3. `backend/src/auth/auth.controller.ts` — simplest controller
4. `backend/src/auth/auth.service.ts` — sees the JSON store
5. `backend/src/common/data-store.ts` — the "database"
6. `frontend/api-client.js` — the only frontend ↔ backend bridge
7. `frontend/global/index.html` — the entry page

---

## 30-second pitch

> "ByteFlow is a NestJS-based farm operations platform. The backend serves both the JSON API at `/api/*` and the static HTML/JS frontend from one port. We persist data to a JSON file rather than a relational database. Authentication uses JWT on `/api/auth`, while every business route is protected by a custom `RolesGuard` that verifies `x-role` and `x-user-id` headers against the in-memory store. Real-time updates are pushed via a single Socket.IO gateway. The system has 24 feature modules covering users, tasks, crops, resources, issues, attendance, wages, leaves, messages, inspections, suggestions, finance, verifications, plans, supervisions, agribazaar, analytics, onboarding, payments, and uploads."
