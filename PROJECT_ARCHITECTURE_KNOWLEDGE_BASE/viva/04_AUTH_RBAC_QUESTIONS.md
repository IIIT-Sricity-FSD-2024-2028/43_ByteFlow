# Auth & RBAC Q&A (30+)

---

**Q1. How does a user log in?**
A: `POST /api/auth/login` with `{ email }` or `{ phone }` and `{ password }`. See `flows/01_LOGIN_FLOW.md`.

**Q2. How is the password stored?**
A: bcrypt-hashed. `bcryptjs.compare` is used at login. Seed passwords are hashed at boot if they aren't already.

**Q3. What is the token?**
A: A JWT signed with `JWT_SECRET`, valid for 24 hours. Algorithm HS256.

**Q4. Where is the JWT stored on the client?**
A: `localStorage`, via `frontend/api-client.js`.

**Q5. How is the JWT sent on subsequent requests?**
A: `Authorization: Bearer <token>` header. `api-client.js` adds it on every call.

**Q6. How is the JWT verified?**
A: Only on `GET /api/auth/me`, by `JwtAuthGuard` → `JwtStrategy` → `usersService.getUserById(payload.sub)`.

**Q7. Why isn't JWT used on every endpoint?**
A: Design choice. Every other endpoint uses the custom header scheme. See `11_AUTHORIZATION_RBAC.md`.

**Q8. What headers does the frontend send?**
A: `Content-Type: application/json`, `Authorization: Bearer <token>`, `x-role: <role>`, `x-user-id: <userId>`.

**Q9. What is `x-role`?**
A: A header carrying the role string (`Superuser`, `Supervisor`, `Farmer`, `Worker`) used by `RolesGuard` to check permissions.

**Q10. What is `x-user-id`?**
A: A header carrying the user's numeric id, used by `RolesGuard` to look up the user and verify the role matches.

**Q11. What is `RolesGuard`?**
A: `backend/src/common/guards/roles.guard.ts`. It reads `@Roles(...)` metadata; if absent, allows through. If present, requires `x-role` and `x-user-id` and the user's stored role to be in the required list.

**Q12. What is `@Roles`?**
A: A decorator defined in `backend/src/common/decorators/roles.decorator.ts`. Sets metadata that `RolesGuard` reads.

**Q13. How is the role checked?**
A: `RolesGuard` calls `usersService.getUserById(+userId)`. If the stored user's `role` matches `x-role`, and `x-role` is in `@Roles(...)`, the request is allowed.

**Q14. What if the role doesn't match?**
A: `ForbiddenException("Role mismatch. Your actual role is X. Cannot impersonate Y.")`.

**Q15. What if `x-user-id` is missing?**
A: `UnauthorizedException("User ID header (x-user-id) is required for authorization")`.

**Q16. What if `x-role` is missing?**
A: `UnauthorizedException("Role header (x-role) is required")`.

**Q17. Can I bypass `RolesGuard`?**
A: Only by removing the `@UseGuards(RolesGuard)` from the controller, or by writing a route that doesn't have `@Roles()` (in which case the guard returns true for any valid headers).

**Q18. How is a supervisor created?**
A: Self-registration via `POST /api/auth/register` with `role: "Supervisor"`. The user is created with `status: "PENDING_VERIFICATION"`. A Superuser must call `PATCH /api/verifications/supervisors/:userId/approve` to flip the status to `active`.

**Q19. Can a pending supervisor log in?**
A: No. `AuthService.validateUser` throws `UnauthorizedException("Your account is pending approval. ...")`.

**Q20. What is a Superuser?**
A: An admin role. The seed Superuser is `admin@farmops.com / admin123`. Superusers can approve supervisors, manage users, see global analytics.

**Q21. Can a Superuser self-register?**
A: No. `AuthService.register` throws `BadRequestException("Self-registration as Superuser is not allowed")`.

**Q22. How is a Worker's role decided?**
A: Self-registration defaults to `role: "Worker"` if no role is specified. The dashboard then guides them to the Worker view.

**Q23. What is the difference between authentication and authorization?**
A: Authentication = who you are (login, JWT). Authorization = what you can do (RolesGuard, @Roles). In this system, auth is split: JWT for `/auth/me`, custom headers for the rest.

**Q24. Why is the JWT not enough?**
A: The design uses custom headers for business endpoints, supposedly for logging clarity. INFERENCE.

**Q25. What are the risks of the custom header scheme?**
A: Headers are not signed; a user can edit `localStorage` and change the role they send. The guard re-reads the user from the store to prevent impersonation of a role you do not own, but cannot prevent a user from acting as their own other role.

**Q26. How are roles stored in the database?**
A: As a string on the `User` record: `"Superuser"`, `"Supervisor"`, `"Farmer"`, or `"Worker"`. The `UserRole` enum (`backend/src/common/enums/role.enum.ts`) is the source of truth.

**Q27. What is `RolesGuard` reading from?**
A: `Reflector.getAllAndOverride(ROLES_KEY, [handler, class])`. The `ROLES_KEY` is the metadata key set by `@Roles(...)`.

**Q28. What happens if a user has multiple roles?**
A: They can send any of their roles in `x-role`. The guard verifies the role is one of their actual roles. There is no concept of "active role".

**Q29. Can a role be elevated?**
A: Only by a Superuser via `PATCH /api/users/:id/approve` (for supervisor verification) or by directly editing the `role` field via `PUT /api/users/:id`. (The latter has no role check, so it is a gap.)

**Q30. How are permissions enforced at the database level?**
A: They are not. All authorization is in the application layer. The "database" is a JSON file with no row-level security.

**Q31. Where is the login form?**
A: `frontend/unified-login/`, plus per-role login folders (`superuser-login/`, `supervisor-login/`, `farmer-login/`, `worker-login/`).

**Q32. What is the response to a successful login?**
A: `{ accessToken, user: { id, name, email, role, status, farmerProfileCompleted, farmerProfile, assignedSupervisorId } }`.

**Q33. How is logout implemented?**
A: Client-side only. The page script clears `localStorage` and redirects to the login page. There is no server-side session to invalidate.

**Q34. What is the JWT lifetime?**
A: 24 hours.

**Q35. What happens when the JWT expires?**
A: Any protected call returns 401. The frontend's `handleSessionExpired` clears `localStorage` and redirects to login. The user must log in again — there are no refresh tokens.

**Q36. How is the role used by the frontend?**
A: For routing: a `Farmer` with `farmerProfileCompleted: false` is sent to the profile-completion page; a `Supervisor` with `status !== 'active'` is sent to the verification page. See `frontend/api-client.js`.
