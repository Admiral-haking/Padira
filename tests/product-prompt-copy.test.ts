import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('product prompt copy boundary', () => {
  it('keeps prompt generation and clipboard workflow in a hook', () => {
    const controller = readFileSync(
      'src/views/admin/catalog/products/save.product-save-form-controller.ts',
      'utf8',
    );
    const hook = readFileSync(
      'src/views/admin/catalog/products/use-product-prompt-copy.ts',
      'utf8',
    );
    expect(controller).toContain('useProductPromptCopy');
    expect(controller).not.toContain('navigator.clipboard.writeText');
    expect(hook).toContain('navigator.clipboard.writeText');
  });
});
