import { describe, expect, it } from 'vitest';
import { summarizeDigikalaTransferResult } from '@/services/digikala/transfer-result';

describe('Digikala transfer authentication failures', () => {
  it('classifies nested worker 502 unauthorized responses as auth failures', () => {
    const summary = summarizeDigikalaTransferResult(
      { error: 'digikala_transfer_chunk_http_502:{"error":"unauthorized"}' },
      2,
    );
    expect(summary.status).toBe('failed');
    expect(summary.result.failureCategory).toBe('auth');
  });
});
