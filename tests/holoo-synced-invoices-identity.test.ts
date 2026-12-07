import { describe, expect, it } from 'vitest';

describe('holoo synced invoices identity', () => {
  it('reads marketplace marker and failure-note keys with vendorId', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/app/api/holoo/synced-invoices/route.ts', 'utf8');

    expect(source).toContain("return `tracker:${serviceId}:${vendorId || '-'}:${orderId}`;");
    expect(source).toContain("return `tracker-return:${serviceId}:${vendorId || '-'}:${orderId}`;");
    expect(source).toContain("type: canceled ? 'marketplace-return' : 'marketplace'");
    expect(source).toContain(
      "trackerReturnMarker.get(`${serviceId}:${vendorId || '-'}:${orderId}`)",
    );
    expect(source).toContain('trackerReturnMarkerKey(serviceId, vendorId, orderId)');
    expect(source).toContain('trackerMarkerKey(serviceId, vendorId, orderId)');
  });
});
