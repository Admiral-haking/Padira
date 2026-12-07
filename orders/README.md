# Orders Backend

Reference notes for the order-domain backend: offers, transport, invoice pricing,
shipping, and checkout-side persistence.

## Health

- Status: active and used by the current Next.js App Router application
- Storage rule: integer Iranian Toman values only
- Validation: Zod-backed request contracts
- Runtime: MongoDB + Mongoose services behind route handlers

## Technology

- Next.js route handlers
- TypeScript
- MongoDB
- Mongoose
- Zod
- Vitest
All monetary values are stored and returned in **Iranian Toman** as integers.
The backend exposes App Router API routes on top of Mongoose models and service
layers. Pricing is deterministic: product variant offers are applied first, then
cart-level coupons, then transport charges.

## Models

### Offer (`orders/models/Offer.ts`)
| Field | Type | Notes |
| --- | --- | --- |
| `code` | string | Uppercased, unique, case-insensitive. |
| `type` | `'percentage' \| 'absolute' \| 'transport'` | Transport coupons make shipping free. |
| `amount` | number | Required for `percentage` (0–100, decimals OK) and `absolute` (Toman). Omitted for `transport`. |
| `startsAt` / `endsAt` | Date | Optional active window. |
| `usageLimitTotal` | number | Global redemption cap. |
| `usageLimitPerUser` | number | Per-account redemption cap. |
| `minOrderSubtotal` | number | Minimum subtotal (post variant offers, pre shipping). |
| `allowedProductTypeIds` / `allowedCategoryIds` / `allowedUserIds` | ObjectId[] | Optional allow-lists. A line is eligible only when it satisfies all configured allow-lists. |
| `isActive` | boolean | Soft enable/disable flag. |
| `timesRedeemed` | number | Atomically incremented when an invoice finalizes. |
| `createdBy` / `updatedBy` | ObjectId | Optional audit pointers. |

**Indexes**
- `{ code: 1 }` (unique, case-insensitive)
- `{ isActive: 1, startsAt: 1, endsAt: 1 }`
- Companion collection `offer_redemptions` tracks `{ offerId, userId, count }` with unique `{ offerId, userId }` index.

### Transport Carrier (`orders/models/Transport.ts`)
| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Unique carrier label. |
| `isActive` | boolean | Soft availability flag. |
| `pricingRows[]` | array | First matching row is used for quoting. |
| `pricingRows[].destRegion` | string | Reserved for future routing (ignored today). |
| `pricingRows[].basePrice` | number | Base Toman charge. |
| `pricingRows[].baseWeightLimit` | number | Weight threshold in `baseWeightUnit`. |
| `pricingRows[].baseWeightUnit` | `'g' \| 'kg'` | Unit for base threshold & max weight. |
| `pricingRows[].overageStepWeight` | number | Incremental weight per overage step in `overageStepUnit`. |
| `pricingRows[].overageStepUnit` | `'g' \| 'kg'` | Unit for overage step. |
| `pricingRows[].overageStepPrice` | number | Toman charge per step. |
| `pricingRows[].maxWeight` | number | Optional hard cap (same unit as base weight limit). |
| `pricingRows[].label` | string | Diagnostic label persisted onto invoices. |

**Indexes**
- `{ name: 1 }` (unique)
- `{ isActive: 1 }`

