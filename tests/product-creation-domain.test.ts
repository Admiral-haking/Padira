import { describe, expect, it } from 'vitest';
import {
  classifyProductCreationFailure,
  deriveProductCreationOperationStatus,
  normalizeProductCreationDraft,
  validateProductCreationDraft,
  buildProductCreationRequestKey,
} from '../src/domain/product-creation';

describe('product creation domain contract', () => {
  it('normalizes Persian numbers, supplier codes and variant values', () => {
    const draft = normalizeProductCreationDraft({
      name: '  شال  ',
      vendorId: '  vendor-a ',
      categoryId: '۱۲۳',
      variants: [{ supplierCode: ' 001-000340 ', price: '۱۶۰۰۰۰۰', stock: '۲' }],
    });

    expect(draft).toMatchObject({
      name: 'شال',
      vendorId: 'vendor-a',
      categoryId: '123',
      variants: [{ supplierCode: '001-000340', price: 1600000, stock: 2 }],
    });
  });

  it('normalizes and persists unique destinations in a draft snapshot', () => {
    const draft = normalizeProductCreationDraft({
      name: 'کالا',
      vendorId: 'primary',
      categoryId: '10',
      destinations: [
        { platform: 'digikala', vendorId: ' primary ', categoryId: '۱۰' },
        { platform: 'basalaam', vendorId: 'shop-2', categoryId: '۲۰' },
        { platform: 'basalaam', vendorId: 'shop-2', categoryId: '۲۰' },
      ],
    });

    expect(draft.destinations).toEqual([
      { platform: 'digikala', vendorId: 'primary', categoryId: '10' },
      { platform: 'basalaam', vendorId: 'shop-2', categoryId: '20' },
    ]);
  });

  it('rejects duplicate supplier codes and missing required marketplace fields', () => {
    const issues = validateProductCreationDraft({
      platform: 'digikala',
      categoryTheme: 'colored',
      name: '',
      vendorId: '',
      categoryId: '',
      variants: [
        { supplierCode: '001-000340', price: 1600000, stock: 2, colorId: '10' },
        { supplierCode: '001-000340', price: 0, stock: -1 },
      ],
      imageUrls: [],
    });

    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        'name_required',
        'vendor_required',
        'category_required',
        'duplicate_supplier_code',
        'price_invalid',
        'stock_invalid',
        'color_required',
        'image_required',
      ]),
    );
  });

  it('does not mark accepted or mismatched variants as verified', () => {
    expect(
      deriveProductCreationOperationStatus([
        { status: 'accepted_unverified', readbackVerified: false },
        { status: 'readback_mismatch', readbackVerified: false },
      ]),
    ).toBe('pending_reconciliation');

    expect(
      deriveProductCreationOperationStatus([
        { status: 'verified', readbackVerified: true },
        { status: 'failed', readbackVerified: false },
      ]),
    ).toBe('partial');
  });

  it('classifies permanent and transient provider failures without guessing', () => {
    expect(classifyProductCreationFailure({ httpStatus: 400 })).toMatchObject({
      category: 'validation',
      retryable: false,
    });
    expect(classifyProductCreationFailure({ httpStatus: 429 })).toMatchObject({
      category: 'rate_limit',
      retryable: true,
    });
    expect(classifyProductCreationFailure({ error: new Error('ETIMEDOUT') })).toMatchObject({
      category: 'network',
      retryable: true,
    });
  });

  it('builds the same idempotency key regardless of destination order', () => {
    const first = buildProductCreationRequestKey({
      sourceProductId: 'p1',
      payload: { name: 'x', variants: [{ supplierCode: '001-1' }] },
      destinations: [
        { platform: 'digikala', vendorId: 'b', categoryId: '2' },
        { platform: 'basalaam', vendorId: 'a', categoryId: '1' },
      ],
    });
    const second = buildProductCreationRequestKey({
      sourceProductId: 'p1',
      payload: { name: 'x', variants: [{ supplierCode: '001-1' }] },
      destinations: [
        { platform: 'basalaam', vendorId: 'a', categoryId: '1' },
        { platform: 'digikala', vendorId: 'b', categoryId: '2' },
      ],
    });
    expect(first).toBe(second);
  });
});
