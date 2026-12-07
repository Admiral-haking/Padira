'use client';

import { Box, Chip, Stack, Typography } from '@mui/material';
import type { MarketplaceCapabilitySnapshot } from '@/domain/product-creation';
import type { ProductCreationPlatform } from './use-product-creation-form-state';
import { isProductCreationPlatformSelectable } from './product-creation-selection';

const OPTIONS: Array<{
  value: ProductCreationPlatform;
  label: string;
  description: string;
  hint: string;
}> = [
  {
    value: 'digikala',
    label: 'دیجی‌کالا',
    description: 'ساخت و به‌روزرسانی با قوانین و read-back مقصد',
    hint: 'ساخت محصول',
  },
  {
    value: 'basalaam',
    label: 'باسلام',
    description: 'ساخت محصول، واریانت و همگام‌سازی غرفه',
    hint: 'ساخت محصول',
  },
  {
    value: 'snapp',
    label: 'اسنپ‌شاپ',
    description: 'اتصال SKU و به‌روزرسانی کالای موجود',
    hint: 'ساخت مستقیم غیرفعال',
  },
];

export function ProductCreationPlatformPicker({
  value,
  capability,
  onChange,
  disabled = false,
}: {
  value: ProductCreationPlatform;
  capability?: MarketplaceCapabilitySnapshot;
  onChange: (value: ProductCreationPlatform) => void;
  disabled?: boolean;
}) {
  return (
    <Stack spacing={1} component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" variant="subtitle2" fontWeight={800}>
        مقصد ساخت محصول
      </Typography>
      <Typography variant="caption" color="text.secondary">
        مقصد را انتخاب کنید تا قوانین، واحد قیمت و فیلدهای لازم همان پنل بارگذاری شود.
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {OPTIONS.map((option) => {
          const selected = option.value === value;
          const selectable = isProductCreationPlatformSelectable(option.value, capability);
          const unsupported = !selectable;
          return (
            <Box
              key={option.value}
              component="button"
              type="button"
              disabled={disabled || unsupported}
              aria-pressed={selected}
              aria-disabled={unsupported || undefined}
              onClick={() => {
                if (selectable) onChange(option.value);
              }}
              sx={(theme) => ({
                appearance: 'none',
                width: '100%',
                minHeight: 108,
                p: 1.5,
                textAlign: 'right',
                borderRadius: 2,
                border: '1px solid',
                borderColor: selected ? theme.palette.primary.main : theme.palette.divider,
                bgcolor: selected ? theme.palette.action.selected : theme.palette.background.paper,
                color: 'inherit',
                cursor: disabled || unsupported ? 'not-allowed' : 'pointer',
                opacity: disabled || unsupported ? 0.62 : 1,
                transition:
                  'border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease',
                '&:hover':
                  disabled || unsupported
                    ? undefined
                    : {
                        borderColor: theme.palette.primary.main,
                        boxShadow: theme.shadows[1],
                      },
                '&:focus-visible': {
                  outline: `3px solid ${theme.palette.primary.main}`,
                  outlineOffset: 2,
                },
              })}
            >
              <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Typography variant="body1" fontWeight={800} noWrap>
                    {option.label}
                  </Typography>
                  <Chip
                    size="small"
                    color={unsupported ? 'warning' : selected ? 'primary' : 'default'}
                    variant={selected ? 'filled' : 'outlined'}
                    label={unsupported ? 'فقط اتصال SKU' : option.hint}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ lineHeight: 1.7, overflowWrap: 'anywhere' }}
                >
                  {option.description}
                  {unsupported ? '؛ ساخت محصول در این مقصد هنوز فعال نیست.' : ''}
                </Typography>
              </Stack>
            </Box>
          );
        })}
      </Box>
    </Stack>
  );
}
