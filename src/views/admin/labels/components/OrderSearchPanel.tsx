'use client';

import { Check, CreditCard, ListPlus, Plus, RefreshCw, Search, Truck } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { OrderLabelRow } from '../labels-types';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  pendingOnly: boolean;
  setPendingOnly: (value: boolean) => void;
  results: OrderLabelRow[];
  total: number;
  isLoading: boolean;
  isValidating: boolean;
  error: unknown;
  refresh: () => void;
  queuedIds: Set<string>;
  addToQueue: (order: OrderLabelRow) => void;
  addAll: (orders: OrderLabelRow[]) => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function OrderRow({
  order,
  queued,
  onAdd,
}: {
  order: OrderLabelRow;
  queued: boolean;
  onAdd: () => void;
}) {
  const place = [order.recipient.city, order.recipient.state].filter(Boolean).join('، ');

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${queued ? 'border-primary/40 bg-primary/5' : 'bg-card'}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-extrabold [direction:ltr]">{order.number}</span>
          <span className="truncate text-sm" title={order.recipient.name}>
            {order.recipient.name || '—'}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {place ? <span className="text-xs text-muted-foreground">{place}</span> : null}
          <Badge variant="outline">{fa(order.itemCount)} قلم</Badge>
          {order.transportName ? (
            <Badge variant="outline" className="gap-1">
              <Truck className="size-3" />
              {order.transportName}
            </Badge>
          ) : null}
          {order.payOnDelivery ? (
            <Badge className="gap-1 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <CreditCard className="size-3" />
              پرداخت در محل
            </Badge>
          ) : null}
          {!order.recipient.address ? (
            <Badge variant="destructive">بدون نشانی</Badge>
          ) : null}
        </div>
      </div>
      <Button
        size="icon"
        variant="ghost"
        aria-label={queued ? 'افزودن نسخهٔ دیگر به صف' : 'افزودن به صف چاپ'}
        onClick={onAdd}
      >
        {queued ? <Check className="size-4 text-primary" /> : <Plus className="size-4" />}
      </Button>
    </div>
  );
}

export default function OrderSearchPanel(props: Props) {
  const { results, queuedIds, addToQueue, addAll } = props;
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-9"
            aria-label="جستجوی سفارش"
            value={props.query}
            onChange={(event) => props.setQuery(event.target.value)}
            placeholder="شمارهٔ سفارش، نام گیرنده، تلفن، شهر یا کد رهگیری…"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="label-pending-orders-only"
              checked={props.pendingOnly}
              onChange={(event) => props.setPendingOnly(event.target.checked)}
            />
            <Label htmlFor="label-pending-orders-only">فقط ارسال‌نشده‌ها</Label>
          </div>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="outline"
            disabled={!results.length}
            onClick={() => addAll(results)}
          >
            <ListPlus className="size-4" />
            افزودن همه
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="بارگذاری دوبارهٔ سفارش‌ها"
            onClick={props.refresh}
            disabled={props.isValidating}
          >
            <RefreshCw className={`size-4 ${props.isValidating ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {props.isLoading || props.isValidating ? (
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
          </div>
        ) : null}
        {Boolean(props.error) ? (
          <Alert className="border-destructive/40 text-destructive">
            {(props.error as Error)?.message ?? 'خطا در دریافت سفارش‌ها.'}
          </Alert>
        ) : null}

        <p className="text-xs text-muted-foreground">
          {fa(results.length)} از {fa(props.total)} سفارش
        </p>

        <div className="max-h-[460px] space-y-2 overflow-y-auto pe-1">
          {results.map((order) => (
            <OrderRow
              key={order.orderId}
              order={order}
              queued={queuedIds.has(order.orderId)}
              onAdd={() => addToQueue(order)}
            />
          ))}
          {!props.isLoading && results.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              سفارشی با این مشخصات پیدا نشد.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
