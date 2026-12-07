import axios from 'axios';
import { useState } from 'react';
import { toast } from 'sonner';

type VariantActivationItem = { id?: number; product_variant_id?: number; active?: boolean };

export function useVariantBulkActivation(input: {
  vendorId: string;
  items: VariantActivationItem[];
  selectedVariants: Set<number>;
  onPatched: (id: number, active: boolean) => void;
}) {
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  async function bulkSetActivation(target: boolean) {
    const todo = input.items
      .map((item) => ({
        id: Number(item.product_variant_id || item.id),
        active: item.active !== false,
      }))
      .filter(
        (item) =>
          Number.isFinite(item.id) &&
          item.id > 0 &&
          input.selectedVariants.has(item.id) &&
          item.active !== target,
      );

    if (!todo.length) {
      toast.info(
        target
          ? 'واریانت انتخاب‌شده‌ای برای فعال‌سازی نیست (یا همه فعال‌اند).'
          : 'واریانت انتخاب‌شده‌ای برای غیرفعال‌سازی نیست (یا همه غیرفعال‌اند).',
      );
      return;
    }

    setBulkBusy(true);
    setBulkProgress({ done: 0, total: todo.length });
    let ok = 0;
    let done = 0;
    const failed: string[] = [];
    const queue = [...todo];

    async function worker() {
      while (queue.length) {
        const item = queue.shift();
        if (!item) return;
        try {
          await axios.patch('/api/digikala/activation', {
            vendorId: input.vendorId,
            dgkVariantId: item.id,
            activation: target,
          });
          input.onPatched(item.id, target);
          ok += 1;
        } catch (error: any) {
          failed.push(
            String(error?.response?.data?.error || error?.message || 'خطای نامشخص در تغییر وضعیت'),
          );
        } finally {
          done += 1;
          setBulkProgress({ done, total: todo.length });
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(5, queue.length) }, worker));
    setBulkBusy(false);
    setBulkProgress(null);
    const verb = target ? 'فعال' : 'غیرفعال';
    if (failed.length) {
      toast.error(
        `${ok.toLocaleString('fa-IR')} واریانت ${verb} شد. ${failed.length.toLocaleString('fa-IR')} واریانت انجام نشد — ${Array.from(new Set(failed)).slice(0, 3).join(' — ')}`,
      );
    } else {
      toast.success(`${ok.toLocaleString('fa-IR')} واریانت با موفقیت ${verb} شد.`);
    }
  }

  return { bulkBusy, bulkProgress, bulkSetActivation };
}
