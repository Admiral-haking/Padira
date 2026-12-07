import { afterEach, describe, expect, it } from 'vitest';
import type { NextRequest } from 'next/server';

import { isSnappPayRequestAuthorized } from '@/services/snapppay/auth';
import { SNAPPPAY_MAX_PAGE_SIZE, SNAPPPAY_PAGE_SIZE } from '@/services/snapppay/constants';
import {
  normalizePageSize,
  parsePositiveInt,
  toGtin,
  toRial,
} from '@/services/snapppay/search-feed';

function requestWithHeaders(headers: Record<string, string>): NextRequest {
  return {
    headers: {
      get: (name: string) => headers[name.toLowerCase()] ?? null,
    },
  } as unknown as NextRequest;
}

describe('price conversion', () => {
  // The catalogue stores Toman but SnappPay reads Rial; a regression here
  // understates every price by 10x, so it is pinned explicitly.
  it('converts Toman to Rial', () => {
    expect(toRial(4_158_000)).toBe(41_580_000);
    expect(toRial(0)).toBe(0);
  });

  it('rounds to whole Rial', () => {
    expect(toRial(1_234.56)).toBe(12_346);
  });
});

describe('GTIN', () => {
  it('accepts real GTIN lengths', () => {
    expect(toGtin('6260100000018')).toBe('6260100000018');
    expect(toGtin('12345678')).toBe('12345678');
    expect(toGtin('123456789012')).toBe('123456789012');
    expect(toGtin('12345678901234')).toBe('12345678901234');
  });

  it('rejects internal barcodes that are not GTINs', () => {
    // The catalogue's own scheme looks like this and must never be published as
    // a GTIN — SnappPay would match our products against unrelated ones.
    expect(toGtin('001-000401')).toBeUndefined();
    expect(toGtin('SKU-9931')).toBeUndefined();
    expect(toGtin('1234567')).toBeUndefined();
    expect(toGtin('123456789012345')).toBeUndefined();
    expect(toGtin(undefined)).toBeUndefined();
    expect(toGtin(12345678)).toBeUndefined();
  });
});

describe('pagination params', () => {
  it('falls back when the parameter is absent or nonsense', () => {
    expect(parsePositiveInt(null, 1)).toBe(1);
    expect(parsePositiveInt('0', 1)).toBe(1);
    expect(parsePositiveInt('-4', 1)).toBe(1);
    expect(parsePositiveInt('abc', 1)).toBe(1);
    expect(parsePositiveInt('7', 1)).toBe(7);
  });

  it('defaults and caps the page size', () => {
    expect(normalizePageSize(null)).toBe(SNAPPPAY_PAGE_SIZE);
    expect(normalizePageSize('50')).toBe(50);
    expect(normalizePageSize('99999')).toBe(SNAPPPAY_MAX_PAGE_SIZE);
  });
});

describe('feed authorization', () => {
  const original = process.env.SNAPPPAY_FEED_TOKEN;
  afterEach(() => {
    if (original === undefined) delete process.env.SNAPPPAY_FEED_TOKEN;
    else process.env.SNAPPPAY_FEED_TOKEN = original;
  });

  it('stays open while no token is configured', () => {
    delete process.env.SNAPPPAY_FEED_TOKEN;
    expect(isSnappPayRequestAuthorized(requestWithHeaders({}))).toBe(true);
  });

  it('requires the token once one is configured', () => {
    process.env.SNAPPPAY_FEED_TOKEN = 'secret-token';
    expect(isSnappPayRequestAuthorized(requestWithHeaders({}))).toBe(false);
    expect(isSnappPayRequestAuthorized(requestWithHeaders({ 'x-api-key': 'wrong' }))).toBe(false);
  });

  it('accepts the token from either header form', () => {
    process.env.SNAPPPAY_FEED_TOKEN = 'secret-token';
    expect(isSnappPayRequestAuthorized(requestWithHeaders({ 'x-api-key': 'secret-token' }))).toBe(
      true,
    );
    expect(
      isSnappPayRequestAuthorized(requestWithHeaders({ authorization: 'Bearer secret-token' })),
    ).toBe(true);
  });
});
