import { axiosRequest } from '@/utils/axios-request';
import { IDgkOrderResponse } from '@/services/digikala/sync-active-orders';
import { RefreshButton } from '@/components/refresh';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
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
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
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
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { copyShippingText } from '@/orders/utils/shippingText';
import ListFilterBar from '@/components/admin/list-filter-bar';
import MarketplacePresence, {
  type LinePresence,
} from '@/views/admin/orders/components/MarketplacePresence';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import { type OrderItem, formatDate, commitmentColor } from './active-orders-helpers';

export function useActiveOrdersController({
  vendorId,
  onNavigateTo,
}: {
  vendorId: string;
  onNavigateTo?: (tab: number) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<IDgkOrderResponse['data']>();
  const [presence, setPresence] = useState<Record<string, LinePresence>>();
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [facets, setFacets] = useState<Record<string, string[]>>({ flags: [] });
  const abortRef = useRef<AbortController | null>(null);
  const [page, setPage] = useState(1);
  const [cancelItem, setCancelItem] = useState<OrderItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  // GET /orders/statistics — shipped-by-digikala vs shipped-by-seller counts.
  const [orderStats, setOrderStats] = useState<{
    all_shipped_by_dk?: number;
    shipped_by_seller_count?: number;
    seller_nearby_stores_order_count?: number;
  } | null>(null);

  // ── Bulk selection + group cancel/copy (keyed by order_item_id) ───────────
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);

  const cancellationReasons = useMemo(() => {
    const raw = (response?.meta_data?.cancellation_reasons ?? {}) as Record<
      string,
      { key?: string; title?: string }
    >;
    return Object.entries(raw).map(([id, r]) => ({ id, title: r?.title || r?.key || id }));
  }, [response?.meta_data]);

  async function handleCancel() {
    if (!cancelItem || !cancelReason) {
      toast.error('یک دلیل لغو انتخاب کنید');
      return;
    }
    setCancelBusy(true);
    try {
      const r = await axiosRequest(`/api/digikala/orders`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorId,
          order_item_id: cancelItem.order_item_id,
          count: cancelItem.quantity,
          cancellation_reason_id: Number(cancelReason),
        }),
      });
      const json = await r.json().catch(() => null);
      if (!r.ok) throw new Error(json?.error || json?.message || `خطای ${r.status}`);
      toast.success('سفارش لغو شد');
      setCancelItem(null);
      setCancelReason('');
      handleLoadOrders();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در لغو سفارش');
    } finally {
      setCancelBusy(false);
    }
  }

  function handleLoadOrders() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    // Search runs upstream (search[search_term]) so matches on later pages are
    // found; filtering only the loaded page hid real orders.
    const params = new URLSearchParams({ vendorId, page: String(page) });
    const term = deferredQuery.trim();
    if (term) params.set('search[search_term]', term);
    axiosRequest(`/api/digikala/orders/active?${params.toString()}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(await r.text());
        return r.json() as Promise<IDgkOrderResponse>;
      })
      .then((res) => {
        setResponse(res.data);
        // Bridge: which other panels each ordered product is also on.
        const dgkVariantIds = Array.from(
          new Set((res.data?.items ?? []).map((it: any) => it.product_variant_id).filter(Boolean)),
        );
        if (dgkVariantIds.length) {
          axiosRequest('/api/digikala/variant-presence', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dgkVariantIds }),
          })
            .then((r) => (r.ok ? r.json() : { presence: {} }))
            .then((j) => setPresence(j?.presence ?? {}))
            .catch(() => setPresence({}));
        } else {
          setPresence({});
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('خطا در بارگیری سفارشات دیجی‌کالا');
        toast.error('خطا در بارگیری سفارشات دیجی کالا');
      })
      .finally(() => {
        if (abortRef.current === controller) setLoading(false);
      });
  }

  useEffect(handleLoadOrders, [page, vendorId, deferredQuery]);

  // Order statistics are independent of the list; a failure must not block it.
  useEffect(() => {
    const ctrl = new AbortController();
    axiosRequest(
      `/api/digikala/open-api/orders/statistics?vendorId=${encodeURIComponent(vendorId)}`,
      { credentials: 'include', headers: { Accept: 'application/json' }, signal: ctrl.signal },
    )
      .then(async (r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (ctrl.signal.aborted) return;
        const data = json?.data?.data ?? json?.data ?? null;
        if (data && typeof data === 'object') setOrderStats(data);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [vendorId]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const filteredItems = useMemo(() => {
    const items = response?.items ?? [];
    const { flags = [] } = facets;
    // The search term is applied by Digikala (see handleLoadOrders); only the
    // flags that are not part of the documented API stay client-side.
    return items.filter((item) => {
      if (flags.includes('urgent')) {
        const hrs = item.commitment_date
          ? (new Date(item.commitment_date).getTime() - Date.now()) / 3_600_000
          : Infinity;
        if (!(hrs < 24)) return false;
      }
      if (flags.includes('cancelable') && !item.cancelable) return false;
      return true;
    });
  }, [response?.items, facets]);

  // Only cancelable orders can be selected for a group action.
  const selectableItems = useMemo(
    () => filteredItems.filter((it) => it.cancelable),
    [filteredItems],
  );
  const selectableIds = useMemo(
    () => selectableItems.map((it) => it.order_item_id),
    [selectableItems],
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

  function handleBulkCopy() {
    const chosen = selectableItems.filter((it) => selected.has(it.order_item_id));
    if (!chosen.length) return;
    copyShippingText({
      items: chosen.map((it) => ({ title: it.product_variant_title, quantity: it.quantity })),
    })
      .then(() => toast.success(`متن ارسال ${chosen.length.toLocaleString('fa-IR')} سفارش کپی شد.`))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  async function handleBulkCancel() {
    const chosen = selectableItems.filter((it) => selected.has(it.order_item_id));
    if (!chosen.length || !bulkReason) {
      toast.error('یک دلیل لغو انتخاب کنید');
      return;
    }
    setBulkBusy(true);
    setBulkDone(0);
    let ok = 0;
    let fail = 0;
    for (const it of chosen) {
      try {
        const r = await axiosRequest(`/api/digikala/orders`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendorId,
            order_item_id: it.order_item_id,
            count: it.quantity,
            cancellation_reason_id: Number(bulkReason),
          }),
        });
        if (!r.ok) throw new Error();
        ok += 1;
      } catch {
        fail += 1;
      }
      setBulkDone((d) => d + 1);
    }
    setBulkBusy(false);
    if (fail)
      toast.warning(
        `${ok.toLocaleString('fa-IR')} سفارش لغو شد، ${fail.toLocaleString('fa-IR')} ناموفق`,
      );
    else toast.success(`${ok.toLocaleString('fa-IR')} سفارش لغو شد`);
    if (!fail) {
      setBulkCancelOpen(false);
      setBulkReason('');
      setSelected(new Set());
    }
    handleLoadOrders();
  }

  const totalRows = Number(response?.pager.total_rows ?? response?.items.length ?? 0);
  const totalPages = Math.max(1, Number(response?.pager.total_pages ?? 1));
  const pageSize = Number(response?.pager.item_per_page ?? 50);
  const isInitialLoading = loading && !response;

  const urgentCount = useMemo(() => {
    return (response?.items ?? []).filter((it) => {
      if (!it.commitment_date) return false;
      const hours = (new Date(it.commitment_date).getTime() - Date.now()) / 3_600_000;
      return hours < 24;
    }).length;
  }, [response?.items]);

  function handleCopyOrder(item: OrderItem) {
    copyShippingText({ items: [{ title: item.product_variant_title, quantity: item.quantity }] })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  return {
    vendorId,
    onNavigateTo,
    loading,
    setLoading,
    response,
    setResponse,
    presence,
    setPresence,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    abortRef,
    page,
    setPage,
    cancelItem,
    setCancelItem,
    cancelReason,
    setCancelReason,
    cancelBusy,
    setCancelBusy,
    orderStats,
    setOrderStats,
    selected,
    setSelected,
    bulkCancelOpen,
    setBulkCancelOpen,
    bulkReason,
    setBulkReason,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    cancellationReasons,
    handleCancel,
    handleLoadOrders,
    filteredItems,
    selectableItems,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    handleBulkCopy,
    handleBulkCancel,
    totalRows,
    totalPages,
    pageSize,
    isInitialLoading,
    urgentCount,
    handleCopyOrder,
  };
}
