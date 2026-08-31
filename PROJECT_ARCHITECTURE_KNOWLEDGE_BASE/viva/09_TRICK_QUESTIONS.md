# Trick Questions

These are designed to expose whether you actually read the code. Each question has a trap and the correct answer.

---

**Q1. Is every endpoint protected by JWT?**
Trap: yes.
Answer: No. Only `GET /api/auth/me` uses `JwtAuthGuard`. All other endpoints are protected by the custom-header `RolesGuard`. Source: `backend/src/app.module.ts` (no global `JwtAuthGuard`), `backend/src/auth/guards/jwt-auth.guard.ts` is only applied on `me`.

**Q2. Is every business endpoint protected by role-based access control?**
Trap: yes.
Answer: No. The `RolesGuard` returns `true` when no `@Roles()` is set on a method. Many endpoints (e.g. `GET /api/users`, `DELETE /api/users/:id`, `PATCH /api/leaves/:id/approve`) lack `@Roles()`, so any role with valid headers can call them. Audit finding F-001.

**Q3. If I add `@Roles(UserRole.SUPERUSER)` to a method, does it become protected?**
A: Yes. `RolesGuard` reads the metadata, requires `x-role` + `x-user-id`, re-reads the user, verifies the role matches, and only then checks if the role is in the list.

**Q4. What happens if I send no `x-role` header?**
A: `RolesGuard` throws `UnauthorizedException("Role header (x-role) is required")` → 401.

**Q5. What if I send a valid `x-role` but a wrong `x-user-id`?**
A: `RolesGuard` calls `usersService.getUserById(+userId)`. If no user is found, `ForbiddenException("User not found in database")` → 403.

**Q6. What if I send `x-role: Superuser` and `x-user-id: 4` (a worker)?**
A: `RolesGuard` reads user 4 from the store, finds their role is `Worker`, sees it doesn't match `x-role`, and throws `ForbiddenException("Role mismatch. Your actual role is Worker. Cannot impersonate Superuser.")`.

**Q7. Is the data stored in Postgres?**
Trap: yes (the package.json has `pg` and `@nestjs/typeorm`).
Answer: No. The runtime persistence is a JSON file. `pg` and TypeORM are declared but not used. The TypeORM entities exist but no `TypeOrmModule.forRoot()` is registered. Audit: "TypeORM entities remain dead code".

**Q8. Are uploaded files served at `/uploads/<filename>`?**
Trap: yes (the controller returns `/uploads/<filename>` in the response).
Answer: No. `main.ts` mounts `frontend/` as static but not `uploads/`. The URL 404s. Audit F-002.

**Q9. Is there rate limiting?**
Trap: yes (the middleware exists and is unit-tested).
Answer: No at runtime. `RateLimitModule` is declared in `app.module.ts:60` but not in `AppModule.imports`. The middleware is never bound.

**Q10. Is there a global exception filter?**
A: Yes. `ValidationExceptionFilter` is registered via `APP_FILTER`. It handles all exceptions, including `ValidationError[]` from `ValidationPipe`, `HttpException`, and unknown errors. Unknown errors are turned into a safe 500 with a generic message.

**Q11. Is the response always wrapped in `{ success, data, message }`?**
A: Yes, by the global `ResponseInterceptor`. If a controller returns an object with `success` already, it is passed through.

**Q12. What is the difference between `whitelist: true` and `forbidNonWhitelisted: true`?**
A: `whitelist: true` silently strips unknown properties. `forbidNonWhitelisted: true` rejects the request with 400 if unknown properties are present. This project uses `forbidNonWhitelisted: true`, so unknown properties cause a 400.

**Q13. What happens if the database is unavailable?**
Trap: assume a real DB.
Answer: The "database" is a JSON file. If the file cannot be read, the seed is used. If the file cannot be written, mutations fail with 500 but the in-memory store is still updated. The data is lost on restart.

**Q14. What happens if validation fails?**
A: `ValidationPipe` throws `ValidationError[]`. The global filter catches it and returns 400 with `{ success: false, errors: [{ field, message }, ...] }`.

