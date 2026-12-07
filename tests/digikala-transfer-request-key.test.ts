import { describe, expect, it } from 'vitest';
import { buildDigikalaTransferRequestKey } from '@/services/digikala/transfer-request-key';

describe('Digikala transfer request key', () => {
  it('deduplicates the same payload', () => {
    const variants = [
      { product_variant_id: 10, supplier_code: '006-1', price: 100, stock: 2, active: true },
    ];
    expect(buildDigikalaTransferRequestKey('store', '123', variants)).toBe(
      buildDigikalaTransferRequestKey('store', '123', variants),
    );
  });

  it('creates a new idempotency key when mutable transfer data changes', () => {
    const base = [
      { product_variant_id: 10, supplier_code: '006-1', price: 100, stock: 2, active: true },
    ];
    expect(buildDigikalaTransferRequestKey('store', '123', base)).not.toBe(
      buildDigikalaTransferRequestKey('store', '123', [{ ...base[0], stock: 3 }]),
    );
  });

  it('keeps keys independent across destinations', () => {
    const variants = [{ product_variant_id: 10, supplier_code: '006-1' }];
    expect(buildDigikalaTransferRequestKey('store-a', '123', variants)).not.toBe(
      buildDigikalaTransferRequestKey('store-b', '123', variants),
    );
  });

  it('keeps bulk transfer keys within the worker limit', () => {
    const variants = Array.from({ length: 100 }, (_, index) => ({
      product_variant_id: `variant-${index}`,
      supplier_code: `006-${String(index).padStart(6, '0')}`,
      price: 100000 + index,
      stock: index % 5,
      active: true,
    }));
    expect(buildDigikalaTransferRequestKey('store', '123', variants).length).toBeLessThanOrEqual(
      300,
    );
  });
});
