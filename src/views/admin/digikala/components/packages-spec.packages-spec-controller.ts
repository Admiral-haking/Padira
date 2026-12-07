'use client';

import { axiosRequest } from '@/utils/axios-request';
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
import { CreatePackageDialog, PackageDetailsDialog } from './packages-spec';

export function usePackagesSpecController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<PackagesData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailPkg, setDetailPkg] = useState<PackageItem | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    axiosRequest(
      `/api/digikala/open-api/packages?vendorId=${encodeURIComponent(vendorId)}&page=${page}&size=50`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      },
    )
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
        const raw = json?.data?.data ?? json?.data ?? {};
        // DGK packages: status is {key,title}, warehouse is {id,title} — normalize
        const rawItems: Record<string, unknown>[] = raw?.items ?? [];
        const mapped: PackageItem[] = rawItems.map((it) => {
          const status = it.status as Record<string, unknown> | string | undefined;
          const statusKey =
            typeof status === 'object' && status ? String(status.key ?? '') : String(status ?? '');
          const statusTitle =
            typeof status === 'object' && status
              ? String(status.title ?? '')
              : String(status ?? '');
          const warehouse = it.warehouse as Record<string, unknown> | undefined;
          const deliveryType = it.delivery_type as Record<string, unknown> | undefined;
          return {
            id: Number(it.package_id ?? 0),
            package_id: String(
              it.hashed_package_id ?? it.hashedPackageId ?? it.package_number ?? '',
            ),
            status: statusKey || 'unknown',
            status_title: statusTitle,
            created_at: String(it.created_at ?? ''),
            updated_at: String(it.received_at ?? ''),
            warehouse_id:
              typeof warehouse === 'object' && warehouse ? Number(warehouse.id ?? 0) : 0,
            warehouse_name:
              typeof warehouse === 'object' && warehouse ? String(warehouse.title ?? '') : '',
            shipment_type:
              typeof deliveryType === 'object' && deliveryType
                ? String(deliveryType.title ?? '')
                : '',
            tracking_code: String(it.package_number ?? ''),
            items_count: 0,
            items: [],
            can_delete: it.can_delete === true,
          };
        });
        setResponse({ items: mapped, pager: raw?.pager });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری مرسوله‌ها');
        toast.error('خطا در بارگیری مرسوله‌های دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === controller) setLoading(false);
      });
  }

  useEffect(load, [page, vendorId]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  async function handleDelete(pkg: PackageItem) {
    // Use numeric package_id for the API call (hashed ID doesn't work for DELETE)
    const pkgId = String(pkg.id);
    const displayId = pkg.tracking_code || pkg.package_id || pkgId;
    if (!window.confirm(`مرسوله ${displayId} حذف شود؟`)) return;
    setDeleting(pkg.id);
    try {
      const r = await axiosRequest(
        `/api/digikala/open-api/packages/${pkgId}?vendorId=${encodeURIComponent(vendorId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );
      const json = await r.json().catch(() => null);
      if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
      toast.success('مرسوله حذف شد');
      setResponse((prev) =>
        prev ? { ...prev, items: prev.items.filter((p) => p.id !== pkg.id) } : null,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در حذف مرسوله');
    } finally {
      setDeleting(null);
    }
  }

  const items = useMemo(() => {
    const all = response?.items ?? [];
    const term = deferredQuery.trim().toLowerCase();
    if (!term) return all;
    return all.filter((p) =>
      [
        String(p.id),
        p.package_id,
        p.tracking_code,
        p.warehouse_name,
        p.status,
        p.status_title,
      ].some((s) =>
        String(s ?? '')
          .toLowerCase()
          .includes(term),
      ),
    );
  }, [deferredQuery, response?.items]);

  const totalPages = Math.max(1, Number(response?.pager?.total_pages ?? 1));
  const totalRows = Number(response?.pager?.total_rows ?? response?.items?.length ?? 0);
  const isInitialLoading = loading && !response;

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
    page,
    setPage,
    createOpen,
    setCreateOpen,
    detailPkg,
    setDetailPkg,
    deleting,
    setDeleting,
    abortRef,
    load,
    handleDelete,
    items,
    totalPages,
    totalRows,
    isInitialLoading,
  };
}
