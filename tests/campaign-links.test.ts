import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

describe('campaign links', () => {
  it('supports multiple variants and quantities in the admin builder', async () => {
    const source = await readFile(
      path.join(root, 'src/views/admin/labels/components/PurchaseLinkPanel.tsx'),
      'utf8',
    );
    expect(source).toContain(
      "next.searchParams.set('buy', selectedRows.map((item) => item.variantId).join(','))",
    );
    expect(source).toContain("'qty'");
    expect(source).toContain('selectedRows.map((item) => String(selected[item.variantId] || 1))');
    expect(source).toContain("next.searchParams.set('utm_campaign', slug)");
  });

  it('uses a server-controlled public route for saved links', async () => {
    const source = await readFile(path.join(root, 'src/app/campaign/[slug]/route.ts'), 'utf8');
    expect(source).toContain('active: true');
    expect(source).toContain('expiresAt');
    expect(source).toContain('$inc: { clicks: 1 }');
  });
});
