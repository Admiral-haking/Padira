import { describe, expect, it } from 'vitest';

import {
  findKeywordCannibalization,
  findThinContentCandidates,
  findWrongNoindexPages,
} from '@/services/seo/seoEngine';

describe('SEO guardrails', () => {
  it('finds thin content candidates on indexable non-category pages', () => {
    const rows = findThinContentCandidates([
      {
        slug: '/product/a',
        type: 'product',
        title: 'A',
        content: 'short text',
        current: {},
      },
      {
        slug: '/category/b',
        type: 'category',
        title: 'B',
        content: 'tiny',
        current: {},
      },
      {
        slug: '/page/c',
        type: 'page',
        title: 'C',
        content: 'x'.repeat(400),
        current: {},
      },
    ] as any);

    expect(rows.map((row) => row.slug)).toEqual(['/product/a']);
  });

  it('flags noindexed pages that still earn impressions or are indexed', () => {
    const rows = findWrongNoindexPages(
      [
        { slug: '/page/a', type: 'page', title: 'A', current: { noindex: true } },
        { slug: '/page/b', type: 'page', title: 'B', current: { noindex: true } },
      ] as any,
      [
        { slug: '/page/a', impressions: 12, indexState: 'excluded' },
        { slug: '/page/b', impressions: 0, indexState: 'indexed' },
      ],
    );

    expect(rows.map((row) => row.slug)).toEqual(['/page/a', '/page/b']);
  });

  it('detects keyword cannibalization when multiple pages rank for the same query', () => {
    const rows = findKeywordCannibalization([
      {
        slug: '/product/a',
        topQueries: [{ query: 'کفش زنانه', impressions: 30, clicks: 3, position: 9 }],
      },
      {
        slug: '/category/shoes',
        topQueries: [{ query: 'کفش زنانه', impressions: 22, clicks: 2, position: 11 }],
      },
      {
        slug: '/page/about',
        topQueries: [{ query: 'درباره ما', impressions: 5, clicks: 1, position: 3 }],
      },
    ] as any);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.query).toBe('کفش زنانه');
    expect(rows[0]?.pages).toHaveLength(2);
  });
});
