import { describe, expect, it } from 'vitest';

describe('admin orders tracker identity', () => {
  it('joins website invoices only to website trackers', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/app/api/admin/orders/route.ts', 'utf8');

    expect(source).toContain("{ serviceId: 'website', orderId: { $in: invoiceNumbers } }");
  });
});
