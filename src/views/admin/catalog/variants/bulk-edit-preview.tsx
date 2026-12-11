'use client';

import { faNumber } from '@/components/admin/admin-tokens';
import { Badge } from '@/components/ui/badge';

export type BulkEditPreviewRow = {
  id: string;
  title?: string;
  status: string;
  reason?: string;
  before: any;
  after: any;
};

export function BulkEditPreview({ rows }: { rows: BulkEditPreviewRow[] }) {
  if (!rows.length) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="bg-muted px-3 py-2">
        <h3 className="text-sm font-bold">پیش‌نمایش واقعی اعمال</h3>
        <p className="text-xs text-muted-foreground">
          عددهای زیر قبل از ثبت در سایت پادیرا محاسبه و کنترل شده‌اند.
        </p>
      </div>
      <div className="divide-y divide-border">
        {rows.slice(0, 20).map((row) => {
          const before = row.before ?? {};
          const after = row.after ?? {};
          const discount = after.discount;
          return (
            <div
              key={row.id}
              className={`px-3 py-2 ${row.status === 'ready' ? 'bg-emerald-500/5' : 'bg-destructive/5'}`}
            >
              <p className="truncate text-sm font-bold">{row.title || row.id}</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {after.price !== undefined ? (
                  <span className="text-xs">
                    قیمت: {faNumber(before.price)} ← {faNumber(after.price)}
                  </span>
                ) : null}
                {discount ? (
                  <span className="text-xs text-secondary">
                    {Array.isArray(after.sitePrices) && after.sitePrices.length > 0
                      ? after.sitePrices
                          .map(
                            (site: {
                              site?: string;
                              finalPrice?: number;
                              discountAmount?: number;
                            }) =>
                              `${site.site ?? 'سایت'}: نهایی ${faNumber(site.finalPrice ?? 0)}، تخفیف ${faNumber(site.discountAmount ?? 0)}`,
                          )
                          .join(' | ')
                      : `تخفیف نهایی: ${faNumber(discount.finalPrice)} ${discount.percent ? `(${faNumber(discount.percent)}٪)` : ''}`}
                  </span>
                ) : null}
                <Badge
                  variant="outline"
                  className={
                    row.status === 'ready'
                      ? 'border-emerald-500/30 text-emerald-700'
                      : 'border-destructive/30 text-destructive'
                  }
                >
                  {row.status === 'ready' ? 'آماده' : row.reason || 'رد شد'}
                </Badge>
              </div>
            </div>
          );
        })}
      </div>
      {rows.length > 20 ? (
        <p className="block p-2 text-xs text-muted-foreground">
          ۲۰ مورد اول نمایش داده شد؛ اعمال روی همهٔ {faNumber(rows.length)} مورد انجام می‌شود.
        </p>
      ) : null}
    </div>
  );
}
