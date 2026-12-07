'use client';
import { Box, Button, Chip, Divider, Skeleton, Stack, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RefreshButton } from '@/components/refresh';
import { exportCsv, callProxy, RANGE_OPTIONS, type SalesReportItem } from '../insight-helpers';

export function useSalesReportsTabController({ vendorId }: { vendorId: string }) {
  const [items, setItems] = useState<SalesReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState('last_30_days');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    callProxy(vendorId, `insight/sales-reports?range=${range}&page=${page}&size=50`, ctrl.signal)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        setItems(d?.items ?? (Array.isArray(d) ? d : []));
        setTotalPages(Math.max(1, d?.pager?.total_pages ?? 1));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          toast.error(`خطا: ${err.message}`);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId, range, page]);

  const tomanFn = (v: number) => Math.round(v / 10).toLocaleString('fa-IR');

  return {
    vendorId,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    range,
    setRange,
    page,
    setPage,
    totalPages,
    setTotalPages,
    abortRef,
    load,
    tomanFn,
  };
}
