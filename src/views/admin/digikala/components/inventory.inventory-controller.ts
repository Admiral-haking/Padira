import { axiosRequest } from '@/utils/axios-request';
import { DgkInventoryResponse } from '@/services/digikala/inventory';
import { RefreshButton } from '@/components/refresh';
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
  FormControlLabel,
  LinearProgress,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Switch,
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
import DialogCloseButton from './dialog-close-button';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import StockCell from './StockCell';
import StockDiffBadge from './StockDiffBadge';
import { dgkRequest } from './dgk-proxy';

export function useInventoryController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DgkInventoryResponse>();
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const abortRef = useRef<AbortController | null>(null);
  const [page, setPage] = useState(1);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [facets, setFacets] = useState<Record<string, string[]>>({
    diff: [],
    match: [],
    stock: [],
  });

  // ── Bulk selection + group stock (sync-to-warehouse / set-same) ───────────
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkDialog, setBulkDialog] = useState(false);
  const [bulkVal, setBulkVal] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);
  const [exportBusy, setExportBusy] = useState(false);

  async function exportInventory() {
    // POST /inventories/export emails an Excel file of the filtered inventory.
    const body: Record<string, unknown> = {};
    const term = deferredQuery.trim();
    if (term) body.search_field = term;
    const { stock = [] } = facets;
    if (stock.length === 1) body.selling_stock = stock[0] === 'instock';
    setExportBusy(true);
    try {
      const json = await dgkRequest(vendorId, 'POST', 'inventories/export', { body });
      toast.success(
        json?.data?.data?.message ?? 'درخواست خروجی ثبت شد؛ فایل به ایمیل فروشنده ارسال می‌شود.',
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در درخواست خروجی');
    } finally {
      setExportBusy(false);
    }
  }

  const handleLoadInventory = useCallback(
    (silent = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      if (!silent) setLoading(true);
      setError(null);
      axiosRequest(
        `/api/digikala/inventory?vendorId=${encodeURIComponent(vendorId)}&page=${page}`,
        {
          credentials: 'include',
          headers: { Accept: 'application/json' },
          cache: 'no-store', // avoid stale inventory ("یبنک"/lag)
          signal: controller.signal,
        },
      )
        .then(async (r) => {
          if (!r.ok) throw new Error(await r.text());
          return r.json() as Promise<DgkInventoryResponse>;
        })
        .then((res) => {
          setResponse(res);
          setLastUpdated(Date.now());
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setError('خطا در بارگیری موجودی دیجی کالا');
          if (!silent) toast.error('خطا در بارگیری موجودی دیجی کالا');
        })
        .finally(() => {
          if (abortRef.current === controller) setLoading(false);
        });
    },
    [page, vendorId],
  );

  useEffect(() => {
    handleLoadInventory();
  }, [handleLoadInventory]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  // Auto-refresh every 30s when enabled (silent — no spinner/toast churn).
  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => handleLoadInventory(true), 30_000);
    return () => clearInterval(id);
  }, [autoRefresh, handleLoadInventory]);

  function handleStockUpdated(variantId: number, newStock: number) {
    setResponse((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((it) =>
          it.product_variant_id === variantId ? { ...it, marketplace_seller_stock: newStock } : it,
        ),
      };
    });
  }

  const filteredItems = useMemo(() => {
    const items = response?.items ?? [];
    const term = deferredQuery.trim().toLowerCase();
    const { diff = [], match = [], stock = [] } = facets;
    return items.filter((item) => {
      if (
        term &&
        ![
          item.title,
          item.supplier_code,
          String(item.product_id ?? ''),
          String(item.product_variant_id ?? ''),
          item.match?.displayName,
          item.match?.barcode,
          item.match?.sku,
        ].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(term),
        )
      )
        return false;
      if (diff.length) {
        const isMismatch =
          item.match != null && item.match.quantity !== item.marketplace_seller_stock;
        const ok = diff.some((d) =>
          d === 'mismatch' ? isMismatch : d === 'equal' ? !isMismatch : true,
        );
        if (!ok) return false;
      }
      if (match.length) {
        const matched = item.match != null;
        const ok = match.some((m) => (m === 'matched' ? matched : !matched));
        if (!ok) return false;
      }
      if (stock.length) {
        const inStock = (item.marketplace_seller_stock ?? 0) > 0;
        const ok = stock.some((s) => (s === 'instock' ? inStock : !inStock));
        if (!ok) return false;
      }
      return true;
    });
  }, [deferredQuery, response?.items, facets]);

  const selectableIds = useMemo(
    () => filteredItems.map((it) => it.product_variant_id),
    [filteredItems],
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
  useEffect(() => {
    setSelected(new Set());
  }, [page, vendorId]);

  async function patchStock(variantId: number, stock: number) {
    const r = await axiosRequest(
      `/api/digikala/open-api/variants/${variantId}/seller-stock?vendorId=${encodeURIComponent(vendorId)}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ seller_stock: stock }),
      },
    );
    const json = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = json?.error || json?.data?.message || `خطای ${r.status}`;
      throw new Error(msg);
    }
    return json;
  }

  // mode "sync" → set DGK stock to the matched site/warehouse quantity per row;
  // mode "same" → set one value (bulkVal) on every selected row.
  async function applyBulk(mode: 'sync' | 'same') {
    const chosen = (response?.items ?? []).filter(
      (it) => selected.has(it.product_variant_id) && selectableIds.includes(it.product_variant_id),
    );
    let target = chosen;
    let sameVal = 0;
    if (mode === 'same') {
      sameVal = parseInt(bulkVal, 10);
      if (!Number.isFinite(sameVal) || sameVal < 0) {
        toast.error('موجودی معتبر وارد کنید');
        return;
      }
    } else {
      // Only rows that have a matched site quantity can be synced.
      target = chosen.filter((it) => it.match && Number.isFinite(Number(it.match.quantity)));
      if (!target.length) {
        toast.error('ردیف انتخاب‌شده‌ای با تطبیق انبار وجود ندارد');
        return;
      }
    }
    setBulkBusy(true);
    setBulkDone(0);
    let ok = 0;
    const failures: string[] = [];
    for (const it of target) {
      const value = mode === 'same' ? sameVal : Math.max(0, Number(it.match?.quantity ?? 0));
      try {
        await patchStock(it.product_variant_id, value);
        handleStockUpdated(it.product_variant_id, value);
        ok += 1;
      } catch (e) {
        failures.push(
          `${it.title || it.product_variant_id}: ${e instanceof Error ? e.message : 'ناموفق'}`,
        );
      }
      setBulkDone((d) => d + 1);
    }
    setBulkBusy(false);
    if (failures.length) {
      toast.error(
        `${ok.toLocaleString('fa-IR')} ردیف بروز شد، ${failures.length.toLocaleString('fa-IR')} ناموفق`,
        { description: failures.slice(0, 5).join(' — ') },
      );
    } else {
      toast.success(`${ok.toLocaleString('fa-IR')} ردیف بروز شد`);
    }
    if (!failures.length) {
      setBulkDialog(false);
      setBulkVal('');
      setSelected(new Set());
    }
  }

  const totalRows = Number(response?.pager.total_rows ?? response?.items.length ?? 0);
  const totalPages = Math.max(1, Number(response?.pager.total_pages ?? 1));
  const pageSize = Number(response?.pager.item_per_page ?? 50);
  const isInitialLoading = loading && !response;

  const mismatchCount = useMemo(
    () =>
      (response?.items ?? []).filter(
        (it) => it.match != null && it.match.quantity !== it.marketplace_seller_stock,
      ).length,
    [response?.items],
  );

  return {
    vendorId,
    loading,
    setLoading,
    response,
    setResponse,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    abortRef,
    page,
    setPage,
    lastUpdated,
    setLastUpdated,
    autoRefresh,
    setAutoRefresh,
    facets,
    setFacets,
    selected,
    setSelected,
    bulkDialog,
    setBulkDialog,
    bulkVal,
    setBulkVal,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    exportBusy,
    exportInventory,
    handleLoadInventory,
    handleStockUpdated,
    filteredItems,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    patchStock,
    applyBulk,
    totalRows,
    totalPages,
    pageSize,
    isInitialLoading,
    mismatchCount,
  };
}
