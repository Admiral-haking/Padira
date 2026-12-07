import { describe, expect, it } from 'vitest';

import {
  decodeTorobProductIdCursor,
  encodeTorobProductIdCursor,
  parseTorobV3Request,
  TorobV3RequestError,
} from '@/services/torob/product-feed-contract';

describe('Torob Product API v3 request contract', () => {
  it('accepts the explicit paginated request without applying defaults', () => {
    expect(parseTorobV3Request({ page: 2, sort: 'date_added_desc' })).toEqual({
      mode: 'page',
      page: 2,
      sort: 'date_added_desc',
    });
  });

  it('rejects a page request when sort is missing', () => {
    expect(() => parseTorobV3Request({ page: 1 })).toThrowError(
      new TorobV3RequestError('sort parameter is not provided'),
    );
  });

  it('accepts the first and subsequent product-id cursor requests', () => {
    expect(parseTorobV3Request({ sort: 'product_id_desc' })).toEqual({
      mode: 'product_id_desc',
      cursor: undefined,
    });

    const cursor = encodeTorobProductIdCursor('507f1f77bcf86cd799439011', 2);
    expect(parseTorobV3Request({ cursor, sort: 'product_id_desc' })).toEqual({
      mode: 'product_id_desc',
      cursor: { id: '507f1f77bcf86cd799439011', page: 2 },
    });
  });

  it('rejects cursor pagination when page, limit, or size is also supplied', () => {
    expect(() => parseTorobV3Request({ page: 1, sort: 'product_id_desc' })).toThrowError(
      /cursor mode cannot include page/,
    );
    expect(() =>
      parseTorobV3Request({ cursor: 'not-a-cursor', limit: 100, sort: 'product_id_desc' }),
    ).toThrowError(/cursor mode cannot include page/);
  });

  it('rejects mixed product selectors instead of silently choosing one', () => {
    expect(() =>
      parseTorobV3Request({
        page_urls: ['https://padira.example.com/product/a'],
        page_uniques: ['507f1f77bcf86cd799439011'],
      }),
    ).toThrowError('Invalid request parameters');
  });

  it('round-trips an opaque product-id cursor and rejects malformed cursors', () => {
    const cursor = encodeTorobProductIdCursor('507f1f77bcf86cd799439011', 7);

    expect(decodeTorobProductIdCursor(cursor)).toEqual({
      id: '507f1f77bcf86cd799439011',
      page: 7,
    });
    expect(() => decodeTorobProductIdCursor('bad')).toThrowError(TorobV3RequestError);
  });
});
