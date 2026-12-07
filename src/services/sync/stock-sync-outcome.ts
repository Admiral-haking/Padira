import type { SyncOperationState } from './variant-sync-payload';

export type StockSyncOutcome = {
  status: 'succeeded' | 'pending' | 'failed';
  operationState: SyncOperationState;
  retryable: boolean;
  error?: string;
};

const pendingCodes = new Set([
  'timeout',
  'rate_limited',
  'network',
  'upstream',
  'readback_mismatch',
  'readback_missing',
  'readback_pending',
  'accepted_unverified',
]);

export function resolveStockSyncOutcome(input: {
  failureCode?: string;
  failureMessage?: string;
  readbackVerified: boolean;
  readbackMismatch: boolean;
}): StockSyncOutcome {
  if (input.failureCode && !pendingCodes.has(input.failureCode)) {
    return {
      status: 'failed',
      operationState: 'failed',
      retryable: false,
      error: input.failureMessage,
    };
  }

  if (input.readbackMismatch || !input.readbackVerified) {
    return {
      status: 'pending',
      operationState: 'pending_reconciliation',
      retryable: false,
      error: input.failureMessage ?? 'marketplace_readback_pending',
    };
  }

  return { status: 'succeeded', operationState: 'verified', retryable: false };
}
