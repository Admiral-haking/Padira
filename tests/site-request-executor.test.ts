import { describe, expect, it } from 'vitest';
import {
  getSiteRequestDisplayStatus,
  getSiteRequestFailureStatus,
} from '@/services/sync/site-request-executor';

describe('site request transfer status', () => {
  it('keeps an accepted transfer pending when read-back is missing', () => {
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', {
        variantResults: [{ created: 'readback_missing', readback: { verified: false } }],
      }),
    ).toBe('pending_reconciliation');
  });

  it('reports partial when only some transfer variants are verified', () => {
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', {
        variantResults: [
          { readback: { verified: true } },
          { created: 'validation_failed', error: 'رنگ معتبر نیست' },
        ],
      }),
    ).toBe('partial');
  });

  it('reports success only when every transfer variant is verified', () => {
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', {
        variantResults: [{ readback: { verified: true } }],
      }),
    ).toBe('succeeded');
  });

  it('does not treat a transfer result without variant evidence as success', () => {
    expect(getSiteRequestDisplayStatus('digikala-transfer-chunk', {})).toBe(
      'pending_reconciliation',
    );
  });

  it('does not trust a persisted succeeded flag without read-back rows', () => {
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', { businessStatus: 'succeeded' }),
    ).toBe('pending_reconciliation');
  });

  it('preserves explicit partial and failed business outcomes', () => {
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', {
        businessStatus: 'partial',
      }),
    ).toBe('partial');
    expect(
      getSiteRequestDisplayStatus('digikala-transfer-chunk', {
        businessStatus: 'failed',
      }),
    ).toBe('failed');
  });

  it('keeps a timed out read-back transfer pending for manual reconciliation', () => {
    expect(
      getSiteRequestFailureStatus('digikala-transfer-chunk', new Error('request timeout')),
    ).toBe('pending_reconciliation');
    expect(
      getSiteRequestFailureStatus('digikala-transfer-chunk', new Error('validation failed')),
    ).toBe('failed');
  });
});
