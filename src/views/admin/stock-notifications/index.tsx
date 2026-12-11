'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellRing, Download, LoaderCircle, Send } from 'lucide-react';
import { toast } from 'sonner';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUrlNumberState, useUrlStringState } from '@/hooks/use-url-list-state';
import { axiosRequest, requestJson } from '@/utils/axios-request';
import {
  FILTERS,
  KIND_LABEL,
  STATUS_LABEL,
  formatStockNotificationDate,
  type ListResponse,
  type StatusFilter,
  type StockNotificationItem,
} from './stock-notifications-model';

type PageItem = number | 'start-ellipsis' | 'end-ellipsis';

function getPageItems(page: number, pageCount: number): PageItem[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);

  const firstVisible = Math.max(2, page - 1);
  const lastVisible = Math.min(pageCount - 1, page + 1);
  const items: PageItem[] = [1];

  if (firstVisible > 2) items.push('start-ellipsis');
  for (let value = firstVisible; value <= lastVisible; value += 1) items.push(value);
  if (lastVisible < pageCount - 1) items.push('end-ellipsis');
  items.push(pageCount);

  return items;
}

const statusBadgeClasses: Record<StockNotificationItem['status'], string> = {
  pending: 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  notified: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  cancelled: 'border-border bg-muted text-muted-foreground',
};

export default function StockNotificationsView() {
  const [status, setStatus] = useUrlStringState<StatusFilter>('status', {
    defaultValue: 'pending',
    validate: (value): value is StatusFilter =>
      value === 'all' || value === 'pending' || value === 'notified' || value === 'cancelled',
  });
  const [page, setPage] = useUrlNumberState('page');
  const [data, setData] = useState<ListResponse['data']>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sendingId, setSendingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (status !== 'all') params.set('status', status);
    const result = await requestJson<ListResponse>(
      `/api/admin/stock-notifications?${params.toString()}`,
      { credentials: 'include' },
    );
    if (result.error || !result.data) {
      setError('بارگیری فهرست ناموفق بود.');
      setData(undefined);
    } else {
      setData(result.data);
    }
    setLoading(false);
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = useCallback(() => {
    const params = new URLSearchParams({ export: 'csv' });
    if (status !== 'all') params.set('status', status);
    window.open(`/api/admin/stock-notifications?${params.toString()}`, '_blank');
  }, [status]);

  const sendForProduct = useCallback(
    async (item: StockNotificationItem) => {
      setSendingId(item._id);
      const response = await axiosRequest('/api/admin/stock-notifications', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: item.productId }),
      });
      setSendingId('');
      if (response.ok) {
        const body = (await response.json().catch(() => null)) as {
          data?: { notified?: number };
        } | null;
        toast.success(`${(body?.data?.notified ?? 0).toLocaleString('fa-IR')} پیامک ارسال شد`);
        void load();
      } else {
        toast.error('ارسال ناموفق بود. قالب پیامک را بررسی کنید.');
      }
    },
    [load],
  );

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const pageItems = getPageItems(page, pageCount);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
      <div className="space-y-5">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary/10 text-secondary">
              <BellRing aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold sm:text-xl">درخواست‌های اطلاع موجودی</h1>
                {data ? (
                  <Badge variant="outline" className={statusBadgeClasses.pending}>
                    {data.pendingTotal.toLocaleString('fa-IR')} در انتظار
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                درخواست‌های مشتریان برای موجودشدن کالا یا کاهش قیمت.
              </p>
            </div>
          </div>
          <div className="sm:ms-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={!data || data.total === 0}
            >
              <Download aria-hidden="true" className="size-4" />
              خروجی CSV
            </Button>
          </div>
        </header>

        <Tabs
          value={status}
          onValueChange={(value) => {
            setStatus(value as StatusFilter);
            setPage(1);
          }}
        >
          <TabsList
            aria-label="فیلتر وضعیت درخواست‌ها"
            className="h-auto w-full justify-start overflow-x-auto sm:w-fit"
          >
            {FILTERS.map((filter) => (
              <TabsTrigger key={filter.value} value={filter.value} className="shrink-0">
                {filter.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {error ? (
          <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
            {error}
          </Alert>
        ) : null}

        <Card className="overflow-hidden rounded-xl border-border bg-card shadow-none">
          {loading ? (
            <CardContent className="flex min-h-56 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-secondary" />
              <span role="status">در حال بارگیری درخواست‌ها…</span>
            </CardContent>
          ) : !data || data.items.length === 0 ? (
            <CardContent className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
              <BellRing aria-hidden="true" className="size-8 text-muted-foreground/60" />
              <p className="font-semibold">درخواستی برای نمایش وجود ندارد.</p>
              <p className="text-sm text-muted-foreground">
                با تغییر فیلتر، وضعیت‌های دیگر را ببینید.
              </p>
            </CardContent>
          ) : (
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>کالا</TableHead>
                    <TableHead>نوع درخواست</TableHead>
                    <TableHead>شمارهٔ موبایل</TableHead>
                    <TableHead>قیمت هدف</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead>تاریخ درخواست</TableHead>
                    <TableHead>تاریخ اطلاع</TableHead>
                    <TableHead className="text-center">اقدام</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((item) => (
                    <TableRow key={item._id}>
                      <TableCell className="min-w-40 font-medium">
                        {item.productTitle || item.productSlug}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {KIND_LABEL[item.kind === 'price_drop' ? 'price_drop' : 'stock']}
                        </Badge>
                      </TableCell>
                      <TableCell dir="ltr" className="whitespace-nowrap text-start tabular-nums">
                        {item.phone}
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {item.kind === 'price_drop' && item.targetPrice
                          ? `${item.targetPrice.toLocaleString('fa-IR')} تومان`
                          : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusBadgeClasses[item.status]}>
                          {STATUS_LABEL[item.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatStockNotificationDate(item.createdAt)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatStockNotificationDate(item.notifiedAt)}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.status === 'pending' ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={sendingId === item._id}
                            onClick={() => void sendForProduct(item)}
                          >
                            <Send aria-hidden="true" className="size-4" />
                            {sendingId === item._id ? 'در حال ارسال…' : 'ارسال اطلاع'}
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          )}
        </Card>

        {pageCount > 1 ? (
          <Pagination aria-label="صفحه‌های درخواست‌های اطلاع موجودی">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  aria-disabled={page <= 1}
                  className={page <= 1 ? 'pointer-events-none opacity-50' : ''}
                  onClick={(event) => {
                    event.preventDefault();
                    if (page > 1) setPage(page - 1);
                  }}
                />
              </PaginationItem>
              {pageItems.map((item) =>
                typeof item === 'number' ? (
                  <PaginationItem key={item}>
                    <PaginationLink
                      href="#"
                      isActive={item === page}
                      onClick={(event) => {
                        event.preventDefault();
                        setPage(item);
                      }}
                    >
                      {item.toLocaleString('fa-IR')}
                    </PaginationLink>
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  aria-disabled={page >= pageCount}
                  className={page >= pageCount ? 'pointer-events-none opacity-50' : ''}
                  onClick={(event) => {
                    event.preventDefault();
                    if (page < pageCount) setPage(page + 1);
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        ) : null}
      </div>
    </main>
  );
}
