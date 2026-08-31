# 27 — Configuration & Environment

## Files

| File | Purpose | Tracked? |
| --- | --- | --- |
| `backend/.env.example` | Template with placeholders | Yes |
| `backend/.env` | Real values, gitignored | No |
| `backend/.gitignore` | Lists `.env` and `node_modules` etc. | Yes |
| `backend/src/auth/jwt.config.ts` | Reads `JWT_SECRET` via `jwtSecret()` | n/a |

## Variables

| Variable | Required? | Default | Used by | Notes |
| --- | --- | --- | --- | --- |
| `PORT` | No | `3000` | `main.ts` | `start.sh` defaults to `8000` and tries `8000..8019` |
| `JWT_SECRET` | **Yes** (unless `NODE_ENV === 'test'`) | none — `main.ts` throws | `jwt.config.ts` → `AuthService.login` and `register` | Must be a strong random string. |
| `CORS_ORIGINS` | No | empty | `main.ts` CORS | Comma-separated browser origins. `*` is allowed. |
| `NODE_ENV` | No | unset | `main.ts` (skip `JWT_SECRET` check) | Set to `test` in unit tests. |

> **NEVER print actual secret values.** The values in `backend/.env` are not committed.

## How `JWT_SECRET` is loaded

`backend/src/auth/jwt.config.ts` exports:

```ts
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
}
```

This is called every time `jwt.sign` or `jwt.verify` runs.

## How `PORT` is read

```ts
const port = Number(process.env.PORT) || 3000;
```

`start.sh` overrides this:

```sh
PREFERRED_PORT="${PORT:-8000}"
...
PORT="$port" npm run start:dev >"$LOG_FILE" 2>&1
```

## How `CORS_ORIGINS` is parsed

```ts
const corsOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);
```

Then in the CORS callback:

```ts
if (origin === selfOrigin || corsOrigins.includes(origin) || corsOrigins.includes("*")) {
  return callback(null, true);
}
return callback(null, false);
```

## How to add a new env variable

1. Add it to `backend/.env.example` (with a placeholder, no real value).
2. Add it to `backend/.env` for local development (gitignored).
3. Read it via `process.env.MY_VAR` where needed, or via `ConfigModule` (which is already global in `app.module.ts`).

## Where the configuration is "validated"

There is **no schema validation** (e.g. via Joi or class-validator). The only validation is the runtime check in `main.ts` for `JWT_SECRET`. A typo in another variable would surface as a runtime error inside the service that uses it.

## What the professor might ask

- **Q: Where is `JWT_SECRET` used?**
  A: `backend/src/auth/jwt.config.ts` `jwtSecret()` — called by `auth.service.ts` for sign and verify.
- **Q: What happens if `JWT_SECRET` is missing?**
  A: `main.ts` throws `Error("JWT_SECRET is not set. ...")`. The app fails to start.
- **Q: Why use `.env` and not a secrets manager?**
  A: This is a development project. For production, secrets should live in a secrets manager (AWS Secrets Manager, HashiCorp Vault, etc.) and be loaded via the orchestrator.
