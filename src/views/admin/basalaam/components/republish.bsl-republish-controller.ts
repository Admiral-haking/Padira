'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Get, POST } from '@/services/http/client';

export type RepublishPlanItem = {
  bslProductId: number;
  bslVariantId: number | null;
  barcode: string;
  displayName: string;
  currentPrice: number;
  newPrice: number;
  currentStock: number;
  newStock: number;
};

export type RepublishPreview = {
  considered: number;
  republished: number;
  pricesSynced: number;
  stockSynced: number;
  errors: { bslProductId: number; barcode: string; reason: string }[];
  plan: RepublishPlanItem[];
};

export type RepublishJob = {
  id: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  startedAt: string | null;
  finishedAt: string | null;
  result: {
    considered?: number;
    processed?: number;
    republished?: number;
    pricesSynced?: number;
    stockSynced?: number;
    errorCount?: number;
    errors?: { bslProductId: number; barcode: string; reason: string }[];
  } | null;
  createdAt: string;
  updatedAt: string;
};

const ACTIVE = new Set(['queued', 'running']);

export function useBslRepublishController({ vendorId }: { vendorId: string }) {
  const [preview, setPreview] = useState<RepublishPreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [queueing, setQueueing] = useState(false);
  const [job, setJob] = useState<RepublishJob | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadJob = useCallback(async () => {
    try {
      const res = await Get<{ job: RepublishJob | null }>(
        `/api/basalaam/republish?vendorId=${encodeURIComponent(vendorId)}`,
      );
      setJob(res?.job ?? null);
      return res?.job ?? null;
    } catch {
      return null;
    }
  }, [vendorId]);

  // Initial load (so a job started earlier is still visible after a refresh) and
  // polling while a job is active.
  useEffect(() => {
    loadJob();
    pollRef.current = setInterval(async () => {
      const j = await loadJob();
      if (!j || !ACTIVE.has(j.status)) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }, 4000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
    };
  }, [vendorId]);

  function ensurePolling() {
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      const j = await loadJob();
      if (!j || !ACTIVE.has(j.status)) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }, 4000);
  }

  function runPreview() {
    setPreviewBusy(true);
    setPreview(null);
    const toastId = toast.loading('در حال محاسبهٔ پیش‌نمایش…');
    POST(`/api/basalaam/republish`, { vendorId, dryRun: true })
      .then((res: any) => {
        setPreview(res?.result ?? res);
        toast.success(`پیش‌نمایش آماده شد: ${res?.result?.pricesSynced ?? 0} تغییر قیمت`);
      })
      .catch((e) => toast.error(e?.message || 'خطا در محاسبهٔ پیش‌نمایش'))
      .finally(() => {
        setPreviewBusy(false);
        toast.dismiss(toastId);
      });
  }

  function enqueue() {
    setQueueing(true);
    POST(`/api/basalaam/republish`, { vendorId })
      .then((res: any) => {
        setJob(res?.job ?? null);
        setPreview(null);
        ensurePolling();
        toast.success(
          res?.existing ? 'این عملیات از قبل در صف است' : 'به صف اضافه شد و در حال اجراست',
        );
      })
      .catch((e) => toast.error(e?.message || 'خطا در افزودن به صف'))
      .finally(() => setQueueing(false));
  }

  const isActive = job ? ACTIVE.has(job.status) : false;

  return {
    vendorId,
    preview,
    previewBusy,
    queueing,
    job,
    isActive,
    runPreview,
    enqueue,
    clearPreview: () => setPreview(null),
    refreshJob: loadJob,
  };
}
