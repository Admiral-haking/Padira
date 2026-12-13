'use client';

import { Download, Printer, Trash2, Trash } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { OrderLabelRow, OrderQueueItem } from '../labels-types';

type Props = {
  queue: OrderQueueItem[];
  totalLabels: number;
  issues: OrderLabelRow[];
  printing: boolean;
  setCopies: (orderId: string, copies: number) => void;
  removeFromQueue: (orderId: string) => void;
  clearQueue: () => void;
  print: () => void;
  downloadHtml: () => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

export default function OrderQueuePanel(props: Props) {
  const { queue, issues } = props;
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">صف چاپ بارنامه</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {fa(queue.length)} سفارش · {fa(props.totalLabels)} بارنامه
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={!queue.length}
            onClick={props.clearQueue}
          >
            <Trash className="size-4" />
            خالی کردن
          </Button>
        </div>

        {issues.length ? (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <p className="font-semibold">{fa(issues.length)} سفارش نشانی یا نام گیرنده ندارد</p>
            <p className="mt-1 text-xs leading-5">
              مثلاً {issues[0].number} — روی بارنامه جای گیرنده خالی می‌ماند.
            </p>
          </Alert>
        ) : null}

        <div className="space-y-2">
          {queue.map((entry) => {
            const copiesId = `order-label-copies-${entry.order.orderId}`;
            return (
              <div
                key={entry.order.orderId}
                className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold [direction:ltr]">{entry.order.number}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {entry.order.recipient.name || '—'}
                  </p>
                </div>
                {entry.order.payOnDelivery ? (
                  <Badge className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    COD
                  </Badge>
                ) : null}
                <div className="grid w-24 gap-1">
                  <Label htmlFor={copiesId} className="text-xs">تعداد</Label>
                  <Input
                    id={copiesId}
                    className="h-9 text-center"
                    type="number"
                    value={entry.copies}
                    min={1}
                    max={99}
                    onChange={(event) =>
                      props.setCopies(entry.order.orderId, Number(event.target.value))
                    }
                  />
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`حذف سفارش ${entry.order.number} از صف`}
                  onClick={() => props.removeFromQueue(entry.order.orderId)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            );
          })}
          {queue.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              از فهرست سفارش‌ها انتخاب کنید.
            </p>
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Button
            size="lg"
            disabled={!props.totalLabels || props.printing}
            onClick={props.print}
          >
            <Printer className="size-4" />
            چاپ {props.totalLabels ? `${fa(props.totalLabels)} بارنامه` : ''}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="whitespace-nowrap"
            disabled={!props.totalLabels}
            onClick={props.downloadHtml}
          >
            <Download className="size-4" />
            ذخیرهٔ فایل
          </Button>
        </div>
      </div>
    </div>
  );
}
