'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { axiosRequest } from '@/utils/axios-request';
import {
  groupEventsByDay,
  type EventTypeFilter,
  type InventoryEventsResponse,
  type InventoryTimelineEvent,
} from './inventory-events-types';

const PAGE_SIZE = 40;
const ALL_TYPES: EventTypeFilter[] = ['movement', 'audit', 'alert'];

async function fetchEvents(url: string): Promise<InventoryEventsResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(
      payload && typeof payload === 'object'
        ? String(
            (payload as Record<string, unknown>).error ||
              (payload as Record<string, unknown>).message ||
              'دریافت تاریخچه موجودی ناموفق بود.',
          )
        : 'دریافت تاریخچه موجودی ناموفق بود.',
    );
  }
  return response.json() as Promise<InventoryEventsResponse>;
}

export function useInventoryEventsController(variantId: string) {
  const [data, setData] = useState<InventoryEventsResponse | null>(null);
  const [events, setEvents] = useState<InventoryTimelineEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [types, setTypes] = useState<EventTypeFilter[]>(ALL_TYPES);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestRef = useRef(0);

  const typesKey = useMemo(() => [...types].sort().join(','), [types]);

  const load = useCallback(
    async (before?: string | null) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      if (before) setIsLoadingMore(true);
      else setIsLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), types: typesKey });
        if (before) params.set('before', before);
        const payload = await fetchEvents(
          `/api/admin/inventory-events/${variantId}?${params.toString()}`,
        );
        if (requestRef.current !== requestId) return;
        setData(payload);
        setEvents((current) => (before ? [...current, ...payload.events] : payload.events));
        setCursor(payload.nextCursor);
      } catch (loadError) {
        if (requestRef.current !== requestId) return;
        setError(
          loadError instanceof Error ? loadError.message : 'دریافت تاریخچه موجودی ناموفق بود.',
        );
      } finally {
        if (requestRef.current === requestId) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [variantId, typesKey],
  );

  // Changing the type filter restarts paging from the top; keeping the old
  // cursor would skip straight past events the filter just brought into scope.
  useEffect(() => {
    void load(null);
  }, [load]);

  function toggleType(type: EventTypeFilter) {
    setTypes((current) => {
      const next = current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type];
      return next.length ? next : ALL_TYPES;
    });
  }

  const groups = useMemo(() => groupEventsByDay(events), [events]);

  return {
    variantId,
    variant: data?.variant,
    counts: data?.counts,
    events,
    groups,
    types,
    toggleType,
    error,
    isLoading,
    isLoadingMore,
    hasMore: Boolean(cursor),
    refresh: () => void load(null),
    loadMore: () => void load(cursor),
  };
}
