import { describe, expect, it } from 'vitest';
import { buildCodeAssignments } from '@/services/marketplace/product-creation/codes-contract';

describe('marketplace product creation code assignments', () => {
  it('pairs only missing local variants with the reserved codes in row order', () => {
    expect(
      buildCodeAssignments({
        variants: [
          { id: 'v1', supplierCode: '' },
          { id: 'v2', supplierCode: 'OLD-000001' },
          { id: 'v3', supplierCode: '  ' },
        ],
        codes: ['NEW-000001', 'NEW-000002'],
      }),
    ).toEqual([
      { variantId: 'v1', code: 'NEW-000001' },
      { variantId: 'v3', code: 'NEW-000002' },
    ]);
  });

  it('does not assign a code to an unknown variant or overrun reserved codes', () => {
    expect(
      buildCodeAssignments({
        variants: [{ id: 'v1', supplierCode: '' }],
        codes: ['NEW-000001', 'NEW-000002'],
      }),
    ).toEqual([{ variantId: 'v1', code: 'NEW-000001' }]);
  });
});
