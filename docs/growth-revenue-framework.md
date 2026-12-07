# Growth, Revenue and Retention Framework

This is a reusable, ethical operating contract for an online store. It treats
profit, repeat purchase and customer trust as the outcome; clicks and followers
are diagnostic inputs, not success by themselves.

## Reusable Master Prompt

> Act as a senior growth lead, performance marketer and data analyst for this
> online store. First inspect the real product, order, inventory, margin,
> analytics, consent, campaign, CRM and marketplace data. Map awareness,
> acquisition, activation, purchase, retention, referral and advocacy. Define a
> North Star metric and supporting KPIs with owners, formulas, time windows and
> data sources. Segment by lifecycle, product/category, value, intent, margin,
> channel and consent state without using sensitive traits unfairly. Find the
> largest profitable constraint, propose a ranked experiment or campaign with a
> falsifiable hypothesis, sample-size/power plan, primary metric, guardrails,
> stopping rule, budget, audience, creative, holdout and rollback. Preserve
> transparent prices, real stock, consent, unsubscribe, frequency caps and
> customer choice. Never use fake scarcity, hidden fees, forced continuity,
> misleading discounts, dark patterns or vanity metrics. Instrument server and
> client events with deduplication and idempotency, validate event payloads,
> reconcile attributed orders to finance, and report incremental profit rather
> than last-click credit. Re-measure cohorts at 7/30/90 days and record the
> learning so the next decision becomes better.

## North Star and Unit Economics

Recommended North Star: **monthly contribution margin from retained customers**,
not gross orders. It combines growth with margin and repeat behavior.

```text
contribution_margin = net_revenue - COGS - marketplace_fees - payment_fees
  - shipping_subsidy - returns_cost - variable_campaign_cost
CAC = attributable_new_customer_cost / new_customers
AOV = net_revenue / completed_orders
LTV_90 = contribution_margin from a cohort during first 90 days
repeat_rate_90 = customers with >=2 completed orders in 90 days / cohort customers
ROAS = attributed_revenue / ad_spend
MER = total_net_revenue / total_marketing_spend
incremental_ROI = (holdout_lift * contribution_margin - campaign_cost) / campaign_cost
```

Always report gross and net revenue, refunds, cancellations, discount cost,
COGS and contribution margin together. Benchmarks are directional: investigate
trend and cohort differences instead of copying industry averages. Start with
targets such as checkout completion >= 45%, payment success >= 97%, owned
channel unsubscribe < 1% per send and repeat rate improving quarter over
quarter; replace them after 4-8 weeks of clean baseline data.

## Funnel and Prioritized Checklist

### P0: Measurement and Economics

- Create one event taxonomy: `view_item`, `search`, `add_to_cart`,
  `begin_checkout`, `add_shipping_info`, `purchase`, `refund`, `login`,
  `notification_opt_in` and `campaign_send/click`.
- Send an immutable `event_id`, `session_id`, `customer_id` only where consented,
  `product_id`, `variant_id`, quantity, currency, value, discount, channel and
  UTM data. Deduplicate browser/server purchase events by order ID.
- Reconcile daily event purchases to paid orders and finance. Alert on missing
  purchase events, duplicate orders, currency mismatch and revenue variance.
- Define channel, campaign and cohort dimensions in a shared dictionary. Store
  UTM values without trusting them as proof of incrementality.
- Establish a 28-day baseline for funnel conversion, AOV, margin, CAC, returns,
  repeat rate and stock availability before changing campaigns.

### P0: Acquisition

- SEO/content/AI: measure landing impressions, qualified sessions, product
  views, assisted revenue and organic contribution margin, not ranking alone.
- Paid search/social/display: use campaign-level UTMs, creative IDs, geo/device
  splits and a holdout where possible. Optimize to contribution margin after
  returns, not platform-reported purchases alone.
- Marketplace/aggregator channels: separate their fees, seller/vendor,
  cancellation and repeat behavior; do not double-count marketplace and store
  orders.
- Partnerships/influencers/affiliates: use unique codes or links plus holdout;
  reject coupon leakage and untracked brand claims.
- Owned acquisition: collect SMS/push/email only with explicit consent and a
  clear value exchange; never make checkout dependent on marketing opt-in.

### P0: Conversion Rate Optimization

- Product page: show truthful price, sellable stock, delivery, returns,
  variant, reviews and a clear CTA above the fold; preserve layout dimensions.
- Cart: show line price, discount, shipping estimate, stock changes and total
  before payment. Explain every error inline and retain user input.
- Checkout: minimize fields, support local payment recovery, show trust and
  return terms, and provide a safe retry without duplicate order creation.
- Use one primary hypothesis per experiment. Measure purchase/contribution
  margin as primary; guardrail refunds, payment failure, support contacts,
  stock oversell, latency and unsubscribe.

### P1: Retention and Lifecycle

- Welcome: explain value, category discovery and consent preferences; do not
  force a discount that trains customers to wait.
- Browse/cart recovery: trigger only after a meaningful delay, suppress after
  purchase, show the exact product/price at send time and stop if unavailable.
