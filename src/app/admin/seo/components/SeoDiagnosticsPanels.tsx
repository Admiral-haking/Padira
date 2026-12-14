'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  SeoDuplicateMeta,
  SeoGuardrailReport,
  SeoRouteVitals,
  SeoSearchMetricRow,
  SeoSearchMetrics,
} from '../hooks/useSeoAdminData';

const fmt = new Intl.NumberFormat('fa-IR');
const indexStateLabels: Record<
  string,
  { label: string; tone: 'success' | 'warning' | 'error' | 'default' }
> = {
  indexed: { label: 'ایندکس‌شده', tone: 'success' },
  crawled_not_indexed: { label: 'Crawled / ایندکس نشده', tone: 'warning' },
  discovered_not_indexed: { label: 'Discovered / ایندکس نشده', tone: 'warning' },
  excluded: { label: 'Excluded', tone: 'default' },
  error: { label: 'خطا', tone: 'error' },
  unknown: { label: 'نامشخص', tone: 'default' },
};

const badgeToneClass: Record<(typeof indexStateLabels)[string]['tone'], string> = {
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  error: 'border-destructive/30 bg-destructive/10 text-destructive',
  default: 'border-border bg-muted text-muted-foreground',
};

function pct(value: number) {
  return `${fmt.format(Math.round(value * 1000) / 10)}٪`;
}

function dateLabel(value?: string) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return value;
  }
}

function IndexStateBadge({
  tone,
  children,
}: {
  tone: keyof typeof badgeToneClass;
  children: string;
}) {
  return (
    <Badge variant="outline" className={badgeToneClass[tone]}>
      {children}
    </Badge>
  );
}

