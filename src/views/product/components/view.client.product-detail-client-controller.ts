'use client';
import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { useCart } from '@/hooks/cart/useCart';
import { useAuth } from '@/auth';
import { userHasAdminAccess } from '@/auth/permissions';
import type {
  ProductDetailData,
  ProductVariantDetail,
  ProductVariantMedia,
  VariantAttributeDefinition,
} from '../data';
import {
  applySingleOptionDefaults,
  FALLBACK_IMAGE,
  filterVariants,
  findExactVariant,
  formatQuantity,
  resolveVariantImage,
  type AttributeSelection,
  type SelectionError,
} from './view-client-helpers';
import { roundInventoryQuantity } from '@/lib/inventory-state';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { trackCommerceEvent } from '@/lib/commerce-analytics';
import { colorHexForName } from '@/services/catalog/product-color';

function isDisplaySellable(variant: ProductVariantDetail | undefined): boolean {
  return (variant?.inventoryQuantity ?? 0) > 0;
}

function pickDisplayVariant(variants: ProductVariantDetail[]): ProductVariantDetail | undefined {
  return variants.find(isDisplaySellable) ?? variants[0];
}

export function useProductDetailClientController({
  product,
  initialVariantId,
  storeName,
}: {
  product: ProductDetailData;
  initialVariantId?: string;
  /**
   * Resolved on the server — پادیرا and پادیرا share this codebase, so the buy
   * box cannot hardcode a shop name without printing the wrong one on one site.
   */
  storeName: string;
}) {
  const { addFixedLine, addPerUnitLine, lines } = useCart();
  const { record: recordRecentlyViewed } = useRecentlyViewed();

  // Record the visit once per product, after mount so it never blocks paint.
  useEffect(() => {
    recordRecentlyViewed(product.id);
    const firstVariant = product.variants[0];
    trackCommerceEvent('view_item', {
      items: [
        {
          productId: product.id,
          variantId: firstVariant?.id,
          price: firstVariant?.finalPrice,
        },
      ],
      value: firstVariant?.finalPrice,
    });
  }, [product.id, product.variants, recordRecentlyViewed]);

  const { user } = useAuth();
  const isAdmin = userHasAdminAccess(user);
  const hasVariants = product.variants.length > 0;
  const variantAttributes = product.variantAttributes ?? [];
  const reviews = product.reviews ?? [];
  const reviewStats = product.reviewStats;
  const variantMap = useMemo(() => {
    const map = new Map<string, ProductVariantDetail>();
    product.variants.forEach((variant) => {
      map.set(variant.id, variant);
    });
    return map;
  }, [product.variants]);

  const variantColorSwatchMap = useMemo(() => {
    const map = new Map<string, string[]>();
    product.variants.forEach((variant) => {
      if (!Array.isArray(variant.colorSwatches) || variant.colorSwatches.length === 0) {
        return;
      }
      const seen = new Set<string>();
      const normalized: string[] = [];
      variant.colorSwatches.forEach((swatch) => {
        if (typeof swatch !== 'string') {
          return;
        }
        const canonical = colorHexForName(swatch.trim());
        if (!canonical) {
          return;
        }
        const key = canonical.toUpperCase();
        if (seen.has(key)) {
          return;
        }
        seen.add(key);
        normalized.push(canonical);
      });
      if (normalized.length > 0) {
        map.set(variant.id, normalized);
      }
    });
    return map;
  }, [product.variants]);

  const [selections, setSelections] = useState<AttributeSelection>(() =>
    applySingleOptionDefaults({}, product.variants, variantAttributes),
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [requestedQty, setRequestedQty] = useState<number>(1);
  const [activeImage, setActiveImage] = useState<string>(() =>
    resolveVariantImage(pickDisplayVariant(product.variants)),
  );
  const [selectionErrors, setSelectionErrors] = useState<SelectionError[]>([]);
  const initializedVariantRef = useRef<string | null>(null);

  const [showSuc, setShowSuc] = useState(false);

  const matchingVariants = useMemo(
    () => filterVariants(product.variants, selections, variantAttributes),
    [product.variants, selections, variantAttributes],
  );

  const displayVariant =
    matchingVariants.find(isDisplaySellable) ??
    matchingVariants[0] ??
    pickDisplayVariant(product.variants);
  const selectedVariant = useMemo(
    () => findExactVariant(product.variants, selections, variantAttributes),
    [product.variants, selections, variantAttributes],
  );

  const effectiveVariant = selectedVariant ?? displayVariant;
  const isPerUnit = effectiveVariant?.priceModel === 'per_unit';
  const inStock = (effectiveVariant?.inventoryQuantity ?? 0) > 0;
  const lowStock =
    inStock && effectiveVariant?.lowStockThreshold !== undefined
      ? effectiveVariant.inventoryQuantity <= (effectiveVariant.lowStockThreshold ?? 0)
      : false;

  const rawMinOrder = effectiveVariant?.minimumOrderQuantity;
  const rawMaxOrder = effectiveVariant?.maximumOrderQuantity;
  const minOrder = typeof rawMinOrder === 'number' && rawMinOrder > 0 ? rawMinOrder : undefined;
  const maxOrderCandidate =
    typeof rawMaxOrder === 'number' && rawMaxOrder > 0 ? rawMaxOrder : undefined;
  const maxOrder =
    maxOrderCandidate !== undefined && minOrder !== undefined && maxOrderCandidate < minOrder
      ? minOrder
      : maxOrderCandidate;

  const effectiveInventoryLimit =
    typeof effectiveVariant?.inventoryQuantity === 'number'
      ? effectiveVariant.inventoryQuantity
      : undefined;

  const inputMax = (() => {
    if (maxOrder !== undefined && typeof effectiveInventoryLimit === 'number') {
      return Math.min(maxOrder, effectiveInventoryLimit);
    }
    return maxOrder ?? effectiveInventoryLimit;
  })();

  const clampFixedQuantity = (value: number): number | undefined => {
    if (Number.isNaN(value) || value <= 0) {
      return undefined;
    }
    const minQty = Math.max(1, Math.ceil(minOrder ?? 1));
    const inventoryCapRaw = effectiveVariant?.inventoryQuantity ?? Number.MAX_SAFE_INTEGER;
    const inventoryCap =
      Number.isFinite(inventoryCapRaw) && inventoryCapRaw >= 0
        ? Math.floor(inventoryCapRaw)
        : Number.MAX_SAFE_INTEGER;
    const maxOrderRaw = maxOrder !== undefined ? Math.floor(maxOrder) : Number.MAX_SAFE_INTEGER;
    let effectiveMax = Math.min(
      Number.isFinite(inventoryCap) ? Math.max(minQty, inventoryCap) : Number.MAX_SAFE_INTEGER,
      Number.isFinite(maxOrderRaw) ? Math.max(minQty, maxOrderRaw) : Number.MAX_SAFE_INTEGER,
    );
    if (!Number.isFinite(effectiveMax)) {
      effectiveMax = Math.max(minQty, inventoryCap);
    }
    if (effectiveMax < minQty) {
      effectiveMax = minQty;
    }
    return Math.min(Math.max(Math.floor(value), minQty), effectiveMax);
  };

  const clampPerUnitQuantity = (value: number): number | undefined => {
    if (Number.isNaN(value) || value <= 0) {
      return undefined;
    }
    let result = roundInventoryQuantity(value);
    if (minOrder !== undefined && result < minOrder) {
      result = minOrder;
    }
    if (maxOrder !== undefined && result > maxOrder) {
      result = maxOrder;
    }
    if (typeof effectiveInventoryLimit === 'number' && effectiveInventoryLimit > 0) {
      result = Math.min(result, effectiveInventoryLimit);
    }
    return roundInventoryQuantity(result);
  };

  const quantityConstraintLabel = (() => {
    if (!minOrder && !maxOrder) {
      return undefined;
    }
    const unitLabel =
      isPerUnit && effectiveVariant?.unitOfMeasure ? ` ${effectiveVariant.unitOfMeasure}` : '';
    if (minOrder && maxOrder) {
      return `حداقل ${formatQuantity(minOrder)} و حداکثر ${formatQuantity(maxOrder)} در هر سفارش${unitLabel}`;
    }
    if (minOrder) {
      return `حداقل سفارش: ${formatQuantity(minOrder)}${unitLabel}`;
    }
    return maxOrder ? `حداکثر سفارش: ${formatQuantity(maxOrder)}${unitLabel}` : undefined;
  })();

  useEffect(() => {
    const fallbackFixed = Math.max(1, Math.ceil(minOrder ?? 1));
    const fallbackPerUnit = minOrder ?? 1;

    if (isPerUnit) {
      setRequestedQty(roundInventoryQuantity(fallbackPerUnit));
    } else {
      setQuantity(fallbackFixed);
    }
  }, [effectiveVariant?.id, isPerUnit, minOrder]);

  useEffect(() => {
    setActiveImage(resolveVariantImage(displayVariant));
  }, [displayVariant?.id]);

  useEffect(() => {
    setSelections((prev) => applySingleOptionDefaults(prev, product.variants, variantAttributes));
  }, [product.variants, variantAttributes]);

  const cartVariantMessages = useMemo(
    () =>
      lines
        .filter((line) => line.productId === product.id)
        .map((line) => {
          const variant = variantMap.get(line.variantId);
          const attributeEntries = variant?.attributeEntries ?? [];
          const descriptor = attributeEntries.length
            ? attributeEntries.map(({ label, value }) => `${label} ${value}`).join(' | ')
            : (variant?.attributesSummary ?? line.attributesSummary ?? product.title);
          return {
            variantId: line.variantId,
            text: `${descriptor} به سبد خرید شما اضافه شده است.`,
          };
        }),
    [lines, product.id, product.title, variantMap],
  );

  const clearSelectionError = (attrKey: string) => {
    setSelectionErrors((prev) =>
      prev.filter(
        (error) => error.key !== attrKey && error.key !== 'variant' && error.key !== 'stock',
      ),
    );
  };
  useEffect(() => {
    if (!initialVariantId) {
      initializedVariantRef.current = null;
      return;
    }
    if (initializedVariantRef.current === initialVariantId) {
      return;
    }
    const variant = variantMap.get(initialVariantId);
    if (!variant) {
      return;
    }
    const nextSelections: AttributeSelection = {};
    variantAttributes.forEach((attr) => {
      const value = variant.variantAttributeValues?.[attr.key];
      if (value) {
        nextSelections[attr.key] = value;
      }
    });
    setSelections(nextSelections);
    setActiveImage(resolveVariantImage(variant));
    setSelectionErrors([]);
    initializedVariantRef.current = initialVariantId;
  }, [initialVariantId, variantMap, variantAttributes]);

  const isOptionDisabled = useCallback(
    (attribute: VariantAttributeDefinition, optionValue: string) => {
      const prospectiveSelections: AttributeSelection = {
        ...selections,
        [attribute.key]: optionValue,
      };
      const matching = filterVariants(product.variants, prospectiveSelections, variantAttributes);
      if (!matching.length) {
        return true;
      }
      return !matching.some((variant) => (variant.inventoryQuantity ?? 0) > 0);
    },
    [product.variants, selections, variantAttributes],
  );

  const handleAttributeSelect = (attribute: VariantAttributeDefinition, value: string) => {
    if (isOptionDisabled(attribute, value)) {
      return;
    }

    let shouldClearError = false;
    let variantUnavailable = false;

    setSelections((prev) => {
      const currentValue = prev[attribute.key];
      const nextValue = currentValue === value ? undefined : value;

      if (nextValue === undefined) {
        shouldClearError = true;
        return {
          ...prev,
          [attribute.key]: undefined,
        };
      }

      const updatedSelections: AttributeSelection = {
        ...prev,
        [attribute.key]: nextValue,
      };

      const matchingVariantsForSelection = filterVariants(
        product.variants,
        updatedSelections,
        variantAttributes,
      );

      if (matchingVariantsForSelection.length > 0) {
        shouldClearError = true;
        return updatedSelections;
      }

      variantUnavailable = true;
      return prev;
    });

    if (variantUnavailable) {
      setSelectionErrors([{ key: 'variant', message: 'این ترکیب در حال حاضر موجود نیست.' }]);
    } else if (shouldClearError) {
      clearSelectionError(attribute.key);
    }
  };

  const handleThumbnailClick = (media: ProductVariantMedia) => {
    const nextImage = media.fullUrl ?? media.previewUrl ?? FALLBACK_IMAGE;
    setActiveImage(nextImage);
  };

  const handleAddToCart = () => {
    const missingAttributes = variantAttributes
      .filter((attr) => attr.options.length > 0 && !selections[attr.key])
      .map((attr) => ({ key: attr.key, message: `لطفاً ${attr.label} را انتخاب کنید.` }));

    if (missingAttributes.length > 0) {
      setSelectionErrors(missingAttributes);
      return;
    }

    if (!selectedVariant) {
      setSelectionErrors([{ key: 'variant', message: 'گزینه انتخاب شده در دسترس نیست.' }]);
      return;
    }

    if (!inStock) {
      setSelectionErrors([{ key: 'stock', message: 'این ترکیب در حال حاضر موجود نیست.' }]);
      return;
    }

    if (isPerUnit && requestedQty <= 0) {
      setSelectionErrors([{ key: 'qty', message: 'لطفاً مقدار معتبر وارد کنید.' }]);
      return;
    }

    const variantMin =
      typeof selectedVariant.minimumOrderQuantity === 'number' &&
      selectedVariant.minimumOrderQuantity > 0
        ? selectedVariant.minimumOrderQuantity
        : undefined;
    const variantMaxCandidate =
      typeof selectedVariant.maximumOrderQuantity === 'number' &&
      selectedVariant.maximumOrderQuantity > 0
        ? selectedVariant.maximumOrderQuantity
        : undefined;
    const variantMax =
      variantMaxCandidate !== undefined &&
      variantMin !== undefined &&
      variantMaxCandidate < variantMin
        ? variantMin
        : variantMaxCandidate;
    const qtyLabel = selectedVariant.priceModel === 'per_unit' ? 'مقدار' : 'تعداد';
    const unitSuffix =
      selectedVariant.priceModel === 'per_unit' && selectedVariant.unitOfMeasure
        ? ` ${selectedVariant.unitOfMeasure}`
        : '';

    if (selectedVariant.priceModel === 'per_unit') {
      if (variantMin !== undefined && requestedQty < variantMin) {
        setSelectionErrors([
          {
            key: 'qty',
            message: `حداقل ${qtyLabel} قابل سفارش ${formatQuantity(variantMin)}${unitSuffix} است.`,
          },
        ]);
        return;
      }
      if (variantMax !== undefined && requestedQty > variantMax) {
        setSelectionErrors([
          {
            key: 'qty',
            message: `حداکثر ${qtyLabel} قابل سفارش ${formatQuantity(variantMax)}${unitSuffix} است.`,
          },
        ]);
        return;
      }
    } else {
      if (variantMin !== undefined && quantity < variantMin) {
        setSelectionErrors([
          {
            key: 'qty',
            message: `حداقل ${qtyLabel} قابل سفارش ${formatQuantity(variantMin)}${unitSuffix} است.`,
          },
        ]);
        return;
      }
      if (variantMax !== undefined && quantity > variantMax) {
        setSelectionErrors([
          {
            key: 'qty',
            message: `حداکثر ${qtyLabel} قابل سفارش ${formatQuantity(variantMax)}${unitSuffix} است.`,
          },
        ]);
        return;
      }
    }

    const summary = selectedVariant.attributesSummary || undefined;
    const line = {
      productId: product.id,
      productSlug: product.slug,
      title: product.title,
      variantId: selectedVariant.id,
      sku: selectedVariant.sku,
      priceModel: selectedVariant.priceModel,
      unitOfMeasure: selectedVariant.unitOfMeasure,
      unitPriceBase: selectedVariant.unitPrice,
      variantOfferAmount: selectedVariant.offerAmount ?? 0,
      mediaThumbId: selectedVariant.mediaThumbId,
      attributesSummary: summary,
      weightGramsPerUnit: selectedVariant.weightGramsPerUnit,
      minimumOrderQuantity: selectedVariant.minimumOrderQuantity,
      maximumOrderQuantity: selectedVariant.maximumOrderQuantity,
    } as const;

    if (selectedVariant.priceModel === 'per_unit') {
      const normalized = clampPerUnitQuantity(requestedQty) ?? requestedQty;
      addPerUnitLine(line, normalized, selectedVariant.unitOfMeasure);
    } else {
      const normalized = clampFixedQuantity(quantity) ?? quantity;
      addFixedLine(line, normalized);
      trackCommerceEvent('add_to_cart', {
        value: selectedVariant.finalPrice * normalized,
        items: [
          {
            productId: product.id,
            variantId: selectedVariant.id,
            sku: selectedVariant.sku,
            quantity: normalized,
            price: selectedVariant.finalPrice,
          },
        ],
      });
    }

    if (selectedVariant.priceModel === 'per_unit') {
      const normalized = clampPerUnitQuantity(requestedQty) ?? requestedQty;
      trackCommerceEvent('add_to_cart', {
        value: selectedVariant.finalPrice * normalized,
        items: [
          {
            productId: product.id,
            variantId: selectedVariant.id,
            sku: selectedVariant.sku,
            quantity: normalized,
            price: selectedVariant.finalPrice,
          },
        ],
      });
    }

    setSelectionErrors([]);
    setShowSuc(true);
  };

  return {
    product,
    initialVariantId,
    storeName,
    isAdmin,
    addFixedLine,
    addPerUnitLine,
    lines,
    hasVariants,
    variantAttributes,
    reviews,
    reviewStats,
    variantMap,
    variantColorSwatchMap,
    selections,
    setSelections,
    quantity,
    setQuantity,
    requestedQty,
    setRequestedQty,
    activeImage,
    setActiveImage,
    selectionErrors,
    setSelectionErrors,
    initializedVariantRef,
    showSuc,
    setShowSuc,
    matchingVariants,
    displayVariant,
    selectedVariant,
    effectiveVariant,
    isPerUnit,
    inStock,
    lowStock,
    rawMinOrder,
    rawMaxOrder,
    minOrder,
    maxOrderCandidate,
    maxOrder,
    effectiveInventoryLimit,
    inputMax,
    clampFixedQuantity,
    clampPerUnitQuantity,
    quantityConstraintLabel,
    cartVariantMessages,
    clearSelectionError,
    isOptionDisabled,
    handleAttributeSelect,
    handleThumbnailClick,
    handleAddToCart,
  };
}
