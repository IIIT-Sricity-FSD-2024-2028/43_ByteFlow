# 30 — Security Architecture

A defensive audit of the actual security properties of the codebase. Every claim is grounded in a file path.

## Authentication

| Property | Status | Source |
| --- | --- | --- |
| Password hashing | IMPLEMENTED | `bcryptjs` + `bcrypt.compare` in `auth/auth.service.ts` |
| JWT issuance | IMPLEMENTED | `jsonwebtoken.sign` in `auth/auth.service.ts` |
| JWT verification | IMPLEMENTED (only on `/auth/me`) | `auth/strategies/jwt.strategy.ts` |
| Refresh tokens | NOT IMPLEMENTED | n/a |
| Password reset | NOT IMPLEMENTED | n/a |
| Email verification | NOT IMPLEMENTED | n/a |
| Multi-factor | NOT IMPLEMENTED | n/a |
| Rate-limit on `/auth/login` | NOT IMPLEMENTED (rate-limit module is not wired) | `app.module.ts` imports |

## Authorization

| Property | Status | Source |
| --- | --- | --- |
| Role-based access control | IMPLEMENTED via `RolesGuard` | `common/guards/roles.guard.ts` |
| Per-route role enforcement | PARTIALLY (only when `@Roles()` is added; many routes have none) | controllers |
| Identity signed on request | PARTIALLY (only on `/auth/me`; everywhere else relies on `x-user-id` which the client can lie about) | guards |

## Transport

| Property | Status | Source |
| --- | --- | --- |
| HTTPS | NOT IMPLEMENTED (no `https.createServer`, no `cert`/`key` configured) | `main.ts` |
| HSTS | IMPLEMENTED via Helmet | `main.ts` |
| CORS allow-list | IMPLEMENTED | `main.ts` |
| CORS allows wildcard if `*` is listed | TRUE (intentional) | `main.ts` |
| `credentials: true` allowed | TRUE | `main.ts` |

## Headers

| Property | Status | Source |
| --- | --- | --- |
| `X-Frame-Options` | IMPLEMENTED (Helmet) | `main.ts` |
| `X-Content-Type-Options` | IMPLEMENTED (Helmet) | `main.ts` |
| `Strict-Transport-Security` | IMPLEMENTED (Helmet) | `main.ts` |
| `Cross-Origin-Opener-Policy` | IMPLEMENTED (Helmet) | `main.ts` |
| `Cross-Origin-Resource-Policy` | IMPLEMENTED (Helmet) | `main.ts` |
| Content-Security-Policy | NOT IMPLEMENTED (intentionally disabled) | `main.ts` |

## Input

| Property | Status | Source |
| --- | --- | --- |
| Global `ValidationPipe` (whitelist + forbidNonWhitelisted) | IMPLEMENTED | `main.ts` |
| DTO-level validation with `class-validator` | IMPLEMENTED for some DTOs (auth, users, etc.) | various |
| XSS sanitization at pipe layer | NOT IMPLEMENTED | n/a |
| SQL injection | NOT APPLICABLE (no SQL) | n/a |
| NoSQL injection | NOT APPLICABLE (no NoSQL) | n/a |
| Path traversal in uploads | MITIGATED (MIME + extension whitelist + magic numbers) | `upload/upload.service.ts` |

## Storage

| Property | Status | Source |
| --- | --- | --- |
| Sensitive fields stripped from responses | IMPLEMENTED (`password`, `generatedPassword`) | `users/user-sanitize.utils.ts` |
| Passwords hashed at rest | IMPLEMENTED (bcrypt) | `users.repository.ts` + `data-store.ts` |
| Data file path | `backend/data/byteflow-data.json` | `common/data-file.ts` |
| File access control on data file | NONE (depends on OS permissions) | n/a |

## Sessions & cookies

- No session middleware.
- No cookies set by the server.
- JWT is stored client-side in `localStorage` (XSS-vulnerable).

## Logging

| Property | Status | Source |
| --- | --- | --- |
| File-based request log | IMPLEMENTED | `common/middleware/request-logger.middleware.ts` |
| File-based error log | IMPLEMENTED | `common/logging/file-logger.service.ts` |
| Sensitive data in logs | PARTIALLY (request log truncates headers to 64 chars; user id + role are logged) | middleware |
| Console logs | PRESENT (some `console.log` in `data-store.ts`, `main.ts`) | n/a |

## Rate limiting

| Property | Status | Source |
| --- | --- | --- |
| Per-IP, per-minute limiter | IMPLEMENTED but NOT WIRED | `common/middleware/rate-limit.middleware.ts` |
| Login attempt throttle | NOT IMPLEMENTED | n/a |
| Per-user quota | NOT IMPLEMENTED | n/a |

## Uploads

| Property | Status | Source |
| --- | --- | --- |
| MIME whitelist | IMPLEMENTED | `upload/upload.controller.ts` |
| Extension whitelist | IMPLEMENTED | `upload/upload.controller.ts` |
| Size cap | IMPLEMENTED | `upload/upload.controller.ts` |
| Magic-number check | IMPLEMENTED | `upload/upload.service.ts` |
| Static serve | NOT IMPLEMENTED (F-002) | `main.ts` |

## CORS

- Allow-list driven by `CORS_ORIGINS`.
- Methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
- Headers: `Content-Type, Authorization, x-role, x-user-id`.
- `credentials: true`.

## Secret management

- `JWT_SECRET` is read from `.env`. `.env` is gitignored.
- `backend/.env.example` is committed as a template.

## Error disclosure

- The global filter returns `"Internal server error"` for unknown errors and writes the real stack to the error log. This is good.
- HTTP exceptions keep their message (e.g. `"Invalid credentials"`, `"Role header (x-role) is required"`). These are deliberate UX messages.

## Summary

- The system has reasonable baseline security: helmet, CORS allow-list, bcrypt, JWT, global validation, file-upload whitelisting, safe error responses.
- The main risks are around the custom-header authorization scheme and the lack of a real database. See `37_SECURITY_WEAKNESSES.md` for the full list.
