import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Tapsi Shop API surface', () => {
  it('exposes the documented read-only, mutation and webhook routes', () => {
    expect(existsSync('src/app/api/tapsishop/webhook/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/health/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/products/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/orders/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/orders/[orderId]/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/courier/[pickupCode]/route.ts')).toBe(true);
    expect(existsSync('src/app/api/tapsishop/courier/review/route.ts')).toBe(true);
  });

  it('keeps the public webhook exemption exact and delegates auth to the handler', () => {
    const middleware = readFileSync('middleware.ts', 'utf8');
    expect(middleware).toContain("pathname === '/api/tapsishop/webhook'");
    expect(middleware).toContain('constant-time token verification');
    expect(middleware).not.toContain("pathname.startsWith('/api/tapsishop/webhook')");
  });
});
