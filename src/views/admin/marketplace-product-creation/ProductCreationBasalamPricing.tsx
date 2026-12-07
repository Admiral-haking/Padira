'use client';

import { Box, Stack, TextField, Typography } from '@mui/material';
import type { BasalamPricing } from './use-product-creation-form-state';

const BASALAM_PRICING_FIELDS: Array<[keyof BasalamPricing, string]> = [
  ['primaryPrice', 'قیمت پایه (ریال)'],
  ['price', 'قیمت فروش (ریال)'],
  ['stock', 'موجودی مادر'],
  ['weight', 'وزن بسته (گرم)'],
];

export function ProductCreationBasalamPricing({
  value,
  onChange,
  loading,
}: {
  value: BasalamPricing;
  onChange: (value: BasalamPricing) => void;
  loading: boolean;
}) {
  return (
    <Box
      sx={{
        p: { xs: 1.25, md: 1.5 },
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'action.hover',
      }}
    >
      <Stack spacing={1.25}>
        <Box>
          <Typography variant="subtitle2" fontWeight={800}>
            قیمت و موجودی پایهٔ باسلام
          </Typography>
          <Typography variant="caption" color="text.secondary">
            این مقادیر برای کالای مادر هستند؛ قیمت و موجودی هر واریانت در مرحلهٔ بعد ثبت می‌شود.
          </Typography>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 1.25,
          }}
        >
          {BASALAM_PRICING_FIELDS.map(([key, label]) => (
            <TextField
              key={key}
              label={label}
              type="number"
              value={value[key]}
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
              required={key === 'primaryPrice'}
              fullWidth
              disabled={loading}
              inputProps={{ min: 0, step: 1, dir: 'ltr' }}
            />
          ))}
        </Box>
      </Stack>
    </Box>
  );
}
