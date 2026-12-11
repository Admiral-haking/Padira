'use client';

import { useEffect, useRef } from 'react';

import { Separator } from '@/components/ui/separator';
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

/** Product identity, variant selection and the compact specification list. */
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
    <div className="flex flex-col gap-2.5 md:gap-3">
      <ProductTitleBlock
        title={product.title}
        brand={product.brand}
        reviewStats={product.reviewStats}
        questionCount={product.questions?.length ?? 0}
      />

      {variantAttributes.length > 0 ? (
        <>
          <Separator />
          <div className="flex flex-col gap-3">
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
          </div>
        </>
      ) : null}

      {selectionErrors.length > 0 ? (
        <div
          ref={errorRef}
          role="alert"
          className="flex flex-col gap-1 rounded-md border border-destructive/20 bg-destructive/10 p-1.5"
        >
          {selectionErrors.map((error) => (
            <p
              key={`${error.key}-${error.message}`}
              className="text-[13px] font-semibold text-destructive"
            >
              {error.message}
            </p>
          ))}
        </div>
      ) : null}

      <Separator />

      <ProductQuickSpecs
        variant={effectiveVariant}
        brand={product.brand}
        productTypeName={product.productTypeName}
        categoryName={product.categories.at(-1)?.name}
        productAttributes={product.productAttributeEntries}
        guarantee={product.guarantee}
      />
    </div>
  );
}
