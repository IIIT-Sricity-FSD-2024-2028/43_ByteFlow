# Architecture Q&A

30+ questions with file-grounded answers.

---

**Q1. What is the overall architecture?**
A: A modular monolith. One NestJS process serves the JSON API under `/api/*` and the static HTML/JS frontend from `/`. State is held in an in-memory store and persisted to a JSON file. A Socket.IO gateway pushes real-time updates. See `03_ARCHITECTURE.md`.

**Q2. What layers does the system have?**
A: Browser → main.ts (helmet/cors/json) → middleware → guards (RolesGuard, JwtAuthGuard) → ValidationPipe → controller → service → repository → in-memory store → JSON file. Responses are wrapped by ResponseInterceptor; errors are caught by ValidationExceptionFilter. See `03_ARCHITECTURE.md`.

**Q3. Why a modular monolith?**
A: The system is small, single-tenant, and a JSON file is the only persistence. There is no operational reason to split. INFERENCE: a future split into e.g. a finance service would be possible but is not currently justified.

**Q4. What is the request lifecycle?**
A: See `19_REQUEST_RESPONSE_LIFECYCLE.md`. The exact order: helmet → cors → json → RequestLoggingMiddleware (only for 4 controllers) → RolesGuard (class-level on most) → ValidationPipe → controller → service → repository → store → ResponseInterceptor → HTTP. Errors are caught by ValidationExceptionFilter.

**Q5. Where is business logic?**
A: In services, e.g. `backend/src/users/users.service.ts`, `backend/src/tasks/tasks.service.ts`. Controllers are thin wrappers that translate HTTP to service calls.

**Q6. Why are controllers separated from services?**
A: Standard layered architecture. It allows the service to be reused (e.g. by a future job runner), and keeps the controller focused on HTTP concerns (DTOs, status codes, response shaping).

**Q7. What is the responsibility of each layer?**
A: Controller: HTTP routing and DTO validation glue. Service: business rules and orchestration (including broadcasting events). Repository: read/write the in-memory store. Pipe/Guard/Interceptor/Filter: cross-cutting concerns.

**Q8. Is this microservice or monolithic?**
A: Monolithic. One process. Single in-memory store.

**Q9. What transport does the frontend use?**
A: HTTP (fetch) for the API and WebSocket (Socket.IO) for real-time push. See `06_FRONTEND_ARCHITECTURE.md` and `frontend/api-client.js`.

**Q10. What is the role of `main.ts`?**
A: Bootstrap. It creates the app, registers helmet/CORS/JSON/global pipes/Swagger, mounts the static frontend, sets the global `/api` prefix, validates `JWT_SECRET` is set, and starts listening. See `07_BACKEND_ARCHITECTURE.md`.

**Q11. What is the role of `app.module.ts`?**
A: Root module. It imports the 24 feature modules and registers two global providers: `ResponseInterceptor` and `ValidationExceptionFilter`. It also binds `RequestLoggingMiddleware` to 4 controllers. It does NOT include `RateLimitModule` in its `imports` array. See `07_BACKEND_ARCHITECTURE.md` and `12_MIDDLEWARE.md`.

**Q12. How are modules organised?**
A: One NestJS module per feature. Each module has controller, service, repository, DTOs, entities (TypeORM, unused), and optional spec files. See `05_MODULE_ARCHITECTURE.md`.

**Q13. What design patterns are in use?**
A: Layered architecture, Repository, Module, DTO + Validation, Dependency Injection, Singleton, Strategy (passport), Decorator, Interceptor (response), Filter (error), Gateway (WebSocket), Middleware pipeline, Observer (loose, via Socket.IO). See `29_DESIGN_PATTERNS.md`.

**Q14. What is the difference between a service and a repository?**
A: The service contains business logic, may orchestrate multiple repositories, and may broadcast events. The repository only reads/writes the in-memory store.

**Q15. Why is the response always wrapped in `{ success, data, message }`?**
A: It is a global `ResponseInterceptor` (`backend/src/common/interceptors/response.interceptor.ts`). It enforces a uniform envelope so the frontend can rely on `data.success`.

