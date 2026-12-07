import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const applyMovement = vi.fn();
const ensureBalanceIndexes = vi.fn().mockResolvedValue(undefined);
const ensureMovementIndexes = vi.fn().mockResolvedValue(undefined);

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  ensureWmsInventoryBalanceIndexes: ensureBalanceIndexes,
}));
vi.mock('@/models/wms/WmsMovement', () => ({
  ensureWmsMovementIndexes: ensureMovementIndexes,
}));
vi.mock('@/services/wms/inventoryEngine', () => ({ applyMovement }));

describe('WMS bin transfer', () => {
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    ensureBalanceIndexes.mockResolvedValue(undefined);
    ensureMovementIndexes.mockResolvedValue(undefined);
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());
    session.endSession.mockResolvedValue(undefined);
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
  });

  it('runs both decimal transfer legs in one transaction with stable operation keys', async () => {
    applyMovement
      .mockResolvedValueOnce({ movementId: 'out', quantityDelta: -0.5 })
      .mockResolvedValueOnce({ movementId: 'in', quantityDelta: 0.5 });

    const { transferStock } = await import('@/services/wms/wmsService');
    const result = await transferStock({
      barcode: 'weighted-item',
      quantity: 0.5,
      fromBinCode: 'A-01',
      toBinCode: 'A-02',
      idempotencyKey: 'order-1:transfer',
    });

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(applyMovement).toHaveBeenCalledTimes(2);
    expect(applyMovement.mock.calls[0][0]).toMatchObject({
      quantityDelta: -0.5,
      idempotencyKey: 'order-1:transfer:out',
      context: 'transfer',
      session,
    });
    expect(applyMovement.mock.calls[1][0]).toMatchObject({
      quantityDelta: 0.5,
      idempotencyKey: 'order-1:transfer:in',
      context: 'transfer',
      session,
    });
    expect(result).toMatchObject({ from: { movementId: 'out' }, to: { movementId: 'in' } });
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('rejects a blank direct-service operation key before opening a transaction', async () => {
    const { transferStock } = await import('@/services/wms/wmsService');

    await expect(
      transferStock({
        barcode: 'weighted-item',
        quantity: 0.5,
        fromBinCode: 'A-01',
        toBinCode: 'A-02',
        idempotencyKey: '   ',
      }),
    ).rejects.toThrow('کلید تکرار');
    expect(mongoose.startSession).not.toHaveBeenCalled();
    expect(applyMovement).not.toHaveBeenCalled();
  });
});
