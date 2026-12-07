# Master Site Operations Audit

This is the reusable audit contract for the store domain, its production server,
marketplaces, content, SEO, integrations and operations. Every finding must have
an owner, evidence, severity, due date and verification result.

## Reusable Master Prompt

> Audit this website and domain as a production ecommerce system. Inspect current
> source code, deployed configuration, DNS/TLS, server and process state, database
> indexes, logs, analytics, public pages, marketplace mappings, API contracts,
> backups and security controls. Use evidence from commands, HTTP responses,
> provider dashboards and read-back data; do not infer success from HTTP 200 alone.
> Classify each finding as Critical, High, Medium or Low, explain impact and root
> cause, propose the smallest durable fix, identify owner and verification command,
> then implement safe fixes with tests and an auditable deployment. Never print
> secrets. Preserve site data and require explicit approval for destructive or
> bulk marketplace actions.

## Severity and Score

| Level | Meaning | Response |
|---|---|---|
| Critical | Data loss, credential exposure, payment/order corruption, oversell, or domain outage | Stop risky automation; mitigate immediately |
| High | Production workflow fails, stale marketplace stock/price, broken checkout, indexing loss | Fix before unrelated feature work |
| Medium | Degraded reliability, performance, accessibility, analytics or operator visibility | Schedule in the next sprint |
| Low | Documentation, polish or non-blocking optimization | Backlog and batch |

Score each domain from 0 to 5: `0` absent, `1` unknown, `2` partial, `3` working,
`4` monitored, `5` verified and tested. Overall score is the weighted average:

`availability 15% + security 15% + commerce 15% + integrations 15% + SEO 10% +
performance 10% + operations 10% + UX/accessibility 5% + analytics/AI 5%`.

Any open Critical finding caps the score at 49/100. Any open High finding caps it
at 79/100. A score is valid only with evidence less than 30 days old.

## Priority Checklist

### P0: Availability, security and data safety

- Confirm canonical HTTPS host, redirects, HSTS, certificate expiry and DNS A/AAAA/CNAME records.
- Inventory production, staging, preview, PM2 processes, ports, firewall and environment variables.
- Verify secret rotation, least-privilege admin permissions, session expiry, CSRF protection, rate limits and audit logs.
- Verify automated MongoDB backups, off-server copy, restore drill and retention policy.
- Verify payment, order, refund and inventory operations are idempotent and transactional.
- Verify marketplace stock uses `baseQuantity - valid reservations`, durable jobs, retry limits and destination read-back.
- Confirm duplicate barcode/SKU detection is vendor-scoped and blocks unsafe auto-remapping.

### P1: Commerce and integrations

- Audit products, variants, attributes, images, seller codes and marketplace linkage by vendor.
- For every push record request, response, target ID, operation state, retry and read-back separately.
- Treat HTTP 200 as transport success only; require semantic success and read-back where supported.
- Test order webhook deduplication, reservation hold/release, cancellation, return and invoice sync.
- Check Digikala, Snapp, Basalam, Hلو, payment and shipping rate limits, timeouts and contract versions.
- Verify queue ordering, backoff, dead-letter handling, partial success and replay safety.

### P1: SEO and AI visibility

- Check robots, sitemap index, canonical URLs, redirects, 404/410, hreflang and crawlable pagination.
- Validate Product, Offer, Breadcrumb, Organization and LocalBusiness JSON-LD against rendered pages.
- Test 3–5 product/category pages as a crawler with JavaScript disabled and enabled.
- Verify `llms.txt`, semantic headings, product facts, source attribution and feed/API freshness.
- Review GSC coverage, sitemap errors, index bloat, orphan pages, duplicate/thin content and internal links.

### P2: Performance, UX and accessibility

- Measure LCP, INP, CLS, TTFB on mobile and desktop for home, category, PDP, cart and checkout.
- Inspect image dimensions, responsive formats, font loading, caching, bundle splitting and slow Mongo queries.
- Test RTL layout, keyboard navigation, focus order, contrast, labels, errors, loading and empty states.
- Test responsive breakpoints and marketplace/admin tables without overlap or horizontal data loss.

### P2: Analytics and governance

- Verify GA4/GSC/Bing/Yandex ownership, consent, purchase/refund events and server-side error correlation.
- Define dashboards for uptime, checkout conversion, stock drift, failed jobs, read-back mismatch, 429/5xx and SEO coverage.
- Assign owners, change reasons, approvals, rollback steps and deployment evidence for every production change.

## Audit Record Template

```text
ID: OPS-YYYY-NNN
Area: infrastructure | security | commerce | marketplace | SEO | performance | UX | analytics
Severity: Critical | High | Medium | Low
Finding:
Evidence: command, URL, log/event id, screenshot or provider record
Impact:
Root cause:
Owner:
Fix:
Verification command/result:
Detected at:
Due date:
Status: open | mitigated | fixed | verified | accepted-risk
```

## Evidence Commands

```bash
# service health and process state
curl -fsS -w '\n%{http_code}\n' http://62.3.41.87/api/health
ssh -p 8095 javad@178.131.175.222 'pm2 jlist'

# public crawlability
curl -fsS http://62.3.41.87/robots.txt
curl -fsS http://62.3.41.87/sitemap.xml
curl -fsS http://62.3.41.87/llms.txt

# repository quality
npm run check
npx eslint .
npx tsc --noEmit --pretty false --incremental false
```

Never include cookies, bearer tokens, database URLs, private keys or webhook
signatures in tickets, logs, screenshots or assistant context.

## Roadmap

1. **Now:** availability, credential review, backups/restore, inventory ledger,
   marketplace linkage, queue failures and payment/order correctness.
2. **Next:** semantic marketplace read-back dashboards, dead-letter replay, GSC
   coverage, structured data validation, Core Web Vitals and accessibility fixes.
3. **Automate:** nightly DNS/TLS/robots/sitemap checks; hourly health and queue
   alerts; per-push request/response/read-back correlation; weekly dependency and
   index review; monthly restore drill.
4. **Release gate:** tests, build, migration review, staging smoke test, deploy,
   health check, PM2 status, rollback reference and post-deploy marketplace canary.

## Common Failure Modes

- HTTP success mistaken for marketplace success: validate body, target and read-back.
- Raw stock pushed instead of sellable stock: calculate from the inventory ledger.
- One failed variant aborting a batch: use ordered durable jobs and per-item results.
- Duplicate SKU auto-remapped: block and require deliberate linkage repair.
- Cache treated as truth: distinguish site ledger, marketplace cache and observed read-back.
- Secrets copied into logs or AI context: redact at ingestion and before display.
- A green build mistaken for production health: verify deployed process, endpoint and key workflow.
