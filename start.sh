#!/usr/bin/env bash
#
# ByteFlow - Easy Startup Script
# ==============================
# Starts the ByteFlow Farm Operations & Activity Management Platform.
# The NestJS backend serves both the API (/api) and the static frontend
# from a single port, so one command is all you need.
#
# Usage:
#   ./start.sh          Start the platform
#   ./start.sh stop     Stop the running instance
#   ./start.sh --help   Show this help
#
# Environment overrides:
#   PORT=3100 ./start.sh   Force a specific port
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"

PREFERRED_PORT="${PORT:-8000}"
MAX_PORT_ATTEMPTS=20

RUN_DIR="$ROOT_DIR/.run"
PID_FILE="$RUN_DIR/app.pid"
LOG_FILE="$RUN_DIR/app.log"

log()  { printf '\033[1;34m[byteflow]\033[0m %s\n' "$*"; }
ok()   { printf '\033[1;32m[byteflow]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[byteflow]\033[0m %s\n' "$*"; }

need_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: '$1' is required but was not found on PATH." >&2
    exit 1
  fi
}

port_in_use() {
  if command -v python3 >/dev/null 2>&1; then
    python3 - "$1" <<'PY' >/dev/null 2>&1
import socket, sys
s = socket.socket()
try:
    s.bind(("127.0.0.1", int(sys.argv[1])))
except OSError:
    sys.exit(0)
else:
    s.close()
    sys.exit(1)
PY
  else
    curl -sf -o /dev/null "http://localhost:$1/" >/dev/null 2>&1
  fi
}

pick_free_port() {
  local port="$PREFERRED_PORT" i
  for i in $(seq 1 "$MAX_PORT_ATTEMPTS"); do
    if ! port_in_use "$port"; then
      echo "$port"
      return 0
    fi
    printf '\033[1;33m[byteflow]\033[0m Port %s is busy, trying %s ...\n' "$port" "$((port + 1))" >&2
    port=$((port + 1))
  done
  echo "Error: no free port found between $PREFERRED_PORT and $port" >&2
  exit 1
}

kill_tree() {
  local pid="$1" child
  for child in $(pgrep -P "$pid" 2>/dev/null); do
    kill_tree "$child"
  done
  kill "$pid" 2>/dev/null || true
}

wait_gone() {
  local pid="$1"
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    kill -0 "$pid" 2>/dev/null || return 0
    sleep 0.5
  done
  kill -9 "$pid" 2>/dev/null || true
}

stop_app() {
  if [ -f "$PID_FILE" ]; then
    local pid
    pid="$(cat "$PID_FILE")"
    if kill -0 "$pid" 2>/dev/null; then
      log "Stopping ByteFlow (pid $pid)..."
      kill_tree "$pid"
      wait_gone "$pid"
    fi
    rm -f "$PID_FILE"
  fi
  ok "ByteFlow stopped."
}

start_app() {
  need_cmd node
  need_cmd npm

  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    warn "ByteFlow is already running (pid $(cat "$PID_FILE"))."
    return
  fi

  if [ ! -d "$BACKEND_DIR/node_modules" ]; then
    log "Installing backend dependencies (first run, may take a minute)..."
    (cd "$BACKEND_DIR" && npm install)
  fi

  mkdir -p "$RUN_DIR"

  local port
  port="$(pick_free_port)"

  log "Starting ByteFlow on port $port ..."
  (cd "$BACKEND_DIR" && PORT="$port" npm run start:dev >"$LOG_FILE" 2>&1) &
  echo $! > "$PID_FILE"

  local attempts=0
  until curl -sf -o /dev/null "http://localhost:$port/global/index.html"; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 90 ]; then
      echo "Error: ByteFlow did not start in time. Check $LOG_FILE" >&2
      exit 1
    fi
    if ! kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Error: ByteFlow process died. Check $LOG_FILE" >&2
      exit 1
    fi
    sleep 1
  done

  ok "ByteFlow is running!"
  cat <<EOF

  ═════════════════════════════════════════════════════════════════
   Frontend port: $port
   Open the app : http://localhost:$port/global/index.html
   API          : http://localhost:$port/api
   Swagger docs : http://localhost:$port/api/docs

   Demo accounts (seeded by the backend)
   ─────────────────────────────────────
   Superuser (master): master@farmops.com  / masteradmin
   Ops Admin         : ops@farmops.com    / opsadmin123
   Verify Admin      : verify@farmops.com / verifyadmin123
   Tech Admin        : tech@farmops.com   / techadmin123
   Farmer            : farmer@farmops.com / farmer123
   Worker            : phone 9876543213  / worker123

   Press Ctrl+C to stop.
  ═════════════════════════════════════════════════════════════════
EOF
}

case "${1:-}" in
  stop)
    stop_app
    exit 0
    ;;
  -h|--help)
    grep '^#' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
  "")
    ;;
  *)
    echo "Unknown option: $1 (use --help for usage)" >&2
    exit 1
    ;;
esac

start_app
trap 'stop_app' EXIT INT TERM
wait
