'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkGet, dgkRequest } from '../dgk-proxy';
import { toman } from '../insight-helpers';

export interface FinanceTransaction {
  id?: number;
  unique_identifier?: number | string;
  unique_identifier_tag?: string;
  amount?: number;
  direction?: string;
  discount_sum?: number;
  aggregation_type?: string;
  category_label?: string;
  detail_page?: string;
  status?: string;
  transaction_time?: string;
  settlement_time?: string;
  payout_transaction_id?: number;
  is_correction?: boolean;
  product_id?: number;
  product_variant_id?: number;
  product_title?: string;
  product_image_url?: string;
  product_url?: string;
  serial?: string;
  order_shipment_id?: string;
}

export interface TransactionFilters {
  status: string;
  aggregationType: string;
  search: string;
  /** `YYYY-MM-DD`. */
  from: string;
  to: string;
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilters = {
  status: '',
  aggregationType: '',
  search: '',
  from: '',
  to: '',
};

export const PAGE_SIZE = 50;

/**
 * `GET /finance/transactions` — the seller's money movements.
 *
 * finance-billing reports only whether a *next* page exists, so `pager.total_rows`
 * cannot be trusted: paging is driven by whether a full page came back.
 */
export function useTransactionsController({ vendorId }: { vendorId: string }) {
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_TRANSACTION_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<FinanceTransaction[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [aggregationTypes, setAggregationTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const query = useMemo(() => {
    const params: Record<string, string | number> = { page, size: PAGE_SIZE };
    if (filters.status) params['search[status]'] = filters.status;
    if (filters.aggregationType) params['search[aggregation_type]'] = filters.aggregationType;
    if (filters.search.trim()) params['search[search]'] = filters.search.trim();
    if (filters.from) params['search[start_date]'] = filters.from.slice(0, 10);
    if (filters.to) params['search[end_date]'] = filters.to.slice(0, 10);
    return params;
  }, [page, filters]);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: Record<string, unknown> } }>(vendorId, 'finance/transactions', {
      query,
      signal: ctrl.signal,
    })
      .then((json) => {
        const data = (json?.data?.data ?? {}) as Record<string, unknown>;
        const rows = Array.isArray(data.items) ? (data.items as FinanceTransaction[]) : [];
        setItems(rows);
        setHasMore(rows.length >= PAGE_SIZE);
        const meta = (data.meta_data ?? {}) as Record<string, unknown>;
        if (Array.isArray(meta.statuses) && !statuses.length) {
          setStatuses(meta.statuses.map((value) => String(value)));
        }
        if (Array.isArray(meta.aggregation_types) && !aggregationTypes.length) {
          setAggregationTypes(
            meta.aggregation_types.map((value) =>
              typeof value === 'object' && value
                ? String((value as Record<string, unknown>).key ?? value)
                : String(value),
            ),
          );
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری تراکنش‌ها');
        toast.error('خطا در بارگیری تراکنش‌های مالی دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
  }

  useEffect(load, [vendorId, query]);
  useEffect(() => () => abortRef.current?.abort(), []);

  function updateFilter<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(DEFAULT_TRANSACTION_FILTERS);
    setPage(1);
  }

  /** POST /finance/transactions/export/excel — the file is emailed. */
  async function requestExport() {
    setExporting(true);
    try {
      const json = await dgkRequest(vendorId, 'POST', 'finance/transactions/export/excel', {
        body: {},
        query: { start_date: filters.from?.slice(0, 10), end_date: filters.to?.slice(0, 10) },
      });
      toast.success(
        json?.data?.data?.message ?? 'درخواست خروجی ثبت شد؛ فایل به ایمیل فروشنده ارسال می‌شود.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در درخواست خروجی');
    } finally {
      setExporting(false);
    }
  }

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, item) => {
          const amount = Number(item.amount ?? 0);
          const sign = String(item.direction ?? '')
            .toLowerCase()
            .includes('credit')
            ? -1
            : 1;
          return {
            credit:
              acc.credit + (String(item.direction ?? '').toLowerCase() === 'credit' ? amount : 0),
            debit:
              acc.debit + (String(item.direction ?? '').toLowerCase() === 'debit' ? amount : 0),
            net: acc.net + sign * amount,
          };
        },
        { credit: 0, debit: 0, net: 0 },
      ),
    [items],
  );

  return {
    vendorId,
    filters,
    updateFilter,
    resetFilters,
    page,
    setPage,
    hasMore,
    items,
    totals,
    statuses,
    aggregationTypes,
    loading,
    exporting,
    error,
    load,
    requestExport,
    selectedId,
    setSelectedId,
    formatToman: toman,
  };
}
