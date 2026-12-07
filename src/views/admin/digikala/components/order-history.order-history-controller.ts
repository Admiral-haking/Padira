'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkGet } from './dgk-proxy';
import {
  DEFAULT_ORDER_HISTORY_FILTERS,
  type HistoryOrderItem,
  type OrderHistoryFilters,
  type OrderHistoryResponse,
} from './order-history-types';

/** Digikala's history endpoint wants `Y-m-d\TH:i:s.v\Z`. */
function toDgkDateTime(value: string, endOfDay = false) {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T${endOfDay ? '23:59:59' : '00:00:00'}`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().replace(/\.(\d{3})Z$/, '.$1Z');
}

/**
 * `GET /orders/history` — every order the seller ever had, paged and filtered
 * server-side (order type, shipping type, date range, free-text search).
 */
export function useOrderHistoryController({ vendorId }: { vendorId: string }) {
  const [filters, setFilters] = useState<OrderHistoryFilters>(DEFAULT_ORDER_HISTORY_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<HistoryOrderItem[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const query = useMemo(() => {
    const params: Record<string, string | number> = {
      page,
      size: 50,
      sort: 'id',
      order: 'desc',
      order_type: filters.orderType,
    };
    if (filters.shippingType) params.shipping_type = filters.shippingType;
    if (filters.search.trim()) params.search_text_all = filters.search.trim();
    const from = toDgkDateTime(filters.from);
    const to = toDgkDateTime(filters.to, true);
    if (from) params.order_created_at_from = from;
    if (to) params.order_created_at_to = to;
    return params;
  }, [page, filters]);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: OrderHistoryResponse } }>(vendorId, 'orders/history', {
      query,
      signal: ctrl.signal,
    })
      .then((json) => {
        const data = (json?.data?.data ?? {}) as OrderHistoryResponse;
        setItems(Array.isArray(data.items) ? data.items : []);
        setTotalRows(Number(data.pager?.total_rows ?? data.items?.length ?? 0));
        setTotalPages(Math.max(1, Number(data.pager?.total_pages ?? 1)));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری تاریخچه سفارش‌ها');
        toast.error('خطا در بارگیری تاریخچه سفارش‌های دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
  }

  useEffect(load, [vendorId, query]);
  useEffect(() => () => abortRef.current?.abort(), []);

  function updateFilter<K extends keyof OrderHistoryFilters>(
    key: K,
    value: OrderHistoryFilters[K],
  ) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1); // a filter change starts a new result set
  }

  function resetFilters() {
    setFilters(DEFAULT_ORDER_HISTORY_FILTERS);
    setPage(1);
  }

  const rowKey = (item: HistoryOrderItem, index: number) =>
    `${item.order_id ?? 'o'}-${item.product_variant_id ?? index}-${index}`;

  return {
    vendorId,
    filters,
    updateFilter,
    resetFilters,
    page,
    setPage,
    items,
    totalRows,
    totalPages,
    loading,
    error,
    load,
    expanded,
    setExpanded,
    rowKey,
  };
}
