# Workerless execution migration

This is the migration contract for replacing the standalone sync worker. A
webhook is an inbound signal; it cannot replace outbound marketplace writes.
Every outbound operation therefore needs a durable request and an executor
that preserves idempotency, rate limits, retries, and read-back verification.

## Current boundary

- `background_requests` is the site-owned request ledger.
- `marketplace.*.webhook.received` events are journaled in the site outbox.
- `search-index-rebuild`, `stock-from-services`, and `stock-to-services` execute
  through site-owned request routes. Production cron invokes the two stock
  routes; their worker schedules are disabled.
- `seo-light` and `seo-heavy` execute through the existing site SEO route and
  are driven by production cron; their worker schedules are disabled.
- `inventory-risk-sweep` executes through a site-owned request route and is
  driven every minute by production cron; its worker schedule is disabled.
- `tapin-status-sync` executes through a site-owned request route and is driven
  every five minutes by production cron; its worker schedule is disabled.
- `invoice-maintenance` executes through a site-owned request route and is
  driven every two minutes by production cron; its worker schedule is disabled.
- `orders-from-services` executes through `/api/sync/orders-from-services` and
  records the existing multi-market order synchronization in the site ledger;
  its worker schedule is disabled.
- `snapp-variants-sync` has no standalone schedule; variant refresh is owned by
  the site `stock-from-services` executor.
- Other callers still enqueue the standalone worker during migration.
- The worker mirrors `accepted`, `running`, retry, `succeeded`, and `failed`
  into `background_requests`.

## Operations that still require an executor

`orders-digikala-vendor`, `orders-basalaam-vendor`,
`orders-snapp-vendor`, `orders-website`, `snapp-variants-sync`,
`basalaam-bulk-republish`,
`holoo-document-sync`, `accounting-invoice-sync`, `holoo-product-batch`,
`holoo-invoice-bulk`, `abandoned-checkout-sweep`,
`bulk-variant-edit`,
`digikala-transfer-chunk`, and `marketplace-product-create`.

## Removal gate

The PM2 worker may only be stopped after every operation above has a site or
managed executor, a canary has completed with target read-back, retries and
rate limits are observable, and no accepted request depends on `worker_jobs`.
