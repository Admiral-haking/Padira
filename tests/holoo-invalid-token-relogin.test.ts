import { describe, expect, it, vi, beforeEach } from 'vitest';

const httpRequestMock = vi.fn();
const holooLoginMock = vi.fn();
const getHolooTokenMock = vi.fn();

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
  holooLogin: holooLoginMock,
  getHolooToken: getHolooTokenMock,
}));

const { holooRequest } = await import('@/services/holoo/client');

/**
 * Holoo reports an expired token in-band — a normal response carrying error
 * code 2, never an HTTP 401. Matching on 401 alone meant the cached token was
 * never refreshed, so every document failed with "Invalid Token" until a human
 * opened the admin page and its status probe logged in as a side effect.
 */
describe('holoo request re-login on a rejected token', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let token = 'stale-token';
    getHolooTokenMock.mockImplementation(async () => token);
    holooLoginMock.mockImplementation(async () => {
      token = 'fresh-token';
      return token;
    });
  });

  it('re-logs-in and retries when the body carries Holoo error code 2', async () => {
    httpRequestMock
      .mockResolvedValueOnce({ ErrorCode: 2, Error: 'Invalid Token' })
      .mockResolvedValueOnce({ Success: true, ErpCode: 'abc' });

    const result = await holooRequest({ method: 'POST', path: '/invoice', body: { id: 1 } });

    expect(holooLoginMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ Success: true, ErpCode: 'abc' });
    // The retry must carry the token the fresh login produced, not the dead one.
    const retryHeaders = httpRequestMock.mock.calls[1][1].headers;
    expect(retryHeaders.Authorization).toBe('Bearer fresh-token');
  });

  it('still re-logs-in on a plain HTTP 401', async () => {
    httpRequestMock
      .mockRejectedValueOnce(Object.assign(new Error('nope'), { status: 401 }))
      .mockResolvedValueOnce({ Success: true });

    await holooRequest({ method: 'GET', path: '/customer' });

    expect(holooLoginMock).toHaveBeenCalledTimes(1);
  });

  it('gives up after one retry instead of looping on a token Holoo keeps rejecting', async () => {
    httpRequestMock.mockResolvedValue({ ErrorCode: 2, Error: 'Invalid Token' });

    await expect(holooRequest({ method: 'GET', path: '/customer' })).rejects.toMatchObject({
      holooCode: '2',
    });

    expect(holooLoginMock).toHaveBeenCalledTimes(1);
    expect(httpRequestMock).toHaveBeenCalledTimes(2);
  });

  it('does not re-login for an unrelated Holoo error', async () => {
    httpRequestMock.mockResolvedValue({ ErrorCode: 15, Error: 'کد کالا معتبر نمی‌باشد' });

    await expect(holooRequest({ method: 'POST', path: '/invoice' })).rejects.toMatchObject({
      holooCode: '15',
    });

    expect(holooLoginMock).not.toHaveBeenCalled();
    expect(httpRequestMock).toHaveBeenCalledTimes(1);
  });
});
