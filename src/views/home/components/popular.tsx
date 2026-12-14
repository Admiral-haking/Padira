import TabbedProductSection from './tabbed-product-section';
import type { ProductTab } from './tabbed-product-section.client';
import { loadPopular } from './loaders';
import { PADIRA_DEMO_CATALOG_ENABLED, PADIRA_DEMO_COPY } from '@/content/padira-demo-content';
import { DemoProductPreview } from './demo-catalog-preview';

export default async function PopularProducts({ tabs }: { tabs: ProductTab[] }) {
  const products = await loadPopular();
  if (!products.length) {
    return PADIRA_DEMO_CATALOG_ENABLED ? <DemoProductPreview /> : null;
  }

  return (
    <TabbedProductSection
      id="home-popular"
      title={PADIRA_DEMO_COPY.sections.popular}
      titleImageSrc="/section-titles/bestsellers.svg"
      href="/store?sort=popular"
      products={products}
      tabs={tabs}
    />
  );
}
