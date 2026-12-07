import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const balanceModel = { aggregate: vi.fn() };
const productModel = { findOne: vi.fn() };

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: balanceModel }));
vi.mock('@/models/catalog/Product', () => ({ default: productModel }));

function aggregateResult(value: unknown) {
  return { exec: vi.fn().mockResolvedValue(value) };
}

function productResult(value: unknown) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }) };
}

describe('WMS reconciliation repair policy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reports drift but keeps fix mode diagnostic-only until the order bridge exists', async () => {
    const variantId = '507f1f77bcf86cd799439011';
    balanceModel.aggregate.mockReturnValue(
      aggregateResult([
        {
          _id: variantId,
          warehouses: ['MAIN'],
          onHandQuantity: 10,
          reservedQuantity: 0,
          freeBinQuantity: 10,
        },
      ]),
    );
    productModel.findOne.mockReturnValue(
      productResult({
        _id: '507f1f77bcf86cd799439010',
        title: 'Test product',
        variants: [
          {
            _id: variantId,
            sku: 'SKU-1',
            inventory: { baseQuantity: 5, quantity: 5, reservations: {} },
          },
        ],
      }),
    );
    const startSession = vi.spyOn(mongoose, 'startSession');

    const { reconcileVariants } = await import('@/services/wms/reconcileService');
    const result = await reconcileVariants({ fix: true });

    expect(result.discrepancies).toHaveLength(1);
    expect(result).toMatchObject({
      fixed: false,
      repairBlocked: true,
      repairBlockedReason: 'order_bridge_required',
    });
    expect(startSession).not.toHaveBeenCalled();
  });
});
