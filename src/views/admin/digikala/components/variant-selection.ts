import { useMemo, useState } from 'react';

type SelectableVariant = { id?: number; product_variant_id?: number };

export function useVariantSelection(items: SelectableVariant[]) {
  const [selectedVariants, setSelectedVariants] = useState<Set<number>>(new Set());
  const selectableVariantIds = useMemo(
    () =>
      items
        .map((item) => Number(item.product_variant_id || item.id))
        .filter((id) => Number.isFinite(id) && id > 0),
    [items],
  );
  const allVariantsSelected =
    selectableVariantIds.length > 0 && selectableVariantIds.every((id) => selectedVariants.has(id));
  const someVariantsSelected = selectableVariantIds.some((id) => selectedVariants.has(id));

  function toggleSelectVariant(id: number, checked: boolean) {
    setSelectedVariants((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleSelectAllVariants(checked: boolean) {
    setSelectedVariants(checked ? new Set(selectableVariantIds) : new Set());
  }

  return {
    selectedVariants,
    setSelectedVariants,
    selectableVariantIds,
    allVariantsSelected,
    someVariantsSelected,
    toggleSelectVariant,
    toggleSelectAllVariants,
  };
}
