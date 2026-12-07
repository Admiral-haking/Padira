#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://62.3.41.87}"
PATHS=("/" "/store" "/product/6035070-losion-badan-top-shop-roghan-argan-250ml")
if (($#)); then PATHS=("$@"); fi
failures=0
ok() { printf 'OK   %s\n' "$1"; }
fail() { printf 'FAIL %s\n' "$1" >&2; failures=$((failures + 1)); }

health="$(curl -fsS --max-time 20 -o /dev/null -w '%{http_code}' "${BASE_URL%/}/api/health" || true)"
[[ "$health" == 200 ]] && ok 'health HTTP 200' || fail "health HTTP ${health:-request-failed}"

headers="$(curl -fsS --compressed -D - -o /dev/null --max-time 20 "${BASE_URL%/}/" || true)"
grep -qi '^content-encoding: gzip\|^content-encoding: br\|^content-encoding: zstd' <<<"$headers" \
  && ok 'compressed HTML response' || fail 'HTML response has no compression header'

for path in "${PATHS[@]}"; do
  timing="$(curl -fsSL --max-time 30 -o /dev/null \
    -w 'code=%{http_code} ttfb=%{time_starttransfer}s total=%{time_total}s bytes=%{size_download}' \
    "${BASE_URL%/}$path" || true)"
  if [[ "$timing" == code=200* ]]; then
    ok "$path $timing"
  else
    fail "$path ${timing:-request-failed}"
  fi
done

if (( failures > 0 )); then
  printf 'Performance audit failed: %d check(s)\n' "$failures" >&2
  exit 1
fi
printf 'Performance audit passed\n'
