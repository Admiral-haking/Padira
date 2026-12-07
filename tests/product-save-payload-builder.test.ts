import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('product save payload boundary', () => {
  it('keeps payload construction outside the controller', () => {
    const controller = readFileSync(
      'src/views/admin/catalog/products/save.product-save-form-controller.ts',
      'utf8',
    );
    const builder = readFileSync(
      'src/views/admin/catalog/products/product-save-payload-builder.ts',
      'utf8',
    );
    expect(controller).toContain('buildProductSavePayload');
    expect(controller).not.toContain('buildVariantSavePayload');
    expect(builder).toContain('buildVariantSavePayload');
  });
});
