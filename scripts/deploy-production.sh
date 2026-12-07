#!/usr/bin/env bash
set -euo pipefail

DEPLOY_LOCK_FILE="${DEPLOY_LOCK_FILE:-/tmp/padira-deploy.lock}"
exec 9>"$DEPLOY_LOCK_FILE"
if ! flock -n 9; then
  echo "==> Another deployment is already running; skipping concurrent run"
  exit 0
fi

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-local}"
DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_PORT="${DEPLOY_PORT:-}"
DEPLOY_USER="${DEPLOY_USER:-}"
DEPLOY_PATH="${DEPLOY_PATH:-$HOME/padira}"
DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"
# Padira owns app/3000 and app-2/3002 on this host. The sync worker is
# intentionally not part of this deployment.
PM2_APPS="${PM2_APPS:-app app-2}"
APP_PORT="${APP_PORT:-3000}"
RESET_PM2_ENV="${RESET_PM2_ENV:-true}"
VOICE_GATEWAY_ENV_FILE="${VOICE_GATEWAY_ENV_FILE:-$HOME/.config/padira-runtime-secrets/voice-gateway.env}"

require_remote_settings() {
  : "${DEPLOY_HOST:?Set DEPLOY_HOST to the target host}"
  : "${DEPLOY_PORT:?Set DEPLOY_PORT to the target SSH port}"
  : "${DEPLOY_USER:?Set DEPLOY_USER to the target SSH user}"
}

if [ "$MODE" = "remote-background" ]; then
  require_remote_settings
  echo "==> Preparing background deploy of ${DEPLOY_BRANCH} on ${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PORT}"
  # Sync the source while this command is attached, then detach only the
  # expensive install/build/restart phase. The remote launcher owns a separate
  # lock so two background deploy requests cannot race while claiming a PID.
  ssh -T -p "$DEPLOY_PORT" "${DEPLOY_USER}@${DEPLOY_HOST}" \
    DEPLOY_PATH="$DEPLOY_PATH" DEPLOY_BRANCH="$DEPLOY_BRANCH" 'bash -s' <<'REMOTE_BACKGROUND'
set -euo pipefail

cd "$DEPLOY_PATH"
log_dir="${DEPLOY_LOG_DIR:-$HOME/.cache/padira-deploy}"
mkdir -p "$log_dir"
exec 8>"$log_dir/remote-background.lock"
if ! flock -n 8; then
  echo "==> Another background deploy is already claiming this checkout"
  exit 0
fi

pid_file="$log_dir/padira-deploy.pid"
last_log_file="$log_dir/padira-deploy.latest"
if [ -s "$pid_file" ]; then
  existing_pid="$(cat "$pid_file")"
  if kill -0 "$existing_pid" 2>/dev/null; then
    existing_log=""
    [ -s "$last_log_file" ] && existing_log="$(cat "$last_log_file")"
    echo "==> Background deploy already running (pid=$existing_pid)"
    [ -n "$existing_log" ] && echo "DEPLOY_LOG=$existing_log"
    exit 0
  fi
  rm -f -- "$pid_file"
fi

git fetch --all --prune
git checkout "$DEPLOY_BRANCH"
if git merge-base --is-ancestor HEAD "origin/$DEPLOY_BRANCH"; then
  git merge --ff-only "origin/$DEPLOY_BRANCH"
else
  echo '==> Remote checkout has local deployment commits; merging origin without discarding them'
  git merge --no-edit "origin/$DEPLOY_BRANCH"
fi

stamp="$(date +%Y%m%d-%H%M%S)"
log_file="$log_dir/padira-deploy-$stamp.log"
printf '%s\n' "$log_file" >"$last_log_file"
nohup env DEPLOY_LOG_DIR="$log_dir" bash scripts/deploy-production.sh local \
  >"$log_file" 2>&1 < /dev/null &
deploy_pid="$!"
printf '%s\n' "$deploy_pid" >"$pid_file"
printf 'DEPLOY_PID=%s\nDEPLOY_LOG=%s\nDEPLOY_PID_FILE=%s\n' \
  "$deploy_pid" "$log_file" "$pid_file"
