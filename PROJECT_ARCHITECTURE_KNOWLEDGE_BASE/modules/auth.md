# Auth module

## Purpose

Login, register, JWT issuance, get-me.

## Files

- `backend/src/auth/auth.controller.ts`
- `backend/src/auth/auth.service.ts`
- `backend/src/auth/auth.module.ts`
- `backend/src/auth/jwt.config.ts`
- `backend/src/auth/jwt.module.ts`
- `backend/src/auth/jwt-auth.module.ts`
- `backend/src/auth/guards/jwt-auth.guard.ts`
- `backend/src/auth/strategies/jwt.strategy.ts`
- `backend/src/auth/strategies/local.strategy.ts` (likely unused)

## Endpoints

- `POST /api/auth/login` — public.
- `POST /api/auth/register` — public.
- `GET /api/auth/me` — `JwtAuthGuard`.

## Key behaviours

- Login accepts email OR phone + password.
- Password checked with `bcrypt.compare`.
- Account status check (`pending`, `blocked`).
- JWT signed with `jwtSecret()` for 24h.
- Supervisor self-registration is allowed but creates `status: "PENDING_VERIFICATION"`.
- Superuser self-registration is rejected.
- DTOs (`LoginDto`, `RegisterDto`) are defined inline in the controller with `class-validator`.
- `RegisterDto` enforces `role ∈ {Farmer, Worker, Supervisor}` and `password.length >= 6`.
