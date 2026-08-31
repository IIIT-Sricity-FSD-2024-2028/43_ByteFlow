# Registration flow

Source: `backend/src/auth/auth.controller.ts` (POST /auth/register), `backend/src/auth/auth.service.ts` (`register`), `backend/src/users/users.service.ts` (`createUser`).

## Sequence

1. **User** opens one of the register pages (e.g. `frontend/register/`) and submits the form.
2. **Page script** calls `apiClient.register({ name, email, password, phone, role, ... })`.
3. `apiClient.register()` POSTs to `/auth/register`.
4. **AuthController.register**:
   - `ValidationPipe` validates `RegisterDto`:
     - `email` valid email
     - `password` min length 6
     - `role` ∈ `{ Farmer, Worker, Supervisor }`
   - `authService.register(dto)`.
5. **AuthService.register**:
   - `usersService.getAllUsers()` to check for duplicate email.
   - If duplicate → `BadRequestException('Email already registered')`.
   - If `data.role === UserRole.SUPERUSER` → `BadRequestException('Self-registration as Superuser is not allowed')`.
   - If `data.role === UserRole.SUPERVISOR` → status = `PENDING_VERIFICATION`; else status = `active`.
   - Name parsing: if `name` given, split on whitespace into first/last.
   - `usersService.createUser({ firstName, lastName, name, email, password, phone, role, status })`.
6. **UsersService.createUser**:
   - `normalizeUserInput(...)` cleans up `name`/`firstName`/`lastName`, `phone`/`phoneNumber`, `field`/`assignedLocation`.
   - `usersRepository.create(...)`.
7. **UsersRepository.create**:
   - bcrypt-hash the password.
   - Assign id from `idCounters.users`.
   - `inMemoryStore.users.push(user)`.
   - `saveData(inMemoryStore)`.
   - Return user.
8. **Back in UsersService**: `broadcastGateway.broadcastUserChange('created', user)`.
9. **Back in AuthService**: sign a JWT for the new user.
10. Return `{ user: { id, name, email, role, status, farmerProfileCompleted }, accessToken, message: 'Registration successful!' }`.
11. **ResponseInterceptor** wraps as `{ success: true, data: <regResult>, message: 'Operation successful' }`.
12. **Frontend** stores the token + user, then runs the same post-login routing logic.

## Special cases

| Case | Effect |
| --- | --- |
| Email already exists | 400 `Email already registered` |
| role=Superuser | 400 `Self-registration as Superuser is not allowed` |
| role=Supervisor | User is created with `status: 'PENDING_VERIFICATION'`. Login is blocked until a Superuser approves them via `PATCH /api/verifications/supervisors/:userId/approve`. |
| role=Farmer | User is created with `status: 'active'` but `farmerProfileCompleted: false`. The frontend redirects them to `complete-farmer-profile/` on next login. |
| role=Worker | Same as Farmer but with the Worker dashboard. |

## Failure paths

- DTO invalid → 400 with field errors.
- Duplicate email → 400.
- Superuser self-registration → 400.
- Repository error (e.g. file write fails) → 500 (safe message).

## What the professor might ask

- **Q: Why can't I self-register as a Superuser?**
  A: Privilege escalation prevention. The Superuser role can approve supervisors, delete users, and read all data. Allowing self-registration would let anyone become admin.
- **Q: What stops a pending supervisor from logging in?**
  A: `AuthService.validateUser` checks `user.status` and throws `UnauthorizedException('Your account is pending approval. ...')`.
- **Q: How does a supervisor get approved?**
  A: A Superuser calls `PATCH /api/verifications/supervisors/:userId/approve` (the route is in `verifications/verifications.controller.ts`). The `VerificationsService` updates the user status to `active` and the supervisor verifications record to `approved`.
