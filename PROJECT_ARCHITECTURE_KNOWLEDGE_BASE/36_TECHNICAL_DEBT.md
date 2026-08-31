# 36 — Technical Debt

| # | File | Evidence | Problem | Impact | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| 1 | `backend/src/common/data-store.ts` | entire file | Single in-memory store, JSON file as DB | No transactions, no concurrency, no horizontal scaling, file grows unboundedly | Migrate to Postgres (TypeORM entities already exist) |
| 2 | `backend/src/main.ts` | only mounts `frontend/` for static assets | `uploads/` is not served (F-002) | Uploaded files 404 from their returned URL | Add `app.useStaticAssets(path.join(__dirname, '..', 'uploads'), { prefix: '/uploads/' })` |
| 3 | `backend/src/users/users.controller.ts` | `findAll()` lacks `@Roles()` | Anyone with valid headers can list all users (F-001) | Data leakage, including potential password exposure if sanitization regresses | Add `@Roles(UserRole.SUPERUSER)` to `findAll` |
| 4 | `backend/src/main.ts` | `helmet({ contentSecurityPolicy: false })` | CSP disabled | XSS attacks not blocked by browser | Migrate frontend to nonce/hash CSP |
| 5 | `backend/src/common/middleware/rate-limit.middleware.ts` | exists but `RateLimitModule` not in `AppModule.imports` | Rate limiter is dead code | No protection against brute force / scraping | Add `RateLimitModule` to `imports` and bind the middleware in `configure()` |
| 6 | `backend/src/common/gateways/broadcast.gateway.ts` | `@WebSocketGateway({ cors: { origin: '*' } })` | WS CORS is wildcard | Any origin can open a socket | Restrict to known origins |
| 7 | `backend/src/users/users.controller.ts` and many other controllers | many `find*`/`get*` methods have no `@Roles()` | Authorization is effectively optional for reads | Users can read data outside their role | Audit and add `@Roles(...)` to every route |
| 8 | `backend/src/auth/auth.module.ts` | `LocalStrategy` exists but probably not registered in `passport` | Possibly dead code | Confusion; lint noise | Either register and use it, or remove it |
| 9 | `backend/src/users/entities/*.entity.ts` and every other module's `entities/` | TypeORM entities, never used | Dead code | Maintenance burden, confusion | Either wire them up via `TypeOrmModule.forRoot()` or delete them |
| 10 | `backend/package.json` | `passport-local` declared, used by possibly-unused strategy | Unused dependency | Larger install | Remove |
| 11 | `backend/package.json` | `@nestjs/jwt` declared, project uses `jsonwebtoken` directly | Inconsistency | Confusing | Either use `@nestjs/jwt`'s `JwtService` or remove the dep |
| 12 | `frontend/api-client.js` | 852 lines, no tests | Large untested client | One bug breaks many pages | Extract per-resource modules; add a minimal smoke test |
| 13 | `backend/src/auth/strategies/local.strategy.ts` | exists | Likely unused | Dead code | Remove or wire up |
| 14 | `backend/src/main.ts` | JSON body limit 10MB | Large attack surface for memory | DoS risk | Reduce to ~1MB; migrate large uploads to multipart only |
| 15 | `backend/src/auth/jwt.config.ts` | `expiresIn: '24h'` | Long-lived tokens | Token theft is impactful | Add refresh tokens; shorten access token TTL |
| 16 | `frontend/api-client.js` | Token in `localStorage` | XSS-vulnerable storage | Token theft if XSS | Move to httpOnly cookie (requires backend changes) |
| 17 | `backend/src/finance/finance.controller.ts` | no `@Roles()` | Anyone with headers can read finance | Data leakage | Add `@Roles(UserRole.SUPERUSER, UserRole.FARMER)` (and the service must enforce per-user) |
| 18 | `backend/src/attendance/attendance.controller.ts` | `PATCH /attendance/approve` has no `@Roles()` | Anyone with headers can approve | Unauthorized actions | Restrict to Farmer/Supervisor |
| 19 | `backend/src/leaves/leaves.controller.ts` | `PATCH /leaves/:id/approve` has no `@Roles()` | Same as attendance | Same | Restrict |
| 20 | `backend/src/inspections/inspections.controller.ts` | no `@Roles()` on most methods | Anyone with headers can manage inspections | Data leakage / integrity | Restrict |
| 21 | `backend/src/users/users.controller.ts` | `deleteUser` lacks `@Roles()` | Anyone can delete a user by id | Privilege escalation | Add `@Roles(UserRole.SUPERUSER)` |
| 22 | `backend/src/verifications/verifications.controller.ts` | approval routes lack `@Roles()` | Anyone can approve a supervisor | Privilege escalation | Add `@Roles(UserRole.SUPERUSER)` |
| 23 | `backend/src/finance/finance.repository.ts` etc. | no pagination | Endpoints return entire list | Performance issue at scale | Add `limit`/`offset` |
| 24 | `frontend/<every-page>/` | no per-page documentation | Hard to onboard new devs | Maintenance | Add a short `README.md` per page |
| 25 | `backend/src/` | 20 pre-existing unused-import lint warnings | Lint not enforced | Code rot | Run `npm run lint` in CI |
| 26 | `backend/src/main.ts` | `console.log` used in addition to logger | Two log streams | Confusing | Remove `console.log`, use the logger only |
| 27 | `backend/src/auth/auth.service.ts` | `validateUser` scans all users on every login | O(n) per login | Performance | Add a hash index keyed by email/phone |
| 28 | `backend/src/plans/plans.module.ts` | `system-plans.ts` is a hard-coded catalog | Magic strings | Refactor risk | Move to a config file or DB |
| 29 | `backend/src/presence/presence.controller.ts` | `getOnlineUsers` reads from `BroadcastGateway.getOnlineUsers`, which uses an in-memory `Map` | Lost on restart | Stale state | Persist presence periodically (probably not worth it) |
| 30 | `backend/src/upload/upload.controller.ts` | `Multer` writes the file before `UploadService` re-validates magic numbers | Disk usage for rejected uploads | Storage waste | Use a `fileFilter` that reads magic numbers before accepting |
