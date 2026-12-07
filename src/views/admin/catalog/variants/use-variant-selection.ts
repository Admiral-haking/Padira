'use client';

import { useCallback, useMemo, useState } from 'react';

export function useVariantSelection(visibleIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectedCount = selectedIds.size;
  const allSelected = useMemo(
    () => visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id)),
    [selectedIds, visibleIds],
  );

  const toggleOne = useCallback((id: string, checked: boolean) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(
    (checked: boolean) => {
      setSelectedIds((previous) => {
        const next = new Set(previous);
        visibleIds.forEach((id) => (checked ? next.add(id) : next.delete(id)));
        return next;
      });
    },
    [visibleIds],
  );

  const toggleRange = useCallback((ids: string[], checked: boolean) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
  }, []);

  return {
    selectedIds,
    setSelectedIds,
    selectedCount,
    allSelected,
    toggleOne,
    toggleAll,
    toggleRange,
  };
}
