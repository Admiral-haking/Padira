import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyMarketplaceSafetyBuffer,
  DEFAULT_MARKETPLACE_SAFETY_BUFFER,
  toMarketplaceListedStockQuantity,
} from '@/lib/marketplace-stock';

/**
 * The oversell scenario matrix. Each block is one way the site used to advertise
 * stock it no longer had — 18 of them landed on Digikala in a single day.
 */

describe('S5 — site and marketplace race for the last unit', () => {
  it('never advertises the final unit to a marketplace', () => {
    // The whole point: with 1 unit left, the marketplace is told zero, so it
    // cannot sell the unit the site is still holding.
    expect(applyMarketplaceSafetyBuffer(1, 1)).toBe(0);
  });

  it('holds back exactly the buffer, not more', () => {
    expect(applyMarketplaceSafetyBuffer(10, 1)).toBe(9);
    expect(applyMarketplaceSafetyBuffer(10, 3)).toBe(7);
  });

  it('keeps exact site stock by default', () => {
    expect(DEFAULT_MARKETPLACE_SAFETY_BUFFER).toBe(0);
    expect(applyMarketplaceSafetyBuffer(5)).toBe(5);
  });

  it('clamps at zero rather than going negative', () => {
    expect(applyMarketplaceSafetyBuffer(0, 1)).toBe(0);
    expect(applyMarketplaceSafetyBuffer(1, 5)).toBe(0);
  });

  it('can be disabled with buffer 0 (opt out of the guarantee)', () => {
    expect(applyMarketplaceSafetyBuffer(1, 0)).toBe(1);
  });

  it('floors fractional stock before subtracting', () => {
    expect(applyMarketplaceSafetyBuffer(3.9, 1)).toBe(2);
  });

  it('ignores a nonsense buffer instead of corrupting the quantity', () => {
    expect(applyMarketplaceSafetyBuffer(5, Number.NaN)).toBe(5);
    expect(applyMarketplaceSafetyBuffer(5, -3)).toBe(5);
  });
});

describe("S8 — a marketplace's own reservation is not held back", () => {
  it('buffers the available part but keeps reserved units listed', () => {
    // Digikala keeps showing units it already reserved for its own customers.
    // Withholding those would orphan real orders, so the buffer applies only to
    // the sellable part: (5 - 1) + 2 = 6.
    expect(toMarketplaceListedStockQuantity(5, 2, 1)).toBe(6);
  });

  it('still cannot go negative when everything is reserved', () => {
    expect(toMarketplaceListedStockQuantity(0, 0, 1)).toBe(0);
  });

  it('applies no buffer when the caller already buffered (buffer 0)', () => {
    // computeDgkSellerStock passes 0 because the push buffered once already —
    // double-buffering would hold back two units instead of one.
    expect(toMarketplaceListedStockQuantity(4, 2, 0)).toBe(6);
  });
});

describe('S4 — a marketplace keeps refusing a stock decrease', () => {
  /**
   * The fail-closed query is the whole safety property here, so it is asserted
   * structurally: which rows it selects is what decides whether an over-listed
   * variant keeps selling. Mongo evaluates it, so the shape is what we can pin.
   */
  async function stuckFilter() {
    const calls: any[] = [];
    vi.doMock('@/models/inventory/MarketplaceStockPushJob', () => ({
      default: {
        find: (filter: any) => {
          calls.push(filter);
          return {
            sort: () => ({ limit: () => ({ lean: () => ({ exec: async () => [] }) }) }),
          };
        },
      },
      ensureMarketplaceStockPushJobIndexes: async () => {},
    }));
    vi.doMock('@/lib/mongoose', () => ({ connectMongoose: async () => {} }));
    const mod = await import('@/services/sync/service-stock');
    await mod.findStuckStockDecreases();
    return calls[0];
  }

  beforeEach(() => {
    vi.resetModules();
  });

  it('fails closed on the first rejected decrease', async () => {
    const filter = await stuckFilter();
    expect(filter.status).toBe('failed');
    expect(filter.attemptCount.$gte).toBe(1);
  });

  it('treats a failed DECREASE as dangerous', async () => {
    const filter = await stuckFilter();
    expect(filter.$or).toContainEqual({ $expr: { $lt: ['$stock', '$lastAppliedStock'] } });
  });

  it('treats a never-applied push to zero as dangerous too', async () => {
    const filter = await stuckFilter();
    const zeroCases = filter.$or.filter((clause: any) => clause.stock?.$lte === 0);
    expect(zeroCases.length).toBeGreaterThan(0);
  });

  it('does NOT flag a failed increase — that under-sells, it cannot oversell', async () => {
    const filter = await stuckFilter();
    const flagsIncrease = filter.$or.some(
      (clause: any) => clause?.$expr?.$gt || clause?.stock?.$gte > 0,
    );
    expect(flagsIncrease).toBe(false);
  });
});
