# ByteFlow Middleware Implementation — Member Prompts

Generated from `MIDDLEWARE_AUDIT_REPORT.md`. Each prompt is self-contained — a member can follow it without reading other prompts.

---

## PERSON 1 — LOGGING

### Prompt



### Task 1: Create Winston logger

Create `src/common/logger/winston.logger.ts`:

- Export a singleton `logger` (Winston instance)
- Two file transports via `winston-daily-rotate-file`:
  - `application.log`: info+ level, daily rotation, configurable via env `LOG_MAX_SIZE` (default `"10m"`) and `LOG_MAX_FILES` (default `"14d"`)
  - `error.log`: error+ level only, same rotation config
- One console transport (colorized, human-readable)
- JSON format for file transports, timestamp on all entries
- **Sensitive data redaction**: filter out `password`, `token`, `accessToken`, `authorization`, `secret` keys from log metadata — replace with `[REDACTED]`
- Read config from `process.env`: `LOG_DIR` (default `"logs"`), `LOG_LEVEL` (default `"info"`), `LOG_MAX_SIZE`, `LOG_MAX_FILES`

### Task 2: Create LoggingInterceptor

Create `src/common/interceptors/logging.interceptor.ts`:

- NestJS `@Injectable()` interceptor implementing `NestInterceptor`
- In `intercept()`: capture `method`, `url`, `ip` from `req`, capture `user.id` or `x-user-id` header (fallback to `"-"`), record `Date.now()`
- In the `tap()` of the returned observable: get `res.statusCode`, calculate duration, call `logger.info("request", { method, url, status, duration, ip, userId })`

### Task 3: Replace console.log/console.error calls

Replace these specific calls with the Winston logger:

| File | Line(s) | Current call | Replace with |
|------|---------|-------------|-------------|
| `src/main.ts` | 85-86 | `console.log(...)` | `logger.info("server started", ...)` |
| `src/common/data-store.ts` | 537, 540, 556 | `console.log(...)` | `logger.info(...)` |
| `src/common/data-file.ts` | 20, 30 | `console.error(...)` | `logger.error(...)` |
| `src/common/gateways/broadcast.gateway.ts` | 37, 49 | `console.log(...)` | `logger.info(...)` |
| `src/users/users.service.ts` | 401, 433 | `console.error(...)` | `logger.error(...)` |

Import `{ logger }` from `"../common/logger/winston.logger"` (adjust relative path per file).

**Do NOT modify any other files. Do NOT create any files other than `winston.logger.ts` and `logging.interceptor.ts`.**

### Testing

Start the app, make a request, verify `logs/application.log` contains a JSON entry with `timestamp`, `method`, `url`, `status`, `duration`. Verify passwords/tokens never appear in logs.

---

## PERSON 2 — ERROR HANDLING

### Prompt

You are implementing global error handling for the ByteFlow NestJS backend at `C:\Users\venka\Desktop\COLLEGE\4TH SEM\FFSD\43_ByteFlow\backend`.

**Depends on Person 1**: The Winston logger must exist at `src/common/logger/winston.logger.ts` with an `error.log` transport already configured. If it doesn't exist yet, create a minimal version with both `application.log` and `error.log` transports.

### Task 1: Create AllExceptionsFilter

Create `src/common/filters/all-exceptions.filter.ts`:

- Decorate with `@Catch()` (catches everything)
- Implements `ExceptionFilter`
- Extract `Request` and `Response` from the host context
- Determine status: `HttpException` → `exception.getStatus()`, otherwise `HttpStatus.INTERNAL_SERVER_ERROR`
- Determine message and errors:
  - `ValidationError[]` → map to `{ field, message }` array, set message to `"Validation failed"`
  - `HttpException` → extract message from `exception.getResponse()`
  - Other objects with `.message` → use that
  - Fallback → `"Internal server error"`
- **Log to Winston**:
  - Status >= 500: `logger.error("unhandled exception", { method, url, status, message, stack })`
  - Status 401: `logger.warn("auth failure", { method, url, status, message })` — this catches failed logins
  - Other errors: `logger.warn("request error", { method, url, status, message })`
- **Production safety**: when `process.env.NODE_ENV === "production"`, do NOT include `stack` in the JSON response
- Response format (preserve existing convention):
  ```json
  { "success": false, "data": null, "message": "...", "errors": [...] }
  ```

### Task 2: Register as APP_FILTER

In `src/app.module.ts`, replace the existing `ValidationExceptionFilter` provider:

