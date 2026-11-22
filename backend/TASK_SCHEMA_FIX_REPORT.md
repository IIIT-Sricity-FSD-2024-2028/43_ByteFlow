# Task Schema Fix Report

## Original error

`GET /api/tasks/worker/12` was reported to fail with `QueryFailedError: column t.acceptance_status does not exist`. The task repository and expiry sweep both select or filter this column.

## Root cause

The backend's configured `byteflow` database had `acceptance_deadline` but not `acceptance_status`. Its `typeorm_migrations` table already recorded `TaskAcceptanceDeadline1792920000000` as applied. TypeORM does not rerun a migration that is already recorded, even if its source is later expanded to include another column.

The provable root cause is schema drift between the migration ledger and the actual table. The available migration history cannot establish whether the migration source changed after it ran or the column was removed later. A new forward migration repairs the schema without editing or replaying the applied migration.

## Database connection

The backend loads `DATABASE_URL` through Nest `ConfigModule` from `backend/.env`; the CLI data source loads the same environment file. The configured application database was confirmed by querying PostgreSQL:

- Host: `127.0.0.1`
- Port: `55432`
- Database: `byteflow`
- Username: `byteflow`
- Password: configured; omitted from this report
- `DB_RUN_MIGRATIONS`: `true`
- `synchronize`: `false`

`TEST_DATABASE_URL` points to `byteflow_test` on the same host and port. No test database migration was run. Port `5432` was reachable but rejected the configured database credentials, so it was not the application connection.

## Files inspected

- `src/tasks/entities/task.entity.ts`
- `src/tasks/tasks.repository.ts`
- `src/tasks/tasks.service.ts`
- `src/tasks/tasks.controller.ts`
- `src/tasks/tasks.module.ts`
- `src/database/database.module.ts`
- `src/database/data-source.ts`
- `src/database/migrations/1792920000000-TaskAcceptanceDeadline.ts`
- Existing migrations, `src/app.module.ts`, `backend/.env` configuration keys, and `backend/.env.example`

## Files changed

- `src/database/migrations/1792930000000-RepairTaskAcceptanceStatus.ts` adds the missing forward migration.
- `src/tasks/tasks.assignment.spec.ts` covers worker accept, decline, expiry notification, and the requirement to accept before starting.

The task entity and acceptance implementation were already present in the workspace. They were reviewed and left unchanged for this schema repair.

## Migration and data protection

`RepairTaskAcceptanceStatus1792930000000` adds `tasks.acceptance_status varchar(20) NOT NULL DEFAULT 'not-required'` with `ADD COLUMN IF NOT EXISTS`. Existing rows receive the safe default. For rows with an acceptance deadline and an assigned worker, pending tasks are backfilled as `awaiting`; tasks already beyond pending are backfilled as `accepted`, preserving ongoing work. Existing acceptance deadlines and task/worker records are retained. The migration's `down()` drops only the column it adds.

Before the repair, the application database had one task row: it was `in-progress`, assigned, and had an acceptance deadline. After migration it is `accepted`; its deadline and task assignment remain intact. No task rows were deleted or rewritten otherwise.

## Commands and results

- `npm run db:status` — the project's local PostgreSQL helper reported `not running`; direct connection to the configured database port succeeded.
- Sanitized Node/`pg` read-only metadata queries — confirmed database identity and the missing column before repair.
- `npm run db:show` — confirmed the prior migration was recorded as applied; after repair, confirmed migration 179293 is applied as migration 14.
- `npm run db:migrate` — reported no migrations pending. The correction is confirmed applied in both the migration ledger and `information_schema`; the already-running development server has `DB_RUN_MIGRATIONS=true` and may have applied it during reload.
- Read-only expiry query (`acceptance_status = 'awaiting'`, deadline elapsed, task pending) — completed successfully and returned zero matching rows.
- `npm run build` — passed; Nest compiled 320 files.
- `npm test -- --runInBand tasks.assignment.spec.ts tasks.review.spec.ts` — passed, 2 suites and 18 tests.

## API verification and remaining limits

The service on `http://localhost:8000` was already responding, so a second backend instance was not started. An unauthenticated request to `GET /api/tasks/worker/12` returned HTTP 401, as expected for the protected route. No valid bearer token or worker credentials were provided, so an authenticated request and successful response from that endpoint could not be verified. The task acceptance tests use repository mocks; they do not exercise a live authenticated API session. The schema and expiry SQL can now execute against the configured database, but request-level verification still requires valid worker authentication.
