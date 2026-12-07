import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (relativePath: string) => readFile(path.join(root, relativePath), 'utf8');

describe('marketplace connection display uses local snapshots', () => {
  it('keeps the ordinary variants read DB-only and exposes snapshot state', async () => {
    const service = await source('src/services/catalog/variantsService.ts');
    const route = await source('src/app/api/admin/catalog/variants/route.ts');

    expect(service).toContain("['dgkvariants', 'bslvariants', 'snpvariants']");
    expect(service).toContain('summarizeMarketplaceConnections');
    expect(service).not.toContain('DgkVariantModel.find(');
    expect(service).not.toContain('BslVariantModel.find(');
    expect(service).not.toContain('SnpVariantModel.find(');
    expect(service).not.toContain('fetch(');
    expect(service).not.toContain('axios');
    expect(route).toContain("Cache-Control': 'private, no-store, max-age=0, must-revalidate'");
    expect(route).not.toContain('seller.digikala.com');
  });

  it('returns snapshot freshness to the product marketplace context without live polling', async () => {
    const route = await source('src/app/api/catalog/products/[id]/marketplace-context/route.ts');

    expect(route).toContain('updatedAt: 1');
    expect(route).toContain('connectionSnapshot: summarizeMarketplaceConnections');
    expect(route).toContain('getVendors(service, key)');
    expect(route).toContain('vendorId: { $in: vendorIds }');
    expect(route).not.toContain('fetch(');
    expect(route).not.toContain('axios');
  });

  it('keeps imported Digikala rows scoped to the source seller account', async () => {
    const route = await source('src/app/api/catalog/products/route.ts');

    expect(route).toMatch(/filter:\s*\{[\s\S]*vendorId:\s*dgkImport\.vendorId,[\s\S]*dgkVariantId/);
  });
});
