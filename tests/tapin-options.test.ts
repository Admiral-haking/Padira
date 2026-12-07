import { beforeEach, describe, expect, it, vi } from 'vitest';

const { statesMock, boxesMock, shopsMock } = vi.hoisted(() => ({
  statesMock: vi.fn(),
  boxesMock: vi.fn(),
  shopsMock: vi.fn(),
}));

vi.mock('@/services/tapin/orders', () => ({
  getTapinStates: statesMock,
  getTapinPackingBoxes: boxesMock,
  listTapinShops: shopsMock,
}));

import { clearTapinOptionsCache, loadTapinOptions } from '@/services/tapin/options';

describe('Tapin options loader', () => {
  beforeEach(() => {
    clearTapinOptionsCache();
    vi.clearAllMocks();
  });

  it('deduplicates concurrent loads and returns all provider options', async () => {
    statesMock.mockResolvedValue([{ code: 1, title: 'تهران', cities: [] }]);
    boxesMock.mockResolvedValue({ list: [{ pk: 2, title: 'استاندارد' }], total_count: 1 });
    shopsMock.mockResolvedValue({
      list: [{ id: 'shop-1', title: 'فروشگاه اصلی' }],
      total_count: 1,
    });

    const [first, second] = await Promise.all([
      loadTapinOptions('shop-1'),
      loadTapinOptions('shop-1'),
    ]);

    expect(first).toEqual({
      states: [{ code: 1, title: 'تهران', cities: [] }],
      boxes: [{ pk: 2, title: 'استاندارد' }],
      shops: [{ id: 'shop-1', title: 'فروشگاه اصلی' }],
      warnings: [],
    });
    expect(second).toEqual(first);
    expect(statesMock).toHaveBeenCalledTimes(1);
    expect(boxesMock).toHaveBeenCalledTimes(1);
    expect(shopsMock).toHaveBeenCalledTimes(1);
  });

  it('keeps successful settings when one provider option fails', async () => {
    statesMock.mockResolvedValue([{ code: 1, title: 'تهران', cities: [] }]);
    boxesMock.mockRejectedValue(new Error('packing boxes unavailable'));
    shopsMock.mockResolvedValue({
      list: [{ id: 'shop-1', title: 'فروشگاه اصلی' }],
      total_count: 1,
    });

    await expect(loadTapinOptions()).resolves.toEqual({
      states: [{ code: 1, title: 'تهران', cities: [] }],
      boxes: [],
      shops: [{ id: 'shop-1', title: 'فروشگاه اصلی' }],
      warnings: ['بسته‌بندی‌ها'],
    });
  });
});
