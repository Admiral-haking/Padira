import { describe, expect, it } from 'vitest';

import {
  computeExpectedInventory,
  computeExpectedInventoryMongoExpression,
  computeVisibleInventory,
  computeSellableQuantity,
  getInventoryBaseQuantity,
  hasValidInventoryPrecisionForTrackingUnit,
  hasSupportedInventoryPrecision,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';

describe('priority-aware inventory formula', () => {
  const reservations = { dgk1: 2, dgk2: 1, website: 3, newPlatform: 1 };
  const priorityOrder = ['dgk1', 'dgk2', 'website', 'newPlatform'];

  it('returns visible stock after higher-priority reservations for every account', () => {
    expect(
      computeVisibleInventory({
        totalQuantity: 10,
        accountId: 'dgk1',
        reservations,
        priorityOrder,
      }),
    ).toBe(10);
    expect(
      computeVisibleInventory({
        totalQuantity: 10,
        accountId: 'dgk2',
        reservations,
        priorityOrder,
      }),
    ).toBe(8);
    expect(
      computeExpectedInventory({
        totalQuantity: 10,
        accountId: 'website',
        reservations,
        priorityOrder,
      }),
    ).toBe(7);
    expect(
      computeExpectedInventory({
        totalQuantity: 10,
        accountId: 'newPlatform',
        reservations,
        priorityOrder,
      }),
    ).toBe(4);
  });

  it('follows a reordered account list without code changes', () => {
    expect(
      computeVisibleInventory({
        totalQuantity: 10,
        accountId: 'website',
        reservations,
        priorityOrder: ['website', 'dgk1', 'dgk2', 'newPlatform'],
      }),
    ).toBe(10);
  });

  it('handles thousands of variants without formula drift', () => {
    const accounts = Array.from({ length: 20 }, (_, index) => `account-${index}`);
    const reservations = Object.fromEntries(accounts.map((account, index) => [account, index % 3]));
    const rows = Array.from({ length: 5000 }, (_, index) => {
      const total = 10 + (index % 17);
      const visible = accounts.map((account) =>
        computeVisibleInventory({
          totalQuantity: total,
          accountId: account,
          reservations,
          priorityOrder: accounts,
        }),
      );
      const expected = accounts.map((account) =>
        computeExpectedInventory({
          totalQuantity: total,
          accountId: account,
          reservations,
          priorityOrder: accounts,
        }),
      );
      return { visible, expected };
    });
    expect(rows).toHaveLength(5000);
    expect(rows.every((row) => JSON.stringify(row.visible) === JSON.stringify(row.expected))).toBe(
      true,
    );
  });

  it('matches the documented multi-account reservation example', () => {
    const order = ['dgk1', 'dgk2', 'dgk3', 'website', 'snp1', 'snp2', 'bsl1'];
    const example = { dgk1: 1, dgk2: 2, dgk3: 0, website: 0, snp1: 1, snp2: 0, bsl1: 0 };
    expect(
      order.map((accountId) =>
        computeExpectedInventory({
          totalQuantity: 10,
          accountId,
          reservations: example,
          priorityOrder: order,
        }),
      ),
    ).toEqual([10, 9, 7, 7, 7, 6, 6]);
  });

  it('keeps the legacy sellable helper equivalent to the final account', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 10,
        reservations: { site: 3, digikala: 2, snapp: 1, basalaam: 1 },
      }),
    ).toBe(3);
  });

  it('reconstructs legacy base quantity without double-consuming reservations', () => {
    expect(
      getInventoryBaseQuantity({
        quantity: 1,
        reservations: { digikala: 1 },
      } as any),
    ).toBe(2);
    expect(
      computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity({
          quantity: 1,
          reservations: { digikala: 1 },
        } as any),
        reservations: { digikala: 1 },
      }),
    ).toBe(1);
  });
});

describe('mongo inventory formula', () => {
  it('uses the same rounded and clamped subtraction shape', () => {
    expect(computeExpectedInventoryMongoExpression('$base', '$reserved')).toEqual({
      $max: [
        { $round: [{ $subtract: [{ $ifNull: ['$base', 0] }, { $ifNull: ['$reserved', 0] }] }, 3] },
        0,
      ],
    });
  });
});
import {
  marketplaceListedStockMongoExpression,
  marketplaceStockMongoExpression,
  toMarketplaceListedStockQuantity,
} from '@/lib/marketplace-stock';

describe('inventory quantity precision', () => {
  it('uses three decimal places for weighted and volumetric inventory', () => {
    expect(normalizeInventoryQuantity(1.234)).toBe(1.234);
    expect(hasSupportedInventoryPrecision(1.234)).toBe(true);
    expect(hasSupportedInventoryPrecision(1.2345)).toBe(false);
  });

  it('requires whole quantities for countable tracking units', () => {
    expect(hasValidInventoryPrecisionForTrackingUnit(2, 'unit')).toBe(true);
    expect(hasValidInventoryPrecisionForTrackingUnit(0.5, 'unit')).toBe(false);
    expect(hasValidInventoryPrecisionForTrackingUnit(1.25, 'kg')).toBe(true);
    expect(hasValidInventoryPrecisionForTrackingUnit(1.2345, 'kg')).toBe(false);
  });

  it('rounds floating-point noise deterministically', () => {
    expect(roundInventoryQuantity(0.1 + 0.2)).toBe(0.3);
  });

  it('keeps fractional reservations in sellable inventory', () => {
    expect(
      computeSellableQuantity({
        baseQuantity: 2.5,
        reservations: { site: 0.4, digikala: 0.1 },
      }),
    ).toBe(2);
  });

  it('converts fractional site inventory conservatively for integer marketplaces', () => {
    expect(toMarketplaceStockQuantity(1.999)).toBe(1);
    expect(toMarketplaceStockQuantity(-2)).toBe(0);
  });

  it('keeps the reservation-adjusted listing target whole in JS and Mongo policies', () => {
    expect(toMarketplaceListedStockQuantity(1.75, 1.5)).toBe(2);

    const mongoExpression = marketplaceListedStockMongoExpression(
      marketplaceStockMongoExpression('$siteStock'),
      ['$$row.sellerReservation', '$$row.digikalaReservation'],
    );
    const floorMax = mongoExpression.$floor.$max as unknown[];
    const roundedAdd = (floorMax[0] as { $round: [{ $add: unknown[] }, number] }).$round;

    expect(roundedAdd[1]).toBe(3);
    expect(roundedAdd[0].$add).toHaveLength(3);
    expect(floorMax[1]).toBe(0);
  });
});
