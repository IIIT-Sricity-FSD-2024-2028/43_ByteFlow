# Common module (cross-cutting)

## Purpose

Cross-cutting concerns: guards, filters, interceptors, middleware, logging, enums, decorators, in-memory store, data file IO, broadcasting gateway.

## Files

- `backend/src/common/common.module.ts`
- `backend/src/common/index.ts`
- `backend/src/common/data-file.ts` — JSON file IO
- `backend/src/common/data-store.ts` — in-memory store + seed + init
- `backend/src/common/decorators/roles.decorator.ts` — `@Roles(...)` and `ROLES_KEY`
- `backend/src/common/enums/role.enum.ts` — `UserRole`
- `backend/src/common/enums/crop-status.enum.ts`
- `backend/src/common/enums/issue-status.enum.ts`
- `backend/src/common/enums/resource-type.enum.ts`
- `backend/src/common/enums/task-status.enum.ts`
- `backend/src/common/enums/index.ts`
- `backend/src/common/filters/validation-exception.filter.ts` — global filter
- `backend/src/common/filters/validation-exception.filter.spec.ts`
- `backend/src/common/gateways/broadcast.gateway.ts` — Socket.IO gateway
- `backend/src/common/guards/roles.guard.ts` — custom header RBAC guard
- `backend/src/common/interceptors/response.interceptor.ts` — global interceptor
- `backend/src/common/logging/file-logger.service.ts` — file logger
- `backend/src/common/logging/file-logger.service.spec.ts`
- `backend/src/common/logging/logging.module.ts`
- `backend/src/common/middleware/request-logger.middleware.ts` — request logger
- `backend/src/common/middleware/rate-limit.middleware.ts` — rate limiter (not wired)
- `backend/src/common/middleware/rate-limit.middleware.spec.ts`
- `backend/src/common/modules/rate-limit.module.ts` — declared, not in `AppModule.imports`
- `backend/src/common/supervisors/` — (likely empty/minor)
- `backend/src/common/utils/date.utils.ts`
- `backend/src/common/utils/sanitize.utils.ts`

## Key abstractions

| Abstraction | Purpose |
| --- | --- |
| `inMemoryStore` | The "database" |
| `loadData`, `saveData` | JSON file IO |
| `initStore` | Boot-time hydration |
| `UserRole` enum | The four roles |
| `ResponseInterceptor` | Envelope success responses |
| `ValidationExceptionFilter` | Envelope error responses |
| `RequestLoggingMiddleware` | Per-request log |
| `RateLimitMiddleware` | Throttle (not wired) |
| `RolesGuard` | Custom header RBAC |
| `BroadcastGateway` | Socket.IO fan-out |
| `FileLoggerService` | Rotating file logger |
