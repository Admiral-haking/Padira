'use server';

import { Stack } from '@mui/material';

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
        <Stack direction="row" alignItems="center" gap={1.5} sx={{ flexShrink: 0 }}>
          <DealCountdown />
          <SectionLink href="/store?sort=discount" tone="flash" />
        </Stack>
      }
      flush
      variant="flash"
    >
      <DiscountClient products={products} />
    </SectionCard>
  );
}
