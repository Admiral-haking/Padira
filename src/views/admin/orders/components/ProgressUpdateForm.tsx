'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

import { changeInvoiceProgressAction } from '@/app/admin/orders/[id]/actions';
import { INVOICE_PROGRESS_STATES, type InvoiceProgressState } from '@/orders/constants/progress';
import { PROGRESS_LABELS, STATUS_LABELS, type InvoiceStatus } from '../constants';

const stepDateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export interface InvoiceProgressView {
  current?: InvoiceProgressState;
  inProgressAt?: string;
  packagedPostedAt?: string;
  orderFinishedAt?: string;
  packagedPostedTrackingNumber?: string;
}

interface ProgressUpdateFormProps {
  invoiceId: string;
  status: InvoiceStatus;
  progress?: InvoiceProgressView | null;
  isFrozen: boolean;
  freezeDeadline?: string;
  onProgressChange?: (state: InvoiceProgressState) => void;
}

export default function ProgressUpdateForm({
  invoiceId,
  status,
  progress,
  isFrozen,
  freezeDeadline,
  onProgressChange,
}: ProgressUpdateFormProps) {
  const [currentProgress, setCurrentProgress] = useState<InvoiceProgressState | undefined>(
    progress?.current,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setCurrentProgress(progress?.current);
  }, [progress?.current]);

  const canEdit = status === 'paid' && !isFrozen;
  const updateProgress = changeInvoiceProgressAction.bind(null, invoiceId);
  const currentIndex = currentProgress ? INVOICE_PROGRESS_STATES.indexOf(currentProgress) : -1;

  const stepDates = useMemo(
    () => ({
      'in-progress': progress?.inProgressAt,
      'packaged-posted': progress?.packagedPostedAt,
      'order-finished': progress?.orderFinishedAt,
    }),
    [progress?.inProgressAt, progress?.packagedPostedAt, progress?.orderFinishedAt],
  );

  const formatStepDate = (value?: string) => {
    if (!value) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return undefined;
    return stepDateFormatter.format(date);
  };

  const handleChange = (next: InvoiceProgressState) => {
    if (!canEdit) {
      return;
    }

    let trackingCode: string | undefined;

    if (next === 'packaged-posted') {
      const defaultValue = progress?.packagedPostedTrackingNumber ?? '';
      const input = window.prompt('شماره پیگیری پستی را وارد کنید', defaultValue);
      if (input === null) {
        return;
      }
      const trimmed = input.trim();
      if (!trimmed) {
        alert('لطفاً شماره پیگیری معتبر وارد کنید.');
        return;
      }
      trackingCode = trimmed;
    } else if (next === currentProgress) {
      return;
    }

    const confirm = window.confirm('از تغییر مرحله سفارش مطمئن هستید؟');
    if (!confirm) {
      return;
    }

    startTransition(async () => {
      setError(null);
      const result = await updateProgress(next, trackingCode);
      if (!result.ok) {
        const reason = result.reason;
        let message = 'امکان به‌روزرسانی مرحله سفارش وجود ندارد.';
        if (reason === 'tracking_code_required') {
          message = 'ثبت شماره پیگیری پستی الزامی است.';
        } else if (reason === 'status_not_paid') {
          message = 'تنها سفارش‌های پرداخت‌شده قابل به‌روزرسانی هستند.';
        } else if (reason === 'invoice_frozen') {
          message = 'به دلیل گذشت بیش از یک ماه از ارسال، امکان تغییر وجود ندارد.';
        }
        setError(message);
        return;
      }
      setCurrentProgress(next);
      onProgressChange?.(next);
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-muted-foreground">پیگیری مراحل سفارش</h3>
        <p className="text-xs text-muted-foreground">وضعیت سفارش: {STATUS_LABELS[status]}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {INVOICE_PROGRESS_STATES.map((state, index) => {
          const reached = currentIndex >= index;
          const isClickable = canEdit && index <= currentIndex + 1;
          const label = PROGRESS_LABELS[state];
          const optional = formatStepDate(stepDates[state]);
          return (
            <button
              key={state}
              type="button"
              className={cn(
                'flex min-h-24 flex-col items-start gap-1 rounded-lg border p-3 text-start transition-colors',
                reached ? 'border-primary/40 bg-primary/5' : 'border-border bg-card',
                isClickable && !isPending && 'hover:border-primary hover:bg-accent',
              )}
              onClick={() => handleChange(state)}
              disabled={!isClickable || isPending || (reached && index < currentIndex)}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    'flex size-6 items-center justify-center rounded-full text-xs font-bold',
                    reached
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {index + 1}
                </span>
                <span className="text-sm font-semibold">{label.title}</span>
              </span>
              <span className="text-xs text-muted-foreground">{label.helper}</span>
              {optional ? (
                <span className="text-[11px] text-muted-foreground">{optional}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      {isPending ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          در حال به‌روزرسانی مرحله سفارش...
        </div>
      ) : null}
      {progress?.packagedPostedTrackingNumber ? (
        <Alert className="border-success/30 bg-success/5 text-success-foreground">
          شماره پیگیری پستی: {progress.packagedPostedTrackingNumber}
        </Alert>
      ) : null}
      {!canEdit ? (
        <Alert className="border-info/30 bg-info/5 text-info-foreground">
          {isFrozen
            ? freezeDeadline
              ? `این سفارش از ${freezeDeadline} قفل شده و قابل ویرایش نیست.`
              : 'این سفارش به دلیل گذشت بیش از یک ماه از ارسال قفل شده است.'
            : 'تنها سفارش‌های پرداخت‌شده قابل به‌روزرسانی هستند.'}
        </Alert>
      ) : (
        <p className="text-xs text-muted-foreground">
          برای تغییر مرحله بعدی روی آن کلیک کنید. امکان بازگشت به مراحل قبلی وجود ندارد.
        </p>
      )}
      {error ? (
        <Alert className="border-destructive/30 bg-destructive/5 text-destructive">{error}</Alert>
      ) : null}
    </div>
  );
}
