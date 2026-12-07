'use client';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';
import type { SmartDiscountVariant, EligibleVariant, PriceSuggestion } from './pricing-spec-types';
import { toman, callProxy } from './pricing-spec-helpers';
import { CreateSmartDiscountDialog, PriceSuggestionTab } from './pricing-spec';

export function useSmartDiscountsTabController({ vendorId }: { vendorId: string }) {
  const [items, setItems] = useState<SmartDiscountVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    callProxy(
      vendorId,
      'GET',
      `pricing/smart-discount/variants/active?page=${page}&size=30`,
      undefined,
      ctrl.signal,
    )
      .then((json) => {
        const data = json?.data?.data ?? json?.data ?? {};
        const rawItems: Record<string, unknown>[] =
          data?.items ?? (Array.isArray(data) ? data : []);
        // Map DGK field names to SmartDiscountVariant interface
        const mapped: SmartDiscountVariant[] = rawItems.map((it) => ({
          id: Number(it.promotion_variant_id ?? it.id ?? 0),
          variant_id: Number(it.variant_id ?? 0),
          product_id: Number(it.product_id ?? 0),
          title: String(it.title ?? ''),
          product_title: String(it.title ?? ''),
          product_image: String(it.image_link ?? ''),
          selling_price: Number(it.selling_price ?? 0),
          promotion_price: Number(it.promotion_price ?? 0),
          max_allowable_price: Number(it.max_allowable_price ?? 0),
          discount_percent: Number(it.discount ?? 0),
          smart_discount_percent: Number(it.discount ?? 0),
          cash_discount_percent: Number(it.cash_discount ?? it.discount ?? 0),
          limit: Number(it.limit ?? 0),
          order_limit: Number(it.order_limit ?? 0),
          started_at: String(it.started_at ?? ''),
          end_at: String(it.end_at ?? ''),
          status: String(it.promotion_status ?? 'active'),
          active: true,
        }));
        setItems(mapped);
        setTotalPages(Math.max(1, data?.pager?.total_pages ?? 1));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [page, vendorId]);

  function handleDelete(variantId: number) {
    if (!confirm('از حذف این تخفیف هوشمند اطمینان دارید؟')) return;
    setDeleting(variantId);
    // The documented DELETE body is { variant_ids: [...] }.
    callProxy(vendorId, 'DELETE', 'pricing/smart-discount/variants', { variant_ids: [variantId] })
      .then(() => {
        toast.success('تخفیف هوشمند حذف شد');
        setItems((prev) => prev.filter((v) => (v.variant_id ?? v.id) !== variantId));
      })
      .catch((err) => toast.error(`خطا: ${err.message}`))
      .finally(() => setDeleting(null));
  }

  return {
    vendorId,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    page,
    setPage,
    totalPages,
    setTotalPages,
    createOpen,
    setCreateOpen,
    deleting,
    setDeleting,
    abortRef,
    load,
    handleDelete,
  };
}
