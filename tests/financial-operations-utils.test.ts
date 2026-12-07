import { describe, expect, it } from 'vitest';
import { buildOperationsUrl } from '@/views/admin/accounting/financial-operations-utils';

describe('financial operations URL builder', () => {
  it('preserves the optional reporting range', () => {
    expect(buildOperationsUrl('json', '2026-01-01', '2026-01-31')).toBe(
      '/api/admin/accounting/operations?format=json&from=2026-01-01&to=2026-01-31',
    );
  });

  it('omits absent range values', () => {
    expect(buildOperationsUrl('journal-csv')).toBe(
      '/api/admin/accounting/operations?format=journal-csv',
    );
  });
});
