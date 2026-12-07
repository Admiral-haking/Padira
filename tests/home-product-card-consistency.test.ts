import { describe, expect, it } from 'vitest';

describe('home product card consistency', () => {
  it('reuses the main ProductCard on the homepage and keeps card chrome theme-driven', async () => {
    const fs = await import('node:fs/promises');
    const newest = await fs.readFile('src/views/home/components/newest.tsx', 'utf8');
    // The grid itself moved into the shared tabbed section that both
    // «تازه‌رسیده‌ها» and «پرفروش‌ها» now render through, so the card-chrome
    // assertions below follow it there. `newest.tsx` keeps only the cap.
    const grid = await fs.readFile(
      'src/views/home/components/tabbed-product-section.client.tsx',
      'utf8',
    );
    const productCard = await fs.readFile(
      'src/components/product/card.product-card-view.tsx',
      'utf8',
    );

    expect(grid).toContain(
      "import ProductCard, { type ProductCardProps } from '@/components/product'",
    );
    // Bani-style rail: 2.2 cards on phones signals horizontal scrolling and
    // five complete cards fit the desktop row.
    expect(grid).toContain("'0 0 calc((100% - 9.6px) / 2.2)'");
    expect(grid).toContain("'0 0 calc((100% - 17.6px) / 3.2)'");
    expect(grid).toContain("'0 0 calc((100% - 64px) / 5)'");
    expect(grid).toContain('<ProductCard');
    // No per-index variant. Switching every third card to `compact` broke the
    // price/CTA alignment across a row, which is the one thing a comparison
    // grid has to hold.
    expect(grid).not.toContain('layoutVariant={');
    expect(grid).toContain('priorityImage={index < 2}');
    // Capped to two full rows so this section cannot outgrow the rest of the page.
    expect(newest).toContain('MAX_CARDS');

    expect(productCard).toContain("aspectRatio: '1 / 1'");
    expect(productCard).toContain('borderRadius: 1');
    // Neutral grey well (still a palette token, not a literal colour) so a
    // `contain` product photo sits on an even field.
    expect(productCard).toContain("bgcolor: 'grey.100'");
    // Photos are never cropped to fill the well — `cover` was cutting the edges
    // off wide or square product shots.
    expect(productCard).toContain("objectFit: 'contain'");
    // Cards use a border and inner padding for separation without reintroducing
    // the heavy floating shadows removed from the public theme.
    expect(productCard).toContain("border: '1px solid'");
    expect(productCard).toContain("boxShadow: 'none'");
    expect(productCard).not.toContain('0 8px 22px');
    expect(productCard).toContain("'7px 8px 8px'");
    expect(productCard).not.toContain('0 16px 30px');
    expect(productCard).not.toContain('rgba(18, 16, 13, 0.58)');
    expect(productCard).not.toContain('rgba(18, 16, 13, 0.64)');
  });
});
