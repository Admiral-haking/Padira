'use client';

import { Box } from '@mui/material';
import type { ComponentProps } from 'react';

import MarketplaceControls from './marketplace-controls';
import type { VariantResponse } from './type';

type MarketplaceUpdate = NonNullable<ComponentProps<typeof MarketplaceControls>['onUpdated']>;

type Props = {
  variant: VariantResponse;
  onUpdated: MarketplaceUpdate;
};

/** Presentation boundary for the expanded per-marketplace controls of a variant. */
export function VariantMarketplaceDetail({ variant, onUpdated }: Props) {
  return (
    <Box id={`mp-controls-${variant._id}`}>
      <MarketplaceControls variant={variant} onUpdated={onUpdated} />
    </Box>
  );
}
