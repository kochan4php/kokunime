#!/usr/bin/env bash
# One-shot VPS setup: preflight egress -> clone/update -> env -> build & up.
# Usage:  NEXT_PUBLIC_SITE_URL=https://domainkamu.com bash scripts/setup-vps.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/kokunime}"
REPO_URL="${REPO_URL:-https://github.com/kochan4php/kokunime.git}"
NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-}"
COMPOSE_FILE="docker-compose.vps.yml"

say() { printf '\n==> %s\n' "$*"; }

# 0) The whole point of this script: scraping only works from an IP that
#    Cloudflare does not challenge. Fail fast before touching anything.
say "Checking kusonime.com reachability from this machine..."
code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 30 https://kusonime.com/page/2/ || echo 000)
if [ "$code" != "200" ]; then
  echo "FAIL: kusonime.com returned $code (expected 200)."
  echo "This VPS IP is likely blocked by Cloudflare. Pick another VPS/provider/region."
  exit 1
fi
echo "OK: kusonime.com -> 200"

# 1) Docker
command -v docker >/dev/null || { echo "FAIL: docker not installed. Install: curl -fsSL https://get.docker.com | sh"; exit 1; }
docker compose version >/dev/null || { echo "FAIL: docker compose plugin missing"; exit 1; }

# 2) Repo
say "Preparing app in $APP_DIR..."
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" pull --ff-only
else
  sudo mkdir -p "$APP_DIR"
  sudo chown "$(id -u):$(id -g)" "$APP_DIR"
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"

# 3) Env
if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example - review secrets before production."
fi
set_kv() { # key value
  if grep -qE "^$1=" .env; then sed -i -E "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi
}
[ -n "$NEXT_PUBLIC_SITE_URL" ] && set_kv NEXT_PUBLIC_SITE_URL "$NEXT_PUBLIC_SITE_URL"
set_kv REDIS_URL "redis://redis:6379"

# 4) Build & start
say "Building image and starting (docker-compose.vps.yml)..."
docker compose -f "$COMPOSE_FILE" up -d --build

# 5) Verify
say "Waiting for health..."
for i in $(seq 1 30); do
  if curl -fsS --max-time 5 http://localhost:3000/api/live >/dev/null 2>&1; then break; fi
  sleep 2
done
echo "--- /api/health ---"
curl -sS --max-time 30 http://localhost:3000/api/health || true
echo
say "Done. App on :3000. Check upstream: curl -s http://localhost:3000/api/health"
echo "Then point your domain at this VPS and set NEXT_PUBLIC_SITE_URL to https://your-domain."
