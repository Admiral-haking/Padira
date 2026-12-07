import { describe, expect, it, vi, beforeEach } from 'vitest';

import { isConflict } from '@/services/holoo/sync-invoice-helpers';
import { holooError } from '@/holoo/constants/errors';

const httpRequestMock = vi.fn();

vi.mock('@/services/http/client', () => ({ default: httpRequestMock }));
vi.mock('@/holoo/constants/config', () => ({
  getHolooConfig: () => ({
    baseUrl: 'http://holoo.local/api',
    username: 'u',
    password: 'p',
    dbname: 'Holoo1',
  }),
}));
vi.mock('@/services/holoo/auth', () => ({
  holooLogin: vi.fn(),
  getHolooToken: vi.fn().mockResolvedValue('token'),
}));

const { createHolooInvoice } = await import('@/services/holoo/invoice');

/**
 * Holoo refuses a repeated create with a `Failure` envelope carrying code 102,
 * which means the document is already posted. That envelope used to sail past
 * the in-band error screen, so the rejection was indistinguishable from a
 * malformed success and the document was retried forever.
 */
describe('a Holoo create rejected as a duplicate client id', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const duplicateBody = {
    Header: 'Invoice',
    Failure: {
      Id: 'dgk-dgk-364782565',
      Error: 'شناسه سمت کلاینت تکراری است',
      ErrorCode: 102,
    },
  };

  const input = { id: 'dgk-364782565', Type: 1, customererpcode: 'c', detailinfo: [] } as never;

  it('is surfaced as a Holoo error carrying code 102', async () => {
    httpRequestMock.mockResolvedValue(duplicateBody);

    const error = await createHolooInvoice(input).catch((e) => e);

    expect(error.isHolooError).toBe(true);
    expect(error.holooCode).toBe('102');
  });

  it('is recognised as a conflict, so the caller reconciles instead of re-posting', async () => {
    httpRequestMock.mockResolvedValue(duplicateBody);

    const error = await createHolooInvoice(input).catch((e) => e);

    expect(isConflict(error)).toBe(true);
  });

  it('keeps recognising an HTTP 409 as a conflict', () => {
    expect(isConflict(holooError(null, 'x', { status: 409 }))).toBe(true);
  });

  it('does not call an ordinary failure a conflict', () => {
    expect(isConflict(holooError('15', 'کد کالا معتبر نمی‌باشد'))).toBe(false);
    expect(isConflict(new Error('boom'))).toBe(false);
  });
});
