import { describe, expect, it } from 'vitest';

import { shouldParkSnpInventoryRetry } from '@/services/snapp/sync-orders';

describe('Snapp inventory retry guard', () => {
  it('parks a repeated deterministic sellable-stock failure', () => {
    expect(
      shouldParkSnpInventoryRetry({
        inventoryState: 'failed',
        inventoryError: 'insufficient_sellable_inventory:variant-1:1',
        previousQuantity: 1,
        nextQuantity: 1,
      }),
    ).toBe(true);
  });

  it('allows a changed quantity to be processed again', () => {
    expect(
      shouldParkSnpInventoryRetry({
        inventoryState: 'failed',
        inventoryError: 'insufficient_sellable_inventory:variant-1:1',
        previousQuantity: 1,
        nextQuantity: 0,
      }),
    ).toBe(false);
  });
});