**Q15. Can a user call this API directly without using the frontend?**
A: Yes. The frontend is just a UI. Any user (or attacker) with valid headers can call any endpoint whose `@Roles()` allows their role.

**Q16. Where exactly is the role checked?**
A: In `RolesGuard.canActivate` (`backend/src/common/guards/roles.guard.ts` line 21 onwards). It reads the `x-role` and `x-user-id` headers, looks up the user, compares the role, then checks `@Roles(...)`.

**Q17. Which component triggers this endpoint?**
A: It depends. For login, the login page. For other endpoints, the relevant feature page (e.g. `frontend/create-task/`). The trigger is always a user action; there are no background jobs.

**Q18. What is the difference between the frontend restriction and the backend restriction?**
A: Frontend: `api-client.js` reads the role from `localStorage` and decides which page to render. Backend: `RolesGuard` reads `x-role` + `x-user-id` and verifies them against the database. The frontend can be bypassed (edit `localStorage`); the backend cannot be bypassed without forging a valid role+id pair.

**Q19. Why is this middleware global?**
A: It is not global. `RequestLoggingMiddleware` is bound to 4 controllers only.

**Q20. What would happen if this guard were removed?**
A: `RolesGuard` removal: any request would reach the controller regardless of role. `JwtAuthGuard` removal on `/auth/me`: `/auth/me` would no longer require a valid JWT.

**Q21. Can a user call `/api/users` directly?**
A: Yes. With the `x-role` + `x-user-id` headers set to any existing user, the user list is returned. This is finding F-001.

**Q22. What happens to the seed users on every restart?**
A: They are re-seeded only if the JSON file is missing. If the file exists, the seed is NOT applied — the file's contents are used. So the seed is only for first boot.

**Q23. Why is the seed in source?**
A: For demo and testing convenience. The seed includes the public demo credentials.

**Q24. Is there a separate auth service?**
A: Yes, `AuthService` (`backend/src/auth/auth.service.ts`). It is separate from `UsersService` (which is the user CRUD). `AuthService` calls `UsersService.getAllUsers` and `UsersService.createUser`.

**Q25. Where is the `JwtAuthGuard` registered?**
A: Only on `GET /api/auth/me` via `@UseGuards(JwtAuthGuard)`. It is not global.

**Q26. What is the role of `main.ts` vs `app.module.ts`?**
A: `main.ts` is the bootstrap entry — it sets up express-level middleware, global pipes, Swagger, static assets, and starts listening. `app.module.ts` is the root NestJS module — it imports feature modules, registers global interceptors/filters, and binds route-scoped middleware.

**Q27. If you delete the data file and restart, what happens?**
A: The seed data is loaded (5 users, a few crops, etc.), passwords are bcrypt-hashed, and the file is rewritten.

**Q28. What is the difference between `Reflector.getAllAndOverride` and `Reflector.get`?**
A: `getAllAndOverride` reads the metadata from the handler first, then falls back to the class. `get` only reads from one source. `RolesGuard` uses `getAllAndOverride` so a method-level `@Roles()` overrides a class-level one.

**Q29. What does the `LocalStrategy` do?**
A: It is a `passport-local` strategy for username/password. It is defined in `backend/src/auth/strategies/local.strategy.ts` but is not registered in `AuthModule`. So it is dead code (or only used by tests).

**Q30. Where is CORS configured?**
A: `main.ts` lines 31-58. It is a function-based check on the `Origin` header.

**Q31. What is the body-parser limit?**
A: 10MB, in `main.ts`. This is intentional for the legacy KYC flow that uses base64 JSON.

**Q32. How is the JWT verified if the signing key changes?**
A: If `JWT_SECRET` changes, all existing JWTs become invalid. The `JwtStrategy` uses `jwtSecret()` which reads the env var at request time, so the change takes effect on the next request.

**Q33. What is the role of the `ValidationExceptionFilter`'s `safeLogError`?**
A: It wraps `fileLogger.logError` in a try/catch so that a logging failure never breaks the response. If the logger is broken, the error is written to `process.stderr` and swallowed.
