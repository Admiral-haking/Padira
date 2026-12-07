import { describe, expect, it } from 'vitest';

import { extractStatusCode, extractUpstreamMessage } from '@/observability/error-log';
import { isReferencePriceError } from '@/services/digikala/price-reference-repair';
import { getDgkErrorMessage } from '@/services/digikala/open-api';

/**
 * Digikala's actionable reason lives in the response body while the thrown error
 * only says “Request Failed With Status 400”. The admin error log showed the
 * useless wrapper and “HTTP code not recorded”; these cases pin the fix.
 */

const DGK_400_BODY = {
  status: 'error',
  message: 'Validation failed',
  data: {
    status: 'error',
    code: 400,
    errors: { price: ['قیمت فروش باید در بازه قیمت مرجع باشد'] },
    rate_limit: { max: 79, current: 4 },
  },
};

describe('extractUpstreamMessage', () => {
  it('prefers the nested validation error over the generic container message', () => {
    expect(extractUpstreamMessage(DGK_400_BODY)).toBe('قیمت فروش باید در بازه قیمت مرجع باشد');
  });

  it('reads a flat errors array', () => {
    expect(extractUpstreamMessage({ errors: ['first problem', 'second problem'] })).toBe(
      'first problem — second problem',
    );
  });

  it('reads an errors object of arrays', () => {
    expect(extractUpstreamMessage({ errors: { a: ['one'], b: ['two'] } })).toBe('one — two');
  });

  it('falls back to the message when there are no validation errors', () => {
    expect(extractUpstreamMessage({ message: 'Too Many Requests' })).toBe('Too Many Requests');
  });

  it('returns undefined for bodies with nothing readable', () => {
    expect(extractUpstreamMessage({ rate_limit: { max: 79 } })).toBeUndefined();
    expect(extractUpstreamMessage(null)).toBeUndefined();
  });

  it('handles a raw string body', () => {
    expect(extractUpstreamMessage('  Bad Request\n')).toBe('Bad Request');
  });
});

describe('Digikala validation diagnostics', () => {
  it('keeps field-level validation details beside the generic message', () => {
    expect(
      getDgkErrorMessage({
        message: 'Validation failed',
        errors: { product_id: ['شناسه کالا برای این غرفه معتبر نیست'] },
      }),
    ).toContain('product_id: شناسه کالا برای این غرفه معتبر نیست');
  });

  it('does not overflow while flattening a deeply nested upstream error', () => {
    let body: Record<string, unknown> = { message: 'deep provider failure' };
    for (let index = 0; index < 20_000; index += 1) body = { data: body };

    expect(() => getDgkErrorMessage(body)).not.toThrow();
    expect(getDgkErrorMessage(body)).toBe('');
  });

  it('does not overflow or loop when a non-JSON error object is cyclic', () => {
    const body: Record<string, unknown> = { message: 'cyclic provider failure' };
    body.self = body;

    expect(() => getDgkErrorMessage(body)).not.toThrow();
    expect(getDgkErrorMessage(body)).toContain('cyclic provider failure');
  });
});

describe('extractStatusCode', () => {
  it('reads the status off a thrown error', () => {
    expect(extractStatusCode(Object.assign(new Error('boom'), { status: 400 }))).toBe(400);
  });

  it('reads the status off an axios-style response', () => {
    expect(extractStatusCode({ response: { status: 429 } })).toBe(429);
  });

  it('reads the status from the upstream body', () => {
    expect(extractStatusCode({ data: { code: 400 } })).toBeUndefined();
    expect(extractStatusCode({ data: { status: 400 } })).toBe(400);
  });

  it('ignores nonsense values', () => {
    expect(extractStatusCode({ status: 42 })).toBeUndefined();
    expect(extractStatusCode(new Error('boom'))).toBeUndefined();
  });
});

describe('isReferencePriceError', () => {
  it('detects the Persian reference-price rejection', () => {
    expect(
      isReferencePriceError({ message: 'Request Failed With Status 400', data: DGK_400_BODY }),
    ).toBe(true);
  });

  it('detects the English wording', () => {
    expect(
      isReferencePriceError({ data: { errors: ['Selling price must be within reference price'] } }),
    ).toBe(true);
  });

  it('ignores unrelated failures', () => {
    expect(isReferencePriceError({ data: { errors: ['variant not exists'] } })).toBe(false);
    expect(isReferencePriceError(undefined)).toBe(false);
  });
});
