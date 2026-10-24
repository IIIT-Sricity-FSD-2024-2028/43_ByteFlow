# Shared Development Database Setup

ByteFlow is a multi-user application. Every teammate must connect to the **same
PostgreSQL database server**; installing PostgreSQL separately on each laptop
does not synchronize the data.

Two supported modes:

| Mode | Who it is for | Database host |
|---|---|---|
| Local development | one developer, one machine | `127.0.0.1:55432` (user-owned cluster from `pg-local.sh`) |
| Shared development | the team | one team-hosted PostgreSQL instance reachable over the LAN/VPN |

Both modes use the same schema, migrations, importer, seed, and application.

---

## 1. Option A — local database (fastest for one person)

```bash
bash backend/scripts/pg-local.sh init
cd backend && npm run db:migrate
./start.sh
```

Other people on other machines will **not** see this data. Use Option B when
two or more people need to operate on the same farms, workers, attendance, or
payments.

---

## 2. Option B — shared development database

### 2.1 Host the database on one machine

On the machine that will host the database:

```bash
# create a role and databases (as a PostgreSQL admin)
sudo -u postgres psql <<'SQL'
CREATE ROLE byteflow LOGIN PASSWORD 'use-a-long-random-password';
CREATE DATABASE byteflow OWNER byteflow;
CREATE DATABASE byteflow_test OWNER byteflow;
SQL
```

If you use the repository's portable cluster, keep it on the host machine and
change `listen_addresses` and `pg_hba.conf`:

```conf
# postgresql.conf
listen_addresses = '0.0.0.0'     # or the host's LAN IP only
port = 55432
```

```conf
# pg_hba.conf — allow only the team subnet, never 0.0.0.0/0
host    byteflow        byteflow        192.168.1.0/24      scram-sha-256
host    byteflow_test   byteflow        192.168.1.0/24      scram-sha-256
```

Restart PostgreSQL after changing these settings. Then verify from a teammate
machine:

```bash
pg_isready -h <host-ip> -p 55432
psql "postgresql://byteflow:<password>@<host-ip>:55432/byteflow" -c "select 1"
```

### 2.2 Apply migrations once on the shared database

Run from any machine that can reach it:

```bash
cd backend
DATABASE_URL="postgresql://byteflow:<password>@<host-ip>:55432/byteflow" npm run db:migrate
DATABASE_URL="postgresql://byteflow:<password>@<host-ip>:55432/byteflow" npm run db:seed
```

The seed is additive and safe to run more than once.

### 2.3 Point each teammate's application at it

Each teammate's `backend/.env` must contain the shared URL (never committed):

```dotenv
DATABASE_URL=postgresql://byteflow:<password>@<host-ip>:55432/byteflow
TEST_DATABASE_URL=postgresql://byteflow:<password>@<host-ip>:55432/byteflow_test
DB_SSL=false
DB_RUN_MIGRATIONS=true
```

Then each teammate runs `./start.sh` on their own machine. Every instance talks
to the same database, so a worker registered by one person is visible to the
farmer on another machine.

> **Do not expose PostgreSQL to the public internet.** Prefer a LAN, a private
> VPN (Tailscale/WireGuard), or an SSH tunnel:
>
> ```bash
> ssh -L 55432:127.0.0.1:55432 user@db-host
> # then use DATABASE_URL=postgresql://byteflow:<password>@127.0.0.1:55432/byteflow
> ```
>
> If the database is reachable over an untrusted network, terminate TLS at the
> database/proxy and set `DB_SSL=true` (and
> `DB_SSL_REJECT_UNAUTHORIZED=false` only for a self-signed development
> certificate).

### 2.4 Uploads must also be shared

Database rows contain file metadata and URLs. The actual blobs live in:

- `backend/uploads/` (public inspection evidence / generic uploads)
- `backend/data/issue-uploads/` (private issue photos)
- `backend/data/payment-proofs/` (private payment proofs)

On a shared setup these directories must be on a shared volume (NFS, SMB, or
object storage mounted at the same paths) or served by one instance. If each
teammate keeps their own local folders, payment proofs and inspection photos
will only be visible to the person who uploaded them.

---

## 3. Credentials and safety

- Passwords live only in `backend/.env` (gitignored) or a secrets manager.
- `backend/.env.example` is sanitized and contains placeholders only.
- Do not reuse the demo account passwords in a shared deployment; change them
  after seeding.
- Use a dedicated `byteflow_test` database for `npm test`; the test helper
  refuses any database whose name does not end in `_test`.
- The importer and seed never delete data. To reset a development database,
  drop and recreate it explicitly and restore from a dump.

---

## 4. Verifying shared behavior

From two machines (or two browser profiles):

1. Log in as the same farmer on both.
2. Create a crop on machine A.
3. Refresh machine B: the crop appears because both API instances read the same
   PostgreSQL rows.
4. Check in as a worker on machine A, approve the attendance as the farmer on
   machine B; both see the updated status.
5. Restart either backend; the records remain.

If the second machine does not see the first machine's records, verify that both
`DATABASE_URL` values resolve to the same host/database and that no local
`backend/data/byteflow-data.json` is being used (the application no longer reads
it).
