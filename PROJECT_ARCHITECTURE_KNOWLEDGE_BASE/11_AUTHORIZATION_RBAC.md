# 11 — Authorization / RBAC

## The custom header scheme

This is the primary authorization mechanism for the entire application. **It is not JWT-based** for any endpoint other than `GET /api/auth/me`.

Every business controller is decorated like this:

```ts
@Controller("users")
@UseGuards(RolesGuard)
@ApiHeader({ name: "x-role", required: true })
@ApiHeader({ name: "x-user-id", required: false })
export class UsersController { ... }
```

For fine-grained control, methods add:

```ts
@Roles(UserRole.SUPERUSER)
async deleteUser(@Param("id") id: string) { ... }
```

## `RolesGuard` execution

File: `backend/src/common/guards/roles.guard.ts`.

```ts
async canActivate(context: ExecutionContext): Promise<boolean> {
  const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, ...);
  if (!requiredRoles) return true;  // ← critical

  const req = context.switchToHttp().getRequest();
  const userRole = req.headers["x-role"];
  const userId = req.headers["x-user-id"];

  if (!userRole) throw new UnauthorizedException("Role header (x-role) is required");
  if (!userId) throw new UnauthorizedException("User ID header (x-user-id) is required for authorization");

  const user = await usersService.getUserById(parseInt(userId, 10));
  if (!user) throw new ForbiddenException("User not found in database");
  if (user.role !== userRole) {
    throw new ForbiddenException(`Role mismatch. ...`);
  }

  return requiredRoles.includes(userRole as UserRole);
}
```

Key properties:

1. **No `@Roles()` metadata → guard returns `true` for everyone** (this is the source of finding F-001).
2. The guard **re-reads the user from the database** and verifies the claimed role matches the stored role. So you cannot simply lie about your role in the header — you must provide the role string of a user you control.
3. `UsersService` is obtained through `ModuleRef` because `RolesGuard` lives in `common/guards` and cannot import `users.module` directly without creating a circular dependency.

## What each role can do

### Superuser
- All `/api/users/*` endpoints
- All `/api/verifications/*` (approve/reject supervisors)
- `/api/analytics/report`
- Global read of finance, attendance, etc.

### Supervisor
- `/api/inspections/*` (own + all)
- `/api/inspections/requests/*` (create, respond)
- `/api/suggestions/*`
- `/api/messages/*` (with farmers)
- `/api/attendance/approve` (worker approvals)
- `/api/leaves/*/approve|reject`
- `/api/plans/supervisor/:id/*`
- `/api/users/farmers/overview?supervisorId=...` (declared via `@Roles(UserRole.SUPERVISOR)`)

### Farmer
- All `/api/crops/*`
- All `/api/tasks/*`
- All `/api/resources/*`
- All `/api/issues/*` (create + assign)
- `/api/users/link-worker`
- `/api/finance/*`
- `/api/supervisions/*` (discover, request, cancel, status)
- `/api/payments/*`
- `/api/onboarding/status`

### Worker
- `/api/tasks/worker/:workerId` (read-only view)
- `/api/attendance/check-in`, `/api/attendance/check-out`
- `/api/leaves` (apply)
- `/api/wages/:userId` (read-only)
- `/api/issues` (create, with reporterId = self)

## The FrontendRestriction vs BackendEnforcement split

The frontend uses `api-client.js` to:
- send `x-role` and `x-user-id` on every call.
- run a route guard that prevents the user from ever seeing a page that doesn't match their role.
- store the role in `localStorage` and read it back on every request.

This is **frontend-side enforcement**. The actual gate is `RolesGuard` on the backend. If the frontend guard were removed, the user could navigate to any page, but their API calls would still need the right `x-role` and `x-user-id` (which they could trivially set in `localStorage` since there is no signature on the header scheme).

The audit calls this out: **frontend-only role checks are not sufficient.** A user can edit `localStorage` and call any endpoint their role permits. What stops them is:
- `RolesGuard` requiring the role to match the actual stored user.
- DTOs preventing parameter tampering.
- Input validation rejecting malformed bodies.

## Why a custom header scheme instead of JWT?

INFERENCE: the original developer wanted role/identity to be **explicit** on every request for logging clarity (the request-logger middleware records both fields), and may have been avoiding the JWT-on-every-endpoint pattern. The cost is a more complicated client and the loss of stateless, signed identity.

## Security weaknesses of this scheme

See `37_SECURITY_WEAKNESSES.md`. Highlights:

- Anyone with the JSON file can mint a valid header pair.
- The `x-role` and `x-user-id` are not signed; they are read-and-trusted (modulo the DB lookup).
- A user with their own JWT cannot use it on `/api/crops` — they must ALSO send `x-role` and `x-user-id`.
- There is no token expiry concept for the header scheme; the JWT's 24h expiry does not apply.

## Practical viva Q&A

**Q: Where is RBAC enforced?**
A: `backend/src/common/guards/roles.guard.ts`, applied via `@UseGuards(RolesGuard)` at the controller class level, with method-level `@Roles(...)` decorators providing the required-role list.

**Q: What happens if a user sends no `x-role`?**
A: `RolesGuard` throws `UnauthorizedException("Role header (x-role) is required")` and the `ValidationExceptionFilter` returns 401 with that message.

**Q: What happens if a user sends the wrong `x-role`?**
A: `RolesGuard` calls `usersService.getUserById` and compares the stored role with the header value. If they differ, `ForbiddenException("Role mismatch. ...")`.

**Q: Can a Worker call `/api/finance`?**
A: They will pass `RolesGuard` only if the controller is missing `@Roles(...)` for the route. The `FinanceController` does not declare any `@Roles(...)`, so any Worker whose `x-user-id` exists can list all finance records. This is a known gap.
