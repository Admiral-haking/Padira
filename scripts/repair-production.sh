#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_PORT="${APP_PORT:-3000}"
PM2_APPS="${PM2_APPS:-app app-2}"
MAX_RESTARTS="${MAX_RESTARTS:-2}"
cd "$ROOT_DIR"
exec 8>"/tmp/padira-repair.lock"
flock -n 8 || exit 0
if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  set +u
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  set -u
fi
if command -v pm2 >/dev/null 2>&1; then PM2=(pm2); else PM2=(npx --yes pm2); fi
healthy() {
  curl -fsS --max-time 5 "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1 \
    && curl -fsS --max-time 5 http://127.0.0.1:3002/api/health >/dev/null 2>&1 \
    && curl -fsS --max-time 5 http://127.0.0.1:3010/health >/dev/null 2>&1;
}
database_dependency_unavailable() {
  local response
  response="$(curl -sS --max-time 5 "http://127.0.0.1:${APP_PORT}/api/health" || true)"
  [[ "$response" == *'"dependency":"mongodb"'* ]]
}
registered() { for app in $PM2_APPS; do "${PM2[@]}" describe "$app" >/dev/null 2>&1 || return 1; done; }
if healthy && registered; then exit 0; fi
if database_dependency_unavailable; then
  echo "==> MongoDB is unavailable; skipping PM2/deploy recovery until the database is restored" >&2
  exit 2
fi
echo "==> Production unhealthy; attempting bounded PM2 recovery"
if registered; then
  for _ in $(seq 1 "$MAX_RESTARTS"); do
    # shellcheck disable=SC2086
    "${PM2[@]}" restart $PM2_APPS --update-env >/dev/null
    sleep 5
    healthy && exit 0
  done
fi
echo "==> PM2 recovery failed; running the normal deploy pipeline"
bash "$ROOT_DIR/scripts/deploy-production.sh" local
