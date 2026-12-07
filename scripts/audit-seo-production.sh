#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://62.3.41.87}"
SAMPLE_PATHS=("/" "/store")
if (($#)); then SAMPLE_PATHS=("$@"); fi

failures=0
fail() { printf 'FAIL %s\n' "$1" >&2; failures=$((failures + 1)); }
ok() { printf 'OK   %s\n' "$1"; }
fetch() { curl -fsSL --max-time 20 "${BASE_URL%/}$1"; }
status() { curl -sS -L --max-time 20 -o /dev/null -w '%{http_code}' "${BASE_URL%/}$1"; }

for path in /robots.txt /sitemap-index.xml /llms.txt; do
  if [[ "$(status "$path")" == 200 ]]; then ok "$path HTTP 200"; else fail "$path is not HTTP 200"; fi
done

robots="$(fetch /robots.txt)"
if grep -Eq '^Sitemap: https://[^[:space:]]+/sitemap-index\.xml$' <<<"$robots"; then
  ok 'robots advertises HTTPS sitemap index'
else
  fail 'robots does not advertise an HTTPS sitemap index'
fi

sitemap="$(fetch /sitemap-index.xml)"
if grep -q '<loc>https://' <<<"$sitemap"; then ok 'sitemap index contains absolute HTTPS URLs'; else fail 'sitemap index has no HTTPS locations'; fi
if grep -Eq '(/admin/|/api/|\?[^<]*(sort|q|scope|attributes)=[^<]*)' <<<"$sitemap"; then
  fail 'sitemap contains private or faceted URLs'
else
  ok 'sitemap has no obvious private/faceted URLs'
fi

llms="$(fetch /llms.txt)"
if grep -Eqi 'product|store|category|canonical' <<<"$llms"; then ok 'llms.txt contains source guidance'; else fail 'llms.txt is missing source guidance'; fi

for path in "${SAMPLE_PATHS[@]}"; do
  html="$(fetch "$path")"
  title_count="$(grep -Eoi '<title([[:space:]>])' <<<"$html" | wc -l | tr -d ' ')"
  h1_count="$(grep -Eoi '<h1([[:space:]>])' <<<"$html" | wc -l | tr -d ' ')"
  canonical_count="$(grep -Eoi 'rel=[^>]+canonical' <<<"$html" | wc -l | tr -d ' ')"
  jsonld_count="$(grep -Eoi 'application/ld\+json' <<<"$html" | wc -l | tr -d ' ')"
  [[ "$title_count" == 1 ]] && ok "$path has one title" || fail "$path title count=$title_count"
  [[ "$h1_count" == 1 ]] && ok "$path has one H1" || fail "$path H1 count=$h1_count"
  [[ "$canonical_count" == 1 ]] && ok "$path has one canonical" || fail "$path canonical count=$canonical_count"
  (( jsonld_count > 0 )) && ok "$path has JSON-LD" || fail "$path has no JSON-LD"
done

if (( failures > 0 )); then
  printf 'SEO audit failed: %d check(s)\n' "$failures" >&2
  exit 1
fi
printf 'SEO audit passed\n'
