'use client';

import { axiosRequest } from '@/utils/axios-request';
import { RefreshButton } from '@/components/refresh';
import JalaliDateField from '@/components/jalali-date-field';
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
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import {
  DkShipment,
  DkShipmentsData,
  STATUS_LABEL,
  formatDate,
  CreateShipmentDialog,
} from './dk-shipments';

export function useDkShipmentsController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DkShipmentsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    axiosRequest(
      `/api/digikala/open-api/shipments/dk?vendorId=${encodeURIComponent(vendorId)}&page=${page}&size=50`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      },
    )
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
        setResponse(json?.data?.data ?? null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری مرسله‌های DK');
        toast.error('خطا در بارگیری مرسله‌های DK دیجی‌کالا');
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

  async function handleDelete(shipment: DkShipment) {
    const shipId = shipment.id;
    if (!window.confirm(`مرسله DK شماره ${shipment.shipment_number ?? shipId} حذف شود؟`)) return;
    setDeleting(shipment.id);
    try {
      const r = await axiosRequest(
        `/api/digikala/open-api/shipments/dk/${shipId}?vendorId=${encodeURIComponent(vendorId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );
      const json = await r.json().catch(() => null);
      if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
      toast.success('مرسله DK حذف شد');
      setResponse((prev) =>
        prev ? { ...prev, items: prev.items.filter((s) => s.id !== shipment.id) } : null,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در حذف مرسله DK');
    } finally {
      setDeleting(null);
    }
  }

  const items = useMemo(() => {
    const all = response?.items ?? [];
    const term = deferredQuery.trim().toLowerCase();
    if (!term) return all;
    return all.filter((s) =>
      [String(s.id), String(s.shipment_id), s.status, s.city_title, s.time_scope_title].some((v) =>
        String(v ?? '')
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
