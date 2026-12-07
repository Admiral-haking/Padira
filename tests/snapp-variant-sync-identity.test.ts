import { describe, expect, it } from 'vitest';

describe('Snapp variant sync identity', () => {
  it('keeps vendorId in the Snapp page lookup and upsert filter', async () => {
    const source = await import('node:fs/promises').then((fs) =>
      fs.readFile('src/services/snapp/sycn-variants.ts', 'utf8'),
    );
    const model = await import('node:fs/promises').then((fs) =>
      fs.readFile('src/models/snapp/variants.ts', 'utf8'),
    );

    expect(source).toContain('{ vendorId, barcode: { $in: skus } }');
    expect(source).toContain('filter: { vendorId, snpProductId: snpProduct.id }');
    expect(model).toContain('schema.index({ vendorId: 1, snpProductId: 1 })');
    expect(model).toContain("name: 'vendorId_1_snpProductId_1'");
  });

  it('keeps catalog reads report-only and does not push stock as a side effect', async () => {
    const source = await import('node:fs/promises').then((fs) =>
      fs.readFile('src/services/snapp/sycn-variants.ts', 'utf8'),
    );

    expect(source).not.toContain("from './sync-stock'");
    expect(source).not.toContain('initialPush');
    expect(source).not.toContain('snpSyncStock(');
  });
});
