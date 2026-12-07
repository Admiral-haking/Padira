'use client';

import { Box, Stack } from '@mui/material';

import DigikalaOffer from '@/components/product/digikala-offer';
import { useProductCardDisplaySettings } from '@/components/product/product-card-display-settings';
import { PDP_MAIN_GRID_AREAS, PDP_MAIN_GRID_COLUMNS, PDP_STICKY_TOP } from '../pdp-tokens';
import ProductBuyBox from './ProductBuyBox';
import ProductGallery from './ProductGallery';
import ProductSummaryColumn from './ProductSummaryColumn';
import StockNotifyForm from './StockNotifyForm';
import type { useProductDetailClientController } from './view.client.product-detail-client-controller';
import { ProductGallery as StorefrontGallery } from '@/components/storefront/storefront-primitives';

type Model = ReturnType<typeof useProductDetailClientController>;

/**
 * The above-the-fold grid: gallery, summary, buy box.
 *
 * Three columns at `lg`, gallery+summary stacked beside the buy box at `md`, one
 * column on mobile. The buy box keeps its own column at `md` because collapsing
 * it under the spec list is exactly the problem the redesign set out to fix.
 */
export default function ProductMainGrid({
  model,
  storeName,
  onNotify,
}: {
  model: Model;
  storeName: string;
  onNotify: () => void;
}) {
  const showDigikalaOffer = useProductCardDisplaySettings();
  const {
    product,
    variantAttributes,
    variantColorSwatchMap,
    selections,
    selectionErrors,
    activeImage,
    displayVariant,
    effectiveVariant,
    isPerUnit,
    inStock,
    quantity,
    requestedQty,
    minOrder,
    inputMax,
    quantityConstraintLabel,
    clampFixedQuantity,
    clampPerUnitQuantity,
    setQuantity,
    setRequestedQty,
    setSelectionErrors,
    isOptionDisabled,
    handleAttributeSelect,
    handleThumbnailClick,
    handleAddToCart,
  } = model;

  const minimum = isPerUnit ? (minOrder ?? 0.001) : Math.max(1, Math.ceil(minOrder ?? 1));

  const handleQuantityChange = (value: number) => {
    const next = isPerUnit ? clampPerUnitQuantity(value) : clampFixedQuantity(value);
    if (next === undefined) return;
    if (isPerUnit) setRequestedQty(next);
    else setQuantity(next);
    setSelectionErrors((previous) => previous.filter((error) => error.key !== 'qty'));
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: PDP_MAIN_GRID_COLUMNS,
        gridTemplateAreas: PDP_MAIN_GRID_AREAS,
        columnGap: { md: 1.5, lg: 2 },
        rowGap: { xs: 1.5, md: 1.5 },
        alignItems: 'start',
      }}
    >
      <Box
        sx={{
          gridArea: 'gallery',
          minWidth: 0,
          position: { lg: 'sticky' },
          top: PDP_STICKY_TOP,
        }}
      >
        <StorefrontGallery title={product.title}>
          <ProductGallery
            title={product.title}
            productId={product.id}
            activeImage={activeImage}
            thumbnails={displayVariant?.media ?? []}
            onThumbnailClick={handleThumbnailClick}
            model3d={product.model3d}
          />
        </StorefrontGallery>
      </Box>

      <Box sx={{ gridArea: 'summary', minWidth: 0 }}>
        <ProductSummaryColumn
          product={product}
          effectiveVariant={effectiveVariant}
          variantAttributes={variantAttributes}
          selections={selections}
          variantColorSwatchMap={variantColorSwatchMap}
          selectionErrors={selectionErrors}
          isOptionDisabled={isOptionDisabled}
          onSelect={handleAttributeSelect}
        />
      </Box>

      <Stack gap={1} sx={{ gridArea: 'buybox', minWidth: 0 }}>
        <ProductBuyBox
          variant={effectiveVariant}
          storeName={storeName}
          guarantee={product.guarantee}
          isPerUnit={isPerUnit}
          inStock={inStock}
          quantity={isPerUnit ? requestedQty : quantity}
          minimum={minimum}
          inputMax={inputMax}
          quantityConstraintLabel={quantityConstraintLabel}
          onQuantityChange={handleQuantityChange}
          onAddToCart={handleAddToCart}
          onNotify={onNotify}
        />

        {!inStock ? (
          <Box id="stock-notify" sx={{ scrollMarginTop: 96 }}>
            <StockNotifyForm
              productId={product.id}
              productSlug={product.slug}
              productTitle={product.title}
              variantId={effectiveVariant?.id}
              currentPrice={effectiveVariant?.finalPrice}
              enablePriceDrop
            />
          </Box>
        ) : null}

        {showDigikalaOffer && product.digikalaOffer ? (
          <DigikalaOffer offer={product.digikalaOffer} size="expanded" />
        ) : null}
      </Stack>
    </Box>
  );
}
