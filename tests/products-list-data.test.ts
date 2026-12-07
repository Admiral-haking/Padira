import { beforeEach, describe, expect, it, vi } from 'vitest';
const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));
vi.mock('@/utils/axios-request', () => ({ axiosRequest }));

import { fetchProducts } from '@/views/admin/catalog/products/products-list-api';
import { fetchProductTypeOptions } from '@/views/admin/catalog/products/components/products-filter-api';
import { buildProductsFilterUrl } from '@/views/admin/catalog/products/components/products-filter-state';
import {
  colorLookupToken,
  generatedAttributeKey,
} from '@/views/admin/catalog/products/ai-product-attribute-utils';
import {
  buildProductsListUrl,
  parsePageParam,
  parseProductsResponse,
  parseStatusParams,
} from '@/views/admin/catalog/products/products-list-data';

describe('products list data contract', () => {
  beforeEach(() => axiosRequest.mockReset());

  it('fetches and normalizes the product list through the feature API service', async () => {
    axiosRequest.mockResolvedValue({
      ok: true,
      json: async () => ({ total: '1', products: [{ id: 'p1', status: 'active' }] }),
    });

    await expect(fetchProducts('/api/catalog/products?limit=20')).resolves.toEqual({
      total: 1,
      products: [expect.objectContaining({ id: 'p1', status: 'active' })],
    });
    expect(axiosRequest).toHaveBeenCalledWith('/api/catalog/products?limit=20', {
      credentials: 'include',
    });
  });

  it('exposes the upstream error message for failed requests', async () => {
    axiosRequest.mockResolvedValue({
      ok: false,
      statusText: 'Bad Request',
      text: async () => 'invalid filter',
    });

    await expect(fetchProducts('/api/catalog/products')).rejects.toThrow('invalid filter');
  });

  it('loads only valid product type options for the filter', async () => {
    axiosRequest.mockResolvedValue({
      ok: true,
      json: async () => ({
        productTypes: [
          { id: 'type-1', name: 'کفش' },
          { id: '', name: 'bad' },
        ],
      }),
    });
    await expect(fetchProductTypeOptions()).resolves.toEqual([{ id: 'type-1', name: 'کفش' }]);
  });

  it('normalizes Persian color aliases and creates stable attribute keys', () => {
    expect(colorLookupToken(' قهوه‌ای ')).toBe('قهوهای');
    expect(colorLookupToken('كِرِم')).toBe('کِرِم');
    expect(generatedAttributeKey('بنفش')).toBe('banafshe');
    expect(generatedAttributeKey('رنگ ناشناخته')).toBe(generatedAttributeKey('رنگ ناشناخته'));
  });

  it('normalizes malformed API rows without losing valid products', () => {
    expect(
      parseProductsResponse({
        total: '2',
        products: [
          { id: 'p1', title: '', status: 'active', variantCount: '3' },
          { title: 'invalid' },
        ],
      }),
    ).toEqual({
      total: 2,
      products: [
        expect.objectContaining({
          id: 'p1',
          title: 'بدون عنوان',
          status: 'active',
          variantCount: 0,
        }),
      ],
    });
  });

  it('builds stable query params and validates filters', () => {
    expect(parsePageParam('-2')).toBe(1);
    expect(parseStatusParams(['active', 'unknown', 'draft'])).toEqual(['active', 'draft']);
    expect(
      buildProductsListUrl({ page: 2, q: ' کفش ', status: ['active'], productTypeId: 'type-1' }),
    ).toBe(
      '/api/catalog/products?limit=20&skip=20&q=%DA%A9%D9%81%D8%B4&productTypeId=type-1&status=active',
    );
  });

  it('builds filter navigation URLs without leaking pagination state', () => {
    expect(
      buildProductsFilterUrl(
        [
          ['page', '4'],
          ['status', 'draft'],
          ['keep', '1'],
        ],
        { q: ' کفش ', status: ['active', 'draft'], productTypeId: 'type-1' },
      ),
    ).toBe(
      '/admin/catalog/products?keep=1&q=%DA%A9%D9%81%D8%B4&status=active&status=draft&productTypeId=type-1',
    );
    expect(buildProductsFilterUrl([], { q: ' ' })).toBe('/admin/catalog/products');
  });
});
