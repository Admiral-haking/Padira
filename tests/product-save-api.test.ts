import { describe, expect, it } from 'vitest';
import { buildProductSaveRequest } from '../src/views/admin/catalog/products/product-save-api';

describe('product save API contract', () => {
  it('creates a POST request for a new product', () => {
    const request = buildProductSaveRequest(undefined, { title: 'کالا' });
    expect(request.url).toBe('/api/catalog/products');
    expect(request.method).toBe('POST');
    expect(request.init.body).toBe(JSON.stringify({ title: 'کالا' }));
  });

  it('creates a PATCH request for an existing product', () => {
    const request = buildProductSaveRequest('product-1', { title: 'ویرایش' });
    expect(request.url).toBe('/api/catalog/products/product-1');
    expect(request.method).toBe('PATCH');
    expect(request.init.credentials).toBe('include');
  });
});