**Q16. How do errors get to the frontend?**
A: Any thrown error is caught by the global `ValidationExceptionFilter` (`backend/src/common/filters/validation-exception.filter.ts`). It shapes the response as `{ success: false, data: null, message, errors? }`.

**Q17. Is there event-driven communication?**
A: Yes, via the Socket.IO gateway. Services call `broadcastXxxChange(...)` after a mutation; the gateway emits to relevant rooms. See `18_SERVICE_COMMUNICATION.md`.

**Q18. Is there an event bus or message queue?**
A: No.

**Q19. Is there RPC?**
A: No. Service-to-service is plain constructor injection. The only non-HTTP transport is Socket.IO. See `17_RPC_ARCHITECTURE.md`.

**Q20. What is the data flow for a typical CRUD request?**
A: See `20_DATA_FLOW.md`. Input → DTO → service → repository → in-memory store → JSON file → BroadcastGateway → ResponseInterceptor → HTTP.

**Q21. What is the role of the in-memory store?**
A: It is the only source of truth for the running process. `backend/src/common/data-store.ts` exports `inMemoryStore` as a singleton; all repositories read/write it.

**Q22. How is the store persisted?**
A: `saveData(inMemoryStore)` calls `fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2))`. See `backend/src/common/data-file.ts`. The file is `backend/data/byteflow-data.json`.

**Q23. What happens at server start?**
A: `main.ts` runs `await initStore()` which loads the JSON file (or seeds the initial data if missing), then `app.listen(port)`. See `07_BACKEND_ARCHITECTURE.md` and `data-store.ts`.

**Q24. How does the system identify a user?**
A: Two ways: (1) for `/auth/me`, the JWT in `Authorization: Bearer …` is decoded and the user is looked up. (2) for every other route, the `x-user-id` header is read and the user is looked up in the store. The `x-role` header must match the user's role in the store.

**Q25. How is state maintained?**
A: Server: in-memory store + JSON file. Client: `localStorage` for token/userId/role, in-DOM for transient UI.

**Q26. What are the important dependencies?**
A: NestJS 10, TypeScript 5, passport + passport-jwt, jsonwebtoken, bcryptjs, class-validator, helmet, socket.io, swagger. Plus declared-but-unused: typeorm, @nestjs/typeorm, pg. See `28_DEPENDENCIES.md`.

**Q27. What is the deployment topology?**
A: Single Node process. `start.sh` runs it in the background and tails `.run/app.log`. No Docker, no Kubernetes, no PM2, no CI/CD. See `32_DEPLOYMENT_ARCHITECTURE.md`.

**Q28. How does the system scale?**
A: It does not. The in-memory store and JSON file are single-process. Recommended next step: migrate to Postgres (TypeORM entities already exist). See `33_PERFORMANCE.md`.

**Q29. What are the main weaknesses?**
A: See `36_TECHNICAL_DEBT.md` and `37_SECURITY_WEAKNESSES.md`. Top three: F-001 (unauthenticated user list), F-002 (uploaded files not served), custom-header auth is XSS-vulnerable.

**Q30. If you had to change one thing, what would it be?**
A: Add `@Roles(...)` to every controller method to make the `RolesGuard` actually do its job. Or move to JWT for all routes. Or migrate to Postgres.

**Q31. What is the difference between a guard and an interceptor?**
A: A guard decides whether the request proceeds to the controller. An interceptor wraps the execution (request/response) and can transform the result. Guards run before the controller; interceptors run around it.

**Q32. Why middleware instead of a guard?**
A: Middleware is needed for things that depend on the raw request/response (e.g. timing the response, or finishing after the response is sent). Guards can't do that.

**Q33. What is the purpose of the global `ValidationPipe`?**
A: It validates DTOs, transforms payloads, strips unknown properties, and rejects requests with extra properties. See `15_PIPES_VALIDATION.md`.

**Q34. How is the system tested?**
A: 10 Jest unit-test suites, 40 tests, all green. No e2e, no controller tests, no auth-flow tests. See `31_TESTING_ARCHITECTURE.md`.

**Q35. What logging exists?**
A: A file-based logger (`FileLoggerService`) writes to `backend/logs/app-*.log` and `error-*.log`. A request-logger middleware logs every completed request to the 4 bound controllers. See `34_LOGGING_MONITORING.md`.
