'use client';

import { axiosRequest } from '@/utils/axios-request';
import { usePackagesSpecController } from './packages-spec.packages-spec-controller';
import { renderPackagesSpec } from './packages-spec.packages-spec-view';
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
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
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
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import InventoryRoundedIcon from '@mui/icons-material/InventoryRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';
import type {
  PackageItem,
  PackagesData,
  Warehouse,
  PackageDetailItem,
} from './packages-spec-types';
import { statusChip, formatDate } from './packages-spec-helpers';
import { CreatePackageDialog } from './packages-spec';

export function extractPackageProducts(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap((entry) => extractPackageProducts(entry));
  if (!value || typeof value !== 'object') return [];
  const row = value as Record<string, unknown>;
  const looksLikeProduct =
    row.package_product_id !== undefined ||
    row.product_variant_id !== undefined ||
    row.variant_id !== undefined ||
    row.dkpc !== undefined ||
    row.dkp !== undefined ||
    row.supplier_code !== undefined;
  if (looksLikeProduct) return [row];
  for (const key of ['package_products', 'products', 'items']) {
    const nested = row[key];
    if (Array.isArray(nested) || (nested && typeof nested === 'object')) {
      const products = extractPackageProducts(nested);
      if (products.length) return products;
    }
  }
  // Keep working if the proxy/upstream adds another envelope around the
  // package payload. This is intentionally after the known keys so metadata
  // objects are never mistaken for product rows.
  for (const nested of Object.values(row)) {
    if (nested && typeof nested === 'object') {
      const products = extractPackageProducts(nested);
      if (products.length) return products;
    }
  }
  return [];
}

export function usePackageDetailsDialogController({
  pkg,
  vendorId,
  onClose,
}: {
  pkg: PackageItem | null;
  vendorId: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<PackageDetailItem[]>([]);
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!pkg) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setItems([]);
    setInfo(null);
    axiosRequest(
      `/api/digikala/open-api/packages/${pkg.id}?vendorId=${encodeURIComponent(vendorId)}`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: ctrl.signal,
      },
    )
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
        const raw = json?.data?.data ?? json?.data ?? {};
        // DGK detail shape: { items: { package_products: [...] }, meta_data: {...} }
        const meta = (raw?.meta_data ?? {}) as Record<string, unknown>;
        setInfo({ ...raw, ...meta });

        // DGK detail shape: { items: [{ package_products: [...] }, ...], meta_data: {...} }.
        // The products live inside each container entry's package_products array,
        // so flatten them before mapping rows.
        const rawItems = extractPackageProducts(json);
        setItems(
          rawItems.map((it) => {
            const serials = Array.isArray(it.serials) ? it.serials : [];
            const qty =
              Number(it.ordered_count) ||
              Number(it.delivered_count) ||
              Number(it.quantity) ||
              serials.length ||
              1;
            return {
              product_variant_id: Number(it.dkpc ?? it.dkp ?? it.product_variant_id ?? 0),
              variant_id: Number(it.dkpc ?? it.dkp ?? it.variant_id ?? 0),
              title: String(it.title ?? '') || undefined,
              quantity: qty,
              image: String(it.image ?? '') || undefined,
              dkpc: (it.dkpc ?? it.dkp) as number | string | undefined,
              price: Number(it.price ?? 0) || undefined,
            };
          }),
        );
      })
      .catch((e) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'خطا در بارگیری محتوای مرسوله');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [pkg, vendorId]);

  const totalQty = items.reduce((s, it) => s + (it.quantity ?? 0), 0);

  return {
    pkg,
    vendorId,
    onClose,
    loading,
    setLoading,
    error,
    setError,
    items,
    setItems,
    info,
    setInfo,
    totalQty,
  };
}
