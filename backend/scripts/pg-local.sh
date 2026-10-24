#!/usr/bin/env bash
#
# ByteFlow local PostgreSQL cluster
# =================================
# Creates and manages a user-owned PostgreSQL 17 cluster for local development.
# No sudo, no system service changes, no shared credentials.
#
#   bash backend/scripts/pg-local.sh init     # create cluster + databases + .env entry
#   bash backend/scripts/pg-local.sh start
#   bash backend/scripts/pg-local.sh stop
#   bash backend/scripts/pg-local.sh status
#   bash backend/scripts/pg-local.sh dbs      # ensure byteflow + byteflow_test exist
#   bash backend/scripts/pg-local.sh url      # print the connection URL (password included)
#   bash backend/scripts/pg-local.sh psql     # open psql on the byteflow database
#
# Override with: BYTEFLOW_PGPORT, BYTEFLOW_PGDATA, BYTEFLOW_PGSOCKET, PGBIN
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
PGBIN="${PGBIN:-/usr/lib/postgresql/17/bin}"
PGDATA="${BYTEFLOW_PGDATA:-$BACKEND_DIR/.pgdata}"
PGSOCKET="${BYTEFLOW_PGSOCKET:-$BACKEND_DIR/.pgsocket}"
PGPORT="${BYTEFLOW_PGPORT:-55432}"
PGUSER="${BYTEFLOW_PGUSER:-byteflow}"
PASSWORD_FILE="$BACKEND_DIR/.pgpassword"
LOG_FILE="$BACKEND_DIR/.pgdata/server.log"

log() { printf '[pg-local] %s\n' "$*"; }
die() { printf '[pg-local] ERROR: %s\n' "$*" >&2; exit 1; }

[ -x "$PGBIN/initdb" ] || die "PostgreSQL binaries not found in $PGBIN (set PGBIN)"
[ -x "$PGBIN/pg_ctl" ] || die "pg_ctl not found in $PGBIN"

running() {
  "$PGBIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1
}

require_cluster() {
  [ -f "$PGDATA/PG_VERSION" ] || die "cluster not initialized; run: bash backend/scripts/pg-local.sh init"
}

ensure_password() {
  if [ ! -f "$PASSWORD_FILE" ]; then
    umask 077
    python3 - <<'PY' > "$PASSWORD_FILE"
import secrets
print(secrets.token_urlsafe(24))
PY
  fi
  chmod 600 "$PASSWORD_FILE"
}

psql_super() {
  PGPASSWORD="$(cat "$PASSWORD_FILE")" "$PGBIN/psql" \
    -h 127.0.0.1 -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 "$@"
}

psql_db() {
  local db="$1"; shift
  PGPASSWORD="$(cat "$PASSWORD_FILE")" "$PGBIN/psql" \
    -h 127.0.0.1 -p "$PGPORT" -U "$PGUSER" -d "$db" -v ON_ERROR_STOP=1 "$@"
}

start_cluster() {
  require_cluster
  if running; then
    log "already running on port $PGPORT"
    return 0
  fi
  mkdir -p "$PGSOCKET"
  "$PGBIN/pg_ctl" -D "$PGDATA" -l "$LOG_FILE" -w -t 30 start >/dev/null
  log "started on port $PGPORT (socket $PGSOCKET)"
}

stop_cluster() {
  require_cluster
  if running; then
    "$PGBIN/pg_ctl" -D "$PGDATA" -m fast -w -t 30 stop >/dev/null
    log "stopped"
  else
    log "not running"
  fi
}

ensure_databases() {
  start_cluster
  for db in byteflow byteflow_test; do
    local exists
    exists="$(psql_super -tAc "SELECT 1 FROM pg_database WHERE datname='$db'")"
    if [ "$exists" != "1" ]; then
      psql_super -c "CREATE DATABASE $db OWNER $PGUSER" >/dev/null
      log "created database $db"
    else
      log "database $db already exists"
    fi
  done
}

connection_url() {
  local db="${1:-byteflow}"
  printf 'postgresql://%s:%s@127.0.0.1:%s/%s' "$PGUSER" "$(cat "$PASSWORD_FILE")" "$PGPORT" "$db"
}

init_cluster() {
  ensure_password
  if [ -f "$PGDATA/PG_VERSION" ]; then
    log "cluster already initialized at $PGDATA"
  else
    mkdir -p "$PGDATA" "$PGSOCKET"
    chmod 700 "$PGDATA"
    log "initializing cluster at $PGDATA"
    "$PGBIN/initdb" -D "$PGDATA" -U "$PGUSER" \
      --auth-local=trust --auth-host=scram-sha-256 \
      --pwfile="$PASSWORD_FILE" >/dev/null
    {
      echo "port = $PGPORT"
      echo "listen_addresses = '127.0.0.1'"
      echo "unix_socket_directories = '$PGSOCKET'"
      echo "logging_collector = off"
    } >> "$PGDATA/postgresql.conf"
  fi
  start_cluster
  ensure_databases
  log "DATABASE_URL=$(connection_url byteflow | sed 's/:[^:@]*@/:***@/')"
  log "TEST_DATABASE_URL=$(connection_url byteflow_test | sed 's/:[^:@]*@/:***@/')"
}

write_env_if_missing() {
  ensure_password
  local env_file="$BACKEND_DIR/.env"
  touch "$env_file"
  chmod 600 "$env_file"
  local dev_url test_url
  dev_url="$(connection_url byteflow)"
  test_url="$(connection_url byteflow_test)"
  if ! grep -q '^DATABASE_URL=' "$env_file"; then
    printf '\n# --- PostgreSQL (user-owned local cluster) ---\nDATABASE_URL=%s\nTEST_DATABASE_URL=%s\nDB_SSL=false\nDB_RUN_MIGRATIONS=true\nALLOW_TEST_DATE=false\n' \
      "$dev_url" "$test_url" >> "$env_file"
    log "wrote DATABASE_URL / TEST_DATABASE_URL to backend/.env"
  else
    log "backend/.env already has DATABASE_URL; leaving it untouched"
  fi
}

case "${1:-}" in
  init)
    init_cluster
    write_env_if_missing
    ;;
  start) start_cluster ;;
  stop) stop_cluster ;;
  status)
    if running; then
      log "running on port $PGPORT"
      "$PGBIN/pg_isready" -h 127.0.0.1 -p "$PGPORT"
    else
      log "not running"
      exit 1
    fi
    ;;
  dbs) ensure_databases ;;
  url) ensure_password; connection_url "${2:-byteflow}" ;;
  psql) ensure_password; psql_db byteflow ;;
  *)
    sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
