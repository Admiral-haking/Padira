import { Store, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { SalesReportResponse } from '../sales-report.types';
import { formatNumber, formatToman } from '../sales-report.utils';

export default function PlatformSummaryGrid({
  rows,
}: {
  rows: SalesReportResponse['platformSummary'];
}) {
  return (
    <Card className="gap-4 border p-4 shadow-none">
      <div className="flex items-center gap-2">
        <Store aria-hidden="true" className="size-4 text-primary" />
        <h2 className="text-sm font-black">تفکیک فروش بر اساس پلتفرم و غرفه</h2>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.length ? (
          rows.map((row) => (
            <div
              key={`${row.platform}:${row.vendorId}`}
              className="rounded-md border bg-muted/40 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-black">{row.platformLabel}</p>
                <TrendingUp aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
              </div>
              <p className="truncate text-xs text-muted-foreground">{row.vendorLabel}</p>
              <p className="mt-2 text-sm font-black">{formatToman(row.revenue)}</p>
              <p className="text-xs text-muted-foreground">
                {formatNumber(row.units)} فروش | {formatNumber(row.orders)} سفارش
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            در این بازه فروشی برای پلتفرم‌ها ثبت نشده است.
          </p>
        )}
      </div>
    </Card>
  );
}
