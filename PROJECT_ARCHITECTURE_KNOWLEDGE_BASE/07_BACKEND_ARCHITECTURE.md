# 07 — Backend Architecture

## Application bootstrap

`backend/src/main.ts` does the following in order:

1. `NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })`.
2. `app.useLogger(app.get(FileLoggerService))` — replace the default logger with the file logger.
3. `app.use(helmet({ contentSecurityPolicy: false }))`. CSP is **intentionally disabled** because the legacy frontend contains inline scripts.
4. Read `PORT` env var (default 3000).
5. Read `CORS_ORIGINS` (comma-separated). Allow:
   - The current origin (`http://localhost:<port>`).
   - Anything in `CORS_ORIGINS`.
   - A bare `*` if listed.
   - `credentials: true`, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, allowed headers `Content-Type, Authorization, x-role, x-user-id`.
6. `app.use(json({ limit: '10mb' }))` and `app.use(urlencoded({ ... limit: '10mb' }))`. 10MB retained because supervisor document uploads use base64 JSON.
7. `await initStore()` — load `backend/data/byteflow-data.json` into the in-memory store.
8. Fail-fast if `JWT_SECRET` is not set (unless `NODE_ENV === 'test'`).
9. `app.useStaticAssets(path.join(__dirname, '..', '..', 'frontend'))` — serve the static frontend. **Does NOT also mount `uploads/`** (audit finding F-002).
10. `app.setGlobalPrefix('api')` — every controller route is namespaced under `/api`.
11. Global `ValidationPipe` with `{ transform: true, whitelist: true, forbidNonWhitelisted: true }`.
12. Configure and mount Swagger at `/api/docs`.
13. `app.listen(port)`.

## Root module

`backend/src/app.module.ts`:

- Imports `ConfigModule.forRoot({ isGlobal: true })` and 24 feature modules.
- Registers two global providers:
  - `APP_INTERCEPTOR` → `ResponseInterceptor`.
  - `APP_FILTER` → `ValidationExceptionFilter`.
- Also registers `RequestLoggingMiddleware` and `BroadcastGateway` as plain providers.
- Implements `NestModule.configure(consumer)` to bind `RequestLoggingMiddleware` to four controllers (`Users`, `Tasks`, `Crops`, `Presence`), excluding `presence/online` GET.
- Does **NOT** register `RateLimitModule` in the `imports` array (declared but unused).

## Module anatomy

A typical feature module has the same skeleton:

```
<feature>/
├── <feature>.module.ts         # NestJS @Module
├── <feature>.controller.ts     # @Controller('<feature>') + routes
├── <feature>.service.ts        # business logic
├── <feature>.repository.ts     # data access (reads/writes inMemoryStore)
├── dto/                        # request/response DTOs (class-validator)
├── entities/                   # TypeORM entities (CURRENTLY DEAD CODE)
├── *.spec.ts                   # Jest unit tests
└── (sometimes) *.controller.spec.ts
```

Example: `backend/src/tasks/`

```
tasks/
├── tasks.controller.ts
├── tasks.module.ts
├── tasks.repository.ts
├── tasks.service.ts
└── dto/         (if any)
```

## Controllers

Each controller is `@UseGuards(RolesGuard)` (or none, in the case of `auth`, `payments`, `presence`, `onboarding`). Routes that need finer-grained protection add a method-level `@Roles(...)`.

```ts
@ApiTags("Users")
@Controller("users")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: "x-role", required: true })
@ApiHeader({ name: "x-user-id", required: false })
export class UsersController { ... }
```

## Services

Services are `@Injectable()`. They hold business logic, call repositories, and broadcast Socket.IO events. They never directly touch the HTTP layer (return values are not DTOs, they are raw store objects).

Example: `tasks.service.ts` → `create(data)` → `tasksRepository.create(data)` → `broadcastGateway.broadcastTaskChange('created', task)`.

## Repositories

Each module has a `*.repository.ts` that wraps the `inMemoryStore` mutation and the JSON file save. They are the only place in the codebase that touches `inMemoryStore` directly. Some repositories also generate sequential IDs.

The pattern is:

```ts
async findAll() {
  return [...inMemoryStore.<entity>];
}
async create(input) {
  const id = ++inMemoryStore.idCounters.<entity>;
  const record = { id, ...input, createdAt: new Date() };
  inMemoryStore.<entity>.push(record);
  await saveData(inMemoryStore);
  return record;
}
```

## DTOs

`class-validator` decorators (`@IsString`, `@IsEmail`, `@IsIn`, etc.) define the contract. The global `ValidationPipe` enforces them.

## Entities

Each module has a `entities/` directory with TypeORM `@Entity` classes. None of them are registered with `TypeOrmModule.forRoot()`. They are kept for the future Postgres migration and currently do not affect runtime.

## Configuration

- `ConfigModule` is global.
- `JWT_SECRET` is loaded via `backend/src/auth/jwt.config.ts` (function `jwtSecret()`).
- No `.env` loading is wrapped in a custom schema; missing variables cause a runtime error in `main.ts`.

## Utilities

- `backend/src/common/utils/date.utils.ts` — date helpers.
- `backend/src/common/utils/sanitize.utils.ts` — input sanitization helpers (used by `user-sanitize.utils.ts`).
- `backend/src/users/name.utils.ts` — display-name composition.
- `backend/src/users/user-sanitize.utils.ts` — strips `password` and `generatedPassword` from response objects.

## Middleware

See `12_MIDDLEWARE.md` for the full lifecycle.

## Guards

See `13_GUARDS.md`.

## Interceptors

See `14_INTERCEPTORS.md`. Only `ResponseInterceptor` is registered globally.

## Pipes

Only the global `ValidationPipe` is registered. DTOs use `class-validator` decorators.

## Exception filters

Only `ValidationExceptionFilter` is registered globally (via `APP_FILTER`). It handles:
- Arrays of `class-validator` `ValidationError` → 400 with field-level details.
- `HttpException` → status from the exception, message preserved.
- Anything else → 500 with a safe `"Internal server error"` body (raw details only go to the error log).

## Lifecycle in execution order (for a controller method)

1. `helmet` (global express middleware).
2. `cors` (global express middleware).
3. `json` body parser.
4. `RequestLoggingMiddleware` (only if route is under one of the 4 bound controllers).
5. `RolesGuard` (only if the controller declares `@UseGuards(RolesGuard)`).
6. `JwtAuthGuard` (only on `GET /auth/me`).
7. `ValidationPipe` (global).
8. `ResponseInterceptor` (global, wraps the returned value).
9. Controller method runs.
10. Service method runs.
11. Repository method runs.
12. `inMemoryStore` mutates and `saveData` writes JSON.
13. Socket.IO events fire.
14. Response is serialised.
15. `ValidationExceptionFilter` (only if an exception was thrown anywhere above).
