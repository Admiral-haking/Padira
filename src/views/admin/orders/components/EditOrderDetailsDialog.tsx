'use client';

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  TextField,
} from '@mui/material';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { updateInvoiceDetailsAction } from '@/app/admin/orders/[id]/actions';

export type OrderDetailsDraft = {
  fname: string;
  lname: string;
  phone: string;
  state: string;
  city: string;
  address: string;
  postalCode: string;
  transportName: string;
  /** Toman; stored as the paid shipping total or deferred amount as appropriate. */
  shippingAmount: number;
};

/** Fields the schema marks required — blanking them would fail validation. */
const REQUIRED: (keyof OrderDetailsDraft)[] = ['fname', 'lname', 'phone', 'transportName'];

function updateErrorMessage(reason: string): string {
  if (reason === 'temporary_unavailable') {
    return 'پایگاه دادهٔ سفارش‌ها موقتاً در دسترس نیست؛ چند لحظه بعد دوباره تلاش کنید.';
  }
  if (reason === 'unauthorized') return 'مجوز ویرایش این سفارش را ندارید.';
  if (reason === 'not_found') return 'سفارش پیدا نشد یا قبلاً حذف شده است.';
  if (reason === 'invalid_id') return 'شناسهٔ سفارش معتبر نیست.';
  return reason;
}

const FIELDS: {
  key: keyof OrderDetailsDraft;
  label: string;
  width: number;
  ltr?: boolean;
  numeric?: boolean;
}[] = [
  { key: 'fname', label: 'نام', width: 6 },
  { key: 'lname', label: 'نام خانوادگی', width: 6 },
  { key: 'phone', label: 'تلفن', width: 6, ltr: true },
  { key: 'postalCode', label: 'کد پستی', width: 6, ltr: true },
  { key: 'state', label: 'استان', width: 6 },
  { key: 'city', label: 'شهر', width: 6 },
  { key: 'address', label: 'نشانی', width: 12 },
  { key: 'transportName', label: 'روش ارسال', width: 12 },
  { key: 'shippingAmount', label: 'هزینه ارسال (تومان)', width: 12, ltr: true, numeric: true },
];

/**
 * Lets an admin correct the recipient details on a placed order.
 *
 * Only the address and the shipping method. Totals and line items are not here
 * on purpose: they are the record of what the customer was charged and what
 * stock moved against, so editing them would desynchronise the invoice from the
 * payment and the inventory ledger. Fixing a mistyped street is a different act
 * from changing what someone paid.
 *
 * Every saved change is written to the audit log field by field, server-side.
 */
export default function EditOrderDetailsDialog({
  open,
  onClose,
  invoiceId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  invoiceId: string;
  initial: OrderDetailsDraft;
}) {
  const [draft, setDraft] = useState<OrderDetailsDraft>(initial);
  const [pending, startTransition] = useTransition();

  // Re-seed whenever the dialog reopens, so a cancelled edit does not persist
  // into the next one.
  useEffect(() => {
    if (open) setDraft(initial);
  }, [open, initial]);

  const textValue = (value: string | number | undefined) => String(value ?? '').trim();
  const missing = REQUIRED.filter((key) => !textValue(draft[key]));
  const dirty = (Object.keys(initial) as (keyof OrderDetailsDraft)[]).some(
    (key) => textValue(draft[key]) !== textValue(initial[key]),
  );

  const save = () => {
    if (missing.length > 0 || !dirty) return;
    startTransition(async () => {
      const result = await updateInvoiceDetailsAction(invoiceId, draft);
      if (!result.ok) {
        toast.error(`ذخیره نشد: ${updateErrorMessage(result.reason)}`);
        return;
      }
      toast.success(
        result.changed > 0 ? `${result.changed} مورد به‌روزرسانی شد.` : 'تغییری اعمال نشد.',
      );
      onClose();
    });
  };

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontSize: 16, fontWeight: 800 }}>ویرایش مشخصات سفارش</DialogTitle>
      <DialogContent dividers>
        <Alert severity="info" sx={{ mb: 2, borderRadius: 1, fontSize: 12.5 }}>
          هزینه ارسال و مشخصات گیرنده قابل اصلاح‌اند. مبلغ کل برای ارسال آنلاین دوباره محاسبه
          می‌شود؛ برای پرداخت در محل فقط مبلغ قابل دریافت هنگام تحویل تغییر می‌کند. همه تغییرها ثبت
          می‌شوند.
        </Alert>

        <Grid container spacing={2}>
          {FIELDS.map((field) => (
            <Grid key={field.key} size={{ xs: 12, sm: field.width }}>
              <TextField
                fullWidth
                size="small"
                label={field.label}
                value={draft[field.key] ?? ''}
                required={REQUIRED.includes(field.key)}
                error={REQUIRED.includes(field.key) && !textValue(draft[field.key])}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    [field.key]: field.numeric
                      ? Math.max(0, Number(event.target.value) || 0)
                      : event.target.value,
                  }))
                }
                multiline={field.key === 'address'}
                minRows={field.key === 'address' ? 2 : undefined}
                type={field.numeric ? 'number' : undefined}
                inputProps={field.numeric ? { min: 0, step: 1 } : undefined}
                slotProps={field.ltr ? { htmlInput: { dir: 'ltr' } } : undefined}
              />
            </Grid>
          ))}
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={pending} color="inherit">
          انصراف
        </Button>
        <Button
          variant="contained"
          color="secondary"
          onClick={save}
          disabled={pending || missing.length > 0 || !dirty}
          sx={{ fontWeight: 700, boxShadow: 'none' }}
        >
          {pending ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
