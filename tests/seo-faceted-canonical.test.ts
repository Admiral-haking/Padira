import { describe, expect, it } from 'vitest';

import {
  buildSearchCanonical,
  buildStoreCanonical,
  hasIndexBlockingStoreParams,
  normalizePageParam,
} from '@/services/seo/facetedSeo';

describe('faceted SEO rules', () => {
  it('normalizes invalid page params back to page 1', () => {
    expect(normalizePageParam(undefined)).toBe(1);
    expect(normalizePageParam('0')).toBe(1);
    expect(normalizePageParam('abc')).toBe(1);
    expect(normalizePageParam('3')).toBe(3);
  });

  it('keeps plain paginated category pages indexable', () => {
    const result = buildStoreCanonical('/store/shoes', { page: '3' });
    expect(result).toEqual({ canonical: '/store/shoes?page=3', noindex: false });
  });

  it('canonicalizes page 1 back to the base category URL', () => {
    const result = buildStoreCanonical('/store/shoes', { page: '1' });
    expect(result).toEqual({ canonical: '/store/shoes', noindex: false });
  });

  it('marks faceted category URLs as noindex and canonicalizes to the base category', () => {
    const result = buildStoreCanonical('/store/shoes', {
      page: '4',
      sort: 'popular',
      'attr.color': 'black',
    });
    expect(result).toEqual({ canonical: '/store/shoes', noindex: true });
  });

  it('treats search terms on category pages as index-blocking', () => {
    expect(hasIndexBlockingStoreParams({ q: 'کفش زنانه' })).toBe(true);
  });

  it('keeps site search globally noindex with a stable canonical', () => {
    expect(buildSearchCanonical()).toEqual({ canonical: '/search', noindex: true });
  });
});
