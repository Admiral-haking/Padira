#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUNDLE_FILE="$ROOT_DIR/.padira-demo-seed.cjs"

cd "$ROOT_DIR"
trap 'rm -f "$BUNDLE_FILE"' EXIT

./node_modules/.bin/esbuild scripts/seed-padira-demo-catalog.mts \
  --bundle \
  --platform=node \
  --format=cjs \
  --packages=external \
  --alias:@=./src \
  --outfile="$BUNDLE_FILE"

node "$BUNDLE_FILE" "$@"
