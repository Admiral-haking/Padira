import { describe, expect, it } from 'vitest';
import {
  normalizeMarketplacePriceToman,
  normalizeMarketplaceStock,
  tomanToRial,
  MarketplaceValidationError,
  normalizeMarketplaceDiscountToman,
} from '@/services/marketplace/validation';
import {
  classifyMarketplaceError,
  executeMarketplaceMutation,
  MarketplaceReadbackMismatchError,
  marketplaceErrorDetails,
  marketplaceResponseMessage,
  pollMarketplaceReadback,
  withMarketplaceRetry,
} from '@/services/marketplace/adapter-contract';

describe('shared marketplace outbound validation', () => {
  it('uses an actionable stable message for marketplace response logs', () => {
    expect(marketplaceResponseMessage({ status: 504 }, 'pending_confirmation')).toBe(
      'marketplace_sync_timeout:pending_confirmation',
    );
    expect(marketplaceResponseMessage({ status: 429 }, 'pending_confirmation')).toBe(
      'marketplace_sync_rate_limited:pending_confirmation',
    );
    expect(marketplaceResponseMessage(new Error('readback_mismatch'))).toBe(
      'marketplace_sync_readback_mismatch',
    );
    expect(marketplaceResponseMessage(undefined)).toBe('marketplace_response_recorded');
    expect(marketplaceResponseMessage(undefined, 'failed')).toBe('marketplace_sync_failed');
  });
  it('rejects fractional stock instead of silently changing the quantity', () => {
    expect(() => normalizeMarketplaceStock('3.9')).toThrow('fractional_stock');
    expect(normalizeMarketplaceStock(-2)).toBe(0);
  });

  it('rejects invalid or zero prices', () => {
    expect(() => normalizeMarketplacePriceToman(0)).toThrow(MarketplaceValidationError);
    expect(() => normalizeMarketplacePriceToman('abc')).toThrow(MarketplaceValidationError);
  });

  it('rejects unsafe price and stock magnitudes', () => {
    expect(() => normalizeMarketplacePriceToman(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      'قیمت خارج از بازه',
    );
    expect(() => normalizeMarketplaceStock(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      'موجودی خارج از بازه',
    );
  });

  it('converts positive toman prices to rial at the boundary', () => {
    expect(tomanToRial(125000)).toBe(1250000);
  });

  it('rejects a toman value whose rial conversion is unsafe', () => {
    const largestSafeToman = Math.floor(Number.MAX_SAFE_INTEGER / 10);
    expect(tomanToRial(largestSafeToman)).toBe(largestSafeToman * 10);
    expect(() => tomanToRial(largestSafeToman + 1)).toThrow('قیمت ریالی خارج از بازه');
  });

  it('enforces discount prices below the base price and allows clearing', () => {
    expect(normalizeMarketplaceDiscountToman(100_000, 75_000)).toBe(75_000);
    expect(normalizeMarketplaceDiscountToman(100_000, 0)).toBe(0);
    expect(() => normalizeMarketplaceDiscountToman(100_000, 100_000)).toThrow(
      MarketplaceValidationError,
    );
    expect(() => normalizeMarketplaceDiscountToman(100_000, 125_000)).toThrow(
      MarketplaceValidationError,
    );
  });

  it('classifies upstream errors without losing the provider response', () => {
    const error = { status: 422, data: { message: 'invalid stock' } };
    expect(classifyMarketplaceError(error)).toBe('validation');
    expect(marketplaceErrorDetails(error)).toMatchObject({
      code: 'validation',
      status: 422,
      upstream: { message: 'invalid stock' },
    });
  });

  it('keeps method and gateway timeout failures distinguishable', () => {
    expect(classifyMarketplaceError({ status: 405 })).toBe('method_not_allowed');
    expect(classifyMarketplaceError({ status: 504 })).toBe('timeout');
  });

  it('classifies provider read-back mismatch messages consistently', () => {
    expect(
      classifyMarketplaceError(new Error('snapp_stock_readback_mismatch:expected:actual')),
    ).toBe('readback_mismatch');
    expect(classifyMarketplaceError(new Error('basalam_readback_mismatch:price'))).toBe(
      'readback_mismatch',
    );
    expect(classifyMarketplaceError(new Error('digikala_stock_readback_missing:42'))).toBe(
      'readback_mismatch',
    );
    expect(classifyMarketplaceError(new Error('provider timeout while reading stock'))).toBe(
      'timeout',
    );
  });

  it('does not retry provider duplicate-key failures reported as HTTP 500', async () => {
    const error = { status: 500, data: { code: 11000, message: 'duplicate sku' } };
    expect(classifyMarketplaceError(error)).toBe('conflict');
    let attempts = 0;
    await expect(
      withMarketplaceRetry({
        operation: async () => {
          attempts += 1;
          throw error;
        },
        attempts: 3,
        baseDelayMs: 0,
      }),
    ).rejects.toBe(error);
    expect(attempts).toBe(1);
  });

  it('normalizes Axios-style response status and body', () => {
    const error = { response: { status: 429, data: { message: 'rate limited' } } };
    expect(classifyMarketplaceError(error)).toBe('rate_limited');
    expect(marketplaceErrorDetails(error)).toMatchObject({
      status: 429,
      upstream: { message: 'rate limited' },
    });
  });

  it('polls until the marketplace read-back matches', async () => {
    let value = 0;
    const result = await pollMarketplaceReadback({
      read: async () => value++,
      matches: (candidate) => candidate === 2,
      attempts: 4,
      delayMs: 0,
    });
    expect(result).toBe(2);
  });

  it('retries transient marketplace failures with backoff', async () => {
    let attempts = 0;
    const result = await withMarketplaceRetry({
      operation: async () => {
        attempts += 1;
        if (attempts < 3) throw { status: 504 };
        return 'ok';
      },
      attempts: 3,
      baseDelayMs: 0,
    });
    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('honours a marketplace Retry-After hint for rate limits', async () => {
    let attempts = 0;
    const started = Date.now();
    await withMarketplaceRetry({
      operation: async () => {
        attempts += 1;
        if (attempts === 1) throw { response: { status: 429, headers: { 'retry-after': '0.01' } } };
        return 'ok';
      },
      attempts: 2,
      baseDelayMs: 0,
    });
    expect(attempts).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(8);
  });

  it('does not report success until the shared read-back matches', async () => {
    let observed = 0;
    const result = await executeMarketplaceMutation({
      execute: async () => ({ accepted: true }),
      readback: async () => ++observed,
      matches: (value) => value === 2,
      attempts: 1,
      readbackAttempts: 2,
      readbackDelayMs: 0,
    });
    expect(result.observed).toBe(2);
  });

  it('turns a persistent read-back mismatch into a typed failure', async () => {
    const failure = await executeMarketplaceMutation({
      execute: async () => ({ accepted: true }),
      readback: async () => 1,
      matches: (value) => value === 2,
      attempts: 1,
      readbackAttempts: 2,
      readbackDelayMs: 0,
    }).catch((error) => error);
    expect(failure).toBeInstanceOf(MarketplaceReadbackMismatchError);
    expect(classifyMarketplaceError(failure)).toBe('readback_mismatch');
  });
});
