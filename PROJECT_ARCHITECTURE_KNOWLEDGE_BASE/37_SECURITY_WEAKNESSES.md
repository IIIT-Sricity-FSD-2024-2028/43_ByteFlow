# 37 — Security Weaknesses

Defensive static analysis only. No exploitation. Findings are graded by severity.

## Critical / High

### S-001: `GET /api/users` is unauthenticated by role
- **Severity**: HIGH
- **File**: `backend/src/users/users.controller.ts` `findAll()`
- **Issue**: No `@Roles()` decorator; `RolesGuard` returns `true` because the required-roles metadata is empty.
- **Impact**: Any caller with valid `x-role` + `x-user-id` can list every user, including passwords if `sanitizeUser` is bypassed.
- **Audit ID**: F-001.
- **Fix**: `@Roles(UserRole.SUPERUSER)` on `findAll`.

### S-002: Custom-header authorization is trivially forgeable
- **Severity**: HIGH
- **Files**: `common/guards/roles.guard.ts`, every controller using `RolesGuard`.
- **Issue**: `x-role` and `x-user-id` are not signed. A user can edit `localStorage` and send any role they want — but the guard also re-reads the user and verifies the role matches, so you cannot impersonate a role you do not own.
- **Impact**: Privilege escalation is bounded by "you can only act as yourself, but you can choose which of your own roles to send". If a user has multiple roles (e.g. Worker + Farmer), they can send either.
- **Fix**: Move to JWT-based auth on every endpoint.

### S-003: No CSRF protection
- **Severity**: MEDIUM
- **Files**: `main.ts` (no CSRF middleware).
- **Issue**: `credentials: true` is allowed, but no CSRF token is required. The same-origin policy plus `SameSite=Lax` cookies would mitigate this, but no cookies are set.
- **Impact**: Relies on no cookies. The current design is safe-by-cookie-absence, but the moment you add cookie-based auth, CSRF becomes live.
- **Fix**: Use double-submit cookies or a synchronizer token if you switch to cookies.

### S-004: JWT in `localStorage` (XSS-vulnerable)
- **Severity**: MEDIUM
- **File**: `frontend/api-client.js` (storage code).
- **Issue**: The JWT is stored in `localStorage`. Any XSS on the site reads the token.
- **Impact**: Account takeover if XSS exists.
- **Fix**: Move to `httpOnly; Secure; SameSite=Lax` cookies. Requires backend changes.

### S-005: No rate limit on `/api/auth/login`
- **Severity**: HIGH
- **Files**: `main.ts`, `common/middleware/rate-limit.middleware.ts`.
- **Issue**: The rate limiter is implemented but not wired. `/auth/login` is unthrottled.
- **Impact**: Brute-force / credential stuffing.
- **Fix**: Wire `RateLimitModule` and bind the middleware globally.

## Medium

### S-006: Wildcard WebSocket CORS
- **File**: `common/gateways/broadcast.gateway.ts` (`origin: "*"`).
- **Impact**: Any origin can open a WS connection.
- **Fix**: Restrict to allow-listed origins.

### S-007: CSP disabled
- **File**: `main.ts` (`contentSecurityPolicy: false`).
- **Impact**: XSS has no browser-level mitigation.
- **Fix**: Migrate to nonce/hash-based CSP.

### S-008: Many controllers lack `@Roles()` on dangerous routes
- **File**: every controller with destructive or sensitive routes.
- **Examples**: `deleteUser`, `approveLeave`, `rejectLeave`, `approveAttendance`, finance controllers, etc.
- **Impact**: Any role with valid headers can call them.
- **Fix**: Audit and add `@Roles(...)` to every route that should be restricted.

### S-009: Synchronous file writes block the event loop
- **File**: `common/data-file.ts`.
- **Impact**: DoS risk if a malicious caller triggers many mutations.
- **Fix**: Async writes with a write queue.

### S-010: 10MB JSON body limit
- **File**: `main.ts`.
- **Impact**: Memory pressure / DoS.
- **Fix**: Reduce to 1MB; force large uploads to multipart.

### S-011: No request ID / correlation
- **File**: logging.
- **Impact**: Hard to correlate logs with frontend errors; harder to investigate incidents.
- **Fix**: Add `cls-hooked` + `nanoid` middleware.

## Low

### S-012: Verbose error messages from custom exceptions
- **File**: every service that throws `HttpException` with details.
- **Impact**: Information disclosure (e.g. "Your account is pending approval" tells an attacker that the email exists).
- **Fix**: Use the same generic 401 for all login failures (the codebase does this for "wrong password" vs "no such user", but not for the status-based check).

### S-013: No password complexity rules
- **File**: `RegisterDto` only enforces `min(6)`.
- **Impact**: Weak passwords.
- **Fix**: Add a regex or a dictionary check.

### S-014: No password reset
- **Impact**: Users cannot recover accounts.
- **Fix**: Implement a token-based reset flow.

### S-015: Plaintext seeds in `getSeedData()`
- **File**: `common/data-store.ts` `getSeedData()`.
- **Impact**: Demo credentials are public (`admin123`, `farmer123`, `worker123`, `super123`).
- **Fix**: For production, replace with an interactive setup or generate random passwords and print them once.

### S-016: No HTTPS configured
- **File**: `main.ts`.
- **Impact**: All traffic is plaintext on the wire.
- **Fix**: Put a TLS-terminating reverse proxy in front, or use Node's `https.createServer`.

## How to read this in the viva

- The strongest answer: "I have identified these specific weaknesses; here is my prioritised fix list; the highest impact is the custom-header auth scheme and the missing rate limiter."
- Avoid claiming the system is production-ready. It is a learning project with a small surface and a clearly-defined threat model (a single organisation, a small user base).
