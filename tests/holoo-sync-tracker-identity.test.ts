import { describe, expect, it } from 'vitest';

describe('holoo sync tracker identity', () => {
  it('builds marketplace sale and return markers with vendorId', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/services/holoo/sync-invoice.ts', 'utf8');

    expect(source).toContain("return `tracker:${serviceId}:${vendorId || '-'}:${orderId}`;");
    expect(source).toContain("return `tracker-return:${serviceId}:${vendorId || '-'}:${orderId}`;");
    expect(source).toContain('trackerMarkerKey(serviceId, vendorId, orderId)');
    expect(source).toContain('trackerReturnMarkerKey(serviceId, vendorId, orderId)');
  });
});
