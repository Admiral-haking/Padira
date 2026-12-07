import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd());

describe('product creation AI workflow extraction', () => {
  it('keeps AI transport and proposal application in a dedicated hook', () => {
    const page = readFileSync(
      resolve(root, 'src/views/admin/marketplace-product-creation/index.tsx'),
      'utf8',
    );
    const hook = readFileSync(
      resolve(root, 'src/views/admin/marketplace-product-creation/use-product-creation-ai.ts'),
      'utf8',
    );
    expect(page).toContain('./use-product-creation-ai');
    expect(page).not.toContain("'/api/ai/product-creation'");
    expect(hook).toContain('useProductCreationAi');
    expect(hook).toContain('applyProposal');
  });
});
