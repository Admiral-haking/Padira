'use client';

import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  width: 6 | 12;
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

/** Lets an admin correct recipient details without changing paid line items. */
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
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogOverlay />
      <DialogContent className="max-w-2xl">
        <DialogTitle>ویرایش مشخصات سفارش</DialogTitle>
        <DialogDescription className="sr-only">
          اصلاح مشخصات گیرنده، نشانی، روش ارسال و هزینهٔ ارسال سفارش
        </DialogDescription>
        <div className="mt-4 space-y-4">
          <Alert className="border-primary/30 bg-primary/5 text-sm text-foreground">
            هزینه ارسال و مشخصات گیرنده قابل اصلاح‌اند. مبلغ کل برای ارسال آنلاین دوباره محاسبه
            می‌شود؛ برای پرداخت در محل فقط مبلغ قابل دریافت هنگام تحویل تغییر می‌کند. همه تغییرها
            ثبت می‌شوند.
          </Alert>

          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const fieldId = `order-detail-${field.key}`;
              const required = REQUIRED.includes(field.key);
              const invalid = required && !textValue(draft[field.key]);
              const className = field.width === 12 ? 'sm:col-span-2' : undefined;
              const value = draft[field.key] ?? '';
              const onChange = (nextValue: string) =>
                setDraft((prev) => ({
                  ...prev,
                  [field.key]: field.numeric ? Math.max(0, Number(nextValue) || 0) : nextValue,
                }));

              return (
                <div key={field.key} className={`space-y-2 ${className ?? ''}`}>
                  <Label htmlFor={fieldId}>
                    {field.label}
                    {required ? ' *' : ''}
                  </Label>
                  {field.key === 'address' ? (
                    <Textarea
                      id={fieldId}
                      value={String(value)}
                      required={required}
                      aria-invalid={invalid}
                      dir={field.ltr ? 'ltr' : undefined}
                      rows={3}
                      onChange={(event) => onChange(event.target.value)}
                    />
                  ) : (
                    <Input
                      id={fieldId}
                      value={value}
                      required={required}
                      aria-invalid={invalid}
                      dir={field.ltr ? 'ltr' : undefined}
                      type={field.numeric ? 'number' : 'text'}
                      min={field.numeric ? 0 : undefined}
                      step={field.numeric ? 1 : undefined}
                      onChange={(event) => onChange(event.target.value)}
                      className={
                        invalid ? 'border-destructive focus-visible:ring-destructive/30' : ''
                      }
                    />
                  )}
                  {invalid ? (
                    <p className="text-xs text-destructive">این فیلد الزامی است.</p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              انصراف
            </Button>
            <Button type="button" onClick={save} disabled={pending || missing.length > 0 || !dirty}>
              {pending ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
