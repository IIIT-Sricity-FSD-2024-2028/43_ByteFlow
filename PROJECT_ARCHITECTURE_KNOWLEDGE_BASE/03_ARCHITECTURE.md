# 03 — Architecture

## Style

**Modular monolith, single-process, three-tier client-server.**

- The backend is a NestJS application that serves both the API and the static frontend.
- Frontend and backend share the same origin (one port).
- "Database" is an in-memory store persisted to a JSON file.
- Real-time updates are pushed via Socket.IO.

There is **no microservice, no separate API gateway, no message broker, no RPC layer**. The system is a textbook modular monolith.

## Layered model

```
┌───────────────────────────────────────────────────────────────┐
│  Browser (HTML + vanilla JS)                                  │
│  - Renders pages, handles user events                         │
│  - Uses api-client.js for all HTTP + WebSocket communication  │
└────────────────────────┬──────────────────────────────────────┘
                         │ HTTP (fetch) + WebSocket
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  NestJS Bootstrap (main.ts)                                   │
│  - Helmet (CSP off)                                           │
│  - CORS allow-list                                            │
│  - Global ValidationPipe (whitelist + forbidNonWhitelisted)  │
│  - Swagger at /api/docs                                       │
│  - Static frontend at /                                       │
│  - 10MB JSON / urlencoded body limit                          │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  Request Logging Middleware (route-scoped)                    │
│  - Logs method, URL, status, duration, x-user-id, x-role     │
│  - Excludes /presence/online and /socket.io                   │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  Controller (per feature module)                              │
│  - HTTP route binding                                         │
│  - Optional @UseGuards(...)                                   │
│  - Optional @Roles(...)                                       │
│  - Delegates to a Service                                     │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  Guards (only where applied)                                  │
│  - JwtAuthGuard: only on GET /auth/me                         │
│  - RolesGuard: @UseGuards(RolesGuard) at the controller level │
│  - FarmerOnboardingGuard: on /onboarding/*                    │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  ValidationPipe (global)                                      │
│  - Strips unknown properties                                  │
│  - Rejects unknown properties (forbidNonWhitelisted)          │
│  - Throws ValidationError on DTO failure                      │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  Service (business logic)                                     │
│  - Calls one or more Repositories                             │
│  - Emits Socket.IO events via BroadcastGateway                │
│  - Returns plain objects (no DTO wrapping)                    │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  Repository                                                   │
│  - Reads / writes inMemoryStore.* arrays                      │
│  - Performs ID generation, search, pagination                 │
└────────────────────────┬──────────────────────────────────────┘
                         │
                         ▼
┌───────────────────────────────────────────────────────────────┐
│  In-memory store + JSON file (data-store.ts + data-file.ts)   │
│  - One process-wide inMemoryStore object                      │
│  - Serialised to backend/data/byteflow-data.json on every save│
└────────────────────────┬──────────────────────────────────────┘
                         │
                  ┌──────┴──────┐
                  ▼             ▼
        ResponseInterceptor  ValidationExceptionFilter
        (wraps payload)      (turns errors into safe JSON)
                  │             │
                  └──────┬──────┘
                         ▼
                  HTTP response → Browser
```

## Architectural patterns actually present

| Pattern | Evidence |
| --- | --- |
| Layered architecture | controllers → services → repositories → store |
| Modular monolith | one NestJS process; one module per feature |
| Repository | every module has a `*.repository.ts` |
| DTO + class-validator | DTOs in each `dto/` folder; ValidationPipe globally |
| Singleton | NestJS default scope for providers |
| Dependency Injection | constructor injection everywhere |
| Gateway (WebSocket) | `BroadcastGateway` (`@WebSocketGateway`) |
| Middleware pipeline | `RequestLoggingMiddleware` (route-scoped) |
| Decorator pattern | `@Roles`, `@UseGuards`, `@Controller`, `@Get`, etc. |
| Event-driven (partial) | Socket.IO events for users/tasks/crops/etc. |
| Strategy (auth) | `passport-jwt` and `passport-local` strategies |
| Filter (exception) | global `ValidationExceptionFilter` |
| Interceptor (response shaping) | global `ResponseInterceptor` |

## Architectural patterns explicitly NOT present

- No clean / hexagonal architecture (no ports/adapters, no use-cases separate from services)
- No CQRS, no event sourcing
- No RPC layer
- No message broker
- No microservices

## Request lifecycle (high level)

```
Browser
  → fetch(/api/...)  (with x-role, x-user-id headers)
  → main.ts global middlewares (helmet, cors, json)
  → RequestLoggingMiddleware (only for the 4 bound controllers)
  → RolesGuard (if @UseGuards(RolesGuard))
  → JwtAuthGuard (only on GET /auth/me)
  → ValidationPipe (whitelist)
  → Controller method
  → Service method
  → Repository method
  → inMemoryStore mutation
  → saveData() to byteflow-data.json
  → ResponseInterceptor wraps reply in { success, data, message }
  → ValidationExceptionFilter catches any thrown error
  → HTTP response
  → api-client.js resolves the promise
  → Page script updates the DOM
```

## Module dependency graph (selected)

```
AppModule
  ├─ AuthModule          (depends on UsersService)
  ├─ UsersModule         (depends on BroadcastGateway, CropsService, TasksService, IssuesService, InspectionsService)
  ├─ FarmersModule
  ├─ TasksModule
  ├─ CropsModule
  ├─ ResourcesModule
  ├─ IssuesModule
  ├─ AttendanceModule
  ├─ WagesModule
  ├─ LeavesModule
  ├─ MessagesModule
  ├─ InspectionsModule
  ├─ SuggestionsModule
  ├─ FinanceModule
  ├─ VerificationsModule
  ├─ PlansModule
  ├─ SupervisionsModule
  ├─ PresenceModule
  ├─ AgribazaarModule
  ├─ AnalyticsModule
  ├─ OnboardingModule    (provides FarmerOnboardingGuard)
  ├─ PaymentsModule
  ├─ UploadModule
  └─ CommonModule / LoggingModule
```

The unusual dependency is **`UsersService` injecting several other services** (Crops, Tasks, Issues, Inspections) **and the `BroadcastGateway`**, all behind `forwardRef`. This is how the audit's "module circular" risk is currently managed.

## Why a monolith?

INFERENCE: a single-author, single-classification FDFED-style project does not need the operational complexity of microservices. The system has a small, well-bounded domain (one farm at a time), and the JSON-file persistence makes scaling out pointless. The entire system boots in one Node process via `start.sh`.

## Why "JSON file as database"?

INFERENCE: the SRS/ER diagram suggest Postgres, but the actual implementation ships with `pg` as a declared dependency while never using it. The audit explicitly classifies the TypeORM/Postgres stack as **dead code**. The decision to ship a JSON file store is almost certainly an early-stage shortcut that was never refactored away.
