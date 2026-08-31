# ByteFlow — Project Architecture Knowledge Base

> A complete, source-grounded reverse-engineering of the **ByteFlow Farm Operations & Activity Management Platform**.

This folder is your **viva survival kit**. Every claim inside is tied back to a real file path in the repository. Where a feature is missing, this folder says so explicitly. Where something is inferred, it is labeled as inference.

---

## How to use this folder

Read the documents in the order below for the fastest path to understanding the system. Each step builds on the previous one.

```
START HERE (00_START_HERE.md)
  ↓
01_PROJECT_OVERVIEW  →  what the product is
  ↓
02_COMPLETE_PROJECT_STRUCTURE  →  where things live on disk
  ↓
03_ARCHITECTURE  →  how the layers fit together
  ↓
06_FRONTEND_ARCHITECTURE  →  how the browser talks to the API
  ↓
07_BACKEND_ARCHITECTURE  →  NestJS modules, controllers, services
  ↓
08_API_ARCHITECTURE  +  api/00_API_INDEX.md  →  every endpoint
  ↓
09_DATABASE_ARCHITECTURE  →  JSON file persistence (NOT a real DB)
  ↓
10_AUTHENTICATION  →  JWT + custom header auth
  ↓
11_AUTHORIZATION_RBAC  →  roles guard, x-role + x-user-id headers
  ↓
12_MIDDLEWARE  →  request logger, rate limiter
  ↓
19_REQUEST_RESPONSE_LIFECYCLE  →  a real request traced end to end
  ↓
flows/  →  major user journeys
  ↓
diagrams/  →  visual maps
  ↓
viva/  →  practice Q&A
```

---

## 30-second pitch (for "Explain your project")

> "ByteFlow is a single-origin web application for a small-to-medium farm. NestJS serves both the JSON API and the static HTML/JS frontend from the same port. State is persisted to a JSON file on disk — there is no real database. Authentication is JWT for `/auth/*` and an unusual custom-header scheme (`x-role` + `x-user-id`) validated by `RolesGuard` for every business endpoint. Real-time updates use a single Socket.IO gateway. Major modules are users, tasks, crops, resources, issues, attendance, wages, leaves, messages, inspections, suggestions, finance, verifications, plans, supervisions, agribazaar, analytics, onboarding, payments, and uploads."

---

## Critical reality checks (read these BEFORE the viva)

1. **There is no production database.** Persistence is a JSON file at `backend/data/byteflow-data.json`, mutated in memory by `backend/src/common/data-store.ts`. The TypeORM entities exist but the project never actually wires them up — see `audit-report/19-independent-audit.md` ("TypeORM entities remain dead code").
2. **Authorization is custom-header based for most endpoints.** `RolesGuard` reads `x-role` and `x-user-id` and looks the user up in the JSON store. JWT is only enforced on `GET /api/auth/me` via `JwtAuthGuard`.
3. **`GET /api/users` has no `@Roles()` decorator** — anyone with the headers can list every user, including password hashes if `sanitizeUser` is bypassed. This is finding F-001 in the audit.
4. **Uploaded files are not served.** `main.ts` mounts `frontend/` as a static directory but **does not** mount `uploads/`. So `POST /api/upload` succeeds but the returned URL 404s. Finding F-002.
5. **Helmet is on but CSP is intentionally disabled** because the legacy frontend has inline scripts.
6. **There is a global rate limiter** (100 req/min/IP) and a **global validation pipe** (whitelist + forbidNonWhitelisted).
7. **There is no RPC.** Service-to-service communication is just NestJS provider injection. The only "other transport" is Socket.IO.
8. **All entities, request/response shapes, and seed data are hand-written TypeScript** in `data-store.ts` — there is no schema migration system.

These eight points are what the audit grader cares about. If you can defend each, you will pass.

---

## Document index

### Core architecture
- [00_START_HERE.md](./00_START_HERE.md) — this file
- [01_PROJECT_OVERVIEW.md](./01_PROJECT_OVERVIEW.md) — purpose, actors, features
- [02_COMPLETE_PROJECT_STRUCTURE.md](./02_COMPLETE_PROJECT_STRUCTURE.md) — directory tree explained
- [03_ARCHITECTURE.md](./03_ARCHITECTURE.md) — layered architecture
- [04_TECH_STACK.md](./04_TECH_STACK.md) — what is actually installed
- [05_MODULE_ARCHITECTURE.md](./05_MODULE_ARCHITECTURE.md) — module map

