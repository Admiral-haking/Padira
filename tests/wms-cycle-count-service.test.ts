import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const balanceModel = { findOne: vi.fn() };
const applyMovement = vi.fn();

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: balanceModel,
  ensureWmsInventoryBalanceIndexes: vi.fn().mockResolvedValue(undefined),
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

describe('WMS cycle-count concurrency', () => {
  const variantId = '507f1f77bcf86cd799439011';
  const session = {
    withTransaction: vi.fn(),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
  });

  it('re-reads the absolute target when a concurrent receipt causes a write conflict', async () => {
    balanceModel.findOne
      .mockReturnValueOnce(sessionLeanResult({ variantId, quantity: 10 }))
      .mockReturnValueOnce(sessionLeanResult({ variantId, quantity: 12 }));
    const transientConflict = Object.assign(new Error('WriteConflict'), {
      errorLabels: ['TransientTransactionError'],
    });
    applyMovement
      .mockRejectedValueOnce(transientConflict)
      .mockResolvedValueOnce({ movementId: 'movement-2' });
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

    const { applyCycleCount } = await import('@/services/wms/cycleCountService');
    const result = await applyCycleCount([{ variantId, binCode: 'A-01', countedQuantity: 8 }]);

    expect(applyMovement).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ quantityDelta: -2, session }),
    );
    expect(applyMovement).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ quantityDelta: -4, session }),
    );
    expect(result.results[0]).toMatchObject({ systemQuantity: 12, countedQuantity: 8, diff: -4 });
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
