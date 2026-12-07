'use client';

import { Box, Checkbox, Stack, Typography } from '@mui/material';

const PLATFORM_CARDS = [
  { value: 'site', label: 'سایت', rule: 'قیمت، تخفیف و وضعیت فروشگاه', color: '#1976d2' },
  { value: 'dgk', label: 'دیجی‌کالا', rule: 'قیمت و قوانین فروشنده', color: '#e91e63' },
  { value: 'snp', label: 'اسنپ‌شاپ', rule: 'قیمت و بازهٔ تخفیف', color: '#9c27b0' },
  { value: 'bsl', label: 'باسلام', rule: 'قیمت و تخفیف غرفه', color: '#f4511e' },
] as const;

type BulkPlatformTargetCardsProps = {
  targets: string[];
  busy: boolean;
  onToggle: (target: string, checked: boolean) => void;
};

export function BulkPlatformTargetCards({ targets, busy, onToggle }: BulkPlatformTargetCardsProps) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={0.75} flexWrap="wrap" useFlexGap>
      {PLATFORM_CARDS.map(({ value, label, rule, color }) => {
        const selected = targets.includes(value);
        return (
          <Box
            key={value}
            onClick={() => !busy && onToggle(value, !selected)}
            sx={{
              flex: '1 1 145px',
              minWidth: 145,
              p: 1,
              borderRadius: 1.5,
              cursor: busy ? 'default' : 'pointer',
              border: '1px solid',
              borderColor: selected ? color : 'divider',
              borderTop: `3px solid ${color}`,
              bgcolor: selected ? `${color}12` : 'background.paper',
              opacity: busy ? 0.65 : 1,
            }}
          >
            <Stack direction="row" alignItems="center" gap={0.5}>
              <Checkbox size="small" checked={selected} disabled={busy} />
              <Typography variant="body2" fontWeight={700} sx={{ color }}>
                {label}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', pr: 4 }}>
              {rule}
            </Typography>
          </Box>
        );
      })}
    </Stack>
  );
}
