#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

corepack enable
corepack prepare pnpm@10.34.7 --activate
pnpm install
pnpm approve-builds --all
pnpm rebuild

sudo apt-get update
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates \
  curl \
  postgresql-common \
  redis-server

sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main" |
  sudo tee /etc/apt/sources.list.d/pgdg.list >/dev/null
sudo apt-get update
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql-18

if ! pg_lsclusters | awk 'NR > 1 && $1 == 18 { found = 1 } END { exit !found }'; then
  sudo pg_createcluster 18 main --port 5432 --start-conf manual
fi
sudo pg_ctlcluster 18 main start || true

sudo -u postgres psql -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'user') THEN
    CREATE ROLE "user" LOGIN PASSWORD 'password' SUPERUSER;
  END IF;
END
$$;
SQL
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = 'db'" | grep -q 1; then
  sudo -u postgres createdb -O user db
fi

sudo mkdir -p /opt/srh
sudo chown "$(id -u)":"$(id -g)" /opt/srh
if [ ! -f /opt/srh/package.json ]; then
  npm install --prefix /opt/srh ioredis
fi
cp scripts/upstash-redis-proxy.mjs /opt/srh/proxy.mjs

if [ ! -f apps/api/.env ]; then
  printf '%s\n' 'DATABASE_URL=postgresql://user:password@127.0.0.1:5432/db' >apps/api/.env
fi

if [ ! -f apps/api/.dev.vars ]; then
  secret="$(openssl rand -base64 32)"
  cat >apps/api/.dev.vars <<EOF
CORS_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://user:password@127.0.0.1:5432/db
REDIS_URL=http://127.0.0.1:8079
REDIS_TOKEN=password
BETTER_AUTH_SECRET=${secret}
BETTER_AUTH_URL=http://127.0.0.1:8787
TRUSTED_ORIGIN=exp://
GCP_API_KEY=
GCP_PROJECT_ID=focory-491908
GCP_LOCATION=global
LLM_MODEL_ID=gemini-2.5-flash-lite
EXPO_PUSH_SEND_URL=https://exp.host/--/api/v2/push/send
EXPO_PUSH_RECEIPTS_URL=https://exp.host/--/api/v2/push/getReceipts
EOF
fi

if [ ! -f apps/web/.env.local ]; then
  printf '%s\n' 'NEXT_PUBLIC_API_URL=http://localhost:8787' >apps/web/.env.local
fi

if [ ! -f apps/mobile/.env ]; then
  printf '%s\n' 'EXPO_PUBLIC_API_URL=http://localhost:8787' >apps/mobile/.env
fi

pnpm -F api db:migrate
