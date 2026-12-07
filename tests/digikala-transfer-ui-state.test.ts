import { describe, expect, it } from 'vitest';
import {
  getTransferVariantKey,
  getTransferFieldSourceLabel,
  getTransferRowStatus,
  isTransferRetryable,
  summarizeTransferResults,
} from '@/services/digikala/transfer-ui-state';

describe('Digikala transfer UI state', () => {
  it('preserves terminal operation status during live polling', () => {
    expect(getTransferRowStatus('succeeded')).toBe('done');
    expect(getTransferRowStatus('failed')).toBe('error');
    expect(getTransferRowStatus('pending_reconciliation')).toBe('pending_reconciliation');
  });
  it('uses a stable destination/product/variant key', () => {
    expect(
      getTransferVariantKey({
        productId: 23029251,
        targetVendor: 'alma',
        product_variant_id: 84985649,
        supplier_code: '001-2845418',
      }),
    ).toBe('23029251:alma:84985649:001-2845418');
  });

  it('keeps pending separate from confirmed and fatal failures', () => {
    expect(
      summarizeTransferResults([
        { ok: true, readback: { verified: true } },
        { outcome: 'pending_reconciliation', ok: false },
        { outcome: 'failed', ok: false },
        { jobStatus: 'running', ok: false },
      ]),
    ).toEqual({
      total: 4,
      verified: 1,
      pending: 1,
      active: 1,
      failed: 1,
      blocked: 0,
      mismatched: 0,
      status: 'partial',
    });
  });

  it('does not mark HTTP 200 business failures as verified', () => {
    expect(
      summarizeTransferResults([
        { ok: false, status: 200, outcome: 'failed', readback: { verified: false } },
      ]).status,
    ).toBe('failed');
  });

  it('keeps preflight input blocks out of fatal transfer failures', () => {
    expect(
      summarizeTransferResults([
        { ok: false, outcome: 'blocked', code: 'TRANSFER_INPUT_REQUIRED' },
      ]),
    ).toMatchObject({ total: 1, verified: 0, blocked: 1, failed: 0, status: 'needs_input' });
  });

  it('only allows retry for safe retryable outcomes', () => {
    expect(isTransferRetryable({ safeToRetry: true, outcome: 'pending_reconciliation' })).toBe(
      true,
    );
    expect(isTransferRetryable({ safeToRetry: true, outcome: 'failed', code: 'VALIDATION' })).toBe(
      false,
    );
    expect(isTransferRetryable({ safeToRetry: false, outcome: 'failed', code: 'TIMEOUT' })).toBe(
      false,
    );
  });

  it('labels source provenance without leaking unknown values', () => {
    expect(getTransferFieldSourceLabel('deepseek_inferred')).toBe('DeepSeek');
    expect(getTransferFieldSourceLabel('digikala_source')).toBe('دیجی‌کالا مبدأ');
    expect(getTransferFieldSourceLabel(undefined)).toBe('نیازمند بررسی');
  });
});
