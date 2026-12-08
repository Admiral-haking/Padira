'use client';

import { Store } from 'lucide-react';

import { Checkbox } from '@/components/ui/checkbox';

type BulkPlatformTargetCardsProps = {
  targets: string[];
  busy: boolean;
  onToggle: (target: string, checked: boolean) => void;
};

export function BulkPlatformTargetCards({ targets, busy, onToggle }: BulkPlatformTargetCardsProps) {
  const selected = targets.includes('site');
  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
      <label
        className={`flex items-start gap-3 ${busy ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
      >
        <Checkbox
          checked={selected}
          disabled={busy}
          onChange={(event) => onToggle('site', event.target.checked)}
          aria-label="اعمال ویرایش روی سایت"
        />
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Store className="size-4" aria-hidden="true" />
            سایت پادیرا
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            قیمت، تخفیف، موجودی و وضعیت فروشگاه
          </span>
        </span>
      </label>
    </div>
  );
}