### Frontend
- [06_FRONTEND_ARCHITECTURE.md](./06_FRONTEND_ARCHITECTURE.md)
- [22_FRONTEND_BACKEND_COMMUNICATION.md](./22_FRONTEND_BACKEND_COMMUNICATION.md)

### Backend
- [07_BACKEND_ARCHITECTURE.md](./07_BACKEND_ARCHITECTURE.md)

### Cross-cutting backend features
- [12_MIDDLEWARE.md](./12_MIDDLEWARE.md) — request-logger, rate-limit
- [13_GUARDS.md](./13_GUARDS.md) — JwtAuthGuard, RolesGuard, FarmerOnboardingGuard
- [14_INTERCEPTORS.md](./14_INTERCEPTORS.md) — ResponseInterceptor
- [15_PIPES_VALIDATION.md](./15_PIPES_VALIDATION.md)
- [16_EXCEPTION_HANDLING.md](./16_EXCEPTION_HANDLING.md)
- [10_AUTHENTICATION.md](./10_AUTHENTICATION.md)
- [11_AUTHORIZATION_RBAC.md](./11_AUTHORIZATION_RBAC.md)
- [17_RPC_ARCHITECTURE.md](./17_RPC_ARCHITECTURE.md)
- [18_SERVICE_COMMUNICATION.md](./18_SERVICE_COMMUNICATION.md)

### API
- [08_API_ARCHITECTURE.md](./08_API_ARCHITECTURE.md)
- [api/00_API_INDEX.md](./api/00_API_INDEX.md) — every endpoint with file refs
- [api/01_ENDPOINTS.md](./api/01_ENDPOINTS.md) — endpoint detail table

### Data
- [09_DATABASE_ARCHITECTURE.md](./09_DATABASE_ARCHITECTURE.md)
- [database/00_DATABASE_OVERVIEW.md](./database/00_DATABASE_OVERVIEW.md)
- [23_DATABASE_QUERY_FLOW.md](./23_DATABASE_QUERY_FLOW.md)

### Flows
- [19_REQUEST_RESPONSE_LIFECYCLE.md](./19_REQUEST_RESPONSE_LIFECYCLE.md)
- [20_DATA_FLOW.md](./20_DATA_FLOW.md)
- [flows/01_LOGIN_FLOW.md](./flows/01_LOGIN_FLOW.md)
- [flows/02_AUTHENTICATED_REQUEST_FLOW.md](./flows/02_AUTHENTICATED_REQUEST_FLOW.md)
- [flows/03_REGISTRATION_FLOW.md](./flows/03_REGISTRATION_FLOW.md)
- [flows/04_CREATE_TASK_FLOW.md](./flows/04_CREATE_TASK_FLOW.md)
- [flows/05_ATTENDANCE_CHECKIN_FLOW.md](./flows/05_ATTENDANCE_CHECKIN_FLOW.md)
- [flows/06_SUPERVISION_DISCOVERY_FLOW.md](./flows/06_SUPERVISION_DISCOVERY_FLOW.md)
- [flows/07_FILE_UPLOAD_FLOW.md](./flows/07_FILE_UPLOAD_FLOW.md)

