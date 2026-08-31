# Rapid-Fire Q&A (100+)

Short questions and one-line answers. Use for last-minute review.

Q: What framework is the backend using?
A: NestJS 10 on Node.js with TypeScript 5.

Q: Where is the root module?
A: `backend/src/app.module.ts`.

Q: Where is the bootstrap?
A: `backend/src/main.ts`.

Q: Where is the database?
A: A JSON file at `backend/data/byteflow-data.json`, hydrated into `inMemoryStore` in `backend/src/common/data-store.ts`.

Q: What is `inMemoryStore`?
A: A module-level singleton object with 17 arrays and ID counters. Source: `backend/src/common/data-store.ts`.

Q: How is the in-memory store persisted?
A: `fs.writeFileSync` in `backend/src/common/data-file.ts`.

Q: Where is the JSON file?
A: `backend/data/byteflow-data.json`.

Q: How is authentication implemented?
A: JWT for `/auth/me` only, custom header scheme (`x-role` + `x-user-id`) for everything else.

Q: What is the JWT lifetime?
A: 24 hours.

Q: What is the JWT algorithm?
A: HS256 (default of `jsonwebtoken.sign`).

Q: Where is the JWT secret loaded?
A: `backend/src/auth/jwt.config.ts` `jwtSecret()`.

Q: How is the password hashed?
A: bcrypt via `bcryptjs`.

Q: Where is the `LoginDto`?
A: Defined inline in `backend/src/auth/auth.controller.ts`.

Q: Where is the login handler?
A: `AuthController.login` in `backend/src/auth/auth.controller.ts`.

Q: What does `AuthService.login` do?
A: `validateUser` (lookup + bcrypt + status check) + `jwt.sign`.

Q: How is the user looked up during login?
A: `usersService.getAllUsers()` then linear scan by email/phone.

Q: What happens if both email and phone are missing?
A: 400 `Email or phone is required`.

Q: What is the role of `RolesGuard`?
A: Verify `x-role` + `x-user-id` against the store and `@Roles(...)` metadata.

Q: Where is `RolesGuard`?
A: `backend/src/common/guards/roles.guard.ts`.

Q: Where is `@Roles`?
A: `backend/src/common/decorators/roles.decorator.ts`.

Q: What does the global filter do?
A: Turns exceptions into a uniform JSON envelope and logs errors. Source: `backend/src/common/filters/validation-exception.filter.ts`.

Q: What does the global interceptor do?
A: Wraps successful responses in `{ success: true, data, message }`. Source: `backend/src/common/interceptors/response.interceptor.ts`.

Q: What does the global pipe do?
A: Validates DTOs, transforms, strips/forbids unknown properties. Source: `main.ts`.

Q: What middleware is active?
A: `RequestLoggingMiddleware`, bound to 4 controllers.

Q: What middleware is not active?
A: `RateLimitMiddleware`. `RateLimitModule` is not in `AppModule.imports`.

Q: What is Helmet doing?
A: Setting standard security headers; CSP is disabled.

Q: What is CORS allowing?
A: Self-origin, anything in `CORS_ORIGINS`, or `*` if listed.

Q: What are the methods allowed by CORS?
A: GET, POST, PUT, PATCH, DELETE, OPTIONS.

Q: What headers are allowed by CORS?
A: Content-Type, Authorization, x-role, x-user-id.

Q: What is the response shape on success?
A: `{ success: true, data, message }`.

Q: What is the response shape on error?
A: `{ success: false, data: null, message, errors? }`.

Q: What is the body size limit?
A: 10MB.

Q: What is the global prefix?
A: `/api`.

Q: Where is Swagger?
A: `/api/docs`.

Q: What is the default port?
A: 3000 in `main.ts`, 8000 in `start.sh`.

Q: How do you start the project?
A: `./start.sh` (POSIX) or `start.bat` (Windows).

Q: How do you install dependencies?
A: `cd backend && npm install`.

Q: How do you run tests?
A: `cd backend && npm test`.

Q: How do you build?
A: `cd backend && npm run build`.

