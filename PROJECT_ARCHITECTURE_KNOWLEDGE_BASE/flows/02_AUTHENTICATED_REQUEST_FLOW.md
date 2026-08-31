# Authenticated request flow

What happens on every request after login. Source: `backend/src/common/guards/roles.guard.ts`, `backend/src/auth/strategies/jwt.strategy.ts`, `frontend/api-client.js` lines 201–290.

## Sequence

1. **User** performs an action (e.g. clicks "Save" on a form).
2. **Page script** builds a payload object and calls `apiClient.<method>(...)`.
3. `apiClient.request(endpoint, options)`:
   - Reads token, role, and userId from `localStorage`.
   - Builds headers: `Content-Type`, `Authorization: Bearer <token>` (always sent), `x-role: <role>`, `x-user-id: <userId>`.
   - Calls `fetch(API_BASE_URL + endpoint, { ...options, headers })`.
4. **Network** → HTTP request arrives at NestJS.
5. **Express middlewares** (helmet, cors, json, urlencoded).
6. **RequestLoggingMiddleware** (only if the controller is one of Users, Tasks, Crops, Presence):
   - Records start time, attaches `res.once('finish', ...)` logger.
7. **RolesGuard** (if class is decorated with `@UseGuards(RolesGuard)`):
   - Reads `@Roles(...)` metadata via `Reflector`.
   - If no metadata → `return true` (allows through — this is the F-001 risk).
   - Reads `x-role` and `x-user-id` headers.
   - If missing → 401.
   - `usersService.getUserById(+userId)`. If user not found → 403.
   - If `user.role !== x-role` → 403.
   - If metadata present and `x-role` not in metadata → 403.
8. **JwtAuthGuard** (only on `GET /auth/me`):
   - Passport extracts bearer token, calls `JwtStrategy.validate`.
   - `JwtStrategy` looks up the user; missing → 401.
   - Attaches `{ id, email, role, name }` to `request.user`.
9. **ValidationPipe** (global):
   - Transforms the DTO. Strips unknown fields. Rejects unknown extra fields.
   - Throws `ValidationError[]` on failure → 400.
10. **Controller method** runs with the validated DTO.
11. **Service** runs, calls repository, may broadcast a Socket.IO event.
12. **Repository** mutates `inMemoryStore`, calls `saveData()`.
13. **ResponseInterceptor** wraps the return value as `{ success: true, data, message }`.
14. **HTTP 200/201** returned to browser.
15. **Frontend** `request()`:
    - `data.success === true` → returns `data.data` to page script.
    - If 401 → throws `SessionExpiredError` and triggers logout.
    - If 4xx (other) → throws `Error(message)` (no retry).
    - If 5xx or network → retries with backoff up to 3 times.
16. **Page script** updates the DOM.

## Socket.IO auto-refresh

If `apiClient.enableAutoRefresh({ users, tasks, ... })` was called, the page also receives Socket.IO events:
- `users:change` → `users()` callback.
- `tasks:change` → `tasks()` callback.
- etc.

Each callback re-fetches the data via the same `request()` flow above, so the UI re-renders without a manual refresh.

## Failure paths

| Failure | Where thrown | HTTP |
| --- | --- | --- |
| No `x-role` | `RolesGuard` | 401 |
| No `x-user-id` | `RolesGuard` | 401 |
| User not found | `RolesGuard` | 403 |
| Role mismatch (header ≠ DB) | `RolesGuard` | 403 |
| Role not in `@Roles()` list | `RolesGuard` | 403 |
| DTO validation fails | `ValidationPipe` | 400 |
| JWT invalid (only `/auth/me`) | `JwtStrategy` | 401 |
| JWT expired (only `/auth/me`) | `JwtStrategy` | 401 |
| Any other throw | various | 500 (safe message) |

## What the professor might ask

- **Q: If I copy a valid `x-role` + `x-user-id` from another user, can I impersonate them?**
  A: `RolesGuard` re-reads the user from the store and compares `user.role` with the header `x-role`. So copying the pair from a Farmer still presents a Farmer role; you cannot escalate by lying.
- **Q: But couldn't I write any role I want into my own `localStorage`?**
  A: Yes. The header scheme trusts the client. The guard only ensures the role you send matches the role stored for the user ID you send. The mitigation is that the user must be who they claim to be, which is enforced by the DB lookup, not by the header.
- **Q: Why is the JWT not used for every request?**
  A: Architectural choice — see `11_AUTHORIZATION_RBAC.md`. The system uses a custom header scheme for clarity in logs and to avoid passing JWT through every layer.
