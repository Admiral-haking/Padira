import { describe, expect, it } from 'vitest';

describe('Holoo tracker marker identity', () => {
  it('includes vendorId in marketplace tracker marker ids', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/services/holoo/auto-sync-sweep.ts', 'utf8');

    expect(source).toContain(
      "`tracker:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`",
    );
    expect(source).toContain(
      "`tracker-return:${t.serviceId}:${String(t.vendorId || '-')}:${String(t.orderId || t._id)}`",
    );
    expect(source).toContain(".select('_id serviceId vendorId orderId')");
  });
});
