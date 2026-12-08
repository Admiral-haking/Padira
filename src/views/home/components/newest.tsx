import TabbedProductSection from './tabbed-product-section';
import type { ProductTab } from './tabbed-product-section.client';
import { loadNewest } from './loaders';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

/**
 * Two full rows at the widest breakpoint (4 per row). The loader returns 12,
 * which rendered as three rows and made this one section taller than everything
 * above it combined; "مشاهده همه" carries the rest.
 */
const MAX_CARDS = 8;

export default async function NewestProducts({ tabs }: { tabs: ProductTab[] }) {
  const products = (await loadNewest()).slice(0, MAX_CARDS);
  if (!products.length) return null;

  return (
    <TabbedProductSection
      id="home-newest"
      title={PADIRA_DEMO_COPY.sections.newest}
      titleImageSrc="/section-titles/padira-newest.svg"
      href="/store?sort=newest"
      products={products}
      tabs={tabs}
    />
  );
}
