'use client';

import { Divider, Stack, Typography } from '@mui/material';
import { useEffect, useRef } from 'react';

import type { ProductDetailData, ProductVariantDetail, VariantAttributeDefinition } from '../data';
import type { SelectionError } from './view-client-helpers';
import AttributeControl from './AttributeControl';
import ProductQuickSpecs from './ProductQuickSpecs';
import ProductTitleBlock from './ProductTitleBlock';

type ProductSummaryColumnProps = {
  product: ProductDetailData;
  effectiveVariant?: ProductVariantDetail;
  variantAttributes: VariantAttributeDefinition[];
  selections: Record<string, string | undefined>;
  variantColorSwatchMap: Map<string, string[]>;
  selectionErrors: SelectionError[];
  isOptionDisabled: (attribute: VariantAttributeDefinition, optionValue: string) => boolean;
  onSelect: (attribute: VariantAttributeDefinition, value: string) => void;
};

/**
 * The middle column: what the product is and which variant you want.
 *
 * Digikala separates "identify and choose" (here) from "pay" (the buy box), which
 * is why the price no longer lives in this column. Selection errors stay here
 * rather than next to the CTA — the control the shopper has to fix is here, and
 * on desktop the two columns sit far enough apart that an error by the button
 * would point at nothing.
 */
export default function ProductSummaryColumn({
  product,
  effectiveVariant,
  variantAttributes,
  selections,
  variantColorSwatchMap,
  selectionErrors,
  isOptionDisabled,
  onSelect,
}: ProductSummaryColumnProps) {
  const errorRef = useRef<HTMLDivElement | null>(null);
  // `handleAddToCart` rejects an incomplete selection from the buy box, which can
  // be a full column away on desktop. Bring the offending picker into view so the
  // rejection is not silent.
  useEffect(() => {
    const shouldRevealSelection = selectionErrors.some((error) => error.key !== 'qty');
    const target = errorRef.current;
    if (!shouldRevealSelection || !target) return;

    const bounds = target.getBoundingClientRect();
    const isVisible = bounds.top >= 0 && bounds.bottom <= window.innerHeight;
    if (isVisible) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  }, [selectionErrors]);

  return (
    <Stack spacing={{ xs: 1.25, md: 1.5 }}>
      <ProductTitleBlock
        title={product.title}
        brand={product.brand}
        reviewStats={product.reviewStats}
        questionCount={product.questions?.length ?? 0}
      />

      {variantAttributes.length > 0 ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            {variantAttributes.map((attribute) => (
              <AttributeControl
                key={attribute.key}
                attribute={attribute}
                selectedValue={selections[attribute.key]}
                variantColorSwatchMap={variantColorSwatchMap}
                isOptionDisabled={isOptionDisabled}
                onSelect={onSelect}
              />
            ))}
          </Stack>
        </>
      ) : null}

      {selectionErrors.length > 0 ? (
        <Stack
          ref={errorRef}
          role="alert"
          spacing={0.5}
          sx={{
            p: 0.75,
            borderRadius: 1,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
            border: '1px solid',
            borderColor: 'rgba(var(--mui-palette-error-mainChannel) / 0.22)',
          }}
        >
          {selectionErrors.map((error) => (
            <Typography
              key={`${error.key}-${error.message}`}
              sx={{ fontSize: 13, color: 'error.main', fontWeight: 600 }}
            >
              {error.message}
            </Typography>
          ))}
        </Stack>
      ) : null}

      <Divider />

      <ProductQuickSpecs
        variant={effectiveVariant}
        brand={product.brand}
        productTypeName={product.productTypeName}
        categoryName={product.categories.at(-1)?.name}
        productAttributes={product.productAttributeEntries}
        guarantee={product.guarantee}
      />
    </Stack>
  );
}
