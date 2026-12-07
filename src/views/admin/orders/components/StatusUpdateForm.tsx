'use client';

import { useState, useTransition } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';

import { changeInvoiceStatusAction } from '@/app/admin/orders/[id]/actions';
import { INVOICE_STATUSES, STATUS_LABELS, type InvoiceStatus } from '../constants';

/**
 * Now that any status can be corrected in either direction, the interesting
 * failures are the ones the transition itself refuses — above all a revival that
 * cannot re-take stock which has since sold. "امکان تغییر وضعیت وجود ندارد" gave
 * the admin nothing to act on in that case.
 */
function resolveStatusError(reason?: string): string {
  switch (reason) {
    case 'insufficient_inventory':
      return 'موجودی کافی برای برگشت این سفارش به انبار وجود ندارد؛ ابتدا موجودی واریانت را اصلاح کنید.';
    case 'variant_not_found':
    case 'product_not_found':
      return 'محصول یا واریانت این سفارش دیگر در کاتالوگ نیست.';
    case 'invalid_inventory_configuration':
      return 'تنظیمات موجودی این واریانت نامعتبر است.';
    case 'inventory_frozen':
      return 'موجودی این واریانت قفل است.';
    case 'invoice_frozen':
      return 'این سفارش به دلیل گذشت بیش از یک ماه از تکمیل، قفل شده است.';
    case 'transition_in_progress':
      return 'یک تغییر وضعیت دیگر روی این سفارش در حال انجام است؛ چند لحظه بعد دوباره تلاش کنید.';
    case 'not_found':
      return 'سفارش پیدا نشد.';
    default:
      return 'امکان تغییر وضعیت وجود ندارد.';
  }
}

interface StatusUpdateFormProps {
  invoiceId: string;
  status: InvoiceStatus;
  disabled?: boolean;
  onStatusChange?: (status: InvoiceStatus) => void;
}

export default function StatusUpdateForm({
  invoiceId,
  status,
  disabled = false,
  onStatusChange,
}: StatusUpdateFormProps) {
  const [currentStatus, setCurrentStatus] = useState<InvoiceStatus>(status);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateStatus = changeInvoiceStatusAction.bind(null, invoiceId);

  const handleSubmit = (nextStatus: InvoiceStatus) => {
    if (nextStatus === currentStatus) return;
    // The second prompt used to claim the change was final. It never is now —
    // any status can be corrected in either direction — but the consequence is
    // real: moving in or out of a stock-holding status moves the catalog with
    // it, and reviving an order whose units have since sold will fail.
    const confirm = window.confirm(
      `تغییر وضعیت سفارش به «${STATUS_LABELS[nextStatus]}»؟ موجودی انبار هم بر همین اساس به‌روز می‌شود.`,
    );

    if (!confirm) return;
    startTransition(async () => {
      setError(null);
      const result = await updateStatus(nextStatus);
      if (!result.ok) {
        setError(resolveStatusError(result.reason));
        return;
      }
      setCurrentStatus(nextStatus);
      onStatusChange?.(nextStatus);
    });
  };

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle2" color="text.secondary">
        تغییر وضعیت سفارش
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {INVOICE_STATUSES.map((item) => {
          const active = currentStatus === item;
          return (
            <Button
              key={item}
              size="small"
              variant={active ? 'contained' : 'outlined'}
              color={active ? 'primary' : 'inherit'}
              onClick={() => handleSubmit(item)}
              startIcon={isPending && active ? <CircularProgress size={14} /> : null}
              disabled={isPending || disabled}
            >
              {STATUS_LABELS[item]}
            </Button>
          );
        })}
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
