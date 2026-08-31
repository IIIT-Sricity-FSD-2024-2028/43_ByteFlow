# Login flow

End-to-end trace of a successful login. Source: `backend/src/auth/auth.controller.ts`, `backend/src/auth/auth.service.ts`, `frontend/api-client.js` (lines 293–342).

## Sequence

1. **User** opens `frontend/unified-login/index.html` (or any of `superuser-login/`, `supervisor-login/`, `farmer-login/`, `worker-login/`).
2. **Page script** reads the form, calls `apiClient.login(identifier, password)`.
3. `apiClient.login()` does:
   - Determine if `identifier` is a phone number (digits only) or email.
   - `request('/auth/login', { method: 'POST', body: JSON.stringify({ email|phone, password }) })`.
4. `request()` adds headers (no auth headers yet — login doesn't need them).
5. **Network** → `POST /api/auth/login` with `{ email: "...", password: "..." }`.
6. **NestJS bootstrap** (helmet → cors → json).
7. **AuthController.login** receives `LoginDto`:
   - Global `ValidationPipe` validates DTO. If `password` missing → 400.
   - `identifier = dto.email || dto.phone`. If neither → 400.
   - `authService.login(identifier, dto.password)`.
8. **AuthService.login**:
   - `validateUser(identifier, password)`:
     - `usersService.getAllUsers()` returns the whole user list.
     - Find user by matching `email` or `phone` (case-insensitive for email).
     - If not found → `UnauthorizedException('Invalid credentials')`.
     - `bcrypt.compare(password, user.password)`. If false → same exception.
     - Check `user.status`:
       - `pending` → 401 with "Your account is pending approval…".
       - `blocked` → 401 with "Your account has been blocked…".
     - Return `user`.
   - `jwt.sign({ sub: user.id, email: user.email, role: user.role }, jwtSecret(), { expiresIn: '24h' })`.
   - Return `{ accessToken, user: { id, name, email, role, status, farmerProfileCompleted, farmerProfile, assignedSupervisorId } }`.
9. **ResponseInterceptor** wraps as `{ success: true, data: <loginResult>, message: 'Operation successful' }`.
10. **HTTP 200** with the envelope.
11. **Frontend** `request()`:
    - Reads `data.success === true`.
    - Stores `data.data.accessToken` in `localStorage` (via `setSessionUser`).
    - Stores the user object in `localStorage`.
    - Returns `data.data` to the page script.
12. **Page script** triggers the route guard, which:
    - If Farmer and not profile-complete → redirect to `complete-farmer-profile/`.
    - If Supervisor and not `VERIFIED`/`active` → redirect to `supervisor-verification/`.
    - Otherwise redirect to the role dashboard.

## Failure paths

| Failure | Where thrown | HTTP | Body |
| --- | --- | --- | --- |
| Missing email and phone | `AuthController.login` | 400 | `{ success: false, message: 'Email or phone is required' }` |
| DTO invalid (e.g. password too short) | `ValidationPipe` | 400 | `{ success: false, errors: [...] }` |
| User not found | `AuthService.validateUser` | 401 | `{ success: false, message: 'Invalid credentials' }` |
| Wrong password | `AuthService.validateUser` | 401 | `{ success: false, message: 'Invalid credentials' }` |
| User pending approval | `AuthService.validateUser` | 401 | `{ success: false, message: 'Your account is pending approval. ...' }` |
| User blocked | `AuthService.validateUser` | 401 | `{ success: false, message: 'Your account has been blocked. ...' }` |
| bcrypt comparison throws | `AuthService.validateUser` | 500 | `{ success: false, message: 'Internal server error' }` |
| JWT_SECRET missing | `main.ts` bootstrap | 500 (process exits) | (not served) |

## Security properties

- Password is never stored or logged in plain text after hashing.
- The same 401 message is returned for "user not found" and "wrong password" to prevent user enumeration.
- A 24-hour JWT is the only authentication artifact the client keeps.
- No refresh token — when the JWT expires, the user logs in again.

## What the professor might ask

- **Q: Where is the password verified?**
  A: `AuthService.validateUser` calls `bcrypt.compare(password, user.password)`.
- **Q: What happens if I log in as a Supervisor whose status is `PENDING_VERIFICATION`?**
  A: `validateUser` throws `UnauthorizedException('Your account is pending approval. ...')`. The frontend sees the 401, shows the error, and the route guard (if any) keeps them on the verification page.
- **Q: Why is the login lookup `getAllUsers()` rather than `getUserByEmail()`?**
  A: Because the project treats the in-memory array as the source of truth and does not maintain per-field indexes. INFERENCE: this is acceptable for the dataset size but would not scale.
