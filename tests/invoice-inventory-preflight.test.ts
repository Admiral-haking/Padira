import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import type { InvoiceDocument } from '@/models/orders/Invoice';

const productFindMock = vi.fn();
const productFindOneMock = vi.fn();

vi.mock('@/models/catalog/Product', () => ({
  default: {
    find: productFindMock,
    findOne: productFindOneMock,
  },
}));

vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: vi.fn(),
}));

function queryExec(value: unknown) {
  return {
    session: vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue(value),
    }),
  };
}

function queryLean(value: unknown) {
  return {
    session: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(value),
    }),
  };
}

describe('invoice inventory preflight', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reports insufficient sellable inventory without mutating stock', async () => {
    const productId = new Types.ObjectId();
    const variantId = new Types.ObjectId();
    const product = {
      _id: productId,
      variants: [
        {
          _id: variantId,
          barcode: 'SKU-1',
          price: { model: 'fixed' },
          inventory: {
            trackingUnit: 'unit',
            baseQuantity: 5,
            quantity: 1,
            reservations: { site: 1, digikala: 3 },
          },
        },
      ],
    };

    productFindMock.mockReturnValue(queryExec([product]));
    productFindOneMock.mockReturnValue(queryLean({ variants: product.variants }));

    const { checkInvoiceInventoryAvailability } =
      await import('@/services/orders/invoice-inventory');
    const result = await checkInvoiceInventoryAvailability([
      {
        productId,
        variantId,
        priceModel: 'fixed',
        qty: 2,
      },
    ] as unknown as InvoiceDocument['lines']);

    expect(result.ok).toBe(false);
    expect(result.items[0]).toMatchObject({
      variantId: variantId.toString(),
      requestedQuantity: 2,
      availableQuantity: 1,
      ok: false,
      reason: 'insufficient_inventory',
    });
  });
});
