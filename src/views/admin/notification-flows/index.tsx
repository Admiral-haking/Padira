'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Network } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useUrlNumberState, useUrlStringState } from '@/hooks/use-url-list-state';
import { requestJson } from '@/utils/axios-request';

type StatusFilter = 'all' | 'sent' | 'skipped' | 'failed';
type EventFilter = 'all' | 'order_confirmation' | 'shipment_tracking' | 'review_request';

type NotificationFlowItem = {
  _id: string;
  event: 'order_confirmation' | 'shipment_tracking' | 'review_request';
  channel: 'sms';
  status: 'sent' | 'skipped' | 'failed';
  recipient?: string;
  entityType?: string;
  entityId?: string;
  dedupeKey?: string;
  reason?: string;
  createdAt: string;
};

type ListResponse = {
  data?: {
    items: NotificationFlowItem[];
    total: number;
    page: number;
    limit: number;
    sentTotal: number;
    failedTotal: number;
  };
  error?: string;
};

const STATUS_LABEL: Record<NotificationFlowItem['status'], string> = {
  sent: 'ارسال شد',
  skipped: 'رد شد',
  failed: 'ناموفق',
};

const EVENT_LABEL: Record<NotificationFlowItem['event'], string> = {
  order_confirmation: 'تایید سفارش',
  shipment_tracking: 'رهگیری ارسال',
  review_request: 'دعوت نظر',
};

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'همه' },
  { value: 'sent', label: 'ارسال شد' },
  { value: 'skipped', label: 'رد شد' },
  { value: 'failed', label: 'ناموفق' },
];

const EVENT_FILTERS: { value: EventFilter; label: string }[] = [
  { value: 'all', label: 'همه رویدادها' },
  { value: 'order_confirmation', label: 'تایید سفارش' },
  { value: 'shipment_tracking', label: 'رهگیری ارسال' },
  { value: 'review_request', label: 'دعوت نظر' },
];

function statusBadgeClass(status: NotificationFlowItem['status']) {
  if (status === 'sent') return 'border-success/40 bg-success/5 text-success';
  if (status === 'skipped') return 'border-warning/40 bg-warning/5 text-warning-foreground';
  return 'border-destructive/40 bg-destructive/5 text-destructive';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return '—';
  }
}

export default function NotificationFlowsView() {
  const [status, setStatus] = useUrlStringState<StatusFilter>('status', {
    defaultValue: 'all',
    validate: (value): value is StatusFilter =>
      value === 'all' || value === 'sent' || value === 'skipped' || value === 'failed',
  });
  const [event, setEvent] = useUrlStringState<EventFilter>('event', {
    defaultValue: 'all',
    validate: (value): value is EventFilter =>
      value === 'all' ||
      value === 'order_confirmation' ||
      value === 'shipment_tracking' ||
      value === 'review_request',
  });
  const [page, setPage] = useUrlNumberState('page');
  const [data, setData] = useState<ListResponse['data']>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (status !== 'all') params.set('status', status);
    if (event !== 'all') params.set('event', event);
    const result = await requestJson<ListResponse>(
      `/api/admin/notification-flows?${params.toString()}`,
      { credentials: 'include' },
    );
    if (result.error || !result.data) {
      setError('بارگیری فهرست فلوهای اعلان ناموفق بود.');
      setData(undefined);
    } else {
      setData(result.data);
    }
    setLoading(false);
  }, [page, status, event]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = useCallback(() => {
    const params = new URLSearchParams({ export: 'csv' });
    if (status !== 'all') params.set('status', status);
    if (event !== 'all') params.set('event', event);
    window.open(`/api/admin/notification-flows?${params.toString()}`, '_blank');
  }, [status, event]);

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <main className="container mx-auto max-w-6xl space-y-5 px-4 py-5 md:space-y-6 md:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Network aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <h1 className="text-lg font-extrabold">فلوهای اعلان رفتاری</h1>
            <p className="text-sm text-muted-foreground">گزارش ارسال و نتیجهٔ پیام‌های رویدادی</p>
          </div>
        </div>

        {data ? (
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="border-success/40 text-success">
              {data.sentTotal.toLocaleString('fa-IR')} ارسال موفق
            </Badge>
            <Badge variant="outline" className="border-destructive/40 text-destructive">
              {data.failedTotal.toLocaleString('fa-IR')} ناموفق
            </Badge>
          </div>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={!data || data.total === 0}
          className="shrink-0"
        >
          <Download aria-hidden="true" />
          خروجی CSV
        </Button>
      </header>

      <section className="space-y-3" aria-label="فیلترهای فلوهای اعلان">
        <div role="group" aria-label="فیلتر رویداد" className="flex flex-wrap gap-2">
          {EVENT_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              type="button"
              size="sm"
              variant={event === filter.value ? 'default' : 'outline'}
              aria-pressed={event === filter.value}
              onClick={() => {
                setEvent(filter.value);
                setPage(1);
              }}
            >
              {filter.label}
            </Button>
          ))}
        </div>

        <div role="group" aria-label="فیلتر وضعیت" className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              type="button"
              size="sm"
              variant={status === filter.value ? 'default' : 'outline'}
              aria-pressed={status === filter.value}
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </section>

      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {error}
        </Alert>
      ) : null}

      <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
        {loading ? (
          <div role="status" aria-live="polite" className="grid min-h-56 place-items-center">
            <span className="size-7 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
            <span className="sr-only">در حال بارگیری</span>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="grid min-h-56 place-items-center p-8 text-center text-sm text-muted-foreground">
            فلوئی برای نمایش وجود ندارد.
          </div>
        ) : (
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>رویداد</TableHead>
                  <TableHead>کانال</TableHead>
                  <TableHead>گیرنده</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead>علت/پیام</TableHead>
                  <TableHead>موجودیت</TableHead>
                  <TableHead>زمان</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item._id}>
                    <TableCell className="font-medium">{EVENT_LABEL[item.event]}</TableCell>
                    <TableCell>{item.channel.toUpperCase()}</TableCell>
                    <TableCell dir="ltr" className="text-start">
                      {item.recipient || '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusBadgeClass(item.status)}>
                        {STATUS_LABEL[item.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-64 whitespace-normal">
                      {item.reason || '—'}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <p>{item.entityType || '—'}</p>
                        <p dir="ltr" className="text-start text-xs text-muted-foreground">
                          {item.entityId || '—'}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(item.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>

      {data && pageCount > 1 ? (
        <nav aria-label="صفحه‌بندی فلوها" className="flex items-center justify-center gap-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1 || loading}
          >
            صفحهٔ قبل
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            صفحهٔ {page.toLocaleString('fa-IR')} از {pageCount.toLocaleString('fa-IR')}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPage(page + 1)}
            disabled={page >= pageCount || loading}
          >
            صفحهٔ بعد
          </Button>
        </nav>
      ) : null}
    </main>
  );
}
