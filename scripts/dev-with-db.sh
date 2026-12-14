#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIRECT_MONGO_URI="${DIRECT_MONGO_URI:-mongodb://127.0.0.1:27017/padira-store}"
DIRECT_MONGO_PORT="${DIRECT_MONGO_PORT:-27017}"
# Prefer a reachable local MongoDB for development. Set USE_DIRECT_MONGO=0 to
# force the SSH-tunnel path when the local instance is not the intended database.
USE_DIRECT_MONGO="${USE_DIRECT_MONGO:-1}"
LOCAL_PORT="${DB_TUNNEL_LOCAL_PORT:-27018}"
REMOTE_HOST="${DB_TUNNEL_REMOTE_HOST:-}"
REMOTE_PORT="${DB_TUNNEL_REMOTE_PORT:-}"
REMOTE_USER="${DB_TUNNEL_REMOTE_USER:-}"
REMOTE_DB_HOST="${DB_TUNNEL_REMOTE_DB_HOST:-127.0.0.1}"
REMOTE_DB_PORT="${DB_TUNNEL_REMOTE_DB_PORT:-27017}"

ensure_tunnel() {
  : "${REMOTE_HOST:?Set DB_TUNNEL_REMOTE_HOST for the SSH tunnel}"
  : "${REMOTE_PORT:?Set DB_TUNNEL_REMOTE_PORT for the SSH tunnel}"
  : "${REMOTE_USER:?Set DB_TUNNEL_REMOTE_USER for the SSH tunnel}"

  if ssh -p "$REMOTE_PORT" \
    -o BatchMode=yes \
    -o ConnectTimeout=5 \
    -o ExitOnForwardFailure=yes \
    -L "${LOCAL_PORT}:${REMOTE_DB_HOST}:${REMOTE_DB_PORT}" \
    -fN \
    "${REMOTE_USER}@${REMOTE_HOST}" 2>/dev/null; then
    echo "SSH DB tunnel established on localhost:${LOCAL_PORT}"
    return 0
  fi

  if nc -z 127.0.0.1 "$LOCAL_PORT" >/dev/null 2>&1; then
    echo "Port ${LOCAL_PORT} is already open. Reusing existing local listener."
    return 0
  fi

  echo "Failed to establish SSH DB tunnel to ${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_PORT}" >&2
  echo "Open it manually, then rerun npm run dev:" >&2
  echo "ssh -p ${REMOTE_PORT} -L ${LOCAL_PORT}:${REMOTE_DB_HOST}:${REMOTE_DB_PORT} ${REMOTE_USER}@${REMOTE_HOST}" >&2
  return 1
}

cd "$ROOT_DIR"
if [[ "$USE_DIRECT_MONGO" == "1" ]] && nc -z 127.0.0.1 "$DIRECT_MONGO_PORT" >/dev/null 2>&1; then
  echo "MongoDB is available on localhost:${DIRECT_MONGO_PORT}. Using shared DB directly."
  export MONGO_URI="$DIRECT_MONGO_URI"
else
  ensure_tunnel
  export MONGO_URI="mongodb://127.0.0.1:${LOCAL_PORT}/padira-store?directConnection=true"
fi

export SITE_SETTINGS_KEY="${SITE_SETTINGS_KEY:-ghalb-dovom}"
export NEXT_PUBLIC_SITE_NAME="${NEXT_PUBLIC_SITE_NAME:-پادیرا}"
export STANDALONE_SYNC_WORKER_ENABLED="false"
# Keep local onboarding friction low without weakening production: an ephemeral
# JWT secret is safe for a dev process and is intentionally regenerated on each
# start unless the developer supplies a stable value through the environment.
if [[ "${NODE_ENV:-development}" != "production" ]] && [[ -z "${JWT_SECRET:-}" ]]; then
  JWT_SECRET="$(node -e "const { randomBytes } = require('node:crypto'); console.log(randomBytes(32).toString('hex'))")"
  export JWT_SECRET
  echo "Generated an ephemeral local JWT_SECRET for this development process."
fi
# SMS is intentionally disconnected for the local Padira rollout. Keep the
# temporary fallback limited to this development entrypoint and to the one
# operator phone; production still requires an explicit runtime secret.
if [[ "${NODE_ENV:-development}" != "production" ]]; then
  export PADIRA_DEV_LOGIN_FALLBACK="${PADIRA_DEV_LOGIN_FALLBACK:-true}"
  export PADIRA_DEV_LOGIN_PHONE="${PADIRA_DEV_LOGIN_PHONE:-09354395264}"
  export DEVELOPER_PHONE="${DEVELOPER_PHONE:-$PADIRA_DEV_LOGIN_PHONE}"
  case "${PADIRA_DEV_LOGIN_FALLBACK,,}" in
    1|true|yes|on)
      if [[ -z "${PADIRA_DEV_LOGIN_CODE:-}" ]]; then
        PADIRA_DEV_LOGIN_CODE="$(node -e "const { randomInt } = require('node:crypto'); console.log(String(randomInt(1000, 10000)))")"
        export PADIRA_DEV_LOGIN_CODE
        echo "Padira temporary login code for ${PADIRA_DEV_LOGIN_PHONE}: ${PADIRA_DEV_LOGIN_CODE}"
      fi
      ;;
  esac
fi
# Local dev must NOT run the production sync/SEO cron: it hammers OpenAI (429s)
# and Google, and an aborted upstream socket can destabilize the dev server's
# client rendering. Off by default here; opt back in with DISABLE_BACKGROUND_JOBS=0.
export DISABLE_BACKGROUND_JOBS="${DISABLE_BACKGROUND_JOBS:-1}"
export WATCHPACK_POLLING="${WATCHPACK_POLLING:-true}"
export CHOKIDAR_USEPOLLING="${CHOKIDAR_USEPOLLING:-true}"
export WATCHPACK_POLLING_INTERVAL="${WATCHPACK_POLLING_INTERVAL:-1000}"
# Turbopack (not plain webpack dev): the webpack dev server on this project hits a
# client-reference manifest mismatch — `options.factory` undefined inside an RSC
# <Lazy> — that blanks every route with the 500 boundary while SSR still returns
# 200. Turbopack's module system doesn't suffer that class of bug.
exec next dev --turbopack
