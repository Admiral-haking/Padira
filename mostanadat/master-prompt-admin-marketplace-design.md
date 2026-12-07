# Master Prompt: Premium Multi-Marketplace Store Admin

Use the following prompt for any online store that manages products, variants, inventory, prices, discounts, and marketplace listings.

## Reusable Master Prompt

```text
You are a senior product designer, art director, front-end engineer, and
e-commerce systems architect. Redesign and implement a premium, calm, fast,
accessible admin panel for a multi-marketplace online store.

The system must support independent sites, seller groups, marketplaces, and
variant-level overrides. Treat each marketplace account as an independent
destination. Never silently copy a price, discount, stock value, seller code,
or status from one destination to another.

Before editing, inspect the existing code, persisted settings, API contracts,
queue handlers, database models, logs, tests, and production-safe deployment
workflow. Preserve working behavior and user changes. Report assumptions.

Build one coherent experience for:
1. single-variant editing;
2. multi-variant editing;
3. multi-page and filtered selection;
4. one marketplace, several marketplaces, or all marketplaces;
5. independent seller groups, including Saraye Hamid;
6. price, sale price, discount, stock, status, attributes, SKU, seller code,
   barcode, shipping, tax, category, and tags.

Every bulk action must follow this state machine:
select -> scope -> action -> validate -> preview -> explicit confirmation ->
queued job -> progress -> per-row/per-destination report -> read-back
confirmation -> undo window.

The UI must be Persian-first where applicable, RTL-correct, keyboard accessible,
responsive, dense enough for operations, and visually premium without decorative
noise. Use stable variant IDs rather than array indexes. Use server-side filtering
and pagination. Use chunked idempotent jobs for large operations. Never report
success until the destination response and read-back satisfy the contract.

For every implementation decision provide:
- the user problem it solves;
- the correctness and safety guarantee;
- the performance impact;
- the accessibility impact;
- the test and runtime evidence required.

Deliver:
- an implementation plan and severity-ranked checklist;
- exact component names, props, state, routes, schemas, and data flow;
- design tokens and responsive layout rules;
- selection, scope, numeric, validation, conflict, stale-data, audit, queue,
  retry, read-back, and undo contracts;
- unit, integration, end-to-end, accessibility, load, and regression tests;
- a visual audit report and a phased rollout plan.
Ask only essential questions when a missing business rule makes a safe change
impossible. Otherwise make conservative assumptions and document them.
```

## Severity Checklist

### Critical

- Stable `variantId` selection; no index-based keys.
- Selection persists across pagination and filters; current-page, filtered, and all-result modes are explicit.
- Preview is read-only and uses the exact apply payload.
- Stale-version conflict blocks silent overwrite.
- Marketplace/group scope is explicit and isolated.
- Negative prices, invalid discounts, invalid stock, duplicate SKU/seller code are blocked.
- Large edits run as durable, idempotent, chunked jobs.
- Each destination returns its own `queued`, `pending_confirmation`, `confirmed`, `failed`, or `skipped` state.
- Read-back is required before success.
- Audit stores actor, scope, before, after, reason, destination, request ID, and raw response.
- Production build, accessibility checks, and regression tests pass in both sites.

### High

- Shift range selection, invert, select-by-rule, clear, and select-all-filtered.
- Independent site, Digikala, Snapp, Basalam, and Saraye Hamid overrides.
- Numeric assignment supports set, amount/percentage increase/decrease, rounding, floor, ceiling, and currency.
- Retry uses bounded exponential backoff and respects marketplace rate limits.
- Partial results remain inspectable; one failure never hides successful destinations.
- Progress, cancellation, retry, and undo are visible in Jobs.
- Missing seller-code and duplicate-linkage warnings appear before apply.
- Optimistic updates roll back on failure and never repaint stale rows.

### Medium

- Custom/category/brand/marketplace groups and inherited defaults.
- Saved filters, virtualized rows, live notifications, and operation templates.
- Dark mode, responsive density modes, image swatches, and richer tooltips.
- Visual audit automation, performance budgets, and load tests for thousands of variants.

### Low

- Figma component library, advanced shortcuts, campaign presets, 360 media, and A/B visual experiments.

## Visual Audit Template

| Severity | Area | Finding | User impact | Evidence | Fix | Owner | Status |
|---|---|---|---|---|---|---|---|
| Critical/High/Medium/Low | selection, scope, data, visual, accessibility, performance | concise finding | measurable consequence | URL, screenshot, test, log | concrete change | team/person | open/fixed/verified |

Audit every breakpoint in light and dark mode. Capture loading, empty, error,
partial, selected, disabled, stale, conflict, success, and undo states. A visual
fix is not verified until its rendered state and its data behavior both pass.

## Scoring Model

Score each item 0-5 and multiply by its weight. A release requires no Critical
zero and at least 80/100 overall.

| Dimension | Weight | Measurement |
|---|---:|---|
| Bulk correctness and read-back | 30 | destination accuracy, stale/conflict safety, rollback |
| Selection reliability | 15 | single, range, filtered, multi-page, all-result tests |
| Marketplace/group isolation | 15 | independent scope and seller mapping tests |
| Clarity and task efficiency | 15 | time-to-preview, error comprehension, click count |
| Visual consistency and hierarchy | 10 | token compliance, spacing, states, RTL |
| Accessibility | 10 | keyboard, focus, contrast, screen reader |
| Performance | 5 | LCP/INP/CLS, query latency, large-selection behavior |

