'use client';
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
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';
import type { Promotion, PromotionVariant, EligibleVariant } from './promotions-spec-types';
import { formatDate, toman, STATUS_LABELS, callProxy } from './promotions-spec-helpers';
import { JoinVariantsDialog, PromotionRow } from './promotions-spec';

export function usePromotionVariantsController({
  vendorId,
  promotion,
}: {
  vendorId: string;
  promotion: Promotion;
}) {
  const [items, setItems] = useState<PromotionVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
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
      `pricing/promotions/${promotion.id}/variants?page=1&size=100`,
      undefined,
      ctrl.signal,
    )
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const rawItems: Record<string, unknown>[] = d?.items ?? (Array.isArray(d) ? d : []);
        // Map DGK field names to our PromotionVariant interface
        const mapped: PromotionVariant[] = rawItems.map((it) => ({
          // `id` holds the promotion_variant_id (used for delete).
          id: Number(it.promotion_variant_id ?? it.id ?? 0),
          variant_id: Number(it.product_variant_id ?? it.id ?? 0),
          variant_title: String(it.title ?? ''),
          product_title: String(it.title ?? ''),
          product_image: String(it.image ?? ''),
          selling_price: Number(it.selling_price ?? 0),
          discount_percent: Number(it.discount ?? 0),
          status: String(it.status ?? ''),
          created_at: String(it.created_at ?? ''),
        }));
        setItems(mapped);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [promotion.id, vendorId]);

  function handleDelete(variantId: number) {
    if (!confirm('از حذف این واریانت از کمپین اطمینان دارید؟')) return;
    // DGK expects { ids: [...] } not { variant_ids: [...] }
    callProxy(vendorId, 'DELETE', `pricing/promotions/${promotion.id}/variants`, {
      ids: [variantId],
    })
      .then(() => {
        toast.success('واریانت از کمپین حذف شد');
        setItems((prev) => prev.filter((v) => v.variant_id !== variantId && v.id !== variantId));
      })
      .catch((err) => toast.error(`خطا: ${err.message}`));
  }

  const selectedCount = items.filter((v) => selected.has(v.id)).length;
  const allSelected = items.length > 0 && selectedCount === items.length;
  function toggleOne(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  useEffect(() => {
    setSelected(new Set());
  }, [promotion.id]);

  function handleBulkDelete() {
    const ids = items.filter((v) => selected.has(v.id)).map((v) => v.id);
    if (!ids.length) return;
    if (!confirm(`حذف ${ids.length} واریانت از کمپین؟`)) return;
    setBulkBusy(true);
    // DGK accepts many ids in one call.
    callProxy(vendorId, 'DELETE', `pricing/promotions/${promotion.id}/variants`, { ids })
      .then(() => {
        toast.success(`${ids.length.toLocaleString('fa-IR')} واریانت از کمپین حذف شد`);
        setItems((prev) => prev.filter((v) => !selected.has(v.id)));
        setSelected(new Set());
      })
      .catch((err) => toast.error(`خطا: ${err.message}`))
      .finally(() => setBulkBusy(false));
  }

  return {
    vendorId,
    promotion,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    joinOpen,
    setJoinOpen,
    selected,
    setSelected,
    bulkBusy,
    setBulkBusy,
    abortRef,
    load,
    handleDelete,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkDelete,
  };
}
