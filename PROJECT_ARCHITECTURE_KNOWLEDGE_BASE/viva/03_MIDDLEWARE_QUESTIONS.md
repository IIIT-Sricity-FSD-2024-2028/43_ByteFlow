# Middleware Q&A

---

**Q1. What middleware exists?**
A: `RequestLoggingMiddleware` (active) and `RateLimitMiddleware` (declared but not wired). Helmet, CORS, and body parsers are also active but they are inline in `main.ts`, not NestJS middleware. See `12_MIDDLEWARE.md`.

**Q2. Why is middleware used?**
A: For things that depend on the raw HTTP request and response, not the NestJS execution context. E.g. timing a request, or logging after the response is finished.

**Q3. Where is it registered?**
A: In `AppModule.configure(consumer)` (`backend/src/app.module.ts`). `RequestLoggingMiddleware` is bound to `UsersController`, `TasksController`, `CropsController`, `PresenceController`, with an exclusion for `GET /presence/online`.

**Q4. Is it global or route-specific?**
A: Route-specific. Only 4 controllers go through `RequestLoggingMiddleware`. The other 20+ do not.

**Q5. What is the execution order?**
A: For a request to `GET /api/crops/:id`:
1. helmet (express)
2. cors (express)
3. json (express)
4. RequestLoggingMiddleware (NestJS, bound)
5. RolesGuard (class-level on CropsController)
6. ValidationPipe (global)
7. Controller method
8. Service method
9. Repository method
10. ResponseInterceptor (global)
11. ValidationExceptionFilter (global, on error)

**Q6. Middleware vs guard?**
A: Middleware runs at the express level, sees the raw request, no NestJS context (no `@Roles()`, no `ExecutionContext`). A guard runs inside the NestJS pipeline, has the `ExecutionContext`, and can read metadata via `Reflector`. Middleware is for cross-cutting HTTP concerns; guard is for authorisation.

**Q7. Middleware vs interceptor?**
A: Middleware runs before the NestJS pipeline. An interceptor wraps the controller method's execution and can transform the response observable.

**Q8. Middleware vs pipe?**
A: Pipe transforms or validates input before the controller method runs. Middleware is broader; pipes are specifically for the input shape.

**Q9. What happens if middleware rejects a request?**
A: It can `res.status(...).json(...).end()` and return. The request never reaches the controller. NestJS does not wrap middleware-rejected responses in the global filter (the filter only catches exceptions thrown inside the pipeline).

**Q10. What does the request logger do?**
A: Listens for `res.once('finish')` and writes `{ method, url, status, durationMs, userId, role }` to the daily log file. Skips `/socket.io` URLs.

**Q11. Why is the rate limiter not active?**
A: The middleware class exists and is unit-tested. A `RateLimitModule` is declared in `app.module.ts:60`, but `AppModule.imports` does not include it. So at runtime it never runs.

**Q12. What would you change to make rate limiting active?**
A: Add `RateLimitModule` to `AppModule.imports`, and in `AppModule.configure(consumer)`, call `consumer.apply(RateLimitMiddleware).forRoutes('*')` (or specific routes).

**Q13. Why exclude `presence/online` from the request logger?**
A: The presence endpoint is polled frequently by the frontend, so logging every poll would flood the file. The exclusion is in `app.module.ts:90-96`.

**Q14. Could you use a guard instead of middleware for logging?**
A: No. A guard runs before the controller, but you need the response time, which is only available after the response is sent. That requires middleware or an interceptor that uses `tap` on the response observable.

**Q15. Could you use an interceptor instead of middleware for logging?**
A: Yes — an interceptor that wraps the handler and measures the time would work. The team chose middleware for the bind-to-specific-controllers pattern.

**Q16. Where is the global filter?**
A: `backend/src/common/filters/validation-exception.filter.ts`, registered via `{ provide: APP_FILTER, useClass: ValidationExceptionFilter }` in `AppModule`.

**Q17. What does the global filter do for unknown errors?**
A: Returns HTTP 500 with `{ success: false, message: "Internal server error" }`. The real stack trace is logged via `FileLoggerService.logError`.

**Q18. Where is the global pipe?**
A: `ValidationPipe` in `main.ts:67-71`. `{ transform: true, whitelist: true, forbidNonWhitelisted: true }`.

**Q19. What is `whitelist: true`?**
A: Strips any property that is not declared on the DTO.

**Q20. What is `forbidNonWhitelisted: true`?**
A: Rejects the request with 400 if any property is not declared on the DTO.
