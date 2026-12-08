import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  PADIRA_DEMO_CATEGORIES,
  PADIRA_DEMO_COPY,
  PADIRA_FALLBACK_ASSETS,
  resolvePadiraDemoAsset,
} from '@/content/padira-demo-content';

const visibleFiles = [
  'src/app/(public)/page.tsx',
  'src/app/(public)/store/page.tsx',
  'src/app/layout.tsx',
  'src/components/search/storefront-search.tsx',
  'src/views/home/components/targeted-links.ts',
  'src/views/store/category-image.ts',
  'src/views/store/components/StoreResultsToolbar.tsx',
  'src/components/creative-tim/blocks/simple-product-details-01.tsx',
];

const read = (file: string) => readFileSync(file, 'utf8');

describe('Padira confectionery content contract', () => {
  it('defines replaceable, local demo categories and copy for baking supplies', () => {
    expect(PADIRA_DEMO_CATEGORIES.map((item) => item.label)).toEqual(
      expect.arrayContaining(['مواد اولیه', 'ابزار قنادی', 'قالب و پخت', 'تزئین و بسته‌بندی']),
    );
    expect(PADIRA_DEMO_CATEGORIES.every((item) => item.imageSrc.startsWith('/'))).toBe(true);
    expect(PADIRA_DEMO_COPY.hero.title).toContain('مواد اولیه');
    expect(PADIRA_DEMO_COPY.search.popular).toEqual(
      expect.arrayContaining(['پودر کاکائو', 'قالب کیک', 'رنگ خوراکی']),
    );
  });

  it('uses local Padira artwork whenever a legacy or missing fallback is supplied', () => {
    expect(existsSync(`public${PADIRA_FALLBACK_ASSETS.hero}`)).toBe(true);
    expect(existsSync(`public${PADIRA_FALLBACK_ASSETS.materials}`)).toBe(true);
    expect(resolvePadiraDemoAsset(undefined)).toBe(PADIRA_FALLBACK_ASSETS.hero);
    expect(resolvePadiraDemoAsset('/posters/home-assets/collection-shoes-v2.webp')).toBe(
      PADIRA_FALLBACK_ASSETS.materials,
    );
    expect(resolvePadiraDemoAsset('/uploads/real-product.webp')).toBe('/uploads/real-product.webp');
  });

  it('keeps visible route copy inside the confectionery domain', () => {
    const source = visibleFiles.map(read).join('\n');
    expect(source).toContain('لوازم قنادی');
    expect(source).not.toMatch(
      /(?:^|[\s،؛])(?:کفش|کیف|پوشاک|عطر|لباس زنانه|لباس مردانه)(?=$|[\s،؛])|\b(?:shoe|shoes|fashion|boutique|blouse|jeans|jacket)\b/i,
    );
  });

  it('does not expose disabled marketplace names in public review chrome', () => {
    const reviews = read('src/views/product/components/ProductReviews.tsx');

    expect(reviews).not.toContain('دیجی‌کالا');
    expect(reviews).not.toContain("filter === 'digikala'");
  });
});
