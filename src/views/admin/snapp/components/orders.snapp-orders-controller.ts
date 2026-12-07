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
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { SnappOrdersResponse } from '@/snapp/api/type';
import { copyShippingText } from '@/orders/utils/shippingText';
import { snappOrderAmount } from '@/snapp/utils/price';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import { POST } from '@/services/http/client';

export function useSnappOrdersController({
  vendorId,
  snpVendorId,
}: {
  vendorId: string;
  snpVendorId: string;
}) {
  const [loading, setLoading] = useState(false);

  const [cursor, setCursor] = useState('');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [facets, setFacets] = useState<Record<string, string[]>>({ status: [] });
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const [response, setResponse] = useState<SnappOrdersResponse>();
  const [itemMeta, setItemMeta] = useState<
    Record<string, { title: string; summary: string; imageId: string; slug: string }>
  >({});

  function metaFor(row: { sku: string | null; vendor_product_info_id: string }) {
    const meta = row.sku ? itemMeta[row.sku] : undefined;
    const fallback = row.sku || row.vendor_product_info_id;
    return {
      title: meta?.title || fallback,
      summary: meta?.summary || '',
      imageId: meta?.imageId || '',
    };
  }

  function handleLoadInventory() {
    setLoading(true);
    Get(`/api/snapp/${vendorId}/${snpVendorId}/orders?vendorId=${vendorId}&cursor=${cursor}`)
      .then((res) => {
        setResponse(res);
        setItemMeta(res?.itemMeta ?? {});
      })
      .catch(() => toast.error('خطا در بارگیری سفارش‌های اسنپ‌شاپ'))
      .finally(() => setLoading(false));
  }

  useEffect(handleLoadInventory, [cursor]);

  function handleCopyOrder(item: SnappOrdersResponse['data'][number]) {
    copyShippingText({
      customerName: [item.customer?.first_name, item.customer?.last_name].filter(Boolean).join(' '),
      customerPhone: item.customer?.phone || item.customer?.address?.phone,
      postalCode: item.customer?.address?.postal_code,
      state: item.customer?.address?.province,
      city: item.customer?.address?.city,
      address: item.customer?.address?.address,
      houseNumber: item.customer?.address?.house_number,
      houseUnit: item.customer?.address?.house_unit,
      items: item.items.map((row) => {
        const meta = metaFor(row);
        return {
          title: meta.title,
          variantSummary: meta.summary,
          quantity: row.quantity - (row.canceled_quantity || 0),
        };
      }),
    })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  function handleMarkShipped(orderNumber: number, onDone?: () => void) {
    const trackingCode = window.prompt('کد رهگیری مرسوله را وارد کنید:')?.trim();
    if (!trackingCode) return;
    const shippingCarrier = window.prompt('شرکت ارسال‌کننده یا روش ارسال را وارد کنید:')?.trim();
    if (!shippingCarrier) return;
    setLoading(true);
    POST(
      `/api/snapp/${encodeURIComponent(vendorId)}/${encodeURIComponent(snpVendorId)}/orders/${orderNumber}/shipment`,
      { trackingCode, shippingCarrier },
    )
      .then(() => {
        toast.success('مرسوله ثبت شد؛ این مرحله فقط وضعیت ارسال را تکمیل می‌کند.');
        onDone?.();
        handleLoadInventory();
      })
      .catch((err) => toast.error(err?.data?.error || 'ثبت مرسوله اسنپ انجام نشد.'))
      .finally(() => setLoading(false));
  }

  function handleReturnInventory(
    orderNumber: number,
    line?: { snpVariantId: string; title?: string; quantity?: number },
  ) {
    const reason = window.prompt('دلیل بازگشت دستی موجودی را وارد کنید:')?.trim();
    if (!reason) return;
    const quantityText = line
      ? window.prompt(
          `تعداد بازگشتی برای «${line.title || line.snpVariantId}» را وارد کنید (خالی = کامل):`,
        )
      : null;
    const quantity = quantityText?.trim() ? Number(quantityText) : undefined;
    if (quantityText?.trim() && (!Number.isFinite(quantity) || Number(quantity) <= 0)) {
      toast.error('تعداد بازگشتی معتبر نیست.');
      return;
    }
    setLoading(true);
    POST(
      `/api/snapp/${encodeURIComponent(vendorId)}/${encodeURIComponent(snpVendorId)}/orders/${orderNumber}/return`,
      {
        reason,
        ...(line
          ? {
              lines: [
                {
                  snpVariantId: line.snpVariantId,
                  ...(quantity === undefined ? {} : { quantity }),
                },
              ],
            }
          : {}),
      },
    )
      .then((result) => {
        const restored = (result?.results ?? []).filter((row: any) => row.status === 'restored');
        toast.success(
          restored.length
            ? `بازگشت موجودی برای ${restored.length.toLocaleString('fa-IR')} ردیف ثبت شد.`
            : 'این ردیف قبلاً بازگشت داده شده است.',
        );
        handleLoadInventory();
      })
      .catch((err) => toast.error(err?.data?.error || 'بازگشت دستی موجودی انجام نشد.'))
      .finally(() => setLoading(false));
  }

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    (response?.data ?? []).forEach((o) => o.order_status && set.add(String(o.order_status)));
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
          item.order_number,
          item.order_status,
          item.customer?.first_name,
          item.customer?.last_name,
          item.customer?.phone,
        ].some((v) => includesNormalizedSearch(v, term))
      )
        return false;
      if (status.length && !status.includes(String(item.order_status))) return false;
      return true;
    });
  }, [deferredQuery, response?.data, facets]);

  const allIds = filtered.map((o) => o.order_number);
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
    const chosen = filtered.filter((o) => selected.has(o.order_number));
    if (!chosen.length) return;
    copyShippingText({
      items: chosen.flatMap((o) =>
        o.items.map((row) => {
          const meta = metaFor(row);
          return {
            title: meta.title,
            variantSummary: meta.summary,
            quantity: row.quantity - (row.canceled_quantity || 0),
          };
        }),
      ),
    })
      .then(() => toast.success(`متن ارسال ${chosen.length.toLocaleString('fa-IR')} سفارش کپی شد.`))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  return {
    vendorId,
    snpVendorId,
    loading,
    setLoading,
    cursor,
    setCursor,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    selected,
    setSelected,
    response,
    setResponse,
    itemMeta,
    setItemMeta,
    metaFor,
    handleLoadInventory,
    handleCopyOrder,
    handleMarkShipped,
    handleReturnInventory,
    statusOptions,
    filtered,
    allIds,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkCopy,
  };
}
