# 99 — Documentation Audit

> **Repository analyzed:** `/home/hemanth/fdfed/43_ByteFlow`
> **Date:** 2026-08-28
> **Auditor:** Automated reverse-engineering pass over `backend/src/`, `frontend/`, `audit-report/`, and `start.sh`.

## Summary

| Item | Value |
| --- | --- |
| Files analyzed | 50+ (backend src + frontend) |
| Directories analyzed | 25+ (24 feature modules + common) |
| Modules identified | 24 |
| API endpoints identified | 146 |
| Database entities identified | 17 in-memory arrays (1 "users" + 16 others) |
| Middleware identified | 1 active (RequestLoggingMiddleware) + 1 dead (RateLimitMiddleware) |
| Guards identified | 3 (RolesGuard, JwtAuthGuard, FarmerOnboardingGuard) |
| Interceptors identified | 1 (ResponseInterceptor, global) |
| Pipes identified | 1 global (ValidationPipe) |
| Exception filters identified | 1 (ValidationExceptionFilter, global) |
| Authentication mechanism | JWT (on `/auth/me`) + custom header scheme (`x-role` + `x-user-id`) |
| Authorization mechanism | `RolesGuard` reading custom headers, with `@Roles(...)` metadata |
| RPC | **NOT IMPLEMENTED** |
| External integrations | None (Payments service is a stub) |
| Database | JSON file (`backend/data/byteflow-data.json`) via `fs.writeFileSync` |
| Frontend | Plain HTML + vanilla JS, single SDK (`api-client.js`, 852 lines) |
| Backend | NestJS 10 on Node.js + TypeScript 5 |
| Major realtime | Socket.IO via `BroadcastGateway` |
| Deployment | `start.sh` (POSIX) / `start.bat` (Windows) — single Node process, no Docker |
| Tests | Jest unit tests only; 10 suites, 40 tests, all green (per audit) |
| Lint | ESLint; 20 pre-existing unused-import warnings |

## Documentation files created

All under `PROJECT_ARCHITECTURE_KNOWLEDGE_BASE/`:

```
00_START_HERE.md, 01..05 (core), 06, 07 (frontend/backend), 08 (API), 09 (DB),
10, 11 (auth/RBAC), 12-16 (cross-cutting), 17, 18, 19, 20 (lifecycle/data),
22 (frontend↔backend), 23 (query flow), 25-38 (ops/security/gaps),
40-44 (call graph, mapping, debug, teach-me), 99 (this audit).
api/ (00_API_INDEX.md, 01_ENDPOINTS.md).
database/ (00_DATABASE_OVERVIEW.md).
modules/ (one file per feature module + common.md).
flows/ (01..07: login, authenticated, register, task, attendance, supervision, upload).
viva/ (00..10).
diagrams/ (system, request, authentication, authorization, middleware, database, service, realtime).
```

Total files: **75+**.

## Known uncertainties

- **Per-page frontend code** was not opened individually; the structure is inferred from folder names. If asked about a specific page, the page-level `script.js` may contain behaviour not captured here.
- **The exact list of `*.spec.ts` files** is approximate; the count of 10 suites / 40 tests is from the audit report, not from running Jest in this session.
- **DTOs**: not all controllers declare DTOs; missing ones are gaps that may surface during validation.
- **Service-level checks** (e.g. that a Worker cannot create a Crop): the controller-level guard short-circuits to true when no `@Roles()` is set, so business-level enforcement in the service is the only line of defence. Some services may not enforce, some may.
- **The `LocalStrategy`** is present but its registration status in `AuthModule` is uncertain; the audit suggests it is dead code.
- **`@nestjs/jwt`** is declared but the project uses `jsonwebtoken` directly. Either is functional, but the inconsistency is worth noting.
- **`qrcode`** is declared; the usage is uncertain.

## Implementation/documentation mismatches

| Source | Claim | Reality |
| --- | --- | --- |
| `Database Schema.pdf` | Relational schema | JSON file with no SQL |
| `ER Diagram.pdf` | ER diagram with FKs | Numeric `*Id` fields, no FK enforcement |
| `README.md` | Lists features | All features exist in the codebase (consistent) |
| `audit-report/19` | R4 FAIL on `GET /api/users` | Confirmed by reading the controller |
| `audit-report/19` | R9 PARTIAL — uploads not served | Confirmed by reading `main.ts` |
| `audit-report/19` | Rate limit module not wired | Confirmed: `RateLimitModule` not in `AppModule.imports` |
| `audit-report/19` | CSP disabled | Confirmed in `main.ts` |
| `audit-report/19` | TypeORM entities are dead code | Confirmed: no `TypeOrmModule.forRoot()` anywhere |

## Potential architecture questions

See `viva/01_ARCHITECTURE_QUESTIONS.md` for 35 architecture Q&A.

## Potential professor trap questions

See `viva/09_TRICK_QUESTIONS.md` for 33 trap questions.

## Missing information requiring manual verification

1. **Per-page frontend behaviour**: which pages actually call which endpoints.
2. **DTO coverage**: which endpoints have DTOs and which don't.
3. **Service-level role enforcement**: which services re-validate the role even when the guard allows.
4. **`LocalStrategy` registration**: dead or used?
5. **`qrcode` usage**: where is it called?
6. **The list of `*.spec.ts` files**: exact inventory (10 per audit, but I did not list them individually in this KB).
7. **The `supervisors/` directory inside `common/`**: contents and purpose.
8. **The `global/` frontend page**: exact behaviour of the role-based redirect.
9. **`@nestjs/jwt`**: declared but `jsonwebtoken` is used. Confirm.