REMOTE_BACKGROUND
  exit 0
fi

if [ "$MODE" = "remote-status" ]; then
  require_remote_settings
  ssh -T -p "$DEPLOY_PORT" "${DEPLOY_USER}@${DEPLOY_HOST}" 'bash -s' <<'REMOTE_STATUS'
set -euo pipefail
log_dir="${DEPLOY_LOG_DIR:-$HOME/.cache/padira-deploy}"
pid_file="$log_dir/padira-deploy.pid"
last_log_file="$log_dir/padira-deploy.latest"
if [ -s "$pid_file" ] && kill -0 "$(cat "$pid_file")" 2>/dev/null; then
  echo "DEPLOY_STATE=running"
  echo "DEPLOY_PID=$(cat "$pid_file")"
else
  echo "DEPLOY_STATE=stopped"
fi
if [ -s "$last_log_file" ]; then
  log_file="$(cat "$last_log_file")"
  echo "DEPLOY_LOG=$log_file"
  if [ -f "$log_file" ]; then
    echo '--- recent deploy log ---'
    tail -n 80 "$log_file"
  fi
fi
REMOTE_STATUS
  exit 0
fi

if [ "$MODE" = "remote" ]; then
  require_remote_settings
  echo "==> Deploying ${DEPLOY_BRANCH} to ${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PORT}"
  # Do not keep an interactive stdin/stdout channel attached to PM2's daemon.
  # The remote build can finish and restart successfully while SSH otherwise
  # remains open waiting for inherited descriptors.
  ssh -T -n -p "$DEPLOY_PORT" "${DEPLOY_USER}@${DEPLOY_HOST}" \
    "set -euo pipefail; \
    cd '$DEPLOY_PATH'; \
    git fetch --all --prune; \
    git checkout '$DEPLOY_BRANCH'; \
    if git merge-base --is-ancestor HEAD 'origin/$DEPLOY_BRANCH'; then \
      git merge --ff-only 'origin/$DEPLOY_BRANCH'; \
    else \
      echo '==> Remote checkout has local deployment commits; merging origin without discarding them'; \
      git merge --no-edit 'origin/$DEPLOY_BRANCH'; \
    fi; \
    bash scripts/deploy-production.sh local"
  exit 0
fi

# Ship the local working tree straight to the server instead of having the server
# pull from GitHub. Useful when the host cannot reach GitHub reliably, or when you
# need to deploy exactly what is checked out here rather than what is on a branch.
#
# Deliberately NOT `rsync --delete`: the deploy path also holds server-owned
# data. A Git-tracked manifest below archives only source files removed from Git.
if [ "$MODE" = "push" ]; then
  require_remote_settings
  echo "==> Pushing local working tree to ${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PORT}${DEPLOY_PATH}"
  cd "$ROOT_DIR"
  tracked_manifest="$(mktemp)"
  trap 'rm -f "$tracked_manifest"' EXIT
  git ls-files >"$tracked_manifest"
  # `.claude/` is local agent state and holds git worktrees, so leaving it in
  # ships thousands of files from unrelated branches into the deploy path.
  rsync -az --human-readable \
    --exclude '.git' \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude '.next.incomplete*' \
    --exclude '.env' \
    --exclude '.env.*' \
    --exclude '*.log' \
    --exclude '.turbo/' \
    --exclude 'tsconfig.tsbuildinfo' \
    --exclude '.claude/' \
    --exclude '.vscode/' \
    --exclude 'coverage/' \
    -e "ssh -p ${DEPLOY_PORT}" \
    ./ "${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PATH}/"

  rsync -az -e "ssh -p ${DEPLOY_PORT}" "$tracked_manifest" \
    "${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PATH}/.deploy-tracked-files.next"
  ssh -p "$DEPLOY_PORT" "${DEPLOY_USER}@${DEPLOY_HOST}" DEPLOY_PATH="$DEPLOY_PATH" 'bash -s' <<'REMOTE_CLEANUP'
