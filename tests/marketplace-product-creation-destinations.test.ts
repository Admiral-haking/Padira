import { describe, expect, it } from 'vitest';
import {
  buildProductCreationSubmitDestinations,
  canAddProductCreationDestination,
} from '@/views/admin/marketplace-product-creation/product-creation-destination';

describe('product creation destination selection', () => {
  const primary = { platform: 'digikala' as const, vendorId: 'source', categoryId: '10' };

  it('always includes the primary destination before additional destinations', () => {
    expect(
      buildProductCreationSubmitDestinations(primary, [
        { platform: 'basalaam', vendorId: 'shop-2', categoryId: '20' },
      ]),
    ).toEqual([primary, { platform: 'basalaam', vendorId: 'shop-2', categoryId: '20' }]);
  });

  it('deduplicates the primary destination even when it was added manually', () => {
    expect(buildProductCreationSubmitDestinations(primary, [primary])).toEqual([primary]);
  });

  it('requires a complete destination before adding it', () => {
    expect(
      canAddProductCreationDestination({ platform: 'snapp', vendorId: '', categoryId: '1' }),
    ).toBe(false);
    expect(
      canAddProductCreationDestination({ platform: 'snapp', vendorId: 'v', categoryId: '1' }),
    ).toBe(true);
  });
});
