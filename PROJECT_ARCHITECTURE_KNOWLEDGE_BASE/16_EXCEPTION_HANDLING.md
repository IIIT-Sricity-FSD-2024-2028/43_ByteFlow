# 16 — Exception Handling

## The single global filter

`backend/src/common/filters/validation-exception.filter.ts` is the only registered global exception filter. It is wired in `app.module.ts` via:

```ts
{ provide: APP_FILTER, useClass: ValidationExceptionFilter }
```

The name is misleading — it actually handles **everything**, not just validation errors. The audit (R-Unknown-Error) confirms it returns a safe `"Internal server error"` for any exception that isn't a `class-validator` `ValidationError[]` or an `HttpException`.

## How the filter dispatches

```ts
if (isValidationErrorArray(exception)) {
  // 400 with field-level errors[]
  status = HttpStatus.BAD_REQUEST;
  errors = exception.map(e => ({ field: e.property, message: Object.values(e.constraints).join(", ") }));
  message = "Validation failed";
}
else if (exception instanceof HttpException) {
  status = exception.getStatus();
  message = extractHttpExceptionMessage(exception);
}
else {
  // 500 with a safe client message, raw details only in the log
  status = HttpStatus.INTERNAL_SERVER_ERROR;
  message = "Internal server error";
  // log the real name, message, and stack
}
```

Then it calls `fileLogger.logError(...)` with method, URL, status, name, message, and (for unknown errors) a truncated stack.

Finally it writes to the response:

```jsonc
{
  "success": false,
  "data": null,
  "message": <string>,
  "errors": <optional>
}
```

## Error types and where they come from

| Origin | Type | How it's produced |
| --- | --- | --- |
| `class-validator` | `ValidationError[]` | Global `ValidationPipe` throws this when DTO validation fails |
| NestJS / app code | `BadRequestException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `HttpException` | Thrown by controllers/services via `@nestjs/common` |
| Multer | `MulterError` | E.g. file too large → 413 |
| Unknown | anything else | Caught and turned into 500 |

## Specific flow: validation error

```
DTO fails
  → ValidationPipe throws ValidationError[]
  → NestJS catches via APP_FILTER
  → ValidationExceptionFilter builds 400 response
  → fileLogger.logError logs the compact message
  → HTTP 400 with { success: false, errors: [...], message: "Validation failed" }
  → api-client.js reads the response, throws Error with first field's message
  → Page script shows the error inline
```

## Specific flow: unknown error (e.g. JSON file write fails)

```
fs.writeFileSync throws ENOSPC
  → saveData() logs the error to error-YYYY-MM-DD.log
  → repository method propagates the throw
  → NestJS catches via APP_FILTER
  → ValidationExceptionFilter builds 500 response with message "Internal server error"
  → fileLogger.logError logs the full error name, message, and stack
  → HTTP 500 with { success: false, message: "Internal server error" }
  → api-client.js reads the response, shows generic error
```

## Implications

- **No raw stack traces ever reach the client.** Only the safe `"Internal server error"` message is sent.
- The real error is always in `backend/logs/error-YYYY-MM-DD.log`.
- HTTP exceptions keep their custom message (e.g. `"Invalid credentials"`, `"Role header (x-role) is required"`).
- Validation errors keep their per-field detail, which the frontend uses for inline form errors.

## What's missing

- No per-controller or per-exception custom filters. The single global filter handles all cases.
- No request ID correlation. Errors are logged with method + URL but no UUID, so correlating frontend errors to backend log lines is hard.
- No client-side error reporting (Sentry etc.). See `26_EXTERNAL_INTEGRATIONS.md`.
