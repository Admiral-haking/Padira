'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useVariantRowController } from './variants-spec.variant-row-controller';
import { renderVariantRow } from './variants-spec.variant-row-view';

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

// ─── per-row action menu (no dialogs — dialogs live in VariantRow) ────────────

export function VariantActions({
  variant,
  vendorId,
  onUpdated,
  onOpenStock,
  onOpenPrice,
}: {
  variant: VariantItem;
  vendorId: string;
  onUpdated: (patch: Partial<VariantItem>) => void;
  onOpenStock: () => void;
  onOpenPrice: () => void;
}) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [busy, setBusy] = useState(false);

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

  async function handleToggleActive() {
    setMenuAnchor(null);
    setBusy(true);
    try {
      const response = await axiosRequest('/api/digikala/activation', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          vendorId,
          dgkVariantId: variant.product_variant_id,
          activation: !variant.active,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || `خطای ${response.status}`);
      toast.success(variant.active ? 'واریانت غیرفعال شد' : 'واریانت فعال شد');
      onUpdated({ active: !variant.active });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در تغییر وضعیت');
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive(archive: boolean) {
    setMenuAnchor(null);
    const label = archive ? 'آرشیو کردن' : 'خروج از آرشیو';
    if (!window.confirm(`${label} واریانت "${variant.title}"؟`)) return;
    setBusy(true);
    try {
      // The documented endpoint requires the `archive` boolean in the body.
      await callProxy('PUT', `variants/${variant.product_variant_id}/archive`, { archive });
      toast.success(archive ? 'واریانت آرشیو شد' : 'واریانت از آرشیو خارج شد');
      onUpdated({ is_archived: archive, active: archive ? false : variant.active });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `خطا در ${label}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Tooltip title="عملیات">
        <span>
          <IconButton size="small" onClick={(e) => setMenuAnchor(e.currentTarget)} disabled={busy}>
            {busy ? <CircularProgress size={16} /> : <MoreVertRoundedIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>

      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
        <MenuItem onClick={handleToggleActive}>
          {variant.active ? 'غیرفعال کردن' : 'فعال کردن'}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenuAnchor(null);
            onOpenStock();
          }}
        >
          به‌روزرسانی موجودی
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenuAnchor(null);
            onOpenPrice();
          }}
        >
          به‌روزرسانی قیمت
        </MenuItem>
        <Divider />
        {variant.is_archived ? (
          <MenuItem onClick={() => handleArchive(false)}>خروج از آرشیو</MenuItem>
        ) : (
          <MenuItem onClick={() => handleArchive(true)} sx={{ color: 'error.main' }}>
            آرشیو کردن
          </MenuItem>
        )}
      </Menu>
    </>
  );
}

// ─── per-row component holding dialog state ───────────────────────────────────

export function VariantRow({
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
  const model = useVariantRowController({
    v,
    index,
    vendorId,
    onUpdated,
    selected,
    onToggleSelect,
  });
  return renderVariantRow(model);
}

// ─── main component ─────────────────────────────────────────────────────────

export default function VariantsSpec({ vendorId }: { vendorId: string }) {
  const model = useVariantsSpecController({ vendorId });
  return renderVariantsSpec(model);
}
