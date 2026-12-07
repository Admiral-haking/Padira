import { describe, expect, it } from 'vitest';
import {
  normalizeDigikalaPackageDimensions,
  validateDigikalaPackageDimensions,
  validateDigikalaTransferRows,
} from '@/services/digikala/transfer-form-validation';

const row = (
  overrides: Partial<Parameters<typeof validateDigikalaTransferRows>[0][number]> = {},
) => ({
  product_variant_id: 12,
  price: '5500000',
  stock: '2',
  seller_code: '001-2845263',
  ...overrides,
});

describe('Digikala transfer form validation', () => {
  it('requires a destination-ready row', () => {
    expect(validateDigikalaTransferRows([]).valid).toBe(false);
    expect(validateDigikalaTransferRows([]).summary).toContain('حداقل');
  });

  it('rejects invalid price and fractional or negative stock', () => {
    const result = validateDigikalaTransferRows([
      row({ price: '0', stock: '-1' }),
      row({ product_variant_id: 13, price: '5500000', stock: '1.5', seller_code: '001-2845264' }),
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors['12']).toMatchObject({
      price: expect.any(String),
      stock: expect.any(String),
    });
    expect(result.errors['13']?.stock).toBeTruthy();
  });

  it('rejects duplicate seller identities and accepts zero stock', () => {
    const duplicate = validateDigikalaTransferRows([row(), row({ product_variant_id: 13 })]);
    expect(duplicate.errors['13']?.seller_code).toContain('تکراری');

    expect(validateDigikalaTransferRows([row({ stock: '0' })]).valid).toBe(true);
  });

  it('requires the real destination theme identity after rules are loaded', () => {
    const result = validateDigikalaTransferRows([row()], { variantTheme: 'colored' });
    expect(result.valid).toBe(false);
    expect(result.errors['12']?.color_id).toContain('شناسه');
    expect(
      validateDigikalaTransferRows([row({ color_id: '3' })], { variantTheme: 'colored' }).valid,
    ).toBe(true);
  });

  it('accepts localized positive package dimensions and rejects missing or non-positive values', () => {
    const normalized = normalizeDigikalaPackageDimensions({
      weight: '۱۲٫۵',
      width: '۱۰',
      length: '۲۰',
      height: '۳',
    });
    expect(normalized).toEqual({ weight: 12.5, width: 10, length: 20, height: 3 });
    expect(validateDigikalaPackageDimensions(normalized, true)).toEqual([]);
    expect(
      validateDigikalaPackageDimensions(
        { weight: 0, width: -1, length: 'x', height: undefined },
        true,
      ),
    ).toHaveLength(4);
  });
});
