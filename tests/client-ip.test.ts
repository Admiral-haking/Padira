import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { getClientIp } from '@/lib/client-ip';
import { guardPublicWrite } from '@/lib/public-write-guard';

function req(headers: Record<string, string>): NextRequest {
  return new NextRequest('https://shop.example.com/api/x', { headers });
}

describe('getClientIp — trustworthy rate-limit key', () => {
  it('prefers nginx-set X-Real-IP over any forged X-Forwarded-For', () => {
    expect(
      getClientIp(req({ 'x-real-ip': '10.0.0.5', 'x-forwarded-for': '1.2.3.4, 10.0.0.5' })),
    ).toBe('10.0.0.5');
  });

  it('uses the LAST XFF hop (nginx-appended), never the attacker-controlled first hop', () => {
    // Shape produced by nginx `$proxy_add_x_forwarded_for`: "<client-sent>, <real ip>".
    expect(getClientIp(req({ 'x-forwarded-for': '9.9.9.9, 203.0.113.7' }))).toBe('203.0.113.7');
  });

  it('rotating the forged XFF prefix maps to the same key (old bypass is closed)', () => {
    const a = getClientIp(
      req({ 'x-real-ip': '198.51.100.9', 'x-forwarded-for': '1.1.1.1, 198.51.100.9' }),
    );
    const b = getClientIp(
      req({ 'x-real-ip': '198.51.100.9', 'x-forwarded-for': '2.2.2.2, 198.51.100.9' }),
    );
    expect(a).toBe('198.51.100.9');
    expect(b).toBe('198.51.100.9');
    expect(a).toBe(b);
  });

  it('falls back to a stable sentinel with no proxy headers', () => {
    expect(getClientIp(req({}))).toBe('unknown');
  });
});

describe('rate-limit bypass regression', () => {
  it('guardPublicWrite still counts requests whose forged X-Forwarded-For is rotated', () => {
    const source = 'test:xff-rotation-blocked';
    const mk = (forgedPrefix: string) =>
      new NextRequest('https://shop.example.com/api/auth/request-code', {
        method: 'POST',
        headers: {
          'x-real-ip': '203.0.113.50',
          'x-forwarded-for': `${forgedPrefix}, 203.0.113.50`,
        },
      });

    // Same real client (X-Real-IP), but the attacker rotates the forged XFF hop
    // on every request — the technique that previously reset the bucket each time.
    expect(guardPublicWrite(mk('1.1.1.1'), source, 3)).toBeNull();
    expect(guardPublicWrite(mk('2.2.2.2'), source, 3)).toBeNull();
    expect(guardPublicWrite(mk('3.3.3.3'), source, 3)).toBeNull();
    // 4th exceeds the limit of 3 despite a brand-new X-Forwarded-For value.
    expect(guardPublicWrite(mk('4.4.4.4'), source, 3)?.status).toBe(429);
  });
});
