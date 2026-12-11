'use client';

import { PDP_STICKY_TOP } from '../pdp-tokens';
import ProductBuyBox from './ProductBuyBox';
import ProductGallery from './ProductGallery';
import ProductSummaryColumn from './ProductSummaryColumn';
import StockNotifyForm from './StockNotifyForm';
import type { useProductDetailClientController } from './view.client.product-detail-client-controller';
import { ProductGallery as StorefrontGallery } from '@/components/storefront/storefront-primitives';

type Model = ReturnType<typeof useProductDetailClientController>;

/** Responsive grid for the product gallery, details and purchase panel. */
export default function ProductMainGrid({
  model,
  storeName,
  onNotify,
}: {
  model: Model;
  storeName: string;
  onNotify: () => void;
}) {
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
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(260px,300px)] md:gap-x-3 md:gap-y-3 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,0.85fr)_minmax(272px,316px)] lg:gap-x-4">
      <div
        className="min-w-0 md:col-start-1 md:row-start-1 lg:col-start-1 lg:row-start-1 lg:sticky"
        style={{ top: PDP_STICKY_TOP.lg }}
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
      </div>

      <div className="min-w-0 md:col-start-1 md:row-start-2 lg:col-start-2 lg:row-start-1">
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
      </div>

      <div className="flex min-w-0 flex-col gap-2 md:col-start-2 md:row-span-2 md:row-start-1 lg:col-start-3 lg:row-span-1 lg:row-start-1">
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
          <div id="stock-notify" className="scroll-mt-24">
            <StockNotifyForm
              productId={product.id}
              productSlug={product.slug}
              productTitle={product.title}
              variantId={effectiveVariant?.id}
              currentPrice={effectiveVariant?.finalPrice}
              enablePriceDrop
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
