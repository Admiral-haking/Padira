'use client';

import {
  fetchInventorySyncControl,
  requestInventorySyncBatched,
  retryInventorySyncJob,
  runInventorySyncQueue,
  updateInventorySyncControl,
} from './inventory-comparison-api';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  CheckCircleRounded,
  Inventory2Rounded,
  RefreshRounded,
  SearchRounded,
  SyncRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PageJumper } from '@/components/search/pagination';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import type {
  ServiceName,
  InventoryComparisonItem,
  InventorySyncReport,
  InventorySyncResponse,
  PaletteColorKey,
} from './inventory-comparison-types';
import {
  numberFormatter,
  colorVar,
  colorAlpha,
  serviceLabels,
  fetcher,
  buildUrl,
} from './inventory-comparison-helpers';
import { StatCard, ServiceCell } from './index';
import { fetchSyncJobs } from '../marketplace-health/marketplace-health-helpers';

export function useInventoryComparisonViewController() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [status, setStatus] = useState('issues');
  const [service, setService] = useState('');
  const [risk, setRisk] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [syncingIds, setSyncingIds] = useState<string[]>([]);
  const [syncReport, setSyncReport] = useState<InventorySyncReport | null>(null);
  const [detailVariantId, setDetailVariantId] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    setSelected([]);
  }, [page, debouncedQ, status, service, risk]);

  const url = useMemo(
    () => buildUrl({ page, q: debouncedQ, status, service, risk }),
    [page, debouncedQ, status, service, risk],
  );
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(url, fetcher, {
    keepPreviousData: true,
    refreshInterval: 45_000,
  });
  const {
    data: syncJobsData,
    error: syncJobsError,
    isLoading: syncJobsLoading,
    mutate: mutateSyncJobs,
  } = useRequestCache('/api/admin/sync-jobs', fetchSyncJobs, { refreshInterval: 30_000 });
  const [isRunningSyncQueue, setIsRunningSyncQueue] = useState(false);
  const [isUpdatingInventorySync, setIsUpdatingInventorySync] = useState(false);
  const {
    data: inventorySyncControl,
    error: inventorySyncControlError,
    mutate: mutateInventorySyncControl,
  } = useRequestCache('/api/admin/inventory-sync-control', fetchInventorySyncControl, {
    refreshInterval: 30_000,
  });

  const items = data?.data ?? [];
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const syncableItems = items.filter((item) => item.linkedServiceCount > 0);
  const visibleIds = syncableItems.map((item) => item.variantId);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const selectedVisibleIds = visibleIds.filter((id) => selectedSet.has(id));

  function toggleSelection(id: string) {
    if (!items.some((item) => item.variantId === id && item.linkedServiceCount > 0)) return;
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleVisible() {
    setSelected((prev) => {
      const set = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => set.delete(id));
      } else {
        visibleIds.forEach((id) => set.add(id));
      }
      return Array.from(set);
    });
  }

  async function handleSync(variantIds: string[]) {
    const linkedIds = new Set(
      items.filter((item) => item.linkedServiceCount > 0).map((item) => item.variantId),
    );
    const safeVariantIds = variantIds.filter((id) => linkedIds.has(id));
    if (!safeVariantIds.length) return;
    setSyncingIds(safeVariantIds);
    setSyncReport(null);
    try {
      const response = await requestInventorySyncBatched(safeVariantIds);
      const payload = (await response.json().catch(() => ({}))) as Partial<InventorySyncResponse>;
      const serviceFailed = Number(payload.serviceFailed ?? 0);
      const serviceSucceeded = Number(payload.serviceSucceeded ?? 0);
      const reasons = Array.isArray(payload.errors) ? payload.errors.filter(Boolean) : [];
      const results = Array.isArray(payload.results) ? payload.results : [];
      const failedVariants =
        Number(payload.failed ?? 0) > 0 ||
        serviceFailed > 0 ||
        results.some((item) => item.status === 'failed' || item.status === 'partial');
      const severity: InventorySyncReport['severity'] =
        response.ok && payload.ok !== false && !failedVariants
          ? 'success'
          : serviceSucceeded > 0
            ? 'warning'
            : 'error';
      const report: InventorySyncReport = {
        ok: Boolean(payload.ok),
        requested: Number(payload.requested ?? safeVariantIds.length),
        accepted: Number(payload.accepted ?? safeVariantIds.length),
        processed: Number(payload.processed ?? 0),
        truncated: Boolean(payload.truncated),
        synced: Number(payload.synced ?? 0),
        partial: Number(payload.partial ?? 0),
        failed: Number(payload.failed ?? (response.ok ? 0 : safeVariantIds.length)),
        skipped: Number(payload.skipped ?? 0),
        serviceRequests: Number(payload.serviceRequests ?? 0),
        serviceSucceeded,
        serviceFailed,
        errors: reasons.length
          ? reasons
          : response.ok
            ? []
            : [payload.error || payload.message || 'همگام‌سازی موجودی ناموفق بود.'],
        results,
        message: payload.message || payload.error,
        severity,
        createdAt: new Date(),
      };
      setSyncReport(report);

      if (severity === 'warning') {
        toast.warning(
          `${numberFormatter.format(serviceSucceeded)} درخواست موفق بود؛ نتیجه بعضی موارد نیاز به بررسی دارد.`,
        );
      } else if (severity === 'error') {
        toast.error(payload.message || payload.error || 'همگام‌سازی موجودی ناموفق بود.');
      } else {
        toast.success(`${numberFormatter.format(Number(payload.synced ?? 0))} موجودی همگام شد.`);
      }

      const successfulIds = new Set(
        results.filter((item) => item.status === 'success').map((item) => item.variantId),
      );
      if (successfulIds.size > 0) {
        setSelected((prev) => prev.filter((id) => !successfulIds.has(id)));
      }
      // Keep the current issue list stable after a push. The operator must be
      // able to review every red row and its result before a manual refresh
      // removes rows that are no longer mismatched.
    } catch (syncError) {
      const message =
        syncError instanceof Error ? syncError.message : 'همگام‌سازی موجودی ناموفق بود.';
      setSyncReport({
        ok: false,
        requested: safeVariantIds.length,
        accepted: safeVariantIds.length,
        processed: 0,
        truncated: false,
        synced: 0,
        partial: 0,
        failed: safeVariantIds.length,
        skipped: 0,
        serviceRequests: 0,
        serviceSucceeded: 0,
        serviceFailed: 0,
        errors: [message],
        results: [],
        message,
        severity: 'error',
        createdAt: new Date(),
      });
      toast.error(message);
    } finally {
      setSyncingIds([]);
    }
  }

  async function handleRunSyncQueue() {
    setIsRunningSyncQueue(true);
    try {
      const response = await runInventorySyncQueue();
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(text || 'اجرای صف همگام‌سازی ناموفق بود.');
      }
      toast.success('jobهای آماده برای همگام‌سازی اجرا شدند.');
      await Promise.all([mutateSyncJobs(), mutate()]);
    } catch (syncError) {
      toast.error(
        syncError instanceof Error ? syncError.message : 'اجرای صف همگام‌سازی ناموفق بود.',
      );
    } finally {
      setIsRunningSyncQueue(false);
    }
  }

  async function handleRetrySyncJob(jobId: string) {
    const response = await retryInventorySyncJob(jobId);
    if (!response.ok) {
      toast.error('تلاش دوبارهٔ job ناموفق بود.');
      return;
    }
    toast.success('job دوباره در صف قرار گرفت.');
    await mutateSyncJobs();
  }

  async function setInventorySyncEnabled(inventorySyncEnabled: boolean) {
    setIsUpdatingInventorySync(true);
    try {
      const response = await updateInventorySyncControl(inventorySyncEnabled);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'تغییر وضعیت سینک موجودی ناموفق بود.');
      toast.success(
        inventorySyncEnabled
          ? 'سینک موجودی فعال شد؛ دریافت سفارش از ابتدا مستقل بوده است.'
          : 'سینک موجودی متوقف شد؛ دریافت سفارش همچنان فعال است.',
      );
      await Promise.all([mutateInventorySyncControl(), mutateSyncJobs(), mutate()]);
    } catch (syncError) {
      toast.error(syncError instanceof Error ? syncError.message : 'تغییر وضعیت سینک ناموفق بود.');
    } finally {
      setIsUpdatingInventorySync(false);
    }
  }

  return {
    page,
    setPage,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    status,
    setStatus,
    service,
    setService,
    risk,
    setRisk,
    selected,
    setSelected,
    syncingIds,
    setSyncingIds,
    syncReport,
    setSyncReport,
    url,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    items,
    selectedSet,
    visibleIds,
    allVisibleSelected,
    selectedVisibleIds,
    toggleSelection,
    toggleVisible,
    handleSync,
    syncJobsData,
    syncJobsError,
    syncJobsLoading,
    isRunningSyncQueue,
    handleRunSyncQueue,
    handleRetrySyncJob,
    inventorySyncEnabled: inventorySyncControl?.data.inventorySyncEnabled ?? true,
    inventorySyncControlError,
    isUpdatingInventorySync,
    setInventorySyncEnabled,
    // Resolved from the live list rather than stored as a snapshot, so the open
    // drawer refreshes with the row after a sync instead of showing stale numbers.
    detailItem: items.find((item) => item.variantId === detailVariantId) ?? null,
    openDetails: (item: InventoryComparisonItem) => setDetailVariantId(item.variantId),
    closeDetails: () => setDetailVariantId(null),
  };
}
