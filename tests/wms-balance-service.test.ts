import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const balanceModel = {
  findOne: vi.fn(),
  findById: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
};
const ensureBalanceIndexes = vi.fn().mockResolvedValue(undefined);
const applyMovement = vi.fn();

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: balanceModel,
  ensureWmsInventoryBalanceIndexes: ensureBalanceIndexes,
}));
vi.mock('@/models/wms/WmsMovement', () => ({
  ensureWmsMovementIndexes: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/wms/inventoryEngine', () => ({ applyMovement }));

function sessionLeanResult(value: unknown) {
  return {
    session: vi.fn().mockReturnValue({
      lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
    }),
  };
}

function leanResult(value: unknown) {
  return {
    lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
  };
}

describe('WMS balance editor safety', () => {
  const productId = '507f1f77bcf86cd799439010';
  const variantId = '507f1f77bcf86cd799439011';
  const balanceId = '507f191e810c19729de860eb';
  const baseInput = {
    productId,
    variantId,
    binCode: 'A-01',
    quantity: 5,
  };
  const existing = {
    _id: balanceId,
    productId,
    variantId,
    warehouseCode: 'MAIN',
    binCode: 'A-01',
    lotNo: null,
    serialNo: null,
    ownerCode: 'OWN',
    status: 'available',
    quantity: 5,
    reservedQuantity: 2,
  };
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    ensureBalanceIndexes.mockResolvedValue(undefined);
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());
    session.endSession.mockResolvedValue(undefined);
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
    applyMovement.mockResolvedValue({
      movementId: 'movement-1',
      productId,
      variantId,
      sku: 'SKU-1',
      barcode: 'BAR-1',
    });
  });

  it('preserves an active reservation without directly writing quantity fields', async () => {
    balanceModel.findOne.mockReturnValue(sessionLeanResult(existing));
    balanceModel.findOneAndUpdate.mockReturnValue(leanResult(existing));

    const { upsertBalance } = await import('@/services/wms/balanceService');
    const result = await upsertBalance(baseInput);

    expect(result).toMatchObject({ reservedQuantity: 2 });
    expect(applyMovement).not.toHaveBeenCalled();
    const identity = balanceModel.findOne.mock.calls[0][0];
    expect(identity).toMatchObject({ lotNo: null, serialNo: null, status: 'available' });
    const [, update] = balanceModel.findOneAndUpdate.mock.calls[0];
    expect(update.$set).not.toHaveProperty('quantity');
    expect(update.$set).not.toHaveProperty('reservedQuantity');
  });

  it('routes an absolute quantity delta through the movement engine in the same transaction', async () => {
    balanceModel.findOne.mockReturnValue(sessionLeanResult(existing));
    balanceModel.findOneAndUpdate.mockReturnValue(
      leanResult({ ...existing, quantity: 6, reservedQuantity: 2 }),
    );

    const { upsertBalance } = await import('@/services/wms/balanceService');
    await upsertBalance({ ...baseInput, quantity: 6, actorId: productId });

    expect(applyMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'adjustment',
        quantityDelta: 1,
        binCode: 'A-01',
        variantId,
        session,
      }),
    );
  });

  it('allows an existing balance to echo its current reserved quantity', async () => {
    balanceModel.findOne.mockReturnValue(sessionLeanResult(existing));
    balanceModel.findOneAndUpdate.mockReturnValue(leanResult(existing));

    const { upsertBalance } = await import('@/services/wms/balanceService');
    await expect(upsertBalance({ ...baseInput, reservedQuantity: 2 })).resolves.toMatchObject({
      reservedQuantity: 2,
    });
  });

  it('rejects direct edits to lifecycle-owned reservedQuantity', async () => {
    balanceModel.findOne.mockReturnValue(sessionLeanResult(existing));

    const { upsertBalance } = await import('@/services/wms/balanceService');
    await expect(upsertBalance({ ...baseInput, reservedQuantity: 0 })).rejects.toThrow(
      'چرخه رزرو/آزادسازی',
    );
    expect(applyMovement).not.toHaveBeenCalled();
  });

  it('rejects reserved stock greater than physical on-hand before opening a transaction', async () => {
    const { upsertBalance } = await import('@/services/wms/balanceService');
    await expect(upsertBalance({ ...baseInput, quantity: 1, reservedQuantity: 2 })).rejects.toThrow(
      'بیشتر باشد',
    );
    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  it('blocks an ambiguous direct status change instead of creating a second physical row', async () => {
    balanceModel.findOne
      .mockReturnValueOnce(sessionLeanResult(null))
      .mockReturnValueOnce(sessionLeanResult(existing));

    const { upsertBalance } = await import('@/services/wms/balanceService');
    await expect(upsertBalance({ ...baseInput, status: 'blocked' })).rejects.toThrow(
      'تغییر مستقیم وضعیت',
    );
    expect(applyMovement).not.toHaveBeenCalled();
    expect(balanceModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects deleting a balance that still owns a reservation', async () => {
    balanceModel.findById.mockReturnValue(
      sessionLeanResult({ ...existing, reservedQuantity: 0.5 }),
    );

    const { deleteBalance } = await import('@/services/wms/balanceService');
    await expect(deleteBalance({ id: balanceId })).rejects.toThrow('رزرو فعال');
    expect(applyMovement).not.toHaveBeenCalled();
    expect(balanceModel.findOneAndDelete).not.toHaveBeenCalled();
  });

  it('audits positive-stock deletion as a negative movement in the delete transaction', async () => {
    balanceModel.findById.mockReturnValue(
      sessionLeanResult({ ...existing, quantity: 3, reservedQuantity: 0 }),
    );
    balanceModel.findOneAndDelete.mockReturnValue(
      leanResult({ ...existing, quantity: 0, reservedQuantity: 0 }),
    );

    const { deleteBalance } = await import('@/services/wms/balanceService');
    await deleteBalance({ id: balanceId, actorId: productId });

    expect(applyMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'adjustment',
        quantityDelta: -3,
        variantId,
        binCode: 'A-01',
        session,
      }),
    );
    expect(balanceModel.findOneAndDelete.mock.calls[0][1]).toEqual({ session });
  });
});
