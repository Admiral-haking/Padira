import { describe, expect, it, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('@/digikala/utils/authed-fetch', () => ({ dgkAuthedGet: getMock }));

import { dgkGetProductVariants } from '@/services/digikala/products';

describe('Digikala product variant pagination', () => {
  it('keeps the first page while merging later pages', async () => {
    getMock.mockImplementation(async (_vendor: string, url: string) => {
      const page = new URL(url).searchParams.get('page') ?? '1';
      const item = (id: number) => ({ product_variant_id: id, supplier_code: `sku-${id}` });
      return {
        data: {
          items: [item(page === '1' ? 101 : 202)],
          pager: { total_pages: 2, total_rows: 2, page: Number(page) },
        },
      };
    });

    const response = await dgkGetProductVariants('seller-a', '123');

    expect(response.data.items.map((item: any) => item.product_variant_id)).toEqual([101, 202]);
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it('fails instead of silently truncating an oversized variant list', async () => {
    getMock.mockClear();
    getMock.mockResolvedValue({
      data: { items: [], pager: { total_pages: 101, total_rows: 5050, page: 1 } },
    });

    await expect(dgkGetProductVariants('seller-a', '123')).rejects.toThrow('دریافت ناقص');
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});
