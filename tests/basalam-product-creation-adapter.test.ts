import { describe, expect, it } from 'vitest';
import {
  buildBasalamVariantExpectations,
  buildBasalamVariantResults,
} from '@/services/basalaam/product-creation-adapter';

describe('Basalam product creation read-back', () => {
  const expected = buildBasalamVariantExpectations([
    { supplier_code: '۰۰۶-۰۰۰۳۴۰', price: 16000000, stock: 5, is_active: true },
    { supplier_code: '006-000341', price: 16000000, stock: 7, is_active: true },
  ]);

  it('verifies every variant by normalized supplier code and values', () => {
    const result = buildBasalamVariantResults(expected, {
      variants: [
        { id: 11, sku: '006-000340', price: 16000000, stock: 5, active: true },
        { id: 12, sku: '006-000341', price: 16000000, stock: 7, active: true },
      ],
    });
    expect(result.every((row) => row.readbackVerified)).toBe(true);
    expect(result[0]).toMatchObject({ targetVariantId: '11', status: 'verified' });
  });

  it('does not turn a price mismatch into success', () => {
    const result = buildBasalamVariantResults(expected, {
      variations: [{ id: 11, sku: '006-000340', price: 15900000, stock: 5, active: true }],
    });
    expect(result[0]).toMatchObject({
      readbackVerified: false,
      status: 'readback_mismatch',
      failureCategory: 'readback_mismatch',
    });
    expect(result[1]).toMatchObject({
      readbackVerified: false,
      status: 'pending_reconciliation',
      failureCategory: 'readback_missing',
    });
  });
});
