# Performance, Reliability and Infrastructure Framework

This is the reusable operating contract for a fast and resilient online store.
It separates lab evidence from real-user evidence and treats conversion paths
(home, category, product, cart and checkout) as the release-critical surface.

## Master Prompt

> Audit and improve this online store as a performance engineer and SRE. Inspect
> the live response headers, HTML, Core Web Vitals, JavaScript and CSS bundles,
> images/fonts, third-party scripts, server timing, database queries, queues,
> cache behavior, health checks, logs, traces, backups, failure modes and cost
> evidence. Preserve the framework and business rules. Establish baselines for
> home, category, product, cart and checkout on mobile and desktop. Separate
> field data (CrUX/RUM) from lab data (Lighthouse/WebPageTest) and synthetic
> uptime. Find Critical/High/Medium/Low issues with measurable evidence, then
> implement durable shared fixes with rollback. Target p75 LCP <= 2.5s, INP <=
> 200ms, CLS <= 0.10 and TTFB <= 800ms. Protect conversion, accessibility,
> cache correctness, inventory/order consistency and security. Never optimize by
> hiding content, serving stale prices/stock, disabling validation, or removing
> observability. Verify cold and warm cache, slow CPU/network, traffic spikes,
> third-party outage, queue backlog, database failure and deployment rollback.

## Targets and Budgets

| Signal | Target | Alert / release gate |
| --- | ---: | --- |
| LCP p75 | <= 2.5s | > 3.0s for 2 consecutive windows |
| INP p75 | <= 200ms | > 300ms |
| CLS p75 | <= 0.10 | > 0.15 |
| TTFB p75 | <= 800ms | > 1.2s |
| Availability | >= 99.9% monthly | 5m burn-rate alert |
| API error rate | < 0.5% | > 1% for 5m |
| Queue age | < 60s normal | > 5m; stop risky bulk work |
| JS first-load budget | document per route | no unexplained >10% increase |

Field data is the release truth for user experience; lab data explains causes.
Use CrUX/RUM for p75 by template/device, Lighthouse for repeatable checks and
WebPageTest for waterfall, filmstrip and edge/network comparisons. Never claim a
CWV improvement from a single local run.

## Prioritized Checklist

### P0: Stability and Measurement

- Expose separate liveness and readiness checks; readiness must fail when the
  app cannot serve traffic safely, while liveness must not restart on a slow
  dependency alone.
- Monitor HTTPS synthetic journeys for home, product, add-to-cart and checkout;
  alert on status, latency, content assertions and TLS expiry.
- Preserve structured request IDs across app, worker, database, marketplace and
  payment logs. Redact tokens, cookies, payment data and customer PII.
- Define RTO <= 60 minutes and RPO <= 15 minutes for orders/inventory first;
  test restore quarterly, not only backup creation.
- Deploy with build verification, health checks, graceful restart, rollback to
  the previous artifact and a post-deploy smoke test.

### P0: Core Web Vitals

- LCP: identify the actual LCP element; prioritize server response, critical
  product/hero image preload, correct responsive image size, font fallback and
  removal of render-blocking third-party code.
- INP: profile long tasks and click handlers; split hydration, defer noncritical
  widgets, virtualize large lists and move expensive work off the main thread.
- CLS: reserve image/media dimensions, avoid late banners/fonts, stabilize cart
  and sticky bars, and never inject content above a user's reading position.
- TTFB: measure DNS/TLS/edge/origin separately; cache public pages safely,
  index database queries, remove N+1 reads and avoid serial server fetches.

### P1: Front End and Delivery

- Keep route-level code splitting; import icons/components directly and inspect
  bundle output after meaningful changes. Set a per-route JS budget in CI.
- Use AVIF/WebP responsive `sizes`, lazy-load below-fold media, preload only the
  true LCP image, and never lazy-load the first viewport's primary product image.
- Subset Persian/Latin fonts, use `font-display: swap`, provide a metrically
  compatible fallback and preload only the actually used above-fold face.
- Defer analytics, chat, push and experimentation until interaction/idle unless
  they are required for the first conversion step. Give every third party an
  owner, purpose, cost and disable switch.
- Cache immutable hashed static assets for one year; use stale-while-revalidate
  only where stale data cannot alter price, stock, order or permissions.

### P1: Back End, Database and Queues

- Record p50/p95/p99 latency and payload bytes for every public API. Trace slow
  routes down to query and external-call spans.
- Eliminate N+1 queries, select only needed fields, paginate bounded lists and
  add indexes from query plans rather than guesswork. Recheck indexes after
  catalog growth.
- Cache public catalog reads by canonical URL and invalidate on product/price/
  inventory changes. Never cache authenticated or order responses publicly.
- Make jobs idempotent, retry with exponential backoff and jitter, cap attempts,
  quarantine poison messages and expose queue depth/age/failure metrics.
- Rate-limit expensive endpoints and bulk work; protect marketplace APIs from
  429 storms with concurrency limits and provider-aware backoff.

### P1: Infrastructure and Resilience

- Separate development, staging and production credentials/databases. Store
  secrets in a secret manager or protected runtime environment, never in git.
