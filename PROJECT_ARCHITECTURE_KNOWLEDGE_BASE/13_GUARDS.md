# 13 — Guards

Three guards are present in the codebase. They serve very different purposes.

| Guard | File | Scope | Trigger |
| --- | --- | --- | --- |
| `JwtAuthGuard` | `backend/src/auth/guards/jwt-auth.guard.ts` | passport-jwt | `@UseGuards(JwtAuthGuard)` on `GET /auth/me` |
| `RolesGuard` | `backend/src/common/guards/roles.guard.ts` | custom header check | `@UseGuards(RolesGuard)` at class level on most controllers; `@Roles(...)` at method level for fine-grained control |
| `FarmerOnboardingGuard` | `backend/src/onboarding/farmer-onboarding.guard.ts` | farmer profile check | wherever the class is imported (used by `UsersController` and `OnboardingController`) |

---

## `JwtAuthGuard`

```ts
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
```

- Delegates entirely to `@nestjs/passport`'s `AuthGuard('jwt')`.
- The corresponding `JwtStrategy` (`backend/src/auth/strategies/jwt.strategy.ts`) reads the bearer token, verifies it with `jwtSecret()`, and calls `usersService.getUserById(payload.sub)`.
- If the user no longer exists → `UnauthorizedException`.
- Otherwise attaches `{ id, email, role, name }` to `request.user`.
- Used **only** on `GET /api/auth/me`. No other endpoint.

## `RolesGuard`

See `11_AUTHORIZATION_RBAC.md` for full details. Quick reference:

```ts
canActivate(ctx) {
  const required = this.reflector.getAllAndOverride(ROLES_KEY, ...);
  if (!required) return true;  // ← allows through if no @Roles()
  const role = ctx.switchToHttp().getRequest().headers["x-role"];
  const userId = ctx.switchToHttp().getRequest().headers["x-user-id"];
  if (!role || !userId) throw new UnauthorizedException(...);
  const user = await usersService.getUserById(+userId);
  if (!user) throw new ForbiddenException("User not found in database");
  if (user.role !== role) throw new ForbiddenException("Role mismatch. ...");
  return required.includes(role);
}
```

### Registration pattern

Almost every business controller has at class level:

```ts
@UseGuards(RolesGuard)
```

…and sometimes a method has:

```ts
@Roles(UserRole.SUPERUSER)
```

The only controllers that do NOT use `RolesGuard` are:
- `AuthController` (login + register must be accessible without auth).
- `PresenceController` (the only route is `GET /presence/online`, used by all roles; it should arguably have it, but the audit doesn't flag it).
- `OnboardingController` (which uses `FarmerOnboardingGuard` instead).

### Failure behaviour

- Missing `x-role` → 401 `"Role header (x-role) is required"`.
- Missing `x-user-id` → 401 `"User ID header (x-user-id) is required for authorization"`.
- User not found by ID → 403 `"User not found in database"`.
- Header role doesn't match DB role → 403 `"Role mismatch. ..."`.
- Header role not in `@Roles()` list → 403 `"Access denied. Required roles: ..."`.

All become 401/403 JSON via the global filter.

## `FarmerOnboardingGuard`

Source: `backend/src/onboarding/farmer-onboarding.guard.ts`.

- Purpose: ensure that a user with role `Farmer` has completed their farmer profile before they can access certain onboarding-sensitive routes.
- Reads `x-user-id` from the request.
- Looks up the user via `usersService.getUserById`.
- If user is missing or `user.farmerProfileCompleted !== true` (or their role is not Farmer), it throws a `ForbiddenException` (or allows non-Farmers through).
- Has its own spec file: `farmer-onboarding.guard.spec.ts`.

## Middleware vs Guard vs Interceptor vs Pipe

| Question | Use |
| --- | --- |
| "I need to block a request before it hits the controller, and I have route-level metadata I want to read." | **Guard** |
| "I need to run on every request regardless of controller, and log the response time." | **Middleware** |
| "I need to wrap the response into a standard shape." | **Interceptor** |
| "I need to reject malformed input before it reaches the controller." | **Pipe (ValidationPipe)** |
| "I need to catch any error from anywhere in the request pipeline." | **Filter (ExceptionFilter)** |

For `RolesGuard`, a guard is the right choice because:
- It needs to read `@Roles(...)` metadata via `Reflector`.
- It needs to look up the user via DI, but at a stage after middleware (so `req.body` is parsed) and before the controller method runs.
- It needs to short-circuit with `throw`, which guards do cleanly.
