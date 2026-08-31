# Viva Master Guide

This folder contains the full Q&A bank for your viva. Read `00_VIVA_MASTER_GUIDE.md` first, then pick a topic.

## Documents

| File | Purpose | Read when |
| --- | --- | --- |
| `00_VIVA_MASTER_GUIDE.md` | This file — overall strategy | before the viva |
| `01_ARCHITECTURE_QUESTIONS.md` | 30+ architecture Q&A | when asked "explain the architecture" |
| `02_API_QUESTIONS.md` | API-focused Q&A | when asked about endpoints, controllers, services |
| `03_MIDDLEWARE_QUESTIONS.md` | Middleware, guards, interceptors, pipes, filters Q&A | when asked about cross-cutting concerns |
| `04_AUTH_RBAC_QUESTIONS.md` | 30+ auth + RBAC Q&A | when asked about login, roles, headers |
| `05_DATABASE_QUESTIONS.md` | Persistence Q&A | when asked about the database, schema, transactions |
| `06_RPC_QUESTIONS.md` | RPC Q&A (the answer is "no") | when asked about RPC, gRPC, messaging |
| `07_WORKFLOW_QUESTIONS.md` | End-to-end workflow Q&A | when asked "what happens when…" |
| `08_SECURITY_QUESTIONS.md` | 30+ security Q&A | when asked about security |
| `09_TRICK_QUESTIONS.md` | Trap questions that test genuine understanding | every viva |
| `10_RAPID_FIRE.md` | 100+ short Q&A for last-minute review | the night before |

## How to use this folder

1. **Morning of viva**: skim `00_START_HERE.md` and `10_RAPID_FIRE.md`.
2. **Before the viva**: read `09_TRICK_QUESTIONS.md`. These are the questions professors ask to test whether you actually built the thing.
3. **During the viva**: if a question feels unfamiliar, fall back to the principle: "trace from controller to service to repository, name the file, name the line, and explain the response shape."

## Universal safe answer template

> "The request comes in, hits `main.ts` for helmet/CORS/JSON, then goes through `app.module.ts` where the global `ValidationPipe` validates the DTO, `RolesGuard` checks `x-role` and `x-user-id`, the controller method runs, the service calls the repository, the repository mutates `inMemoryStore` and `saveData()` writes the JSON file, the response goes through `ResponseInterceptor` which wraps it in `{ success, data, message }`, and the `ValidationExceptionFilter` catches any thrown exception. The file is `backend/src/<module>/<module>.<thing>.ts`."

This sentence covers ~80% of questions. Memorise it.

## The eight things you must know cold

1. **Auth has two mechanisms**: JWT for `/auth/me` only, custom header (`x-role` + `x-user-id`) for everything else.
2. **No real database** — JSON file. `backend/src/common/data-store.ts` + `data-file.ts`.
3. **`RolesGuard` short-circuits to true** if no `@Roles()` is set on the method → the F-001 finding on `GET /api/users`.
4. **File uploads work but their URL 404s** — `uploads/` is not mounted as static (F-002).
5. **One Socket.IO gateway** pushes change events for users/tasks/crops/resources/issues/attendance.
6. **Helmet on, CSP off** (intentional).
7. **Rate limit exists but is not wired** (`RateLimitModule` is not in `AppModule.imports`).
8. **Demo credentials are public**: `admin@farmops.com / admin123`, `farmer@farmops.com / farmer123`, etc.

## How to read source code in front of the professor

If the professor asks you to "show me where X is implemented":

1. Open the file. Use the file path documented here.
2. Skim to the relevant section (line numbers are in the docs).
3. Read the function signature and the first 5–10 lines.
4. Trace one call into and out of it.
5. Talk through the contract: input, output, side effects.

Do not pretend to read. The professor can tell. Be honest: "I haven't seen that section; let me look."

## How to recover from a wrong answer

- "Actually, let me check the source — I want to give you the right file path."
- Show the file, read the relevant line, and say: "I was wrong; here's what it actually does."
- This is FAR better than committing to a wrong answer.
