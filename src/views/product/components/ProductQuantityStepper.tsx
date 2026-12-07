'use client';

import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import { Box, IconButton, InputBase } from '@mui/material';

type ProductQuantityStepperProps = {
  isPerUnit: boolean;
  value: number;
  minimum: number;
  max?: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

/**
 * Compact −/+ stepper for the buy box.
 *
 * Split out of `PurchasePanel` so the buy box can place it inline above the CTA
 * the way Digikala does, instead of side-by-side with a full-width button.
 * The step is 0.001 for per-unit variants, matching the inventory rounding the
 * cart applies.
 */
export default function ProductQuantityStepper({
  isPerUnit,
  value,
  minimum,
  max,
  disabled,
  onChange,
}: ProductQuantityStepperProps) {
  const step = isPerUnit ? 0.001 : 1;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 44,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.paper',
      }}
    >
      <IconButton
        aria-label="کاهش تعداد"
        size="small"
        onClick={() => onChange(value - step)}
        disabled={disabled || value <= minimum}
        sx={{ borderRadius: 1 }}
      >
        <RemoveRoundedIcon fontSize="small" />
      </IconButton>
      <InputBase
        value={value}
        type="number"
        aria-label={isPerUnit ? 'مقدار سفارش' : 'تعداد محصول'}
        disabled={disabled}
        slotProps={{
          input: {
            min: minimum,
            max,
            step,
            inputMode: isPerUnit ? 'decimal' : 'numeric',
            dir: 'ltr',
            style: { textAlign: 'center' },
          },
        }}
        onChange={(event) => {
          if (event.target.value === '') return;
          onChange(Number(event.target.value));
        }}
        sx={{
          width: 56,
          fontSize: 14,
          '& input[type=number]': { MozAppearance: 'textfield', fontWeight: 700 },
          '& input[type=number]::-webkit-outer-spin-button': { WebkitAppearance: 'none' },
          '& input[type=number]::-webkit-inner-spin-button': { WebkitAppearance: 'none' },
        }}
      />
      <IconButton
        aria-label="افزایش تعداد"
        size="small"
        onClick={() => onChange(value + step)}
        disabled={disabled || (max !== undefined && value >= max)}
        sx={{ borderRadius: 1 }}
      >
        <AddRoundedIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
