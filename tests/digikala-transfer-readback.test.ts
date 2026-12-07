import { describe, expect, it } from 'vitest';
import { verifyTransferReadback } from '@/services/digikala/transfer-readback';

describe('Digikala transfer read-back verification', () => {
  const expected = { stock: 2, priceRial: 4_950_000, active: true };

  it('requires stock and price instead of treating missing fields as success', () => {
    expect(verifyTransferReadback({ product_variant_id: 123 }, expected).verified).toBe(false);
  });

  it('verifies a complete matching destination record', () => {
    expect(
      verifyTransferReadback({ stock: 2, price: 4_950_000, is_active: true }, expected).verified,
    ).toBe(true);
  });

  it('uses the effective seller price when a base price is also returned', () => {
    expect(
      verifyTransferReadback(
        { stock: 2, price: 9_000_000, price_sale: 4_950_000, active: true },
        expected,
      ).verified,
    ).toBe(true);
  });

  it('reads nested seller payloads and the regular price field', () => {
    expect(
      verifyTransferReadback(
        { data: { seller: { stock: 2, price: 4_950_000, is_active: true } } },
        expected,
      ).verified,
    ).toBe(true);
  });

  it('rejects a mismatch even when the other fields match', () => {
    expect(
      verifyTransferReadback({ stock: 3, price: 4_950_000, active: true }, expected).verified,
    ).toBe(false);
    expect(
      verifyTransferReadback({ stock: 2, price: 4_000_000, active: true }, expected).verified,
    ).toBe(false);
  });

  it('allows APIs that omit active while still requiring stock and price', () => {
    expect(verifyTransferReadback({ stock: 2, price: 4_950_000 }, expected).verified).toBe(true);
  });
});
