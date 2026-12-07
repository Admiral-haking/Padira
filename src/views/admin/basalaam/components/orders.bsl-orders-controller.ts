import Orderly from '@/components/orderly';
import { Get } from '@/services/http/client';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { BslVendorOrdersResponse } from '@/services/basalaam/orders';
import { BslOrderDetails } from './order-details';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import { copyShippingText } from '@/orders/utils/shippingText';
import { statusColor } from './orders';

export function useBslOrdersController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState('');
  const [response, setResponse] = useState<BslVendorOrdersResponse>({
    data: [],
    next_cursor: '',
    previous_cursor: '',
  });
  const [tokenError, setTokenError] = useState(false);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [facets, setFacets] = useState<Record<string, string[]>>({ status: [] });
  const [selected, setSelected] = useState<Set<number>>(new Set());

  function handleLoadInventory() {
    setLoading(true);
    setTokenError(false);
    Get(`/api/basalaam/orders?vendorId=${vendorId}&cursor=${cursor}`)
      .then((res) => {
        setResponse(res);
      })
      .catch((err) => {
        console.error('Basalam orders error:', err);
        if (err?.status === 401 || err?.message?.includes?.('توکن')) {
          setTokenError(true);
          toast.error(
            "❌ توکن باسلام یافت نشد! لطفاً از صفحه اصلی باسلام روی دکمه 'ذخیره توکن' کلیک کنید.",
            { duration: 8000 },
          );
        } else {
          toast.error('خطا در بارگیری سفارشات باسلام');
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(handleLoadInventory, [cursor]);

  function handleCopyOrder(item: BslVendorOrdersResponse['data'][number]) {
    copyShippingText({
      customerName: item.order?.customer?.recipient?.name,
      customerPhone: item.order?.customer?.recipient?.mobile,
      postalCode: item.order?.customer?.recipient?.postal_code,
      city: item.order?.customer?.city?.title,
      address: item.order?.customer?.recipient?.postal_address,
      houseNumber: item.order?.customer?.recipient?.house_number,
      houseUnit: item.order?.customer?.recipient?.house_unit,
      items: item.items.map((row) => ({
        title: row.title,
        quantity: row.quantity,
      })),
    })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    (response?.data ?? []).forEach((o) => o.status?.title && set.add(String(o.status.title)));
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [response?.data]);

  const filtered = useMemo(() => {
    const items = response?.data ?? [];
    const term = normalizeSearchText(deferredQuery);
    const { status = [] } = facets;
    return items.filter((item) => {
      if (
        term &&
        ![
          item.order?.customer?.recipient?.name,
          item.order?.customer?.recipient?.mobile,
          item.status?.title,
          ...(item.items ?? []).map((r) => r.title),
        ].some((v) => includesNormalizedSearch(v, term))
      )
        return false;
      if (status.length && !status.includes(String(item.status?.title ?? ''))) return false;
      return true;
    });
  }, [deferredQuery, response?.data, facets]);

  const allIds = filtered.map((o) => o.id);
  const selectedCount = allIds.filter((id) => selected.has(id)).length;
  const allSelected = allIds.length > 0 && selectedCount === allIds.length;

  function toggleOne(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleBulkCopy() {
    const chosen = filtered.filter((o) => selected.has(o.id));
    if (!chosen.length) return;
    copyShippingText({
      items: chosen.flatMap((o) =>
        (o.items ?? []).map((row) => ({ title: row.title, quantity: row.quantity })),
      ),
    })
      .then(() => toast.success(`متن ارسال ${chosen.length.toLocaleString('fa-IR')} سفارش کپی شد.`))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  return {
    vendorId,
    loading,
    setLoading,
    cursor,
    setCursor,
    response,
    setResponse,
    tokenError,
    setTokenError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    selected,
    setSelected,
    handleLoadInventory,
    handleCopyOrder,
    statusOptions,
    filtered,
    allIds,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkCopy,
  };
}
