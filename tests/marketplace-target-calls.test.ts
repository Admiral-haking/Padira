import { describe, expect, it } from 'vitest';
import { runMarketplaceTargetCallsSequentially } from '@/services/sync/marketplace-target-calls';

describe('marketplace target mutation ordering', () => {
  it('runs mutations for one linked row in order and returns each response', async () => {
    const events: string[] = [];
    const result = await runMarketplaceTargetCallsSequentially([
      async () => {
        events.push('stock:start');
        await Promise.resolve();
        events.push('stock:end');
        return { field: 'stock' };
      },
      async () => {
        events.push('price:start');
        events.push('price:end');
        return { field: 'price' };
      },
    ]);

    expect(events).toEqual(['stock:start', 'stock:end', 'price:start', 'price:end']);
    expect(result).toEqual([{ field: 'stock' }, { field: 'price' }]);
  });
});
