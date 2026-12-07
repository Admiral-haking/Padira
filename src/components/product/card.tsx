'use client';

import { memo } from 'react';
import { useProductCardController } from './card.product-card-controller';
import { renderProductCard } from './card.product-card-view';
import { useProductCardDisplaySettings } from './product-card-display-settings';
import type { ProductCardProps } from './card.shared';

export type { ProductCardProps } from './card.shared';

function ProductCardView(props: ProductCardProps) {
  const showDigikalaOfferByDefault = useProductCardDisplaySettings();
  // A placement can still explicitly opt in or out. Otherwise the storefront
  // setting controls every product card consistently.
  const model = useProductCardController({
    ...props,
    showDigikalaOffer: props.showDigikalaOffer ?? showDigikalaOfferByDefault,
  });
  return renderProductCard(model);
}

export const ProductCard = memo(ProductCardView);
