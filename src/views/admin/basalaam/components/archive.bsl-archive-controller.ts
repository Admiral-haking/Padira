'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Get, POST } from '@/services/http/client';

export type BasalamArchivePreview = {
  dryRun: boolean;
  considered: number;
  processed: number;
  archived: number;
  errors: Array<{ bslProductId: number; barcode: string; reason: string }>;
  plan: Array<{
    bslProductId: number;
    displayName: string;
    barcode: string;
    variantCount: number;
  }>;
};

export type BasalamArchiveJob = {
  _id?: string;
  id?: string;
  type?: string;
  status: 'queued' | 'running' | 'succeeded' | 'partial' | 'pending_reconciliation' | 'failed';
  attempts?: number;
  lastError?: string | null;
  result?: {
    considered?: number;
    processed?: number;
    archived?: number;
    errors?: Array<{ bslProductId: number; barcode: string; reason: string }>;
  } | null;
  createdAt?: string;
  updatedAt?: string;
};

const ACTIVE = new Set(['queued', 'running']);

export function useBslArchiveController({ vendorId }: { vendorId: string }) {
  const [preview, setPreview] = useState<BasalamArchivePreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [queueing, setQueueing] = useState(false);
  const [job, setJob] = useState<BasalamArchiveJob | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  const loadJob = useCallback(async () => {
    try {
      const response = await Get<{ job: BasalamArchiveJob | null }>(
        `/api/basalaam/archive?vendorId=${encodeURIComponent(vendorId)}`,
      );
      const next = response?.job ?? null;
      setJob(next);
      if (!next || !ACTIVE.has(next.status)) stopPolling();
      return next;
    } catch {
      return null;
    }
  }, [stopPolling, vendorId]);

  const ensurePolling = useCallback(() => {
    if (pollRef.current) return;
    pollRef.current = setInterval(() => void loadJob(), 3_000);
  }, [loadJob]);

  useEffect(() => {
    void loadJob();
    return stopPolling;
  }, [loadJob, stopPolling]);

  const runPreview = useCallback(
    async (productIds: number[]) => {
      if (!productIds.length || previewBusy || queueing) return null;
      setPreviewBusy(true);
      setPreview(null);
      const toastId = toast.loading('در حال آماده‌سازی پیش‌نمایش بایگانی…');
      try {
        const response = await POST('/api/basalaam/archive', {
          vendorId,
          productIds,
          dryRun: true,
        });
        const next = (response?.result ?? response) as BasalamArchivePreview;
        setPreview(next);
        toast.success(`پیش‌نمایش آماده شد: ${next.considered ?? 0} محصول`);
        return next;
      } catch (error: any) {
        toast.error(error?.message || 'خطا در تهیهٔ پیش‌نمایش بایگانی');
        return null;
      } finally {
        setPreviewBusy(false);
        toast.dismiss(toastId);
      }
    },
    [previewBusy, queueing, vendorId],
  );

  const enqueue = useCallback(
    async (productIds: number[]) => {
      if (!productIds.length || queueing || previewBusy) return null;
      setQueueing(true);
      try {
        const response = await POST('/api/basalaam/archive', { vendorId, productIds });
        setJob(response?.job ?? null);
        setPreview(null);
        ensurePolling();
        toast.success(
          response?.existing ? 'این عملیات از قبل در صف است' : 'بایگانی به صف اضافه شد',
        );
        return response;
      } catch (error: any) {
        toast.error(error?.message || 'خطا در افزودن بایگانی به صف');
        return null;
      } finally {
        setQueueing(false);
      }
    },
    [ensurePolling, previewBusy, queueing, vendorId],
  );

  return {
    preview,
    previewBusy,
    queueing,
    job,
    isActive: Boolean(job && ACTIVE.has(job.status)),
    runPreview,
    enqueue,
    refreshJob: loadJob,
    clearPreview: () => setPreview(null),
  };
}

export type BslArchiveController = ReturnType<typeof useBslArchiveController>;
