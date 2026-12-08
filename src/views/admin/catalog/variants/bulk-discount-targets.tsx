'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { PRICEABLE_SITES } from '@/catalog/site-labels';

type BulkDiscountTargetsProps = {
  targets: string[];
  siteTargets: string[];
  disabled?: boolean;
  onToggleTarget: (target: string, checked: boolean) => void;
  onToggleSite: (site: string) => void;
};

/** The Padira discount editor intentionally exposes the site ledger only. */
export function BulkDiscountTargets({
  targets,
  siteTargets,
  disabled = false,
  onToggleTarget,
  onToggleSite,
}: BulkDiscountTargetsProps) {
  const siteTargetSelected = targets.includes('site');

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <div>
        <p className="text-sm font-semibold">مقصد تخفیف</p>
        <p className="mt-1 text-xs text-muted-foreground">
          تخفیف فقط روی قیمت سایت پادیرا ثبت می‌شود.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={siteTargetSelected}
            onChange={(event) => onToggleTarget('site', event.target.checked)}
            disabled={disabled}
            aria-label="اعمال تخفیف روی سایت"
          />
          سایت
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">فروشگاه‌های سایت</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PRICEABLE_SITES.map(({ key, label }) => {
            const id = `bulk-discount-site-${key}`;
            return (
              <div
                key={key}
                className="flex items-center gap-2 rounded-md border bg-background p-2"
              >
                <Checkbox
                  id={id}
                  checked={siteTargets.includes(key)}
                  onChange={() => onToggleSite(key)}
                  disabled={disabled}
                />
                <Label htmlFor={id}>{label}</Label>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
