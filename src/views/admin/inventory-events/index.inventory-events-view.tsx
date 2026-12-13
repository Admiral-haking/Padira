'use client';

import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowRight, RefreshCw } from 'lucide-react';

import TimelineEntry from './components/TimelineEntry';
import { EVENT_TYPE_LABELS, type EventTypeFilter } from './inventory-events-types';
import type { useInventoryEventsController } from './index.inventory-events-controller';

type Model = ReturnType<typeof useInventoryEventsController>;

const FILTERS: EventTypeFilter[] = ['movement', 'audit', 'alert'];

export function renderInventoryEvents(model: Model) {
  const {
    variantId,
    variant,
    counts,
    events,
    groups,
    types,
    toggleType,
    error,
    isLoading,
    isLoadingMore,
    hasMore,
    refresh,
    loadMore,
  } = model;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-3 py-5 sm:px-4 md:px-6 md:py-8">
      <div className="space-y-5">
        <Card className="gap-0 border p-4 shadow-none sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row">
            <div className="min-w-0">
              <h1 className="text-2xl font-black sm:text-3xl">تاریخچه موجودی</h1>
              <p className="mt-2 text-sm text-muted-foreground">{variant?.title || variantId}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="outline">بارکد: {variant?.barcode || 'N/A'}</Badge>
                <Badge variant="outline">SKU: {variant?.sku || 'N/A'}</Badge>
                <Badge
                  variant="outline"
                  className="border-sky-500/40 text-sky-700 dark:text-sky-300"
                >
                  نسخه: {variant?.inventory?.inventoryVersion ?? 0}
                </Badge>
                {variant?.inventory?.lastStockChangeReason ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  >
                    آخرین علت: {variant.inventory.lastStockChangeReason}
                  </Badge>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <Button type="button" variant="outline" disabled={isLoading} onClick={refresh}>
                <RefreshCw aria-hidden="true" className="size-4" />
                به‌روزرسانی
              </Button>
              <Button asChild>
                <Link href="/admin/inventory-risk">
                  <ArrowRight aria-hidden="true" className="size-4" />
                  برگشت به ریسک‌ها
                </Link>
              </Button>
            </div>
          </div>
        </Card>

        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="فیلتر نوع رویداد"
        >
          {FILTERS.map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={types.includes(type) ? 'default' : 'outline'}
              aria-pressed={types.includes(type)}
              onClick={() => toggleType(type)}
            >
              {EVENT_TYPE_LABELS[type]}
              {counts ? (
                <span className="ms-1 rounded bg-background/20 px-1.5 py-0.5 text-[11px]">
                  {type === 'movement'
                    ? counts.movements
                    : type === 'audit'
                      ? counts.audits
                      : counts.alerts}
                </span>
              ) : null}
            </Button>
          ))}
          <p className="text-xs text-muted-foreground">{events.length} رویداد بارگذاری شده</p>
        </div>

        {error ? (
          <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        ) : null}
        {isLoading ? (
          <div
            role="progressbar"
            aria-label="در حال بارگذاری رویدادها"
            aria-valuetext="در حال بارگذاری"
            className="h-1 w-full overflow-hidden rounded-full bg-primary/10"
          >
            <div
              aria-hidden="true"
              className="h-full w-1/3 animate-pulse rounded-full bg-primary"
            />
          </div>
        ) : null}

        {groups.map((group) => (
          <section key={group.day} aria-label={group.label} className="space-y-3">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="font-bold">
                {group.label}
              </Badge>
              <div aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
            {/* The rail: a single line behind the markers of this day's entries. */}
            <div className="relative space-y-3">
              <div aria-hidden="true" className="absolute inset-y-3 start-[15px] w-0.5 bg-border" />
              {group.events.map((event) => (
                <TimelineEntry key={event.type + ':' + event.id} event={event} />
              ))}
            </div>
          </section>
        ))}

        {!isLoading && !events.length ? (
          <Alert>هنوز رویدادی برای این تنوع ثبت نشده است.</Alert>
        ) : null}

        {hasMore ? (
          <Button
            type="button"
            variant="outline"
            className="mx-auto"
            onClick={loadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? 'در حال بارگذاری…' : 'رویدادهای قدیمی‌تر'}
          </Button>
        ) : null}
      </div>
    </main>
  );
}
