'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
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
import { CheckCircleRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { StoreInvoice, StoreInvoiceSummary, StoreInvoiceType } from '../types';
import { api, tomanAmount, faDate } from '../utils';
import { SearchBar } from '../components';
import { InvoiceDetailDialog, SyncInvoicePanel } from './StoreInvoicesTab';

export function useStoreInvoicesTabController() {
  const [rows, setRows] = useState<StoreInvoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'synced' | 'pending'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | StoreInvoiceType>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pager, setPager] = useState<{ total: number; totalPages: number }>({
    total: 0,
    totalPages: 1,
  });
  const [syncedTotal, setSyncedTotal] = useState(0);
  const [summary, setSummary] = useState<StoreInvoiceSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkJob, setBulkJob] = useState<any | null>(null);
  const [syncAllBusy, setSyncAllBusy] = useState(false);
  const [detail, setDetail] = useState<StoreInvoice | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        size: '30',
        filter,
        type: typeFilter,
      });
      if (q.trim()) params.set('q', q.trim());
      const res = await api<{
        items: StoreInvoice[];
        syncedTotal: number;
        summary?: StoreInvoiceSummary;
        pager: { total: number; totalPages: number };
      }>(`/api/holoo/synced-invoices?${params.toString()}`);
      setRows(res.items || []);
      setPager(res.pager || { total: 0, totalPages: 1 });
      setSyncedTotal(res.syncedTotal || 0);
      setSummary(res.summary ?? null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, filter, typeFilter, q]);

  useEffect(() => {
    load();
  }, [page, filter, typeFilter]);

  async function bulkSync() {
    setBulkBusy(true);
    try {
      const res = await api<{ queued: boolean; existing?: boolean; job: { _id: string } }>(
        '/api/holoo/sync-invoice/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: 'asc' }),
        },
      );
      setBulkJob(res.job);
      toast.info(
        res.existing
          ? 'ارسال گروهی قبلی هنوز در حال پردازش است.'
          : 'فاکتورها وارد صف ارسال هلو شدند.',
      );
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBulkBusy(false);
    }
  }

  useEffect(() => {
    if (!bulkJob?._id) return;
    let stopped = false;
    const poll = async () => {
      try {
        const res = await api<{ job: any }>(
          `/api/holoo/sync-invoice/bulk/${encodeURIComponent(bulkJob._id)}`,
        );
        if (stopped) return;
        setBulkJob(res.job);
        if (['succeeded', 'failed', 'cancelled'].includes(res.job.status)) {
          await load();
          setBulkBusy(false);
          if (res.job.status === 'succeeded') toast.success('ارسال گروهی فاکتورها به هلو تمام شد.');
          else toast.warning('ارسال گروهی پایان یافت؛ جزئیات هر فاکتور در جدول ثبت شده است.');
        }
      } catch (e: any) {
        if (!stopped) toast.error(`وضعیت ارسال هلو خوانده نشد: ${e.message}`);
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1500);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [bulkJob?._id]);

  async function syncAllEligible() {
    setSyncAllBusy(true);
    try {
      const res = await api<{ queued: boolean; existing?: boolean; job: { _id: string } }>(
        '/api/holoo/sync-invoice/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: 'asc' }),
        },
      );
      setBulkJob(res.job);
      toast.info(
        res.existing
          ? 'ارسال گروهی قبلی در حال اجراست.'
          : 'همه موارد قابل ثبت در صف هلو قرار گرفتند.',
      );
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSyncAllBusy(false);
    }
  }

  async function syncOne(inv: StoreInvoice) {
    // Route to the right Holoo sync endpoint based on the row type.
    const route =
      inv.type === 'marketplace'
        ? { url: '/api/holoo/sync-tracker', body: { trackerId: inv.id } }
        : inv.type === 'marketplace-return'
          ? { url: '/api/holoo/sync-tracker-return', body: { trackerId: inv.id } }
          : inv.type === 'return'
            ? { url: '/api/holoo/sync-return', body: { invoiceId: inv.id } }
            : { url: '/api/holoo/sync-invoice', body: { invoiceId: inv.id } };
    setBusyId(inv.id);
    try {
      const res = await api<{ ok: boolean; erpcode?: string; skipped?: string; detail?: unknown }>(
        route.url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(route.body),
        },
      );
      if (res.ok) {
        toast.success(`${inv.number} در هلو ثبت شد (ErpCode: ${res.erpcode})`);
        load();
      } else {
        const reasons: Record<string, string> = {
          not_paid: 'فاکتور پرداخت‌نشده است',
          not_canceled_or_refunded: 'فاکتور برگشتی/لغوشده نیست',
          unsupported_service: 'این سرویس پشتیبانی نمی‌شود',
          no_valid_items: 'قلم معتبری برای ثبت نیست',
          not_found: 'مورد یافت نشد',
          not_configured: 'هلو تنظیم نشده',
          missing_products: `کالاهای بدون نگاشت در هلو: ${Array.isArray(res.detail) ? res.detail.join('، ') : ''}`,
          error: 'خطا در ثبت',
        };
        toast.warning(`ثبت نشد: ${reasons[res.skipped || ''] || res.skipped}`);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function resetSyncFailure(inv: StoreInvoice) {
    if (!inv.markerKey || !inv.lastError) return;
    setBusyId(`reset:${inv.id}`);
    try {
      await api<{ ok: boolean; markerKey: string }>('/api/holoo/reset-sync-failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markerKey: inv.markerKey }),
      });
      toast.success('خطای این سند پاک شد و دوباره وارد صف بررسی هلو می‌شود.');
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return {
    rows,
    setRows,
    loading,
    setLoading,
    filter,
    setFilter,
    typeFilter,
    setTypeFilter,
    q,
    setQ,
    page,
    setPage,
    pager,
    setPager,
    syncedTotal,
    setSyncedTotal,
    summary,
    setSummary,
    busyId,
    setBusyId,
    bulkBusy,
    setBulkBusy,
    bulkJob,
    setBulkJob,
    syncAllBusy,
    setSyncAllBusy,
    detail,
    setDetail,
    load,
    bulkSync,
    syncAllEligible,
    syncOne,
    resetSyncFailure,
  };
}
