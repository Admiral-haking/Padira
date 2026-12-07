import { describe, expect, it } from 'vitest';
import { summarizeDigikalaTransferResult } from '@/services/digikala/transfer-result';

describe('Digikala business result semantics', () => {
  it('does not treat HTTP 200 business failure as success', () => {
    const summary = summarizeDigikalaTransferResult(
      {
        businessStatus: 'failed',
        variantResults: [
          { created: 'validation_failed', status: 200, readback: { verified: false } },
        ],
      },
      1,
    );
    expect(summary.status).toBe('failed');
    expect(summary.result.businessStatus).toBe('failed');
  });

  it('requires read-back for an already existing variant', () => {
    const summary = summarizeDigikalaTransferResult(
      { variantResults: [{ created: 'already_exists', status: 200 }] },
      1,
    );
    expect(summary.status).toBe('failed');
  });
});
