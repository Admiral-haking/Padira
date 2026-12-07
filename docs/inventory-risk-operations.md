# Inventory Risk Operations

This is the production checklist for preventing oversell and investigating stock drift.

## Admin Surfaces

- `/admin/inventory-risk`: open inventory risks, manual risk sweep, legacy-lock cleanup, links to fix variants, and bulk Bale notification. Risk analysis is warning-only and never changes variant sellability. Rows are selectable and filterable to critical-only; every metric column carries a tooltip glossary. Below `md` the table becomes cards.
- `/admin/inventory-comparison`: site/marketplace comparison, risk filters, guarded sync.
- `/admin/inventory-events/:variantId`: merged stock timeline from marketplace ledger, audit logs, and inventory alerts. Day-grouped rail with per-event before/after quantities, actor and reason, type filters, and cursor paging; raw payloads stay behind a technical expander.
- Dashboard `/admin`: shows a 24-hour operations strip (oversell, per-channel shortfall, sync durations, alert deliveries) and the active inventory risk summary above the main KPI cards, with an inline "اجرای بررسی" that runs the sweep without leaving the page.
- Admin menu: the inventory-risk entry carries a live open-risk badge (red when any row is critical), polled from `countOnly`.
- `/admin/help/inventory`: glossary of the inventory terms (base, reservation, sellable, expected, WMS stock, frozen, shortfall) using the same definitions as the in-page tooltips.

## APIs

- `GET /api/admin/inventory-risk`: current open risk rows. `?countOnly=1` returns just the counts (menu badge). Responses come from a short-lived in-process cache (`INVENTORY_RISK_CACHE_SECONDS`, default 30) that is invalidated by legacy cleanup and manual sweep.
- `POST /api/admin/inventory-risk`: run the risk sweep and notify admins. With `{ variantIds }` it instead sends a Bale report for just those rows.
- `PATCH /api/admin/inventory-risk`: release a legacy local lock for one variant (`variantId`) or many (`variantIds`) with `frozen=false`. New locks are rejected; every call is audit-logged with actor and reason.
- `GET /api/admin/inventory-events/:variantId`: merged event timeline for one variant.
- `GET /api/admin/inventory-sync-payloads/:variantId`: last value pushed to each marketplace row (value sent, site sellable at push time, status, error, success/failure counters).
- `GET /api/holoo/marker-idempotency`: integrity of the Holoo marker table — duplicate erpcodes (two store documents pointing at one Holoo document), markers synced without an erpcode, unresolved conflicts, and permanent skips with no recorded reason.
- `GET /api/admin/marketplace-linkage/drift`: linkage integrity — one barcode claimed by several rows of the same channel/vendor, and rows whose linked site variant carries a different barcode. Rendered on `/admin/marketplace-linkage`.
- `GET /api/admin/operational-metrics?hours=24`: daily oversell events and units, shortfall per marketplace channel, average/max sync duration per job type, and Bale alert deliveries by status. The same figures are exported from `/api/sync/metrics` as `inventory_oversell_*`, `inventory_shortfall_*`, `sync_duration_seconds_*`, and `bale_alerts`.
- `POST /api/invoices/preflight`: validate invoice pricing and current sellable inventory before checkout creates an invoice.
- `POST /api/admin/inventory-comparison`: sync only rows whose site inventory ledger is internally valid.

## Alerts

- External Digikala stock changes send ErrorLog, AuditLog, and Bale admin alert.
- Marketplace oversell shortfalls send ErrorLog and Bale admin alert after the inventory ledger transaction commits.
- Large manual stock changes send ErrorLog and Bale admin alert.
- Recurring risk sweep sends reminder alerts for open over-reservation and site quantity formula mismatches.
- Abandoned-checkout sweep sends ErrorLog and Bale admin alert whenever it releases stock from unpaid invoices.
- The Holoo auto-sweep alerts when the pending document count crosses `HOLOO_BACKLOG_ALERT_THRESHOLD`, and re-alerts whenever the backlog grows further. A backlog while auto-sync is switched off is the expected state and never alerts.
- The Bale daily summary carries today's Holoo counts: synced by kind, skipped, and the most frequent skip reasons.
- A sync job that exhausts its retries checks how many runs of the same type failed consecutively; at `SYNC_FAILURE_ALERT_THRESHOLD` in a row it sends ErrorLog and a Bale admin alert, and re-alerts on every further failure. The same streak is shown as an alert on `/admin/marketplace-health`.

## Environment Controls