Q: Where is the build output?
A: `backend/dist/`.

Q: How do you run in production?
A: `cd backend && npm run start:prod` (after `npm run build`).

Q: What test framework is used?
A: Jest 29 with `ts-jest`.

Q: How many test suites are there?
A: 10, with 40 tests (per audit).

Q: What is the role of `BroadcastGateway`?
A: Fan out change events to Socket.IO clients.

Q: What events are emitted?
A: `users:change`, `tasks:change`, `crops:change`, `resources:change`, `issues:change`, `attendance:change`, `presence:online`, `presence:offline`, `checkin:approved`, `checkout:approved`.

Q: What rooms are used?
A: `role:<Role>`, `user:<id>`.

Q: What is the frontend SDK?
A: `frontend/api-client.js`.

Q: How does the frontend send auth?
A: `Authorization: Bearer <jwt>`, `x-role`, `x-user-id` headers.

Q: Where is the JWT stored on the client?
A: `localStorage`.

Q: What is the role of `setSessionUser`?
A: Store the token + user info in `localStorage`.

Q: What is the role of `getRole`?
A: Return the role from `localStorage`.

Q: How does the frontend connect to Socket.IO?
A: Loads `/socket.io/socket.io.js` (served by backend) with a CDN fallback.

Q: How does the frontend subscribe to events?
A: `apiClient.enableAutoRefresh({ users, tasks, ... })` registers `socket.on(...)` listeners.

Q: What is the path to the in-memory store?
A: `backend/src/common/data-store.ts`.

Q: How is ID generated?
A: `++inMemoryStore.idCounters.<entity>`.

Q: How is password storage handled?
A: bcrypt hash at create time; compared at login.

Q: How is the seed loaded?
A: `getSeedData()` in `data-store.ts`.

Q: What is the first boot behavior?
A: Seed loaded, passwords hashed, file written.

Q: What is the subsequent boot behavior?
A: JSON file loaded into `inMemoryStore`.

Q: Where is the upload destination?
A: `backend/uploads/`.

Q: Why does the upload URL 404?
A: `main.ts` does not mount `uploads/` as static (F-002).

Q: What is the upload middleware?
A: Multer, with a `fileFilter` and `limits`.

Q: What is the upload validation?
A: MIME + extension + magic number.

Q: How is the Workers dashboard different from the Farmer dashboard?
A: Different page folders; different role check in `RolesGuard` (though both are subject to the same `findAll` gap).

Q: What is the difference between a service and a controller?
A: Controller handles HTTP; service handles business logic.

Q: What is the difference between a service and a repository?
A: Service orchestrates; repository reads/writes the store.

Q: How many modules are there?
A: 24.

Q: How many controllers are there?
A: 24 (one per module).

Q: How are tests run?
A: `jest` with `ts-jest`.

Q: What is the lint tool?
A: ESLint with `@typescript-eslint`.

Q: What is the format tool?
A: Prettier.

Q: Where is the audit report?
A: `audit-report/19-independent-audit.md`.

Q: What is F-001?
A: `GET /api/users` returns the full user list without role enforcement.

Q: What is F-002?
A: Uploaded file URLs 404.

Q: What is F-003?
A: The `audit-report/` directory was not present at the start of the audit.

Q: How do you reset the data?
A: Delete `backend/data/byteflow-data.json` and restart.

Q: How do you seed fresh?
A: Same as reset.

Q: What is the demo Superuser?
A: `admin@farmops.com / admin123`.

Q: What is the demo Farmer?
A: `farmer@farmops.com / farmer123`.

Q: What is the demo Supervisor?
A: `supervisor@farmops.com / super123`.

Q: What is the demo Worker?
A: phone `9876543213 / worker123`.

Q: What is the role enum?
A: `backend/src/common/enums/role.enum.ts` — `UserRole.SUPERUSER`, `SUPERVISOR`, `FARMER`, `WORKER`.

Q: What is the role string?
A: `"Superuser"`, `"Supervisor"`, `"Farmer"`, `"Worker"`.

