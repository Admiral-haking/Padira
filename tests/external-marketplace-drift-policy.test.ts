import { describe, expect, it, vi } from 'vitest';

const syncVariantStockById = vi.hoisted(() => vi.fn());
const rows = vi.hoisted(() => vi.fn());

vi.mock('@/models/basalaam/variants', () => ({
  default: {
    find: rows,
  },
}));
vi.mock('@/services/sync/service-stock', () => ({ syncVariantStockById }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/basalaam/core', () => ({ bslGetProduct: vi.fn() }));
vi.mock('@/services/settings/vendorService', () => ({ getVendors: vi.fn() }));

import { handleBasalamStockEvent } from '@/services/basalaam/webhook-events';
import { shouldApplyExternalMarketplaceDrift } from '@/services/marketplace/external-drift-policy';

describe('external marketplace drift policy', () => {
  it('keeps automatic corrections in observe-only mode', () => {
    expect(shouldApplyExternalMarketplaceDrift()).toBe(false);
    expect(shouldApplyExternalMarketplaceDrift({ apply: true })).toBe(false);
  });

  it('does not re-push site stock for an incoming Basalam stock event by default', async () => {
    rows.mockReturnValue({
      lean: vi.fn().mockResolvedValue([{ variantId: 'site-variant-1', bslProductId: 42 }]),
    });

    const result = await handleBasalamStockEvent({
      event: 'product.stock.updated',
      product_id: 42,
    });

    expect(result).toMatchObject({
      products: 1,
      variantsObserved: 1,
      variantsPushed: 0,
      mutationMode: 'observe',
    });
    expect(syncVariantStockById).not.toHaveBeenCalled();
  });
});