- `INVENTORY_ALERT_MIN_ABSOLUTE_DELTA`: absolute stock-change threshold for manual-change alerts. Default: `2`.
- `INVENTORY_ALERT_MIN_RATIO`: relative threshold for manual-change alerts. Default: `0.3`.
- `INVENTORY_STALE_CHANGE_HOURS`: stale marketplace mismatch threshold used by risk scoring. Default: `72`.
- `INVENTORY_RISK_SWEEP_ENABLED=false`: disables recurring inventory risk sweep.
- `INVENTORY_RISK_SWEEP_INTERVAL_MINUTES`: recurring sweep interval. Default: `30`.
- `INVENTORY_RISK_SWEEP_LIMIT`: max rows included in recurring risk sweep. Default: `12`.
- `ABANDONED_CHECKOUT_SWEEP_ENABLED=false`: disables the abandoned-checkout stock release sweep.
- `ABANDONED_CHECKOUT_RELEASE_MINUTES`: age after which an unpaid pending invoice is canceled. Default: `30`.
- `ABANDONED_CHECKOUT_SWEEP_INTERVAL_MINUTES`: how often the release sweep runs. Default: `10`.
- `ABANDONED_CHECKOUT_SWEEP_LIMIT`: max invoices released per sweep. Default: `25`.
- `SYNC_FAILURE_ALERT_ENABLED=false`: disables consecutive sync-failure alerts.
- `SYNC_FAILURE_ALERT_THRESHOLD`: consecutive failures of one job type before alerting. Default: `3`.
- `HOLOO_BACKLOG_ALERT_ENABLED=false`: disables the Holoo backlog alert.
- `HOLOO_BACKLOG_ALERT_THRESHOLD`: pending Holoo documents before alerting. Default: `20`.
- `HOLOO_BACKLOG_ALERT_QUIET_HOURS`: how long the same backlog level stays quiet after an alert. Default: `6`.
- `HOLOO_MAX_SYNC_ATTEMPTS`: consecutive failures after which a document stops taking a batch slot; `0` retries forever. Default: `8`.
- `HOLOO_RETRY_BACKOFF_MINUTES`: base spacing between retries of a failing document, multiplied by its attempt count; `0` disables backoff. Default: `15`.
- `INVENTORY_RISK_CACHE_SECONDS`: TTL of the risk-summary cache; `0` disables it. Default: `30`.

## Invariants

- Oversell is counted from `marketplace_inventory_movements` shortfall rows, never from alert logs: an alert can be deduped, throttled, or fail to send, but a shortfall row is written in the same transaction that applied the sale.

- `inventory.baseQuantity` is physical/base stock.
- `inventory.quantity` is sellable stock derived from base minus reservations.
- Reservations are split by channel: `site`, `digikala`, `snapp`, `basalaam`.
- `inventory.inventoryVersion` increments on central stock/reservation writes.
- `inventory.lastStockChangeReason` records the business source of the last central stock write.
- `inventory.frozen` is legacy metadata only. New risk or order paths never set it; the one-time `npm run inventory:release-legacy-freezes -- --apply` operation clears old flags after a dry run.
- `variant_sync_payloads` holds the last outbound push per variant/service/vendor. It records the value actually handed to the channel API (post reservation and rounding math) alongside the site sellable quantity at that moment, so the comparison drawer can distinguish "the push was rejected" from "the channel changed the number after a successful push".
- Manual base-stock edits from the variant editor and bulk editor must include a stock-change reason.
- The Holoo sync is idempotent because one document maps to exactly one marker holding exactly one erpcode. `GET /api/holoo/marker-idempotency` is what checks that invariant still holds.
- A failing Holoo document is deferred by the retry policy, never marked synced: after `HOLOO_MAX_SYNC_ATTEMPTS` consecutive failures it stops taking a batch slot (so it cannot starve newer documents — the "0 of 25" symptom) and the invoices tab labels it "نیازمند بررسی دستی". It stays pending until a human resolves it.
- A failed Holoo send writes a note under a separate `sync-error:` id namespace, never onto the document's real marker — the sweep treats any `invoice:` / `return:` / `tracker:` marker as "already done", so recording a failure there would silently stop the retry. The note is cleared on the next successful send and shown next to the pending row in the Holoo invoices tab.
- When one barcode resolves to several rows of the same channel, the stock push refuses to guess and skips that variant entirely. That silent skip is reported on `/admin/marketplace-linkage`; until the duplicate is resolved, the variant's stock never reaches that channel.
- Storefront checkout runs a preflight before payment creation and still performs the final atomic inventory deduction; preflight is a user-facing early warning, not the final lock.
- Invoice creation deducts base stock immediately, so a `pending` invoice is the payment-time hold. The abandoned-checkout sweep is what gives that hold a TTL: unpaid pending invoices older than `ABANDONED_CHECKOUT_RELEASE_MINUTES` are canceled, which restores stock and releases the offer. Invoices with a `verified`/`paid` transaction are never auto-canceled.
- The cart caps each line at the live sellable quantity returned by `getVariantAvailability`, and preflight failures name the item and the exact buyable quantity.

## Runbook

1. Open `/admin` and check the inventory risk alert.
2. Open `/admin/inventory-risk` for open critical rows.
3. Use `تاریخچه` to inspect ledger/audit/alert events.
4. Correct base stock or reservations from the owning system: catalog editor for unmanaged stock, WMS for WMS-managed stock, marketplace sync for channel drift. Always record the business reason when editing base stock.
5. Return to `/admin/inventory-comparison` and reconcile only rows with a valid site ledger.
6. Use `POST /api/admin/inventory-risk` or the admin button to re-run the sweep and notify admins if risk remains.
