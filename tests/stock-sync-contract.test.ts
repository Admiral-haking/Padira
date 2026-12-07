import { describe, expect, it } from 'vitest';
import {
  hasVerifiedStockReadback,
  isTransientStockFailure,
  stockPayloadFingerprint,
  stockTargetFingerprint,
  stockTargetKey,
} from '@/services/sync/stock-sync-contract';

const base = {
  variantId: '  variant-1 ',
  service: 'dgk' as const,
  vendorId: ' vendor-1 ',
  barcode: ' SKU-1 ',
  remoteId: '42',
};

describe('stock sync contract', () => {
  it('uses a stable target key independent of whitespace', () => {
    expect(stockTargetKey(base)).toBe('variant-1:dgk:vendor-1:SKU-1:42');
    expect(stockTargetKey({ ...base, barcode: 'SKU-1' })).toBe(stockTargetKey(base));
  });

  it('coalesces equal desired states and separates changed quantities', () => {
    expect(stockTargetFingerprint({ ...base, stock: 4 })).toBe(
      stockTargetFingerprint({ ...base, stock: 4 }),
    );
    expect(stockTargetFingerprint({ ...base, stock: 5 })).not.toBe(
      stockTargetFingerprint({ ...base, stock: 4 }),
    );
  });

  it('coalesces variant-level outbox events with the same desired stock', () => {
    expect(stockPayloadFingerprint({ variantId: 'v1', barcode: 'sku', stock: 4 })).toBe(
      stockPayloadFingerprint({ variantId: ' v1 ', barcode: ' sku ', stock: 4 }),
    );
    expect(stockPayloadFingerprint({ variantId: 'v1', barcode: 'sku', stock: 5 })).not.toBe(
      stockPayloadFingerprint({ variantId: 'v1', barcode: 'sku', stock: 4 }),
    );
  });

  it('keeps retry classification narrow', () => {
    expect(isTransientStockFailure('rate_limited')).toBe(true);
    expect(isTransientStockFailure('timeout')).toBe(true);
    expect(isTransientStockFailure('validation')).toBe(false);
    expect(isTransientStockFailure(undefined)).toBe(false);
  });

  it('accepts only explicit provider read-back evidence', () => {
    expect(hasVerifiedStockReadback({ readback: { verified: true } })).toBe(true);
    expect(hasVerifiedStockReadback({ ok: true })).toBe(false);
    expect(hasVerifiedStockReadback({ readback: { verified: false } })).toBe(false);
  });
});
