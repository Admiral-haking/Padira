'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkDownload, dgkGet, dgkRequest } from './dgk-proxy';
import {
  DEFAULT_PLP_FILTERS,
  type PlpFilters,
  type PlpItem,
  type PlpVariant,
} from './plp-spec-types';

/**
 * `GET /pricing/plp` and its companions — Promotion Landing Pages.
 *
 * Variants are added to a PLP through Digikala's Excel import, which needs an
 * uploaded file id that the Open API does not expose here; this panel therefore
 * covers the list, create, edit, delete, per-PLP variants, removing variants,
 * the sample download and the per-PLP export.
 */
export function usePlpController({ vendorId }: { vendorId: string }) {
  const [filters, setFilters] = useState<PlpFilters>(DEFAULT_PLP_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PlpItem[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [variants, setVariants] = useState<PlpVariant[]>([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState<Set<number>>(new Set());
  const abortRef = useRef<AbortController | null>(null);

  const query = useMemo(() => {
    const params: Record<string, string | number> = { page, size: 50, sort: 'id', order: 'desc' };
    if (filters.search.trim()) params['search[idOrTitle]'] = filters.search.trim();
    if (filters.statuses) params['search[statuses]'] = filters.statuses;
    if (filters.isAdPlp) params['search[isAdPLP]'] = filters.isAdPlp;
    return params;
  }, [page, filters]);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: { items?: PlpItem[]; pager?: Record<string, number> } } }>(
      vendorId,
      'pricing/plp',
      { query, signal: ctrl.signal },
    )
      .then((json) => {
        const data = json?.data?.data ?? {};
        setItems(Array.isArray(data.items) ? data.items : []);
        setTotalRows(Number(data.pager?.total_rows ?? data.items?.length ?? 0));
        setTotalPages(Math.max(1, Number(data.pager?.total_pages ?? 1)));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری PLP');
        toast.error('خطا در بارگیری صفحه‌های فرود پروموشن');
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
  }

  useEffect(load, [vendorId, query]);
  useEffect(() => () => abortRef.current?.abort(), []);

  function openDetail(promotionId: number) {
    setDetailId(promotionId);
    setSelectedVariants(new Set());
    setVariants([]);
    setVariantsLoading(true);
    dgkGet<{ data?: { data?: { items?: PlpVariant[] } } }>(vendorId, `pricing/plp/${promotionId}`, {
      query: { page: 1, size: 100 },
    })
      .then((json) => setVariants(json?.data?.data?.items ?? []))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'خطا در بارگیری واریانت‌ها'))
      .finally(() => setVariantsLoading(false));
  }

  async function createPlp(body: {
    title: string;
    platform: string;
    startAt: string;
    endAt: string;
    isAdPLP: boolean;
  }) {
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string; id?: number } } }>(
        vendorId,
        'POST',
        'pricing/plp',
        { body },
      );
      toast.success(json?.data?.data?.message ?? 'PLP ساخته شد');
      load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در ساخت PLP');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function updatePlp(body: {
    promotion_id: number;
    title: string;
    platform: string;
    startAt: string;
    endAt: string;
    isAdPLP: boolean;
  }) {
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'PUT',
        'pricing/plp',
        { body },
      );
      toast.success(json?.data?.data?.message ?? 'PLP ویرایش شد');
      load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در ویرایش PLP');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deletePlp(promotionId: number, title?: string) {
    if (!window.confirm(`حذف PLP «${title ?? promotionId}»؟`)) return;
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'DELETE',
        'pricing/plp',
        { body: { promotion_id: promotionId } },
      );
      toast.success(json?.data?.data?.message ?? 'PLP حذف شد');
      setItems((prev) => prev.filter((item) => (item.promotion_id ?? item.id) !== promotionId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در حذف PLP');
    } finally {
      setBusy(false);
    }
  }

  async function removeVariants() {
    if (!detailId || !selectedVariants.size) return;
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'DELETE',
        'pricing/plp/variants',
        { body: { promotion_id: detailId, variant_ids: Array.from(selectedVariants) } },
      );
      toast.success(json?.data?.data?.message ?? 'واریانت‌ها از PLP حذف شدند');
      const removed = new Set(selectedVariants);
      setVariants((prev) => prev.filter((item) => !removed.has(Number(item.productvariantid))));
      setSelectedVariants(new Set());
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در حذف واریانت‌ها');
    } finally {
      setBusy(false);
    }
  }

  /** GET /pricing/plp/excel/import/sample — the template Digikala expects. */
  async function downloadSample() {
    try {
      await dgkDownload(vendorId, 'GET', 'pricing/plp/excel/import/sample', {
        filename: 'plp-import-sample.xlsx',
      });
      toast.success('نمونهٔ اکسل دانلود شد');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در دانلود نمونه');
    }
  }

  /** GET /pricing/plp/excel/{promotion_id} — this PLP's variants as Excel. */
  async function exportPlp(promotionId: number) {
    try {
      await dgkDownload(vendorId, 'GET', `pricing/plp/excel/${promotionId}`, {
        filename: `plp-${promotionId}.xlsx`,
      });
      toast.success('خروجی اکسل دانلود شد');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در دانلود خروجی');
    }
  }

  function toggleVariant(variantId: number, checked: boolean) {
    setSelectedVariants((prev) => {
      const next = new Set(prev);
      if (checked) next.add(variantId);
      else next.delete(variantId);
      return next;
    });
  }

  return {
    vendorId,
    filters,
    setFilters,
    page,
    setPage,
    items,
    totalRows,
    totalPages,
    loading,
    error,
    busy,
    load,
    detailId,
    setDetailId,
    variants,
    variantsLoading,
    selectedVariants,
    toggleVariant,
    openDetail,
    createPlp,
    updatePlp,
    deletePlp,
    removeVariants,
    downloadSample,
    exportPlp,
  };
}
