'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminColumnVisibility } from '@/components/admin/use-admin-column-visibility';

export type VariantDisplayMode = 'variant' | 'product';

/**
 * State owned by the variants list shell, independent of inventory or bulk
 * operation state. Keeping it here prevents the page controller from mixing
 * navigation concerns with mutation workflows.
 */
export function useVariantViewState(initialSearch = '') {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState(initialSearch);
  const [tab, setTab] = useState(0);
  const [controlsId, setControlsId] = useState<string | null>(null);
  const [displayMode, setDisplayMode] = useState<VariantDisplayMode>('variant');
  const [columnVisibility, setColumnVisibility] = useAdminColumnVisibility();

  const resetPage = useCallback(() => setPage(1), []);

  useEffect(() => {
    setPage(1);
  }, [tab, query]);

  return {
    page,
    setPage,
    query,
    setQuery,
    tab,
    setTab,
    controlsId,
    setControlsId,
    displayMode,
    setDisplayMode,
    columnVisibility,
    setColumnVisibility,
    resetPage,
  };
}
