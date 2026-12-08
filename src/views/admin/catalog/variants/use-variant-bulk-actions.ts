'use client';

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';
import { Get, PATCH, POST } from '@/services/http/client';
import { fetchFilteredVariantIds } from './variants-bulk-api';
import {
  chunkVariantIds,
  executeVariantResyncBatches,
  type VariantResyncBatchResponse,
} from './variants-bulk-operations';
import type { VariantResponse } from './type';
import type { WithPage } from './variants-types';
import type { VariantResyncReportItem } from './variant-bulk.types';

type BulkActionsOptions = {
  q: string;
  committedFilters: string;
  sync: boolean;
  selectedIds: Set<string>;
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>;
  displayData: VariantResponse[];
  setVariants: Dispatch<SetStateAction<WithPage<VariantResponse>>>;
  setBulkBusy: (busy: boolean) => void;
  setBulkConfirm: (value: { active: boolean } | null) => void;
  setResyncReport: Dispatch<SetStateAction<VariantResyncReportItem[] | null>>;
  handleLoadInventory: () => void;
};

export function useVariantBulkActions({
  q,
  committedFilters,
  sync,
  selectedIds,
  setSelectedIds,
  displayData,
  setVariants,
  setBulkBusy,
  setBulkConfirm,
  setResyncReport,
  handleLoadInventory,
}: BulkActionsOptions) {
  const selectAllFiltered = useCallback(async () => {
    setBulkBusy(true);
    try {
      const ids = await fetchFilteredVariantIds(q, committedFilters);
      setSelectedIds((previous) => new Set([...previous, ...ids]));
      toast.success(`${ids.length.toLocaleString('fa-IR')} واریانت انتخاب شد`);
    } catch {
      toast.error('انتخاب نتایج فیلترشده ناموفق بود');
    } finally {
      setBulkBusy(false);
    }
  }, [committedFilters, q, setBulkBusy, setSelectedIds]);

  const applyBulkActive = useCallback(
    async (active: boolean) => {
      const ids = [...selectedIds];
      if (!ids.length) return;
      setBulkBusy(true);
      const toastId = toast.loading(
        `در حال ${active ? 'فعال‌سازی' : 'غیرفعال‌سازی'} ${ids.length.toLocaleString('fa-IR')} واریانت...`,
      );
      try {
        const response = await PATCH(`/api/admin/catalog/variants/bulk`, { ids, active, sync });
        const result = response as {
          succeeded?: number;
          partial?: number;
          failed?: { id: string }[];
        };
        const succeeded = result.succeeded ?? 0;
        const partial = result.partial ?? 0;
        const failed = result.failed?.length ?? 0;
        const selected = new Set(ids);
        setVariants((previous) => ({
          ...previous,
          data: previous.data.map((variant) =>
            selected.has(variant._id) ? { ...variant, active } : variant,
          ),
        }));
        if (failed) {
          toast.warning(
            `${succeeded.toLocaleString('fa-IR')} کامل، ${partial.toLocaleString('fa-IR')} ناقص، ${failed.toLocaleString('fa-IR')} ناموفق`,
          );
        } else {
          toast.success(
            `${succeeded.toLocaleString('fa-IR')} واریانت ${active ? 'فعال' : 'غیرفعال'} شد`,
          );
        }
        setSelectedIds(new Set());
      } catch {
        toast.error('خطا در اعمال گروهی');
      } finally {
        setBulkBusy(false);
        setBulkConfirm(null);
        toast.dismiss(toastId);
      }
    },
    [selectedIds, setBulkBusy, setBulkConfirm, setSelectedIds, setVariants, sync],
  );

  const resyncSelectedVariants = useCallback(
    async (requestedIds?: string[]): Promise<boolean> => {
      if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
        toast.warning(padiraCatalogSyncMessage());
        return false;
      }
      const ids = requestedIds ?? [...selectedIds];
      if (!ids.length) return false;
      setBulkBusy(true);
      const toastId = toast.loading(
        `در حال ارسال مجدد موجودی ${ids.length.toLocaleString('fa-IR')} واریانت...`,
      );
      try {
        const result = await executeVariantResyncBatches(
          ids,
          async (batch) =>
            (await POST('/api/admin/catalog/variants/resync', {
              ids: batch,
            })) as VariantResyncBatchResponse,
        );
        const isPending = (item: (typeof result.results)[number]) =>
          item.ok &&
          (item.queued === true || item.status === 'queued' || item.status === 'accepted');
        setResyncReport(
          result.results.map((item) => ({
            id: item.id,
            title: displayData.find((variant) => variant._id === item.id)?.displayName ?? item.id,
            ok: item.ok,
            pending: isPending(item),
            jobId: item.jobId,
            error: item.error,
            status: isPending(item) ? 'queued' : item.ok ? 'succeeded' : 'failed',
          })),
        );
        const jobIds = result.results
          .filter((item) => item.ok && item.jobId)
          .map((item) => item.jobId as string);
        if (jobIds.length && typeof window !== 'undefined') {
          const poll = async (attempt = 0): Promise<void> => {
            if (attempt >= 360) {
              setResyncReport(
                (current) =>
                  current?.map((item) =>
                    item.jobId && jobIds.includes(item.jobId) && item.pending
                      ? {
                          ...item,
                          status: 'pending_reconciliation',
                          pending: true,
                          error: 'زمان بررسی نتیجه طولانی شد؛ از دکمهٔ بررسی مجدد استفاده کنید.',
                        }
                      : item,
                  ) ?? null,
              );
              return;
            }
            try {
              const statuses = await Promise.all(
                chunkVariantIds(jobIds, 100).map(
                  async (batch) =>
                    (await Get<{ jobs?: Array<Record<string, any>> }>(
                      `/api/admin/catalog/variants/resync/status?jobIds=${encodeURIComponent(batch.join(','))}`,
                    )) as { jobs?: Array<Record<string, any>> },
                ),
              );
              const byId = new Map(
                statuses
                  .flatMap((status) => status.jobs ?? [])
                  .map((job) => [String(job.jobId), job]),
              );
              let active = false;
              setResyncReport(
                (current) =>
                  current?.map((item) => {
                    const job = item.jobId ? byId.get(item.jobId) : undefined;
                    if (!job) return item;
                    const terminal = [
                      'succeeded',
                      'partial',
                      'failed',
                      'pending_reconciliation',
                      'blocked',
                      'cancelled',
                    ].includes(String(job.status));
                    active ||= !terminal;
                    return {
                      ...item,
                      status: String(job.status ?? item.status ?? 'unknown'),
                      pending: !terminal,
                      ok: job.status === 'succeeded',
                      attempts: Number(job.attempts ?? 0),
                      progress: job.progress,
                      updatedAt: job.updatedAt,
                      targets: (() => {
                        const result = job.result?.summary ?? job.result;
                        const rows = Array.isArray(result?.targetResults)
                          ? result.targetResults
                          : [];
                        return rows.map((target: Record<string, unknown>) => ({
                          service: String(target.service ?? 'unknown'),
                          vendorId: String(target.vendorId ?? 'unknown'),
                          barcode: String(target.barcode ?? 'unknown'),
                          status: String(target.status ?? 'unknown'),
                          attempts: Number(target.attempts ?? 0),
                          ...(target.expectedStock === undefined
                            ? {}
                            : { expectedStock: Number(target.expectedStock) }),
                          ...(target.observedStock === undefined
                            ? {}
                            : { observedStock: Number(target.observedStock) }),
                          ...(target.error ? { error: String(target.error) } : {}),
                        }));
                      })(),
                      error:
                        job.lastError ??
                        (job.status === 'pending_reconciliation'
                          ? 'نتیجهٔ مقصد هنوز قطعی نیست.'
                          : item.error),
                    };
                  }) ?? null,
              );
              if (active) {
                window.setTimeout(() => void poll(attempt + 1), 1000);
                return;
              }
              handleLoadInventory();
            } catch {
              window.setTimeout(() => void poll(attempt + 1), 1000);
            }
          };
          window.setTimeout(() => void poll(), 1000);
        }
        const failed = result.results.filter((item) => !item.ok).length;
        const pending = result.results.filter(isPending).length;
        if (pending)
          toast.info(`${pending} واریانت در صف ارسال است؛ تأیید پلتفرم هنوز دریافت نشده است.`);
        if (failed) toast.warning(`${failed} مورد ناموفق بود.`);
        else if (!pending)
          toast.success(`${result.succeeded.toLocaleString('fa-IR')} واریانت با موفقیت ارسال شد.`);
        setSelectedIds(
          (previous) =>
            new Set(
              [...previous].filter(
                (id) => !result.results.some((item) => item.id === id && item.ok),
              ),
            ),
        );
        handleLoadInventory();
        return failed === 0 && result.results.length === ids.length;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'ارسال گروهی موجودی ناموفق بود');
        return false;
      } finally {
        setBulkBusy(false);
        toast.dismiss(toastId);
      }
    },
    [displayData, handleLoadInventory, selectedIds, setBulkBusy, setResyncReport, setSelectedIds],
  );

  return { selectAllFiltered, applyBulkActive, resyncSelectedVariants };
}
