# 10 — Authentication

## Two coexisting mechanisms

The codebase has **two** authentication mechanisms in active use, and they are not symmetric:

| Mechanism | Where used | Source |
| --- | --- | --- |
| **JWT bearer** (`Authorization: Bearer <token>`) | ONLY on `GET /api/auth/me` | `backend/src/auth/strategies/jwt.strategy.ts`, `backend/src/auth/guards/jwt-auth.guard.ts` |
| **Custom header scheme** (`x-role` + `x-user-id`) | Every other business endpoint, via `RolesGuard` | `backend/src/common/guards/roles.guard.ts` |

This split is the single most important thing to internalise for the viva. If the professor asks "is everything JWT-protected?" the answer is "**no, only `/auth/me`. Everything else is protected by `RolesGuard` reading custom headers.**"

---

## Login

**Endpoint:** `POST /api/auth/login`
**Controller:** `AuthController.login` (`backend/src/auth/auth.controller.ts`).
**DTO:** `LoginDto` — `email` (optional, validated as email if present), `phone` (optional, must match `/^[0-9]{10,15}$/`), `password` (required string).
**Service:** `AuthService.login`.

### Flow

1. `LoginDto` is validated by the global `ValidationPipe`. If neither `email` nor `phone` is provided, the controller throws `BadRequestException('Email or phone is required')`.
2. `AuthService.login(identifier, password)` calls `validateUser`.
3. `validateUser` reads ALL users via `usersService.getAllUsers()` (no filter — note this is how login tolerates missing role headers on the request) and finds the first match where `email === identifier || phone === identifier`.
4. `bcrypt.compare(password, user.password)` — if false, `UnauthorizedException('Invalid credentials')`.
5. Status check:
   - `status === 'pending'` → 401 with "Your account is pending approval…".
   - `status === 'blocked'` → 401 with "Your account has been blocked…".
6. On success, build payload `{ sub: user.id, email: user.email, role: user.role }`.
7. `jwt.sign(payload, jwtSecret(), { expiresIn: '24h' })`.
8. Return `{ accessToken, user: { id, name, email, role, status, farmerProfileCompleted, farmerProfile, assignedSupervisorId } }`.
9. The global `ResponseInterceptor` wraps this in `{ success: true, data: <obj>, message: "Operation successful" }`.

### Password handling

- Plaintext passwords are **never** accepted — `bcrypt.compare` is called.
- Seed passwords are hashed at boot in `initStore()` if they aren't already bcrypt hashes.
- The `UsersRepository` does not strip `password` on create, but `UsersService` and `user-sanitize.utils.ts` remove it on read.

### Seed accounts

`getSeedData()` defines:
- `admin@farmops.com / admin123` → Superuser (id 1)
- `supervisor@farmops.com / super123` → Supervisor
- `farmer@farmops.com / farmer123` → Farmer (id 3)
- Workers: phone `9876543213` / `worker123`, phone `9876543214` / `worker123` (id 4, id 5)

All passwords are bcrypt-hashed before being persisted.

## Register

**Endpoint:** `POST /api/auth/register`
**Controller:** `AuthController.register`.
**Service:** `AuthService.register`.

### Flow

1. `RegisterDto` validated. `email` must be a valid email; `password` min length 6; `role` must be one of `Farmer, Worker, Supervisor` (enforced by `@IsIn`).
2. `existingUsers` lookup. If email is already registered → `BadRequestException('Email already registered')`.
3. **Superuser self-registration is rejected** with `BadRequestException('Self-registration as Superuser is not allowed')`.
4. **Supervisors start in `PENDING_VERIFICATION`**; everyone else is `active`.
5. Name parsing: if `name` is provided, split into first/last; otherwise build display name from firstName/lastName.
6. `UsersService.createUser(...)` writes to the store, hashes the password, broadcasts a `users:change` event.
7. Sign a JWT for the new user.
8. Return `{ user, accessToken, message: 'Registration successful!' }`.

## Get current user

**Endpoint:** `GET /api/auth/me`
**Guards:** `JwtAuthGuard` (which is `AuthGuard('jwt')`).
**Behaviour:** Passport's `JwtStrategy.validate()` calls `usersService.getUserById(payload.sub)`. If the user no longer exists, throws `UnauthorizedException`. Otherwise returns `{ id, email, role, name }`.

## Token details

- Algorithm: HS256 (default of `jsonwebtoken.sign`).
- Lifetime: 24 hours.
- Storage on the client: `localStorage` (via `api-client.js`).
- Refresh tokens: **NOT IMPLEMENTED**. When the JWT expires, the user must re-login. The 401 handler in `api-client.js` triggers a `SessionExpiredError`.
- Logout: client-side only — delete from `localStorage`. There is no server-side session store to invalidate.

## Auth middleware/guards

- `JwtAuthGuard` — passport-jwt strategy, used on `GET /auth/me` only.
- `RolesGuard` — custom header scheme, used on every other business controller. (Detailed in `11_AUTHORIZATION_RBAC.md`.)
- `FarmerOnboardingGuard` — for farmer-related onboarding routes. (Detailed in `12_MIDDLEWARE.md` and `13_GUARDS.md`.)

## What is missing / risky

- **No refresh token.**
- **JWT is only enforced on one endpoint** — every other endpoint falls back to header-based auth.
- **`login` can be called with only `x-role` + `x-user-id`** to identify the user, but the password check still applies.
- The login lookup iterates **all** users — fine for a small system, problematic at scale.
- No rate limit on the login route itself (the global limiter exists but is not registered).
- No email verification flow for self-registration.
- No password reset flow.
- No multi-factor authentication.
- Tokens are stored in `localStorage`, which is XSS-vulnerable.
