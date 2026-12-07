import { describe, expect, it } from 'vitest';

describe('website tracker sync identity', () => {
  it('checks website trackers by serviceId and orderId together', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/sync/index.ts', 'utf8');

    expect(source).toContain(
      "const exists = await TrackerModel.findOne({ serviceId: 'website', orderId: invoice.number });",
    );
  });
});
