#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

sudo pg_ctlcluster 18 main start || true

if ! redis-cli ping >/dev/null 2>&1; then
  redis-server --daemonize yes --bind 127.0.0.1 --protected-mode yes
fi

if ! curl -sf -m 2 -o /dev/null -X POST http://127.0.0.1:8079/pipeline \
  -H "Authorization: Bearer password" \
  -H "content-type: application/json" \
  -d '[["PING"]]'; then
  node /opt/srh/proxy.mjs >/tmp/upstash-redis-proxy.log 2>&1 &
  ready=0
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -sf -m 2 -o /dev/null -X POST http://127.0.0.1:8079/pipeline \
      -H "Authorization: Bearer password" \
      -H "content-type: application/json" \
      -d '[["PING"]]'; then
      ready=1
      break
    fi
    sleep 0.5
  done
  if [ "$ready" -ne 1 ]; then
    echo "Upstash Redis proxy did not start" >&2
    exit 1
  fi
fi

pnpm -F api db:migrate

(
  NEXT_TELEMETRY_DISABLED=1 pnpm -F web dev --hostname 127.0.0.1 --port 3000 ||
    NEXT_TELEMETRY_DISABLED=1 pnpm -F web dev --hostname 127.0.0.1 --port 3000
) &

CI=true WRANGLER_SEND_METRICS=false pnpm -F api dev
