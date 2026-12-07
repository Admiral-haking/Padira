'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkGet, dgkRequest } from './dgk-proxy';
import {
  DEFAULT_COMMITMENT_FILTERS,
  type CommitmentItem,
  type CommitmentsFilters,
  type CommitmentsPayload,
} from './commitments-types';

/**
 * `GET /commitments` — the units the seller is committed to supply, with the
 * per-variant stock and commitment breakdown.
 *
 * The response nests the list one level deeper than other endpoints:
 * `data.items.items[]`.
 */
export function useCommitmentsController({ vendorId }: { vendorId: string }) {
  const [filters, setFilters] = useState<CommitmentsFilters>(DEFAULT_COMMITMENT_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CommitmentItem[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const query = useMemo(() => {
    const params: Record<string, string | number | boolean> = {
      page,
      size: 50,
      sort: filters.sort,
      order: filters.order,
    };
    if (filters.search.trim()) params['search[multi_search]'] = filters.search.trim();
    if (filters.effectiveOnly) params['search[is_effective]'] = true;
    if (filters.natureIds.trim()) params['search[shipping_nature_ids]'] = filters.natureIds.trim();
    if (filters.toDate) params['search[to_commitment_date]'] = filters.toDate.slice(0, 10);
    return params;
  }, [page, filters]);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: CommitmentsPayload } }>(vendorId, 'commitments', {
      query,
      signal: ctrl.signal,
    })
      .then((json) => {
        const data = (json?.data?.data ?? {}) as CommitmentsPayload;
        // The documented payload nests the list at `items.items`, but accept a
        // flat `items` array too so a shape change cannot blank the tab.
        const nested = data.items?.items;
        const rows: CommitmentItem[] = Array.isArray(nested)
          ? nested
          : Array.isArray(data.items)
            ? (data.items as unknown as CommitmentItem[])
            : [];
        setItems(rows);
        setTotalRows(Number(data.pager?.total_rows ?? rows.length));
        setTotalPages(Math.max(1, Number(data.pager?.total_pages ?? 1)));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری تعهدات');
        toast.error('خطا در بارگیری تعهدات دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
  }

  useEffect(load, [vendorId, query]);
  useEffect(() => () => abortRef.current?.abort(), []);

  function updateFilter<K extends keyof CommitmentsFilters>(key: K, value: CommitmentsFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(DEFAULT_COMMITMENT_FILTERS);
    setPage(1);
  }

  /** POST /commitments/export — Digikala emails the Excel file. */
  async function requestExport(report = false) {
    setExporting(true);
    try {
      const path = report ? 'commitments/report/export' : 'commitments/export';
      const json = await dgkRequest(vendorId, 'POST', path, { body: {} });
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
        (acc, item) => ({
          commitments: acc.commitments + Number(item.commitment?.all ?? 0),
          today: acc.today + Number(item.commitment?.today ?? 0),
          delayed: acc.delayed + Number(item.commitment?.delayed ?? 0),
          stock: acc.stock + Number(item.stock?.stock ?? 0),
        }),
        { commitments: 0, today: 0, delayed: 0, stock: 0 },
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
    items,
    totals,
    totalRows,
    totalPages,
    loading,
    exporting,
    error,
    load,
    requestExport,
  };
}
