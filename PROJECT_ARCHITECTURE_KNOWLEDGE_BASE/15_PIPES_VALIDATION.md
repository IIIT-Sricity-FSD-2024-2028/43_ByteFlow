# 15 — Pipes & Validation

## The global pipe

`backend/src/main.ts` registers one pipe globally:

```ts
app.useGlobalPipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
);
```

| Option | Effect |
| --- | --- |
| `transform: true` | Auto-converts payloads to DTO classes. Enables `@Type(() => Number)` and similar. |
| `whitelist: true` | Strips properties that are not declared on the DTO. |
| `forbidNonWhitelisted: true` | Rejects (400) if extra properties are present. |

So an unknown property on a request body becomes a 400 error, not a silent strip. The audit confirms: "All field-validation errors are returned as 400 with structured `errors` array".

## DTOs and `class-validator`

A few examples (from real source):

```ts
// auth.controller.ts
class LoginDto {
  @IsString() @IsOptional() email?: string;
  @IsString() @IsOptional()
  @Matches(/^[0-9]{10,15}$/, { message: "Phone must be 10-15 digits" })
  phone?: string;
  @IsString() @IsNotEmpty() password: string;
}

class RegisterDto {
  @IsEmail({}, { message: "Please provide a valid email address" })
  @IsNotEmpty() email: string;
  @IsString() @MinLength(6, { message: "Password must be at least 6 characters" })
  @IsNotEmpty() password: string;
  @IsString() @IsOptional() @IsIn(["Farmer", "Worker", "Supervisor"], {
    message: "Role must be Farmer, Worker or Supervisor",
  })
  role?: string;
}
```

Other DTOs in the project follow the same pattern (e.g. `CreateUserDto`, `UpdateUserDto`, etc. under each module's `dto/` directory).

## What happens on validation failure

`ValidationPipe` throws an array of `class-validator` `ValidationError` objects. The global `ValidationExceptionFilter` (`backend/src/common/filters/validation-exception.filter.ts`) catches it and:

1. Sets status `400`.
2. Builds an `errors` array: `[{ field: e.property, message: Object.values(e.constraints).join(", ") }, ...]`.
3. Logs the compact error message.
4. Returns:

```jsonc
{
  "success": false,
  "data": null,
  "message": "Validation failed",
  "errors": [{ "field": "email", "message": "email must be an email" }, ...]
}
```

The frontend reads this `errors` array and surfaces field-level validation messages.

## Sanitization

There is no XSS sanitization at the pipe layer. There is, however, a `sanitize.utils.ts` and a `user-sanitize.utils.ts` that strip `password` and `generatedPassword` from user responses. These are not pipes — they are utility functions called explicitly inside the service.

## Where invalid input is rejected

| Stage | Rejects |
| --- | --- |
| `helmet` / `cors` | Wrong origin |
| `json` / `urlencoded` body parsers | Malformed body / oversize |
| `RolesGuard` | Missing/invalid role headers |
| `JwtAuthGuard` | Missing/invalid/expired JWT (only on `/auth/me`) |
| `ValidationPipe` | Type mismatches, missing required fields, unknown extra fields, regex mismatches, enum mismatches |
| `ResponseInterceptor` | (n/a) |
| `ValidationExceptionFilter` | (catches everything; turns into 4xx/5xx) |

## Gaps

- Many DTOs are missing — see `36_TECHNICAL_DEBT.md`. For example, `UsersController.updateUser` accepts `UpdateUserDto` but some fields may not be validated.
- No DTO exists for many query-string parameters, so query parameters are typed as `string` and validated only by the `ParseIntPipe`-equivalent manual conversions (`+id`).
