#!/usr/bin/env bash
set -euo pipefail

# Canonical release order for Padira:
# local tracked changes -> GitHub -> Padira server.
# Untracked files are intentionally refused so secrets and runtime artifacts
# cannot silently enter a release commit.

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PADIRA_DIR="$ROOT_DIR"
MESSAGE="${1:-release: sync local changes}"

die() { echo "ERROR: $*" >&2; exit 1; }

commit_and_push() {
  local dir="$1" name="$2"
  echo "==> Preparing $name"
  git -C "$dir" diff --check
  if [ -n "$(git -C "$dir" status --porcelain --untracked-files=all)" ]; then
    local untracked
    untracked="$(git -C "$dir" status --porcelain --untracked-files=all | awk '/^\?\?/{print}')"
    [ -z "$untracked" ] || die "$name has untracked files; add or remove them explicitly before release:\n$untracked"
  fi
  git -C "$dir" add -u
  if ! git -C "$dir" diff --cached --quiet; then
    git -C "$dir" commit -m "$MESSAGE"
  fi
  git -C "$dir" push origin main
  echo "==> $name is on $(git -C "$dir" rev-parse --short HEAD)"
}

commit_and_push "$PADIRA_DIR" "Padira"
echo "==> Deploying Padira first"
(cd "$PADIRA_DIR" && bash scripts/deploy-production.sh push)

echo "==> Verifying Padira"
curl --fail --silent --show-error --max-time 15 "${PADIRA_HEALTH_URL:-http://62.3.41.87/api/health}" >/dev/null
echo "==> Padira release completed"
