import { Archive, CheckCircle2, Clock3, FileText } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { PageStatus } from '..';

interface PageMetricsProps {
  statusBuckets: Record<PageStatus, number>;
  total: number;
  latestPublishedAt: string | null;
  publishedLastWeek: number;
}

const STATUS_META: Record<
  PageStatus,
  {
    label: string;
    description: string;
    icon: typeof CheckCircle2;
    badgeClassName: string;
    iconClassName: string;
  }
> = {
  published: {
    label: 'منتشر شده',
    description: 'در وب‌سایت در دسترس بازدیدکنندگان است.',
    icon: CheckCircle2,
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconClassName: 'text-emerald-700',
  },
  draft: {
    label: 'پیش‌نویس',
    description: 'در حال تکمیل و آماده‌سازی است.',
    icon: Clock3,
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-900',
    iconClassName: 'text-amber-700',
  },
  archived: {
    label: 'آرشیوشده',
    description: 'برای استناد داخلی نگهداری می‌شود.',
    icon: Archive,
    badgeClassName: 'border-border bg-muted text-muted-foreground',
    iconClassName: 'text-muted-foreground',
  },
};

function formatNumber(value: number): string {
  return value.toLocaleString('fa-IR');
}

export default function PageMetrics({
  statusBuckets,
  total,
  latestPublishedAt,
  publishedLastWeek,
}: PageMetricsProps) {
  const published = statusBuckets.published ?? 0;
  const draft = statusBuckets.draft ?? 0;
  const archived = statusBuckets.archived ?? 0;
  const ratioPublished = total > 0 ? Math.round((published / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardDescription>وضعیت کلی انتشار</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <FileText className="size-5 text-muted-foreground" aria-hidden="true" />
              {formatNumber(total)} صفحه
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className={ratioPublished > 60 ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : ''}
          >
            نرخ انتشار: {formatNumber(ratioPublished)}٪
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div
            role="progressbar"
            aria-label="نرخ انتشار صفحات"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={ratioPublished}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: ratioPublished + '%' }}
            />
          </div>
          <div className="flex flex-col justify-between gap-1 text-xs text-muted-foreground sm:flex-row">
            <span>آخرین انتشار: {latestPublishedAt ?? '—'}</span>
            <span>
              {publishedLastWeek > 0
                ? formatNumber(publishedLastWeek) + ' صفحه در هفت روز گذشته منتشر شده'
                : 'در هفته گذشته صفحه‌ای منتشر نشده است'}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-3">
        {(Object.keys(STATUS_META) as PageStatus[]).map((status) => {
          const meta = STATUS_META[status];
          const Icon = meta.icon;
          const count = statusBuckets[status] ?? 0;
          const ratio = total > 0 ? Math.round((count / total) * 100) : null;

          return (
            <Card key={status} className="h-full">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Icon className={'size-4 ' + meta.iconClassName} aria-hidden="true" />
                    {meta.label}
                  </CardTitle>
                  <Badge variant="outline" className={meta.badgeClassName}>
                    {formatNumber(count)}
                  </Badge>
                </div>
                <CardDescription>{meta.description}</CardDescription>
              </CardHeader>
              <CardContent className="border-t pt-4 text-xs text-muted-foreground">
                سهم از کل: {ratio === null ? '—' : formatNumber(ratio) + '٪'}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">وضعیت فعلی</CardTitle>
          <CardDescription>مروری سریع بر انتشار محتوای سایت</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 border-t pt-4 md:grid-cols-3">
          <div className="space-y-1">
            <p className="font-semibold">{formatNumber(published)} صفحه منتشر شده</p>
            <p className="text-sm text-muted-foreground">روند انتشار صفحات را دنبال کنید.</p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold">{formatNumber(draft)} پیش‌نویس فعال</p>
            <p className="text-sm text-muted-foreground">پیش‌نویس‌ها را برای انتشار آماده کنید.</p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold">{formatNumber(archived)} صفحه در آرشیو</p>
            <p className="text-sm text-muted-foreground">آرشیو را به صورت دوره‌ای بازبینی کنید.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
