'use client';

import { Box, Button, Divider, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

import { ON_SALE_PARAM, PRICE_MAX_PARAM, PRICE_MIN_PARAM } from './search-params';

type StorePriceFilterProps = {
  min?: number;
  max?: number;
  onSale: boolean;
  onApply: (updates: Record<string, string | undefined>) => void;
};

const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: 13 },
  '& input': { textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
} as const;

const toInput = (value?: number) => (value === undefined ? '' : String(value));

/**
 * Price range and sale-only filters.
 *
 * Both read fields the listing aggregation already computed but never filtered
 * on — `minPrice` and `maxDiscountPercent` existed solely to drive sorting.
 *
 * Price is staged behind a تایید button rather than applied per keystroke: each
 * apply is a router navigation and a fresh aggregation, so live-updating on every
 * digit would fire a query per character. The sale switch applies immediately —
 * it is a single decisive click, not a value being typed.
 */
export default function StorePriceFilter({ min, max, onSale, onApply }: StorePriceFilterProps) {
  const [minInput, setMinInput] = useState(toInput(min));
  const [maxInput, setMaxInput] = useState(toInput(max));

  // Re-sync when the URL changes from elsewhere (chip removal, "حذف همه", back).
  useEffect(() => setMinInput(toInput(min)), [min]);
  useEffect(() => setMaxInput(toInput(max)), [max]);

  const digitsOnly = (value: string) => value.replace(/[^\d]/g, '');
  const dirty = minInput !== toInput(min) || maxInput !== toInput(max);
  const invalid = minInput !== '' && maxInput !== '' && Number(minInput) > Number(maxInput);

  const apply = () => {
    if (invalid) return;
    onApply({
      [PRICE_MIN_PARAM]: minInput === '' ? undefined : minInput,
      [PRICE_MAX_PARAM]: maxInput === '' ? undefined : maxInput,
    });
  };

  return (
    <Box sx={{ py: 1.25 }}>
      <Typography component="h3" sx={{ fontSize: 13, fontWeight: 800, mb: 1 }}>
        محدوده قیمت
      </Typography>

      <Stack direction="row" alignItems="center" gap={0.75}>
        <TextField
          size="small"
          placeholder="از"
          aria-label="حداقل قیمت به تومان"
          value={minInput}
          onChange={(event) => setMinInput(digitsOnly(event.target.value))}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
          slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
          sx={fieldSx}
        />
        <Typography sx={{ fontSize: 12, color: 'text.disabled' }}>تا</Typography>
        <TextField
          size="small"
          placeholder="تا"
          aria-label="حداکثر قیمت به تومان"
          value={maxInput}
          onChange={(event) => setMaxInput(digitsOnly(event.target.value))}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
          slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr' } }}
          sx={fieldSx}
        />
      </Stack>

      <Typography
        sx={{ fontSize: 12, color: invalid ? 'error.main' : 'text.secondary', mt: 0.75 }}
        role={invalid ? 'alert' : undefined}
      >
        {invalid ? 'حداقل قیمت از حداکثر بیشتر است.' : 'مبلغ به تومان'}
      </Typography>

      {dirty ? (
        <Button
          fullWidth
          size="small"
          variant="contained"
          color="secondary"
          disabled={invalid}
          onClick={apply}
          sx={{ mt: 1, borderRadius: 1, fontWeight: 700, fontSize: 12.5, boxShadow: 'none' }}
        >
          اعمال قیمت
        </Button>
      ) : null}

      <Divider sx={{ mt: 1.5 }} />

      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ pt: 0.5 }}>
        <Typography component="span" sx={{ fontSize: 13, fontWeight: 700 }}>
          فقط کالاهای تخفیف‌دار
        </Typography>
        <Switch
          size="small"
          color="secondary"
          checked={onSale}
          onChange={(event) => onApply({ [ON_SALE_PARAM]: event.target.checked ? '1' : undefined })}
          slotProps={{ input: { 'aria-label': 'فقط کالاهای تخفیف‌دار' } }}
        />
      </Stack>
    </Box>
  );
}
