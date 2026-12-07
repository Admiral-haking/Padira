import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('manual Digikala import boundary', () => {
  it('keeps import orchestration outside the form controller', () => {
    const controller = readFileSync(
      'src/views/admin/catalog/products/save.product-save-form-controller.ts',
      'utf8',
    );
    const hook = readFileSync(
      'src/views/admin/catalog/products/use-manual-digikala-import.ts',
      'utf8',
    );
    expect(controller).toContain('useManualDigikalaImport');
    expect(controller).not.toContain('uploadDigikalaImageByUrl');
    expect(hook).toContain('uploadDigikalaImageByUrl');
  });
});
