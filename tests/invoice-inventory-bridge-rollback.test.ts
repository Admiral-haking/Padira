import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceDocument } from '@/models/orders/Invoice';
import { WMS_ENABLED } from '@/lib/feature-flags';

const productFind = vi.hoisted(() => vi.fn());
const productFindOne = vi.hoisted(() => vi.fn());
const adjustVariantBaseQuantity = vi.hoisted(() => vi.fn());
const consumeWmsStockForOrder = vi.hoisted(() => vi.fn());

vi.mock('@/models/catalog/Product', () => ({
  default: { find: productFind, findOne: productFindOne },
}));

vi.mock('@/services/inventory/variant-inventory-state', () => ({
  adjustVariantBaseQuantity,
}));

vi.mock('@/services/wms/orderStockBridge', () => ({
  consumeWmsStockForOrder,
  returnWmsStockForOrder: vi.fn(),
}));

vi.mock('@/services/orders/invoice-fulfilment', () => ({
  holdInvoiceLineInWarehouse: vi.fn().mockResolvedValue(false),
  releaseInvoiceLineInWarehouse: vi.fn().mockResolvedValue(false),
}));

vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: vi.fn(),
}));

vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));

function findQuery(value: unknown) {
  const chain: any = {};
  chain.session = vi.fn(() => chain);
  chain.exec = vi.fn(async () => value);
  return chain;
}

function findOneQuery(value: unknown) {
  const chain: any = {};
  chain.session = vi.fn(() => chain);
  chain.lean = vi.fn(async () => value);
  return chain;
}

describe.skipIf(!WMS_ENABLED)('invoice inventory WMS bridge rollback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('restores a standalone catalog deduction when the WMS movement fails', async () => {
    const productId = new Types.ObjectId();
    const variantId = new Types.ObjectId();
    const variant = {
      _id: variantId,
      barcode: 'SKU-ROLLBACK',
      inventory: { trackingUnit: 'unit', baseQuantity: 5, quantity: 5 },
    };
    productFind.mockReturnValue(findQuery([{ _id: productId, variants: [variant] }]));
    productFindOne.mockReturnValue(findOneQuery({ variants: [variant] }));
    adjustVariantBaseQuantity.mockResolvedValueOnce(3).mockResolvedValueOnce(5);
    consumeWmsStockForOrder.mockRejectedValue(new Error('wms_movement_failed'));

    const invoice = {
      _id: new Types.ObjectId(),
      number: 'INV-ROLLBACK',
      lines: [{ productId, variantId, priceModel: 'fixed', qty: 2 }],
    } as unknown as InvoiceDocument;

    const { adjustInventoryForInvoice } = await import('@/services/orders/invoice-inventory');
    await expect(adjustInventoryForInvoice(invoice, 'deduct')).rejects.toThrow(
      'wms_movement_failed',
    );

    expect(adjustVariantBaseQuantity).toHaveBeenNthCalledWith(
      1,
      variantId,
      -2,
      expect.objectContaining({ enforceSellable: true, reason: 'invoice:deduct' }),
    );
    expect(adjustVariantBaseQuantity).toHaveBeenNthCalledWith(2, variantId, 2, {
      enforceSellable: false,
      reason: 'invoice:wms-bridge-rollback',
    });
  });
});
