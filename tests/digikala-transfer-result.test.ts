import { describe, expect, it } from 'vitest';
import {
  isVerifiedTransferVariant,
  getDigikalaVariantOutcome,
  normalizeDigikalaTransferStatus,
  summarizeDigikalaTransferResult,
  summarizeDigikalaTransferJob,
  resolveTransferTransportStatus,
  isUncertainDigikalaTransferResult,
} from '@/services/digikala/transfer-result';
import { summarizeTransferResults } from '@/services/digikala/transfer-ui-state';

describe('Digikala transfer job result summary', () => {
  it('preserves timeout_unknown instead of converting it to failed', () => {
    expect(
      normalizeDigikalaTransferStatus('succeeded', { businessStatus: 'timeout_unknown' }),
    ).toBe('timeout_unknown');
  });
  it('shows a failed worker request without a result as failed immediately', () => {
    const summary = summarizeDigikalaTransferJob('failed', undefined, 'fetch failed', 1);
    expect(summary.status).toBe('failed');
    expect(summary.result.error).toBe('fetch failed');
    expect(summary.result.failureCategory).toBe('transport');
  });
  it('keeps an accepted job pending when the worker has no result yet', () => {
    expect(summarizeDigikalaTransferResult(undefined, 3).status).toBe('pending');
  });

  it('does not call partial results successful', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [{ readback: { verified: true } }, { ok: false, error: 'timeout' }],
      },
      2,
    );
    expect(summary.status).toBe('partial');
    expect(summary.verified).toBe(1);
  });

  it('requires every expected variant to have verified read-back', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [{ readback: { verified: true } }],
      },
      2,
    );
    expect(summary.status).toBe('partial');
  });

  it('reports complete verified transfer as successful', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [{ readback: { verified: true } }, { readback: { verified: true } }],
      },
      2,
    );
    expect(summary.status).toBe('succeeded');
    expect(summary.verified).toBe(2);
  });

  it('does not trust a local ok flag without destination read-back', () => {
    expect(isVerifiedTransferVariant({ ok: true })).toBe(false);
  });

  it('does not count an existing variant when its read-back mismatches', () => {
    expect(
      isVerifiedTransferVariant({
        created: 'readback_mismatch',
        readback: { verified: false },
      }),
    ).toBe(false);
  });

  it('classifies completed transport with missing read-back as reconciliation pending', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [{ created: 'readback_missing', readback: { verified: false } }],
      },
      1,
    );
    expect(summary.status).toBe('pending_reconciliation');
    expect(summary.result.businessStatus).toBe('pending_reconciliation');
    expect(summary.result.failureCategory).toBe('readback');
  });

  it('keeps an accepted creation with a timed-out read-back pending reconciliation', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [
          { created: 'readback_pending', readback: { verified: false, pending: true } },
        ],
      },
      1,
    );
    expect(summary.status).toBe('pending_reconciliation');
    expect(summary.result.failureCategory).toBe('readback');
  });

  it('classifies pending read-back without a created marker as reconciliation pending', () => {
    expect(getDigikalaVariantOutcome({ readback: { pending: true } })).toBe(
      'pending_reconciliation',
    );
  });

  it('classifies accepted_unverified as reconciliation pending', () => {
    expect(getDigikalaVariantOutcome({ created: 'accepted_unverified' })).toBe(
      'pending_reconciliation',
    );
  });

  it('summarizes accepted_unverified as reconciliation pending', () => {
    expect(
      summarizeDigikalaTransferResult({ variantResults: [{ created: 'accepted_unverified' }] }, 1)
        .status,
    ).toBe('pending_reconciliation');
  });

  it('classifies a deterministic validation result as failed, not timeout', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [{ created: 'validation_failed', error: 'رنگ معتبر نیست' }],
      },
      1,
    );
    expect(summary.status).toBe('failed');
    expect(summary.result.failureCategory).toBe('validation');
  });

  it('classifies an upstream HTTP status when the provider omits it from the error text', () => {
    const summary = summarizeDigikalaTransferResult(
      { variantResults: [{ status: 500, created: 'failed', error: 'مشکلی در سرور' }] },
      1,
    );
    expect(summary.result.failureCategory).toBe('upstream');
  });

  it('preserves a real upstream status instead of inventing HTTP 422', () => {
    expect(resolveTransferTransportStatus(503, 422)).toBe(503);
    expect(resolveTransferTransportStatus(undefined, 422)).toBe(422);
  });

  it('does not hide a definitive failure behind a pending read-back row', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        variantResults: [
          { created: 'readback_pending', readback: { verified: false, pending: true } },
          { status: 503, created: 'failed', error: 'upstream unavailable' },
        ],
      },
      2,
    );
    expect(summary.status).toBe('failed');
    expect(summary.result.failureCategory).toBe('upstream');
  });

  it('treats a missing variant row in a partial operation as reconciliation pending', () => {
    expect(
      isUncertainDigikalaTransferResult({ status: 'partial', error: 'missing variant result' }),
    ).toBe(true);
    expect(
      isUncertainDigikalaTransferResult({ status: 'failed', error: 'validation failed' }),
    ).toBe(false);
  });

  it('normalizes worker transport status using the persisted business result', () => {
    expect(
      normalizeDigikalaTransferStatus('succeeded', {
        businessStatus: 'pending_reconciliation',
      }),
    ).toBe('pending_reconciliation');
    expect(normalizeDigikalaTransferStatus('failed', undefined)).toBe('failed');
    expect(
      normalizeDigikalaTransferStatus('succeeded', {
        businessStatus: 'succeeded',
      }),
    ).toBe('succeeded');
  });

  it('does not show an active row as running when another row already failed', () => {
    expect(
      summarizeTransferResults([
        { jobStatus: 'running' },
        { outcome: 'failed', code: 'VALIDATION', safeToRetry: false },
      ]).status,
    ).toBe('partial');
  });
});
