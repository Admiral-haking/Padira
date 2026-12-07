'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useVariantsSpecController } from './variants-spec.variants-spec-controller';
import { renderVariantsSpec } from './variants-spec.variants-spec-view';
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
import DialogCloseButton from './dialog-close-button';
import type { VariantItem, VariantsPager, VariantsData } from './variants-spec-types';
import { VariantActions } from './variants-spec';

export function useVariantRowController({
  v,
  index,
  vendorId,
  onUpdated,
  selected,
  onToggleSelect,
}: {
  v: VariantItem;
  index: number;
  vendorId: string;
  onUpdated: (patch: Partial<VariantItem>) => void;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
}) {
  const [dialog, setDialog] = useState<null | 'stock' | 'price'>(null);
  const [inputVal, setInputVal] = useState('');
  const [leadTimeInput, setLeadTimeInput] = useState('');
  const [busy, setBusy] = useState(false);

  const priceInToman = Math.round((v.price_sale || v.cash_selling_price || 0) / 10);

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
    if (!r.ok) {
      const msg = json?.error || json?.data?.message || `خطای ${r.status}`;
      throw new Error(msg);
    }
    return json;
  }

  function openStock() {
    setInputVal(String(v.marketplace_seller_stock));
    setDialog('stock');
  }

  function openPrice() {
    setInputVal(String(priceInToman));
    setLeadTimeInput(String(v.lead_time || 2));
    setDialog('price');
  }

  async function handleUpdateStock() {
    const n = parseInt(inputVal, 10);
    if (!Number.isFinite(n) || n < 0) {
      toast.error('عدد معتبر وارد کنید');
      return;
    }
    setBusy(true);
    try {
      await callProxy('PUT', `variants/${v.product_variant_id}`, {
        seller_stock: n,
        activation: n > 0,
      });
      toast.success('موجودی بروز شد');
      setDialog(null);
      onUpdated({ marketplace_seller_stock: n });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در به‌روزرسانی موجودی');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePrice() {
    const toman = parseInt(inputVal, 10);
    if (!Number.isFinite(toman) || toman <= 0) {
      toast.error('قیمت معتبر وارد کنید');
      return;
    }
    const rial = toman * 10;
    setBusy(true);
    try {
      // The documented price write is PATCH /variants/selling-price; it never
      // touches `price_list` (Digikala's reference price).
      await callProxy('PATCH', 'variants/selling-price', {
        variant_id: v.product_variant_id,
        selling_price: rial,
        credit_increase_percentage: v.credit_increase_percentage ?? 0,
      });
      toast.success('قیمت بروز شد');
      setDialog(null);
      onUpdated({ price_sale: rial, cash_selling_price: rial });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در به‌روزرسانی قیمت');
    } finally {
      setBusy(false);
    }
  }

  return {
    v,
    index,
    vendorId,
    onUpdated,
    selected,
    onToggleSelect,
    dialog,
    setDialog,
    inputVal,
    setInputVal,
    leadTimeInput,
    setLeadTimeInput,
    busy,
    setBusy,
    priceInToman,
    callProxy,
    openStock,
    openPrice,
    handleUpdateStock,
    handleUpdatePrice,
  };
}
