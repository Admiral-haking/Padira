import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isOfferActive,
  resolveSiteFinalPrice,
  resolveSitePrice,
  siteOfferExpr,
  sitePriceExpr,
} from '@/services/catalog/sitePricing';
import { SITE_KEYS } from '@/services/settings/siteScope';

const GHALB = SITE_KEYS.ghalbDovom;
const SARAYE = SITE_KEYS.sarayeHamid;

function variant(overrides: Record<string, unknown> = {}) {
  return {
    price: { model: 'fixed' as const, amount: 100_000 },
    ...overrides,
  } as Parameters<typeof resolveSitePrice>[0];
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('resolveSitePrice', () => {
  it('falls back to the base price when the variant has no site entries', () => {
    const resolved = resolveSitePrice(variant(), SARAYE);
    expect(resolved.amount).toBe(100_000);
    expect(resolved.isSiteSpecific).toBe(false);
  });

  it('falls back to the base price when no entry matches the requested site', () => {
    const resolved = resolveSitePrice(
      variant({ sitePrices: [{ site: GHALB, amount: 90_000 }] }),
      SARAYE,
    );
    expect(resolved.amount).toBe(100_000);
    expect(resolved.isSiteSpecific).toBe(false);
  });

  it('gives each storefront its own price from the same variant', () => {
    const v = variant({
      sitePrices: [
        { site: GHALB, amount: 90_000 },
        { site: SARAYE, amount: 120_000 },
      ],
    });
    expect(resolveSitePrice(v, GHALB).amount).toBe(90_000);
    expect(resolveSitePrice(v, SARAYE).amount).toBe(120_000);
  });

  it("treats the legacy 'default' key as پادیرا", () => {
    const v = variant({ sitePrices: [{ site: GHALB, amount: 90_000 }] });
    expect(resolveSitePrice(v, 'default').amount).toBe(90_000);
  });

  it('does not inherit the shared offer after a site entry is created', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 120_000 }],
      offer: { amount: 5_000 },
    });
    const resolved = resolveSitePrice(v, SARAYE);
    expect(resolved.amount).toBe(120_000);
    expect(resolved.offer).toBeUndefined();
  });

  it('prefers the site offer over the shared one', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 120_000, offer: { amount: 20_000 } }],
      offer: { amount: 5_000 },
    });
    expect(resolveSitePrice(v, SARAYE).offer?.amount).toBe(20_000);
  });

  it('ignores a malformed entry rather than pricing the item at NaN', () => {
    const v = variant({ sitePrices: [{ site: SARAYE, amount: Number.NaN }] });
    const resolved = resolveSitePrice(v, SARAYE);
    expect(resolved.amount).toBe(100_000);
    expect(resolved.isSiteSpecific).toBe(false);
  });

  it('rejects a zero site override and falls back to the catalog price', () => {
    const v = variant({ sitePrices: [{ site: SARAYE, amount: 0 }] });
    const resolved = resolveSitePrice(v, SARAYE);
    expect(resolved.amount).toBe(100_000);
    expect(resolved.isSiteSpecific).toBe(false);
  });
});

describe('isOfferActive', () => {
  const now = new Date('2026-07-31T12:00:00Z');

  it('is false without an offer', () => {
    expect(isOfferActive(undefined, now)).toBe(false);
  });

  it('is true for an undated offer', () => {
    expect(isOfferActive({ amount: 1 }, now)).toBe(true);
  });

  it('respects the start and end of the window', () => {
    expect(isOfferActive({ amount: 1, startsAt: new Date('2026-08-01') }, now)).toBe(false);
    expect(isOfferActive({ amount: 1, endsAt: new Date('2026-07-01') }, now)).toBe(false);
    expect(
      isOfferActive(
        { amount: 1, startsAt: new Date('2026-07-01'), endsAt: new Date('2026-08-01') },
        now,
      ),
    ).toBe(true);
  });

  it('treats a zero or negative offer as inactive', () => {
    expect(isOfferActive({ amount: 0 }, now)).toBe(false);
    expect(isOfferActive({ amount: -1 }, now)).toBe(false);
  });

  it('includes offers exactly at their start and end instants', () => {
    expect(isOfferActive({ amount: 1, startsAt: now }, now)).toBe(true);
    expect(isOfferActive({ amount: 1, endsAt: now }, now)).toBe(true);
  });
});

