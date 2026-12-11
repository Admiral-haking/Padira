import type { Props } from './variant-full';
import { useFormContext } from 'react-hook-form';
import { isDiscreteInventoryTrackingUnit } from '@/lib/inventory-state';

export function useVariantFullController({
  onDelete,
  index,
  PRICE_MODEL_OPTIONS,
  UNIT_OPTIONS,
  basePrice,
  hasOfferPreview,
  discountedPrice,
  variantAttributes,
  offerEnabled,
  minimized = false,
}: Props) {
  const { watch } = useFormContext();
  const inventoryTracking = watch(`variants.${index}.inventoryTracking`);

  return {
    onDelete,
    index,
    PRICE_MODEL_OPTIONS,
    UNIT_OPTIONS,
    basePrice,
    hasOfferPreview,
    discountedPrice,
    variantAttributes,
    offerEnabled,
    minimized,
    inventoryStep: isDiscreteInventoryTrackingUnit(inventoryTracking) ? 1 : 0.001,
  };
}