### Invoice (`orders/models/Invoice.ts`)
| Field | Type | Notes |
| --- | --- | --- |
| `number` | string | Unique human-friendly identifier (`INV-YYYYMMDD-####`). |
| `status` | `'draft' \| 'pending' \| 'paid' \| 'canceled' \| 'refunded'` | Starts at `pending`; transitions validated server-side. |
| `userId` | ObjectId | Owning account. |
| `lines[]` | array | Snapshot of product/variant, pricing, quantities, weight. |
| `lines[].priceModel` | `'fixed' \| 'per_unit'` | Mirrors catalog variant pricing. |
| `lines[].qty` / `requestedQty` | number | Exactly one populated per line. |
| `lines[].unitPriceBase` | number | Variant base price (Toman). |
| `lines[].variantOfferAmount` | number | Active variant-level discount (absolute). |
| `lines[].unitPriceEffective` | number | Base minus variant offer, min 0. |
| `lines[].lineTotal` | number | Rounded to Toman. |
| `lines[].weightGrams` | number | Extended weight used for shipping. |
| `appliedOfferCode` / `Type` / `Discount` | snapshot of coupon applied (if any). |
| `transportId` / `transportName` | ObjectId + label of chosen carrier. |
| `shippingPrice` | number | Raw quoted price before free-shipping overrides. |
| `shippingBreakdown` | object | `{ basePrice, steps, stepPrice }` from quote. |
| `addressSnapshot` | object | Shipping contact snapshot. |
| `subtotal` | number | Σ line totals (after variant offers). |
| `discountTotal` | number | Coupon discount (Toman). |
| `shippingTotal` | number | Amount charged for transport after coupon. |
| `grandTotal` | number | `subtotal - discountTotal + shippingTotal`, clamped to ≥0. |
| `pricingContext` | object | Diagnostic context (productType versions, transport row label, offer snapshot). |

**Indexes**
- `{ number: 1 }` (unique)
- `{ userId: 1, createdAt: -1 }`

## Pricing & Service Workflow

1. **Catalog lookup** – `invoiceService` loads each product + variant. `variant.price` drives the line price model; variant-level absolute offers are applied when the current time is inside the variant offer window.
2. **Line pricing** – For `fixed` variants, `qty` × `unitPriceEffective`. For `per_unit`, the requested quantity is converted into the variant unit (supports `g↔kg` and `ml↔l`) before multiplying. Each line records weight in grams by reading `weightGrams` from variant or product attributes (falls back to 0 when unavailable).
3. **Subtotal** – Sum of `lineTotal` values (already post-variant offer).
4. **Offer validation** – `offerService.validateForCart` enforces active windows, usage limits, allow-lists, minimum subtotal, and computes the discount. For restricted offers, only lines that match both product type and category allow-lists contribute to the eligible subtotal. Transport coupons simply flag shipping as free.
5. **Shipping quote** – `transportService.quoteShipping` picks the first pricing row, converts weights into row units, applies overage steps via `ceil`, and enforces optional max weight caps.
6. **Grand total** – Deterministic combination: `max(0, subtotal - discount + (transportFree ? 0 : quote.price))`.
7. **Finalization** – `createInvoice` wraps computation + persistence inside a MongoDB transaction, atomically redeems the coupon (`offer_redemptions` + `timesRedeemed`) and stores the finalized invoice snapshot.

## API Reference (`app/api/...`)

Every handler invokes `connectMongoose()` to reuse a singleton connection. Error responses follow `{ "error": string }` for operational errors or `{ "error": { ...flattened zod issues... } }` for validation failures.

### Offers

#### `GET /api/offers`
List offers with optional filters.
- Query params: `isActive=true|false`, `code=`, `type=`
- Response: `{ data: Offer[] }`

```
curl '/api/offers?isActive=true'
```

#### `POST /api/offers`
Create a coupon.
- Body: see `offerCreateSchema`

```json
{
  "code": "SUMMER25",
  "type": "percentage",
  "amount": 25,
  "startsAt": "2025-06-01T00:00:00.000Z",
  "endsAt": "2025-08-31T23:59:59.000Z",
  "usageLimitTotal": 1000,
  "usageLimitPerUser": 3,
  "minOrderSubtotal": 50000
}
```

#### `GET /api/offers/[id]`
Return a single offer document.

#### `PATCH /api/offers/[id]`
Partial update (same shape as create, all fields optional). Codes are re-normalized to uppercase.

#### `DELETE /api/offers/[id]`
Soft-deactivates an offer (`isActive=false`).

#### `POST /api/offers/apply`
Preview cart eligibility for a coupon without redeeming it.
- Body:
```json
{
  "code": "SUMMER25",
  "userId": "66f0a9f24b7f75d0fb4c5d11",
  "subtotal": 180000,
  "lines": [
    {
      "lineSubtotal": 90000,
      "productTypeId": "66f0a6b34b7f75d0fb4c5c02",
      "categoryIds": ["66f0a6db4b7f75d0fb4c5c17"]
    }
  ]
}
```
- Response: `{ data: { ok, type?, discountToman, transportFree, reason? } }`

