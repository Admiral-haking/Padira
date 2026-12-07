import { describe, expect, it } from 'vitest';

import { shouldQueueAutomaticExternalStockRepair } from '@/services/marketplace/external-drift-policy';
import { shouldApplyStockReconciliation } from '@/services/sync/stock-reconciliation-policy';

describe('stock reconciliation mutation policy', () => {
  it('observes discrepancies by default and never mutates from an automatic sweep', () => {
    expect(shouldApplyStockReconciliation()).toBe(false);
    expect(shouldApplyStockReconciliation({ apply: false })).toBe(false);
  });

  it('requires an explicit apply flag for a repair command', () => {
    expect(shouldApplyStockReconciliation({ apply: true })).toBe(false);
    expect(shouldApplyStockReconciliation({ apply: true, explicitOperatorAction: true })).toBe(
      true,
    );
  });
});

describe('automatic Digikala external-stock repair evidence', () => {
  it('queues a repair only for a linked, stable mapping whose provider value drifted', () => {
    expect(
      shouldQueueAutomaticExternalStockRepair({
        mappingVerified: true,
        linkedBefore: true,
        reservationUnchanged: true,
        previousCachedStock: 0,
        marketplaceSellerStock: 1,
        expectedSellerStock: 0,
        lastIntendedSellerStock: 0,
      }),
    ).toBe(true);
  });

  it.each([
    ['new mapping', { linkedBefore: false }],
    ['ambiguous mapping', { mappingVerified: false }],
    ['reservation changed', { reservationUnchanged: false }],
    ['no previous provider snapshot', { previousCachedStock: undefined }],
    ['provider already matches site', { marketplaceSellerStock: 0 }],
    ['provider still matches last intent', { marketplaceSellerStock: 0, expectedSellerStock: 2 }],
  ])('does not queue an unsafe repair for %s', (_reason, overrides) => {
    expect(
      shouldQueueAutomaticExternalStockRepair({
        mappingVerified: true,
        linkedBefore: true,
        reservationUnchanged: true,
        previousCachedStock: 1,
        marketplaceSellerStock: 2,
        expectedSellerStock: 0,
        lastIntendedSellerStock: 0,
        ...overrides,
      }),
    ).toBe(false);
  });

  it('repairs a previously observed drift even when the cache now mirrors the provider', () => {
    expect(
      shouldQueueAutomaticExternalStockRepair({
        mappingVerified: true,
        linkedBefore: true,
        reservationUnchanged: true,
        previousCachedStock: 1,
        marketplaceSellerStock: 1,
        expectedSellerStock: 0,
        lastIntendedSellerStock: 0,
      }),
    ).toBe(true);
  });
});
