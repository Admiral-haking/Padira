#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://62.3.41.87}"
HOST="${HOST:-62.3.41.87}"

failures=0
check_http() {
  local path="$1"
  local code
  code="$(curl -LfsS --max-time 20 -o /dev/null -w '%{http_code}' "${BASE_URL}${path}" || true)"
  if [[ "$code" != "200" ]]; then
    printf 'FAIL %-24s HTTP %s\n' "$path" "${code:-request-failed}"
    failures=$((failures + 1))
  else
    printf 'OK   %-24s HTTP 200\n' "$path"
  fi
}

printf 'Production audit: %s\n' "$BASE_URL"
check_http /api/health
check_http /robots.txt
check_http /sitemap-index.xml
check_http /llms.txt

headers="$(curl -fsSIL --max-time 20 "${BASE_URL}/")"
for header in strict-transport-security content-security-policy x-content-type-options x-frame-options referrer-policy; do
  if printf '%s\n' "$headers" | grep -qi "^${header}:"; then
    printf 'OK   header %-18s present\n' "$header"
  else
    printf 'FAIL header %-18s missing\n' "$header"
    failures=$((failures + 1))
  fi
done

if command -v openssl >/dev/null 2>&1; then
  expiry="$(printf '\n' | openssl s_client -servername "$HOST" -connect "${HOST}:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2 || true)"
  if [[ -n "$expiry" ]]; then
    printf 'OK   TLS expiry            %s\n' "$expiry"
  else
    printf 'FAIL TLS expiry            unavailable\n'
    failures=$((failures + 1))
  fi
fi

if (( failures > 0 )); then
  printf 'Audit failed: %d check(s)\n' "$failures" >&2
  exit 1
fi
printf 'Audit passed\n'
