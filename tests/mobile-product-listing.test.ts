import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

async function source(relativePath: string) {
  return readFile(path.join(root, relativePath), 'utf8');
}

describe('mobile product listing UX guards', () => {
  it('keeps product cards light on mobile with the image as purchase entry point', async () => {
    const card = await source('src/components/product/card.product-card-view.tsx');

    // Product actions belong in the fixed footer dock, never over the image.
    expect(card).not.toContain('toggleWishlist');
    expect(card).toContain('toggleCompare');
    expect(card).toContain('مشاهده و خرید');
    expect(card).toContain('خرید');
    expect(card).toContain("display: { xs: 'none', sm: 'inline' }");
    expect(card).toContain("display: { xs: 'inline', sm: 'none' }");
    expect(card).toContain("display: { xs: 'none', sm: 'block' }");
    // The compact stock badge follows its text rather than covering the photo.
    expect(card).toContain("width: 'auto'");
    expect(card).toContain("bgcolor: 'error.main'");
    // Was a responsive shadow pair (xs 6px / sm 14px). Cards carry no shadow at
    // any breakpoint now — see the flat-surface guard in
    // home-product-card-consistency.
    expect(card).not.toContain('0 6px 18px');
    expect(card).toContain("aspectRatio: '1 / 1'");
    expect(card).toContain("objectFit: 'contain'");
    expect(card).toContain('component={Link}');
    expect(card).toContain("aria-label={inStock ? 'مشاهده و خرید' : 'ناموجود'}");
    expect(card).toContain("overflowWrap: 'anywhere'");
    expect(card).toContain("wordBreak: 'break-word'");
  });

  it('keeps the store grid compact on mobile', async () => {
    const gridClient = await source('src/views/store/components/grid-client.tsx');
    const grid = await source('src/views/store/components/grid.tsx');

    expect(gridClient).toContain('spacing={{ xs: 0.75, sm: 1, md: 1.25 }}');
    // The redesign moved the compact subcategory rail out of grid.tsx into its
    // own row component; it still scrolls horizontally rather than wrapping.
    expect(grid).toContain('StoreSubcategoryRow');
  });
});
