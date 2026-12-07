import { describe, expect, it } from 'vitest';
import {
  buildChildDedupeKey,
  buildProductCreationChildPayload,
  buildProductCreationFingerprint,
  buildProductCreationOperationRequestKey,
  normalizeProductCreationDestinations,
  summarizeProductCreationOutcome,
  type ProductCreationDestination,
} from '../src/services/marketplace/product-creation/orchestration-contract';

const digikala: ProductCreationDestination = {
  platform: 'digikala',
  vendorId: 'vendor-dgk',
  categoryId: 'category-1',
};

const basalaam: ProductCreationDestination = {
  platform: 'basalaam',
  vendorId: 'vendor-bsl',
  categoryId: 'category-2',
};

describe('multi-panel product creation orchestration contracts', () => {
  it('builds a stable fingerprint regardless of destination order', () => {
    const input = {
      sourceProductId: 'product-1',
      payload: { title: 'کفش', variants: [{ supplier_code: 'SKU-1' }] },
    };

    expect(buildProductCreationFingerprint({ ...input, destinations: [digikala, basalaam] })).toBe(
      buildProductCreationFingerprint({ ...input, destinations: [basalaam, digikala] }),
    );
  });

  it('keeps child dedupe keys distinct for destination vendor and category', () => {
    const fingerprint = buildProductCreationFingerprint({
      sourceProductId: 'product-1',
      payload: { title: 'کفش' },
      destinations: [digikala],
    });

    expect(
      buildChildDedupeKey({ operationFingerprint: fingerprint, destination: digikala }),
    ).not.toBe(
      buildChildDedupeKey({
        operationFingerprint: fingerprint,
        destination: { ...digikala, vendorId: 'vendor-other' },
      }),
    );
    expect(
      buildChildDedupeKey({ operationFingerprint: fingerprint, destination: digikala }),
    ).not.toBe(
      buildChildDedupeKey({
        operationFingerprint: fingerprint,
        destination: { ...digikala, categoryId: 'category-other' },
      }),
    );
  });

  it('summarizes verified, pending and failed children without treating transport success as business success', () => {
    expect(
      summarizeProductCreationOutcome([
        { status: 'succeeded', readback: { verified: true } },
        { status: 'pending_reconciliation', verified: false },
        { status: 'failed' },
      ]),
    ).toEqual({ status: 'partial', total: 3, verified: 1, pending: 1, failed: 1 });
  });

  it('reports all verified children as succeeded and all unresolved children as pending', () => {
    expect(
      summarizeProductCreationOutcome([
        { status: 'succeeded', verified: true },
        { status: 'already_exists', readback: { verified: true } },
      ]),
    ).toEqual({ status: 'succeeded', total: 2, verified: 2, pending: 0, failed: 0 });

    expect(summarizeProductCreationOutcome([{ status: 'queued' }, { status: 'running' }])).toEqual({
      status: 'pending_reconciliation',
      total: 2,
      verified: 0,
      pending: 2,
      failed: 0,
    });
  });

  it('normalizes duplicate destinations before child enqueue', () => {
    expect(
      normalizeProductCreationDestinations([
        { ...digikala, vendorId: ' vendor-dgk ' },
        { ...digikala, vendorId: 'vendor-dgk' },
        basalaam,
      ]),
    ).toEqual([digikala, basalaam]);
  });

  it('rejects an operation without a source product or destination', () => {
    expect(() =>
      buildProductCreationOperationRequestKey({
        sourceProductId: '',
        payload: {},
        destinations: [digikala],
      }),
    ).toThrow('source_product_required');
    expect(() =>
      buildProductCreationOperationRequestKey({
        sourceProductId: 'product-1',
        payload: {},
        destinations: [],
      }),
    ).toThrow('destination_required');
  });

  it('builds child payloads without leaking orchestration mode to the provider payload', () => {
    const child = buildProductCreationChildPayload({
      operationId: 'operation-1',
      parentOperationId: 'parent-1',
      sourceProductId: 'product-1',
      payload: { vendorId: 'provider-vendor', variants: [{ supplier_code: 'SKU-1' }] },
      destination: digikala,
    });

    expect(child).toMatchObject({
      operationId: 'operation-1',
      parentOperationId: 'parent-1',
      sourceProductId: 'product-1',
      platform: 'digikala',
      vendorId: 'vendor-dgk',
      categoryId: 'category-1',
      variants: [{ supplier_code: 'SKU-1' }],
    });
    expect(child).not.toHaveProperty('executionMode');
  });
});
