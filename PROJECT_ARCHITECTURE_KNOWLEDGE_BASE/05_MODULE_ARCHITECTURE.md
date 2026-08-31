# 05 — Module Architecture

A module-by-module map of the backend. For each module: purpose, public routes, and key internal collaborators.

Every module lives under `backend/src/<module>/` and is wired in `backend/src/app.module.ts`.

---

## auth
- **Purpose**: login, register, JWT issuance, get-me.
- **Controllers**: `AuthController` at `/api/auth` (login POST, register POST, me GET).
- **Guards**: `JwtAuthGuard` (on `me` only).
- **Services**: `AuthService` (validates user, signs JWT, calls `UsersService.createUser` for registration).
- **Strategies**: `JwtStrategy`, `LocalStrategy`.
- **Key files**: `auth.controller.ts`, `auth.service.ts`, `auth.module.ts`, `jwt.config.ts`, `guards/jwt-auth.guard.ts`, `strategies/jwt.strategy.ts`.

## users
- **Purpose**: CRUD over users, role filtering, user approvals, farmer profile.
- **Controllers**: `UsersController` at `/api/users` (see `08_API_ARCHITECTURE.md`).
- **Guards**: `RolesGuard` (class-level) and `FarmerOnboardingGuard` (some endpoints).
- **Services**: `UsersService` — depends on `BroadcastGateway`, `CropsService`, `TasksService`, `IssuesService`, `InspectionsService` (all via `forwardRef`).
- **Repository**: `UsersRepository`.
- **Entities**: `User` (TypeORM entity, currently unused).

## farmers
- **Purpose**: farmer-specific create / read / update.
- **Controllers**: `FarmersController` at `/api/farmers`.
- **Guards**: `RolesGuard`.
- **Repository**: `FarmersRepository`.
- **Endpoints**: `POST /`, `GET /:id`, `PATCH /:id`.

## tasks
- **Purpose**: assign tasks to workers, update status, list by worker / status / priority.
- **Controllers**: `TasksController` at `/api/tasks`.
- **Guards**: `RolesGuard`.
- **Service**: `TasksService`. Calls `BroadcastGateway.broadcastTaskChange`.

## crops
- **Purpose**: crop records and crop timeline.
- **Controllers**: `CropsController` at `/api/crops`.
- **Routes include**: `GET /`, `GET /:id`, `GET /field/:field`, `GET /season/:season`, `GET /status/:status`, `POST /`, `PUT /:id`, `DELETE /:id`, `GET /:id/timeline`, `PUT /:id/timeline`, `POST /:id/timeline/confirm`, `POST /:id/timeline/request`.
- **Service**: `CropsService`.

## resources
- **Purpose**: inventory of seeds, fertilizers, pesticides, equipment.
- **Controllers**: `ResourcesController` at `/api/resources`.
- **Routes include**: `GET /`, `GET /pesticides`, `GET /fertilizers`, `GET /low-stock/all`, `GET /type/:type`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`.

## issues
- **Purpose**: issue reporting by farmers and workers; assignment and stats.
- **Controllers**: `IssuesController` at `/api/issues`.
- **Service**: `IssuesService` (broadcasts via `BroadcastGateway`).

## attendance
- **Purpose**: worker check-in / check-out and approval.
- **Controllers**: `AttendanceController` at `/api/attendance`.

## wages
- **Purpose**: calculate wages, mark wages paid, list per user.
- **Controllers**: `WagesController` at `/api/wages`.

## leaves
- **Purpose**: leave apply / approve / reject.
- **Controllers**: `LeavesController` at `/api/leaves`.

## messages
- **Purpose**: chat-style messages between users (mainly supervisor ↔ farmer).
- **Controllers**: `MessagesController` at `/api/messages`.

## inspections
- **Purpose**: scheduled inspections + ad-hoc inspection requests.
- **Controllers**: `InspectionsController` at `/api/inspections`.
- **Service**: `InspectionsService` + `InspectionRequestService` (two services).

## suggestions
- **Purpose**: supervisor-issued suggestions to farmers.
- **Controllers**: `SuggestionsController` at `/api/suggestions`.

## finance
- **Purpose**: finance records (income, expenses, summary).
- **Controllers**: `FinanceController` at `/api/finance`.

## verifications
- **Purpose**: supervisor KYC submission, user approval / rejection.
- **Controllers**: `VerificationsController` at `/api/verifications`.

## plans
- **Purpose**: system plans and supervisor plans; capacity checks.
- **Controllers**: `PlansController` at `/api/plans`.
- **Special file**: `system-plans.ts` defines the canonical plan codes.

## supervisions
- **Purpose**: supervision discovery, supervision requests, request responses.
- **Controllers**: `SupervisionsController` at `/api/supervisions`.

## agribazaar
- **Purpose**: agricultural product catalogue.
- **Controllers**: `AgribazaarController` at `/api/agribazaar`.
- **Service**: `AgribazaarService` (returns data from `agribazaar/data/`).

## analytics
- **Purpose**: aggregated report.
- **Controllers**: `AnalyticsController` at `/api/analytics`.

## onboarding
- **Purpose**: farmer onboarding status and a guard.
- **Controllers**: `OnboardingController` at `/api/onboarding`.
- **Guard**: `FarmerOnboardingGuard` (used elsewhere).

## payments
- **Purpose**: payment intent + confirmation (stub).
- **Controllers**: `PaymentsController` at `/api/payments`.

## upload
- **Purpose**: file upload via Multer.
- **Controllers**: `UploadController` at `/api/upload`.
- **Service**: `UploadService` (validates MIME types, magic numbers, size).

## presence
- **Purpose**: how many users are online.
- **Controllers**: `PresenceController` at `/api/presence`.
- **Excluded from request-logger middleware** (see `app.module.ts:90-96`).

## common
- **Purpose**: cross-cutting concerns.
- **Provides**: `RolesGuard`, `ResponseInterceptor`, `ValidationExceptionFilter`, `BroadcastGateway`, `RequestLoggingMiddleware`, `RateLimitMiddleware`, `FileLoggerService`, `inMemoryStore`, enums, decorators.
- **`RateLimitModule` exists but is not imported in `AppModule`** — declared in `app.module.ts` line 60 but only the import line is `RateLimitModule`. Verified: `AppModule` does not include `RateLimitModule` in its `imports` array.

## logging
- **Purpose**: rotating file logger.
- **Provides**: `FileLoggerService`.

---

## How to read this when answering viva questions

- **"What module handles X?"** → look up X here, then look at the linked controller / service.
- **"What guards protect module Y?"** → check the `Guards` line.
- **"Why does module A import module B?"** → only because their services use each other's APIs (e.g. `UsersService` reads `TasksService` to count tasks per user).