## Design Tokens

```css
:root {
  --color-brand-700: #9f2028;
  --color-brand-600: #bb2d36;
  --color-brand-50: #fff5f5;
  --color-ink-900: #1c2026;
  --color-ink-600: #5e6672;
  --color-line: #e5e8ec;
  --color-surface: #ffffff;
  --color-surface-soft: #f7f8fa;
  --color-success: #167447;
  --color-warning: #9a6700;
  --color-danger: #b42318;
  --color-info: #1769aa;
  --space-1: 4px; --space-2: 8px; --space-3: 12px;
  --space-4: 16px; --space-5: 20px; --space-6: 24px;
  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px;
  --shadow-1: 0 1px 3px rgb(16 24 40 / 8%);
  --shadow-2: 0 8px 24px rgb(16 24 40 / 12%);
}
```

Use 14px body text, 12px metadata, 16px section titles, 20px page titles, line
height 1.7 for Persian, zero letter-spacing, and a Persian-compatible UI font
paired with a readable Latin numeric fallback. Minimum touch target: 40px.
Use semantic colors in addition to icons/text; never communicate state by color
alone. Keep cards at 8px radius or less unless a framed modal genuinely needs 12px.

## Component Contract

- `VariantSelectionBar`: `{ selectedCount, visibleCount, mode, onSelectPage, onSelectFiltered, onInvert, onClear }`.
- `MarketplaceScopePicker`: `{ destinations, selected, disabled, onChange, showMissingMappings }`.
- `BulkActionBar`: `{ selection, scope, actions, busy, onPreview, onClear }`.
- `BulkEditDialog`: `{ step, selection, scope, draft, preview, report, onDraftChange, onPreview, onConfirm, onCancel }`.
- `BulkPreviewTable`: `{ rows, columns, status, onExpandRawResponse }`.
- `BulkJobProgress`: `{ jobId, state, completed, total, failed, onCancel, onRetry, onUndo }`.
- `DestinationResultList`: `{ results, filter, showRawJson }`.

State must include stable IDs, selection mode, filters snapshot, destination
scope, action draft, preview fingerprint, optimistic version, job ID, and report.
Changing any draft field invalidates the preview fingerprint.

## Numeric Rules

For current value `x`, input `v`, rounding unit `r`, floor `f`, ceiling `c`:

- set: `y = v`
- increase amount: `y = x + v`
- decrease amount: `y = x - v`
- increase percent: `y = x * (1 + v/100)`
- decrease percent: `y = x * (1 - v/100)`
- round nearest: `y = round(y/r) * r`
- round up/down: `ceil(y/r)*r` / `floor(y/r)*r`
- final: `clamp(y, f, c)` when bounds exist.

Example: 2,995,000 with 10% decrease and r=1,000 becomes 2,695,500. Never
round a percentage twice. Convert currency once at the adapter boundary. A sale
price must be positive and lower than the base price; a discount of 100% is
invalid unless the marketplace explicitly supports free listings.

## Marketplace and Saraye Hamid Rules

The site ledger is the source for site stock. Each marketplace account receives
its own calculated value according to its reservation and policy; one account's
reservation must not be silently applied to another account. Prices and discounts
are scoped by `{siteKey, marketplace, vendorId, variantId}`. A multi-platform
operation fans out into independent destination commands and aggregates results;
it does not use one shared success flag. Saraye Hamid has its own scope, prices,
discounts, seller codes, jobs, audit records, and read-back.

## Job, Conflict, Audit, and Undo Contract

```ts
type BulkJobAudit = {
  jobId: string; actorId: string; siteKey: string;
  selection: { mode: string; ids?: string[]; filter?: unknown; snapshotAt: string };
  scope: { marketplace?: string; vendorIds?: string[] };
  action: unknown; before: unknown; after: unknown;
  destinationResults: Array<{ destination: string; state: string; requestId?: string; raw?: unknown; error?: string }>;
  createdAt: string; expiresAt?: string; undoOf?: string;
};
```

Use optimistic version checks, bounded retries, destination rate limits, and an
undo job that restores the stored snapshot. Keep all partial results. Never
delete an error merely because a retry succeeded; resolve it with a linked event.

## Persian Wording Rules

Correct: «پیش‌نمایش ۱۲ واریانت آماده است»، «۳ مقصد تأیید شد؛ ۱ مقصد ناموفق بود»،
«تغییر هم‌زمان شناسایی شد؛ اعمال متوقف شد».

Incorrect: «موفق شد» when only HTTP 200 exists; «همه آپدیت شد» when one target
failed; «موجودی اصلی» when the field is actually sellable stock; mixed RTL/LTR
identifiers without an explicit technical-details block.

## Roadmap

1. **Quick wins**: stable selection, scope picker, tokens, preview fingerprint,
   destination-level results, Persian wording, responsive bulk bar, regression tests.
2. **Mid-term**: durable bulk job handler, chunking, read-back, retry/cancel,
   undo, audit explorer, saved filters, virtualized table, Saraye Hamid parity.
3. **Long-term**: group inheritance, seller-code workflows, Figma system,
   advanced rule selection, experiments, richer media, performance observability.

## Verification Gate

Do not call the work complete until both sites pass build/typecheck, unit and
integration tests, keyboard/contrast checks, large-selection tests, preview/apply
read-back tests for each marketplace, partial-failure tests, stale-conflict tests,
undo tests, and a production health check. Show the evidence and list anything
not verified.
