'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import type { InventoryRiskResponse } from './inventory-risk-types';

async function fetchInventoryRisk(url: string): Promise<InventoryRiskResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(await readError(response, 'دریافت ریسک موجودی ناموفق بود.'));
  }
  return response.json() as Promise<InventoryRiskResponse>;
}

async function readError(response: Response, fallback: string): Promise<string> {
  const payload = await response.json().catch(() => null);
  if (payload && typeof payload === 'object') {
    return String(
      (payload as Record<string, unknown>).error ||
        (payload as Record<string, unknown>).message ||
        fallback,
    );
  }
  return fallback;
}

export function useInventoryRiskController() {
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    '/api/admin/inventory-risk?limit=100',
    fetchInventoryRisk,
    { refreshInterval: 60_000 },
  );
  const [running, setRunning] = useState(false);
  const [bulkPending, setBulkPending] = useState(false);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const allRows = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(
    () => (criticalOnly ? allRows.filter((row) => row.riskLevel === 'critical') : allRows),
    [allRows, criticalOnly],
  );

  // Selecting a row then filtering it away must not leave an invisible item in
  // the bulk action — every action works on what the operator can actually see.
  const selectedIds = useMemo(
    () => selected.filter((id) => rows.some((row) => row.variantId === id)),
    [selected, rows],
  );
  const selectedRows = useMemo(
    () => rows.filter((row) => selectedIds.includes(row.variantId)),
    [rows, selectedIds],
  );
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;

  function toggleRow(variantId: string) {
    setSelected((current) =>
      current.includes(variantId)
        ? current.filter((id) => id !== variantId)
        : [...current, variantId],
    );
  }

  function toggleAll() {
    setSelected(allSelected ? [] : rows.map((row) => row.variantId));
  }

  async function runSweep() {
    setRunning(true);
    try {
      const response = await axiosRequest('/api/admin/inventory-risk', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) throw new Error(await readError(response, 'اجرای بررسی ریسک ناموفق بود.'));
      toast.success('بررسی ریسک موجودی اجرا شد.');
      await mutate();
    } catch (runError) {
      toast.error(runError instanceof Error ? runError.message : 'اجرای بررسی ریسک ناموفق بود.');
    } finally {
      setRunning(false);
    }
  }

  async function bulkNotify() {
    if (selectedIds.length === 0) return;
    setBulkPending(true);
    try {
      const response = await axiosRequest('/api/admin/inventory-risk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantIds: selectedIds }),
      });
      if (!response.ok) throw new Error(await readError(response, 'ارسال گزارش ناموفق بود.'));
      toast.success(`گزارش ${selectedIds.length} ردیف برای ادمین‌ها ارسال شد.`);
    } catch (notifyError) {
      toast.error(notifyError instanceof Error ? notifyError.message : 'ارسال گزارش ناموفق بود.');
    } finally {
      setBulkPending(false);
    }
  }

  return {
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    rows,
    allRows,
    running,
    bulkPending,
    criticalOnly,
    setCriticalOnly,
    selectedIds,
    selectedRows,
    allSelected,
    toggleRow,
    toggleAll,
    runSweep,
    bulkNotify,
  };
}
