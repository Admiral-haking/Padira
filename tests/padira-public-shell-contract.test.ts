import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFile(file, 'utf8');

describe('Padira public shell contract', () => {
  it('owns the skip link and main content landmark', async () => {
    const shell = await read('src/components/padira/public-shell.tsx');

    expect(shell).toContain('export function PadiraPublicShell');
    expect(shell).toContain('href={`#${id}`}');
    expect(shell).toContain('id={id}');
    expect(shell).toContain('data-ui="padira-shadcn"');
  });

  it('is mounted by the public layout without changing the route group boundary', async () => {
    const layout = await read('src/layout/index.tsx');

    expect(layout).toContain("from '@/components/padira/public-shell'");
    expect(layout).toContain('<PadiraPublicShell');
    expect(layout).toContain('id="main-content"');
  });

  it('uses the shared shadcn contracts for navigation, search and cart triggers', async () => {
    const [nav, search, cart] = await Promise.all([
      read('src/layout/core/header-nav-row.tsx'),
      read('src/components/search/storefront-search.tsx'),
      read('src/layout/components/cart-button.tsx'),
    ]);

    expect(nav).toContain("from '@/components/ui/button'");
    expect(nav).toContain("from '@/components/ui/navigation-menu'");
    expect(search).toContain("from '@/components/ui/button'");
    expect(cart).toContain("from '@/components/ui/badge'");
    expect(cart).toContain("from '@/components/ui/button'");
  });

  it('keeps the public navigation in the baking-supplies vocabulary', async () => {
    const [nav, footer] = await Promise.all([
      read('src/layout/core/header-nav-row.tsx'),
      read('src/layout/core/footer.tsx'),
    ]);

    expect(nav).toContain('فروش ویژه');
    expect(nav).not.toContain('اوتلت');
    expect(footer).toContain('مواد اولیه');
    expect(footer).toContain('فروش ویژه');
  });
});