set -euo pipefail
cd "$DEPLOY_PATH"
if [ -f .deploy-tracked-files ]; then
  backup="${DEPLOY_BACKUP_ROOT:-$HOME/backups/deploy-stale}/$(date +%Y%m%d-%H%M%S)$(printf '%s' "$DEPLOY_PATH" | tr / _)"
  while IFS= read -r relative; do
    [ -n "$relative" ] || continue
    case "$relative" in /*|../*|*/../*) echo "unsafe stale path: $relative" >&2; exit 1;; esac
    if [ -f "$relative" ] || [ -L "$relative" ]; then
      mkdir -p "$backup/$(dirname "$relative")"
      mv "$relative" "$backup/$relative"
      echo "==> Archived stale tracked file: $relative"
    fi
  done < <(comm -23 <(sort .deploy-tracked-files) <(sort .deploy-tracked-files.next))
fi
mv .deploy-tracked-files.next .deploy-tracked-files
REMOTE_CLEANUP

  echo "==> Building and restarting on the server"
  ssh -p "$DEPLOY_PORT" "${DEPLOY_USER}@${DEPLOY_HOST}" \
    "set -euo pipefail; cd '$DEPLOY_PATH'; bash scripts/deploy-production.sh local"
  exit 0
fi

cd "$ROOT_DIR"

# The gateway is a separately built Node service in this repository. Only add
# it to the owned PM2 set when its server-side secret file exists; a missing
# secret file must leave the web deploy usable instead of creating a crash loop.
if [ -f "voice-gateway/package.json" ] && [ -s "$VOICE_GATEWAY_ENV_FILE" ]; then
  PM2_APPS="$PM2_APPS voice-gateway"
  echo "==> Voice gateway deployment is enabled"
fi

# Give every production build a stable, unique namespace for RSC and Server
# Action payloads. Without this, non-Vercel hosts fall back to the same
# `local-development` deployment id forever and stale browser actions can be
# sent to a newer build.
export GIT_COMMIT_SHA="${GIT_COMMIT_SHA:-$(git rev-parse HEAD)}"

# The remote half of this script runs over a non-interactive SSH session, which
# never sources ~/.bashrc — so an nvm-managed node/npm/pm2 is not on PATH and the
# deploy dies with "npm: command not found" AFTER the git pull has already landed.
# Load nvm (or a common system install) before anything needs node.
ensure_node_on_path() {
  local nvm_dir="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$nvm_dir/nvm.sh" ]; then
    # nvm.sh trips over `set -u`, so relax it just for the source.
    set +u
    # shellcheck disable=SC1091
    . "$nvm_dir/nvm.sh"
    set -u
    if command -v nvm >/dev/null 2>&1 && nvm use 22 >/dev/null 2>&1; then
      command -v npm >/dev/null 2>&1 && return 0
    fi
  fi

  local candidate
  for candidate in "$nvm_dir"/versions/node/*/bin /usr/local/bin /usr/bin /snap/bin; do
    if [ -x "$candidate/npm" ]; then
      PATH="$candidate:$PATH"
      export PATH
      command -v npm >/dev/null 2>&1 && return 0
    fi
  done

  echo "ERROR: npm was not found on the deploy host." >&2
  echo "       Set NVM_DIR, or add node to PATH for non-interactive shells." >&2
  return 1
}

ensure_node_on_path
echo "==> Using node $(node --version 2>/dev/null || echo '?') / npm $(npm --version 2>/dev/null || echo '?')"

