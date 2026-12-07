'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadCartAvailabilityAction, type CartAvailabilityRow } from '@/app/(public)/cart/actions';

export type CartAvailabilityMap = Map<string, CartAvailabilityRow>;

/**
 * Keeps a live sellable-quantity map for the variants currently in the cart, so
 * the quantity stepper is capped by what the server can really ship instead of
 * the stock snapshot taken when the item was added. Refetches when the set of
 * variants changes and whenever the tab regains focus — a cart left open for an
 * hour is exactly the case where the client-side number goes stale.
 */
export function useCartAvailability(variantIds: string[]): {
  availability: CartAvailabilityMap;
  loading: boolean;
  refresh: () => void;
} {
  const [rows, setRows] = useState<CartAvailabilityRow[]>([]);
  const [loading, setLoading] = useState(false);
  const requestRef = useRef(0);

  const key = useMemo(() => Array.from(new Set(variantIds)).sort().join(','), [variantIds]);

  const load = useCallback((ids: string[]) => {
    if (ids.length === 0) {
      setRows([]);
      return;
    }
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    loadCartAvailabilityAction(ids)
      .then((next) => {
        if (requestRef.current !== requestId) return;
        setRows(next);
      })
      .catch(() => {
        /* the cart keeps its client-side limits when this fails */
      })
      .finally(() => {
        if (requestRef.current === requestId) setLoading(false);
      });
  }, []);

  useEffect(() => {
    load(key ? key.split(',') : []);
  }, [key, load]);

  useEffect(() => {
    if (!key) return;
    const onFocus = () => load(key.split(','));
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [key, load]);

  const availability = useMemo(() => {
    const map: CartAvailabilityMap = new Map();
    for (const row of rows) map.set(row.variantId, row);
    return map;
  }, [rows]);

  return {
    availability,
    loading,
    refresh: useCallback(() => load(key ? key.split(',') : []), [key, load]),
  };
}
