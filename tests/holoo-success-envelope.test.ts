import { describe, expect, it, vi, beforeEach } from 'vitest';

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
 * Holoo can answer a create with a body that carries no `Success` envelope and
 * no error this client recognises — an `ErrorCode: 0` slips past the in-band
 * error screen because 0 is falsy. Callers read `.ErpCode` off the result, so
 * that used to surface as a bare TypeError with the real payload lost.
 */
describe('Holoo create responses without a Success envelope', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const input = { id: '1', Type: 1, customererpcode: 'c', detailinfo: [] } as never;

  it('reports a Holoo error instead of crashing on undefined.ErpCode', async () => {
    httpRequestMock.mockResolvedValue({ ErrorCode: 0, Header: 'x' });

    await expect(createHolooInvoice(input)).rejects.toMatchObject({
      isHolooError: true,
    });
    await expect(createHolooInvoice(input)).rejects.not.toBeInstanceOf(TypeError);
  });

  it('attaches the raw payload so the failure note shows what Holoo replied', async () => {
    httpRequestMock.mockResolvedValue({ ErrorCode: 0, Header: 'unexpected' });

    const error = await createHolooInvoice(input).catch((e) => e);

    expect(error.data).toEqual({ ErrorCode: 0, Header: 'unexpected' });
    expect(String(error.message)).toContain('ErpCode');
  });

  it('rejects a Success envelope with an empty ErpCode', async () => {
    httpRequestMock.mockResolvedValue({ Success: { ErpCode: '' } });

    await expect(createHolooInvoice(input)).rejects.toMatchObject({ isHolooError: true });
  });

  it('returns the Success payload untouched when it is well formed', async () => {
    httpRequestMock.mockResolvedValue({ Success: { ErpCode: 'abc=', ReturnParam1: '1042' } });

    expect(await createHolooInvoice(input)).toEqual({ ErpCode: 'abc=', ReturnParam1: '1042' });
  });
});
