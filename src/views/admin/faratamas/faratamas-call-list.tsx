import { LoaderCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type CallItem = {
  providerCallId: string;
  phoneNumber?: string;
  direction: string;
  status: string;
  providerCallDate?: string;
  durationSeconds?: number;
  talkSeconds?: number;
  extensionNumber?: string;
  hasRecording?: boolean;
};

const directionLabels: Record<string, string> = {
  incoming: 'ورودی',
  outgoing: 'خروجی',
  internal: 'داخلی',
  unknown: 'نامشخص',
};

const statusLabels: Record<string, string> = {
  answered: 'پاسخ داده‌شده',
  no_answer: 'بی‌پاسخ',
  busy: 'مشغول',
  failed: 'ناموفق',
  cancelled: 'لغوشده',
  unknown: 'نامشخص',
};

function duration(value?: number) {
  if (!Number.isFinite(value)) return '—';
  const seconds = Math.max(0, Math.round(value ?? 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function callStatusClass(status: string) {
  if (status === 'answered') return 'border-success/40 text-success';
  if (status === 'failed') return 'border-destructive/40 text-destructive';
  return 'text-muted-foreground';
}

function CallRow({ call }: { call: CallItem }) {
  return (
    <Card className="gap-3 rounded-xl border-border p-4 shadow-none sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h3 dir="ltr" className="text-start font-bold">
          {call.phoneNumber || 'شماره مخفی'}
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          {call.providerCallDate || 'تاریخ نامشخص'} · داخلی {call.extensionNumber || '—'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">
          {directionLabels[call.direction] || directionLabels.unknown}
        </Badge>
        <Badge variant="outline" className={callStatusClass(call.status)}>
          {statusLabels[call.status] || statusLabels.unknown}
        </Badge>
        <span className="text-sm">
          مدت {duration(call.durationSeconds)} / مکالمه {duration(call.talkSeconds)}
        </span>
        {call.hasRecording ? (
          <Button asChild size="sm" variant="outline">
            <a
              href={`/api/admin/faratamas/recordings/${encodeURIComponent(call.providerCallId)}`}
              target="_blank"
              rel="noreferrer"
            >
              پخش ضبط
            </a>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

type FaratamasCallListProps = {
  calls: CallItem[];
  from: string;
  to: string;
  loading: boolean;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onRefresh: () => void;
};

export function FaratamasCallList({
  calls,
  from,
  to,
  loading,
  onFromChange,
  onToChange,
  onRefresh,
}: FaratamasCallListProps) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="faratamas-from">از تاریخ (میلادی)</Label>
          <Input
            id="faratamas-from"
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            placeholder="YYYY-MM-DD"
            dir="ltr"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="faratamas-to">تا تاریخ (میلادی)</Label>
          <Input
            id="faratamas-to"
            value={to}
            onChange={(event) => onToChange(event.target.value)}
            placeholder="YYYY-MM-DD"
            dir="ltr"
          />
        </div>
        <Button type="button" onClick={onRefresh} disabled={loading}>
          {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          به‌روزرسانی
        </Button>
      </div>

      {loading && calls.length === 0 ? (
        <div role="status" className="grid min-h-32 place-items-center text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-primary" />
          <span className="sr-only">در حال بارگیری تماس‌ها</span>
        </div>
      ) : calls.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          تماسی برای نمایش وجود ندارد.
        </p>
      ) : (
        <div className="space-y-3">
          {calls.map((call) => (
            <CallRow key={call.providerCallId} call={call} />
          ))}
        </div>
      )}
    </div>
  );
}

export function FaratamasJsonPanel({ value, fallback }: { value: unknown; fallback: unknown }) {
  return (
    <pre
      dir="ltr"
      className="max-h-[520px] overflow-auto rounded-lg bg-muted p-4 text-left font-mono text-xs leading-6"
    >
      {JSON.stringify(value ?? fallback, null, 2)}
    </pre>
  );
}
