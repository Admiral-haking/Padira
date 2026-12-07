import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('product form lifecycle boundary', () => {
  it('keeps product-type lifecycle effects in a domain hook', () => {
    const controller = readFileSync(
      'src/views/admin/catalog/products/save.product-save-form-controller.ts',
      'utf8',
    );
    const hook = readFileSync(
      'src/views/admin/catalog/products/use-product-form-lifecycle.ts',
      'utf8',
    );
    expect(controller).toContain('useProductFormLifecycle');
    expect(hook).toContain('ensureWeightVariantAttribute');
  });
});
