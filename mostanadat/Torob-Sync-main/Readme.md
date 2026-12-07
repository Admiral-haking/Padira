# Torob Sync

API documentation for integrating with Torob's product and order tracking systems.

> **Note**: These APIs are intended for large shops and shop generators (shop builders) that need direct integration with Torob. Small shops are automatically added to Torob after registration and do not need to implement these APIs.

## Product Sync APIs

APIs for syncing product information with Torob:

| API | Description | Status |
| --- | ----------- | ------ |
| [Product API v3](product_api_v3.md) | Add and update product information | **Current** |
| [Product API v2](product_api_v2.md) | Add and update product information | Deprecated |
| [Product API v1](product_api_v1.md) | Update price and availability only | Deprecated |

### Supporting Documentation

- [Token Guide](torob_api_token_guide.md) - JWT authentication for Product API v3
- [Product Webhook](product_webhook.md) - Notify Torob of product updates in real-time
- [TorobPay CPG v1.3.31](../torobpay-cpg-v1.3.31.md) - Credit-payment contract and callback rules

## Version Matrix and Canonical Endpoints

| Capability | Current contract | Canonical endpoint or adapter |
| --- | --- | --- |
| Product catalog | Product API v3 | `POST http://62.3.41.87/torob_api/v3/products` (documented endpoint); `/api/torob/v3/products` and `/api/torob/products` remain compatibility aliases |
| Product pagination | Explicit `page` + `sort`, or `product_id_desc` cursor | Cursor responses return opaque `next_cursor`; cursor mode does not accept `page`, `limit`, or `size` |
| Product lookup | Product API v3 | `page_urls` or `page_uniques`, exactly one selector per request |
| Authentication | Torob JWT contract | `X-Torob-Token` plus `C-Torob-Token-Version: 1` (the older `X-Torob-Token-Version: 1` is also accepted); `aud`, `exp`, and `nbf` are required |
| Fast product refresh | Product Webhook | `POST https://api.torob.com/update/webhook/v1/` |
| Order tracking | Order Tracking API v1 | `/api/torob/v1/orders` |
| Action tracking | Action Tracking API v1 | `/api/torob/v1/actions` |
| Credit payment | TorobPay CPG v1.3.31 | `src/services/payments/torobAdapter.ts` |

## Crawl discovery

When Torob's crawler is configured for HTML discovery instead of Product API v3,
use the lightweight public catalog index below. It is an HTML discovery page,
not the API endpoint, and exposes 100 active product
links per page and has crawlable previous/next links without adding thousands of
links to the storefront home page:

- Public catalog index: `GET http://62.3.41.87/torob/products?page=1`
- Product sitemap: `/sitemaps/products.xml`
- Sitemap index: `/sitemap-index.xml`

The official Product API v3 URL for this shop is
`http://62.3.41.87/torob_api/v3/products`. The shorter paths
`/api/torob/v3/products` and `/api/torob/products` are compatibility aliases.
All API v3 aliases keep the JWT headers and validation requirements unchanged.

The v3 product endpoint validates request modes strictly and never applies
implicit defaults. All v3 response modes include `next_cursor: null` unless a
`product_id_desc` page has another page. Secrets and production credentials are
runtime-only and are intentionally excluded from this documentation.

## Order Tracking API

API for tracking orders originating from Torob:

- [Order Tracking API](order_tracking_api.md) - Track orders from users referred by Torob

## Getting Started

1. **For new integrations**: Use [Product API v3](product_api_v3.md) with [JWT authentication](torob_api_token_guide.md)
2. **For real-time updates**: Implement the [Product Webhook](product_webhook.md)
3. **For order tracking**: Implement the [Order Tracking API](order_tracking_api.md)

## Support

Contact Torob support for:
- API credentials and tokens
- Integration assistance
- Technical questions