```typescript
// BEFORE:
{ provide: APP_FILTER, useClass: ValidationExceptionFilter }

// AFTER:
{ provide: APP_FILTER, useClass: AllExceptionsFilter }
```

Import `AllExceptionsFilter` from `"./common/filters/all-exceptions.filter"`. Keep `validation-exception.filter.ts` in the codebase (do not delete it), but it is no longer registered globally.

### Task 3: Add failed login logging in auth service

In `src/auth/auth.service.ts`, the `validateUser` method currently throws `UnauthorizedException("Invalid credentials")` for both "user not found" and "wrong password". Add Winston logging before each throw:

- Before the "user not found" throw: `logger.warn("login failed: user not found", { identifier: emailOrPhone })`
- Before the "wrong password" throw: `logger.warn("login failed: wrong password", { userId: user.id, identifier: emailOrPhone })`

Import `{ logger }` from `"../common/logger/winston.logger"`.

**Never log the password itself.**

**Do NOT modify any other files. Do NOT create any files other than `all-exceptions.filter.ts`.**

### Testing

1. `POST /api/auth/login` with empty body `{}` → verify `logs/error.log` (or `error-YYYY-MM-DD.log`) has an entry
2. Trigger an unexpected error → verify response has no `stack` field when `NODE_ENV=production`
3. Verify `error.log` has its own rotation file separate from `application.log`

---

## PERSON 3 — FILE UPLOAD

### Prompt

You are implementing secure server-side file uploads for the ByteFlow NestJS backend at `C:\Users\venka\Desktop\COLLEGE\4TH SEM\FFSD\43_ByteFlow\backend`.

**Dependencies already installed**: `multer` and `@types/multer` are in `package.json`.

### Task 1: Create UploadsModule

Create `src/uploads/uploads.module.ts`:

```typescript
import { Module } from "@nestjs/common";
import { UploadsController } from "./uploads.controller";

@Module({
  controllers: [UploadsController],
})
export class UploadsModule {}
```

### Task 2: Create UploadsController

Create `src/uploads/uploads.controller.ts`:

- `@Controller("uploads")` with `@ApiTags("Uploads")`
- **`POST /` endpoint** (`@Post()`, `@ApiBearerAuth()`):
  - Use `@UseInterceptors(FileInterceptor("file", { ... }))` from `@nestjs/platform-express`
  - Multer `diskStorage`:
    - `destination`: ensure `backend/uploads/` directory exists (create with `fs.mkdirSync` if missing)
    - `filename`: `{uuidv4()}{ext}` — import `v4 as uuidv4` from `"uuid"`, get extension via `path.extname(file.originalname).toLowerCase()`
  - `fileFilter`: reject if `file.mimetype` not in whitelist OR extension not in allowed list:
    - MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
    - Extensions: `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.pdf`, `.doc`, `.docx`
    - Also reject if filename contains `..` or `\` (path traversal)
  - `limits.fileSize`: read from `process.env.MAX_UPLOAD_SIZE || "10485760"` (10MB)
  - Return: `{ success: true, data: { filename, originalName, size, mimetype, url: "/api/uploads/{filename}" }, message: "File uploaded successfully" }`
  - If no file: throw `BadRequestException("No file uploaded")`

- **`GET /:filename` endpoint** (`@Get(":filename")`):
  - Reject if filename contains `..` or `\`
  - Check file exists in `uploads/` dir with `fs.existsSync`
  - If not found: throw `NotFoundException("File not found")`
  - If found: use `res.sendFile(filePath)` (inject `@Res() res: Response`)

**Note**: `multer` is the v2 package (already in `package.json`). The `Express.Multer.File` type should be available. If not, use `any` for the file parameter type.

### Task 3: Register in AppModule

In `src/app.module.ts`:
- Import `UploadsModule` from `"./uploads/uploads.module"`
- Add it to the `imports` array

### Task 4: Serve uploads directory as static

In `src/main.ts`, after the existing `app.useStaticAssets(...)` call for the frontend, add:

```typescript
app.useStaticAssets(path.join(process.cwd(), "uploads"), { prefix: "/api/uploads" });
```

**Do NOT modify any other files. Do NOT create any files other than `uploads.controller.ts` and `uploads.module.ts`.**

### Testing

1. Upload valid JPG: `curl -F "file=@test.jpg" http://localhost:3000/api/uploads` → 201 with `{ filename: "uuid.jpg", ... }`
2. Upload `.exe`: → 400 "File type not allowed"
3. Upload >10MB file: → 413 "File too large"
4. Verify UUID-based filename in response (not original name)
5. `GET /api/uploads/{filename}` serves the file