- Post-purchase: order confirmation and delivery are transactional; after-care,
  review and cross-sell messages must be clearly separated from promotion.
- Win-back: segment by predicted margin and category replenishment window; test
  help/content before discount. Always include one-click unsubscribe.
- Set frequency caps across SMS, push, email and Bale/other channels, with a
  global suppression for recent purchase, refund, complaint or failed payment.

### P1: Personalization and Recommendations

- Start with deterministic rules: same category, viewed product, bought
  together, replenishment and in-stock/high-margin alternatives.
- Log recommendation exposure, click, add-to-cart, purchase and margin lift;
  keep a random control bucket. Do not personalize prices using sensitive or
  opaque traits.
- Never recommend unavailable, mismatched-variant or stale-price products.

### P1: Experimentation

- Maintain a backlog with problem, evidence, hypothesis, expected mechanism,
  effort, confidence, reach, margin risk and owner.
- Prioritize `ICE = impact * confidence * reach / effort`; use a separate risk
  score for checkout, price, stock and legal changes.
- Pre-register primary metric, minimum detectable effect, alpha, power, sample
  size, duration, allocation, guardrails and stopping rule. Do not peek and stop
  on a temporary win.
- Use sequential testing or a fixed horizon. Keep an untouched holdout for
  lifecycle campaigns and calculate incremental lift.
- Record negative results and follow-ups; a test is not a success because CTR
  increased while contribution margin fell.

## Campaign Templates

| Flow | Trigger | Audience | Message promise | Suppression | Primary metric |
| --- | --- | --- | --- | --- | --- |
| Welcome | consent + signup | new subscriber | help choosing | recent buyer | first-order margin |
| Browse | viewed item, no cart | consented visitor | useful comparison | item unavailable | incremental add-to-cart |
| Cart | cart idle | consented cart owner | exact cart + transparent total | purchase/refund | incremental purchase |
| Post-purchase | paid order | buyer | delivery/care/support | complaint/open refund | repeat margin |
| Replenishment | category interval | eligible buyer | practical reminder | recent purchase | incremental reorder |
| Win-back | no order for cohort threshold | lapsed buyer | useful content/offer | unsubscribed | incremental margin |

For every send define `campaign_id`, audience snapshot, send count, delivery,
click, conversion, unsubscribe, complaints, revenue, margin, holdout and cost.

## Audit Template and Severity

```text
GROW-YYYY-NNN
Area: economics | funnel | acquisition | CRO | retention | personalization | lifecycle | analytics | experiment
Severity: Critical | High | Medium | Low
Evidence: dashboard/query/event sample/order reconciliation
Observed / expected:
Revenue, margin or customer impact:
Fix or experiment, owner, budget, rollback:
Primary metric / guardrails / duration:
Status: open | running | won | lost | verified | accepted-risk
```

Critical: double charge/order, privacy or consent violation, misleading price or
stock, broken purchase tracking, or campaign that can harm customers at scale.
High: missing funnel events, unprofitable channel, checkout friction, duplicate
notifications, uncontrolled frequency or invalid attribution. Medium is a
segment/reporting gap; Low is copy or creative polish.

## Growth Health Score

Score each category 0-5 with evidence; `score = sum(points / 5 * weight)`:

| Category | Weight |
| --- | ---: |
| Revenue and unit economics | 20 |
| Funnel and conversion | 15 |
| Acquisition efficiency | 15 |
| Retention/LTV | 15 |
| Experimentation quality | 10 |
| Analytics/data quality | 15 |
| Customer trust and ethics | 10 |

Any Critical issue caps the score at 49; missing purchase/revenue reconciliation
caps it at 69; no holdout or experiment log caps experimentation at 2/5. A
healthy release requires score >= 80 and no Critical issue.

## Stack and Validation

- GA4 or an equivalent event store for consented behavioral events; server-side
  order events are the finance reconciliation source.
- Warehouse tables: `events`, `orders`, `order_lines`, `customers`,
  `campaign_touches`, `consents`, `refunds`, `costs`, `experiments`.
- Dashboard views: acquisition, funnel, cohorts, margin, campaign delivery,
  attribution variance and data quality.
- Validate with a browser event debugger, server request logs, payment/order
  records, daily SQL reconciliation and a synthetic add-to-cart/checkout test.
- Existing app services such as cart suggestions, stock notifications, reviews,
  SMS campaigns and notification flows should emit into the shared taxonomy
  before adding a new vendor or CDP.

## Roadmap and Common Mistakes

1. Quick wins: event dictionary, purchase deduplication, margin report,
   funnel baseline, checkout error taxonomy, suppression rules and one cart
   recovery holdout.
2. Mid-term: cohort dashboard, server-side conversion events, segmented flows,
   recommendation controls, experiment registry and channel incrementality tests.
3. Long-term: warehouse/reverse ETL, predictive churn/replenishment, customer
   value bidding and durable brand/community programs.

Avoid last-click worship, optimizing CTR while margin falls, sending discounts
   to everyone, counting marketplace orders twice, changing price and CTA in
   one test, stopping tests early, ignoring stock/returns, storing consent only
   in the browser, and treating an untracked purchase as a zero-revenue user.
