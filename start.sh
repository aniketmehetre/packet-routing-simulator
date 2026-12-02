#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-8080}"
EXTRA_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port|-p)
      if [[ $# -lt 2 ]]; then
        echo "Error: $1 requires a port number" >&2
        exit 1
      fi
      PORT="$2"
      shift 2
      ;;
    *)
      EXTRA_ARGS+=("$1")
      shift
      ;;
  esac
done

if [[ ! -x build/routing_server ]]; then
  echo "Building routing_server..."
  make build/routing_server
else
  # Ensure binary is up-to-date if sources changed
  make -q build/routing_server 2>/dev/null || make build/routing_server
fi

mkdir -p saved_networks

URL="http://localhost:${PORT}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

echo "Starting Packet Routing Simulator server on ${URL}..."
./build/routing_server --port "${PORT}" "${EXTRA_ARGS[@]+"${EXTRA_ARGS[@]}"}" &
SERVER_PID=$!

cleanup() {
  if kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

READY=0
for _ in $(seq 1 50); do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "Error: routing_server exited unexpectedly." >&2
    exit 1
  fi
  if command -v curl >/dev/null 2>&1; then
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
      READY=1
      break
    fi
  else
    # Fallback TCP check via bash /dev/tcp
    if (echo >/dev/tcp/127.0.0.1/"${PORT}") >/dev/null 2>&1; then
      READY=1
      break
    fi
  fi
  sleep 0.1
done

if [[ "$READY" -ne 1 ]]; then
  echo "Error: Server did not become healthy at ${HEALTH_URL}." >&2
  exit 1
fi

echo "Server is ready at ${URL}"

if [[ -z "${NO_OPEN:-}" ]] && command -v xdg-open >/dev/null 2>&1 && { [[ -n "${DISPLAY:-}" ]] || [[ -n "${WAYLAND_DISPLAY:-}" ]]; }; then
  xdg-open "$URL" >/dev/null 2>&1 &
fi

wait "$SERVER_PID"
