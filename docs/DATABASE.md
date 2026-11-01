# ByteFlow — Database Setup & Operations

ByteFlow stores all application data in **PostgreSQL 17**. The legacy
`backend/data/byteflow-data.json` file is no longer read or written by the
application; it is kept only as a migration backup.

- ORM: TypeORM 0.3 (`synchronize: false`, versioned migrations)
- Driver: `pg`
- Dev database: `byteflow`
- Test database: `byteflow_test`
- Schema owner: the `byteflow` role created by the setup script

---

## 1. Local setup (one machine)

The repository includes a user-owned PostgreSQL cluster manager so no sudo or
system service changes are required. It runs on Linux, macOS, and Windows.

```bash
cd /path/to/43_ByteFlow/backend
npm run db:setup      # init cluster + byteflow + byteflow_test + backend/.env
npm run db:status
```

The script:

1. finds PostgreSQL 17 binaries in `PGBIN`, `backend/.pgbin/pgsql/bin`
   (portable Windows ZIP), the standard install location, or `PATH`;
2. runs `initdb` into `backend/.pgdata` (port **55432**, UTF-8);
3. generates a random password in `backend/.pgpassword` (mode 600, gitignored);
4. creates `byteflow` and `byteflow_test` owned by the `byteflow` role;
5. writes `DATABASE_URL`, `TEST_DATABASE_URL`, and a generated `JWT_SECRET`
   into `backend/.env` when they are missing.

On Windows, unpack the official binaries once into `backend/.pgbin`
(`pgsql/bin`, `pgsql/lib`, `pgsql/share`); `README.md` has the PowerShell
commands. On Linux/macOS install `postgresql-17` or set `PGBIN`.

Manual alternatives are supported: point `DATABASE_URL` at any PostgreSQL 13+
instance. Example:

```dotenv
DATABASE_URL=postgresql://byteflow:CHANGE_ME@localhost:5432/byteflow
TEST_DATABASE_URL=postgresql://byteflow:CHANGE_ME@localhost:5432/byteflow_test
DB_SSL=false
DB_RUN_MIGRATIONS=true
```

Never commit `backend/.env`, `.pgpassword`, dumps, or the local cluster.

### Apply the schema

```bash
cd backend
npm run db:migrate        # applies src/database/migrations/* inside a transaction
npm run db:show           # migration status
```

`synchronize` is disabled in every environment. Migrations are **hand-written**
because the initial schema contains partial/expression indexes and CHECK
constraints that TypeORM's schema differ does not model. Do not run
`migration:generate` against this schema without reviewing the diff; it would
drop those constraints.

### Import the legacy JSON data (once)

```bash
cd backend
npm run db:import -- --file data/byteflow-data.json --dry-run   # preview counts
npm run db:import -- --file data/byteflow-data.json --confirm   # import
```

The importer:

- refuses to write without `--confirm`;
- creates a `backend/data/migration-report.json` summary;
- preserves IDs and uses `ON CONFLICT DO NOTHING` (add `--overwrite` to update);
- archives every raw source payload in `migration_archive`;
- records duplicate/invalid/orphan rows in `migration_quarantine` (never drops
  them silently);
- resets sequences after import;
- is idempotent: a second run inserts 0 rows.

Before the first import, back up the JSON:

```bash
mkdir -p backend/data/backups
cp -p backend/data/byteflow-data.json backend/data/backups/byteflow-data.$(date -u +%Y%m%dT%H%M%SZ).json
sha256sum backend/data/byteflow-data.json backend/data/backups/*.json
```

### Seed the demo accounts

```bash
cd backend
npm run db:seed
```

The seed is additive only: it creates the standard demo accounts when their
email/phone is absent and never deletes, truncates, or overwrites rows. It is
safe to run after importing real data.

### Start

```bash
./start.sh
```

The script builds the React app and the NestJS API, starts one process that
serves the UI and `/api`, applies pending migrations at boot
(`DB_RUN_MIGRATIONS=true`), and fails clearly if the database is unreachable.

---

## 2. Tests

