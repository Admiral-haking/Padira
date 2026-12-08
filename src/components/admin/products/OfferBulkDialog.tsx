'use client';

import { useMemo, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { calcOfferAmountToman } from '@/lib/offerMath';
import JalaliDateField from '@/components/jalali-date-field';

type Price = { model: 'fixed' | 'per_unit'; amount: number; unitOfMeasure?: string };
type Offer = { amount: number; startsAt?: Date; endsAt?: Date; label?: string };
type Variant = { sku: string; price: Price; offer?: Offer; active: boolean };

type OfferBulkDialogProps = {
  open: boolean;
  variants: Variant[];
  onClose: () => void;
  onApply: (variants: Variant[]) => void;
};

function parseDateTimeLocal(value: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? undefined : date;
}

export default function OfferBulkDialog({
  open,
  variants,
  onClose,
  onApply,
}: OfferBulkDialogProps) {
  const [percent, setPercent] = useState('');
  const [label, setLabel] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');

  const numericPercent = useMemo(() => {
    const parsed = Number(percent);
    return Number.isFinite(parsed) ? parsed : NaN;
  }, [percent]);

  const percentError = useMemo(() => {
    if (!percent.trim()) return undefined;
    return Number.isNaN(numericPercent) || numericPercent <= 0 ? 'درصد معتبر وارد کنید' : undefined;
  }, [percent, numericPercent]);

  const hasVariantPrices = useMemo(
    () => variants.every((variant) => typeof variant.price?.amount === 'number'),
    [variants],
  );
  const canApply = open && !Number.isNaN(numericPercent) && numericPercent > 0 && hasVariantPrices;

  const handleClose = () => {
    setPercent('');
    setLabel('');
    setScheduleEnabled(false);
    setStartsAt('');
    setEndsAt('');
    onClose();
  };

  const handleApply = () => {
    if (!canApply) return;
    const updated = variants.map((variant) => {
      const offer: Offer = { amount: calcOfferAmountToman(variant.price.amount, numericPercent) };
      const trimmedLabel = label.trim();
      if (trimmedLabel) offer.label = trimmedLabel;
      if (scheduleEnabled) {
        const startDate = parseDateTimeLocal(startsAt);
        const endDate = parseDateTimeLocal(endsAt);
        if (startDate) offer.startsAt = startDate;
        if (endDate) offer.endsAt = endDate;
      }
      return { ...variant, offer };
    });
    onApply(updated);
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogOverlay />
      <DialogContent className="max-w-lg">
        <DialogTitle>اعمال تخفیف درصدی</DialogTitle>
        <DialogDescription className="mt-1">
          تخفیف روی همهٔ واریانت‌های انتخاب‌شده اعمال می‌شود.
        </DialogDescription>
        <div className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bulk-offer-percent">درصد تخفیف *</Label>
            <Input
              id="bulk-offer-percent"
              type="number"
              min={0}
              step={1}
              value={percent}
              onChange={(event) => setPercent(event.target.value)}
              aria-invalid={Boolean(percentError)}
              className={percentError ? 'border-destructive' : ''}
            />
            <p
              className={
                percentError ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'
              }
            >
              {percentError ?? 'بر مبنای درصد اعلام شده برای تمام واریانت‌ها محاسبه می‌شود'}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bulk-offer-label">برچسب</Label>
            <Input
              id="bulk-offer-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>
          <div className="space-y-3 rounded-lg border p-3">
            <label
              htmlFor="bulk-offer-schedule"
              className="flex items-center gap-2 text-sm font-medium"
            >
              <Checkbox
                id="bulk-offer-schedule"
                checked={scheduleEnabled}
                onChange={(event) => setScheduleEnabled(event.target.checked)}
              />
              زمان‌بندی
            </label>
            {scheduleEnabled ? (
              <div className="space-y-3">
                <JalaliDateField label="شروع" withTime value={startsAt} onChange={setStartsAt} />
                <JalaliDateField label="پایان" withTime value={endsAt} onChange={setEndsAt} />
              </div>
            ) : null}
          </div>
          <Alert className="border-primary/30 bg-primary/5 text-foreground">
            مقدار تخفیف هر واریانت متناسب با قیمت پایه آن محاسبه و به تومان ثبت می‌شود.
          </Alert>
          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={handleClose}>
              انصراف
            </Button>
            <Button type="button" onClick={handleApply} disabled={!canApply}>
              اعمال به همه
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
