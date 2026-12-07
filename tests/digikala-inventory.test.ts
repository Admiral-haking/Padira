import { describe, expect, it } from 'vitest';
import {
  normalizeDgkInventoryResponse,
  type DgkInventoryResponse,
} from '@/services/digikala/inventory';
import { parseDgkCommentDate } from '@/services/reviews/digikalaReviewImport';

function makeInventoryResponse(): DgkInventoryResponse {
  return {
    sort_data: { sort_column: 'id', sort_order: 'desc', sort_columns: ['id'] },
    pager: { page: 2, item_per_page: 10, total_pages: 3, total_rows: 25 },
    items: [
      {
        category_title: 'Digital',
        supplier_code: 'ABC-1',
        product_id: 1,
        product_variant_id: 2,
        title: 'Variant',
        marketplace_seller_stock: 4,
        warehouse_stock: 1,
        available: 5,
        reserve: 0,
        warehouse: [],
        img_src: '',
        shipping_nature: '',
        shipping_nature_id: 0,
        product_url: '',
        supply_stock: 5,
        has_rts_package: false,
        has_dead_stock: false,
        hasRtsStock: false,
        has_checkbox_for_rts: false,
      },
    ],
    meta_data: { categories: {}, items_has_rts: false, warehouses: {} },
    rate_limit: {
      max: 60,
      current: 1,
      resetTime: { date: '', timezone_type: 3, timezone: 'Asia/Tehran' },
    },
  };
}

describe('Digikala inventory normalization', () => {
  it('accepts direct inventory payloads', () => {
    const response = makeInventoryResponse();

    expect(normalizeDgkInventoryResponse(response)).toBe(response);
  });

  it('accepts nested data inventory payloads', () => {
    const response = makeInventoryResponse();

    expect(normalizeDgkInventoryResponse({ data: response })).toBe(response);
  });

  it('returns a safe empty inventory for malformed payloads', () => {
    const response = normalizeDgkInventoryResponse({ data: undefined });

    expect(response.items).toEqual([]);
    expect(response.pager.total_rows).toBe(0);
    expect(response.rate_limit.resetTime.timezone).toBe('Asia/Tehran');
  });
});

describe('Digikala review import helpers', () => {
  it('parses Persian Jalali comment dates from Digikala', () => {
    const parsed = parseDgkCommentDate('۱۲ تیر ۱۴۰۵');

    expect(parsed).toBeInstanceOf(Date);
    expect(Number.isNaN(parsed?.getTime())).toBe(false);
    expect(parsed?.toISOString().slice(0, 10)).toBe('2026-07-03');
  });

  it('ignores invalid comment dates instead of creating Invalid Date', () => {
    expect(parseDgkCommentDate('ساعت 12:03')).toBeUndefined();
  });
});
