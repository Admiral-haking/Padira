import TabbedProductSection from './tabbed-product-section';
import type { ProductTab } from './tabbed-product-section.client';
import { loadPopular } from './loaders';

export default async function PopularProducts({ tabs }: { tabs: ProductTab[] }) {
  const products = await loadPopular();
  if (!products.length) return null;

  return (
    <TabbedProductSection
      id="home-popular"
      title="پرفروش‌های پادیرا"
      titleImageSrc="/section-titles/bestsellers.svg"
      href="/store?sort=popular"
      products={products}
      tabs={tabs}
    />
  );
}
