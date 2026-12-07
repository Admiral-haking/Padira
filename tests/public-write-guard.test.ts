import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { guardPublicWrite, noStoreJson } from '@/lib/public-write-guard';

function request(origin?: string): NextRequest {
  return new NextRequest('https://shop.example.com/api/auth/request-code', {
    method: 'POST',
    headers: origin
      ? {
          origin,
          'user-agent': 'vitest',
          'x-forwarded-for': '203.0.113.10',
        }
      : {
          'user-agent': 'vitest',
          'x-forwarded-for': '203.0.113.11',
        },
  });
}

describe('public write guard', () => {
  it('allows same-origin browser writes', () => {
    expect(guardPublicWrite(request('https://shop.example.com'), 'test:same-origin', 5)).toBeNull();
  });

  it('rejects cross-origin browser writes', () => {
    const response = guardPublicWrite(request('https://evil.example'), 'test:cross-origin', 5);

    expect(response?.status).toBe(403);
    expect(response?.headers.get('Cache-Control')).toContain('no-store');
  });

  it('rate-limits repeated public writes per source and client', () => {
    const first = guardPublicWrite(request(), 'test:rate-limit', 1);
    const second = guardPublicWrite(request(), 'test:rate-limit', 1);

    expect(first).toBeNull();
    expect(second?.status).toBe(429);
  });

  it('keeps helper JSON responses uncacheable', () => {
    const response = noStoreJson({ ok: true });

    expect(response.headers.get('Cache-Control')).toContain('no-store');
  });

  it('allows non-browser internal calls without an Origin header', () => {
    expect(guardPublicWrite(request(), 'test:internal-no-origin', 5)).toBeNull();
  });

  it('rejects an invalid origin instead of treating it as same-origin', () => {
    const response = guardPublicWrite(request('not-a-url'), 'test:invalid-origin', 5);
    expect(response?.status).toBe(403);
  });
});