# PM2 is often installed globally under a different nvm version than the
# default Node selected by a non-interactive SSH session. Resolve it before we
# stop the running processes, otherwise a successful build can leave them down.
ensure_pm2_on_path() {
  command -v pm2 >/dev/null 2>&1 && return 0

  local nvm_dir="${NVM_DIR:-$HOME/.nvm}"
  local candidate
  for candidate in "$nvm_dir"/versions/node/*/bin /usr/local/bin /usr/bin /snap/bin; do
    if [ -x "$candidate/pm2" ] && [ -x "$candidate/node" ]; then
      PATH="$candidate:$PATH"
      export PATH
      command -v pm2 >/dev/null 2>&1 && return 0
    fi
  done

  return 1
}

if ensure_pm2_on_path; then
  PM2=(pm2)
  echo "==> Using pm2 $(pm2 --version 2>/dev/null || echo '?')"
else
  PM2=(npx --yes pm2)
  echo "==> PM2 global binary not found; using npx fallback"
fi

# A production Next build can briefly need several gigabytes. Stop only the
# app instances owned by this checkout while compiling, and always restore them
# if npm/build exits early. No other storefront process is touched.
BUILD_PM2_STOPPED=0
restart_apps_after_build_failure() {
  if [ "$BUILD_PM2_STOPPED" = "1" ]; then
    "${PM2[@]}" restart $PM2_APPS --update-env >/dev/null 2>&1 || true
  fi
}
if [ "${STOP_PM2_DURING_BUILD:-true}" = "true" ]; then
  if "${PM2[@]}" stop $PM2_APPS >/dev/null 2>&1; then
    BUILD_PM2_STOPPED=1
    trap restart_apps_after_build_failure EXIT
    echo "==> Stopped $PM2_APPS during build to avoid memory pressure"
  fi
fi

echo "==> Installing dependencies from lockfile"
# The production process may export NODE_ENV=production, but the Next build
# still needs TypeScript and other devDependencies to compile the source.
npm ci --include=dev --no-audit --no-fund

if [[ " $PM2_APPS " == *" voice-gateway "* ]]; then
  echo "==> Installing voice-gateway dependencies from lockfile"
  npm --prefix voice-gateway ci --include=dev --no-audit --no-fund
  echo "==> Building voice-gateway"
  npm --prefix voice-gateway run build
  if [ ! -s "voice-gateway/dist/src/server.js" ]; then
    echo "ERROR: voice-gateway build did not create dist/src/server.js" >&2
    exit 1
  fi
fi

echo "==> Installing production build"
# Build in isolation so an OOM never removes the last known-good artifact.
rm -rf .next.incoming
# Keep the production database and already-running PM2 processes responsive
# while Next compiles. The override remains available for larger hosts.
# Next's lint/type-check worker needs more than the default V8 heap on this
# catalog-sized build. Keep the override configurable, but make remote deploys
# deterministic instead of relying on an SSH session to inherit local env.
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=${DEPLOY_NODE_MAX_OLD_SPACE_SIZE:-8192}}"
# Next's build worker count is intentionally explicit: use all available host
# parallelism by default, while allowing a constrained host to opt down without
# changing tracked config or production credentials.
if [ -z "${NEXT_BUILD_CPUS:-}" ]; then
  NEXT_BUILD_CPUS="$(nproc --all 2>/dev/null || getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)"
fi
if ! [[ "$NEXT_BUILD_CPUS" =~ ^[1-9][0-9]*$ ]]; then
  echo "ERROR: NEXT_BUILD_CPUS must be a positive integer; got '$NEXT_BUILD_CPUS'" >&2
  exit 1
fi
export NEXT_BUILD_CPUS
echo "==> Next build workers: ${NEXT_BUILD_CPUS} (all detected CPUs unless explicitly overridden)"
NEXT_BUILD_DIR=.next.incoming npm run build

if [ ! -s ".next.incoming/BUILD_ID" ] || [ ! -s ".next.incoming/server/app-paths-manifest.json" ]; then
  echo "ERROR: Next production manifest was not created; preserving current build." >&2
  rm -rf .next.incoming
  exit 1
fi

previous_build=""
if [ -d .next ]; then
  previous_build=".next.previous.$(date +%Y%m%d%H%M%S)"
  mv .next "$previous_build"
fi
mv .next.incoming .next

echo "==> Restarting PM2 processes"
# PM2 was resolved before the build so the failure trap and the restart use the
# same executable even when the build changes the process environment.
# `restart` fails when a process does not exist yet (first deploy), so start from
# the ecosystem file when ANY of the expected processes is missing. $PM2_APPS is
# intentionally unquoted here — it is a space-separated list of process names.
pm2_apps_registered() {
  local app
  for app in $PM2_APPS; do
    "${PM2[@]}" describe "$app" >/dev/null 2>&1 || return 1
  done
  return 0
}

if pm2_apps_registered; then
  # `restart --update-env` preserves variables captured by the old PM2 daemon.
  # That made a stale JWT_TTL_SECONDS override win over --env-file and issued
  # sessions that expired after a few seconds. Delete only this checkout's
  # processes, then start them fresh so Node loads the runtime env file.
  if [ "$RESET_PM2_ENV" = "true" ]; then
    # shellcheck disable=SC2086
    "${PM2[@]}" delete $PM2_APPS >/dev/null
    "${PM2[@]}" start ecosystem.config.js --only "$(printf '%s,' $PM2_APPS | sed 's/,$//')"
  # shellcheck disable=SC2086
  elif ! "${PM2[@]}" restart $PM2_APPS --update-env; then
    echo "==> PM2 restart did not find the registered process; starting the owned apps from ecosystem.config.js"
    "${PM2[@]}" start ecosystem.config.js --only "$(printf '%s,' $PM2_APPS | sed 's/,$//')" --update-env
  fi
else
  echo "==> '$PM2_APPS' not fully registered yet; starting from ecosystem.config.js"
  "${PM2[@]}" start ecosystem.config.js
fi
BUILD_PM2_STOPPED=0
trap - EXIT

# Readiness probe. Deliberately /api/health and NOT /api/sync/metrics: metrics
# answers 401 when METRICS_TOKEN is set and 503 when it is not, so `curl -f`
# there fails on a perfectly healthy server and the deploy times out.
wait_for_port() {
  local name="$1"
  local port="$2"
  local attempts=30
  local probe_path="/api/health"
  if [ "$name" = "voice-gateway" ]; then
    probe_path="/healthz"
  fi

  echo "==> Waiting for $name on port $port"
  for _ in $(seq 1 "$attempts"); do
    if curl -fsS "http://127.0.0.1:$port$probe_path" >/dev/null 2>&1; then
      echo "==> $name is ready"
      return 0
    fi
    sleep 1
  done

  echo "ERROR: $name did not become ready on port $port" >&2
  return 1
}

rollback_build() {
  if [ -n "$previous_build" ] && [ -d "$previous_build" ]; then
    rm -rf .next.failed
    mv .next .next.failed
    mv "$previous_build" .next
    echo "ERROR: restored previous Next build after readiness failure" >&2
  fi
}
trap rollback_build ERR

for app in $PM2_APPS; do
  case "$app" in
    app-2) wait_for_port "$app" "3002" ;;
    voice-gateway) wait_for_port "$app" "8787" ;;
    *) wait_for_port "$app" "$APP_PORT" ;;
  esac
done

echo "==> PM2 status"
"${PM2[@]}" status
trap - ERR

# The new build has passed readiness, so the previous artifact is no longer
# needed for rollback. Keeping it indefinitely filled the host with multi-GB
# `.next.previous.*` directories after every deployment.
if [ -n "$previous_build" ] && [ -d "$previous_build" ]; then
  rm -rf -- "$previous_build"
  echo "==> Removed previous Next build after successful readiness check"
fi

# Keep only the build currently serving traffic. Failed/interrupted attempts are
# safe to remove now because the new build passed its readiness probe; never run
# this cleanup before that point or rollback would be impossible.
rm -rf -- .next.failed .next.incomplete*
echo "==> Removed stale Next build artifacts"

# Keep only the build currently serving traffic. Failed/interrupted attempts are
# safe to remove now because the new build passed its readiness probe; never run
# this cleanup before that point or rollback would be impossible.
rm -rf -- .next.failed .next.incomplete*
echo "==> Removed stale Next build artifacts"
