import { describe, expect, it } from 'vitest';

describe('holoo synced invoices legacy tracker visibility', () => {
  it('does not hide marketplace trackers that still lack vendorId', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/app/api/holoo/synced-invoices/route.ts', 'utf8');

    expect(source).toContain("{ serviceId: { $in: ['dgk', 'basalaam', 'snapp'] } },");
    expect(source).not.toContain("vendorId: { $nin: [null, ''] }");
  });
});