Q: What is the difference between `RolesGuard` and `JwtAuthGuard`?
A: `RolesGuard` reads `x-role` + `x-user-id`; `JwtAuthGuard` decodes the JWT.

Q: What is the difference between a Guard and an Interceptor?
A: Guard decides whether to proceed; Interceptor wraps the request/response.

Q: What is the difference between a Pipe and a Middleware?
A: Pipe runs after middleware, has access to the NestJS context; middleware is raw express-level.

Q: What is `forwardRef`?
A: A NestJS helper to break circular DI.

Q: Where is `forwardRef` used?
A: In `UsersService` constructor and other places where services depend on each other.

Q: What is `APP_INTERCEPTOR`?
A: A NestJS provider token for registering a global interceptor.

Q: What is `APP_FILTER`?
A: A NestJS provider token for registering a global filter.

Q: How are CORS credentials handled?
A: `credentials: true` in `main.ts`.

Q: What is the type of an exception thrown by class-validator?
A: `ValidationError[]`.

Q: What does the `ValidationPipe` do on a missing required field?
A: Throws `ValidationError[]`; the global filter returns 400 with field-level errors.

Q: What is the difference between `BadRequestException` and `UnauthorizedException`?
A: 400 vs 401.

Q: What is the difference between `UnauthorizedException` and `ForbiddenException`?
A: 401 (no/invalid credentials) vs 403 (authenticated but not allowed).

Q: What is the seed for the JSON file?
A: 5 users (1 Superuser, 1 Supervisor, 1 Farmer, 2 Workers), 2 crops, a few tasks, etc.

Q: What is the simplest controller?
A: `AuthController`.

Q: What is the most complex controller?
A: Likely `CropsController` (timeline sub-routes) or `VerificationsController` (multiple approval paths).

Q: What is the structure of a typical module?
A: `<module>.module.ts`, `<module>.controller.ts`, `<module>.service.ts`, `<module>.repository.ts`, `dto/`, `entities/`, `*.spec.ts`.

Q: What is the difference between an entity and a DTO?
A: Entity is the storage shape; DTO is the API input/output shape.

Q: Why are the TypeORM entities unused?
A: INFERENCE: the project pivoted to JSON file store and did not clean up the entities.

Q: What is the role of `users.repository.sanitize.utils.ts`?
A: Strip `password` and `generatedPassword` from user responses.

Q: What is the role of `name.utils.ts`?
A: Build display names from firstName/lastName.

Q: How is the JWT decoded?
A: `jwt.verify(token, secret)` in `JwtStrategy`.

Q: How is the JWT signed?
A: `jwt.sign(payload, secret, { expiresIn: '24h' })`.

Q: How is the request id traced?
A: There is none. Logs use method + URL.

Q: How is the response time measured?
A: `Date.now() - start` in `RequestLoggingMiddleware`.

Q: How is the server shut down?
A: `./start.sh stop` or `Ctrl+C` (which triggers the trap).

Q: What is the role of the trap in `start.sh`?
A: Catch `EXIT INT TERM` to stop the background process.

Q: What is the role of `.run/app.pid`?
A: Track the background process ID.

Q: What is the role of `.run/app.log`?
A: Capture `start.sh` output.

Q: What is `favicon.ico`?
A: Served by `frontend/` (likely).

Q: What is the entry page?
A: `/global/index.html`.

Q: What does the demo `super123` correspond to?
A: The Supervisor's seed password.

Q: What is the response if I call `/api/users/pending-approvals` without headers?
A: 401 `Role header (x-role) is required`.

Q: What if I call it with `x-role: Superuser` and `x-user-id: 1`?
A: 200 with the list of pending users.

Q: What if I call it with `x-role: Worker` and `x-user-id: 4`?
A: 200 with the list (because no `@Roles()` on this method).

Q: What is the role of `BroadcastGateway.getOnlineUsers`?
A: Return the set of currently connected user IDs.

Q: How is presence tracked?
A: In-memory `Map<socketId, { role, userId? }>` in `BroadcastGateway`.

Q: What happens to presence on server restart?
A: Lost. The `Map` is empty until clients reconnect.
