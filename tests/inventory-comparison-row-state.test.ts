import { describe, expect, it } from 'vitest';

import { buildComparisonRowState } from '@/views/admin/inventory-comparison/inventory-comparison-row-state';
import type { InventoryComparisonItem } from '@/views/admin/inventory-comparison/inventory-comparison-types';

function item(overrides: Partial<InventoryComparisonItem> = {}): InventoryComparisonItem {
  return {
    variantId: 'v1',
    productId: 'p1',
    title: 'کالا',
    slug: 'kala',
    siteStock: 5,
    marketplaceStock: 5,
    siteAvailable: 5,
    siteBaseQuantity: 8,
    siteExpectedAvailable: 5,
    siteReservations: { site: 3, digikala: 0, snapp: 0, basalaam: 0 },
    siteReservedTotal: 3,
    siteAvailableDelta: 0,
    siteQuantityMismatch: false,
    overReservedBy: 0,
    fullyReserved: false,
    availabilityIssue: false,
    hasMismatch: false,
    syncStatus: 'synced',
    serviceCount: 1,
    linkedServiceCount: 1,
    missingServices: [],
    services: { digikala: [], snapp: [], basalaam: [] },
    ...overrides,
  } as InventoryComparisonItem;
}

describe('inventory comparison row state', () => {
  it('marks a clean linked row as synced and syncable', () => {
    const state = buildComparisonRowState(item());

    expect(state.statusItems.map((status) => status.key)).toEqual(['synced']);
    expect(state.syncBlocked).toBe(false);
  });

  it('keeps ledger issues visible but still lets the repair endpoint run', () => {
    const state = buildComparisonRowState(
      item({ availabilityIssue: true, overReservedBy: 2, siteQuantityMismatch: true }),
    );

    expect(state.syncBlocked).toBe(false);
    expect(state.statusItems.map((status) => status.key)).toEqual([
      'over-reserved',
      'quantity-mismatch',
    ]);
  });

  it('blocks sync for a row with no linked service at all', () => {
    const state = buildComparisonRowState(item({ linkedServiceCount: 0, serviceCount: 0 }));

    expect(state.hasServices).toBe(false);
    expect(state.syncBlocked).toBe(true);
    expect(state.statusItems.some((status) => status.key === 'unlinked')).toBe(true);
  });

  it('reports critical inventory risk ahead of the other badges', () => {
    const state = buildComparisonRowState(
      item({ inventoryRiskLevel: 'critical', inventoryRiskScore: 100, hasMismatch: true }),
    );

    expect(state.riskLevel).toBe('critical');
    expect(state.statusItems[0].key).toBe('inventory-risk');
    expect(state.statusItems[0].color).toBe('error');
  });

  it('treats a fully reserved row as informational, not an error', () => {
    const state = buildComparisonRowState(
      item({ fullyReserved: true, siteExpectedAvailable: 0, siteAvailable: 0 }),
    );

    expect(state.syncBlocked).toBe(false);
    expect(state.statusItems.some((status) => status.key === 'fully-reserved')).toBe(true);
  });
});
