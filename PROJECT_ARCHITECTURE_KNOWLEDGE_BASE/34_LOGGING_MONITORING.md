# 34 — Logging & Monitoring

## File logger

`backend/src/common/logging/file-logger.service.ts`.

- Writes to `backend/logs/app-YYYY-MM-DD.log` (info-level requests, warnings).
- Writes to `backend/logs/error-YYYY-MM-DD.log` (errors, stack traces).
- Implements NestJS's `LoggerService` interface (`log`, `error`, `warn`, `debug`, `verbose`) so it can replace the default logger globally.
- Used as the `app.useLogger()` target in `main.ts`.
- Rotates daily (file naming by date).

## What is logged

| Source | Level | Where | What |
| --- | --- | --- | --- |
| `RequestLoggingMiddleware` | info | `app-*.log` | one line per completed HTTP request (only for 4 bound controllers) |
| `ValidationExceptionFilter` | error | `error-*.log` | one line per caught error (with truncated stack) |
| `RateLimitMiddleware` | warn | `app-*.log` | one line per IP that crossed the threshold (not active) |
| `BroadcastGateway` | console | stdout | "Client connected/disconnected" |
| `data-store.ts` | console | stdout | "Data loaded from file", "Seed data initialized", "Migrated supervision records" |
| `main.ts` | console | stdout | "ByteFlow API running on: ..." |

## What is NOT logged

- The actual JWT contents (the middleware logs `x-user-id` and `x-role` only, not the bearer token).
- File upload contents.
- Socket.IO event payloads.
- Body of request/response (only method, URL, status, duration).

## Monitoring

- No metrics endpoint (no Prometheus, no StatsD).
- No tracing (no OpenTelemetry, no Jaeger).
- No health-check endpoint (`/health` does not exist).
- No request IDs in logs.

## What the professor might ask

- **Q: How do you debug a request that failed?**
  A: Find the timestamp in `backend/logs/error-YYYY-MM-DD.log` and the matching request line in `backend/logs/app-YYYY-MM-DD.log`. They share the method + URL.
- **Q: How would you add tracing?**
  A: Use OpenTelemetry with the NestJS interceptor pattern, attach a trace ID to each request, propagate it through `AsyncLocalStorage`, and emit to a collector.
- **Q: Why no metrics?**
  A: The project hasn't needed them yet. Adding `prom-client` and a `/metrics` endpoint would be straightforward.

## A small improvement you can mention

A request-ID middleware (e.g. `cls-hooked` + `nanoid`) would let you correlate a single request's log lines across the request logger, error logger, and downstream services. Not implemented today.
