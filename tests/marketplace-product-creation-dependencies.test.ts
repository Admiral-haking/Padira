import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('marketplace product creation dependencies', () => {
  it('keeps marketplace dependency loading in a feature hook', async () => {
    const page = await readFile('src/views/admin/marketplace-product-creation/index.tsx', 'utf8');
    const hook = await readFile(
      'src/views/admin/marketplace-product-creation/use-product-creation-dependencies.ts',
      'utf8',
    );
    expect(page).toContain("from './use-product-creation-dependencies';");
    expect(page).not.toContain("'/api/marketplace/product-creation-context?platform='");
    expect(hook).toContain('useProductCreationDependencies');
    expect(hook).toContain("'/api/catalog/product-types'");
  });
});
