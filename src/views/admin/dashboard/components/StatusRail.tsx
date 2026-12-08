'use client';

import { RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { dateFormatter } from '../dashboard-helpers';
import { faNumber, faPercent, readoutSx } from '../dashboard-tokens';
import BarMeter from './BarMeter';

function Readout({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  return (
    <div className="min-w-[110px] flex-1 sm:min-w-[130px]">
      <p className="truncate text-[0.71875rem] text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-baseline gap-1">
        <span
          className="text-xl font-extrabold leading-tight tabular-nums md:text-[1.4375rem]"
          style={readoutSx}
        >
          {value}
        </span>
        {suffix ? <span className="text-[0.71875rem] text-muted-foreground">{suffix}</span> : null}
      </div>
    </div>
  );
}

export default function StatusRail({
  siteName,
  lastUpdatedLabel,
  now,
  conversionRate,
  ordersToday,
  paid,
  total,
}: {
  siteName: string;
  lastUpdatedLabel: string | null;
  now: Date;
  conversionRate: number;
  ordersToday: number;
  paid: number;
  total: number;
}) {
  return (
    <Card
      data-ui="dashboard-status-rail"
      className="min-w-0 gap-0 border-border bg-card p-0 text-card-foreground shadow-none"
    >
      <CardContent className="p-4 md:p-5">
        <div className="flex flex-col items-stretch gap-5 lg:flex-row lg:items-center lg:gap-7">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold leading-7 md:text-[1.3125rem]">
                نمای عملیاتی {siteName}
              </h1>
              {lastUpdatedLabel ? (
                <Badge variant="outline" className="rounded-md text-[0.71875rem]">
                  <RefreshCw aria-hidden className="size-[15px]" />
                  به‌روزرسانی {lastUpdatedLabel}
                </Badge>
              ) : null}
            </div>
            <p className="mt-2 text-xs leading-7 text-muted-foreground">
              امروز {dateFormatter.format(now)} — فروش، سفارش‌های باز و وضعیت پرداخت.
            </p>
          </div>

          <div className="flex w-full flex-wrap gap-4 lg:w-auto lg:flex-nowrap lg:gap-0 [&>div+div]:border-border [&>div+div]:lg:border-s [&>div+div]:lg:ps-4 [&>div+div]:lg:ms-4">
            <Readout label="سفارش امروز" value={faNumber(ordersToday)} suffix="سفارش" />
            <Readout label="پرداخت‌شده" value={faNumber(paid)} suffix={`از ${faNumber(total)}`} />
            <Readout label="نرخ تبدیل ۳۰ روز" value={faPercent(conversionRate)} />
          </div>
        </div>

        <div className="mt-5">
          <BarMeter
            label="نرخ تبدیل بازدید به سفارش (۳۰ روز)"
            value={conversionRate}
            valueLabel={faPercent(conversionRate)}
            hint={`از هر ۱۰۰ بازدید، حدود ${faNumber(Math.round(conversionRate))} سفارش ثبت شده است.`}
          />
        </div>
      </CardContent>
    </Card>
  );
}
