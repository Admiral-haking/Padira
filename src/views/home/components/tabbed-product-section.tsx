// Deliberately no `'use server'`. That directive marks a module as a Server
// Actions file, not a server component.
import SectionCard from '@/components/section-card';
import type { ProductCardProps } from '@/components/product';
import SectionLink from './section-link';
import TabbedProductSectionClient, { type ProductTab } from './tabbed-product-section.client';

/**
 * A titled product section with category tabs — the shape shared by the
 * best-sellers and newest rows.
 *
 * Both used to be near-identical copies differing only in title, link and
 * loader; the reference storefront gives both the same tabbed treatment, so
 * they collapse into this one component.
 *
 * `tabs` is a prop rather than something this component loads. See
 * `product-tabs.ts` — fetching the category tree in here meant a cached call
 * inside a streamed Suspense boundary, which failed on the server.
 */
export default function TabbedProductSection({
  id,
  title,
  titleImageSrc,
  subtitle,
  href,
  products,
  tabs,
}: {
  id: string;
  title: string;
  titleImageSrc?: string;
  subtitle?: string;
  href: string;
  products: ProductCardProps[];
  tabs: ProductTab[];
}) {
  if (!products.length) return null;

  return (
    <SectionCard
      id={id}
      title={title}
      titleImageSrc={titleImageSrc}
      subtitle={subtitle}
      action={<SectionLink href={href} />}
      flush
      variant="highlight"
    >
      <TabbedProductSectionClient products={products} tabs={tabs} href={href} />
    </SectionCard>
  );
}