function MetricTable({
  title,
  items,
  empty,
}: {
  title: string;
  items: SeoSearchMetricRow[];
  empty: string;
}) {
  return (
    <Card className="gap-0 overflow-hidden rounded-xl py-0 shadow-none">
      <h3 className="px-4 pb-3 pt-4 font-extrabold">
        {title} ({fmt.format(items.length)})
      </h3>
      <Table className="min-w-[900px]">
        <caption className="sr-only">{title}</caption>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>صفحه</TableHead>
            <TableHead>کلیک/نمایش</TableHead>
            <TableHead>CTR</TableHead>
            <TableHead>رتبه</TableHead>
            <TableHead>ایندکس</TableHead>
            <TableHead>آخرین sync</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((row) => {
            const state = indexStateLabels[row.indexState] ?? indexStateLabels.unknown;
            return (
              <TableRow key={`${title}-${row.slug}`}>
                <TableCell className="min-w-[260px]">
                  <p className="text-sm font-bold" dir="ltr">
                    {row.slug}
                  </p>
                  {row.topQueries.length > 0 ? (
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {row.topQueries
                        .slice(0, 3)
                        .map((query) => query.query)
                        .join('، ')}
                    </p>
                  ) : null}
                  {row.indexDetail ? (
                    <p className="mt-1 text-xs text-muted-foreground">{row.indexDetail}</p>
                  ) : null}
                </TableCell>
                <TableCell dir="ltr">
                  {fmt.format(row.clicks)} / {fmt.format(row.impressions)}
                </TableCell>
                <TableCell>{pct(row.ctr)}</TableCell>
                <TableCell>
                  {row.position ? fmt.format(Math.round(row.position * 10) / 10) : '—'}
                </TableCell>
                <TableCell>
                  <IndexStateBadge tone={state.tone}>{state.label}</IndexStateBadge>
                </TableCell>
                <TableCell>{dateLabel(row.syncedAt)}</TableCell>
              </TableRow>
            );
          })}
          {!items.length ? (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                {empty}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

export function SearchConsolePanel({ metrics }: { metrics: SeoSearchMetrics | null }) {
  if (!metrics) {
    return (
      <Card className="gap-0 rounded-xl py-0 shadow-none">
        <CardContent className="space-y-1 p-4">
          <h2 className="font-extrabold">گزارش جزئی سرچ کنسول</h2>
          <p className="text-sm text-muted-foreground">هنوز داده‌ای بارگذاری نشده است.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <MetricTable
        title="صفحات پربازده گوگل"
        items={metrics.topPages}
        empty="هنوز داده Search Console ذخیره نشده است."
      />
      <MetricTable
        title="صفحات با نمایش بالا و CTR پایین"
        items={metrics.lowCtrPages}
        empty="فعلاً صفحه‌ای با CTR پایین و نمایش قابل توجه دیده نمی‌شود."
      />
      <MetricTable
        title="مشکلات ایندکس و Coverage"
        items={metrics.indexingIssues}
        empty="فعلاً مشکل ایندکس ثبت‌شده‌ای وجود ندارد."
      />
      {metrics.stalePages.length > 0 ? (
        <MetricTable
          title="داده‌های قدیمی و نیازمند sync"
          items={metrics.stalePages}
          empty="داده قدیمی وجود ندارد."
        />
      ) : null}
    </div>
  );
}

export function WebVitalsPanel({ rows }: { rows: SeoRouteVitals[] }) {
  if (!rows.length) return null;
  const fmtMetric = (metric?: { value: number }, unit = 'ms') =>
    !metric
      ? '—'
      : unit === 'ms'
        ? `${fmt.format(Math.round(metric.value))}ms`
        : fmt.format(metric.value);

  return (
    <Card className="gap-0 overflow-hidden rounded-xl py-0 shadow-none">
      <h2 className="px-4 pb-3 pt-4 font-extrabold">سرعت صفحات (Core Web Vitals واقعی کاربران)</h2>
      <Table className="min-w-[720px]">
        <caption className="sr-only">Core Web Vitals واقعی کاربران</caption>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>صفحه</TableHead>
            <TableHead>LCP</TableHead>
            <TableHead>INP</TableHead>
            <TableHead>CLS</TableHead>
            <TableHead>نمونه</TableHead>
            <TableHead>وضعیت</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.route}>
              <TableCell className="min-w-[240px]">
                <p className="text-sm font-bold" dir="ltr">
                  {row.route}
                </p>
              </TableCell>
              <TableCell dir="ltr">{fmtMetric(row.metrics.LCP)}</TableCell>
              <TableCell dir="ltr">{fmtMetric(row.metrics.INP)}</TableCell>
              <TableCell dir="ltr">{fmtMetric(row.metrics.CLS, '')}</TableCell>
              <TableCell>{fmt.format(row.samples)}</TableCell>
              <TableCell>
                <IndexStateBadge tone={row.poor ? 'error' : 'success'}>
                  {row.poor ? 'کند' : 'خوب'}
                </IndexStateBadge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export function DuplicatesPanel({ data }: { data: SeoDuplicateMeta | null }) {
  if (!data || data.groups.length === 0) return null;

  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <div>
          <h2 className="font-extrabold">محتوای تکراری ({fmt.format(data.affectedPages)} صفحه)</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            {fmt.format(data.duplicateTitleGroups)} عنوان و{' '}
            {fmt.format(data.duplicateDescriptionGroups)} توضیحات تکراری بین صفحات — گوگل صفحات با
            متای یکسان را رقیب هم می‌بیند.
          </p>
        </div>
        <div className="space-y-3">
          {data.groups.map((group, index) => (
            <Card key={`${group.field}-${index}`} className="gap-0 rounded-lg py-0 shadow-none">
              <CardContent className="space-y-2 p-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      group.field === 'title'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : ''
                    }
                  >
                    {group.field === 'title' ? 'عنوان' : 'توضیحات'}
                  </Badge>
                  <p className="min-w-0 flex-1 text-sm font-bold">{group.value}</p>
                  <Badge variant="secondary">{fmt.format(group.pages.length)} صفحه</Badge>
                </div>
                <ul className="space-y-1">
                  {group.pages.slice(0, 6).map((page) => (
                    <li
                      key={page.slug}
                      className="break-all text-xs text-muted-foreground"
                      dir="ltr"
                    >
                      {page.slug}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function GuardrailsPanel({ data }: { data: SeoGuardrailReport | null }) {
  if (
    !data ||
    (data.thinContent.length === 0 &&
      data.wrongNoindex.length === 0 &&
      data.cannibalization.length === 0)
  ) {
    return null;
  }

  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <h2 className="font-extrabold">Guardrailهای سئو</h2>
        {data.thinContent.length > 0 ? (
          <Card className="gap-2 rounded-lg py-0 shadow-none">
            <CardContent className="space-y-2 p-3">
              <h3 className="text-sm font-bold">محتوای نازک</h3>
              <ul className="space-y-1">
                {data.thinContent.slice(0, 5).map((row) => (
                  <li key={row.slug} className="break-all text-xs text-muted-foreground" dir="ltr">
                    {row.slug} · {fmt.format(row.contentLength)} chars
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
        {data.wrongNoindex.length > 0 ? (
          <Card className="gap-2 rounded-lg py-0 shadow-none">
            <CardContent className="space-y-2 p-3">
              <h3 className="text-sm font-bold">noindex مشکوک</h3>
              <ul className="space-y-1">
                {data.wrongNoindex.slice(0, 5).map((row) => (
                  <li key={row.slug} className="break-all text-xs text-muted-foreground" dir="ltr">
                    {row.slug} · {fmt.format(row.impressions)} impression · {row.indexState}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
        {data.cannibalization.length > 0 ? (
          <Card className="gap-2 rounded-lg py-0 shadow-none">
            <CardContent className="space-y-2 p-3">
              <h3 className="text-sm font-bold">cannibalization کوئری</h3>
              <ul className="space-y-1">
                {data.cannibalization.slice(0, 5).map((row) => (
                  <li key={row.query} className="text-xs leading-6 text-muted-foreground">
                    {row.query} · {fmt.format(row.pages.length)} صفحه ·{' '}
                    {fmt.format(row.totalImpressions)} impression
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
      </CardContent>
    </Card>
  );
}
