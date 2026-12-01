#!/bin/bash
# Restart the backend (:5502) and frontend (:5501).
#
# Two modes, picked automatically:
#
#   service mode   the systemd units ailib-backend and ailib-frontend exist
#                  (the home server). Rebuilds the frontend, then restarts the
#                  units with systemctl, so they keep starting at boot.
#   dev mode       no such units (a development machine). Starts uvicorn
#                  --reload and `next dev` in the background.
#
# Dev mode stops servers the hard way: SIGTERM first, then SIGKILL for anything
# that ignores it. A wedged uvicorn worker keeps holding its listening socket and
# never reacts to a polite shutdown, which is what makes the next start fail with
# "address already in use". Anything still holding the ports is killed by PID
# before the new server is launched.
#
#   ./restart.sh                    stop, then start both servers
#   ./restart.sh --stop-only        stop both servers and exit
#   ./restart.sh --clear-cache      also wipe caches before starting
#   ./restart.sh --no-build         service mode: restart without rebuilding
#   ./restart.sh --dev              dev mode even where the services exist
set -uo pipefail

cd "$(dirname "$0")"
mkdir -p data

STOP_ONLY=0
CLEAR_CACHE=0
NO_BUILD=0
FORCE_DEV=0
SERVICES="ailib-backend ailib-frontend"

usage() {
  cat <<'USAGE'
Usage: restart.sh [--stop-only] [--clear-cache] [--no-build] [--dev]

  (no flags)      restart the backend (:5502) and frontend (:5501)
  --stop-only     stop both servers and exit; nothing is started
  --clear-cache   also delete backend/lib __pycache__ and frontend/.next/cache
  --no-build      service mode only: restart without `npm run build` first
  --dev           run dev servers even if the systemd services are installed
                  (stop the services first: ./restart.sh --stop-only)
  -h, --help      show this help

Service mode is used when the systemd units ailib-backend and ailib-frontend
are installed; otherwise the dev servers are started.
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    --stop-only)    STOP_ONLY=1 ;;
    --clear-cache)  CLEAR_CACHE=1 ;;
    --no-build)     NO_BUILD=1 ;;
    --dev)          FORCE_DEV=1 ;;
    -h|--help)      usage; exit 0 ;;
    *)
      echo "Unknown option: $1"
      echo
      usage
      exit 2
      ;;
  esac
  shift
done

# ---------------------------------------------------------------- helpers ----

# This script and the shells that launched it must never be killed, even if a
# pattern happens to match their command lines.
SELF_IDS=""
_p=$$
while [ -n "$_p" ] && [ "$_p" -gt 1 ]; do
  SELF_IDS="$SELF_IDS $_p"
  _p=$(ps -o ppid= -p "$_p" 2>/dev/null | tr -d ' ')
done

is_self() {
  case " $SELF_IDS " in *" $1 "*) return 0 ;; esac
  return 1
}

matching_pids() {
  local pid
  for pid in $(pgrep -f "$1" 2>/dev/null); do
    is_self "$pid" || echo "$pid"
  done
}

port_pids() {
  ss -ltnp 2>/dev/null | grep ":$1 " | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u
}

STOPPED=""

kill_pids() {
  local label="$1"
  shift
  local pids="$*"
  [ -z "${pids// /}" ] && return 0

  STOPPED=1
  echo "   TERM  $label ($pids)"
  # shellcheck disable=SC2086
  kill -TERM $pids 2>/dev/null || true

  local attempt pid alive
  for attempt in $(seq 1 10); do
    alive=""
    for pid in $pids; do
      kill -0 "$pid" 2>/dev/null && alive="$alive $pid"
    done
    [ -z "${alive// /}" ] && return 0
    sleep 0.3
  done

  echo "   KILL  $label ($alive) — still alive after SIGTERM"
  # shellcheck disable=SC2086
  kill -9 $alive 2>/dev/null || true
}

clear_caches() {
  echo "🧹  Clearing caches..."
  find backend lib -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
  rm -rf frontend/.next/cache 2>/dev/null || true
}

# --------------------------------------------------------- service mode -----

services_installed() {
  # `systemctl cat` fails if any of the units is missing; no sudo needed.
  # shellcheck disable=SC2086
  command -v systemctl >/dev/null 2>&1 && systemctl cat $SERVICES >/dev/null 2>&1
}

wait_for() {
  # wait_for LABEL URL — poll for up to 60s.
  local i
  for i in $(seq 1 60); do
    if curl -sf -m 2 -o /dev/null "$2" 2>/dev/null; then
      echo "   $1 up after ${i}s"
      return 0
    fi
    sleep 1
  done
  return 1
}