### Transport

#### `GET /api/transport`
List carriers (optionally filtered by `isActive`).

#### `POST /api/transport`
Create a carrier.
```json
{
  "name": "Post Express",
  "pricingRows": [
    {
      "label": "Nationwide",
      "basePrice": 40000,
      "baseWeightLimit": 2000,
      "baseWeightUnit": "g",
      "overageStepWeight": 500,
      "overageStepUnit": "g",
      "overageStepPrice": 5000,
      "maxWeight": 10000
    }
  ]
}
```

#### `GET /api/transport/[id]`
Retrieve a carrier configuration.

#### `PATCH /api/transport/[id]`
Partial update (all fields optional).

#### `DELETE /api/transport/[id]`
Deletes the carrier when no invoices reference it; otherwise returns HTTP 409 (advise disabling instead).

#### `POST /api/transport/quote`
Calculate a shipping quote.
- Body: `{ "carrierId": "...", "totalWeightGrams": 4200 }`
- Success: `{ data: { price, breakdown, carrier: { id, name } } }`

### Invoices

#### `POST /api/invoices/price`
Deterministic pricing preview (no persistence or coupon redemption).
- Body matches `invoicePricingSchema`.
- Response: `{ data: { lines, subtotal, discountTotal, shippingTotal, grandTotal, offer?, shipping, productTypeVersions } }`

#### `POST /api/invoices`
Finalize an invoice (creates invoice + redeems coupon).
- Same body as `/price`.
- Response: `{ data: Invoice }`
- Possible 400 errors: invalid offer (`Offer invalid: reason`), coupon redemption race, missing catalog entities, over max weight, etc.

#### `GET /api/invoices`
Query string `userId` required. Optional `limit` (default 50, max 100).

```
curl '/api/invoices?userId=66f0ab0f4b7f75d0fb4c5e9c&limit=20'
```

#### `GET /api/invoices/[id]`
Retrieve a single invoice snapshot.

#### `PATCH /api/invoices/[id]`
Update invoice status (`pending→paid`, `pending→canceled`, `paid→refunded`). Illegal transitions produce HTTP 400.
- Body: `{ "status": "paid" }`

## Validation & Rounding Rules

- All request payloads are validated with Zod (`orders/validation/*`). Validation errors respond with a flattened issue map.
- Currency fields (`subtotal`, `amount`, `lineTotal`, etc.) are integers. Percentage coupons are floored (`Math.floor`) after applying the percentage to the eligible subtotal.
- Shipping overage steps use `Math.ceil(excess / stepWeight)` in transport units, so any partial step charges the full `overageStepPrice`.
- Per-unit line quantities support `g↔kg` and `ml↔l` conversions. Other mismatched units throw a 400 error.

## Indexes & Performance Notes

- Offer + redemption indexes keep lookup and atomic usage increments efficient.
- Transport carrier name + active indexes serve admin UIs and checkout quoting.
- Invoice indexes support quick lookups by public number and user history listing.
- `connectMongoose()` caches the connection across hot reloads; auto index creation only runs in non-production environments.

## Extensibility Ideas

1. **Stackable Coupons** – extend `offerService` to aggregate multiple codes and prorate discounts across eligible lines.
2. **Regional Shipping Matrices** – expand `pricingRows` matching logic to filter by `destRegion` or postal code patterns.
3. **Carrier Constraints** – enforce `maxWeight`, volumetric weight, or dimensional surcharges.
4. **Taxes & Fees** – introduce an additional pricing stage before grand total for VAT or service charges.
5. **Refund Workflows** – augment `updateInvoiceStatus` to trigger refund logic, inventory restocks, and transport cancellations.
6. **Audit Trail** – write admin history entries whenever offers, carriers, or invoices are mutated.

## Environment Variables (`env.d.ts`)

- `MONGO_URI` (required)
- `NODE_ENV` (`development` | `production` | `test`)

_Configured in `env.d.ts` for type-safe access._
