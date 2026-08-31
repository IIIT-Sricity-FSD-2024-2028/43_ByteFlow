# 12 — Middleware

## What exists

| Middleware | File | Status | Where registered |
| --- | --- | --- | --- |
| `RequestLoggingMiddleware` | `backend/src/common/middleware/request-logger.middleware.ts` | ACTIVE | `AppModule.configure()` — bound to `UsersController`, `TasksController`, `CropsController`, `PresenceController` |
| `RateLimitMiddleware` | `backend/src/common/middleware/rate-limit.middleware.ts` | DEAD CODE | Class exists; `RateLimitModule` declared in `app.module.ts:60` but never imported. Not bound to anything. |
| `helmet` | inline in `main.ts` | ACTIVE | App-wide (CSP disabled) |
| `cors` | inline in `main.ts` | ACTIVE | App-wide (allow-list driven by `CORS_ORIGINS`) |
| `json`, `urlencoded` body parsers | inline in `main.ts` | ACTIVE | App-wide (10MB limit) |

---

## `RequestLoggingMiddleware`

Source: `backend/src/common/middleware/request-logger.middleware.ts`.

### Purpose

Write one log line per completed HTTP request to `backend/logs/app-YYYY-MM-DD.log` via `FileLoggerService.logRequest`. Captures method, URL, status code, duration, `x-user-id`, and `x-role`.

### Registration

In `backend/src/app.module.ts`:

```ts
consumer
  .apply(RequestLoggingMiddleware)
  .exclude({ path: "presence/online", method: RequestMethod.GET })
  .forRoutes(
    UsersController,
    TasksController,
    CropsController,
    PresenceController,
  );
```

**This is the only NestJS middleware in the app, and it is bound to only 4 controllers.** Every other business controller (resources, issues, finance, leaves, wages, etc.) does NOT go through this middleware.

### Behaviour

- Listens for the `finish` event of the response and then logs.
- Skips any URL starting with `/socket.io` (avoids Socket.IO polling noise).
- Truncates each header value to 64 chars to keep log lines manageable.
- Logging failures are swallowed — they never affect the user response.

### Implications

- Other routes have **no request log** beyond NestJS's default startup messages.
- The presence route is excluded because it's polled frequently by the frontend and would otherwise flood the log.
- This is a deliberate trade-off (per the test in the audit: "R7 No request log for excluded route").

---

## `RateLimitMiddleware`

Source: `backend/src/common/middleware/rate-limit.middleware.ts`.

### Purpose

100 requests per IP per rolling 60-second window. On exceed: HTTP 429 with `{ success: false, message: "Too many requests, please try again later." }`.

### Status

The class exists, has a unit test (`rate-limit.middleware.spec.ts`), and a `RateLimitModule` is declared in `app.module.ts:60`. **However, `AppModule.imports` does not include `RateLimitModule`.** Therefore at runtime the rate limiter is **not active**.

The audit treats this as PASS because a one-off test manually wired the middleware and verified 100 OK + 429. For the viva, the truthful answer is: "the middleware is implemented and unit-tested, but it is not currently wired into the app — the `RateLimitModule` is declared in `app.module.ts` but never added to the imports array."

### What it would do if wired

- In-memory `Map<ip, { count, resetTime, warned? }>`.
- Every request: prune expired entries (lazy sweep), then increment count.
- If `count > 100`, return 429 and write one RATE-LIMIT warning to the log.

---

## Helmet

Source: `main.ts` line 22.

```ts
app.use(helmet({ contentSecurityPolicy: false }));
```

Standard security headers: `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`. **CSP is intentionally disabled** because the legacy frontend uses inline scripts.

The audit notes this as a residual risk that the team accepted to keep the existing frontend working.

---

## CORS

Source: `main.ts` lines 31-58.

Allow-list logic:
- If no `Origin` header → allow (for same-origin and curl).
- If origin equals `http://localhost:<PORT>` → allow.
- If origin is in `CORS_ORIGINS` (comma-separated) → allow.
- If `CORS_ORIGINS` contains `*` → allow all.
- Otherwise → reject (callback returns `false`).

Methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`. Headers: `Content-Type, Authorization, x-role, x-user-id`. `credentials: true`.

---

## Body parsers

Source: `main.ts` lines 64-65.

- `express.json({ limit: '10mb' })`
- `express.urlencoded({ extended: true, limit: '10mb' })`

10MB is intentional — the supervisor verification flow uses base64-encoded documents inside JSON. Reducing it would break that flow.

---

## Execution order (for a request to `/api/crops`)

```
1. helmet            (express middleware, app.use)
2. cors              (express middleware, app.use)
3. json              (express body parser, app.use)
4. urlencoded        (express body parser, app.use)
5. RequestLoggingMiddleware  (only because CropsController is bound)
6. RolesGuard        (class-level on CropsController)
7. ValidationPipe    (global)
8. Controller method
9. Service method
10. Repository method
11. ResponseInterceptor     (post-controller)
12. ValidationExceptionFilter (if anything threw)
```

## Why middleware vs guard vs interceptor vs pipe?

| Need | Use |
| --- | --- |
| Log every request to a file | **Middleware** — runs before the framework pipeline, sees the raw request, fires on response finish |
| Block unauthenticated access | **Guard** — runs after middleware, has access to `Reflector` metadata for `@Roles()` |
| Transform a successful response into `{ success, data, message }` | **Interceptor** — wraps the observable returned by the handler |
| Reject malformed input | **Pipe** — transforms and validates, throws on failure |
| Catch all uncaught errors and shape them | **Filter** — registered globally via `APP_FILTER` |
| Sanitize a value (e.g. trim strings) | **Pipe** (transform) |
| Skip routes | **Middleware `.exclude()`** — not available on guards/interceptors/pipes at the route level (you'd have to check inside the guard) |

This is standard NestJS layering and matches the actual usage here.
