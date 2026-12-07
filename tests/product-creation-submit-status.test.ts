import { describe, expect, it } from 'vitest';
import {
  getProductCreationSubmitToast,
  hasVerifiedProductCreationReadback,
} from '@/views/admin/marketplace-product-creation/product-creation-submit-status';

describe('product creation submit read-back gate', () => {
  it('requires every returned variant to have read-back evidence', () => {
    expect(
      hasVerifiedProductCreationReadback({
        variantResults: [{ readback: { verified: true } }, { readbackVerified: true }],
      }),
    ).toBe(true);
    expect(
      hasVerifiedProductCreationReadback({
        variantResults: [{ readback: { verified: true } }, { readback: { verified: false } }],
      }),
    ).toBe(false);
  });

  it('does not treat an operation id or status as success evidence', () => {
    expect(hasVerifiedProductCreationReadback({ operationId: 'op-1', status: 'verified' })).toBe(
      false,
    );
    expect(
      getProductCreationSubmitToast({ operationId: 'op-1', status: 'pending_reconciliation' }),
    ).toMatchObject({
      severity: 'warning',
    });
  });

  it('classifies permanent submit failure as an error without claiming success', () => {
    expect(getProductCreationSubmitToast({ status: 'failed' })).toMatchObject({
      severity: 'error',
    });
  });
});