### Quality, security, operations
- [25_FILE_UPLOAD_FLOW.md](./25_FILE_UPLOAD_FLOW.md)
- [26_EXTERNAL_INTEGRATIONS.md](./26_EXTERNAL_INTEGRATIONS.md)
- [27_CONFIGURATION_ENVIRONMENT.md](./27_CONFIGURATION_ENVIRONMENT.md)
- [28_DEPENDENCIES.md](./28_DEPENDENCIES.md)
- [29_DESIGN_PATTERNS.md](./29_DESIGN_PATTERNS.md)
- [30_SECURITY_ARCHITECTURE.md](./30_SECURITY_ARCHITECTURE.md)
- [31_TESTING_ARCHITECTURE.md](./31_TESTING_ARCHITECTURE.md)
- [32_DEPLOYMENT_ARCHITECTURE.md](./32_DEPLOYMENT_ARCHITECTURE.md)
- [33_PERFORMANCE.md](./33_PERFORMANCE.md)
- [34_LOGGING_MONITORING.md](./34_LOGGING_MONITORING.md)
- [35_ARCHITECTURAL_DECISIONS.md](./35_ARCHITECTURAL_DECISIONS.md)
- [36_TECHNICAL_DEBT.md](./36_TECHNICAL_DEBT.md)
- [37_SECURITY_WEAKNESSES.md](./37_SECURITY_WEAKNESSES.md)
- [38_IMPLEMENTATION_GAPS.md](./38_IMPLEMENTATION_GAPS.md)

### Reference / index
- [40_CALL_GRAPH.md](./40_CALL_GRAPH.md)
- [41_API_DATABASE_MAPPING.md](./41_API_DATABASE_MAPPING.md)
- [42_FEATURE_FILE_MAPPING.md](./42_FEATURE_FILE_MAPPING.md)
- [43_DEBUGGING_TRACE_GUIDE.md](./43_DEBUGGING_TRACE_GUIDE.md)
- [44_TEACH_ME_THE_PROJECT.md](./44_TEACH_ME_THE_PROJECT.md)
- [99_DOCUMENTATION_AUDIT.md](./99_DOCUMENTATION_AUDIT.md)

### Viva
- [viva/00_VIVA_MASTER_GUIDE.md](./viva/00_VIVA_MASTER_GUIDE.md)
- [viva/01_ARCHITECTURE_QUESTIONS.md](./viva/01_ARCHITECTURE_QUESTIONS.md)
- [viva/02_API_QUESTIONS.md](./viva/02_API_QUESTIONS.md)
- [viva/03_MIDDLEWARE_QUESTIONS.md](./viva/03_MIDDLEWARE_QUESTIONS.md)
- [viva/04_AUTH_RBAC_QUESTIONS.md](./viva/04_AUTH_RBAC_QUESTIONS.md)
- [viva/05_DATABASE_QUESTIONS.md](./viva/05_DATABASE_QUESTIONS.md)
- [viva/06_RPC_QUESTIONS.md](./viva/06_RPC_QUESTIONS.md)
- [viva/07_WORKFLOW_QUESTIONS.md](./viva/07_WORKFLOW_QUESTIONS.md)
- [viva/08_SECURITY_QUESTIONS.md](./viva/08_SECURITY_QUESTIONS.md)
- [viva/09_TRICK_QUESTIONS.md](./viva/09_TRICK_QUESTIONS.md)
- [viva/10_RAPID_FIRE.md](./viva/10_RAPID_FIRE.md)

### Diagrams (Mermaid)
- [diagrams/system-architecture.md](./diagrams/system-architecture.md)
- [diagrams/request-flow.md](./diagrams/request-flow.md)
- [diagrams/authentication-flow.md](./diagrams/authentication-flow.md)
- [diagrams/authorization-flow.md](./diagrams/authorization-flow.md)
- [diagrams/middleware-lifecycle.md](./diagrams/middleware-lifecycle.md)
- [diagrams/database-flow.md](./diagrams/database-flow.md)
- [diagrams/service-communication.md](./diagrams/service-communication.md)
- [diagrams/realtime-flow.md](./diagrams/realtime-flow.md)

---

## If you have only 30 minutes

Read these files **in this order** (in front of the professor if needed):

1. `02_COMPLETE_PROJECT_STRUCTURE.md`
2. `03_ARCHITECTURE.md`
3. `09_DATABASE_ARCHITECTURE.md` (so you can honestly say "JSON file, not Postgres")
4. `10_AUTHENTICATION.md`
5. `11_AUTHORIZATION_RBAC.md` (the custom header scheme)
6. `12_MIDDLEWARE.md`
7. `19_REQUEST_RESPONSE_LIFECYCLE.md`
8. `viva/09_TRICK_QUESTIONS.md`

If you only have 5 minutes, just read `01_PROJECT_OVERVIEW.md` and `viva/10_RAPID_FIRE.md`.
