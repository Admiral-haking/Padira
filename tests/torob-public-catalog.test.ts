import { describe, expect, it } from 'vitest';

import {
  TOROB_PUBLIC_CATALOG_PAGE_SIZE,
  buildTorobCatalogPagePath,
  getTorobCatalogPage,
  getTorobCatalogNavigation,
} from '@/services/torob/public-catalog';

describe('Torob public catalog index', () => {
  it('uses the same fixed page size as the product API', () => {
    expect(TOROB_PUBLIC_CATALOG_PAGE_SIZE).toBe(100);
  });

  it('normalizes missing, invalid and repeated page query values', () => {
    expect(getTorobCatalogPage(undefined)).toBe(1);
    expect(getTorobCatalogPage('2')).toBe(2);
    expect(getTorobCatalogPage(['3', '4'])).toBe(3);
    expect(getTorobCatalogPage('0')).toBe(1);
    expect(getTorobCatalogPage('not-a-number')).toBe(1);
  });

  it('keeps page one canonical and makes later pages crawlable', () => {
    expect(buildTorobCatalogPagePath(1)).toBe('/torob/products');
    expect(buildTorobCatalogPagePath(2)).toBe('/torob/products?page=2');
  });

  it('exposes previous and next links without exceeding the catalog bounds', () => {
    expect(getTorobCatalogNavigation(1, 23)).toEqual({
      previous: null,
      next: '/torob/products?page=2',
    });
    expect(getTorobCatalogNavigation(2, 23)).toEqual({
      previous: '/torob/products',
      next: '/torob/products?page=3',
    });
    expect(getTorobCatalogNavigation(23, 23)).toEqual({
      previous: '/torob/products?page=22',
      next: null,
    });
  });
});