if [ "$FORCE_DEV" = "0" ] && services_installed; then
  echo "⚙️   systemd services found ($SERVICES): service mode"

  # Dev servers left over from dev mode would hold the ports and make the
  # services fail to start. Only dev-only command lines are matched, never the
  # services' own processes.
  kill_pids "dev uvicorn" "$(matching_pids 'uvicorn backend.main:app.*--reload')"
  kill_pids "next dev"    "$(matching_pids 'next dev')"

  if [ "$STOP_ONLY" = "1" ]; then
    echo "🛑  Stopping services..."
    # shellcheck disable=SC2086
    sudo systemctl stop $SERVICES || exit 1
    [ "$CLEAR_CACHE" = "1" ] && clear_caches
    echo "✅ Stopped — $SERVICES are down (they still start at boot)"
    exit 0
  fi

  [ "$CLEAR_CACHE" = "1" ] && clear_caches

  # The frontend serves a production build, so code changes only show up after
  # a rebuild. A failed build leaves the running site untouched.
  if [ "$NO_BUILD" = "0" ]; then
    echo "🔨  Building the frontend..."
    if ! (cd frontend && npm run build > /tmp/nextjs-build.log 2>&1); then
      echo "❌  Build failed; services left as they were. Last log lines:"
      tail -n 25 /tmp/nextjs-build.log
      exit 1
    fi
    echo "   build ok"
  fi

  echo "🔄  Restarting services..."
  # shellcheck disable=SC2086
  sudo systemctl restart $SERVICES || exit 1

  ok=1
  wait_for "backend"  http://127.0.0.1:5502/api/health || ok=""
  wait_for "frontend" http://127.0.0.1:5501/ || ok=""
  # shellcheck disable=SC2086
  systemctl --no-pager --lines=0 status $SERVICES 2>/dev/null | grep -E "^● |Active:"
  if [ -z "$ok" ]; then
    echo "❌  A service didn't come up. Logs: journalctl -u ailib-backend -u ailib-frontend -n 50"
    exit 1
  fi
  echo "✅ Done — backend:5502  frontend:5501 (systemd)"
  exit 0
fi

# ------------------------------------------------------------------ stop -----

echo "🛑  Stopping servers..."
kill_pids "uvicorn"    "$(matching_pids 'uvicorn backend.main')"
kill_pids "next dev"   "$(matching_pids 'next dev')"
# Orphaned workers can hold the socket even after their reloader is gone.
kill_pids "port :5502" "$(port_pids 5502)"
kill_pids "port :5501" "$(port_pids 5501)"
[ -z "$STOPPED" ] && echo "   nothing was running"
rm -f data/backend.pid

for _ in $(seq 1 20); do
  [ -z "$(port_pids 5502)" ] && [ -z "$(port_pids 5501)" ] && break
  sleep 0.5
done
if [ -n "$(port_pids 5502)" ]; then
  echo "❌  Port 5502 is still held by PID(s): $(port_pids 5502)"
  exit 1
fi

# ----------------------------------------------------------------- cache -----

[ "$CLEAR_CACHE" = "1" ] && clear_caches

if [ "$STOP_ONLY" = "1" ]; then
  echo "✅ Stopped — backend:5502 and frontend:5501 are down (nothing restarted)"
  exit 0
fi

# ----------------------------------------------------------------- start -----

echo "🚀  Starting uvicorn:5502..."
# setsid puts each server in its own session: closing this terminal — or whatever
# launched the script — must not take the servers down with it.
setsid nohup .venv/bin/python -m uvicorn backend.main:app \
  --host 0.0.0.0 --port 5502 --reload > /tmp/uvicorn.log 2>&1 < /dev/null &

healthy=""
for i in $(seq 1 60); do
  if curl -sf -m 2 http://127.0.0.1:5502/api/health >/dev/null 2>&1; then
    echo "   backend healthy after ${i}s"
    healthy=1
    break
  fi
  sleep 1
done
if [ -z "$healthy" ]; then
  echo "❌  backend never answered /api/health; last log lines:"
  tail -n 20 /tmp/uvicorn.log
  exit 1
fi
port_pids 5502 | head -1 > data/backend.pid
echo "   listening pid $(cat data/backend.pid)"

echo "🚀  Starting Next.js:5501..."
# --port 5501 is explicit: left to itself, Next quietly picks a random free port
# when 5501 looks busy, leaving the old instance serving :5501.
pushd frontend > /dev/null
setsid nohup npm run dev -- --port 5501 > /tmp/nextjs.log 2>&1 < /dev/null &
popd > /dev/null

frontend=""
for i in $(seq 1 60); do
  if [ -n "$(port_pids 5501)" ]; then
    echo "   frontend listening after ${i}s (pid $(port_pids 5501 | head -1))"
    frontend=1
    break
  fi
  sleep 1
done
if [ -z "$frontend" ]; then
  echo "❌  frontend never bound :5501; last log lines:"
  tail -n 20 /tmp/nextjs.log
  exit 1
fi

ps aux | grep -E "uvicorn|next dev" | grep -v grep
echo ""
echo "✅ Done — backend:5502  frontend:5501"
