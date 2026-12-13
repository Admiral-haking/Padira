'use client';

import { useEffect, useMemo, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { requestJson } from '@/utils/axios-request';
import { RecentSessionsTable, type RecentCustomerSession } from './recent-sessions-table';

type MonitoringResponse = {
  data: {
    rangeDays: number;
    stats: {
      pageviews: number;
      sessions: number;
      visitors: number;
      knownUsers: number;
      avgDurationLabel: string;
    };
    topSources: Array<{ source: string; pageviews: number; sessions: number }>;
    topPages: Array<{ path: string; pageviews: number; avgDurationLabel: string }>;
    recentSessions: RecentCustomerSession[];
    daily: Array<{ date: string; pageviews: number; sessions: number }>;
  };
};

const numberFormatter = new Intl.NumberFormat('fa-IR');

function formatNumber(value: number) {
  return numberFormatter.format(value || 0);
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="h-full">
      <CardContent className="p-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-black tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

export default function CustomerMonitoringView() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<MonitoringResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const json = await requestJson<MonitoringResponse>(
        `/api/admin/customer-monitoring?days=${days}`,
        {
          cache: 'no-store',
        },
      );
      if (json.error) throw new Error(json.error);
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت داده مانیتورینگ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [days]);

  const maxDailyPageviews = useMemo(
    () => Math.max(1, ...(data?.daily.map((item) => item.pageviews) ?? [1])),
    [data],
  );

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-1 rounded-lg bg-primary/10 p-2 text-primary">
            <BarChart3 aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight md:text-3xl">مانیتورینگ مشتریان</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              مسیر ورود، منبع معرفی، صفحات بازدید شده و مدت حضور کاربران سایت.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="sr-only" htmlFor="monitoring-range">
            بازهٔ زمانی گزارش
          </label>
          <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
            <SelectTrigger id="monitoring-range" className="w-full sm:w-36">
              <SelectValue placeholder="انتخاب بازه" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">امروز</SelectItem>
              <SelectItem value="7">۷ روز</SelectItem>
              <SelectItem value="30">۳۰ روز</SelectItem>
              <SelectItem value="90">۹۰ روز</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={load}>
            <RefreshCw
              aria-hidden="true"
              className={`ms-2 size-4 ${loading ? 'animate-spin' : ''}`}
            />
            تازه‌سازی
          </Button>
        </div>
      </header>

      {loading ? (
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-primary/15"
          role="progressbar"
          aria-label="در حال دریافت گزارش"
        >
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        </div>
      ) : null}
      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertTitle>دریافت گزارش ناموفق بود</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <section aria-label="خلاصهٔ بازدیدها" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="بازدید صفحه" value={formatNumber(data?.stats.pageviews ?? 0)} />
        <StatCard label="سشن" value={formatNumber(data?.stats.sessions ?? 0)} />
        <StatCard label="بازدیدکننده" value={formatNumber(data?.stats.visitors ?? 0)} />
        <StatCard label="کاربر شناخته‌شده" value={formatNumber(data?.stats.knownUsers ?? 0)} />
        <StatCard label="میانگین حضور" value={data?.stats.avgDurationLabel ?? '0s'} />
      </section>

      <section aria-label="جزئیات بازدیدها" className="grid gap-4 md:grid-cols-3">
        <Card className="h-full">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">منابع ورود</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.topSources ?? []).length ? (
              (data?.topSources ?? []).map((item, index) => (
                <div key={item.source}>
                  {index > 0 ? <Separator className="mb-3" /> : null}
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm" dir="ltr">
                      {item.source}
                    </span>
                    <Badge className="shrink-0 font-normal" variant="secondary">
                      {formatNumber(item.pageviews)} بازدید / {formatNumber(item.sessions)} سشن
                    </Badge>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">داده‌ای برای این بازه ثبت نشده است.</p>
            )}
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">صفحات پربازدید</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.topPages ?? []).length ? (
              (data?.topPages ?? []).map((item, index) => (
                <div key={item.path}>
                  {index > 0 ? <Separator className="mb-3" /> : null}
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm" dir="ltr">
                      {item.path}
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {formatNumber(item.pageviews)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    میانگین حضور: {item.avgDurationLabel}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">داده‌ای برای این بازه ثبت نشده است.</p>
            )}
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">روند روزانه</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(data?.daily ?? []).length ? (
              (data?.daily ?? []).map((item) => (
                <div key={item.date}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <span>{item.date}</span>
                    <span className="text-muted-foreground">
                      {formatNumber(item.pageviews)} بازدید
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-primary/15"
                    role="progressbar"
                    aria-label={`${item.date}: ${formatNumber(item.pageviews)} بازدید`}
                    aria-valuemin={0}
                    aria-valuemax={maxDailyPageviews}
                    aria-valuenow={item.pageviews}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width]"
                      style={{ width: `${(item.pageviews / maxDailyPageviews) * 100}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">داده‌ای برای این بازه ثبت نشده است.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <RecentSessionsTable sessions={data?.recentSessions ?? []} />
    </main>
  );
}
