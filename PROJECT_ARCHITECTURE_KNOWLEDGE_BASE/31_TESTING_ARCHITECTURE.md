# 31 — Testing Architecture

## Test framework

- Jest `^29.5.0`.
- Configured in `backend/package.json` under `"jest"`. `rootDir: "src"`, `testRegex: ".*\\.spec\\.ts$"`.
- Run with `npm test`, `npm run test:watch`, `npm run test:cov`, `npm run test:e2e`.
- `test:e2e` is wired to a separate config (`./test/jest-e2e.json`) which does **not exist** in the repo. The audit confirms there are no e2e tests.

## Test inventory

The audit reports 10 test suites, 40 tests, all passing. Based on the file listing, the suites are roughly:

1. `backend/src/common/filters/validation-exception.filter.spec.ts`
2. `backend/src/common/logging/file-logger.service.spec.ts`
3. `backend/src/common/middleware/rate-limit.middleware.spec.ts`
4. `backend/src/onboarding/farmer-full-lifecycle.spec.ts`
5. `backend/src/onboarding/farmer-onboarding.guard.spec.ts`
6. `backend/src/onboarding/onboarding.service.spec.ts`
7. `backend/src/supervisions/supervisions.service.spec.ts`
8. `backend/src/upload/upload.service.spec.ts`
9. `backend/src/users/users.repository.sanitize.spec.ts`
10. `backend/src/users/users.service.spec.ts`

(There may be additional `*.spec.ts` files that the listing did not surface individually — verify by `find backend/src -name "*.spec.ts"`.)

## What's covered

- Validation filter behavior for ValidationError[], HttpException, and unknown errors.
- File logger formatting and file rotation.
- Rate limit boundary conditions.
- Farmer onboarding lifecycle.
- Sanitization of user responses (password stripping).
- Upload MIME / magic-number rejection.

## What's NOT covered

- **End-to-end tests.** There is no `test/` directory and no `jest-e2e.json`.
- **HTTP integration tests** via supertest. The dependencies are installed but no test uses them.
- **Controller tests** (the controllers themselves are not unit-tested).
- **Service tests for most modules.** Only a few services have specs (`users.service.spec.ts`, `onboarding.service.spec.ts`, `supervisions.service.spec.ts`).
- **Repository tests for most modules.** Only `users.repository.sanitize.spec.ts`.
- **Auth flow tests.** No end-to-end login/register/refresh tests.
- **WebSocket gateway tests.** None observed.

## Coverage

The audit reports `npm run test:cov` is configured. There is no coverage threshold enforced in `package.json`.

## Test commands

```bash
cd backend
npm test                # all unit tests
npm run test:watch      # watch mode
npm run test:cov        # with coverage
npm run test:e2e        # (fails: missing config)
```

## What the professor might ask

- **Q: How do you test the system?**
  A: Jest unit tests for filter, logger, rate limit, sanitization, farmer lifecycle, onboarding, supervisions, upload, users. 10 suites, 40 tests, all green.
- **Q: How would you test the auth flow end-to-end?**
  A: Add a `test/` folder with `jest-e2e.json`, use supertest to POST to `/api/auth/login`, then use the returned JWT + headers to call business endpoints, and assert on the response. The dependencies are already installed.
- **Q: What is the current coverage?**
  A: The audit did not report a number. Run `npm run test:cov` and read `coverage/`.
