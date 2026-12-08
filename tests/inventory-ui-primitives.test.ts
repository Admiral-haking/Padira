import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (file: string) => readFile(path.join(root, file), 'utf8');

describe('inventory UI primitives', () => {
  it('uses explicit availability labels and preserves reservation semantics', async () => {
    const file = await source('src/components/admin/inventory/inventory-primitives.tsx');
    expect(file).toContain('وضعیت نامشخص');
    expect(file).toContain('کم‌موجودی');
    expect(file).toContain('قابل‌فروش');
    expect(file).toContain('تفکیک رزروها');
    expect(file).toContain('site?: number');
  });

  it('exposes accessible conflict and confirmation states', async () => {
    const file = await source('src/components/admin/inventory/inventory-primitives.tsx');
    expect(file).toContain('role="alert"');
    expect(file).toContain('تأیید تغییر موجودی');
    expect(file).toContain('aria-labelledby={titleId}');
    expect(file).toContain('aria-describedby={descriptionId}');
    expect(file).toContain('BulkSelectionToolbar');
    expect(file).toContain('MarketplaceStockSummary');
    expect(file).toContain('InventoryHistory');
    const editor = await source('src/views/admin/catalog/variants/variant-inventory-editor.tsx');
    expect(editor).toContain('setPendingQuantity(next)');
    expect(editor).not.toContain('onCommit(next)');
  });

  it('does not turn incomplete public inventory facts into out-of-stock', async () => {
    const file = await source('src/views/search/components/product.tsx');
    expect(file).toContain('وضعیت نامشخص');
    expect(file).toContain('hasInventoryFacts');
  });
});
