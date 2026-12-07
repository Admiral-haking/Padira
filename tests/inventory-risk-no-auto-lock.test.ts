import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();

describe('inventory risk is warning-only', () => {
  it('never mutates or pushes variant stock from the scheduled DeepSeek analysis', async () => {
    const guard = await readFile(
      path.join(root, 'src/services/inventory/deepseek-oversell-guard.ts'),
      'utf8',
    );
    const sweep = await readFile(
      path.join(root, 'src/services/inventory/inventory-risk-sweep.ts'),
      'utf8',
    );

    expect(guard).toContain("autoRemediation: 'disabled'");
    expect(guard).toContain('changed: 0');
    expect(guard).not.toContain('ProductModel.updateOne');
    expect(guard).not.toContain('syncVariantStockById');
    expect(guard).not.toContain("'variants.$.inventory.frozen'");
    expect(sweep).toContain('تغییر خودکار انجام نشد');
    expect(sweep).not.toContain('اصلاح خودکار:');
  });
});
