import { beforeEach, describe, expect, it, vi } from 'vitest';

const { aggregate, find } = vi.hoisted(() => ({
  aggregate: vi.fn(),
  find: vi.fn(),
}));

vi.mock('@/models/orders/Invoice', () => ({ InvoiceModel: { aggregate } }));
vi.mock('@/models/catalog/Product', () => ({ default: { find } }));
vi.mock('@/services/settings/siteScope', () => ({ scopedToSite: (query: unknown) => query }));

import {
  coPurchasedProductIds,
  rankCartRecommendations,
} from '@/services/catalog/recommendationService';

const ids = {
  a: '507f1f77bcf86cd799439011',
  b: '507f1f77bcf86cd799439012',
  c: '507f1f77bcf86cd799439013',
  category: '507f1f77bcf86cd799439021',
};

beforeEach(() => {
  vi.clearAllMocks();
});

function contextProducts(rows: unknown[]) {
  return {
    select: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue(rows),
    }),
  };
}

function fallbackProducts(rows: unknown[]) {
  return {
    select: vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(rows) }),
      }),
    }),
  };
}

describe('catalog recommendations', () => {
  it('returns no co-purchases for invalid context or non-positive limits', async () => {
    await expect(coPurchasedProductIds(['bad-id'], 5)).resolves.toEqual([]);
    await expect(coPurchasedProductIds([ids.a], 0)).resolves.toEqual([]);
    expect(aggregate).not.toHaveBeenCalled();
  });

  it('limits context ids to the supported maximum and maps aggregate ids to strings', async () => {
    aggregate.mockResolvedValue([{ _id: { toString: () => ids.b }, count: 4 }]);
    const context = Array.from(
      { length: 35 },
      (_, index) => `507f1f77bcf86cd7994390${String(index).padStart(2, '0')}`,
    );

    await expect(coPurchasedProductIds(context, 3)).resolves.toEqual([ids.b]);
    const pipeline = aggregate.mock.calls[0][0];
    expect(pipeline[0].$match['lines.productId'].$in).toHaveLength(30);
    expect(pipeline.at(-1)).toEqual({ $limit: 3 });
  });

  it('prioritizes co-purchases and removes cart duplicates', async () => {
    aggregate.mockResolvedValue([
      { _id: { toString: () => ids.a }, count: 20 },
      { _id: { toString: () => ids.b }, count: 10 },
    ]);

    await expect(rankCartRecommendations([ids.a], 1)).resolves.toEqual([
      { productId: ids.b, algo: 'copurchase' },
    ]);
    expect(find).not.toHaveBeenCalled();
  });

  it('fills missing recommendations from active in-stock products in shared categories', async () => {
    aggregate.mockResolvedValue([]);
    find
      .mockReturnValueOnce(contextProducts([{ categories: [{ toString: () => ids.category }] }]))
      .mockReturnValueOnce(
        fallbackProducts([
          { _id: { toString: () => ids.b } },
          { _id: { toString: () => ids.a } },
          { _id: { toString: () => ids.c } },
        ]),
      );

    await expect(rankCartRecommendations([ids.a], 2)).resolves.toEqual([
      { productId: ids.b, algo: 'category' },
      { productId: ids.c, algo: 'category' },
    ]);

    const query = find.mock.calls[1][0];
    expect(query.status).toBe('active');
    expect(query._id.$nin).toEqual(expect.arrayContaining([expect.anything()]));
    expect(query.variants.$elemMatch['inventory.quantity']).toEqual({ $gt: 0 });
  });

  it('does not query fallback when context has no categories or limit is already filled', async () => {
    aggregate.mockResolvedValue([{ _id: { toString: () => ids.b } }]);
    await expect(rankCartRecommendations([ids.a], 1)).resolves.toEqual([
      { productId: ids.b, algo: 'copurchase' },
    ]);
    expect(find).not.toHaveBeenCalled();

    aggregate.mockResolvedValue([]);
    find.mockReturnValueOnce(contextProducts([{ categories: [] }]));
    await expect(rankCartRecommendations([ids.a], 2)).resolves.toEqual([]);
    expect(find).toHaveBeenCalledTimes(1);
  });
});
