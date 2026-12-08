'use client';

import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import StatTile from './components/StatTile';
import TrendChart from './components/TrendChart';
import StatusRail from './components/StatusRail';
import OrderStatusPanel from './components/OrderStatusPanel';
import TopProductsPanel from './components/TopProductsPanel';
import QuickActionsPanel from './components/QuickActionsPanel';
import { DashboardOperationalAlerts } from './components/DashboardOperationalAlerts';
import {
  currencyFormatter,
  fetchDashboard,
  statusIntentions,
  formatOrderTimestamp,
  type TrendRange,
} from './dashboard-helpers';

import type { usePageController } from './index.page-controller';

type Model = ReturnType<typeof usePageController>;

function statusBadgeClass(color: string | undefined) {
  if (color === 'error') return 'border-destructive/50 text-destructive';
  if (color === 'success') return 'border-success/50 text-success';
  if (color === 'warning') return 'border-warning/50 text-warning-foreground';
  if (color === 'info') return 'border-accent/50 text-accent';
  return undefined;
}

export function renderPage(model: Model) {
  const {
    range,
    setRange,
    riskSweepRunning,
    runRiskSweep,
    data,
    error,
    mutate,
    dashboard,
    now,
    lastUpdatedLabel,
    trend,
    statCards,
    fulfillmentStats,
    topProducts,
    conversionRate,
    isFetching,
  } = model;

  return (
    <main
      data-ui="admin-dashboard"
      className="min-h-full overflow-x-hidden bg-background text-foreground"
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 py-4 pb-14 sm:px-4 md:px-6 md:py-6">
        {isFetching ? (
          <div
            className="mb-5 h-1.5 overflow-hidden rounded-full bg-primary/10"
            aria-label="در حال به‌روزرسانی"
          >
            <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
          </div>
        ) : null}

        {error ? (
          <Alert
            className="mb-5 border-destructive/40 bg-destructive/5 text-destructive"
            role="alert"
          >
            خطا در بارگیری داده‌های داشبورد. لطفا دقایقی دیگر دوباره تلاش کنید.
          </Alert>
        ) : null}

        <div className="space-y-4 md:space-y-5">
          <StatusRail
            siteName={data?.data?.siteName ?? ''}
            lastUpdatedLabel={lastUpdatedLabel}
            now={now}
            conversionRate={conversionRate}
            ordersToday={dashboard?.stats.ordersToday.value ?? 0}
            paid={dashboard?.conversion.paid ?? 0}
            total={dashboard?.conversion.total ?? 0}
          />

          <QuickActionsPanel />

          <DashboardOperationalAlerts
            dashboard={dashboard}
            riskSweepRunning={riskSweepRunning}
            onRunRiskSweep={() => void runRiskSweep()}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            {statCards.map((item, index) => (
              <div
                key={item.id}
                className={index === 0 ? 'sm:col-span-2 lg:col-span-12' : 'lg:col-span-4'}
              >
                <StatTile item={item} lead={index === 0} />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="min-w-0 lg:col-span-7" aria-label="روند فروش">
              <Tabs
                value={range}
                onValueChange={(value) => setRange(value as TrendRange)}
                className="gap-3"
              >
                <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-lg bg-card p-1 text-muted-foreground">
                  <TabsTrigger
                    value="week"
                    className="h-9 shrink-0 rounded-md px-3 text-xs sm:text-sm"
                  >
                    نمای کلی هفتگی
                  </TabsTrigger>
                  <TabsTrigger
                    value="month"
                    className="h-9 shrink-0 rounded-md px-3 text-xs sm:text-sm"
                  >
                    روند هفتگی اخیر
                  </TabsTrigger>
                  <TabsTrigger
                    value="quarter"
                    className="h-9 shrink-0 rounded-md px-3 text-xs sm:text-sm"
                  >
                    سه‌ماهه جاری
                  </TabsTrigger>
                </TabsList>
                <Card className="gap-0 border-border bg-card p-0 shadow-none">
                  <CardContent className="p-4 md:p-5">
                    <TrendChart data={trend.data} labels={trend.labels} />
                  </CardContent>
                </Card>
              </Tabs>
            </section>
            <div className="min-w-0 lg:col-span-5">
              <OrderStatusPanel
                stats={fulfillmentStats}
                conversionRate={conversionRate}
                paidCount={dashboard?.conversion.paid ?? 0}
                salesToday={dashboard?.stats.salesToday.value ?? 0}
                isFetching={isFetching}
                onRefresh={mutate}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="min-w-0 lg:col-span-7" aria-label="سفارش‌های اخیر">
              <Card className="gap-0 overflow-hidden border-border bg-card p-0 shadow-none">
                <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 py-4 md:px-5">
                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold">آخرین سفارش‌ها</h2>
                    <p className="mt-1 text-sm leading-7 text-muted-foreground">
                      جزئیات سفارش‌های اخیر برای پیگیری سریع وضعیت
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 border-accent/40 text-accent">
                    سفارش‌های امروز {dashboard?.stats.ordersToday.value ?? 0}
                  </Badge>
                </CardHeader>

                <CardContent className="p-0">
                  <Table className="min-w-[700px] [&_tbody_tr:hover]:bg-accent/5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>کد سفارش</TableHead>
                        <TableHead>مشتری</TableHead>
                        <TableHead className="text-center">تعداد</TableHead>
                        <TableHead className="text-center">شهر</TableHead>
                        <TableHead className="text-end">مبلغ</TableHead>
                        <TableHead className="text-end">وضعیت</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dashboard?.recentOrders.length ? (
                        dashboard.recentOrders.map((order) => {
                          const intention =
                            statusIntentions[order.status] ?? statusIntentions.pending;
                          return (
                            <TableRow key={order.id}>
                              <TableCell>
                                <div className="space-y-1">
                                  <p className="font-semibold">{order.number}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatOrderTimestamp(order.createdAt)}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell className="font-medium">{order.customer}</TableCell>
                              <TableCell className="text-center">{order.items || '-'}</TableCell>
                              <TableCell className="text-center">{order.city ?? '—'}</TableCell>
                              <TableCell className="text-end font-semibold tabular-nums">
                                {currencyFormatter.format(Math.round(order.total))} تومان
                              </TableCell>
                              <TableCell className="text-end">
                                <Badge
                                  variant="outline"
                                  className={cn('rounded-md', statusBadgeClass(intention.color))}
                                >
                                  {intention.label}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center">
                            {isFetching ? (
                              <Skeleton className="mx-auto h-5 w-52" />
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                سفارشی برای نمایش وجود ندارد.
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </section>
            <div className="min-w-0 lg:col-span-5">
              <TopProductsPanel products={topProducts} isFetching={isFetching} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
