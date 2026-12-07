#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
MARKER="deploy-repair-${ROOT_DIR//\//_}"
CRON="*/2 * * * * cd '$ROOT_DIR' && DEPLOY_REPAIR_CRON=1 bash '$ROOT_DIR/scripts/repair-production.sh' >> '$ROOT_DIR/.deploy-repair.log' 2>&1"
(crontab -l 2>/dev/null | grep -v "$MARKER" || true; echo "$CRON # $MARKER") | crontab -
echo "Installed bounded production repair watchdog for $ROOT_DIR"
