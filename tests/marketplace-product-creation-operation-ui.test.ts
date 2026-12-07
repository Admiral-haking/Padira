import { describe, expect, it } from 'vitest';
import {
  buildDestinationKey,
  isTerminalOperationStatus,
  operationStatusLabel,
  normalizeOperationDestinations,
} from '../src/views/admin/marketplace-product-creation/use-product-creation-operation';
import { isProductCreationPlatformSelectable } from '../src/views/admin/marketplace-product-creation/product-creation-selection';

describe('marketplace product creation operation UI contracts', () => {
  it('deduplicates destination selection without changing real identifiers', () => {
    const destinations = normalizeOperationDestinations([
      { platform: 'digikala', vendorId: ' vendor-1 ', categoryId: '42' },
      { platform: 'digikala', vendorId: 'vendor-1', categoryId: '42' },
      { platform: 'basalaam', vendorId: 'vendor-2', categoryId: '84' },
    ]);

    expect(destinations).toEqual([
      { platform: 'digikala', vendorId: 'vendor-1', categoryId: '42' },
      { platform: 'basalaam', vendorId: 'vendor-2', categoryId: '84' },
    ]);
    expect(buildDestinationKey(destinations[0])).toBe('digikala:vendor-1:42');
  });

  it('stops polling only on terminal operation states and labels pending explicitly', () => {
    expect(isTerminalOperationStatus('running')).toBe(false);
    expect(isTerminalOperationStatus('pending_reconciliation')).toBe(true);
    expect(isTerminalOperationStatus('succeeded')).toBe(true);
    expect(operationStatusLabel('queued')).toBe('در صف اجرا');
    expect(operationStatusLabel('pending_reconciliation')).toBe('نیازمند بررسی مجدد');
  });

  it('does not expose SnappShop as a product-creation destination without an official create capability', () => {
    expect(isProductCreationPlatformSelectable('digikala')).toBe(true);
    expect(isProductCreationPlatformSelectable('basalaam')).toBe(true);
    expect(isProductCreationPlatformSelectable('snapp')).toBe(false);
    expect(
      isProductCreationPlatformSelectable('snapp', {
        platform: 'digikala',
        vendorId: 'vendor-1',
        observedAt: new Date().toISOString(),
        source: 'configured',
        canCreateProduct: true,
        canUpdateProduct: true,
        canUpdateVariant: true,
        canReadCatalog: true,
        canReadOrders: true,
        canReadShipments: false,
        supportsBulkActions: false,
        supportsWebhooks: true,
        priceUnit: 'toman',
        requiresReadback: true,
      }),
    ).toBe(false);
  });
});
