import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

const balanceModel = { aggregate: vi.fn() };
const productModel = { findOne: vi.fn(), updateOne: vi.fn() };

vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: balanceModel }));
vi.mock('@/models/catalog/Product', () => ({ default: productModel }));

function sessionAggregateResult(value: unknown) {
  const result = {
    session: vi.fn(),
    exec: vi.fn().mockResolvedValue(value),
  };
  result.session.mockReturnValue(result);
  return result;
}

function sessionProductResult(value: unknown) {
  const result = {
    session: vi.fn(),
    lean: vi.fn(),
    exec: vi.fn().mockResolvedValue(value),
  };
  result.session.mockReturnValue(result);
  result.lean.mockReturnValue(result);
  return result;
}

describe('WMS Product parity and tracking-unit guards', () => {
  const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
  const session = {} as any;

  it('accepts a fully aligned physical, reservation and derived-available state', async () => {
    balanceModel.aggregate.mockReturnValue(
      sessionAggregateResult([{ onHandQuantity: 10, reservedQuantity: 2 }]),
    );
    productModel.findOne.mockReturnValue(
      sessionProductResult({
        variants: [
          {
            inventory: {
              trackingUnit: 'kg',
              baseQuantity: 10,
              quantity: 7,
              reservations: { site: 2, digikala: 1, snapp: 0, basalaam: 0 },
            },
          },
        ],
      }),
    );

    const { assertWmsProductParity } = await import('@/services/wms/inventoryEngine');
    await expect(assertWmsProductParity(variantId, session)).resolves.toMatchObject({
      trackingUnit: 'kg',
      onHandQuantity: 10,
      binReservedQuantity: 2,
    });
  });

  it('blocks reserve/outbound when Product and WMS physical totals drift', async () => {
    balanceModel.aggregate.mockReturnValue(
      sessionAggregateResult([{ onHandQuantity: 10, reservedQuantity: 2 }]),
    );
    productModel.findOne.mockReturnValue(
      sessionProductResult({
        variants: [
          {
            inventory: {
              trackingUnit: 'kg',
              baseQuantity: 9,
              quantity: 6,
              reservations: { site: 2, digikala: 1 },
            },
          },
        ],
      }),
    );

    const { assertWmsProductParity } = await import('@/services/wms/inventoryEngine');
    await expect(assertWmsProductParity(variantId, session)).rejects.toThrow(
      'wms_order_bridge_required',
    );
  });

  it('rejects fractional unit/pair movements but accepts continuous-unit decimals', async () => {
    const { assertWmsTrackingQuantity } = await import('@/services/wms/inventoryEngine');
    expect(() => assertWmsTrackingQuantity('unit', 0.5)).toThrow('عدد صحیح');
    expect(() => assertWmsTrackingQuantity('pair', 0.5)).toThrow('عدد صحیح');
    expect(() => assertWmsTrackingQuantity('kg', 0.5)).not.toThrow();
  });

  it('coordinates non-sellable WMS writes with structural Product updates', async () => {
    productModel.updateOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    });
    const { coordinateWmsOnlyMovement } = await import('@/services/wms/inventoryEngine');

    await coordinateWmsOnlyMovement(variantId, session);
    expect(productModel.updateOne).toHaveBeenCalledWith(
      { 'variants._id': variantId },
      { $inc: { 'variants.$.inventory.wmsVersion': 1 } },
      { session },
    );
  });
});
