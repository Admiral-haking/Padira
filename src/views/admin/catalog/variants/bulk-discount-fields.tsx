import { Button, Stack, TextField } from '@mui/material';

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
  return (
    <Stack gap={1}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <TextField
          label="درصد تخفیف"
          value={percent}
          onChange={(event) => onPercentChange(event.target.value)}
          disabled={disabled || Boolean(finalPrice.trim())}
          helperText="برای هر واریانت از قیمت خودش حساب می‌شود"
          inputProps={{ inputMode: 'decimal' }}
          fullWidth
        />
        <TextField
          label="قیمت نهایی ثابت"
          value={finalPrice}
          onChange={(event) => onFinalPriceChange(event.target.value)}
          disabled={disabled || Boolean(percent.trim())}
          helperText="اگر پر شود، درصد نادیده گرفته می‌شود"
          inputProps={{ inputMode: 'numeric' }}
          fullWidth
        />
        <Button
          variant="outlined"
          color="warning"
          onClick={onClearSiteDiscount}
          disabled={disabled}
          sx={{ minWidth: { sm: 170 } }}
        >
          حذف تخفیف سایت
        </Button>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <TextField
          label="رند کردن مبلغ تخفیف"
          value={roundTo}
          onChange={(event) => onRoundToChange(event.target.value)}
          disabled={disabled || Boolean(finalPrice.trim())}
          helperText="مثلا ۱۰۰۰ تومان"
          inputProps={{ inputMode: 'numeric' }}
          fullWidth
        />
        <TextField
          label="برچسب تخفیف سایت"
          value={label}
          onChange={(event) => onLabelChange(event.target.value)}
          disabled={disabled}
          fullWidth
        />
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <JalaliDateField
          label="شروع تخفیف"
          withTime
          value={startsAt}
          onChange={onStartsAtChange}
          disabled={disabled}
          fullWidth
        />
        <JalaliDateField
          label="پایان تخفیف"
          withTime
          value={endsAt}
          onChange={onEndsAtChange}
          disabled={disabled}
          fullWidth
        />
      </Stack>
    </Stack>
  );
}