---

## PERSON 4 — SECURITY

### Prompt

You are implementing security hardening for the ByteFlow NestJS backend at `C:\Users\venka\Desktop\COLLEGE\4TH SEM\FFSD\43_ByteFlow\backend`.

**Dependencies already installed**: `helmet` is in `package.json`.

### Task 1: Create .env and .env.example

Create `backend/.env`:
```
JWT_SECRET=byteflow-dev-secret-change-in-production-abc123xyz789
PORT=3000
NODE_ENV=development
CORS_ORIGINS=http://localhost:3000
LOG_LEVEL=info
LOG_DIR=logs
LOG_MAX_SIZE=10m
LOG_MAX_FILES=14d
MAX_UPLOAD_SIZE=10485760
RATE_LIMIT_WINDOW=60000
RATE_LIMIT_MAX=100
```

Create `backend/.env.example` (same content but with `JWT_SECRET=<required>` placeholder).

### Task 2: Remove hardcoded JWT secret fallbacks

In each of these 4 files, remove the `|| "byteflow-secret-key-change-in-production"` fallback. The app must **fail to start** if `JWT_SECRET` is not set.

| File | Line | Current | Change to |
|------|------|---------|-----------|
| `src/auth/auth.service.ts` | 83 | `process.env.JWT_SECRET \|\| "byteflow..."` | Read `process.env.JWT_SECRET` — throw Error if undefined |
| `src/auth/auth.service.ts` | 165 | same pattern | same fix |
| `src/auth/auth.service.ts` | 187 | same pattern | same fix |
| `src/auth/strategies/jwt.strategy.ts` | 18-19 | `configService.get("JWT_SECRET") \|\| "byteflow..."` | `configService.get<string>("JWT_SECRET")` — throw if undefined |
| `src/auth/jwt.module.ts` | 11-12 | `config.get("JWT_SECRET") \|\| "byteflow..."` | `config.get<string>("JWT_SECRET")` — throw if undefined |
| `src/auth/jwt-auth.module.ts` | 11-12 | same pattern | same fix |

### Task 3: Apply Helmet and reduce body limits in main.ts

In `src/main.ts`:
- Add `import helmet from "helmet";` at the top
- Add `app.use(helmet());` before `app.enableCors(...)`
- Change `json({ limit: "50mb" })` to `json({ limit: "1mb" })`
- Change `urlencoded({ extended: true, limit: "50mb" })` to `urlencoded({ extended: true, limit: "1mb" })`

### Task 4: Restrict CORS

In `src/main.ts`, the current CORS config allows ALL origins when `CORS_ORIGINS` is empty. Fix:

```typescript
// BEFORE (line 24-28):
if (!origin || allowed.length === 0 || allowed.includes(origin) || allowed.includes("*")) {

// AFTER:
if (!origin || allowed.includes(origin)) {
```

This blocks unknown origins when env is empty. The frontend is served from the same origin so `!origin` (same-origin requests) still passes.

### Task 5: Restrict WebSocket CORS

In `src/common/gateways/broadcast.gateway.ts`:

- Replace `cors: { origin: "*" }` with:
  ```typescript
  cors: {
    origin: (process.env.CORS_ORIGINS || "").split(",").filter(Boolean),
    credentials: true,
  },
  ```
- Add `import { logger } from "../logger/winston.logger";` and replace `console.log` calls on lines 37, 49 with `logger.info(...)`

### Task 6: Update RolesGuard for JWT-first auth

In `src/common/guards/roles.guard.ts`, update the `canActivate` method to read from `req.user` (JWT-populated) first, fallback to headers:

```typescript
const request = context.switchToHttp().getRequest();
// Prefer JWT-authenticated user, fallback to headers
const userRole = (request.user?.role as string) || (request.headers["x-role"] as string);
const userId = request.user?.id
  ? String(request.user.id)
  : (request.headers["x-user-id"] as string);
```

The rest of the guard logic (DB cross-check, role comparison) stays the same.

### Task 7: Make rate limiting configurable

In `src/common/middleware/rate-limit.middleware.ts`, replace the hardcoded values:

```typescript
// BEFORE:
private readonly LIMIT = 100;
private readonly WINDOW = 60 * 1000;

// AFTER:
private readonly LIMIT = parseInt(process.env.RATE_LIMIT_MAX || "100", 10);
private readonly WINDOW = parseInt(process.env.RATE_LIMIT_WINDOW || "60000", 10);
```

