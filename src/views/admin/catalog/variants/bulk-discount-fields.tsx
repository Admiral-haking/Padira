import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import JalaliDateField from '@/components/jalali-date-field';

type BulkDiscountFieldsProps = {
  percent: string;
  finalPrice: string;
  roundTo: string;
  label: string;
  startsAt: string;
  endsAt: string;
  disabled?: boolean;
  onPercentChange: (value: string) => void;
  onFinalPriceChange: (value: string) => void;
  onRoundToChange: (value: string) => void;
  onLabelChange: (value: string) => void;
  onStartsAtChange: (value: string) => void;
  onEndsAtChange: (value: string) => void;
  onClearSiteDiscount: () => void;
};

export function BulkDiscountFields({
  percent,
  finalPrice,
  roundTo,
  label,
  startsAt,
  endsAt,
  disabled = false,
  onPercentChange,
  onFinalPriceChange,
  onRoundToChange,
  onLabelChange,
  onStartsAtChange,
  onEndsAtChange,
  onClearSiteDiscount,
}: BulkDiscountFieldsProps) {
  const fieldsId = useId();

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1">
          <Label htmlFor={`${fieldsId}-percent`}>درصد تخفیف</Label>
          <Input
            id={`${fieldsId}-percent`}
            inputMode="decimal"
            value={percent}
            onChange={(event) => onPercentChange(event.target.value)}
            disabled={disabled || Boolean(finalPrice.trim())}
          />
          <p className="text-xs text-muted-foreground">برای هر واریانت از قیمت خودش حساب می‌شود</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${fieldsId}-final-price`}>قیمت نهایی ثابت</Label>
          <Input
            id={`${fieldsId}-final-price`}
            inputMode="numeric"
            value={finalPrice}
            onChange={(event) => onFinalPriceChange(event.target.value)}
            disabled={disabled || Boolean(percent.trim())}
          />
          <p className="text-xs text-muted-foreground">اگر پر شود، درصد نادیده گرفته می‌شود</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onClearSiteDiscount}
          disabled={disabled}
          className="border-warning/40 text-warning-foreground hover:bg-warning/10 sm:min-w-[170px]"
        >
          حذف تخفیف سایت
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${fieldsId}-round`}>رند کردن مبلغ تخفیف</Label>
          <Input
            id={`${fieldsId}-round`}
            inputMode="numeric"
            value={roundTo}
            onChange={(event) => onRoundToChange(event.target.value)}
            disabled={disabled || Boolean(finalPrice.trim())}
          />
          <p className="text-xs text-muted-foreground">مثلا ۱۰۰۰ تومان</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${fieldsId}-label`}>برچسب تخفیف سایت</Label>
          <Input
            id={`${fieldsId}-label`}
            value={label}
            onChange={(event) => onLabelChange(event.target.value)}
            disabled={disabled}
          />
        </div>
      </div>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        <div className="min-w-0">
          <JalaliDateField
            label="شروع تخفیف"
            withTime
            value={startsAt}
            onChange={onStartsAtChange}
            disabled={disabled}
            fullWidth
          />
        </div>
        <div className="min-w-0">
          <JalaliDateField
            label="پایان تخفیف"
            withTime
            value={endsAt}
            onChange={onEndsAtChange}
            disabled={disabled}
            fullWidth
          />
        </div>
      </div>
    </div>
  );
}
