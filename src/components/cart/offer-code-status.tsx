'use client';

import { CheckCircle2, CircleAlert, Info, LoaderCircle, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { OfferCodeCheckResult } from '@/app/(public)/cart/actions';

type OfferCodeStatusProps = {
  result: OfferCodeCheckResult;
  isChecking: boolean;
  onRemove: () => void;
};

const restrictionTone = {
  success: 'border-emerald-600/30 bg-emerald-600/5 text-emerald-800 dark:text-emerald-300',
  warning: 'border-amber-600/30 bg-amber-500/5 text-amber-900 dark:text-amber-200',
};

const statusTone = {
  success: 'border-emerald-600/30 bg-emerald-600/5 text-emerald-800 dark:text-emerald-300',
  warning: 'border-amber-600/30 bg-amber-500/5 text-amber-900 dark:text-amber-200',
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
};

/** The rules of the code, as wrapping chips so a long list never overflows on a phone. */
function RestrictionChips({ labels, tone }: { labels: string[]; tone: 'success' | 'warning' }) {
  if (!labels.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {labels.map((label) => (
        <Badge
          key={label}
          variant="outline"
          className={cn(
            'h-auto max-w-full whitespace-normal rounded-lg px-2 py-1 text-[11px] leading-5',
            restrictionTone[tone],
          )}
        >
          {label}
        </Badge>
      ))}
    </div>
  );
}

function StatusShell({
  tone,
  icon,
  stale,
  children,
}: {
  tone: 'success' | 'warning' | 'error';
  icon: ReactNode;
  stale?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'mt-3 flex gap-3 rounded-xl border p-3 transition-opacity',
        statusTone[tone],
        stale && 'opacity-55',
      )}
    >
      <span className="flex shrink-0 pt-0.5" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export default function OfferCodeStatus({ result, isChecking, onRemove }: OfferCodeStatusProps) {
  // While re-checking, the previous verdict stays on screen dimmed: replacing it
  // with a spinner on every quantity tick would make the panel flash.
  if (isChecking && result.status === 'idle') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
      >
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        <span>در حال بررسی کد تخفیف...</span>
      </div>
    );
  }

  if (result.status === 'idle') return null;

  if (result.status === 'error') {
    return (
      <StatusShell tone="error" stale={isChecking} icon={<CircleAlert className="size-4" />}>
        <p className="text-xs font-bold">{result.message}</p>
      </StatusShell>
    );
  }

  if (result.status === 'applied') {
    return (
      <StatusShell tone="success" stale={isChecking} icon={<CheckCircle2 className="size-4" />}>
        <p className="text-xs font-extrabold">کد «{result.code}» اعمال شد.</p>
        {result.discountLabel ? (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {result.discountLabel} از مبلغ سفارش کم شد.
          </p>
        ) : null}
        {result.transportFree ? (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Truck className="size-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            هزینه ارسال رایگان شد.
          </p>
        ) : null}
        <RestrictionChips labels={result.restrictions} tone="success" />
      </StatusShell>
    );
  }

  return (
    <StatusShell tone="warning" stale={isChecking} icon={<Info className="size-4" />}>
      <p className="text-xs font-extrabold">{result.message}</p>
      {result.hint ? (
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{result.hint}</p>
      ) : null}
      <RestrictionChips labels={result.restrictions} tone="warning" />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onRemove}
        className="mt-1 min-h-10 px-2 font-bold"
      >
        حذف کد
      </Button>
    </StatusShell>
  );
}
