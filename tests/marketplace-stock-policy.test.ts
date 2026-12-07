import { Types } from 'mongoose';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rows = vi.hoisted(() => [] as any[]);
vi.mock('@/models/catalog/Product', () => ({
  default: { aggregate: vi.fn(() => ({ exec: vi.fn().mockResolvedValue(rows) })) },
}));
vi.mock('@/services/settings/settingsService', () => ({ getMarketplaceStockBuffer: () => 1 }));

import {
  marketplaceSiteVariantPolicyFailure,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';

describe('marketplace manual stock policy', () => {
  beforeEach(() => {
    rows.length = 0;
  });

  it('caps positive marketplace stock to buffered site inventory', async () => {
    const variantId = new Types.ObjectId();
    rows.push({ variantId, quantity: 5, active: true, frozen: false });

    await expect(resolveMarketplaceStockCeiling({ barcode: 'SKU-1' })).resolves.toEqual({
      variantId: String(variantId),
      ceiling: 4,
      frozen: false,
    });
  });

  it('ignores a legacy frozen flag and keeps the real inventory ceiling', async () => {
    rows.push({ variantId: new Types.ObjectId(), quantity: 8, frozen: true });
    await expect(resolveMarketplaceStockCeiling({ barcode: 'SKU-1' })).resolves.toMatchObject({
      ceiling: 7,
      frozen: false,
    });
  });

  it('does not report a legacy local freeze as a blocking policy failure', () => {
    const failure = marketplaceSiteVariantPolicyFailure({
      frozen: true,
      active: true,
      frozenReason: 'فریز خودکار: ارسال کاهش موجودی ناموفق ماند',
    });

    expect(failure).toBeNull();
  });

  it('rejects missing and ambiguous site mappings', async () => {
    await expect(resolveMarketplaceStockCeiling({ barcode: 'MISSING' })).rejects.toThrow(
      'marketplace_site_variant_missing',
    );
    rows.push(
      { variantId: new Types.ObjectId(), quantity: 2 },
      { variantId: new Types.ObjectId(), quantity: 2 },
    );
    await expect(resolveMarketplaceStockCeiling({ barcode: 'DUP' })).rejects.toThrow(
      'marketplace_site_variant_ambiguous',
    );
  });

  it('guards direct and proxy Digikala write routes on the server', async () => {
    const root = process.cwd();
    const [inventory, activation, proxy] = await Promise.all([
      readFile(path.join(root, 'src/app/api/digikala/inventory/route.ts'), 'utf8'),
      readFile(path.join(root, 'src/app/api/digikala/activation/route.ts'), 'utf8'),
      readFile(path.join(root, 'src/app/api/digikala/open-api/[[...path]]/route.ts'), 'utf8'),
    ]);
    expect(inventory).toContain("await requirePermission(req, 'products:write')");
    expect(inventory).toContain('resolveMarketplaceStockCeiling');
    expect(activation).toContain("await requirePermission(req, 'products:write')");
    expect(activation).toContain('applyDgkActivation');
    expect(proxy).toContain(
      "await requirePermission(req, readOnly ? 'products:read' : 'products:write')",
    );
    expect(proxy).toContain('resolveMarketplaceStockCeiling');
    expect(proxy).toContain("p[2] === 'seller-stock'");
    expect(proxy).toContain("p[2] === 'activation'");
  });

  it('guards legacy linkage and become-seller write routes', async () => {
    const root = process.cwd();
    const [basalaam, becomeSeller, missingVariants] = await Promise.all([
      readFile(path.join(root, 'src/app/api/basalaam/route.ts'), 'utf8'),
      readFile(path.join(root, 'src/app/api/digikala/become-seller/route.ts'), 'utf8'),
      readFile(
        path.join(root, 'src/app/api/digikala/products/[product_id]/missing-variants/route.ts'),
        'utf8',
      ),
    ]);
    for (const source of [basalaam, becomeSeller, missingVariants]) {
      expect(source).toContain("await requirePermission(req, 'products:write')");
    }
    expect(basalaam).toContain('resolveMarketplaceStockCeiling');
    expect(becomeSeller).toContain('safeStock = Math.min(requestedStock, site.ceiling)');
  });
});
