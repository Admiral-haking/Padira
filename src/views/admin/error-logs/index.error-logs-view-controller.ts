'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import type { ErrorLogItem } from './error-logs-types';
import {
  numberFormatter,
  fetcher,
  buildUrl,
  normalizeErrorLogPresetQuery,
} from './error-logs-helpers';

export function useErrorLogsViewController() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [category, setCategory] = useState('');
  const [resolved, setResolved] = useState('false');
  const [source, setSource] = useState('');
  const [userId, setUserId] = useState('');
  const [requestId, setRequestId] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [datePreset, setDatePresetValue] = useState('7d');
  const [selected, setSelected] = useState<ErrorLogItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savedPresets, setSavedPresets] = useState<Array<{ name: string; query: string }>>([]);
  const [liveTail, setLiveTail] = useState(false);
  const [grouped, setGrouped] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('admin.error-logs.presets');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed))
        setSavedPresets(parsed.filter((item) => item?.name && item?.query));
    } catch {
      setSavedPresets([]);
    }
  }, []);

  function setDatePreset(preset: string) {
    setDatePresetValue(preset);
    const today = new Date();
    const format = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
      return;
    }
    const start = new Date(today);
    if (preset === 'yesterday') start.setDate(start.getDate() - 1);
    if (preset === '7d') start.setDate(start.getDate() - 6);
    if (preset === '30d') start.setDate(start.getDate() - 29);
    setFromDate(format(start));
    setToDate(format(today));
  }

  function resetFilters() {
    setPage(1);
    setQ('');
    setLevel('');
    setCategory('');
    setResolved('false');
    setSource('');
    setUserId('');
    setFromDate('');
    setToDate('');
    setRequestId('');
    setFingerprint('');
    setGrouped(true);
    setDatePreset('7d');
  }

  // Debounce the search term so we don't refetch on every keystroke.
  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(id);
  }, [q]);

  const url = useMemo(
    () =>
      buildUrl({
        page,
        q: debouncedQ,
        level,
        category,
        resolved,
        source,
        userId,
        requestId,
        fingerprint,
        from: fromDate,
        to: toDate,
        grouped,
      }),
    [
      page,
      debouncedQ,
      level,
      category,
      resolved,
      source,
      userId,
      requestId,
      fingerprint,
      fromDate,
      toDate,
      grouped,
    ],
  );
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(url, fetcher, {
    // Digikala and sync failures must appear while the operator is still on the
    // page, so poll faster than the default 30s.
    refreshInterval: liveTail ? 3_000 : 10_000,
  });
  const exportUrl = `${url}&export=csv`;

  async function markResolved(item: ErrorLogItem) {
    const response = await axiosRequest('/api/admin/error-logs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        ids: item.fingerprint ? [] : [item.id],
        fingerprints: item.fingerprint ? [item.fingerprint] : [],
        resolved: !item.resolvedAt,
      }),
    });
    if (!response.ok) {
      toast.error('به‌روزرسانی وضعیت لاگ انجام نشد.');
      return;
    }
    toast.success(item.resolvedAt ? 'لاگ دوباره باز شد.' : 'لاگ حل‌شده شد.');
    await mutate();
  }

  async function markSelectedResolved() {
    if (!selectedIds.length) return;
    const response = await axiosRequest('/api/admin/error-logs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ ids: selectedIds, resolved: true }),
    });
    if (!response.ok) {
      toast.error('حل‌کردن گروهی لاگ‌ها انجام نشد.');
      return;
    }
    toast.success(`${numberFormatter.format(selectedIds.length)} لاگ حل‌شده شد.`);
    setSelectedIds([]);
    await mutate();
  }

  async function retryLog(item: ErrorLogItem) {
    const response = await axiosRequest('/api/admin/error-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action: 'retry', id: item.id }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      toast.error(String(result?.error ?? 'retry این لاگ ممکن نیست'));
      return;
    }
    toast.success('job دوباره در صف قرار گرفت. نتیجه را از همان پنل پیگیری کنید.');
    await mutate();
  }

  async function cleanupResolved() {
    const response = await axiosRequest(
      '/api/admin/error-logs?resolvedOnly=true&olderThanDays=30',
      {
        method: 'DELETE',
        credentials: 'include',
      },
    );
    if (!response.ok) {
      toast.error('پاکسازی لاگ‌ها انجام نشد.');
      return;
    }
    const result = await response.json();
    toast.success(`${numberFormatter.format(Number(result.deleted ?? 0))} لاگ قدیمی پاک شد.`);
    await mutate();
  }

  async function shareFilters() {
    const shareUrl = `${window.location.origin}/admin/error-logs?${url.split('?')[1] ?? ''}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('لینک فیلترها کپی شد.');
    } catch {
      toast.error('کپی لینک فیلترها انجام نشد.');
    }
  }

  function saveCurrentPreset() {
    const name = window.prompt('نام فیلتر ذخیره‌شده را وارد کنید:')?.trim();
    if (!name) return;
    const next = [
      ...savedPresets.filter((item) => item.name !== name),
      { name, query: url.split('?')[1] ?? '' },
    ].slice(-12);
    setSavedPresets(next);
    window.localStorage.setItem('admin.error-logs.presets', JSON.stringify(next));
    toast.success(`فیلتر «${name}» ذخیره شد.`);
  }

  function loadPreset(query: string) {
    const params = new URLSearchParams(normalizeErrorLogPresetQuery(query));
    setPage(Number(params.get('page') ?? 1) || 1);
    setQ(params.get('q') ?? '');
    setLevel(params.get('level') ?? '');
    setCategory(params.get('category') ?? '');
    setResolved(params.get('resolved') ?? '');
    setSource(params.get('source') ?? '');
    setUserId(params.get('userId') ?? '');
    setRequestId(params.get('requestId') ?? '');
    setFingerprint(params.get('fingerprint') ?? '');
    setFromDate(params.get('from') ?? '');
    setToDate(params.get('to') ?? '');
    setGrouped(params.get('grouped') === 'true');
    setDatePresetValue('custom');
  }

  function deletePreset(name: string) {
    const next = savedPresets.filter((item) => item.name !== name);
    setSavedPresets(next);
    window.localStorage.setItem('admin.error-logs.presets', JSON.stringify(next));
  }

  return {
    page,
    setPage,
    q,
    setQ,
    level,
    setLevel,
    category,
    setCategory,
    resolved,
    setResolved,
    source,
    setSource,
    userId,
    setUserId,
    requestId,
    setRequestId,
    fingerprint,
    setFingerprint,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    setDatePreset,
    datePreset,
    resetFilters,
    selected,
    setSelected,
    selectedIds,
    setSelectedIds,
    debouncedQ,
    setDebouncedQ,
    url,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    exportUrl,
    markResolved,
    cleanupResolved,
    shareFilters,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
    markSelectedResolved,
    retryLog,
    liveTail,
    setLiveTail,
    grouped,
    setGrouped,
  };
}
