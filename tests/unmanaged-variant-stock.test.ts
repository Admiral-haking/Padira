import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const balanceModel = { exists: vi.fn() };
const productModel = { findOne: vi.fn() };
const setVariantBaseQuantity = vi.fn();

vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: balanceModel }));
vi.mock('@/models/catalog/Product', () => ({ default: productModel }));
vi.mock('@/services/inventory/variant-inventory-state', () => ({ setVariantBaseQuantity }));

function sessionResult(value: unknown) {
  const query = {
    session: vi.fn(),
    lean: vi.fn(),
    exec: vi.fn().mockResolvedValue(value),
  };
  query.session.mockReturnValue(query);
  query.lean.mockReturnValue(query);
  return query;
}

describe('catalog stock guard for WMS-managed variants', () => {
  const variantId = '507f1f77bcf86cd799439011';
  const session = {
    withTransaction: vi.fn(),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
  });

  it('retries the snapshot and blocks when a concurrent first receipt creates a balance', async () => {
    balanceModel.exists
      .mockReturnValueOnce(sessionResult(null))
      .mockReturnValueOnce(sessionResult({ _id: 'balance-1' }));
    productModel.findOne.mockReturnValue(
      sessionResult({ variants: [{ inventory: { trackingUnit: 'unit' } }] }),
    );
    const conflict = Object.assign(new Error('WriteConflict'), {
      errorLabels: ['TransientTransactionError'],
    });
    setVariantBaseQuantity.mockRejectedValueOnce(conflict);
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => {
      try {
        return await work();
      } catch (error) {
        if (
          (error as { errorLabels?: string[] }).errorLabels?.includes('TransientTransactionError')
        ) {
          return work();
        }
        throw error;
      }
    });

    const { setUnmanagedVariantBaseQuantity } =
      await import('@/services/inventory/unmanaged-variant-stock');
    await expect(setUnmanagedVariantBaseQuantity(variantId, 5)).rejects.toThrow(
      'توسط WMS مدیریت می‌شود',
    );

    expect(setVariantBaseQuantity).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('rejects fractional stock for unit tracking inside the transaction', async () => {
    balanceModel.exists.mockReturnValue(sessionResult(null));
    productModel.findOne.mockReturnValue(
      sessionResult({ variants: [{ inventory: { trackingUnit: 'unit' } }] }),
    );
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());

    const { setUnmanagedVariantBaseQuantity } =
      await import('@/services/inventory/unmanaged-variant-stock');
    await expect(setUnmanagedVariantBaseQuantity(variantId, 0.5)).rejects.toThrow('عدد صحیح');
    expect(setVariantBaseQuantity).not.toHaveBeenCalled();
  });

  it('allows fractional stock for continuous tracking units', async () => {
    balanceModel.exists.mockReturnValue(sessionResult(null));
    productModel.findOne.mockReturnValue(
      sessionResult({ variants: [{ inventory: { trackingUnit: 'kg' } }] }),
    );
    setVariantBaseQuantity.mockResolvedValue(0.5);
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());

    const { setUnmanagedVariantBaseQuantity } =
      await import('@/services/inventory/unmanaged-variant-stock');
    await expect(setUnmanagedVariantBaseQuantity(variantId, 0.5)).resolves.toBe(0.5);
    expect(setVariantBaseQuantity).toHaveBeenCalledWith(variantId, 0.5, {
      session,
      enforceReservationFloor: true,
      reason: 'catalog:manual-stock-set',
    });
  });
});
