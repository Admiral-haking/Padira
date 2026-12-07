import { describe, expect, it } from 'vitest';

import { runMarketplaceTarget } from '@/services/sync/marketplace-target-limiter';

describe('runMarketplaceTarget', () => {
  it('serializes the same vendor while allowing another vendor to overlap', async () => {
    let activeVendor = 0;
    let maxVendor = 0;
    const events: string[] = [];
    const task = (vendor: string) =>
      runMarketplaceTarget('bsl', vendor, async () => {
        activeVendor += 1;
        maxVendor = Math.max(maxVendor, activeVendor);
        events.push(`start:${vendor}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
        events.push(`end:${vendor}`);
        activeVendor -= 1;
        return vendor;
      });

    await Promise.all([task('same'), task('same'), task('other')]);

    expect(maxVendor).toBe(2);
    expect(events.indexOf('end:same')).toBeLessThan(events.lastIndexOf('start:same'));
  });
});
