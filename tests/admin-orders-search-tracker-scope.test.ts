import { describe, expect, it } from 'vitest';

describe('admin orders tracker search scope', () => {
  it('searches only website trackers when filtering website invoices', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/app/api/admin/orders/route.ts', 'utf8');

    expect(source).toContain("serviceId: 'website',");
    expect(source).toContain('{ orderId: trackerSearchRegex }');
    expect(source).toContain("{ 'items.trackingCode': trackerSearchRegex }");
  });
});
