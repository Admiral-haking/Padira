import { describe, expect, it } from 'vitest';
import {
  classifySnappUpdateResponse,
  compareSnappProduct,
  getSnappProductCreationCapabilities,
} from '@/services/snapp/product-adapter';

describe('Snapp product adapter', () => {
  it('treats a 200 response with rejected rows as partial', () => {
    expect(
      classifySnappUpdateResponse({
        status: true,
        data: [
          { sku: 'A', status: true },
          { sku: 'B', status: false, messages: ['نامعتبر'] },
        ],
      }),
    ).toMatchObject({ accepted: false, status: 'partial', rejected: [{ sku: 'B' }] });
  });

  it('requires an actual read-back for success', () => {
    expect(
      compareSnappProduct(
        { sku: 'A', price: 100, stock: 2 },
        { data: { id: '1', sku: 'A', price: 99, stock: 2 } },
      ),
    ).toMatchObject({
      readbackVerified: false,
      status: 'readback_mismatch',
      mismatchedFields: ['price'],
    });
    expect(
      compareSnappProduct(
        { sku: 'A', price: 100, stock: 2 },
        { data: { id: '1', sku: 'A', price: 100, stock: 1 } },
      ),
    ).toMatchObject({
      readbackVerified: false,
      status: 'readback_mismatch',
      mismatchedFields: ['stock'],
    });
    expect(
      compareSnappProduct({ sku: 'A', stock: 2 }, { data: { id: '1', sku: 'A' } }),
    ).toMatchObject({
      readbackVerified: false,
      status: 'pending_reconciliation',
    });
  });

  it('keeps direct product creation disabled', () => {
    expect(getSnappProductCreationCapabilities('vendor')).toMatchObject({
      canCreateProduct: false,
      canUpdateProduct: true,
      requiresReadback: true,
    });
  });
});