- Start with vertical right-sizing and a second app process behind a health-
  checked proxy; move to horizontal scaling when CPU, memory, queue age or p95
  shows sustained saturation.
- Use CDN caching for immutable media and public assets; bypass cache for
  account, cart, checkout, admin, webhooks and dynamic stock/order endpoints.
- Define graceful degradation for analytics/chat/search suggestions and
  marketplace outages so product browsing and checkout remain usable.
- Document one-command rollback, database migration compatibility and an
  incident commander/communications owner.

### P2: Security-Adjacent Performance and Cost

- Terminate TLS close to users, reuse connections, enable HTTP/2/3 where the
  proxy supports it, and keep WAF rules narrow enough not to block verified
  search/AI crawlers or legitimate shoppers.
- Track CPU, memory, disk, MongoDB operations, egress, CDN hit ratio, image
  storage, third-party requests and queue worker cost by environment.
- Right-size after observing p95 utilization; remove unused scripts, images,
  logs and storage only after retention and restore requirements are recorded.
- Set budget alerts and monthly anomaly review; a cheaper cache that serves
  stale inventory is not a valid optimization.

## Audit Template and Severity

```text
PERF-YYYY-NNN
Area: CWV | frontend | backend | database | queue | infra | reliability | cost | observability
Severity: Critical | High | Medium | Low
Route/service/environment:
Evidence: trace, metric window, waterfall, query plan, log, config or invoice
Expected / observed:
Conversion or operational impact:
Fix, owner, rollback:
Verification threshold and date:
Status: open | fixed | verified | accepted-risk
```

Critical means checkout/order loss, unsafe stale inventory, no restore path,
site-wide outage or missing observability. High means a shared route misses a
target, repeated 5xx/429s, queue growth, major long task, or failed health gate.
Medium is localized regression or inefficient query. Low is polish or a small
cost opportunity.

## Scoring Model

Score each category 0-5 with evidence and compute `sum(points / 5 * weight)`:

| Category | Weight |
| --- | ---: |
| CWV and frontend delivery | 25 |
| Backend/API/database | 15 |
| Reliability and availability | 20 |
| Scalability and queue safety | 10 |
| Observability and incident response | 10 |
| Security-adjacent delivery | 5 |
| Cost efficiency | 10 |
| Continuous improvement | 5 |

Any Critical finding caps the score at 49; any unresolved High shared-template
finding caps it at 79. A release is performance-ready at 85+ only when P0
checks pass and the key journeys have a current baseline.

## Exact Tools, Configs and Commands

```bash
# Production health and headers
curl -fsS -o /dev/null -w 'health %{http_code} %{time_starttransfer}s\n' https://example.com/api/health
curl -fsSI https://example.com/ | egrep -i 'cache-control|content-encoding|server-timing|strict-transport|http/'

# Lab checks (install Lighthouse/Playwright in CI)
npx lighthouse https://example.com/product/example --preset=perf --output=json --output-path=./artifacts/lh.json
npx playwright test tests/smoke/checkout.spec.ts --project=mobile

# Load test only in staging or an approved window
k6 run --vus 25 --duration 2m tests/load/catalog.js
```

Example Lighthouse CI gate:

```json
{
  "ci": { "assert": { "assertions": {
    "categories:performance": ["error", {"minScore": 0.85}],
    "largest-contentful-paint": ["error", {"maxNumericValue": 2500}],
    "cumulative-layout-shift": ["error", {"maxNumericValue": 0.1}],
    "total-blocking-time": ["warn", {"maxNumericValue": 300}]
  }}}
}
```

For this Next.js app, keep compression enabled, use AVIF/WebP responsive image
sets, cache hashed `/_next/static` and immutable media, and keep cart/order/API
responses private. Verify cache headers with `curl`; config is not evidence until
the response is measured.

## Roadmap

1. Quick wins: baseline five routes on mobile/desktop, add health/synthetic
   checks, fix LCP image and CLS dimensions, defer third parties, cap payloads,
   and document rollback/restore ownership.
2. Mid-term: add RUM with route/device dimensions, OpenTelemetry traces, query
   plans/index review, queue dashboards, Lighthouse CI and staged k6 tests.
3. Long-term: CDN edge caching, horizontal app workers, replicated database/cache
   where justified by measured load, multi-zone failover and quarterly DR drills.

## Edge Cases and Mistakes

- A fast lab run can hide poor field performance on low-end Persian mobile
  devices; use p75 RUM and segment by device/network.
- A CDN hit can be fast but wrong. Never publicly cache personalized, priced,
  stocked or permissioned responses without a tested invalidation model.
- A health endpoint returning 200 while MongoDB or the queue is unusable is a
  false signal; readiness must represent safe traffic handling.
- Retries without idempotency duplicate orders and marketplace updates. Use an
  idempotency key and provider-aware backoff.
- Increasing workers can increase database contention and rate-limit failures;
  scale the bottleneck, not just the process count.
- Do not delete logs or reduce backups to meet a cost target before proving
  retention, audit and restore requirements.
