'use client';

import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { AccentKey } from '../dashboard-helpers';
import {
  dashboardAccentColor,
  faNumber,
  faPercent,
  faToman,
  readoutSx,
} from '../dashboard-tokens';
import BarMeter from './BarMeter';

/** Shape the controller's `fulfillmentStats` memo produces. */
type FulfillmentStat = {
  id: string;
  title: string;
  accentKey: AccentKey;
  progress: number;
  caption: string;
  detail: string;
};

type OrderStatusPanelProps = {
  stats: FulfillmentStat[];
  conversionRate: number;
  paidCount: number;
  salesToday: number;
  isFetching: boolean;
  onRefresh: () => void;
};

/** Order distribution by status. */
export default function OrderStatusPanel({
  stats,
  conversionRate,
  paidCount,
  salesToday,
  isFetching,
  onRefresh,
}: OrderStatusPanelProps) {
  return (
    <Card
      data-ui="dashboard-order-status"
      className="h-full min-w-0 gap-0 border-border bg-card p-0 text-card-foreground shadow-none"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-0 pt-4 md:px-5 md:pt-5">
        <div className="min-w-0">
          <h2 className="text-[0.906rem] font-extrabold leading-6">وضعیت سفارش‌ها</h2>
          <p className="mt-0.5 text-xs leading-6 text-muted-foreground">
            توزیع سفارش‌ها بر اساس وضعیت جاری
          </p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="تازه‌سازی داده‌های وضعیت سفارش"
          title="تازه‌سازی داده‌ها"
          onClick={onRefresh}
        >
          <RefreshCw aria-hidden className="size-4" />
        </Button>
      </CardHeader>

      <CardContent className="flex h-[calc(100%-5rem)] flex-col p-4 md:p-5">
        <div className="flex-1 space-y-5">
          {stats.length > 0 ? (
            stats.map((item) => (
              <BarMeter
                key={item.id}
                label={item.title}
                value={item.progress}
                valueLabel={item.caption}
                color={dashboardAccentColor(item.accentKey)}
                hint={item.detail}
              />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              {isFetching ? 'در حال بارگذاری وضعیت سفارش‌ها…' : 'سفارشی برای نمایش وجود ندارد.'}
            </p>
          )}
        </div>

        <Separator className="my-5" />

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[0.781rem] text-muted-foreground">میانگین نرخ تبدیل</span>
          <span className="text-[0.9375rem] font-extrabold tabular-nums" style={readoutSx}>
            {faPercent(conversionRate)}
          </span>
        </div>
        <p className="mt-2 text-[0.71875rem] leading-7 text-muted-foreground">
          {faNumber(paidCount)} سفارش به ارزش {faToman(salesToday)} تومان امروز پرداخت شده است.
        </p>
      </CardContent>
    </Card>
  );
}
