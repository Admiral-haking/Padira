'use client';
import {
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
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
import {
  AddCircleRounded,
  DeleteRounded,
  DownloadRounded,
  EditRounded,
  HistoryRounded,
  VisibilityRounded,
  WarningRounded,
} from '@mui/icons-material';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import useRequestCache from '@/hooks/use-request-cache';
import type { AuditAction, AuditLogItem, AuditSeverity } from './audit-logs-types';
import {
  actionMeta,
  severityMeta,
  dateRangeOptions,
  entityLabel,
  entityLabels,
  fetcher,
  formatDate,
  metaString,
  resolveDateRange,
} from './audit-logs-helpers';
import DetailDialog from './components/DetailDialog';
import { StatCard, TopActors, DailyActivity, AlertsPanel } from './components/AuditPanels';

export function useAuditLogsViewController() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [severity, setSeverity] = useState('');
  const [dateRange, setDateRange] = useState('7d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [actorPhone, setActorPhone] = useState('');
  const [actorRole, setActorRole] = useState('');
  const [ip, setIp] = useState('');
  const [requestId, setRequestId] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [method, setMethod] = useState('');
  const [suspiciousOnly, setSuspiciousOnly] = useState('');
  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const [liveTail, setLiveTail] = useState(false);
  const [savedPresets, setSavedPresets] = useState<Array<{ name: string; query: string }>>([]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem('admin.audit-logs.presets') ?? '[]');
      if (Array.isArray(parsed))
        setSavedPresets(parsed.filter((item) => item?.name && item?.query));
    } catch {
      setSavedPresets([]);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 400);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    setPage(1);
  }, [
    debouncedQ,
    action,
    entity,
    severity,
    dateRange,
    fromDate,
    toDate,
    actorPhone,
    actorRole,
    ip,
    routeFilter,
    method,
    suspiciousOnly,
  ]);

  const url = useMemo(() => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '25');
    if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
    if (action) params.set('action', action);
    if (entity) params.set('entity', entity);
    if (severity) params.set('severity', severity);
    if (actorPhone.trim()) params.set('actorPhone', actorPhone.trim());
    if (actorRole) params.set('actorRole', actorRole);
    if (ip.trim()) params.set('ip', ip.trim());
    if (requestId.trim()) params.set('requestId', requestId.trim());
    if (routeFilter.trim()) params.set('route', routeFilter.trim());
    if (method) params.set('method', method);
    if (suspiciousOnly) params.set('suspicious', 'true');
    if (dateRange === 'custom') {
      if (fromDate) params.set('from', new Date(`${fromDate}T00:00:00`).toISOString());
      if (toDate) params.set('to', new Date(`${toDate}T23:59:59`).toISOString());
    } else {
      const range = resolveDateRange(dateRange);
      if (range.from) params.set('from', range.from);
      if (range.to) params.set('to', range.to);
    }
    return `/api/admin/audit-logs?${params.toString()}`;
  }, [
    page,
    debouncedQ,
    action,
    entity,
    severity,
    actorPhone,
    actorRole,
    ip,
    requestId,
    routeFilter,
    method,
    suspiciousOnly,
    dateRange,
    fromDate,
    toDate,
  ]);

  const { data, error, isLoading } = useRequestCache(url, fetcher, {
    keepPreviousData: true,
    refreshInterval: liveTail ? 3_000 : 10_000,
  });

  const stats = data?.stats ?? {
    total: 0,
    create: 0,
    update: 0,
    delete: 0,
    suspicious: 0,
    critical: 0,
  };
  const exportUrl = `${url}&export=csv`;

  function resetFilters() {
    setPage(1);
    setQ('');
    setAction('');
    setEntity('');
    setSeverity('');
    setDateRange('7d');
    setFromDate('');
    setToDate('');
    setActorPhone('');
    setActorRole('');
    setIp('');
    setRequestId('');
    setRouteFilter('');
    setMethod('');
    setSuspiciousOnly('');
  }

  async function shareFilters() {
    const shareUrl = `${window.location.origin}/admin/audit-logs?${url.split('?')[1] ?? ''}`;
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
    window.localStorage.setItem('admin.audit-logs.presets', JSON.stringify(next));
    toast.success(`فیلتر «${name}» ذخیره شد.`);
  }

  function loadPreset(query: string) {
    const params = new URLSearchParams(query);
    setPage(Number(params.get('page') ?? 1) || 1);
    setQ(params.get('q') ?? '');
    setAction(params.get('action') ?? '');
    setEntity(params.get('entity') ?? '');
    setSeverity(params.get('severity') ?? '');
    setActorPhone(params.get('actorPhone') ?? '');
    setActorRole(params.get('actorRole') ?? '');
    setIp(params.get('ip') ?? '');
    setRequestId(params.get('requestId') ?? '');
    setRouteFilter(params.get('route') ?? '');
    setMethod(params.get('method') ?? '');
    setSuspiciousOnly(params.get('suspicious') ?? '');
    setDateRange('custom');
    setFromDate(params.get('from')?.slice(0, 10) ?? '');
    setToDate(params.get('to')?.slice(0, 10) ?? '');
  }

  function deletePreset(name: string) {
    const next = savedPresets.filter((item) => item.name !== name);
    setSavedPresets(next);
    window.localStorage.setItem('admin.audit-logs.presets', JSON.stringify(next));
  }

  return {
    page,
    setPage,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    action,
    setAction,
    entity,
    setEntity,
    severity,
    setSeverity,
    dateRange,
    setDateRange,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    actorPhone,
    setActorPhone,
    actorRole,
    setActorRole,
    ip,
    setIp,
    requestId,
    setRequestId,
    routeFilter,
    setRouteFilter,
    method,
    setMethod,
    suspiciousOnly,
    setSuspiciousOnly,
    selected,
    setSelected,
    url,
    data,
    error,
    isLoading,
    stats,
    exportUrl,
    resetFilters,
    shareFilters,
    liveTail,
    setLiveTail,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
  };
}