describe('resolveSiteFinalPrice', () => {
  const now = new Date('2026-07-31T12:00:00Z');

  it('subtracts the site offer from the site price', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 120_000, offer: { amount: 20_000 } }],
    });
    expect(resolveSiteFinalPrice(v, now, SARAYE)).toBe(100_000);
  });

  it('never returns a negative price', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 10_000, offer: { amount: 50_000 } }],
    });
    expect(resolveSiteFinalPrice(v, now, SARAYE)).toBe(10_000);
  });

  it('ignores an expired offer', () => {
    const v = variant({
      sitePrices: [
        {
          site: SARAYE,
          amount: 120_000,
          offer: { amount: 20_000, endsAt: new Date('2026-07-01') },
        },
      ],
    });
    expect(resolveSiteFinalPrice(v, now, SARAYE)).toBe(120_000);
  });

  it('uses the base price when an offer is missing or zero', () => {
    expect(resolveSiteFinalPrice(variant({ offer: { amount: 0 } }), now, SARAYE)).toBe(100_000);
    expect(
      resolveSiteFinalPrice(
        variant({ sitePrices: [{ site: SARAYE, amount: 120_000, offer: { amount: 0 } }] }),
        now,
        SARAYE,
      ),
    ).toBe(120_000);
  });

  it('does not allow a malformed site price to create a free product', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: Number.NaN, offer: { amount: 50_000 } }],
    });
    expect(resolveSiteFinalPrice(v, now, SARAYE)).toBe(100_000);
  });

  it('uses a still-valid site offer instead of the shared offer', () => {
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 120_000, offer: { amount: 30_000 } }],
      offer: { amount: 90_000 },
    });
    expect(resolveSiteFinalPrice(v, now, SARAYE)).toBe(90_000);
  });
});

describe('aggregation expressions mirror the JS resolver', () => {
  it('builds a filter on the requested site key', () => {
    const expr = sitePriceExpr(SARAYE) as any;
    expect(expr.$let.vars.entry.$first.$filter.cond).toEqual({ $eq: ['$$sp.site', SARAYE] });
  });

  it('normalizes the legacy key inside the expression too', () => {
    const expr = sitePriceExpr('default') as any;
    expect(expr.$let.vars.entry.$first.$filter.cond).toEqual({ $eq: ['$$sp.site', GHALB] });
  });

  it('falls back to the base price field', () => {
    const expr = sitePriceExpr(SARAYE) as any;
    expect(expr.$let.in.$cond).toEqual([
      { $gt: [{ $ifNull: ['$$entry.amount', 0] }, 0] },
      '$$entry.amount',
      { $ifNull: ['$$variant.price.amount', 0] },
    ]);
  });

  it('reads from the named variable so it works after $unwind', () => {
    const expr = sitePriceExpr(SARAYE, '$variants') as any;
    expect(expr.$let.vars.entry.$first.$filter.input).toEqual({
      $ifNull: ['$variants.sitePrices', []],
    });
  });

  it('keeps a site entry with no offer at zero instead of inheriting shared discount', () => {
    const expr = siteOfferExpr(SARAYE) as any;
    expect(expr.$let.in.$let.vars.discount).toEqual({
      $cond: [
        { $ne: ['$$entry', null] },
        { $ifNull: ['$$entry.offer.amount', 0] },
        { $ifNull: ['$$variant.offer.amount', 0] },
      ],
    });
  });
});

describe('computeVariantPricing (what the customer is actually charged)', () => {
  const now = new Date('2026-07-31T12:00:00Z');

  it('charges each storefront its own price for the same variant', async () => {
    const { computeVariantPricing } = await import('@/services/orders/invoice-helpers');
    const v = variant({
      sitePrices: [
        { site: GHALB, amount: 90_000 },
        { site: SARAYE, amount: 120_000 },
      ],
    }) as any;

    expect(computeVariantPricing(v, now, GHALB).unitPriceEffective).toBe(90_000);
    expect(computeVariantPricing(v, now, SARAYE).unitPriceEffective).toBe(120_000);
  });

  it('reports the site price as the base, so the invoice line matches the storefront', async () => {
    const { computeVariantPricing } = await import('@/services/orders/invoice-helpers');
    const v = variant({
      sitePrices: [{ site: SARAYE, amount: 120_000, offer: { amount: 20_000 } }],
    }) as any;

    const priced = computeVariantPricing(v, now, SARAYE);
    expect(priced.unitPriceBase).toBe(120_000);
    expect(priced.variantOfferAmount).toBe(20_000);
    expect(priced.unitPriceEffective).toBe(100_000);
  });

  it('falls back to the base price for a variant with no entry for that site', async () => {
    const { computeVariantPricing } = await import('@/services/orders/invoice-helpers');
    const priced = computeVariantPricing(variant() as any, now, SARAYE);
    expect(priced.unitPriceBase).toBe(100_000);
    expect(priced.variantOfferAmount).toBeUndefined();
  });
});
