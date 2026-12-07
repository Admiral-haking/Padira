import { describe, expect, it } from 'vitest';

import {
  buildDigikalaTransferOperationFingerprint,
  buildDigikalaTransferOperationRequestKey,
  digikalaTransferStageForStatus,
  safeToRetryDigikalaTransfer,
  validateDigikalaTransferPreflight,
} from '@/services/digikala/transfer-operation-contract';

const variant = {
  product_variant_id: 10,
  supplier_code: 'A-1',
  price: 100,
  stock: 2,
  active: true,
};

describe('Digikala transfer operation contract', () => {
  it('deduplicates the same business payload independent of object key order', () => {
    const left = buildDigikalaTransferOperationFingerprint({
      sourceVendorId: 'source',
      targetVendorId: 'target',
      productId: '42',
      variants: [{ ...variant, size_guide: [{ id: '9', value: 27 }] }],
    });
    const right = buildDigikalaTransferOperationFingerprint({
      sourceVendorId: 'source',
      targetVendorId: 'target',
      productId: '42',
      variants: [{ size_guide: [{ value: 27, id: '9' }], ...variant }],
    });
    expect(left).toBe(right);
    expect(
      buildDigikalaTransferOperationRequestKey({
        targetVendorId: 'target',
        productId: '42',
        variants: [variant],
      }),
    ).toContain('site:digikala-transfer-operation:target:42:');
  });

  it('deduplicates double-clicks for one retry but never collapses a retry into its parent', () => {
    const input = { targetVendorId: 'target', productId: '42', variants: [variant] };
    const original = buildDigikalaTransferOperationRequestKey(input);
    const retry = buildDigikalaTransferOperationRequestKey({ ...input, retryOf: 'operation-1' });
    expect(retry).not.toBe(original);
    expect(buildDigikalaTransferOperationRequestKey({ ...input, retryOf: 'operation-1' })).toBe(
      retry,
    );
    expect(buildDigikalaTransferOperationRequestKey({ ...input, retryOf: 'operation-2' })).not.toBe(
      retry,
    );
  });

  it('fails closed when destination rules could not be read', () => {
    const issues = validateDigikalaTransferPreflight({
      preflight: {
        checkedAt: new Date().toISOString(),
        canSell: true,
        variantTheme: 'colored',
        sizeGuide: { required: false, fields: [] },
        warning: 'destination unavailable',
      },
      variants: [variant],
    });
    expect(issues).toEqual([expect.objectContaining({ code: 'destination_rules_unavailable' })]);
  });

  it('allows the explicit assignment phase to fetch rules that Digikala defers', () => {
    const issues = validateDigikalaTransferPreflight({
      preflight: {
        checkedAt: new Date().toISOString(),
        canSell: true,
        variantTheme: 'sized',
        rulesDeferredUntilAssignment: true,
        sizeGuide: { required: false, fields: [] },
        warning: 'مقصد قوانین را پس از ثبت اولیهٔ کالا ارائه می‌کند',
      },
      variants: [variant],
    });
    expect(issues).toEqual([]);
  });

  it('identifies the exact variant missing an authoritative size-guide value', () => {
    const issues = validateDigikalaTransferPreflight({
      preflight: {
        checkedAt: new Date().toISOString(),
        canSell: true,
        variantTheme: 'sized',
        sizeGuide: {
          required: true,
          fields: [{ id: 9, title: 'طول کف پا', required: true }],
        },
      },
      variants: [variant, { ...variant, supplier_code: 'A-2', size_guide: [{ id: 9, value: 27 }] }],
    });
    expect(issues).toEqual([
      expect.objectContaining({ variantKey: 'A-1', code: 'size_guide_incomplete' }),
    ]);
  });

  it('does not require a generic size guide for a colour-only destination theme', () => {
    const issues = validateDigikalaTransferPreflight({
      preflight: {
        checkedAt: new Date().toISOString(),
        canSell: true,
        variantTheme: 'colored',
        sizeGuide: {
          required: true,
          fields: [{ id: 9, title: 'طول کف پا', required: true }],
        },
      },
      variants: [variant],
    });

    expect(issues).toEqual([]);
  });

  it('never calls an uncertain post-write result safe to retry', () => {
    expect(safeToRetryDigikalaTransfer({ status: 'pending_reconciliation' })).toBe(false);
    expect(
      safeToRetryDigikalaTransfer({ status: 'failed', created: 'readback_mismatch', sent: true }),
    ).toBe(false);
    expect(
      safeToRetryDigikalaTransfer({ status: 'failed', created: 'validation_failed', sent: false }),
    ).toBe(true);
    expect(digikalaTransferStageForStatus('pending_reconciliation')).toBe('reading_back');
  });
});
