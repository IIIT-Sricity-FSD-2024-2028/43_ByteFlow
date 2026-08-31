# 29 — Design Patterns

Every pattern listed here is grounded in actual code.

## Layered architecture

- **Evidence**: every controller delegates to a service; every service delegates to a repository; every repository mutates `inMemoryStore`.
- **Why**: classic separation of concerns. The controller handles HTTP, the service handles business logic, the repository handles storage.
- **Files**: `backend/src/users/users.controller.ts`, `backend/src/users/users.service.ts`, `backend/src/users/users.repository.ts`.

## Module pattern (per NestJS feature)

- **Evidence**: each feature is its own NestJS module under `backend/src/<feature>/<feature>.module.ts`.
- **Why**: encapsulation, testability, future splitting.
- **Files**: 24 modules under `backend/src/`.

## Repository pattern

- **Evidence**: every module has a `*.repository.ts`.
- **Why**: isolates the in-memory store behind a stable interface; a future swap to a real DB only requires changing the repository.
- **Files**: `backend/src/<feature>/<feature>.repository.ts`.

## DTO + validation

- **Evidence**: DTOs with `class-validator` decorators; global `ValidationPipe`.
- **Why**: declarative input contract.
- **Files**: e.g. `backend/src/auth/auth.controller.ts` `LoginDto`, `RegisterDto`.

## Dependency injection

- **Evidence**: every service receives its collaborators via the constructor; NestJS resolves them at runtime.
- **Why**: testability, decoupling, lifecycle management.
- **Files**: every `@Injectable()` in `backend/src/`.

## Singleton

- **Evidence**: NestJS default scope is singleton. `inMemoryStore` is a module-level `export const` — a literal singleton.

## Strategy (auth)

- **Evidence**: `passport-jwt` strategy in `backend/src/auth/strategies/jwt.strategy.ts`. `passport-local` strategy in `local.strategy.ts`.
- **Why**: pluggable authentication mechanisms.

## Decorator

- **Evidence**: `@Controller`, `@Get`, `@UseGuards`, `@Roles`, `@ApiTags`, `@ApiHeader`, `@Body`, `@Param`, `@Inject`, `@Injectable`, `@Module`, `@WebSocketGateway`, `@SubscribeMessage`, `@Catch`, `@Injectable`.
- **Why**: declarative metadata for routing, DI, validation, Swagger, etc.

## Interceptor (response shaping)

- **Evidence**: `ResponseInterceptor` (`backend/src/common/interceptors/response.interceptor.ts`).
- **Why**: enforce a consistent response envelope.

## Filter (exception handling)

- **Evidence**: `ValidationExceptionFilter` (`backend/src/common/filters/validation-exception.filter.ts`).
- **Why**: centralised error → JSON translation.

## Gateway (WebSocket pub/sub)

- **Evidence**: `BroadcastGateway` (`backend/src/common/gateways/broadcast.gateway.ts`).
- **Why**: real-time fan-out.

## Middleware pipeline

- **Evidence**: `RequestLoggingMiddleware` bound to 4 controllers in `app.module.ts`.
- **Why**: cross-cutting concern (logging) at the request boundary.

## Observer (loose, via Socket.IO)

- **Evidence**: services call `broadcastGateway.broadcastXxxChange(...)` after a mutation; the gateway fans out to subscribers.
- **Why**: decouple writers from readers; the frontend doesn't have to poll.

## Forward reference (circular DI)

- **Evidence**: `UsersService` injects `BroadcastGateway` and other services via `@Inject(forwardRef(...))`.
- **Why**: break circular DI between `UsersModule` and the gateway/services.

## Pipe (transformation + validation)

- **Evidence**: global `ValidationPipe` with `transform: true, whitelist: true, forbidNonWhitelisted: true`.

## What is NOT used

- No factory pattern (no `createXxx` factory functions in the strict sense; constructors serve the role).
- No builder.
- No adapter.
- No CQRS, no event sourcing.
- No saga, no outbox.