**Do NOT modify any other files beyond those listed above.**

### Testing

1. `curl -I http://localhost:3000/api/users` → verify `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` headers present
2. Remove `JWT_SECRET` from `.env` → app refuses to start
3. `curl` with spoofed `x-role` header but no JWT → 401
4. Send >`RATE_LIMIT_MAX` requests within `RATE_LIMIT_WINDOW` → 429 response
5. Verify auth endpoints (`/auth/login`, `/auth/register`) also get rate-limited

---

## PERSON 5 — ROUTER & INTEGRATION

### Prompt

You are implementing router-level middleware, JWT guard wiring, and integration testing for the ByteFlow NestJS backend at `C:\Users\venka\Desktop\COLLEGE\4TH SEM\FFSD\43_ByteFlow\backend`.

**Depends on**: Persons 1-4 should complete first. This person wires everything together.

### Task 1: Apply JwtAuthGuard globally

In `src/app.module.ts`, add `APP_GUARD` to the providers:

```typescript
import { APP_FILTER, APP_INTERCEPTOR, APP_GUARD } from "@nestjs/core";
import { JwtAuthGuard } from "./auth/guards/jwt-auth.guard";

// Add to providers array:
{
  provide: APP_GUARD,
  useClass: JwtAuthGuard,
},
```

This makes ALL routes require JWT by default.

### Task 2: Create @Public decorator to exempt public routes

Create `src/common/decorators/public.decorator.ts`:

```typescript
import { SetMetadata } from "@nestjs/common";
export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

Update `src/auth/guards/jwt-auth.guard.ts` to respect it:

```typescript
import { Injectable, ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../../common/decorators/public.decorator";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}
```

### Task 3: Mark public routes with @Public()

In `src/auth/auth.controller.ts`, add `@Public()` to the `login` and `register` methods:

```typescript
import { Public } from "../common/decorators/public.decorator";

@Post("login")
@Public()
async login(@Body() dto: LoginDto) { ... }

@Post("register")
@Public()
async register(@Body() dto: RegisterDto) { ... }
```

The `GET /me` route keeps its existing `@UseGuards(JwtAuthGuard)` (redundant but harmless).

### Task 4: Add router-level middleware via MiddlewareConsumer.forRoutes()

The existing `RateLimitModule` already uses `MiddlewareConsumer.forRoutes("*")` — this IS router-level middleware. Verify it stays that way. If Person 4 made it configurable, ensure it still applies via `forRoutes()`.

Additionally, create `src/common/middleware/security.middleware.ts` for any router-level security middleware that should apply to specific route groups (not globally). If no additional router-level middleware is needed beyond rate limiting, document that `RateLimitModule` is the router-level middleware and ensure its `forRoutes("*)` is correct.

### Task 5: Update FarmerOnboardingGuard for JWT

In `src/onboarding/farmer-onboarding.guard.ts`, the guard already reads `request?.user?.role` as a fallback (line 28). Verify the priority order is correct:

```typescript
// Current (line 28) - already correct:
const role = (headers["x-role"] as string) || request?.user?.role || "";

// Should prefer JWT user first:
const role = request?.user?.role || (headers["x-role"] as string) || "";
```

Same for userId (line 31):
```typescript
// Change to prefer JWT user ID first:
const userIdStr = request?.user?.id != null
  ? String(request.user.id)
  : (headers["x-user-id"] as string) || "";
```

### Task 6: Verify all imports and build

- Run `npm run build` (or `npx nest build`) to verify no compilation errors
- Ensure all new files are properly imported in their respective modules
- Verify `app.module.ts` imports: `UploadsModule`, `AllExceptionsFilter` (APP_FILTER), `LoggingInterceptor` (APP_INTERCEPTOR), `JwtAuthGuard` (APP_GUARD)

### Task 7: Full integration test

Manual verification:
1. `POST /api/auth/login` with valid credentials → 200 + JWT token (no auth required)
2. `POST /api/auth/register` → 201 (no auth required)
3. `GET /api/users` without token → 401
4. `GET /api/users` with valid JWT → 200
5. `GET /api/users` with expired/invalid JWT → 401
6. Worker token on a Superuser-only route → 403
7. Verify `MiddlewareConsumer.forRoutes()` is present in `RateLimitModule` (not just APP_GUARD)

**Do NOT modify files assigned to other persons. Only modify files listed in this prompt.**

### Testing

All of Task 7 above. Also verify `npm run build` succeeds with zero errors.
