'use client';

import { Download, Printer, Trash2, Trash } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { resolveLabelCode } from '../label-markup';
import { CODE_SOURCE_LABELS } from '../label-presets';
import type { LabelQueueItem, LabelSettings, LabelVariantRow } from '../labels-types';

type Props = {
  queue: LabelQueueItem[];
  settings: LabelSettings;
  totalLabels: number;
  issues: { item: LabelVariantRow; issue: string }[];
  printing: boolean;
  setCopies: (variantId: string, copies: number) => void;
  removeFromQueue: (variantId: string) => void;
  clearQueue: () => void;
  print: () => void;
  downloadHtml: () => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function variantTraits(item: LabelVariantRow) {
  const parts = item.attributes.map((attr) => `${attr.label || attr.key}: ${attr.value}`);
  if (item.colorName && !item.attributes.some((attr) => attr.value === item.colorName)) {
    parts.unshift(`رنگ: ${item.colorName}`);
  }
  return parts.join(' · ');
}

function QueueRow({
  entry,
  code,
  onCopies,
  onRemove,
}: {
  entry: LabelQueueItem;
  code: string;
  onCopies: (value: number) => void;
  onRemove: () => void;
}) {
  const traits = variantTraits(entry.item);
  const copiesId = `label-copies-${entry.item.variantId}`;

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={entry.item.title}>
          {entry.item.title}
        </p>
        <p className={`mt-1 text-xs leading-5 ${traits ? 'text-muted-foreground' : 'text-amber-700'}`}>
          {traits || 'واریانت بدون ویژگی ثبت‌شده'}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge
            variant="outline"
            className={`max-w-full break-all [direction:ltr] ${code ? '' : 'border-destructive text-destructive'}`}
          >
            {code || 'کد ندارد'}
          </Badge>
          {entry.item.sku ? (
            <Badge variant="outline" className="max-w-full break-all [direction:ltr]">
              SKU {entry.item.sku}
            </Badge>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-end gap-2">
        <div className="grid w-24 gap-1">
          <Label htmlFor={copiesId} className="text-xs">تعداد</Label>
          <Input
            id={copiesId}
            className="h-9 text-center"
            type="number"
            value={entry.copies}
            min={1}
            max={999}
            onChange={(event) => onCopies(Number(event.target.value))}
          />
        </div>
        <Button size="icon" variant="ghost" aria-label="حذف از صف" onClick={onRemove}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </div>
    </div>
  );
}

export default function LabelQueuePanel(props: Props) {
  const { queue, settings, issues } = props;
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">صف چاپ</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {fa(queue.length)} قلم · {fa(props.totalLabels)} لیبل · کد:{' '}
              {CODE_SOURCE_LABELS[settings.codeSource]}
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
            <AlertTitle>{fa(issues.length)} قلم بدون کد قابل چاپ</AlertTitle>
            <AlertDescription>
              {issues[0].issue} — مثلاً «{issues[0].item.title}». می‌توانید منبع کد را عوض کنید یا
              این اقلام را از صف بردارید؛ بقیه بدون مشکل چاپ می‌شوند.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2">
          {queue.map((entry) => (
            <QueueRow
              key={entry.item.variantId}
              entry={entry}
              code={resolveLabelCode(entry.item, settings.codeSource)}
              onCopies={(value) => props.setCopies(entry.item.variantId, value)}
              onRemove={() => props.removeFromQueue(entry.item.variantId)}
            />
          ))}
          {queue.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              از فهرست سمت راست کالا اضافه کنید یا از تب «لیبل‌خوان» بارکد بزنید.
            </p>
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Button size="lg" disabled={!props.totalLabels || props.printing} onClick={props.print}>
            <Printer className="size-4" />
            چاپ {props.totalLabels ? `${fa(props.totalLabels)} لیبل` : ''}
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
