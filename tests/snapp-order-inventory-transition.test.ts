import { describe, expect, it } from 'vitest';
import { buildSnpInventoryTransition } from '@/services/snapp/sync-orders';

describe('Snapp inventory transition identity', () => {
  it('reuses a key for a retry but creates new keys across a quantity cycle', () => {
    const initial = buildSnpInventoryTransition({
      currentRevision: 0,
      fromQuantity: 0,
      toQuantity: 2,
    });
    const retry = buildSnpInventoryTransition({
      currentRevision: 0,
      fromQuantity: 0,
      toQuantity: 2,
    });
    const partialCancel = buildSnpInventoryTransition({
      currentRevision: initial.nextRevision,
      fromQuantity: 2,
      toQuantity: 1,
    });
    const quantityIncrease = buildSnpInventoryTransition({
      currentRevision: partialCancel.nextRevision,
      fromQuantity: 1,
      toQuantity: 2,
    });
    const samePartialCancelAgain = buildSnpInventoryTransition({
      currentRevision: quantityIncrease.nextRevision,
      fromQuantity: 2,
      toQuantity: 1,
    });

    expect(retry.operationVersion).toBe(initial.operationVersion);
    expect(
      new Set([
        initial.operationVersion,
        partialCancel.operationVersion,
        quantityIncrease.operationVersion,
        samePartialCancelAgain.operationVersion,
      ]).size,
    ).toBe(4);
    expect(samePartialCancelAgain.operationVersion).not.toBe(partialCancel.operationVersion);
  });
});
