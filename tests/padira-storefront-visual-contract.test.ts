import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFile(file, 'utf8');

describe('Padira storefront visual contract', () => {
  it('uses the shadcn card contract for public section surfaces', async () => {
    const sectionCard = await read('src/components/section-card.tsx');

    expect(sectionCard).toContain("from '@/components/ui/card'");
    expect(sectionCard).toContain('<CardHeader');
    expect(sectionCard).toContain('<CardContent');
    expect(sectionCard).toContain('bg-card');
    expect(sectionCard).toContain('text-card-foreground');
  });

  it('uses accessible shadcn tabs for product rails', async () => {
    const tabs = await read('src/views/home/components/tabbed-product-section.client.tsx');

    expect(tabs).toContain("from '@/components/ui/tabs'");
    expect(tabs).toMatch(/<Tabs\s/);
    expect(tabs).toContain('<TabsList');
    expect(tabs).toContain('<TabsTrigger');
    expect(tabs).toContain('onValueChange');
  });

  it('keeps product states and catalog loading on shared primitives', async () => {
    const [card, primitives, skeleton] = await Promise.all([
      read('src/components/product/card.product-card-view.tsx'),
      read('src/components/storefront/storefront-primitives.tsx'),
      read('src/views/store/components/grid-skeleton.tsx'),
    ]);

    expect(card).toContain("from '@/components/ui/badge'");
    expect(primitives).toContain("from '@/components/ui/badge'");
    expect(skeleton).toContain("from '@/components/ui/skeleton'");
    expect(skeleton).toContain('<ShadcnSkeleton');
  });

  it('uses shadcn select and drawer controls for catalog sorting and filters', async () => {
    const [sort, filters] = await Promise.all([
      read('src/views/store/components/sort.tsx'),
      read('src/views/store/components/filters.tsx'),
    ]);

    expect(sort).toContain("from '@/components/ui/select'");
    expect(sort).toContain('<SelectTrigger');
    expect(sort).toContain('<SelectContent');
    expect(filters).toContain("from '@/components/ui/drawer'");
    expect(filters).toContain('<DrawerContent');
    expect(filters).toContain("from '@/components/ui/button'");
  });

  it('keeps the confectionery fallback and product routes intact', async () => {
    const [sharedCard, homeLink, storeGrid] = await Promise.all([
      read('src/components/product/card.shared.ts'),
      read('src/views/home/components/section-link.tsx'),
      read('src/views/store/components/grid-client.tsx'),
    ]);

    expect(sharedCard).toContain('/posters/padira-category-materials.svg');
    expect(homeLink).toContain("from '@/components/ui/button'");
    expect(storeGrid).toContain('ProductCard {...product}');
    expect(storeGrid).toContain('/api/store/products?');
  });
});
