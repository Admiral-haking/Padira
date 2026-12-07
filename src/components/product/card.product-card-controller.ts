'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  COMPARE_KEY,
  COMPARE_LIMIT,
  LOW_STOCK_THRESHOLD,
  type ProductCardProps,
} from './card.shared';

function readCompareIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = JSON.parse(window.localStorage.getItem(COMPARE_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === 'string' && item.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function useProductCardController({
  id,
  slug,
  title,
  brand,
  finalPrice,
  originalPrice,
  discountPercent,
  inStock,
  stockCount,
  rating = 0,
  reviewCount,
  imageUrl,
  colors = [],
  sizes = [],
  priorityImage = false,
  digikalaOffer,
  showDigikalaOffer = true,
  layoutVariant = 'default',
}: ProductCardProps) {
  const hasDiscount = !!originalPrice && originalPrice > finalPrice;
  const displayColors = colors.slice(0, 4);
  const sizeCount = sizes.length;
  const lowStock =
    inStock && typeof stockCount === 'number' && stockCount > 0 && stockCount < LOW_STOCK_THRESHOLD;
  const href = `/product/${slug}`;
  const [isCompared, setIsCompared] = useState(false);

  useEffect(() => {
    const sync = () => setIsCompared(readCompareIds().includes(id));
    sync();
    window.addEventListener('compare-products:changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('compare-products:changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, [id]);

  const toggleCompare = useCallback(() => {
    const current = readCompareIds();
    const alreadySelected = current.includes(id);
    if (!alreadySelected && current.length >= COMPARE_LIMIT) {
      toast.warning(`حداکثر ${COMPARE_LIMIT.toLocaleString('fa-IR')} کالا قابل مقایسه است.`);
      return;
    }

    const next = alreadySelected ? current.filter((item) => item !== id) : [...current, id];
    window.localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('compare-products:changed'));
    setIsCompared(!alreadySelected);
    toast.success(alreadySelected ? 'کالا از مقایسه حذف شد.' : 'کالا به مقایسه اضافه شد.');
  }, [id]);

  return {
    id,
    slug,
    title,
    brand,
    finalPrice,
    originalPrice,
    discountPercent,
    inStock,
    stockCount,
    rating,
    reviewCount,
    imageUrl,
    colors,
    sizes,
    priorityImage,
    digikalaOffer,
    showDigikalaOffer: showDigikalaOffer && Boolean(digikalaOffer?.productUrl),
    layoutVariant,
    hasDiscount,
    displayColors,
    sizeCount,
    lowStock,
    href,
    isCompared,
    toggleCompare,
  };
}
