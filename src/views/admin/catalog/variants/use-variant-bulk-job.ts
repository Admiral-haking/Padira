import { useCallback } from 'react';
import { Get, POST } from '@/services/http/client';
import { toast } from 'sonner';

type BulkJob = {
  id: string;
  status: string;
  progress?: { total?: number; completed?: number; succeeded?: number; failed?: number };
};
type BulkReport = {
  succeeded: number;
  partial: number;
  failed: Array<{ id: string; error?: string }>;
};

type Options = {
  bulkJob: BulkJob | null;
  bulkOperationId: string | null;
  setBulkJob: (job: BulkJob | null) => void;
  setBulkBusy: (busy: boolean) => void;
  setBulkOperationId: (id: string | null) => void;
  setBulkApplyReport: (report: BulkReport) => void;
  handleLoadInventory: () => void | Promise<unknown>;
};

export function useVariantBulkJob({
  bulkJob,
  bulkOperationId,
  setBulkJob,
  setBulkBusy,
  setBulkOperationId,
  setBulkApplyReport,
  handleLoadInventory,
}: Options) {
  const watchBulkJob = useCallback(
    async (id: string) => {
      let transientFailures = 0;
      for (let attempt = 0; attempt < 120; attempt += 1) {
        try {
          const response = (await Get(
            `/api/admin/catalog/variants/bulk/job/${encodeURIComponent(id)}`,
          )) as any;
          const job = response?.job;
          transientFailures = 0;
          const status = String(job?.status ?? 'queued');
          setBulkJob({ id, status, progress: job?.progress });
          if (['succeeded', 'failed', 'cancelled'].includes(status)) {
            const result = job?.result;
            const failed = Array.isArray(result?.failed)
              ? result.failed.map((item: any) => ({
                  id: String(item?.id ?? 'unknown'),
                  error: String(item?.error ?? 'خطای نامشخص'),
                }))
              : [];
            const succeeded = Number(result?.succeeded ?? job?.progress?.succeeded ?? 0);
            const total = Number(result?.total ?? job?.progress?.total ?? 0);
            setBulkApplyReport({
              succeeded: Number.isFinite(succeeded) ? succeeded : 0,
              partial: 0,
              failed,
            });
            await handleLoadInventory();
            if (failed.length)
              toast.warning(
                `${succeeded.toLocaleString('fa-IR')} مورد کامل شد، ${failed.length.toLocaleString('fa-IR')} مورد ناموفق ماند`,
              );
            else if (total > 0)
              toast.success(
                `${succeeded.toLocaleString('fa-IR')} واریانت در صف با موفقیت انجام شد`,
              );
            return;
          }
        } catch (error) {
          transientFailures += 1;
          if (transientFailures >= 3) {
            setBulkApplyReport({
              succeeded: 0,
              partial: 0,
              failed: [
                {
                  id,
                  error: error instanceof Error ? error.message : 'خواندن وضعیت عملیات ناموفق بود',
                },
              ],
            });
            toast.error('خواندن وضعیت عملیات گروهی سه بار ناموفق بود؛ نتیجهٔ قطعی در دسترس نیست.');
            return;
          }
        }
        if (attempt + 1 < 120) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
      setBulkApplyReport({
        succeeded: 0,
        partial: 0,
        failed: [{ id, error: 'زمان انتظار برای پایان عملیات صف به پایان رسید' }],
      });
      toast.warning('عملیات هنوز نتیجهٔ قطعی ندارد؛ وضعیت آن در صف باقی مانده است.');
    },
    [handleLoadInventory, setBulkApplyReport, setBulkJob],
  );

  const rollbackBulkOperation = useCallback(async () => {
    if (!bulkOperationId) return;
    setBulkBusy(true);
    try {
      await POST('/api/admin/catalog/variants/bulk/rollback', { operationId: bulkOperationId });
      toast.success('آخرین عملیات گروهی rollback شد');
      await handleLoadInventory();
      setBulkOperationId(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'rollback ناموفق بود');
    } finally {
      setBulkBusy(false);
    }
  }, [bulkOperationId, handleLoadInventory, setBulkBusy, setBulkOperationId]);

  const retryFailedBulkJob = useCallback(async () => {
    if (!bulkJob) return;
    setBulkBusy(true);
    try {
      const result = (await POST(
        `/api/admin/catalog/variants/bulk/job/${encodeURIComponent(bulkJob.id)}`,
        { action: 'retry-failed' },
      )) as any;
      toast.success('موارد ناموفق دوباره در صف قرار گرفتند');
      void watchBulkJob(String(result?.job?._id ?? ''));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'retry موارد ناموفق ناموفق بود');
    } finally {
      setBulkBusy(false);
    }
  }, [bulkJob, setBulkBusy, watchBulkJob]);

  return { watchBulkJob, rollbackBulkOperation, retryFailedBulkJob };
}
