import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const variantId = new Types.ObjectId('507f191e810c19729de860ea');
const state = vi.hoisted(() => ({ persisted: [] as any[][] }));
const adjustSite = vi.hoisted(() => vi.fn());
const adjustBase = vi.hoisted(() => vi.fn());

vi.mock('@/lib/feature-flags', () => ({ WMS_ENABLED: false }));
vi.mock('@/services/inventory/variant-inventory-state', () => ({
  adjustVariantSiteReservation: adjustSite,
  adjustVariantBaseQuantity: adjustBase,
}));
vi.mock('@/services/wms/reservationService', () => ({
  releaseReservation: vi.fn(),
  reserveForOrder: vi.fn(),
  shipReservation: vi.fn(),
}));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: { findOne: vi.fn() } }));
vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: {
    updateOne: vi.fn((_filter: any, update: any) => ({
      exec: vi.fn(async () => {
        state.persisted.push(update.$set.fulfilment);
        return { matchedCount: 1 };
      }),
    })),
  },
}));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));

function invoice(fulfilment?: any[]) {
  return {
    _id: new Types.ObjectId(),
    number: 'INV-SITE-1',
    ...(fulfilment ? { fulfilment } : {}),
  } as any;
}

describe('site-ledger invoice fulfilment', () => {
  beforeEach(() => {
    state.persisted.length = 0;
    adjustSite.mockReset();
    adjustBase.mockReset();
  });

  it('holds sellable stock without reducing base stock when WMS is unavailable', async () => {
    const { holdInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice();
    await expect(holdInvoiceLineInWarehouse(doc, { variantId, delta: 2 })).resolves.toBe(true);
    expect(adjustSite).toHaveBeenCalledWith(
      variantId,
      2,
      expect.objectContaining({ reason: 'invoice:site-ledger:hold' }),
    );
    expect(adjustBase).not.toHaveBeenCalled();
    expect(state.persisted[0][0]).toMatchObject({ quantity: 2, warehouseCode: 'SITE_LEDGER' });
  });

  it('releases a site hold without touching base stock', async () => {
    const { releaseInvoiceLineInWarehouse } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, warehouseCode: 'SITE_LEDGER' }]);
    await expect(releaseInvoiceLineInWarehouse(doc, { variantId, delta: 2 })).resolves.toBe(true);
    expect(adjustSite).toHaveBeenCalledWith(
      variantId,
      -2,
      expect.objectContaining({ reason: 'invoice:site-ledger:release' }),
    );
    expect(adjustBase).not.toHaveBeenCalled();
  });

  it('reduces base stock only when a site-ledger hold is shipped', async () => {
    const { shipInvoiceHolds } = await import('@/services/orders/invoice-fulfilment');
    const doc = invoice([{ variantId, quantity: 2, warehouseCode: 'SITE_LEDGER' }]);
    await expect(shipInvoiceHolds(doc)).resolves.toEqual({ shipped: 1, failed: 0 });
    expect(adjustBase).toHaveBeenCalledWith(
      variantId,
      -2,
      expect.objectContaining({ reason: 'invoice:site-ledger:ship' }),
    );
    expect(adjustSite).toHaveBeenCalledWith(
      variantId,
      -2,
      expect.objectContaining({ reason: 'invoice:site-ledger:ship' }),
    );
    expect(state.persisted[0][0]).toHaveProperty('shippedAt');
  });
});
