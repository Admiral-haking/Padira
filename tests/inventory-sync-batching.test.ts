import { describe, expect, it } from 'vitest';
import { INVENTORY_SYNC_BATCH_SIZE, splitInventorySyncIds } from '@/lib/inventory-sync-batching';

describe('inventory sync batching', () => {
  it('keeps every id while splitting large manual selections into bounded batches', () => {
    const ids = Array.from(
      { length: INVENTORY_SYNC_BATCH_SIZE * 2 + 3 },
      (_, index) => `v-${index}`,
    );

    expect(splitInventorySyncIds(ids).map((batch) => batch.length)).toEqual([
      INVENTORY_SYNC_BATCH_SIZE,
      INVENTORY_SYNC_BATCH_SIZE,
      3,
    ]);
    expect(splitInventorySyncIds(ids).flat()).toEqual(ids);
  });

  it('removes duplicate ids without changing their first-seen order', () => {
    expect(splitInventorySyncIds(['v-2', 'v-1', 'v-2', 'v-3'])).toEqual([['v-2', 'v-1', 'v-3']]);
  });
});
