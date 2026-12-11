'use server';

import SectionCard from '@/components/section-card';
import DealCountdown from './deal-countdown';
import DiscountClient from './discount-client';
import SectionLink from './section-link';
import { loadDiscount } from './loaders';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

export default async function DiscountProducts() {
  const products = await loadDiscount();
  if (!products.length) return null;

  // `flush` so the carousel bleeds to the card edge: a half-visible card at the
  // boundary is what tells a shopper the row scrolls.
  return (
    <SectionCard
      id="home-discount"
      title={PADIRA_DEMO_COPY.sections.discount}
      titleImageSrc="/section-titles/amazing.svg"
      action={
        <div className="flex shrink-0 items-center gap-3">
          <DealCountdown />
          <SectionLink href="/store?sort=discount" tone="flash" />
        </div>
      }
      flush
      variant="flash"
    >
      <DiscountClient products={products} />
    </SectionCard>
  );
}
