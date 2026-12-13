'use client';

import { useId } from 'react';
import { RotateCw, X } from 'lucide-react';

import LogJsonPanel, { CopyValueButton } from '@/views/admin/components/LogJsonPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ErrorLogItem } from './error-logs-types';
import {
  categoryLabels,
  errorImpactText,
  formatDate,
  formatDiagnosticValue,
  humanFailureExplanation,
  levelMeta,
  logLifecycleMeta,
  metadataEntries,
  sourceExplanation,
} from './error-logs-helpers';

type Props = {
  item: ErrorLogItem | null;
  onClose: () => void;
  onRetry?: (item: ErrorLogItem) => void;
};

const LEVEL_STYLES = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  debug: 'border-border bg-muted text-muted-foreground',
} as const;

function DetailValue({ label, value, dir }: { label: string; value: string; dir?: 'ltr' | 'rtl' }) {
  return (
    <Card>
      <CardContent className="space-y-1 p-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p dir={dir} className="break-all text-sm font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

export function ErrorLogDetailDialog({ item, onClose, onRetry }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const details = item ? metadataEntries(item) : [];
  const lifecycle = item ? logLifecycleMeta(item) : null;
  const metadata =
    item && item.metadata && typeof item.metadata === 'object'
      ? (item.metadata as Record<string, unknown>)
      : undefined;
  const responseJson = metadata?.response ?? metadata?.responseBody ?? metadata?.upstreamResponse;
  const requestJson =
    metadata?.request ?? metadata?.requestBody ?? metadata?.body ?? metadata?.payload;
  const retryableJob =
    metadata?.jobId ?? metadata?.standaloneJobId ?? metadata?.syncJobId;

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogOverlay />
      <DialogContent
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="max-w-5xl space-y-5"
      >
        {item ? (
          <>
            <header className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <DialogTitle id={titleId}>
                  {lifecycle?.actionable ? 'جزئیات خطا' : 'جزئیات ثبت سیستم'}
                </DialogTitle>
                <DialogDescription id={descriptionId}>
                  پیام، زمان، منبع و داده‌های فنی ثبت‌شده برای این رخداد.
                </DialogDescription>
              </div>
              <Button type="button" size="icon" variant="ghost" aria-label="بستن" onClick={onClose}>
                <X aria-hidden="true" />
              </Button>
            </header>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={LEVEL_STYLES[item.level]}>
                {levelMeta[item.level].label}
              </Badge>
              <Badge variant="outline">{categoryLabels[item.category]}</Badge>
              {item.statusCode ? <Badge variant="outline">HTTP {item.statusCode}</Badge> : null}
              {lifecycle ? (
                <Badge
                  variant="outline"
                  className={
                    lifecycle.color === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : lifecycle.color === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-950'
                        : 'border-sky-200 bg-sky-50 text-sky-900'
                  }
                >
                  {lifecycle.label}
                </Badge>
              ) : null}
              {onRetry && retryableJob ? (
                <Button type="button" size="sm" variant="outline" onClick={() => onRetry(item)}>
                  <RotateCw aria-hidden="true" />
                  اجرای دوبارهٔ job
                </Button>
              ) : null}
            </div>

            <Card className="bg-muted/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">توضیح رخداد</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm leading-7 text-muted-foreground">
                <p>{sourceExplanation(item)}</p>
                <p>{errorImpactText(item)}</p>
                <p>{humanFailureExplanation(item)}</p>
              </CardContent>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2">
              <DetailValue label="منبع فنی" value={item.source} dir="ltr" />
              <DetailValue label="Fingerprint" value={item.fingerprint || 'ثبت نشده'} dir="ltr" />
              {item.route ? (
                <div className="sm:col-span-2">
                  <DetailValue
                    label="مسیر درگیر"
                    value={(item.method ? item.method + ' ' : '') + item.route}
                    dir="ltr"
                  />
                </div>
              ) : null}
            </div>

            {item.requestId || item.sessionId || item.ip || item.userAgent ? (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">ردیابی درخواست</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 border-t pt-4 sm:grid-cols-2">
                  {(
                    [
                      ['Request ID', item.requestId],
                      ['Session ID', item.sessionId],
                      ['IP', item.ip],
                      ['User-Agent', item.userAgent],
                    ] as Array<[string, string | undefined]>
                  ).map(([label, value]) =>
                    value ? <DetailValue key={label} label={label} value={value} dir="ltr" /> : null,
                  )}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">پیام اصلی خطا</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap break-words border-t pt-4 text-sm">
                {item.message}
              </CardContent>
            </Card>

            {responseJson !== undefined || requestJson !== undefined ? (
              <section className="space-y-2">
                <h3 className="text-sm font-bold">تبادل JSON با سرویس</h3>
                {(
                  [
                    ['درخواست ارسال‌شده', requestJson],
                    ['پاسخ دریافت‌شده', responseJson],
                  ] as Array<[string, unknown]>
                ).map(([label, value]) =>
                  value === undefined ? null : (
                    <LogJsonPanel key={label} label={label} value={value} />
                  ),
                )}
              </section>
            ) : null}

            {item.rawPayload !== undefined ? (
              <LogJsonPanel label="Payload خام ثبت‌شده" value={item.rawPayload} />
            ) : null}
            <LogJsonPanel label="کل گزارش JSON" value={item} />

            <section className="space-y-3">
              <h3 className="text-sm font-bold">جزئیات قابل خواندن</h3>
              {details.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {details.map((entry) => (
                    <Card key={entry.key}>
                      <CardContent className="space-y-2 p-3">
                        <p className="text-xs text-muted-foreground">{entry.label}</p>
                        <div className="flex items-start gap-2">
                          <p className="min-w-0 flex-1 break-words text-sm font-semibold">
                            {entry.value}
                          </p>
                          <CopyValueButton value={metadata?.[entry.key]} label={entry.label} />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  جزئیات metadata برای این خطا ثبت نشده است.
                </p>
              )}
            </section>

            {item.stack ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Stack فنی</CardTitle>
                </CardHeader>
                <CardContent className="max-h-64 overflow-auto border-t bg-muted/40 pt-4">
                  <pre dir="ltr" className="m-0 whitespace-pre-wrap break-all font-mono text-xs">
                    {item.stack}
                  </pre>
                </CardContent>
              </Card>
            ) : null}
            {item.resolvedNote ? (
              <Card className="border-emerald-200 bg-emerald-50/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-emerald-900">توضیح حل شدن</CardTitle>
                </CardHeader>
                <CardContent className="border-t pt-3 text-sm">
                  {formatDiagnosticValue(item.resolvedNote)}
                </CardContent>
              </Card>
            ) : null}
            <p className="text-xs text-muted-foreground">
              ثبت: {formatDate(item.createdAt)} | آخرین تغییر: {formatDate(item.updatedAt)}
            </p>
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onClose}>
              بستن
            </Button>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
