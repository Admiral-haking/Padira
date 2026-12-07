'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

export function useVisibleProductSelection(ids: string[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const selectedCount = useMemo(() => ids.filter((id) => selected.has(id)).length, [ids, selected]);
  const allSelected = ids.length > 0 && selectedCount === ids.length;
  const someSelected = selectedCount > 0 && !allSelected;

  useEffect(() => {
    setSelected((previous) => {
      const visibleIds = new Set(ids);
      const next = new Set([...previous].filter((id) => visibleIds.has(id)));
      return next.size === previous.size ? previous : next;
    });
  }, [ids]);

  const toggleOne = useCallback((id: string, checked: boolean) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(
    (checked: boolean) => {
      setSelected(checked ? new Set(ids) : new Set());
    },
    [ids],
  );

  return { selected, setSelected, selectedCount, allSelected, someSelected, toggleOne, toggleAll };
}