```bash
cd backend
npm test              # unit + database integration specs, uses TEST_DATABASE_URL
npm run test:e2e      # boots the Nest app against byteflow_test + supertest
npm run build
```

The test helper refuses to run unless the database name ends in `_test`.
It runs the committed migrations and truncates the application tables between
tests. It never touches the development database.

---

## 3. Schema overview

Core business tables:

`users`, `farmers`, `crops`, `tasks`, `task_workers`, `attendance`, `wages`,
`worker_payments`, `payments`, `supervisions`, `inspections`,
`inspection_requests`, `issues`, `resources`, `leaves`, `suggestions`,
`messages`, `notifications`, `finance`, `supervisor_verifications`,
`worker_farmer_requests`, `role_permissions`, `user_permissions`,
`admin_audit_logs`, `escalations`, `verification_audit_log`.

Operational tables:

`incidents`, `alerts`, `system_errors`, `technical_errors`, `security_events`,
`system_logs`, `system_events`, `api_health_records`.

Migration/audit tables:

`migration_archive`, `migration_quarantine`, `typeorm_migrations`.

Key constraints:

- users: unique `lower(email)` (partial where email is not null), unique phone;
- attendance: one active session per worker/date
  (`pending_checkin`, `present`, `pending_checkout`);
- worker_payments: one `pending`/`paid` row per worker/period;
- supervisions: one `accepted` supervision per farmer;
- worker_farmer_requests: one active request per worker;
- foreign keys on every parent/child relationship with `RESTRICT`/`SET NULL`/
  `CASCADE` chosen to preserve financial and audit history;
- CHECK constraints for the role and status vocabularies.

Nested data (plan snapshots, attendance details, proof metadata, issue history,
inspection attachments, farmer profiles) is stored as `jsonb` and is preserved
verbatim.

### Transactions / concurrency

Multi-table operations run in a transaction:

- supervision accept/cancel (advisory lock per supervisor, capacity re-check);
- subscription payment confirm/proof review (payment + user + notification);
- worker-farmer request accept (request + user link);
- worker payment create/confirm (partial unique index prevents duplicates);
- account deletion, admin account lifecycle, verification decisions,
  issue escalation/response.

PostgreSQL unique violations are mapped to `409`/`400` by
`DatabaseExceptionFilter`; they are never reported as success.

---

## 4. Uploads

Uploaded images and PDFs stay on disk:

- `backend/uploads/` — public `/uploads/<file>` (inspection evidence, generic uploads)
- `backend/data/issue-uploads/` — private issue photos, served through an ACL endpoint
- `backend/data/payment-proofs/` — private payment proofs, served through an ACL endpoint

The database stores the file metadata and URL/reference. On a multi-host
deployment, `backend/uploads` and `backend/data/*-uploads` must be on a shared
volume, or the referenced files will not be visible from every instance.

---

## 5. Backup, recovery, and rollback

```bash
# logical backup
pg_dump "$DATABASE_URL" -Fc -f backups/byteflow-$(date -u +%Y%m%dT%H%M%SZ).dump

# restore
pg_restore --clean --if-exists -d "$DATABASE_URL" backups/<file>.dump
```

Rollback ordering:

1. stop the app;
2. `pg_restore` the pre-import dump (or drop/recreate the database);
3. `npm run db:revert` only if the last migration must be undone;
4. the original `backend/data/backups/byteflow-data.<timestamp>.json` is the
   last-resort source; re-run the importer after restoring.

`migration_archive` contains every raw imported payload and
`migration_quarantine` contains every row that could not be inserted with a
reason, so neither source data nor anomalies are lost.

---

## 6. Troubleshooting

| Symptom | Check |
|---|---|
| `DATABASE_URL is not set` | `cd backend && npm run db:setup` or set it in `backend/.env` |
| `ECONNREFUSED 127.0.0.1:55432` | `npm run db:status` / `npm run db:start` |
| permission denied for schema public | the role must own the database; re-run `npm run db:setup` |
| tests refuse to run | `TEST_DATABASE_URL` must point at a database ending in `_test` |
| health endpoint shows database unavailable | `/api/technical-admin/health`; check backend logs |
