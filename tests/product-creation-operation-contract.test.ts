import { describe, expect, it } from 'vitest';
import {
  normalizeProductCreationOperationResult,
  summarizeProductCreationOperation,
} from '@/domain/product-creation/operation';

describe('product creation operation contract', () => {
  it('keeps a read-back mismatch non-verified and preserves expected/observed values', () => {
    const result = normalizeProductCreationOperationResult({
      operationId: 'op-1',
      destinations: [
        {
          destination: { platform: 'digikala', vendorId: 'vendor-a', categoryId: '9415' },
          jobId: 'job-a',
          status: 'succeeded',
          result: {
            variantResults: [
              {
                supplier_code: ' 001-9 ',
                product_variant_id: 10,
                created: 'readback_mismatch',
                readback: {
                  verified: false,
                  observedStock: 1,
                  expectedStock: 2,
                  observedPrice: 99,
                  expectedPrice: 100,
                },
              },
            ],
          },
        },
      ],
    });

    expect(result.status).toBe('failed');
    expect(result.summary.verified).toBe(0);
    expect(result.summary.mismatched).toBe(1);
    expect(result.destinations[0]?.variants[0]).toMatchObject({
      supplierCode: '001-9',
      status: 'readback_mismatch',
      readbackVerified: false,
      expected: { stock: 2, price: 100 },
      observed: { stock: 1, price: 99 },
    });
  });

  it('reports each destination independently and verifies only explicit read-back evidence', () => {
    const result = normalizeProductCreationOperationResult({
      operationId: 'op-2',
      destinations: [
        {
          destination: { platform: 'digikala', vendorId: 'a', categoryId: '1' },
          jobId: 'job-a',
          status: 'succeeded',
          result: {
            variantResults: [
              {
                supplier_code: 'A-1',
                created: 'created',
                readback: { verified: true, inventory: 3, price: 120 },
              },
            ],
          },
        },
        {
          destination: { platform: 'digikala', vendorId: 'b', categoryId: '1' },
          jobId: 'job-b',
          status: 'pending_reconciliation',
          result: {
            variantResults: [
              { supplier_code: 'B-1', created: 'readback_missing', readback: { verified: false } },
            ],
          },
        },
      ],
    });

    expect(result.status).toBe('partial');
    expect(result.summary).toMatchObject({ total: 2, verified: 1, pending: 1, failed: 0 });
    expect(result.destinations.map((destination) => destination.status)).toEqual([
      'verified',
      'pending_reconciliation',
    ]);
  });

  it('does not treat an empty operation as success', () => {
    expect(summarizeProductCreationOperation([])).toEqual({
      total: 0,
      verified: 0,
      pending: 0,
      failed: 0,
      mismatched: 0,
      status: 'blocked',
    });
  });
});
