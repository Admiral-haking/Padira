'use client';

import {
  Activity,
  Bug,
  CheckCircle2,
  CircleAlert,
  Info,
  ShieldAlert,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { numberFormatter, summarizeErrorMessage } from './error-logs-helpers';
import type { ErrorLogsResponse } from './error-logs-types';
import { StatCard, WeeklyTrendChart } from './error-logs-metrics';

type ErrorLogsOverviewProps = {
  data?: ErrorLogsResponse;
  onSourceSelect: (source: string) => void;
  onFingerprintSelect: (fingerprint: string) => void;
};

export function ErrorLogsOverview({
  data,
  onSourceSelect,
  onFingerprintSelect,
}: ErrorLogsOverviewProps) {
  const stats = [
    { title: 'کل لاگ‌ها', value: data?.stats.total ?? 0, color: 'info' as const, icon: <Activity /> },
    { title: 'باز', value: data?.stats.open ?? 0, color: 'warning' as const, icon: <ShieldAlert /> },
    { title: 'خطا', value: data?.stats.error ?? 0, color: 'error' as const, icon: <CircleAlert /> },
    { title: 'حل‌شده', value: data?.stats.resolved ?? 0, color: 'success' as const, icon: <CheckCircle2 /> },
    { title: 'هشدار', value: data?.stats.warning ?? 0, color: 'warning' as const, icon: <ShieldAlert /> },
    { title: 'اطلاع', value: data?.stats.info ?? 0, color: 'info' as const, icon: <Info /> },
    { title: 'موفق', value: data?.stats.success ?? 0, color: 'success' as const, icon: <CheckCircle2 /> },
    { title: 'تشخیصی', value: data?.stats.debug ?? 0, color: 'secondary' as const, icon: <Bug /> },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.title}
            title={stat.title}
            value={stat.value}
            colorKey={stat.color}
            icon={stat.icon}
            formatter={numberFormatter}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          {data?.daily?.length ? <WeeklyTrendChart daily={data.daily} /> : null}
        </div>

        <Card className="xl:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">منبع‌های پرتکرار</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {(data?.topSources ?? []).slice(0, 6).map((item) => (
              <Button
                key={item.source}
                type="button"
                variant="ghost"
                className="h-auto w-full justify-between gap-3 px-2 py-2"
                onClick={() => onSourceSelect(item.source)}
              >
                <span dir="ltr" className="truncate text-start text-xs">
                  {item.source}
                </span>
                <Badge
                  variant="outline"
                  className={
                    item.error > 0
                      ? 'border-destructive/30 bg-destructive/5 text-destructive'
                      : item.open > 0
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : ''
                  }
                >
                  {numberFormatter.format(item.count)}
                </Badge>
              </Button>
            ))}
            {!(data?.topSources ?? []).length ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">داده‌ای در بازه فعلی نیست.</p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">خطاهای تکرارشونده</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data?.topFingerprints ?? []).slice(0, 5).map((item) => (
              <Button
                key={item.fingerprint}
                type="button"
                variant="ghost"
                className="h-auto w-full flex-col items-stretch gap-2 border-b px-2 py-3 last:border-0"
                onClick={() => onFingerprintSelect(item.fingerprint)}
              >
                <span className="flex items-center gap-2">
                  <Badge variant="outline" className="border-destructive/30 text-destructive">
                    {numberFormatter.format(item.count)} کل
                  </Badge>
                  {item.open > 0 ? (
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">
                      {numberFormatter.format(item.open)} باز
                    </Badge>
                  ) : null}
                  <span dir="ltr" className="ms-auto truncate text-xs text-muted-foreground">
                    {item.source}
                  </span>
                </span>
                <span className="line-clamp-2 text-start text-sm font-semibold">
                  {summarizeErrorMessage(item.message, 180)}
                </span>
              </Button>
            ))}
            {!(data?.topFingerprints ?? []).length ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">خطای تکراری ثبت نشده است.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
