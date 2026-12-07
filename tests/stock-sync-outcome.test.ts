import { describe, expect, it } from 'vitest';
import { resolveStockSyncOutcome } from '@/services/sync/stock-sync-outcome';

describe('resolveStockSyncOutcome', () => {
  it('requires verified readback for success', () => {
    expect(resolveStockSyncOutcome({ readbackVerified: true, readbackMismatch: false })).toEqual({
      status: 'succeeded',
      operationState: 'verified',
      retryable: false,
    });
  });

  it('parks a missing readback for reconciliation instead of counting a failure', () => {
    expect(
      resolveStockSyncOutcome({ readbackVerified: false, readbackMismatch: false }),
    ).toMatchObject({
      status: 'pending',
      operationState: 'pending_reconciliation',
      retryable: false,
    });
  });

  it('keeps transient failures pending reconciliation', () => {
    expect(
      resolveStockSyncOutcome({
        failureCode: 'timeout',
        failureMessage: 'timeout',
        readbackVerified: false,
        readbackMismatch: false,
      }),
    ).toMatchObject({
      status: 'pending',
      operationState: 'pending_reconciliation',
      retryable: false,
    });
  });

  it('keeps an upstream read-back-missing result pending', () => {
    expect(
      resolveStockSyncOutcome({
        failureCode: 'readback_missing',
        failureMessage: 'read-back delayed',
        readbackVerified: false,
        readbackMismatch: false,
      }),
    ).toMatchObject({ status: 'pending', operationState: 'pending_reconciliation' });
  });

  it('keeps validation failures failed', () => {
    expect(
      resolveStockSyncOutcome({
        failureCode: 'validation',
        failureMessage: 'invalid payload',
        readbackVerified: false,
        readbackMismatch: false,
      }),
    ).toEqual({
      status: 'failed',
      operationState: 'failed',
      retryable: false,
      error: 'invalid payload',
    });
  });
});
