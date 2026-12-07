'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { ReconcileRow, ReconcileSummary } from '../types';
import { api, CHUNK_SIZE } from '../utils';

export function useReconcileTabController() {
  const [rows, setRows] = useState<ReconcileRow[]>([]);
  const [summary, setSummary] = useState<ReconcileSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{
    running: boolean;
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [reasons, setReasons] = useState<{
    counts: Record<string, number>;
    samples: Record<string, string>;
  } | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    'problem' | 'missing' | 'mismatch' | 'ok' | 'all'
  >('problem');

  const runReconcile = useCallback(async () => {
    setLoading(true);
    try {
      const LIMIT = 2000;
      const rows: ReconcileRow[] = [];
      let summary: ReconcileSummary | null = null;
      for (let skip = 0; ; skip += LIMIT) {
        const res = await api<{ summary: ReconcileSummary; rows: ReconcileRow[] }>(
          `/api/holoo/products/reconcile?status=all&limit=${LIMIT}&skip=${skip}`,
        );
        rows.push(...(res.rows || []));
        summary = summary
          ? {
              total: summary.total + res.summary.total,
              missing: summary.missing + res.summary.missing,
              mismatch: summary.mismatch + res.summary.mismatch,
              ok: summary.ok + res.summary.ok,
              holooTotal: res.summary.holooTotal,
            }
          : res.summary;
        if ((res.rows || []).length < LIMIT) break;
      }
      setRows(rows);
      setSummary(summary);
      toast.success(
        `${(summary?.total || 0).toLocaleString('fa-IR')} کالا بررسی شد — ناموجود: ${(summary?.missing || 0).toLocaleString('fa-IR')}، ناهماهنگ: ${(summary?.mismatch || 0).toLocaleString('fa-IR')}`,
      );
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runReconcile();
  }, [runReconcile]);

  /** Push the given rows to Holoo in small sequential chunks with progress. */
  async function runChunked(targets: ReconcileRow[], label: string) {
    if (!targets.length) {
      toast.info('موردی برای این عملیات نیست.');
      return;
    }
    const items = targets.map((r) => ({
      ref: r.ref,
      barcode: r.barcode,
      name: r.name,
      sellprice: r.sitePrice, // already ریال
      // Inventory is intentionally not sent from site to Holoo.
      // Known ErpCode (mismatch rows) → server updates in 1 call, no GET.
      erpcode: r.erpcode ?? undefined,
    }));
    let done = 0;
    let succeeded = 0;
    let failed = 0;
    const reasonCount: Record<string, number> = {};
    const sampleDetail: Record<string, string> = {};
    setProgress({ running: true, done: 0, total: items.length, label });
    setReasons(null);
    try {
      for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        const chunk = items.slice(i, i + CHUNK_SIZE);
        try {
          const res = await api<{
            succeeded: number;
            failed: number;
            results?: { ok: boolean; reason?: string; detail?: string }[];
          }>('/api/holoo/products/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: chunk }),
          });
          succeeded += res.succeeded || 0;
          failed += res.failed || 0;
          for (const r of res.results || []) {
            if (!r.ok) {
              const key = r.reason || 'error';
              reasonCount[key] = (reasonCount[key] || 0) + 1;
              if (r.detail && !sampleDetail[key]) sampleDetail[key] = r.detail;
            }
          }
        } catch (e: any) {
          // Whole chunk failed (network / 504 / 500). Capture the message.
          failed += chunk.length;
          const key = e?.message?.includes('504') ? 'gateway_timeout_504' : 'request_failed';
          reasonCount[key] = (reasonCount[key] || 0) + chunk.length;
          if (e?.message && !sampleDetail[key]) sampleDetail[key] = String(e.message).slice(0, 160);
        }
        done += chunk.length;
        setProgress({ running: true, done, total: items.length, label });
      }
      setReasons(
        Object.keys(reasonCount).length ? { counts: reasonCount, samples: sampleDetail } : null,
      );
      if (failed > 0) {
        const top = Object.entries(reasonCount)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => `${k}: ${v.toLocaleString('fa-IR')}`)
          .join('، ');
        toast.warning(
          `${label}: ${succeeded.toLocaleString('fa-IR')} موفق، ${failed.toLocaleString('fa-IR')} خطا — ${top}`,
        );
      } else {
        toast.success(`${label}: ${succeeded.toLocaleString('fa-IR')} موفق`);
      }
      runReconcile();
    } finally {
      setProgress(null);
    }
  }

  async function runApply(
    targets: ReconcileRow[],
    action: 'fixTitles' | 'clampSiteStock' | 'clampAndPushStock',
    label: string,
  ) {
    if (!targets.length) {
      toast.info('موردی برای این عملیات نیست.');
      return;
    }
    let done = 0;
    let succeeded = 0;
    let failed = 0;
    let skipped = 0;
    const errors: string[] = [];
    setProgress({ running: true, done: 0, total: targets.length, label });
    setReasons(null);
    try {
      for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
        const chunk = targets.slice(i, i + CHUNK_SIZE);
        try {
          const res = await api<{
            succeeded: number;
            failed: number;
            skipped: number;
            errors?: string[];
          }>('/api/holoo/products/reconcile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, barcodes: chunk.map((r) => r.barcode) }),
          });
          succeeded += res.succeeded || 0;
          failed += res.failed || 0;
          skipped += res.skipped || 0;
          errors.push(...(res.errors || []));
        } catch (e: any) {
          failed += chunk.length;
          errors.push(String(e?.message || 'request_failed'));
        }
        done += chunk.length;
        setProgress({ running: true, done, total: targets.length, label });
      }
      if (errors.length) {
        setReasons({
          counts: { error: errors.length },
          samples: { error: errors[0] },
        });
      }
      if (failed) {
        toast.warning(
          `${label}: ${succeeded.toLocaleString('fa-IR')} موفق، ${failed.toLocaleString('fa-IR')} خطا، ${skipped.toLocaleString('fa-IR')} رد شد`,
        );
      } else {
        toast.success(
          `${label}: ${succeeded.toLocaleString('fa-IR')} اصلاح شد، ${skipped.toLocaleString('fa-IR')} بدون نیاز به تغییر بود`,
        );
      }
      runReconcile();
    } finally {
      setProgress(null);
    }
  }

  const missing = rows.filter((r) => r.status === 'missing');
  const mismatch = rows.filter((r) => r.status === 'mismatch');
  const titleMismatches = rows.filter(
    (r) => r.erpcode && r.holooName !== null && r.holooName !== r.name,
  );
  const filtered =
    statusFilter === 'all'
      ? rows
      : statusFilter === 'problem'
        ? rows.filter((r) => r.status !== 'ok')
        : rows.filter((r) => r.status === statusFilter);
  const CAP = 1000;
  const shown = filtered.slice(0, CAP);
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return {
    rows,
    setRows,
    summary,
    setSummary,
    loading,
    setLoading,
    progress,
    setProgress,
    reasons,
    setReasons,
    statusFilter,
    setStatusFilter,
    runReconcile,
    runChunked,
    runApply,
    missing,
    mismatch,
    titleMismatches,
    filtered,
    CAP,
    shown,
    pct,
  };
}
