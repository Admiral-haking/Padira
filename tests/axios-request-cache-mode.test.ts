import { describe, expect, it, vi, beforeEach } from 'vitest';

// `vi.hoisted` because the `vi.mock` factory below is lifted above ordinary
// top-level consts, which would otherwise be uninitialised when it runs.
const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));

vi.mock('axios', () => ({
  default: { request: requestMock },
}));

import { axiosRequest } from '@/utils/axios-request';

/** The header bag axios was handed, lower-cased for order-independent lookup. */
function sentHeaders(): Record<string, string> {
  const raw = (requestMock.mock.calls.at(-1)?.[0]?.headers ?? {}) as Record<string, string>;
  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.toLowerCase(), value]));
}

describe('axiosRequest cache mode', () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue({ status: 200, statusText: 'OK', data: '{}', headers: {} });
  });

  /**
   * The regression this guards: `axiosRequest` takes a fetch-shaped `init` but
   * runs on axios/XHR, which has no `cache` option. The flag was accepted and
   * dropped, so callers asking for fresh data kept getting the browser's cached
   * copy — the slides admin table showed pre-edit state for up to a minute after
   * every write. XHR only honours headers, so the mode has to become headers.
   */
  it('turns `no-store` into revalidation headers so the browser cache is bypassed', async () => {
    await axiosRequest('/api/slides', { cache: 'no-store' });
    expect(sentHeaders()['cache-control']).toBe('no-cache');
    expect(sentHeaders().pragma).toBe('no-cache');
  });

  it.each(['no-cache', 'reload'] as const)('treats `%s` the same way', async (mode) => {
    await axiosRequest('/api/slides', { cache: mode });
    expect(sentHeaders()['cache-control']).toBe('no-cache');
  });

  it('leaves requests without a cache mode untouched', async () => {
    await axiosRequest('/api/slides');
    expect(sentHeaders()['cache-control']).toBeUndefined();
    expect(sentHeaders().pragma).toBeUndefined();
  });

  it('never overrides a Cache-Control the caller set explicitly', async () => {
    await axiosRequest('/api/slides', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'max-age=30' },
    });
    expect(sentHeaders()['cache-control']).toBe('max-age=30');
  });

  it('preserves caller headers while adding the cache ones', async () => {
    await axiosRequest('/api/slides', {
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Trace': 'abc' },
    });
    expect(sentHeaders()['content-type']).toBe('application/json');
    expect(sentHeaders()['x-trace']).toBe('abc');
    expect(sentHeaders()['cache-control']).toBe('no-cache');
  });

  it('accepts the other HeadersInit shapes callers may pass', async () => {
    await axiosRequest('/api/slides', { headers: new Headers({ 'X-One': '1' }) });
    expect(sentHeaders()['x-one']).toBe('1');

    await axiosRequest('/api/slides', { headers: [['X-Two', '2']] });
    expect(sentHeaders()['x-two']).toBe('2');
  });
});
