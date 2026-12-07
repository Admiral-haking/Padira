'use client';

import { axiosRequest } from '@/utils/axios-request';
import { RefreshButton } from '@/components/refresh';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkRequest } from './dgk-proxy';
import DialogCloseButton from './dialog-close-button';
import type { VariantItem, VariantsPager, VariantsData } from './variants-spec-types';
import { VariantActions, VariantRow } from './variants-spec';

export function useVariantsSpecController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<VariantItem[]>([]);
  const [pager, setPager] = useState<VariantsPager | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [facets, setFacets] = useState<Record<string, string[]>>({
    status: [],
    stock: [],
    flags: [],
  });
  const [page, setPage] = useState(1);
  const abortRef = useRef<AbortController | null>(null);

  // ── Bulk selection + group edit (price/stock/activation for many variants) ──
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkDialog, setBulkDialog] = useState<null | 'stock' | 'price' | 'activation'>(null);
  const [bulkVal, setBulkVal] = useState('');
  const [bulkActivate, setBulkActivate] = useState(true);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);
  const [exportBusy, setExportBusy] = useState(false);

  async function callProxy(method: string, path: string, body?: unknown) {
    const r = await axiosRequest(
      `/api/digikala/open-api/${path}?vendorId=${encodeURIComponent(vendorId)}`,
      {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
    );
    const json = await r.json().catch(() => null);
    if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
    return json;
  }

  // Map the panel's search box + facets onto Digikala's documented `search[*]`
  // query parameters so filtering happens server-side over the whole account
  // instead of only over the 50 rows of the current page.
  function buildQuery() {
    const params = new URLSearchParams({
      page: String(page),
      size: '50',
      sort: 'id',
      order: 'desc',
    });
    const term = deferredQuery.trim();
    if (term) params.set('search[search_term]', term);
    const { status = [], stock = [], flags = [] } = facets;
    if (status.includes('archived')) {
      params.set('search[archived]', 'true');
    } else {
      const active = status.includes('active');
      const inactive = status.includes('inactive');
      if (active !== inactive) params.set('search[active]', active ? 'true' : 'false');
    }
    if (stock.length === 1) {
      params.set('search[out_of_stock]', stock[0] === 'outofstock' ? 'true' : 'false');
    }
    if (flags.includes('promo')) params.set('search[price_terms]', 'promotion');
    if (flags.includes('buybox')) params.set('search[buy_box_winner]', 'product');
    return params;
  }

  function load() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    axiosRequest(
      `/api/digikala/open-api/variants?vendorId=${encodeURIComponent(vendorId)}&${buildQuery().toString()}`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      },
    )
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
        const data: VariantsData = json?.data?.data;
        if (!data || !Array.isArray(data.items)) {
          throw new Error('ساختار پاسخ دیجی‌کالا نامعتبر بود');
        }
        setItems(data.items);
        setPager(data.pager ?? null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری واریانت‌ها');
        toast.error('خطا در بارگیری واریانت‌های دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === controller) setLoading(false);
      });
  }

  useEffect(load, [page, deferredQuery, facets, vendorId]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  function patchItem(id: number, patch: Partial<VariantItem>) {
    setItems((prev) => prev.map((v) => (v.product_variant_id === id ? { ...v, ...patch } : v)));
  }

  // Filtering now happens server-side (see buildQuery). Keep `filtered` as the
  // loaded page so the table and bulk selection read the server truth directly.
  const filtered = items;

  // Selection works over the currently-filtered, non-archived rows.
  const selectableIds = useMemo(
    () => filtered.filter((v) => !v.is_archived).map((v) => v.product_variant_id),
    [filtered],
  );
  const selectedCount = selectableIds.filter((id) => selected.has(id)).length;
  const allSelected = selectableIds.length > 0 && selectedCount === selectableIds.length;
  const someSelected = selectedCount > 0 && !allSelected;

  function toggleOne(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(selectableIds) : new Set());
  }
  // Drop the selection whenever the page or branch changes (rows differ).
  useEffect(() => {
    setSelected(new Set());
  }, [page, vendorId]);

  function openBulk(mode: 'stock' | 'price' | 'activation') {
    setBulkVal('');
    setBulkActivate(true);
    setBulkDone(0);
    setBulkDialog(mode);
  }

  async function pollBatch(batchId: number) {
    // Digikala runs batch jobs asynchronously; poll the inquiry endpoint until
    // the job reports completed (or gives up after a bounded wait).
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((r) => setTimeout(r, 1500));
      const json = await callProxy('POST', 'batch/inquiry', { batch_id: batchId });
      const data = json?.data?.data ?? json?.data ?? {};
      if (data?.status === 'completed') return data?.items ?? [];
      if (data?.status === 'error' || data?.status === 'failed') return [];
    }
    return [];
  }

  async function applyBulk() {
    const ids = selectableIds.filter((id) => selected.has(id));
    if (!ids.length) return;

    let endpoint: string;
    let payload: unknown;
    if (bulkDialog === 'stock') {
      const n = parseInt(bulkVal, 10);
      if (!Number.isFinite(n) || n < 0) {
        toast.error('موجودی معتبر وارد کنید');
        return;
      }
      endpoint = 'batch/variant/seller-stock/update';
      payload = {
        deadline: 300,
        items: ids.map((variant_id) => ({ variant_id, payload: { seller_stock: n } })),
      };
    } else if (bulkDialog === 'activation') {
      endpoint = 'batch/variant/activation/update';
      payload = {
        deadline: 300,
        items: ids.map((variant_id) => ({ variant_id, payload: { activation: bulkActivate } })),
      };
    } else {
      const toman = parseInt(bulkVal, 10);
      if (!Number.isFinite(toman) || toman <= 0) {
        toast.error('قیمت معتبر وارد کنید');
        return;
      }
      endpoint = 'batch/variant/update';
      payload = {
        deadline: 300,
        items: ids.map((variant_id) => ({
          variant_id,
          payload: { selling_price: toman * 10 },
        })),
      };
    }

    setBulkBusy(true);
    setBulkDone(0);
    try {
      if (bulkDialog === 'activation') {
        const outcomes: Array<{ id: number; ok: boolean; error?: string }> = [];
        for (const dgkVariantId of ids) {
          const response = await axiosRequest('/api/digikala/activation', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ vendorId, dgkVariantId, activation: bulkActivate }),
          });
          const result = await response.json().catch(() => null);
          outcomes.push({
            id: dgkVariantId,
            ok: response.ok,
            error: result?.error || (response.ok ? undefined : `HTTP ${response.status}`),
          });
          setBulkDone((done) => done + 1);
        }
        const failed = outcomes.filter((item) => !item.ok);
        if (failed.length) {
          toast.error(
            `${failed.length.toLocaleString('fa-IR')} مورد ناموفق بود — ${failed
              .map((item) => `#${item.id}: ${item.error}`)
              .join('، ')}`,
          );
        } else {
          toast.success(`${outcomes.length.toLocaleString('fa-IR')} مورد با موفقیت تأیید شد`);
          setBulkDialog(null);
          setSelected(new Set());
        }
        load();
        return;
      }
      const created = await callProxy('POST', endpoint, payload);
      const batchId = created?.data?.data?.batch_id ?? created?.data?.batch_id;
      if (!batchId) throw new Error('پاسخ نامعتبر از سرویس گروهی دیجی‌کالا');

      const results = await pollBatch(batchId);
      const failed = results.filter((r: any) => r?.status !== 'success');
      const okCount = ids.length - failed.length;
      setBulkDone(ids.length);

      if (failed.length) {
        const reasons = failed
          .map((r: any) => {
            const err = r?.errors;
            const msg = typeof err === 'string' ? err : err?.message;
            return `#${r?.key}: ${msg || r?.status}`;
          })
          .join('، ');
        toast.error(`${failed.length.toLocaleString('fa-IR')} مورد ناموفق بود — ${reasons}`);
      } else {
        toast.success(`${okCount.toLocaleString('fa-IR')} مورد با موفقیت بروز شد`);
      }

      if (!failed.length) {
        setBulkDialog(null);
        setSelected(new Set());
      }
      // Refresh from the server so the table reflects what actually landed.
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در به‌روزرسانی گروهی');
    } finally {
      setBulkBusy(false);
    }
  }

  async function exportVariants() {
    // POST /variants/export emails an Excel file of the filtered list to the
    // seller's registered address — it does not stream a download.
    const body: Record<string, unknown> = {};
    const term = deferredQuery.trim();
    if (term) body.search_term = term;
    const { status = [], stock = [], flags = [] } = facets;
    if (status.includes('archived')) {
      body.archived = true;
    } else {
      const active = status.includes('active');
      const inactive = status.includes('inactive');
      if (active !== inactive) body.active = active;
    }
    if (stock.length === 1) body.out_of_stock = stock[0] === 'outofstock';
    if (flags.includes('promo')) body.price_terms = 'promotion';
    if (flags.includes('buybox')) body.buy_box_winner = true;

    setExportBusy(true);
    try {
      const json = await dgkRequest(vendorId, 'POST', 'variants/export', { body });
      toast.success(
        json?.data?.data?.message ?? 'درخواست خروجی ثبت شد؛ فایل به ایمیل فروشنده ارسال می‌شود.',
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در درخواست خروجی');
    } finally {
      setExportBusy(false);
    }
  }

  const totalPages = Math.max(1, Number(pager?.total_pages ?? 1));
  const totalRows = Number(pager?.total_rows ?? 0);
  const isInitialLoading = loading && items.length === 0;

  return {
    vendorId,
    loading,
    setLoading,
    items,
    setItems,
    pager,
    setPager,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    page,
    setPage,
    abortRef,
    selected,
    setSelected,
    bulkDialog,
    setBulkDialog,
    bulkVal,
    setBulkVal,
    bulkActivate,
    setBulkActivate,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    exportBusy,
    exportVariants,
    callProxy,
    load,
    patchItem,
    filtered,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    openBulk,
    applyBulk,
    totalPages,
    totalRows,
    isInitialLoading,
  };
}
