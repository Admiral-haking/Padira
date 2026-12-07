'use client';

import { useEffect, useRef, useState } from 'react';
import { Get } from '@/services/http/client';
import { toast } from 'sonner';
import { VariantResponse } from './type';
import type { WithPage } from './variants-types';
import { sortVariantsAndDataByDisplayNameMatch } from './variants-helpers';

type UseVariantInventoryLoaderOptions = {
  page: number;
  query: string;
  committedFilters: string;
  hardSearch: boolean;
  onHardSearchLoaded?: () => void;
};

export function useVariantInventoryLoader({
  page,
  query,
  committedFilters,
  hardSearch,
  onHardSearchLoaded,
}: UseVariantInventoryLoaderOptions) {
  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState<WithPage<VariantResponse>>({
    data: [],
    pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  });
  const [variantsHard, setVariantsHard] = useState<WithPage<VariantResponse>[]>([]);
  const loadRequestRef = useRef(0);
  const lastLoadStartedAtRef = useRef(0);

  function handleLoadInventory(force = false) {
    const now = Date.now();
    if (!force && now - lastLoadStartedAtRef.current < 750) return;
    lastLoadStartedAtRef.current = now;
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    const base = `/api/admin/catalog/variants${hardSearch ? '/hard-search' : ''}?page=${page}&q=${encodeURIComponent(query)}&_refresh=${Date.now()}`;
    const url = !hardSearch && committedFilters ? `${base}&${committedFilters}` : base;
    Get(url)
      .then((response) => {
        if (requestId !== loadRequestRef.current) return;
        if (hardSearch) {
          onHardSearchLoaded?.();
          setVariantsHard(
            sortVariantsAndDataByDisplayNameMatch(
              response,
              query.split(' ').filter((value) => value.length > 2),
            ).filter((item) => item.data.length),
          );
          return;
        }
        setVariants(response);
      })
      .catch(() => toast.error('خطا در بارگیری تنوع محصولات'))
      .finally(() => {
        if (requestId === loadRequestRef.current) setLoading(false);
      });
  }

  // Dependency-driven loads must not be dropped by the manual-refresh guard.
  // Filter changes and page resets can arrive in the same render window; the
  // request id still discards stale responses safely.
  useEffect(() => handleLoadInventory(true), [page, query, committedFilters, hardSearch]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') handleLoadInventory();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 15_000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [page, query, committedFilters, hardSearch, onHardSearchLoaded]);

  return {
    loading,
    setLoading,
    variants,
    setVariants,
    variantsHard,
    setVariantsHard,
    handleLoadInventory,
  };
}
