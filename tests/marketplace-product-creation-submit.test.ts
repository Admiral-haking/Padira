import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());

describe('product creation submit workflow extraction', () => {
  it('uses the durable draft operation for submit without legacy job polling', () => {
    const page = readFileSync(
      resolve(root, 'src/views/admin/marketplace-product-creation/index.tsx'),
      'utf8',
    );
    const hook = readFileSync(
      resolve(root, 'src/views/admin/marketplace-product-creation/use-product-creation-submit.ts'),
      'utf8',
    );
    expect(page).toContain('./use-product-creation-submit');
    expect(page).not.toContain("'/api/marketplace/product-creation-jobs'");
    expect(hook).toContain('useProductCreationSubmit');
    expect(hook).toContain('/api/marketplace/product-creation/drafts/');
    expect(hook).toContain('buildProductCreationSubmitDestinations');
    expect(hook).not.toContain('product-creation-jobs');
    expect(hook).not.toContain('for (let attempt = 0; attempt < 120; attempt += 1)');
    expect(hook).toContain("step === 'submit'");
    expect(hook).toContain('hasVerifiedProductCreationReadback');
    expect(hook).toContain('categoryTheme');
    expect(hook).not.toContain(
      "toast.success(step === 'preview' ? 'اعتبارسنجی کامل شد' : 'نتیجه ثبت دریافت شد')",
    );
  });
});
