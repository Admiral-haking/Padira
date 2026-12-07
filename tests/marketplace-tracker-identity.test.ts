import { describe, expect, it } from 'vitest';

describe('marketplace tracker identity', () => {
  it('uses vendor-scoped uniqueness and vendor-aware marketplace tracker filters', async () => {
    const fs = await import('node:fs/promises');
    const model = await fs.readFile('src/models/tracking/index.ts', 'utf8');
    const snapp = await fs.readFile('src/services/snapp/order-to-track.ts', 'utf8');
    const basalaam = await fs.readFile('src/services/basalaam/create-tracker-record.ts', 'utf8');
    const dgk = await fs.readFile('src/services/digikala/create-tracker-record.ts', 'utf8');
    const dgkShipping = await fs.readFile('src/services/digikala/get-shipping.ts', 'utf8');

    expect(model).toContain('serviceId: 1, vendorId: 1, orderId: 1');
    expect(model).toContain("name: 'serviceId_1_vendorId_1_orderId_1'");
    expect(model).toContain("partialFilterExpression: { vendorId: { $type: 'string' } }");
    expect(snapp).toContain('...(vendorId ? { vendorId } : {}),');
    expect(basalaam).toContain('...(vendorId ? { vendorId } : {}),');
    expect(dgk).toContain('...(vendorId ? { vendorId } : {}),');
    expect(dgkShipping).toContain(
      "{ 'items.trackingCode': { $exists: false }, serviceId: 'dgk', vendorId }",
    );
  });
});
